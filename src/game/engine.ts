import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { ChainMagicSystem } from './chains';
import {
  buildAnimeGrimoire,
  buildAntiBird,
  buildBlackBullsCloak,
  buildCeremonyGrimoire,
  buildDemonSlayerSword,
  buildVoxelHuman,
  buildYunoCaptivityProps,
} from './characters';
import {
  createBlobShadowTexture,
  createFiveLeafCoverTexture,
  createMagicCircleTexture,
  createNightSkyTexture,
  createRadialGlowTexture,
  createRoyalSkyTexture,
  createSkyGradientTexture,
  MagicSigilVariant,
} from './textures';
import {
  AstaActionState,
  CharacterRig,
  ChoiceOption,
  EnemyState,
  GameController,
  HudSnapshot,
  SceneName,
} from './types';
import { buildWorld, HageMode, WorldHandles } from './world';

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

interface ParticleBurst {
  points: THREE.Points;
  velocities: Array<[number, number, number]>;
  life: number;
}

interface RingFx {
  mesh: THREE.Mesh;
  life: number;
}

interface SlashTrail {
  mesh: THREE.Mesh;
  life: number;
}

interface FloatingGrimoire {
  rig: CharacterRig;
  group: THREE.Group;
  pv: THREE.Group;
  bk: THREE.Group;
  innerSigil: THREE.Mesh;
  shouldShow: () => boolean;
  k: number;
  side: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

const PREFS_KEY = 'asta_vow_prefs_v1';

interface SavedPrefs {
  muted: boolean;
  volume: number;
  camWide: boolean;
  reducedShake: boolean;
}

function loadPrefs(): SavedPrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SavedPrefs>;
      return {
        muted: Boolean(p.muted),
        volume: typeof p.volume === 'number' ? clamp(Math.round(p.volume), 0, 100) : 80,
        camWide: Boolean(p.camWide),
        reducedShake: Boolean(p.reducedShake),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return { muted: false, volume: 80, camWide: false, reducedShake: false };
}

function savePrefs(prefs: SavedPrefs) {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export function createAstaGame(
  mountEl: HTMLElement,
  onHudChange: (snapshot: HudSnapshot) => void,
): GameController {
  const isSoftwareGl = detectSoftwareWebGL();
  const prefs = loadPrefs();
  const sound = new SoundEngine();
  sound.muted = prefs.muted;
  sound.setVolume(prefs.volume);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setSize(mountEl.clientWidth || window.innerWidth, mountEl.clientHeight || window.innerHeight);
  renderer.autoClear = false;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  mountEl.appendChild(renderer.domElement);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const skyHage = createSkyGradientTexture();
  const skyNight = createNightSkyTexture();
  const skyRoyal = createRoyalSkyTexture();

  const scene = new THREE.Scene();
  scene.background = skyHage;
  const sceneFog = new THREE.Fog(0xcce2f2, 44, 175);
  scene.fog = sceneFog;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(
    46,
    (mountEl.clientWidth || window.innerWidth) / (mountEl.clientHeight || window.innerHeight),
    0.1,
    300,
  );
  camera.position.set(-7, 6.2, 6);

  // GTA 6-style oblique 3D Minimap camera (renders Layer 0 world + Layer 1 radar markers)
  const minimapCam = new THREE.PerspectiveCamera(42, 1.55, 0.5, 220);
  minimapCam.layers.enable(1);
  const minimapBgColor = new THREE.Color(0x0b1220);
  const minimapFog = new THREE.Fog(0x0b1220, 42, 118);

  // Layer-1 radar beacons (invisible to main camera, crisp on 3D minimap)
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.95);
  arrowShape.lineTo(0.68, -0.65);
  arrowShape.lineTo(0, -0.3);
  arrowShape.lineTo(-0.68, -0.65);
  arrowShape.closePath();
  const arrowGeo = new THREE.ShapeGeometry(arrowShape);
  arrowGeo.rotateX(Math.PI / 2);
  const mmPlayerBeacon = new THREE.Mesh(
    arrowGeo,
    new THREE.MeshBasicMaterial({ color: 0xffe066, side: THREE.DoubleSide }),
  );
  mmPlayerBeacon.layers.set(1);
  scene.add(mmPlayerBeacon);

  const mmEnemyBeacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.75, 0),
    new THREE.MeshBasicMaterial({ color: 0xff3b5c }),
  );
  mmEnemyBeacon.layers.set(1);
  mmEnemyBeacon.visible = false;
  scene.add(mmEnemyBeacon);

  const mmYunoBeacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.62, 0),
    new THREE.MeshBasicMaterial({ color: 0x4df092 }),
  );
  mmYunoBeacon.layers.set(1);
  mmYunoBeacon.visible = false;
  scene.add(mmYunoBeacon);

  const mmGoalBeacon = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.95, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe066 }),
  );
  mmGoalBeacon.layers.set(1);
  mmGoalBeacon.visible = false;
  scene.add(mmGoalBeacon);

  // Balanced 3-point lighting rig (warm key sun + cool/warm hemisphere + rim + grimoire glow)
  const hemiLight = new THREE.HemisphereLight(0xd2e9ff, 0x7e6d52, 0.65);
  scene.add(hemiLight);

  const sun = new THREE.DirectionalLight(0xfff0d6, 1.35);
  sun.position.set(-7, 12, 10);
  sun.castShadow = !isSoftwareGl;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -16;
  sun.shadow.camera.right = 16;
  sun.shadow.camera.top = 16;
  sun.shadow.camera.bottom = -16;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 55;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);

  const rimLight = new THREE.DirectionalLight(0x90b8ff, 0.55);
  rimLight.position.set(5, 7, -12);
  scene.add(rimLight);

  const grimoireGlow = new THREE.PointLight(0xff4a3a, 0, 28);
  scene.add(grimoireGlow);

  // Build environments
  const world: WorldHandles = buildWorld(scene, maxAniso, isSoftwareGl);
  const chainSys = new ChainMagicSystem(scene);
  const blobTex = createBlobShadowTexture();

  // Ambient floating mana motes
  const MOTE_COUNT = 150;
  const motePos = new Float32Array(MOTE_COUNT * 3);
  for (let i = 0; i < MOTE_COUNT; i++) {
    motePos[i * 3] = Math.random() * 42 - 21;
    motePos[i * 3 + 1] = Math.random() * 9;
    motePos[i * 3 + 2] = Math.random() * 44 - 34;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({ color: 0xffd59c, size: 0.1, transparent: true, opacity: 0.72 }),
  );
  scene.add(motes);

  // ========== CHARACTERS ==========
  // 1. Asta (CA) -> Stylized Voxel Humanoid with Black Bulls headband, emerald eyes & spiky ash-blond hair
  const CA = buildVoxelHuman(
    {
      skin: 0xedd0a3,
      hair: 0xd9d2bc,
      cloth: 0x201e2e,
      collar: 0xc92c3e,
      belt: 0x563925,
      arm: 0xedd0a3,
      band: 0x1a1924,
      pants: 0x1a1926,
      boot: 0x14131c,
      eye: '#2fc44c',
      brow: '#9b9178',
      hairStyle: 'spiky',
      headband: { color: 0x1c1b28, starColor: 0xe02c44 },
    },
    maxAniso,
    blobTex,
    !isSoftwareGl,
  );
  scene.add(CA.root);

  // Upgrade Asta's Demon-Slayer Sword aura reference & realistic hand grip alignment
  const { sword: customSword, antiAura: swordAntiAura } = buildDemonSlayerSword(!isSoftwareGl);
  CA.fR.remove(CA.sw);
  CA.sw = customSword;
  CA.sw.position.set(0, -0.33, 0.21);
  CA.sw.rotation.set(-Math.PI / 2, Math.PI / 2, 0);
  CA.sw.visible = false;
  CA.fR.add(CA.sw);

  // Anti-Magic Guard Shield Sigil (visible on sword when blocking; +Z is local forward)
  const guardWardMat = new THREE.MeshBasicMaterial({
    map: createMagicCircleTexture('#ff3d5a', '#ffd166', 'antimagic', maxAniso),
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const guardWard = new THREE.Mesh(new THREE.CircleGeometry(1.05, 36), guardWardMat);
  guardWard.position.set(0, 1.35, 0.62);
  guardWard.userData.keepVrmProp = true;
  CA.root.add(guardWard);

  // Black Bulls Squad robe mantle (awarded in Chapter 2 finale)
  const astaBlackBullCloak = buildBlackBullsCloak();
  astaBlackBullCloak.visible = false;
  CA.hips.add(astaBlackBullCloak);

  // Grimoire Ceremony floating grimoires (Chapter 1)
  const ceremonyGroup = new THREE.Group();
  ceremonyGroup.visible = false;
  scene.add(ceremonyGroup);
  const ceremonyGrimoires: Array<{ mesh: THREE.Group; baseAngle: number; radius: number; yStart: number; yEnd: number; speed: number }> = [];
  const grimColors: Array<[number, number, number]> = [
    [0x2b5fa8, 3, 0x9fe4ff],
    [0x8f2d38, 3, 0xffd166],
    [0x3c7d48, 3, 0xa8f0b0],
    [0x6e4290, 3, 0xd8a8ff],
    [0xa86b2d, 3, 0xffe49e],
    [0x266b78, 3, 0x8ef2ff],
  ];
  for (let i = 0; i < 8; i++) {
    const [col, leaves, emb] = grimColors[i % grimColors.length];
    const gm = buildCeremonyGrimoire(col, leaves, emb);
    ceremonyGroup.add(gm);
    ceremonyGrimoires.push({
      mesh: gm,
      baseAngle: (i / 8) * Math.PI * 2,
      radius: 3.2 + (i % 3) * 1.4,
      yStart: 7.5 + (i % 3) * 1.1,
      yEnd: 1.9 + (i % 2) * 0.45,
      speed: 1.2 + (i % 3) * 0.35,
    });
  }
  const yunoFourLeafGrim = buildAnimeGrimoire({
    coverColor: 0x1f5f4e,
    cloverLeaves: 4,
    emblemColor: 0xffe066,
    emblemRimColor: 0xa6f28a,
    metalColor: 0xe6c14a,
    sigilVariant: 'wind',
    sigilStroke: '#8ef5a8',
    sigilInner: '#ffe066',
    scale: 0.72,
  }).group;
  yunoFourLeafGrim.visible = false;
  scene.add(yunoFourLeafGrim);

  // Anti-Birds swarm & Nero (Chapter 2 Entrance Exam)
  const antiBirdGroup = new THREE.Group();
  antiBirdGroup.visible = false;
  scene.add(antiBirdGroup);
  const antiBirds: Array<{
    bird: ReturnType<typeof buildAntiBird>;
    isNero: boolean;
    phase: number;
    radius: number;
    height: number;
  }> = [];
  for (let i = 0; i < 8; i++) {
    const isNero = i === 0;
    const bird = buildAntiBird(isNero);
    antiBirdGroup.add(bird.group);
    antiBirds.push({
      bird,
      isNero,
      phase: i * 0.85,
      radius: isNero ? 0 : 0.72 + (i % 3) * 0.25,
      height: isNero ? 2.38 : 1.55 + (i % 4) * 0.24,
    });
  }

  // Yami Dark Magic pressure eclipse sigil
  const yamiDarkRing = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 36),
    new THREE.MeshBasicMaterial({
      map: createMagicCircleTexture('#a040ff', '#ff477e', 'dark', maxAniso),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  yamiDarkRing.rotation.x = -Math.PI / 2;
  yamiDarkRing.position.y = 0.08;
  scene.add(yamiDarkRing);

  // 2. Yuno (CY) -> Minecraft-like Voxel Humanoid with four-leaf emerald necklace & wind hair
  const CY = buildVoxelHuman(
    {
      skin: 0xedd0a3,
      hair: 0x151724,
      cloth: 0x234c96,
      coat: 0x1c3d7a,
      collar: 0xe8dec2,
      belt: 0x5c3c24,
      arm: 0x234c96,
      band: 0x182b52,
      pants: 0x191d2e,
      boot: 0x12131b,
      eye: '#d69b24',
      brow: '#151724',
      hairStyle: 'side',
      spikyTufts: true,
      pendant: 0x3ee082,
    },
    maxAniso,
    blobTex,
    !isSoftwareGl,
  );
  CY.root.position.set(3.4, 0, -11);
  CY.root.rotation.y = -0.32;
  scene.add(CY.root);

  // Yuno Wind Spirit rings + arcane Wind sigil (shown when casting in Ch2)
  const windRingMat = new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.75 });
  const yunoWindRings: THREE.Mesh[] = [0.45, 0.78].map((y) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.038, 6, 18), windRingMat);
    t.position.y = y;
    t.rotation.x = Math.PI / 2;
    t.visible = false;
    t.userData.keepVrmProp = true;
    CY.hips.add(t);
    return t;
  });
  const yunoWindSigil = new THREE.Mesh(
    new THREE.CircleGeometry(1.55, 36),
    new THREE.MeshBasicMaterial({
      map: createMagicCircleTexture('#72f2b0', '#7fe8ff', 'wind', maxAniso),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  yunoWindSigil.rotation.x = -Math.PI / 2;
  yunoWindSigil.position.y = 0.08;
  yunoWindSigil.userData.keepVrmProp = true;
  CY.root.add(yunoWindSigil);

  // Yuno Captivity Chains & Ground Stakes (Chapter 1)
  const yunoCaptiveProps = buildYunoCaptivityProps(CY);

  // 3. Revchi Salik (CE) -> Stylized Voxel Humanoid with purple coat, scar, silver-lavender hair
  const CE = buildVoxelHuman(
    {
      skin: 0xd9bb8c,
      hair: 0x9aa2b4,
      cloth: 0x3b204d,
      coat: 0x2b1a3b,
      belt: 0x6f677a,
      collar: 0x5c3673,
      arm: 0x2b1a3b,
      band: 0x867e92,
      pants: 0x1a1a24,
      boot: 0x111116,
      eye: '#c43a5a',
      brow: '#5f6475',
      hairStyle: 'back',
      scar: true,
      smirk: true,
    },
    maxAniso,
    blobTex,
    !isSoftwareGl,
  );
  scene.add(CE.root);

  // Chapter 2 characters (all stylized voxel humanoids!)
  const makeCastVoxel = (spec: Parameters<typeof buildVoxelHuman>[0]) => {
    const c = buildVoxelHuman(spec, maxAniso, blobTex, !isSoftwareGl);
    c.root.visible = false;
    scene.add(c.root);
    return c;
  };

  // Sekke Bronzazza (CN)
  const CN = makeCastVoxel({
    skin: 0xe8cc9d,
    hair: 0x8f6b32,
    cloth: 0xb87535,
    coat: 0x8a5122,
    belt: 0xd8c89c,
    collar: 0xd8c89c,
    arm: 0xb87535,
    band: 0xd8c89c,
    eye: '#7a5a2a',
    hairStyle: 'pompadour',
    smirk: true,
  });

  // Salim Hapshass (CS)
  const CS = makeCastVoxel({
    skin: 0xe8cc9d,
    hair: 0x7152a8,
    cloth: 0x4d1d70,
    coat: 0x3d1a59,
    belt: 0xd8c89c,
    collar: 0xe8d080,
    arm: 0x4d1d70,
    band: 0xd8c89c,
    eye: '#4b689a',
    hairStyle: 'side',
    smirk: true,
  });

  // Yami Sukehiro (CYa) -> Broad Black Bulls Captain with katana & cigarette
  const CYa = makeCastVoxel({
    skin: 0xc99a6a,
    hair: 0x18161e,
    cloth: 0xebe8e0,
    coat: 0x1a1922,
    cloak: 0x15151d,
    cloakTrim: 0xd8b44c,
    belt: 0x781d22,
    collar: 0x1a1922,
    arm: 0x1a1922,
    band: 0x781d22,
    eye: '#26242a',
    hairStyle: 'back',
    stubble: true,
    cigarette: true,
    katana: true,
    broad: true,
  });

  // Father Orsi, Nash, Sister Lily (Hage Church)
  const Orsi = makeCastVoxel({
    skin: 0xe4c296,
    hair: 0xbac0ca,
    cloth: 0x1d1d26,
    coat: 0x1d1d26,
    belt: 0x523927,
    collar: 0xf4f4f6,
    arm: 0x1d1d26,
    band: 0xf4f4f6,
    eye: '#4a6484',
    hairStyle: 'back',
    hat: 'priest',
  });
  const Nash = makeCastVoxel({
    skin: 0xe8cc9d,
    hair: 0x734b2a,
    cloth: 0x5e764e,
    coat: 0x4c623e,
    belt: 0x6a4a30,
    collar: 0xd8c89c,
    arm: 0x5e764e,
    band: 0xd8c89c,
    eye: '#5a4a3a',
    hairStyle: 'spiky',
    scale: 0.76,
  });
  const Lily = makeCastVoxel({
    skin: 0xecd2aa,
    hair: 0x2b242c,
    cloth: 0x1b1c26,
    coat: 0x1b1c26,
    belt: 0xd8c89c,
    collar: 0xf2f2f4,
    arm: 0x1b1c26,
    band: 0xf2f2f4,
    eye: '#3b66b8',
    hairStyle: 'none',
    hat: 'veil',
    blush: true,
  });
  const TowerMaster = makeCastVoxel({
    skin: 0xdec096,
    hair: 0xcbd0d8,
    cloth: 0x3b2c4e,
    coat: 0x2d203d,
    cloak: 0x261a34,
    cloakTrim: 0xe0be58,
    belt: 0xdcb452,
    collar: 0xe6c86e,
    arm: 0x3b2c4e,
    band: 0xe0be58,
    eye: '#4b5a78',
    hairStyle: 'back',
  });
  const Thief = makeCastVoxel({
    skin: 0xd9b588,
    hair: 0x262124,
    cloth: 0x523c2c,
    coat: 0x3b2a1e,
    belt: 0x261c14,
    collar: 0x6b503b,
    arm: 0x523c2c,
    band: 0x2a1f16,
    pants: 0x282422,
    boot: 0x1a1614,
    eye: '#6e523a',
    hairStyle: 'spiky',
    smirk: true,
    stubble: true,
  });
  // Stolen emerald Four-Leaf Necklace held in the Thief's hand during the flashback
  const thiefPendant = new THREE.Group();
  const thiefGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.11, 0),
    new THREE.MeshStandardMaterial({ color: 0x4df08e, emissive: 0x1a683c, emissiveIntensity: 0.7, roughness: 0.25 }),
  );
  const thiefCord = new THREE.Mesh(
    new THREE.TorusGeometry(0.08, 0.014, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0xe6c14a, metalness: 0.75, roughness: 0.3 }),
  );
  thiefCord.position.y = 0.11;
  thiefPendant.add(thiefGem, thiefCord);
  thiefPendant.position.set(0, -0.36, 0.06);
  thiefPendant.visible = false;
  Thief.fR.add(thiefPendant);

  Orsi.root.position.set(-1.8, 0, -4);
  Nash.root.position.set(0.2, 0, -4);
  Lily.root.position.set(2.0, 0, -4);
  TowerMaster.root.position.set(0, 0.56, -14.0);
  Thief.root.position.set(-0.2, 0, -2.5);

  const sitPose = (m: CharacterRig, seated: boolean) => {
    m.hips.position.y = seated ? 0.56 : 0.98;
    m.hips.rotation.x = seated ? 0.04 : 0;
    m.legL.rotation.x = m.legR.rotation.x = seated ? -1.48 : 0;
    m.sL.rotation.x = m.sR.rotation.x = seated ? 1.48 : 0;
    m.armL.rotation.x = m.armR.rotation.x = seated ? -0.45 : 0;
    m.fL.rotation.x = m.fR.rotation.x = seated ? -0.65 : -0.22;
  };

  // Smooth human joint interpolation helpers (no GC allocations)
  const dampJoint = (
    part: THREE.Object3D,
    rx: number,
    ry: number,
    rz: number,
    alpha: number,
  ) => {
    part.rotation.x = lerp(part.rotation.x, rx, alpha);
    part.rotation.y = lerp(part.rotation.y, ry, alpha);
    part.rotation.z = lerp(part.rotation.z, rz, alpha);
  };

  const applyHumanIdle = (
    c: CharacterRig,
    t: number,
    dt: number,
    phase: number,
    speaking: boolean,
    headLookY = 0,
  ) => {
    const a = Math.min(1, 9.5 * dt);
    const breath = Math.sin(t * 2.1 + phase);
    const sway = Math.sin(t * 1.15 + phase);
    const talkWave = speaking ? Math.sin(t * 7.2 + phase) : 0;
    const talkBeat = speaking ? Math.sin(t * 4.1 + phase * 1.3) : 0;

    c.hips.position.y = lerp(c.hips.position.y, 0.98 + breath * 0.014, a);
    dampJoint(c.hips, 0.025 + breath * 0.015, sway * 0.035, sway * 0.028, a);

    // Relaxed unlocked legs
    dampJoint(c.legL, -0.05 + sway * 0.02, 0.04, 0.03, a);
    dampJoint(c.legR, 0.05 - sway * 0.02, -0.04, -0.03, a);
    dampJoint(c.sL, 0.09, 0, 0, a);
    dampJoint(c.sR, 0.08, 0, 0, a);

    // Expressive head scanning + talking nod
    const headY = headLookY + Math.sin(t * 0.65 + phase) * 0.1 + (speaking ? talkBeat * 0.08 : 0);
    const headX = Math.sin(t * 1.3 + phase) * 0.035 + (speaking ? talkWave * 0.07 : 0);
    dampJoint(c.head, headX, headY, sway * 0.02, a);

    // Natural arm hang or lively conversational gestures when speaking
    if (speaking) {
      dampJoint(c.armL, -0.38 - talkBeat * 0.28, 0.08, 0.16 + Math.abs(talkWave) * 0.06, a);
      dampJoint(c.fL, -0.85 - talkWave * 0.25, 0, 0, a);
      dampJoint(c.armR, -0.52 + talkWave * 0.34, -0.1, -0.16 - Math.abs(talkBeat) * 0.08, a);
      dampJoint(c.fR, -0.95 + talkBeat * 0.28, 0, 0, a);
    } else {
      dampJoint(c.armL, 0.04 + breath * 0.03, 0, 0.11 + sway * 0.015, a);
      dampJoint(c.fL, -0.26 - breath * 0.03, 0, 0, a);
      dampJoint(c.armR, 0.04 - breath * 0.03, 0, -0.11 - sway * 0.015, a);
      dampJoint(c.fR, -0.26 - breath * 0.03, 0, 0, a);
    }
  };

  // All 9 Magic Knight Captains seated at the Colosseum Balcony (in accurate canon colors!)
  const CAP_SPECS: Array<{
    n: string;
    hair: number;
    cloth: number;
    cloak: number;
    trim: number;
    st: 'spiky' | 'back' | 'side' | 'long';
    x: number;
    hat?: 'mask' | 'witch';
    mustache?: boolean;
  }> = [
    { n: 'Jack', hair: 0x2c5234, cloth: 0x2e643a, cloak: 0x3b8446, trim: 0xd8c058, st: 'spiky', x: -8 },
    { n: 'Charlotte', hair: 0xe6c86e, cloth: 0x2758a0, cloak: 0x2b5ea8, trim: 0xdfe4ee, st: 'long', x: -6 },
    { n: 'Nozel', hair: 0xd2d6e2, cloth: 0x5c6d92, cloak: 0xcbd2de, trim: 0x90a0c4, st: 'long', x: -4 },
    { n: 'Fuegoleon', hair: 0xc43928, cloth: 0x8c1e22, cloak: 0xb83030, trim: 0xe6be4c, st: 'back', x: -2 },
    { n: 'William', hair: 0xc8b470, cloth: 0x293a6e, cloak: 0xe6c14a, trim: 0x3a4d84, st: 'side', x: 0, hat: 'mask' },
    { n: 'Dorothy', hair: 0xd984b4, cloth: 0xd86b64, cloak: 0xe47b6f, trim: 0xf4d482, st: 'long', x: 4, hat: 'witch' },
    { n: 'Kaiser', hair: 0x5c4a5a, cloth: 0x4b2b6c, cloak: 0x5d3282, trim: 0xd4b656, st: 'side', x: 6, mustache: true },
    { n: 'Rill', hair: 0x76c8c0, cloth: 0x2a7a7a, cloak: 0x3ca39c, trim: 0xe4d480, st: 'side', x: 8 },
  ];

  const CAP = CAP_SPECS.map((sp) => {
    const m = makeCastVoxel({
      skin: 0xe8cc9d,
      hair: sp.hair,
      cloth: sp.cloth,
      cloak: sp.cloak,
      cloakTrim: sp.trim,
      belt: 0xe0c050,
      collar: 0xf0e8d0,
      arm: sp.cloth,
      band: 0xe0c050,
      eye: '#3c5a8a',
      hairStyle: sp.st,
      hat: sp.hat,
      mustache: sp.mustache,
    });
    // Seat chair back behind each captain
    const chair = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 1.45, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x5c3924, roughness: 0.8 }),
    );
    chair.position.set(0, 0.1, -0.38);
    m.hips.add(chair);
    m.root.position.set(sp.x, 7.2, -35.0);
    sitPose(m, true);
    return { n: sp.n, m };
  });
  CYa.root.position.set(2, 7.2, -35.0);
  sitPose(CYa, true);

  // Hand-raise state for all 9 Magic Knight Captains (indices 0..7 = CAP, 8 = Yami)
  const captainRaise = new Array<number>(9).fill(0);
  const captainRaiseTarget = new Array<number>(9).fill(0);
  const scriptedRigs = new Set<CharacterRig>();

  const poseSeatedCaptain = (m: CharacterRig, idx: number, t: number, dt: number, speaking: boolean) => {
    captainRaise[idx] = lerp(captainRaise[idx], captainRaiseTarget[idx], Math.min(1, 9.5 * dt));
    const raise = ease(clamp(captainRaise[idx], 0, 1));
    const phase = idx * 0.9;
    const breath = Math.sin(t * 2.0 + phase);
    const a = Math.min(1, 12 * dt);

    m.hips.position.y = lerp(m.hips.position.y, 0.98 + breath * 0.012, a);
    dampJoint(m.hips, lerp(0.04, -0.07, raise), Math.sin(t * 0.55 + phase) * 0.04, 0, a);
    dampJoint(m.legL, -1.48, 0.04, 0.04, a);
    dampJoint(m.legR, -1.48, -0.04, -0.04, a);
    dampJoint(m.sL, 1.48, 0, 0, a);
    dampJoint(m.sR, 1.48, 0, 0, a);

    const headLook = Math.sin(t * 0.5 + phase) * 0.14;
    const headPitch = lerp(0.03, -0.06, raise) + (speaking ? Math.sin(t * 6.5) * 0.05 : 0);
    dampJoint(m.head, headPitch, headLook, 0, a);

    // Left arm rests on lap/armrest or gestures gently when speaking
    const lArmX = speaking ? -0.65 + Math.sin(t * 4.8) * 0.18 : -0.46 + breath * 0.02;
    dampJoint(m.armL, lArmX, 0.06, 0.14, a);
    dampJoint(m.fL, speaking ? -0.95 + Math.cos(t * 5.2) * 0.16 : -0.72, 0, 0, a);

    // Right arm smoothly shoots straight up into the sky when choosing an examinee!
    const rArmX = lerp(-0.46 + breath * 0.02, -2.92, raise);
    const rArmZ = lerp(-0.14, -0.18, raise);
    const rForeX = lerp(-0.72, -0.08, raise);
    dampJoint(m.armR, rArmX, 0, rArmZ, a);
    dampJoint(m.fR, rForeX, 0, 0, a);
  };

  // Floating Remade Spell Grimoires (open in an animated V-pose with glowing inner sigil!)
  const floaters: FloatingGrimoire[] = [];
  const createFloater = (
    rig: CharacterRig,
    coverColor: number,
    cloverLeaves: number,
    emblemColor: number,
    sigilVariant: MagicSigilVariant,
    sigilStroke: string,
    sigilInner: string,
    shouldShow: () => boolean,
    side = 1,
  ) => {
    const grim = buildAnimeGrimoire({
      coverColor,
      cloverLeaves,
      emblemColor,
      metalColor: emblemColor,
      sigilVariant,
      sigilStroke,
      sigilInner,
      scale: 0.55,
    });
    grim.group.visible = false;
    scene.add(grim.group);
    floaters.push({
      rig,
      group: grim.group,
      pv: grim.pv,
      bk: grim.bk,
      innerSigil: grim.innerSigil,
      shouldShow,
      k: 0,
      side,
    });
  };

  // Sekke's Bronze Magic Sphere + Orbiting Bronze Sigil + Homing Bronze Lizards
  const bronzeSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.9, 24, 16),
    new THREE.MeshStandardMaterial({
      color: 0xc9853f,
      roughness: 0.35,
      metalness: 0.7,
      transparent: true,
      opacity: 0.44,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const bronzeSigil = new THREE.Mesh(
    new THREE.CircleGeometry(2.35, 36),
    new THREE.MeshBasicMaterial({
      map: createMagicCircleTexture('#e8a248', '#ffe49e', 'bronze', maxAniso),
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  bronzeSigil.rotation.x = -Math.PI / 2;
  bronzeSigil.position.y = -1.26;
  bronzeSphere.add(bronzeSigil);
  bronzeSphere.visible = false;
  scene.add(bronzeSphere);

  interface BronzeLizard {
    group: THREE.Group;
  }
  const lizards: BronzeLizard[] = [];

  interface MagicBolt {
    mesh: THREE.Group;
    vx: number;
    vz: number;
    speed: number;
    turnRate: number;
    kind: 'wind' | 'bronze' | 'dark';
    life: number;
  }
  const magicBolts: MagicBolt[] = [];

  const windBoltGeo = new THREE.SphereGeometry(0.28, 12, 10);
  const windBoltRingGeo = new THREE.TorusGeometry(0.42, 0.045, 6, 16);
  const windBoltMat = new THREE.MeshBasicMaterial({ color: 0x72f2b0 });
  const windBoltRingMat = new THREE.MeshBasicMaterial({
    color: 0xbefae0,
    transparent: true,
    opacity: 0.85,
  });

  const bronzeBoltGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const bronzeBoltMat = new THREE.MeshStandardMaterial({
    color: 0xd88c42,
    roughness: 0.3,
    metalness: 0.78,
  });

  const darkWaveGeo = new THREE.TorusGeometry(1.15, 0.14, 8, 20, Math.PI * 0.85);
  const darkWaveMat = new THREE.MeshBasicMaterial({ color: 0x9b3dff });
  const darkCoreMat = new THREE.MeshBasicMaterial({
    color: 0x160a22,
    transparent: true,
    opacity: 0.9,
  });

  // ========== GAME STATE ==========
  const S = {
    started: false,
    chapter: 1 as 1 | 2,
    sceneName: 'hage' as SceneName,
    sceneLabel: 'Hage Village · Grimoire Tower',
    A: {
      x: -5,
      z: 0,
      st: 'idle' as AstaActionState,
      t: 0,
      hp: 100,
      guardStamina: 100,
      blockTime: 0,
      combo: 0,
      lastSlash: -9,
      hitDealt: false,
      ry: Math.PI,
      dx: 0,
      dz: 0,
      vx: 0,
      vz: 0,
      walkPhase: 0,
      backpedal: false,
    },
    E: {
      x: 6,
      z: 0,
      zt: 0,
      st: 'idle' as EnemyState,
      t: 0,
      hp: 100,
      castTime: -9,
      name: 'REVCHI SALIK',
      title: 'Chain Magic',
      visible: true,
    },
    t: 0,
    timeScale: 1,
    freeze: 0,
    shake: 0,
    invuln: 0,
    lock: true,
    cine: false,
    sword: false,
    phase: 0,
    p1Time: 0,
    chainCd: 2.0,
    strafeCd: 2.0,
    dmgMult: 1,
    spdMult: 1,
    tone: '',
    bond: 0,
    mirSekke: false,
    ch2Active: false,
    yunoCaptive: true,
    yunoCastTime: -9,
    salimCastTime: -9,
    lizardsOn: false,
    lizardCd: 0,
    lizardSpeed: 1,
    drillMode: 'none' as 'none' | 'yuno' | 'yami',
    drillCd: 0,
    exploreMode: 'none' as 'none' | 'capital',
    shieldBlessing: false,
    bindTimer: 0,
    skipFlag: false,
    look: new THREE.Vector3(0, 1.5, -10),
    fiveLeafGrimoire: null as THREE.Group | null,
    grimGlowAlpha: 0,
    impAnswer: 0,
    styleName: 'Rush',
    vowName: 'Vow',
  };

  createFloater(CE, 0x2e8a4a, 3, 0xffd166, 'chain', '#c074ff', '#ff477e', () => !S.ch2Active && S.t - S.E.castTime < 1.15);
  createFloater(CY, 0x2b6248, 4, 0xffe066, 'wind', '#72f2b0', '#7fe8ff', () => S.t - S.yunoCastTime < 1.6);
  createFloater(CN, 0xb87333, 3, 0xffd166, 'bronze', '#e8a248', '#ffe49e', () => S.ch2Active && S.t - S.E.castTime < 1.2);
  createFloater(CS, 0x4a1a6a, 3, 0xffd166, 'dark', '#b66eff', '#ff477e', () => S.t - S.salimCastTime < 1.4);

  const bursts: ParticleBurst[] = [];
  const rings: RingFx[] = [];
  const slashTrails: SlashTrail[] = [];

  const K: Record<string, boolean> = {};
  let blockInputHeld = false;
  let parryBannerText: string | null = null;
  let parryBannerTimer: number | null = null;
  let flashColor: string | null = null;
  let flashTimer: number | null = null;
  let speedLinesActive = false;
  let sepiaActive = false;
  let bwActive = false;
  let paused = false;
  let camWide = prefs.camWide;
  let reducedShake = prefs.reducedShake;
  let contextLost = false;
  let minimapRect: { x: number; y: number; w: number; h: number } | null = null;
  let activeRunId = 0;
  let dialogueState: { who: string; text: string } | null = null;
  let captionText: string | null = null;
  let hintText: string | null = null;
  let hintTimer: number | null = null;
  let choiceState: HudSnapshot['choice'] = null;
  let endingState: HudSnapshot['ending'] = null;
  let activeSkipResolver: (() => void) | null = null;
  let activeChoiceResolver: ((idx: number) => void) | null = null;
  let nearestNpc: { id: number; name: string; role: string; lines: string[]; x: number; z: number } | null = null;
  let isTalkingNpc = false;
  let camDragActive = false;
  let camDragLastX = 0;
  const activeTimers = new Set<() => void>();

  const persistPrefs = () => {
    savePrefs({
      muted: sound.muted,
      volume: sound.volumePercent,
      camWide,
      reducedShake,
    });
  };

  const applySceneAtmosphere = (name: SceneName, hageMode: HageMode | boolean = 'towerExterior') => {
    const mode: HageMode =
      hageMode === true ? 'towerExterior' : hageMode === false ? 'church' : hageMode;
    world.setScene(name, mode);
    if (name === 'wild') {
      scene.background = skyNight;
      sceneFog.color.setHex(0x161f3b);
      sceneFog.near = 34;
      sceneFog.far = 138;
      hemiLight.color.setHex(0x4c68a6);
      hemiLight.groundColor.setHex(0x26211e);
      hemiLight.intensity = 0.44;
      sun.color.setHex(0x9ab4f0);
      sun.intensity = 0.54;
    } else if (name === 'capital') {
      scene.background = skyRoyal;
      sceneFog.color.setHex(0xd6eaf8);
      sceneFog.near = 48;
      sceneFog.far = 185;
      hemiLight.color.setHex(0xd8ecff);
      hemiLight.groundColor.setHex(0x907e62);
      hemiLight.intensity = 0.7;
      sun.color.setHex(0xfff7e6);
      sun.intensity = 1.42;
    } else if (name === 'colo') {
      scene.background = skyRoyal;
      sceneFog.color.setHex(0xd8e8f4);
      sceneFog.near = 88;
      sceneFog.far = 265;
      hemiLight.color.setHex(0xdaecff);
      hemiLight.groundColor.setHex(0x948064);
      hemiLight.intensity = 0.72;
      sun.color.setHex(0xfff2d6);
      sun.intensity = 1.45;
    } else if (mode === 'churchInterior') {
      scene.background = new THREE.Color(0x221712);
      sceneFog.color.setHex(0x2b1e16);
      sceneFog.near = 18;
      sceneFog.far = 52;
      hemiLight.color.setHex(0xffdca8);
      hemiLight.groundColor.setHex(0x523624);
      hemiLight.intensity = 0.85;
      sun.color.setHex(0xffd28a);
      sun.intensity = 0.95;
    } else if (mode === 'towerInterior') {
      scene.background = new THREE.Color(0x1e1824);
      sceneFog.color.setHex(0x2a222b);
      sceneFog.near = 26;
      sceneFog.far = 76;
      hemiLight.color.setHex(0xffdfa8);
      hemiLight.groundColor.setHex(0x524234);
      hemiLight.intensity = 0.88;
      sun.color.setHex(0xffe0a6);
      sun.intensity = 1.15;
    } else if (mode === 'flashback') {
      scene.background = new THREE.Color(0xc7d2de);
      sceneFog.color.setHex(0xc7d2de);
      sceneFog.near = 22;
      sceneFog.far = 72;
      hemiLight.color.setHex(0xdfe8f2);
      hemiLight.groundColor.setHex(0x8893a2);
      hemiLight.intensity = 0.82;
      sun.color.setHex(0xf4ecd8);
      sun.intensity = 1.05;
    } else {
      scene.background = skyHage;
      sceneFog.color.setHex(0xcce2f2);
      sceneFog.near = 44;
      sceneFog.far = 175;
      hemiLight.color.setHex(0xd2e9ff);
      hemiLight.groundColor.setHex(0x7e6d52);
      hemiLight.intensity = 0.65;
      sun.color.setHex(0xfff0d6);
      sun.intensity = 1.35;
    }
  };

  const getObjective = (): string | null => {
    if (!S.started || S.cine || S.lock || endingState) return null;
    if (S.exploreMode === 'capital') {
      const dist = Math.max(0, Math.round(Math.hypot(S.A.z, -S.A.x + 24.0)));
      if (S.A.z < -6.5) {
        return `Explore streets & talk ([E]) · Head East to Boulevard, then North to Colosseum (${dist}m)`;
      }
      if (S.A.z > 6.5) {
        return `Explore streets & talk ([E]) · Head West to Boulevard, then North to Colosseum (${dist}m)`;
      }
      return `Explore streets & talk ([E]) · Follow golden arrows North to Colosseum (${dist}m)`;
    }
    if (S.phase <= 0) return null;
    if (S.bindTimer > 0) {
      return S.sword
        ? 'Cleave free from Chain Magic (Slash: Enter / Click)'
        : 'Break free from chains (Mash Dodge: Space / Shift)';
    }
    if (S.drillMode === 'yuno') {
      return 'Cut or Block Yuno’s Wind Orbs (Enter / Click or Hold F)';
    }
    if (S.drillMode === 'yami') {
      return 'Parry, Cut, or Clash with Yami’s Dark Magic waves (F / Enter / Space)';
    }
    if (!S.ch2Active && S.phase === 1) {
      return 'Dodge Revchi’s chasing chains (WASD + Space / Shift)';
    }
    if (!S.ch2Active && S.phase === 3) {
      return 'Cut or Parry chains (Enter / Hold F), then defeat Revchi';
    }
    if (S.ch2Active && S.phase === 2) {
      return 'Cut or Block Sekke’s Bronze attacks, then shatter his sphere';
    }
    return null;
  };

  const emitHud = () => {
    const minimapVisible =
      S.started && !S.cine && !paused && !endingState && !choiceState && !contextLost;
    onHudChange({
      started: S.started,
      cine: S.cine,
      locked: S.lock,
      canSkip: S.started && !endingState && !choiceState && (S.lock || S.cine),
      chapter: S.chapter,
      sceneLabel: S.sceneLabel,
      phase: S.phase,
      hasSword: S.sword,
      astaHp: Math.max(0, Math.round(S.A.hp)),
      guardStamina: Math.max(0, Math.round(S.A.guardStamina)),
      isBlocking: S.A.st === 'block',
      isBound: S.bindTimer > 0,
      bindProgress: S.bindTimer > 0 ? clamp(1 - S.bindTimer / 1.5, 0, 1) : 0,
      bindCanSwordBreak: S.bindTimer > 0 && S.sword,
      comboCount: S.A.combo,
      enemyName: S.E.name,
      enemyTitle: S.E.title,
      enemyHp: Math.max(0, Math.round(S.E.hp)),
      enemyVisible: S.E.visible && !S.cine && S.phase > 0,
      dialogue: dialogueState,
      caption: captionText,
      hint: hintText,
      choice: choiceState,
      ending: endingState,
      muted: sound.muted,
      volume: sound.volumePercent,
      paused,
      camWide,
      reducedShake,
      objective: getObjective(),
      contextLost,
      flashColor,
      speedLines: speedLinesActive,
      sepia: sepiaActive,
      bw: bwActive,
      parryBanner: parryBannerText,
      minimapVisible,
      talkTarget:
        S.exploreMode === 'capital' && !S.lock && !dialogueState && !isTalkingNpc && nearestNpc
          ? { name: nearestNpc.name, role: nearestNpc.role }
          : null,
    });
  };

  const triggerFlash = (col = '#ffffff') => {
    flashColor = col;
    emitHud();
    if (flashTimer !== null) clearTimeout(flashTimer);
    flashTimer = window.setTimeout(() => {
      flashColor = null;
      emitHud();
    }, 75);
  };

  const showParryBanner = (txt: string) => {
    parryBannerText = txt;
    emitHud();
    if (parryBannerTimer !== null) clearTimeout(parryBannerTimer);
    parryBannerTimer = window.setTimeout(() => {
      parryBannerText = null;
      emitHud();
    }, 750);
  };

  const showHint = (txt: string) => {
    hintText = txt;
    emitHud();
    if (hintTimer !== null) clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => {
      hintText = null;
      emitHud();
    }, 4500);
  };

  const RUN_ABORTED = 'RUN_ABORTED';

  const assertRun = (runId: number) => {
    if (disposed || runId !== activeRunId) {
      throw new Error(RUN_ABORTED);
    }
  };

  const sleep = (ms: number, runId = activeRunId) =>
    new Promise<void>((resolve, reject) => {
      if (disposed || runId !== activeRunId) {
        reject(new Error(RUN_ABORTED));
        return;
      }
      if (S.skipFlag) {
        resolve();
        return;
      }
      let remaining = ms;
      let prev = performance.now();
      let raf = 0;
      const done = () => {
        cancelAnimationFrame(raf);
        activeTimers.delete(done);
        if (disposed || runId !== activeRunId) reject(new Error(RUN_ABORTED));
        else resolve();
      };
      const step = (now: number) => {
        const dtMs = Math.min(100, Math.max(0, now - prev));
        prev = now;
        if (disposed || runId !== activeRunId) {
          done();
          return;
        }
        if (S.skipFlag) {
          done();
          return;
        }
        if (!paused && !contextLost) {
          remaining -= dtMs;
          if (remaining <= 0) {
            done();
            return;
          }
        }
        raf = requestAnimationFrame(step);
      };
      activeTimers.add(done);
      raf = requestAnimationFrame(step);
    });

  const tween = (ms: number, fn: (k: number) => void, runId = activeRunId) =>
    new Promise<void>((resolve, reject) => {
      if (disposed || runId !== activeRunId) {
        reject(new Error(RUN_ABORTED));
        return;
      }
      if (S.skipFlag) {
        fn(1);
        resolve();
        return;
      }
      let elapsed = 0;
      let prev = performance.now();
      const step = (now: number) => {
        const dtMs = Math.min(80, Math.max(0, now - prev));
        prev = now;
        if (disposed || runId !== activeRunId) {
          reject(new Error(RUN_ABORTED));
          return;
        }
        if (S.skipFlag) {
          fn(1);
          resolve();
          return;
        }
        if (!paused && !contextLost) {
          elapsed += dtMs;
        }
        const k = Math.min(1, elapsed / ms);
        fn(k);
        if (k < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });

  const until = (pred: () => boolean, runId = activeRunId) =>
    new Promise<void>((resolve, reject) => {
      const iv = window.setInterval(() => {
        if (disposed || runId !== activeRunId) {
          clearInterval(iv);
          reject(new Error(RUN_ABORTED));
          return;
        }
        if (!paused && !contextLost && pred()) {
          clearInterval(iv);
          resolve();
        }
      }, 60);
    });

  const say = (who: string, text: string, ms = 2700, runId = activeRunId) =>
    new Promise<void>((resolve, reject) => {
      if (disposed || runId !== activeRunId) {
        reject(new Error(RUN_ABORTED));
        return;
      }
      if (S.skipFlag) {
        resolve();
        return;
      }
      dialogueState = { who, text };
      emitHud();
      sound.sfx(520, 0.03, 'triangle', 0.02);
      let remaining = ms;
      let prev = performance.now();
      let raf = 0;
      let settled = false;
      const finish = (aborted = false) => {
        if (settled) return;
        settled = true;
        cancelAnimationFrame(raf);
        dialogueState = null;
        if (activeSkipResolver === finishSkip) activeSkipResolver = null;
        emitHud();
        if (aborted || disposed || runId !== activeRunId) reject(new Error(RUN_ABORTED));
        else resolve();
      };
      const finishSkip = () => finish(false);
      activeSkipResolver = finishSkip;
      const step = (now: number) => {
        const dtMs = Math.min(100, Math.max(0, now - prev));
        prev = now;
        if (disposed || runId !== activeRunId) {
          finish(true);
          return;
        }
        if (S.skipFlag) {
          finish(false);
          return;
        }
        if (!paused && !contextLost) {
          remaining -= dtMs;
          if (remaining <= 0) {
            finish(false);
            return;
          }
        }
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });

  const talk = (who: string, text: string, ms = 2700) => {
    void say(who, text, ms).catch(() => undefined);
  };

  const cap = async (text: string, ms: number, runId = activeRunId) => {
    captionText = text;
    emitHud();
    await sleep(ms, runId);
    captionText = null;
    emitHud();
    await sleep(380, runId);
  };

  const setCine = (on: boolean) => {
    if (!on) S.skipFlag = false;
    S.cine = on;
    emitHud();
  };

  // VFX helpers
  const spawnBurst = (x: number, y: number, z: number, col = 0xfff2b0, n = 18) => {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(n * 3);
    const velocities: Array<[number, number, number]> = [];
    for (let i = 0; i < n; i++) {
      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
      velocities.push([(Math.random() - 0.5) * 9, Math.random() * 6.5, (Math.random() - 0.5) * 7]);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: col,
        size: 0.34,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    scene.add(points);
    bursts.push({ points, velocities, life: 0.5 });
  };

  const spawnRing = (x: number, y: number, z: number, col: number) => {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.85, 32),
      new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(camera.position);
    scene.add(mesh);
    rings.push({ mesh, life: 0.4 });
  };

  const spawnSlashTrail = () => {
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 2.05, 22, 1, 0.7, 2.7),
      new THREE.MeshBasicMaterial({
        color: S.A.combo === 2 ? 0xff4e5e : 0xf4dfaa,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    mesh.rotation.y = Math.PI / 2;
    if (S.A.combo === 1) mesh.rotation.x = 0.65;
    if (S.A.combo === 2) mesh.rotation.z = -0.3;
    mesh.position.set(0, 1.48, 0.35);
    CA.root.add(mesh);
    slashTrails.push({ mesh, life: 0.24 });
  };

  const spawnBronzeLizard = () => {
    const g = new THREE.Group();
    const matL = new THREE.MeshStandardMaterial({ color: 0xc9833d, roughness: 0.36, metalness: 0.72 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.85, 6), matL);
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.28), matL);
    head.position.z = 0.48;
    g.add(head);
    [-1, 1].forEach((s) =>
      [-0.2, 0.2].forEach((z) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.07), matL);
        leg.position.set(s * 0.18, -0.04, z);
        leg.rotation.y = s * 0.5;
        g.add(leg);
      }),
    );
    g.position.set(S.E.z, 0.38, -S.E.x + 0.8);
    scene.add(g);
    S.E.castTime = S.t;
    sound.sfx(310, 0.18, 'triangle', 0.07);
    lizards.push({ group: g });
  };

  const spawnMagicBolt = (kind: 'wind' | 'bronze' | 'dark', angleOffset = 0) => {
    const g = new THREE.Group();
    if (kind === 'wind') {
      g.add(new THREE.Mesh(windBoltGeo, windBoltMat));
      const ring = new THREE.Mesh(windBoltRingGeo, windBoltRingMat);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
    } else if (kind === 'bronze') {
      g.add(new THREE.Mesh(bronzeBoltGeo, bronzeBoltMat));
    } else {
      const arc = new THREE.Mesh(darkWaveGeo, darkWaveMat);
      arc.rotation.x = Math.PI / 2;
      arc.rotation.z = Math.PI * 0.075;
      g.add(arc);
      const inner = new THREE.Mesh(darkWaveGeo, darkCoreMat);
      inner.rotation.x = Math.PI / 2;
      inner.rotation.z = Math.PI * 0.075;
      inner.scale.setScalar(0.84);
      g.add(inner);
    }

    const sx = S.E.z;
    const sz = -S.E.x + 0.8;
    const tx = S.A.z;
    const tz = -S.A.x;
    const baseAngle = Math.atan2(tx - sx, tz - sz) + angleOffset;
    const speed = kind === 'dark' ? 9.6 : kind === 'bronze' ? 8.8 : 7.8;

    g.position.set(sx, kind === 'dark' ? 1.05 : 1.25, sz);
    g.rotation.y = baseAngle;
    scene.add(g);

    magicBolts.push({
      mesh: g,
      vx: Math.sin(baseAngle),
      vz: Math.cos(baseAngle),
      speed,
      turnRate: kind === 'wind' ? 1.45 : kind === 'bronze' ? 0.9 : 0.35,
      kind,
      life: 4.5,
    });
  };

  // Damage & Parry callbacks
  const hurtAsta = (shouldWrap = false) => {
    S.A.hp = Math.max(S.A.hp - 14, S.phase === 1 ? 24 : 0);
    if (S.A.hp <= 0) {
      S.A.hp = 30;
      showHint('Not yet! Get back up and keep swinging!');
    }
    S.invuln = 0.9;
    S.freeze = 0.06;
    S.shake = 0.5;
    spawnBurst(S.A.z, 1.3, -S.A.x, 0xff5a6e, 20);
    triggerFlash('#ff2d55');

    if (shouldWrap && S.bindTimer <= 0) {
      S.bindTimer = 1.5;
      S.A.st = 'bound';
      S.A.t = 0;
      chainSys.startWrapAround(S.A.z, -S.A.x);
      sound.sfxChainBind();
      showHint(
        S.sword
          ? 'CHAINED! Press Slash (Enter / Click) to cleave free with your Demon-Slayer Sword!'
          : 'CHAINED! Mash Dodge (Space / Shift) to break free!',
      );
    } else {
      S.A.st = 'hurt';
      S.A.t = 0;
      sound.sfx(115, 0.22, 'sawtooth', 0.08);
    }
  };

  const handleNullifyBySlash = (x: number, y: number, z: number) => {
    spawnRing(x, y, z, 0xff8098);
    spawnBurst(x, y, z, 0xa8ecff, 28);
    sound.sfxDispel();
    S.freeze = 0.055;
    triggerFlash('#d9f5ff');
    showParryBanner('CHAIN NULLIFIED');
  };

  const handleNullifyByBlock = (x: number, y: number, z: number, perfectParry: boolean) => {
    if (!perfectParry) {
      S.A.guardStamina = Math.max(0, S.A.guardStamina - 18);
    }
    S.invuln = Math.max(S.invuln, 0.35);
    S.freeze = perfectParry ? 0.09 : 0.05;
    S.shake = perfectParry ? 0.45 : 0.22;
    spawnRing(x, y, z, perfectParry ? 0xffd166 : 0x9fe8ff);
    spawnBurst(x, y, z, perfectParry ? 0xff4d6d : 0xcfefff, perfectParry ? 36 : 22);
    sound.sfxSwordClang(perfectParry);
    triggerFlash(perfectParry ? '#ffe6a8' : '#cfefff');
    showParryBanner(perfectParry ? 'ANTI-MAGIC PARRY!' : 'BLOCKED!');
  };

  const hitEnemy = () => {
    const baseDmg = [9, 9, 16][S.A.combo] * S.dmgMult;
    S.E.hp -= baseDmg;
    S.E.st = 'hurt';
    S.E.t = 0;
    S.E.x = Math.min(8.5, S.E.x + 0.45);
    S.freeze = S.A.combo === 2 ? 0.11 : 0.065;
    S.shake = S.A.combo === 2 ? 0.72 : 0.35;
    spawnBurst(S.E.z, 1.4, -S.E.x, 0xfff2b0, 22);
    sound.sfx(240, 0.12, 'sawtooth', 0.08);
    speedLinesActive = true;
    emitHud();
    window.setTimeout(() => {
      speedLinesActive = false;
      emitHud();
    }, 120);
  };

  // Camera Director
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const orb = (cx: number, cz: number, r: number, a: number, h: number) =>
    V(cx + Math.sin(a) * r, h, cz + Math.cos(a) * r);

  const CD = { shot: 'title', t0: performance.now(), cut: true, fov: 46, sm: 0, roll: 0, pz: 0 };
  const setShot = (name: string, cut = true) => {
    CD.shot = name;
    CD.t0 = performance.now();
    CD.cut = cut;
  };

  const SHOTS: Record<string, (s: number) => [THREE.Vector3, THREE.Vector3, number, number]> = {
    title(s) {
      return [V(-6 + Math.sin(s * 0.18) * 3, 5.2 + Math.cos(s * 0.25) * 0.6, 5.5), V(-2, 3.2, -16), 48, 4];
    },
    follow() {
      const backX = -Math.sin(S.A.ry);
      const backZ = -Math.cos(S.A.ry);
      if (S.exploreMode === 'capital') {
        const wideY = camWide ? 1.05 : 0;
        const wideZ = camWide ? 2.2 : 0;
        const dist = 6.1 + wideZ;
        return [
          V(S.A.z + backX * dist, 3.05 + wideY, -S.A.x + backZ * dist),
          V(S.A.z - backX * 8.5, 1.8, -S.A.x - backZ * 8.5),
          50 + (camWide ? 5 : 0),
          7.5,
        ];
      }
      const g = clamp(S.E.x - S.A.x, 2, 14);
      CD.sm = lerp(CD.sm, S.A.st === 'run' ? 1 : 0, 0.06);
      const wideY = camWide ? 1.15 : 0;
      const wideZ = camWide ? 2.5 : 0;
      const wideFov = camWide ? 5 : 0;
      const dist = 5.7 + g * 0.22 + wideZ;
      return [
        V(S.A.z + backX * dist, 2.75 + g * 0.08 + wideY, -S.A.x + backZ * dist),
        V(lerp(S.A.z - backX * 7, S.E.z, 0.38), 1.5, lerp(-S.A.x - backZ * 7, -S.E.x, 0.38)),
        46 + g * 0.7 + CD.sm * 3 + wideFov,
        6.2,
      ];
    },
    crane(s) {
      const k = ease(clamp(s / 2.8, 0, 1));
      return [V(lerp(-9, S.A.z + 1.3, k), lerp(15, 2.7, k), lerp(-S.A.x - 2, -S.A.x + 6.2, k)), V(0, 1.4, -S.A.x - 8), lerp(64, 46, k), 14];
    },
    faceRev(s) {
      return [V(S.E.z - 0.9 + s * 0.05, 1.75, -S.E.x + 2.8 - s * 0.06), V(S.E.z, 2.15, -S.E.x), 30, 14];
    },
    faceAsta(s) {
      const h = S.A.st === 'kneel' ? 1.45 : 2.15;
      return [V(S.A.z + 0.8, h, -S.A.x - 2.7 + s * 0.05), V(S.A.z, h + 0.05, -S.A.x), 30, 14];
    },
    kneel(s) {
      return [orb(S.A.z, -S.A.x, 4.2, Math.PI - 0.9 + s * 0.16, 1.2 + s * 0.05), V(S.A.z, 1.2, -S.A.x), 40, 10];
    },
    yuno(s) {
      return [V(2.2 + s * 0.05, 1.7, -8.3), V(3.4, 1.5, -11), 34, 14];
    },
    yunoF(s) {
      return [V(2.2 + s * 0.05, 1.8, -8.3), V(3.4, 2, -11), 32, 14];
    },
    tower() {
      return [V(S.A.z + 1.5, 2.2, -S.A.x + 3.5), V(0, 5, -13), 50, 10];
    },
    grim(s) {
      return [V(S.A.z - 3.1, 1.4, -S.A.x + 1.3 - s * 0.1), V(S.A.z - 0.3, 0.9, -S.A.x - 1.05), 40, 12];
    },
    open() {
      return [V(S.A.z - 2.6, 1.7, -S.A.x + 0.7), V(S.A.z - 0.3, 1.9, -S.A.x - 1.05), 56, 10];
    },
    grab() {
      return [V(S.A.z - 2.3, 1.9, -S.A.x + 0.4), V(S.A.z - 0.4, 2.1, -S.A.x - 0.8), 45, 12];
    },
    rise(s) {
      return [orb(S.A.z, -S.A.x, 3.2, Math.PI * 1.1 + s * 0.9, 1.5), V(S.A.z, 1.7, -S.A.x), 40, 12];
    },
    finish(s) {
      const m = -(S.A.x + S.E.x) / 2;
      return [V(clamp(S.A.z + 5.6 - s * 0.4, -6.1, 6.1), 1.35, m), V((S.A.z + S.E.z) / 2, 1.5, m), 36, 10];
    },
    fbWide(s) {
      return [V(-3.4 + s * 0.15, 2.2, 5.4), V(0.3, 1.0, -0.8), 44, 9];
    },
    fbThief(s) {
      return [V(1.2 - s * 0.04, 1.55, 0.7), V(-0.2, 1.45, -2.4), 34, 12];
    },
    fbYuno(s) {
      return [V(0.1 + s * 0.04, 1.35, 3.6), V(1.55, 1.2, 1.35), 34, 12];
    },
    fbAsta(s) {
      const h = S.A.st === 'kneel' ? 0.95 : 1.3;
      return [V(S.A.z + 1.1, h, -S.A.x - 2.6 + s * 0.04), V(S.A.z, h, -S.A.x), 32, 12];
    },
    victory(s) {
      return [orb(S.A.z, -S.A.x, 5, Math.PI - 0.5 - s * 0.12, 1.6 + s * 0.12), V(S.A.z, 1.8, -S.A.x), 42, 10];
    },
    send() {
      return [V(2, 2.4, 9.5), V(0, 2.2, -5), 50, 8];
    },
    dinner(s) {
      return [V(-3.4 + s * 0.14, 2.35, 3.55), V(0.1, 1.05, -0.65), 44, 8];
    },
    dinnerFamily(s) {
      return [V(0.2 + s * 0.08, 1.85, 2.2), V(0.0, 1.25, -1.85), 40, 10];
    },
    dinnerBoys(s) {
      return [V(-2.2 + s * 0.06, 1.75, -1.6), V(0.0, 1.15, 0.85), 40, 10];
    },
    duo() {
      return [V(-3.2, 2.1, 6.4), V(1.2, 1.7, 3.7), 44, 8];
    },
    asta2(s) {
      return [V(1.6, 1.7, 6.6 - s * 0.05), V(0, 1.9, 5), 32, 12];
    },
    trail() {
      return [V(-6, 2.4, -S.A.x + 6), V(-1, 1.5, -S.A.x - 6), 50, 8];
    },
    trailSide(s) {
      return [V(-5.8 + Math.sin(s * 0.6) * 0.45, 2.45, -S.A.x + 3.6), V(-0.5, 1.45, -S.A.x - 3.6), 48, 7];
    },
    trailAhead(s) {
      return [V(4.6 - s * 0.18, 2.15, -S.A.x - 8.2), V(-0.4, 1.5, -S.A.x + 0.5), 44, 7];
    },
    trailAerial(s) {
      return [V(5.8, 6.2 - Math.sin(s * 0.5) * 0.5, -S.A.x + 6.4), V(-0.4, 1.6, -S.A.x - 4.5), 54, 6];
    },
    camp() {
      return [V(-1.5, 1.8, 5.8), V(1.6, 0.9, 2), 46, 8];
    },
    ridge(s) {
      return [V(-8 + s * 0.6, 7, 18), V(0, 7, -30), 50, 5];
    },
    gate() {
      return [V(1.2, 2.1, 8.5), V(0, 6, -22), 52, 8];
    },
    colo(s) {
      return [V(-46 + s * 2.2, 26, 46 - s * 1.1), V(0, 7.5, -4), 56, 5];
    },
    arena(s) {
      return [V(0, 9 - s * 0.2, 12), V(0, 0.6, -1), 56, 6];
    },
    yamiF(s) {
      return [V(0.9 + s * 0.04, 1.85, 5.2), V(2.6, 2.05, 2.4), 30, 12];
    },
    balc() {
      return [V(0, 9.2, -19.2), V(0, 8.2, -35.0), 46, 8];
    },
    capF(s) {
      return [V(-0.8 + s * 0.1, 8.5, -29.0), V(0.5, 8.3, -35.0), 36, 10];
    },
    tree() {
      return [V(0, 4.5, 10.5), V(0, 6, -4), 58, 8];
    },
    broom() {
      return [V(-0.5, 2.6, 9), V(-1.2, 2.4, 5), 55, 8];
    },
    duel(s) {
      return [V(0, 2.4, 6.5 - s * 0.15), V(0, 1.4, -1), 50, 8];
    },
    side(s) {
      return [V(0, 2.1, 4.8 - s * 0.08), V(0, 1.6, -1), 46, 8];
    },
    church(s) {
      return [V(-1.4 + s * 0.18, 2.0, 8.2), V(0.5, 1.5, 2.2), 46, 10];
    },
    ceremony(s) {
      return [V(-4.2 + s * 0.4, 3.6, 2.4), V(0.5, 2.8, -11), 52, 8];
    },
    unchain(s) {
      return [V(1.1 + s * 0.08, 1.85, -7.8), V(2.9, 1.25, -10.8), 36, 12];
    },
    yamiGrab(s) {
      return [V(-1.7 + s * 0.06, 2.05, 5.7), V(0.35, 1.85, 4.65), 32, 12];
    },
    antiBirds(s) {
      return [V(1.9, 2.35, 6.8 - s * 0.08), V(0, 2.05, 5.0), 34, 12];
    },
  };

  const fiveLeafCoverTex = createFiveLeafCoverTexture(maxAniso);

  // Five-Leaf Grimoire & Demon-Slayer reveal sequence
  const createFiveLeafGrimoire = () => {
    const { group: g, pv, bk, pl, innerSigil } = buildAnimeGrimoire({
      coverColor: 0xffffff,
      coverMap: fiveLeafCoverTex,
      hideTrimFrame: true,
      cloverLeaves: 5,
      emblemColor: 0x040304,
      metalColor: 0x1a0b0d,
      sigilVariant: 'antimagic',
      sigilStroke: '#e62e49',
      sigilInner: '#ffd166',
      glowColor: 'rgba(220, 42, 68, 0.92)',
    });
    const backHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createRadialGlowTexture('rgba(200, 32, 48, 0.85)'),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        fog: false,
      }),
    );
    backHalo.scale.set(3.4, 3.4, 1);
    backHalo.position.z = -0.2;
    g.add(backHalo);
    g.userData = { pv, bk, pl, innerSigil };
    return g;
  };

  const revealFiveLeafGrimoire = async () => {
    bwActive = true;
    emitHud();
    window.setTimeout(() => {
      bwActive = false;
      emitHud();
    }, 350);
    triggerFlash('#ffffff');
    setShot('tower');
    sound.sfx(70, 0.8, 'sawtooth', 0.1);

    const g = createFiveLeafGrimoire();
    const { pv, bk, pl, innerSigil } = g.userData as {
      pv: THREE.Group;
      bk: THREE.Group;
      pl: THREE.Sprite;
      innerSigil: THREE.Mesh;
    };
    const bx = S.A.z - 0.3;
    const bz = -S.A.x - 1.05;
    const by = 0.75;
    const al = 0.5;
    const hx = S.A.z - 0.47;
    const hy = 2.25;
    const hz = -S.A.x - 0.8;

    g.scale.setScalar(0.85);
    g.position.set(0, 6, -12.7);
    scene.add(g);
    grimoireGlow.intensity = 2;

    const clipPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(
      new THREE.Vector3(0, Math.cos(al), Math.sin(al)),
      new THREE.Vector3(bx, by + 0.04, bz),
    );
    renderer.localClippingEnabled = true;

    const { sword: risingSword } = buildDemonSlayerSword(false);
    risingSword.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.material = (mesh.material as THREE.Material).clone();
        (mesh.material as THREE.Material).clippingPlanes = [clipPlane];
      }
    });
    risingSword.position.set(bx, by - 0.3, bz);
    risingSword.rotation.x = Math.PI;
    risingSword.visible = false;
    scene.add(risingSword);

    await tween(1600, (k) => {
      const e = ease(k);
      g.position.set(lerp(0, bx, e), lerp(6, by, e) + Math.sin(k * 3.14) * 1.5, lerp(-12.7, bz, e));
      g.rotation.y = -0.8 * e + k * Math.PI * 2;
      grimoireGlow.position.copy(g.position);
    });
    g.rotation.y = -0.8;

    setShot('grim');
    await cap('Five-Leaf Grimoire', 1300);
    await sleep(650);

    setShot('open');
    sound.sfx(180, 0.5, 'sine', 0.08);
    await tween(950, (k) => {
      const e = ease(k);
      pv.rotation.y = -2.9 * e;
      bk.position.x = 0.5 * e;
      g.rotation.x = (-Math.PI / 2 + al) * e;
      g.rotation.y = -0.8 * (1 - e);
      pl.scale.setScalar(0.01 + 3 * e);
      (innerSigil.material as THREE.MeshBasicMaterial).opacity = 0.85 * e;
      innerSigil.rotation.z = e * Math.PI;
      grimoireGlow.intensity = 2 + 2 * e;
    });

    risingSword.visible = true;
    speedLinesActive = true;
    emitHud();
    sound.sfx(300, 0.5, 'sawtooth', 0.09);
    S.shake = 0.4;
    spawnBurst(bx, by + 0.2, bz, 0xff6a4a, 30);

    await tween(1050, (k) => {
      risingSword.position.y = lerp(by - 0.5, by + 1.55, ease(k));
      innerSigil.rotation.z += 0.08;
    });
    speedLinesActive = false;
    emitHud();

    S.A.st = 'reach';
    S.A.t = 0;
    setShot('grab');
    await sleep(600);

    risingSword.traverse((m) => {
      const mesh = m as THREE.Mesh;
      if (mesh.isMesh) (mesh.material as THREE.Material).clippingPlanes = [];
    });
    sound.sfx(250, 0.3, 'sawtooth', 0.08);
    await tween(550, (k) => {
      const e = ease(k);
      risingSword.position.set(lerp(bx, hx, e), lerp(by + 1.55, hy + 0.05, e), lerp(bz, hz - 0.8, e));
      risingSword.rotation.x = lerp(Math.PI, 1.55, e);
    });

    S.sword = true;
    scene.remove(risingSword);
    S.A.st = 'rise';
    setShot('rise');
    triggerFlash('#ffffff');
    spawnBurst(hx, hy, hz, 0xff4a3a, 40);

    await tween(750, (k) => {
      const e = ease(k);
      pv.rotation.y = -2.9 * (1 - e);
      bk.position.x = 0.5 * (1 - e);
      g.rotation.x = (-Math.PI / 2 + al) * (1 - e);
      g.rotation.y = -0.15 * e;
      g.scale.setScalar(lerp(0.85, 0.42, e));
      g.position.set(lerp(bx, S.A.z + 0.7, e), lerp(by, 1.15, e), lerp(bz, -S.A.x - 0.4, e));
      grimoireGlow.intensity = lerp(4, 0.6, e);
      pl.scale.setScalar(lerp(3, 0.4, e));
      (innerSigil.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - e);
    });

    S.fiveLeafGrimoire = g;
    S.A.st = 'idle';
    bwActive = false;
    emitHud();
    await sleep(450);
  };

  // Choice helpers
  const presentChoice = (title: string, options: ChoiceOption[], timed: boolean, runId = activeRunId): Promise<number> =>
    new Promise((resolve, reject) => {
      if (disposed || runId !== activeRunId) {
        reject(new Error(RUN_ABORTED));
        return;
      }
      S.skipFlag = false;
      if (timed) S.timeScale = 0.08;
      let elapsed = 0;
      let prev = performance.now();
      let done = false;
      let iv = 0;

      const finish = (idx: number, aborted = false) => {
        if (done) return;
        done = true;
        clearInterval(iv);
        choiceState = null;
        activeChoiceResolver = null;
        S.timeScale = 1;
        emitHud();
        if (aborted) reject(new Error(RUN_ABORTED));
        else resolve(idx);
      };

      activeChoiceResolver = (idx: number) => finish(idx, false);
      choiceState = { title, options, timed, progress: 1 };
      emitHud();

      iv = window.setInterval(() => {
        const now = performance.now();
        const dtMs = Math.min(100, Math.max(0, now - prev));
        prev = now;
        if (disposed || runId !== activeRunId) {
          finish(0, true);
          return;
        }
        if (timed && !paused && !contextLost) {
          elapsed += dtMs;
          const k = elapsed / 7000;
          if (k >= 1) {
            finish(options.length - 1, false);
          } else if (choiceState) {
            choiceState = { ...choiceState, progress: 1 - k };
            emitHud();
          }
        }
      }, 50);
    });

  const beat = async (shotName: string, who: string, text: string, runId = activeRunId) => {
    setShot(shotName);
    await say(who, text, Math.max(3200, text.length * 88), runId);
    await sleep(450, runId);
  };

  // ========== POSES & ANIMATIONS ==========
  const walkRigTo = async (
    rig: CharacterRig,
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    ms: number,
    endYaw?: number,
  ) => {
    scriptedRigs.add(rig);
    const startYaw = rig.root.rotation.y;
    const moveYaw = Math.atan2(x1 - x0, z1 - z0);
    const lerpAngle = (a: number, b: number, t: number) => {
      let d = b - a;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return a + d * t;
    };
    const dist = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(2, dist * 2.2);
    await tween(ms, (k) => {
      const e = ease(k);
      rig.root.position.x = lerp(x0, x1, e);
      rig.root.position.z = lerp(z0, z1, e);
      const targetY =
        k > 0.82 && endYaw !== undefined
          ? lerpAngle(moveYaw, endYaw, (k - 0.82) / 0.18)
          : lerpAngle(startYaw, moveYaw, Math.min(1, k * 4));
      rig.root.rotation.y = targetY;

      const phase = k * steps * Math.PI * 2;
      const stride = Math.sin(phase) * Math.sin(k * Math.PI);
      const lift = Math.abs(Math.sin(phase)) * 0.055 * Math.sin(k * Math.PI);
      rig.hips.position.y = 0.98 + lift;
      rig.hips.rotation.set(0.08 * Math.sin(k * Math.PI), stride * 0.08, 0);
      rig.legL.rotation.x = stride * 0.68;
      rig.legR.rotation.x = -stride * 0.68;
      rig.sL.rotation.x = Math.max(0, -Math.sin(phase + 0.7)) * 0.75 + 0.08;
      rig.sR.rotation.x = Math.max(0, Math.sin(phase + 0.7)) * 0.75 + 0.08;
      rig.armL.rotation.set(-stride * 0.55, 0, 0.1);
      rig.armR.rotation.set(stride * 0.55, 0, -0.1);
      rig.fL.rotation.x = rig.fR.rotation.x = -0.65;
      rig.head.rotation.set(-0.04, 0, 0);
    });
    if (endYaw !== undefined) rig.root.rotation.y = endYaw;
    scriptedRigs.delete(rig);
  };

  const poseAsta = (dt: number) => {
    if (scriptedRigs.has(CA)) return;
    const c = CA;
    const t = S.t;
    const st = S.A.st;

    // Target pose variables (smoothly interpolated every frame so transitions feel truly human)
    let hipsY = 0.98;
    let hipsRx = 0;
    let hipsRy = 0;
    let hipsRz = 0;
    let headRx = 0;
    let headRy = 0;
    let headRz = 0;
    let armLRx = 0;
    let armLRy = 0;
    let armLRz = 0.11;
    let armRRx = 0;
    let armRRy = 0;
    let armRRz = -0.11;
    let fLRx = -0.24;
    let fLRy = 0;
    let fLRz = 0;
    let fRRx = -0.24;
    let fRRy = 0;
    let fRRz = 0;
    let legLRx = 0;
    let legLRy = 0;
    let legLRz = 0;
    let legRRx = 0;
    let legRRy = 0;
    let legRRz = 0;
    let sLRx = 0;
    let sRRx = 0;

    c.sw.visible = S.sword;

    // Anti-Magic aura on sword & guard ward
    const auraMat = swordAntiAura.material as THREE.MeshBasicMaterial;
    if (st === 'block') {
      auraMat.opacity = 0.42 + Math.sin(t * 20) * 0.12;
      guardWardMat.opacity = 0.25 + Math.sin(t * 16) * 0.08;
      guardWard.rotation.z = t * 2.5;
    } else if (st === 'slash' || st === 'breakfree') {
      auraMat.opacity = st === 'breakfree' ? 0.85 : 0.55;
      guardWardMat.opacity = 0;
    } else {
      auraMat.opacity = S.sword ? 0.08 : 0;
      guardWardMat.opacity = 0;
    }

    const isTalking = dialogueState?.who === 'Asta' && S.cine;

    if (st === 'idle') {
      const b = Math.sin(t * 2.2);
      const sw = Math.sin(t * 1.15);
      hipsY = 0.96 + b * 0.015;
      hipsRx = 0.04 + b * 0.015;
      hipsRy = sw * 0.04;
      hipsRz = sw * 0.025;
      legLRx = -0.1;
      legRRx = 0.08;
      sLRx = 0.14;
      sRRx = 0.11;
      headRy = Math.sin(t * 0.75) * 0.09 + (isTalking ? Math.sin(t * 3.8) * 0.07 : 0);
      headRx = -0.02 + b * 0.015 + (isTalking ? Math.sin(t * 7.2) * 0.06 : 0);
      if (isTalking) {
        armLRx = -0.35 - Math.sin(t * 4.5) * 0.28;
        armLRz = 0.18;
        fLRx = -0.88 - Math.cos(t * 5.2) * 0.22;
        if (S.sword) {
          armRRx = -0.4 + b * 0.03;
          armRRy = -0.18;
          armRRz = -0.18;
          fRRx = -0.82;
          fRRy = 0.2;
        } else {
          armRRx = -0.45 + Math.sin(t * 6.0) * 0.3;
          fRRx = -0.92;
        }
      } else {
        if (S.sword) {
          // Braced low two-handed ready stance holding the heavy Demon-Slayer hilt realistically
          armRRx = -0.38 + b * 0.025;
          armRRy = -0.22;
          armRRz = -0.18;
          fRRx = -0.84 - b * 0.02;
          fRRy = 0.22;
          armLRx = -0.52 + b * 0.025;
          armLRy = 0.44;
          armLRz = 0.14;
          fLRx = -0.78 - b * 0.02;
        } else {
          armLRx = 0.12 + b * 0.035;
          armLRz = 0.13;
          fLRx = -0.48 - b * 0.03;
          armRRx = -b * 0.035;
          armRRz = -0.12;
          fRRx = -0.28;
        }
      }
    } else if (st === 'run') {
      const spd = Math.hypot(S.A.vx, S.A.vz);
      const amp = S.lock ? 1 : clamp(spd / 4.2, 0.45, 1.08);
      const p = S.lock ? t * 12 : S.A.walkPhase;
      const dirSign = !S.lock && S.A.backpedal ? -1 : 1;
      const s2 = Math.sin(p) * amp;
      const c2 = Math.cos(p) * amp;
      legLRx = s2 * 0.9 * dirSign;
      legRRx = -s2 * 0.9 * dirSign;
      sLRx = Math.max(0, -Math.sin(p + 0.9) * dirSign) * 1.2 * amp + 0.12;
      sRRx = Math.max(0, Math.sin(p + 0.9) * dirSign) * 1.2 * amp + 0.12;
      armLRx = -s2 * 0.85 * dirSign;
      armLRz = 0.14;
      fLRx = -1.28;
      if (S.sword) {
        // Iconic Asta anime sprint: resting the Demon-Slayer Sword naturally over his right shoulder
        armRRx = -1.06 + s2 * 0.12;
        armRRy = -0.16;
        armRRz = -0.22;
        fRRx = -1.56;
        fRRy = 0.12;
      } else {
        armRRx = s2 * 0.85 * dirSign;
        armRRz = -0.13;
        fRRx = -1.3;
      }
      hipsY = 0.94 + Math.abs(c2) * 0.065;
      hipsRx = (dirSign > 0 ? 0.2 : -0.08) * amp;
      hipsRy = s2 * 0.14;
      hipsRz = clamp(-S.A.vz * 0.022, -0.12, 0.12) + s2 * 0.035;
      headRx = -0.15 * amp;
      headRy = -s2 * 0.09;
    } else if (st === 'block') {
      const settle = Math.min(1, S.A.blockTime / 0.12);
      const b = Math.sin(t * 2.8) * 0.015;
      hipsY = 0.98 - 0.12 * settle + b;
      hipsRx = 0.14 * settle;
      hipsRy = -0.4 * settle;
      legLRx = -0.32 * settle;
      legLRz = 0.16 * settle;
      legRRx = 0.22 * settle;
      legRRz = -0.16 * settle;
      sLRx = 0.45 * settle;
      sRRx = 0.35 * settle;
      // Hold wide Demon-Slayer blade upright across torso as a broad steel shield
      armRRx = -0.78 * settle;
      armRRy = 0.36 * settle;
      armRRz = -0.22 * settle;
      fRRx = -0.78 * settle;
      fRRy = 1.05 * settle;
      fRRz = 0.18 * settle;
      armLRx = -0.84 * settle;
      armLRy = -0.45 * settle;
      armLRz = 0.24 * settle;
      fLRx = -0.92 * settle;
      fLRz = -0.25 * settle;
      headRx = -0.12 * settle;
      headRy = 0.38 * settle;
    } else if (st === 'breakfree') {
      const p = Math.min(1, S.A.t / 0.38);
      const burst = ease(Math.min(1, p * 1.8));
      const settle = p > 0.65 ? (p - 0.65) / 0.35 : 0;
      hipsY = 0.98 - 0.1 * (1 - settle);
      hipsRx = 0.16 * (1 - settle);
      hipsRy = lerp(-0.9, Math.PI * 1.75, burst);
      legLRx = -0.35 * (1 - settle);
      legLRz = 0.2 * (1 - settle);
      legRRx = 0.35 * (1 - settle);
      legRRz = -0.2 * (1 - settle);
      armRRx = -1.45 * (1 - settle);
      armRRz = -1.25 * burst * (1 - settle);
      fRRx = -0.25 * (1 - settle);
      armLRx = -1.15 * (1 - settle);
      armLRz = 1.15 * burst * (1 - settle);
      fLRx = -0.3 * (1 - settle);
      headRx = -0.2 * (1 - settle);
    } else if (st === 'slash') {
      const p = S.A.t / 0.4;
      let a = 0;
      let tw = 0;
      let f = 0;
      let rz = -0.18;
      if (p < 0.28) {
        const k = ease(p / 0.28);
        a = lerp(-0.5, -2.55, k);
        tw = -0.52 * k;
        f = lerp(-0.65, -0.42, k);
      } else if (p < 0.56) {
        const k = ease((p - 0.28) / 0.28);
        a = lerp(-2.55, -0.1, k);
        tw = lerp(-0.52, 0.52, k);
        f = lerp(-0.42, -0.22, k);
      } else {
        const k = (p - 0.56) / 0.44;
        a = lerp(-0.1, -0.45, k);
        tw = 0.52 * (1 - k);
        f = lerp(-0.22, -0.78, k);
      }
      if (S.A.combo === 1) {
        rz = -0.88;
        hipsRz = 0.28 * Math.sin(p * 3.14);
      }
      armRRx = a;
      armRRz = rz;
      fRRx = f;
      hipsRy = tw;
      if (S.A.combo === 2) {
        armLRx = a * 0.92;
        armLRy = 0.35;
        fLRx = f;
      } else {
        armLRx = lerp(0.3, -0.5, p);
      }
      const lg = p < 0.28 ? 0 : p < 0.56 ? ease((p - 0.28) / 0.28) : Math.max(0, 1 - (p - 0.56) / 0.44);
      hipsY = 0.96 - 0.12 * lg;
      hipsRx = 0.12 + 0.22 * lg;
      legLRx = -0.25 - 0.75 * lg;
      sLRx = 0.15 + 0.25 * lg;
      legRRx = 0.3 + 0.35 * lg;
      sRRx = 0.2 + 0.5 * lg;
      headRx = -0.1 + 0.25 * lg;
      headRy = -tw * 0.4;
    } else if (st === 'hurt') {
      hipsRx = -0.45;
      armLRx = 0.9;
      armRRx = 0.9;
      headRx = -0.3;
    } else if (st === 'bound') {
      const struggle = Math.sin(t * 36) * 0.06;
      armLRx = 0.12;
      armLRz = 0.08;
      armRRx = 0.12;
      armRRz = -0.08;
      fLRx = fRRx = -0.25;
      hipsRx = 0.12;
      hipsRy = struggle;
      hipsRz = struggle * 0.5;
      headRx = 0.32;
      headRy = struggle * 1.4;
    } else if (st === 'dodge') {
      const p = Math.min(1, S.A.t / 0.35);
      const sg = S.A.dx < 0 ? -1 : 1;
      const tuck = smoothstep(0.06, 0.26, p) * (1 - smoothstep(0.78, 0.96, p));
      const roll = smoothstep(0.14, 0.82, p);
      hipsRx = roll * Math.PI * 2 * sg;
      hipsY = lerp(1, 0.6, tuck);
      legLRx = legRRx = -1.5 * tuck;
      sLRx = sRRx = 1.7 * tuck;
      armLRx = -1.1 * tuck;
      armRRx = -1.1 * tuck;
      fLRx = fRRx = -1.9 * tuck;
      headRx = 0.7 * tuck;
    } else if (st === 'kneel') {
      hipsY = 0.55;
      legLRx = -1.4;
      sLRx = 1.5;
      legRRx = 0.2;
      headRx = 0.5;
      armRRx = 0.3;
      armLRx = 0.3;
    } else if (st === 'reach') {
      const k = Math.min(1, S.A.t * 2.2);
      const m = 1 - k;
      hipsY = 0.55 + 0.45 * k;
      legLRx = -1.4 * m;
      sLRx = 1.5 * m;
      legRRx = 0.2 * m;
      headRx = 0.1 - 0.5 * k;
      armRRx = lerp(0.3, -2.75, k);
      fRRx = -0.15;
      armLRx = 0.3 * m;
    } else if (st === 'rise') {
      armRRx = -0.9;
      fRRx = -0.4;
      hipsRx = -0.1;
    }

    const rate = st === 'slash' || st === 'breakfree' ? 30 : st === 'block' || st === 'dodge' || st === 'hurt' ? 22 : 14;
    const jLerp = st === 'dodge' || st === 'breakfree' ? 1 : Math.min(1, rate * dt);
    c.hips.position.y = lerp(c.hips.position.y, hipsY, jLerp);
    dampJoint(c.hips, hipsRx, hipsRy, hipsRz, jLerp);
    dampJoint(c.head, headRx, headRy, headRz, jLerp);
    dampJoint(c.armL, armLRx, armLRy, armLRz, jLerp);
    dampJoint(c.armR, armRRx, armRRy, armRRz, jLerp);
    dampJoint(c.fL, fLRx, fLRy, fLRz, jLerp);
    dampJoint(c.fR, fRRx, fRRy, fRRz, jLerp);
    dampJoint(c.legL, legLRx, legLRy, legLRz, jLerp);
    dampJoint(c.legR, legRRx, legRRy, legRRz, jLerp);
    dampJoint(c.sL, sLRx, 0, 0, jLerp);
    dampJoint(c.sR, sRRx, 0, 0, jLerp);
  };

  const poseEnemy = (dt: number) => {
    const c = CE;
    const t = S.t;
    const a = Math.min(1, 13 * dt);
    const breath = Math.sin(t * 2.4);
    const strafeVel = Math.abs(S.E.zt - S.E.z);
    const stepAmt = clamp(strafeVel * 0.55, 0, 1);
    const stepOsc = Math.sin(t * 9.5) * stepAmt;
    const isCasting = chainSys.chains.some((h) => h.state < 2) || S.t - S.E.castTime < 0.75;
    const isTalking =
      (dialogueState?.who === 'Revchi' || dialogueState?.who === 'Sekke') && S.cine;

    if (S.E.st === 'down') {
      const k = Math.min(1, S.E.t / 0.6);
      c.root.rotation.z = -1.45 * k;
      c.root.position.y = -0.1 * k;
      return;
    }

    c.root.rotation.z = lerp(c.root.rotation.z, 0, a);
    c.root.position.y = lerp(c.root.position.y, 0, a);

    let hipsRx = 0.03 + breath * 0.02;
    let hipsRy = Math.sin(t * 1.2) * 0.04;
    let hipsRz = stepOsc * 0.04;
    let armLRx = 0.08 + stepOsc * 0.35;
    let armLRz = 0.14;
    let fLRx = -0.38;
    let armRRx = -0.05 - stepOsc * 0.35;
    let armRRz = -0.14;
    let fRRx = -0.34;
    let headRx = Math.sin(t * 1.4) * 0.04;
    let headRy = Math.sin(t * 0.8) * 0.08;

    if (isCasting) {
      armRRx = -1.85 + Math.sin(t * 10) * 0.08;
      armRRz = -0.16;
      fRRx = -0.22;
      armLRx = -0.45;
      hipsRy = -0.22;
      hipsRx = 0.08;
    } else if (isTalking) {
      armRRx = -0.58 + Math.sin(t * 6.5) * 0.25;
      fRRx = -0.95;
      armLRx = -0.32 - Math.cos(t * 5.0) * 0.18;
      fLRx = -0.82;
      headRx += Math.sin(t * 7.0) * 0.06;
    }

    if (S.E.st === 'hurt') {
      const hurtK = Math.max(0, 1 - S.E.t / 0.3);
      hipsRx = -0.42 * hurtK;
      armLRx = 0.65 * hurtK;
      armRRx = 0.65 * hurtK;
      headRx = -0.28 * hurtK;
    }

    c.hips.position.y = lerp(c.hips.position.y, 0.98 + breath * 0.02 + Math.abs(stepOsc) * 0.035, a);
    dampJoint(c.hips, hipsRx, hipsRy, hipsRz, a);
    dampJoint(c.head, headRx, headRy, 0, a);
    dampJoint(c.armL, armLRx, 0, armLRz, a);
    dampJoint(c.armR, armRRx, 0, armRRz, a);
    dampJoint(c.fL, fLRx, 0, 0, a);
    dampJoint(c.fR, fRRx, 0, 0, a);
    dampJoint(c.legL, -0.06 + stepOsc * 0.45, 0, 0.04, a);
    dampJoint(c.legR, 0.06 - stepOsc * 0.45, 0, -0.04, a);
    dampJoint(c.sL, 0.1 + Math.max(0, -stepOsc) * 0.45, 0, 0, a);
    dampJoint(c.sR, 0.09 + Math.max(0, stepOsc) * 0.45, 0, 0, a);
  };

  const poseYuno = (dt: number) => {
    if (!CY.root.visible) return;
    const capActive = !S.ch2Active && S.yunoCaptive;
    yunoCaptiveProps.bodyChains.visible = capActive;
    yunoCaptiveProps.anchorChains.visible = capActive;

    if (scriptedRigs.has(CY)) return;

    const a = Math.min(1, 11 * dt);
    if (capActive) {
      const c = CY;
      const t = S.t;
      const struggle = Math.sin(t * 2.4) * 0.015;
      c.hips.position.y = lerp(c.hips.position.y, 0.5 + struggle, a);
      dampJoint(c.hips, 0.2, Math.sin(t * 1.1) * 0.03, 0, a);
      dampJoint(c.legL, -0.22, 0, 0.08, a);
      dampJoint(c.legR, -0.22, 0, -0.08, a);
      dampJoint(c.sL, 1.72, 0, 0, a);
      dampJoint(c.sR, 1.72, 0, 0, a);
      dampJoint(c.armL, 0.85, 0, 0.22, a);
      dampJoint(c.armR, 0.85, 0, -0.22, a);
      dampJoint(c.fL, -0.68, 0.35, 0, a);
      dampJoint(c.fR, -0.68, -0.35, 0, a);
      dampJoint(c.head, 0.56, Math.sin(t * 0.8) * 0.09, 0.08, a);
    } else if (S.t - S.yunoCastTime < 1.1) {
      // Wind Magic casting stance
      CY.hips.position.y = lerp(CY.hips.position.y, 0.98 + Math.sin(S.t * 4) * 0.02, a);
      dampJoint(CY.hips, 0.08, -0.22, 0, a);
      dampJoint(CY.armR, -1.58, -0.1, -0.15, a);
      dampJoint(CY.fR, -0.18, 0, 0, a);
      dampJoint(CY.armL, -0.35, 0, 0.16, a);
      dampJoint(CY.fL, -0.75, 0, 0, a);
      dampJoint(CY.head, -0.06, 0.12, 0, a);
    } else {
      const talking = dialogueState?.who === 'Yuno' || dialogueState?.who === 'Young Yuno';
      applyHumanIdle(CY, S.t, dt, 1.4, talking);
    }
  };

  // ========== ACTIONS & INPUT ==========
  const up = () => Boolean(K.arrowup || K.w);
  const dn = () => Boolean(K.arrowdown || K.s);
  const rt = () => Boolean(K.arrowright || K.d);
  const lt = () => Boolean(K.arrowleft || K.a);

  const performSwordBreakFree = () => {
    const ax = S.A.z;
    const az = -S.A.x;
    S.bindTimer = 0;
    S.A.st = 'breakfree';
    S.A.t = 0;
    S.invuln = Math.max(S.invuln, 0.8);
    S.freeze = 0.065;
    S.shake = 0.62;
    chainSys.shatterAt(ax, 1.15, az, 26);
    // Dispel nearby chasing chains so Asta isn't immediately re-snared mid-cleave
    const aPos = new THREE.Vector3(ax, 1.2, az);
    chainSys.chains.forEach((c) => {
      if (c.state < 2 && c.headPos.distanceTo(aPos) < 4.0) {
        chainSys.dispelChain(c);
      }
    });
    spawnRing(ax, 1.25, az, 0xff425c);
    spawnRing(ax, 1.25, az, 0xffd166);
    spawnBurst(ax, 1.25, az, 0xff627a, 42);
    spawnSlashTrail();
    sound.sfxSwordClang(true);
    sound.sfxDispel();
    triggerFlash('#ffe5ec');
    showParryBanner('SWORD CLEAVE BREAK!');
    speedLinesActive = true;
    emitHud();
    window.setTimeout(() => {
      speedLinesActive = false;
      emitHud();
    }, 180);
  };

  const performAttack = () => {
    if (paused || contextLost) return;
    if (S.bindTimer > 0) {
      if (S.sword) {
        performSwordBreakFree();
      } else {
        S.bindTimer = Math.max(0, S.bindTimer - 0.45);
        sound.sfx(340, 0.06, 'triangle');
        if (S.bindTimer <= 0) {
          S.A.st = 'idle';
          chainSys.shatterAt(S.A.z, 1.1, -S.A.x, 14);
          sound.sfxDispel();
        }
        emitHud();
      }
      return;
    }
    if (S.lock || !S.sword) return;
    if (!(S.A.st === 'idle' || S.A.st === 'run' || S.A.st === 'block')) return;
    S.A.combo = S.t - S.A.lastSlash < 0.95 ? (S.A.combo + 1) % 3 : 0;
    S.A.lastSlash = S.t;
    S.A.st = 'slash';
    S.A.t = 0;
    S.A.hitDealt = false;
    sound.sfx(310, 0.08, 'triangle');
  };

  const performDodge = () => {
    if (paused || contextLost) return;
    if (S.bindTimer > 0) {
      S.bindTimer = Math.max(0, S.bindTimer - 0.48);
      sound.sfx(340, 0.06, 'triangle');
      if (S.bindTimer <= 0) {
        S.A.st = 'idle';
        chainSys.shatterAt(S.A.z, 1.1, -S.A.x, 16);
        sound.sfxDispel();
      }
      emitHud();
      return;
    }
    if (S.lock) return;
    if (!(S.A.st === 'idle' || S.A.st === 'run' || S.A.st === 'block')) return;
    if (S.exploreMode === 'capital') {
      const sign = dn() && !up() ? -1 : 1;
      S.A.dx = -Math.cos(S.A.ry) * sign;
      S.A.dz = Math.sin(S.A.ry) * sign;
    } else {
      S.A.dx = (up() ? 1 : 0) - (dn() ? 1 : 0);
      S.A.dz = (rt() ? 1 : 0) - (lt() ? 1 : 0);
      if (!S.A.dx && !S.A.dz) S.A.dx = -1;
    }
    S.A.st = 'dodge';
    S.A.t = 0;
    S.invuln = 0.45;
    sound.sfx(135, 0.1, 'triangle');
  };

  const setBlockActive = (active: boolean) => {
    if (paused || contextLost) {
      if (!active) blockInputHeld = false;
      return;
    }
    blockInputHeld = active;
    if (!active && S.A.st === 'block') {
      S.A.st = 'idle';
    }
    if (active && !S.lock && S.sword && (S.A.st === 'idle' || S.A.st === 'run') && S.A.guardStamina > 8) {
      S.A.st = 'block';
      S.A.blockTime = 0;
    }
    emitHud();
  };

  const setPaused = (nextPaused: boolean) => {
    if (!S.started || endingState) return;
    paused = nextPaused;
    if (paused) {
      blockInputHeld = false;
      Object.keys(K).forEach((key) => {
        K[key] = false;
      });
      if (S.A.st === 'block') S.A.st = 'idle';
      sound.setCombatMode(false);
    }
    emitHud();
  };

  const togglePause = () => setPaused(!paused);

  const handleKeyDown = (rawKey: string) => {
    sound.unlock();
    const k = rawKey.toLowerCase();
    K[k] = true;

    if (k === 'm') {
      sound.toggleMute();
      persistPrefs();
      emitHud();
      return;
    }
    if (k === 'c' && S.started) {
      camWide = !camWide;
      persistPrefs();
      emitHud();
      return;
    }
    if (k === 'p' && S.started && !endingState) {
      togglePause();
      return;
    }
    if (k === 'escape' && S.started && !endingState) {
      if (paused) {
        setPaused(false);
        return;
      }
      if (!choiceState && (S.lock || S.cine)) {
        skipScene();
        return;
      }
      if (!choiceState) {
        setPaused(true);
        return;
      }
    }
    if (paused || contextLost) return;

    if (choiceState && ['1', '2', '3'].includes(k)) {
      const idx = Number(k) - 1;
      if (idx >= 0 && idx < choiceState.options.length) {
        activeChoiceResolver?.(idx);
      }
      return;
    }
    if (S.started && !endingState && !choiceState && dialogueState && activeSkipResolver && (k === ' ' || k === 'enter' || k === 'e')) {
      activeSkipResolver();
      return;
    }
    if (k === 'e' && S.exploreMode === 'capital' && !S.lock && !isTalkingNpc && nearestNpc) {
      void performTalk();
      return;
    }
    if (k === 'enter' || k === 'j' || k === 'z') {
      performAttack();
    }
    if (k === 'f' || k === 'k' || k === 'x') {
      setBlockActive(true);
    }
    if (k === 'shift' || k === ' ') {
      performDodge();
    }
  };

  const performTalk = async () => {
    if (paused || contextLost || isTalkingNpc || S.exploreMode !== 'capital' || S.lock || !nearestNpc) return;
    const npc = nearestNpc;
    const runId = activeRunId;
    isTalkingNpc = true;
    S.lock = true;
    S.A.st = 'idle';
    S.A.vx = 0;
    S.A.vz = 0;
    S.A.backpedal = false;
    blockInputHeld = false;
    ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].forEach((key) => {
      K[key] = false;
    });

    const aimRy = Math.atan2(npc.x - S.A.z, npc.z - -S.A.x);
    S.A.ry = aimRy;
    if (npc.id >= 0) {
      world.setTalkingCitizen(npc.id, S.A.z, -S.A.x);
    } else {
      CY.root.rotation.y = Math.atan2(S.A.z - CY.root.position.x, -S.A.x - CY.root.position.z);
    }
    emitHud();

    try {
      for (const line of npc.lines) {
        assertRun(runId);
        await say(npc.name, line, 5000, runId);
      }
    } catch {
      // Ignore abort if user restarts or returns to title mid-conversation
    } finally {
      S.skipFlag = false;
      world.setTalkingCitizen(null);
      if (npc.id === -1) {
        CY.root.rotation.y = -0.25;
      }
      isTalkingNpc = false;
      if (S.exploreMode === 'capital' && runId === activeRunId) {
        S.lock = false;
      }
      emitHud();
    }
  };

  const handleKeyUp = (rawKey: string) => {
    const k = rawKey.toLowerCase();
    K[k] = false;
    if (k === 'f' || k === 'k' || k === 'x') {
      setBlockActive(false);
    }
  };

  // ========== STORY FLOWS ==========
  const resetCombatActors = () => {
    chainSys.clearAll();
    lizards.forEach((l) => scene.remove(l.group));
    lizards.length = 0;
    magicBolts.forEach((b) => scene.remove(b.mesh));
    magicBolts.length = 0;
    bronzeSphere.visible = false;
    S.bindTimer = 0;
    S.lizardsOn = false;
    S.drillMode = 'none';
    S.drillCd = 0;
    S.exploreMode = 'none';
    nearestNpc = null;
    isTalkingNpc = false;
    world.setTalkingCitizen(null);
    S.A.hp = 100;
    S.A.guardStamina = 100;
    S.A.st = 'idle';
    S.A.t = 0;
    S.A.x = -5;
    S.A.z = 0;
    S.A.vx = 0;
    S.A.vz = 0;
    S.A.walkPhase = 0;
    S.A.backpedal = false;
    S.E.hp = 100;
    S.E.st = 'idle';
    S.E.t = 0;
    S.E.x = 6;
    S.E.z = 0;
    S.E.zt = 0;
    S.invuln = 0;
    S.timeScale = 1;
    S.freeze = 0;
    S.shake = 0;
    captainRaise.fill(0);
    captainRaiseTarget.fill(0);
    scriptedRigs.clear();
    CA.root.visible = true;
    CY.root.position.y = 0;
    yunoWindRings.forEach((r) => (r.visible = false));
    ceremonyGroup.visible = false;
    yunoFourLeafGrim.visible = false;
    antiBirdGroup.visible = false;
    astaBlackBullCloak.visible = false;
    Thief.root.visible = false;
    thiefPendant.visible = false;
    CA.root.scale.setScalar(1);
    CY.root.scale.setScalar(1);
    (yamiDarkRing.material as THREE.MeshBasicMaterial).opacity = 0;
  };

  const clearStoryUi = () => {
    paused = false;
    S.skipFlag = false;
    dialogueState = null;
    captionText = null;
    hintText = null;
    choiceState = null;
    endingState = null;
    activeSkipResolver = null;
    activeChoiceResolver = null;
    sepiaActive = false;
    bwActive = false;
    speedLinesActive = false;
    parryBannerText = null;
  };

  const runChapter1 = async () => {
    const runId = ++activeRunId;
    clearStoryUi();
    try {
      S.started = true;
      S.chapter = 1;
      S.sceneName = 'hage';
      S.sceneLabel = 'Hage Village · Grimoire Tower';
      S.ch2Active = false;
      S.mirSekke = false;
      S.yunoCaptive = true;
      S.sword = false;
      S.phase = 0;
      S.p1Time = 0;
      S.dmgMult = 1;
      S.spdMult = 1;
      S.lock = true;
      if (S.fiveLeafGrimoire) {
        scene.remove(S.fiveLeafGrimoire);
        S.fiveLeafGrimoire = null;
      }
      grimoireGlow.intensity = 0;
      resetCombatActors();

      // Scene 0 (Anime Ep. 1): Hage Church Proposal & Sister Lily's Holy Fist of Love!
      applySceneAtmosphere('hage', 'church');
    CE.root.visible = false;
    CY.root.visible = true;
    CY.root.position.set(-2.3, 0, 4.6);
    CY.root.rotation.set(0, Math.PI + 0.35, 0);
    CN.root.visible = false;
    CS.root.visible = false;
    CYa.root.visible = false;
    TowerMaster.root.visible = false;
    Orsi.root.visible = Nash.root.visible = Lily.root.visible = true;
    Orsi.root.position.set(-1.9, 0, 0.8);
    Nash.root.position.set(-0.2, 0, 0.6);
    Lily.root.position.set(1.35, 0, 1.85);
    CAP.forEach((c) => (c.m.root.visible = false));
    yunoWindRings.forEach((r) => (r.visible = false));
    S.yunoCaptive = false;

    S.E.name = 'REVCHI SALIK';
    S.E.title = 'Chain Magic';
    S.E.visible = true;

    setCine(true);
    setShot('church');
    await cap('Chapter 1: The Orphan Boys of Hage', 2400);
    S.A.x = -5;
    S.A.z = 0;
    S.A.st = 'kneel';
    await beat('church', 'Asta', 'SISTER LILY!! One day I will become the Wizard King and make you happy—SO MARRY ME!!');
    await walkRigTo(Lily, 1.35, 1.85, 0.55, 3.6, 520, -0.35);
    scriptedRigs.add(Lily);
    Lily.armR.rotation.x = -1.75;
    await sleep(320);
    spawnRing(0, 1.1, 4.9, 0x6cd4ff);
    spawnBurst(0, 1.1, 4.9, 0x7ae2ff, 34);
    sound.sfx(185, 0.28, 'sine', 0.09);
    S.A.st = 'hurt';
    triggerFlash('#cfefff');
    await beat('church', 'Sister Lily', 'I’m sorry, Asta! Water Creation Magic: Holy Fist of Love!!');
    Lily.armR.rotation.x = 0;
    scriptedRigs.delete(Lily);
    await walkRigTo(Lily, 0.55, 3.6, 1.35, 1.85, 480, 0);
    S.A.st = 'idle';
    await beat('duo', 'Yuno', 'She’s a sister of the church, idiot. And you don’t even have mana.');
    await beat('church', 'Father Orsi', 'Both of you are fifteen today. Hurry to the Grimoire Tower before the ceremony begins!');

    // Transition INSIDE the Grimoire Tower Hall (Anime Ep. 1 Ceremony)
    assertRun(runId);
    Orsi.root.visible = Nash.root.visible = Lily.root.visible = false;
    applySceneAtmosphere('hage', 'towerInterior');
    S.sceneLabel = 'Hage Village · Grimoire Tower Hall';
    CE.root.visible = false;
    TowerMaster.root.visible = true;
    TowerMaster.root.position.set(0, 0.56, -14.0);
    TowerMaster.root.rotation.set(0, 0, 0);
    CY.root.position.set(3.4, 0, -11);
    CY.root.rotation.set(0, -0.3, 0);
    S.A.x = -5;
    S.A.z = 0;
    S.yunoCaptive = false;

    triggerFlash('#ffffff');
    setShot('crane');
    await cap('Grimoire Acceptance Ceremony', 2200);

    // Floating Ceremony Grimoires descending inside the Grimoire Tower
    ceremonyGroup.visible = true;
    yunoFourLeafGrim.visible = true;
    yunoFourLeafGrim.position.set(0, 8.2, -13);
    setShot('ceremony');
    sound.sfx(280, 0.45, 'sine', 0.06);
    await tween(2400, (k) => {
      const e = ease(k);
      ceremonyGrimoires.forEach((g) => {
        const ang = g.baseAngle + k * g.speed * 4.2;
        const r = g.radius * (1 - e * 0.25);
        g.mesh.position.set(Math.cos(ang) * r, lerp(g.yStart, g.yEnd, e), -8.5 + Math.sin(ang) * r);
        g.mesh.rotation.y = ang + Math.PI / 2;
      });
      yunoFourLeafGrim.position.set(lerp(0, 3.0, e), lerp(8.2, 2.0, e) + Math.sin(k * Math.PI) * 1.2, lerp(-13, -10.3, e));
      yunoFourLeafGrim.rotation.y = k * Math.PI * 3;
    });
    spawnBurst(3.0, 2.0, -10.3, 0x9fe8b0, 36);
    spawnRing(3.0, 2.0, -10.3, 0xffe066);
    sound.sfx(440, 0.35, 'triangle', 0.08);
    await beat('yunoF', 'Tower Master', 'A Four-Leaf Clover Grimoire! The same mark of legend the First Wizard King carried!');
    ceremonyGroup.visible = false;
    yunoFourLeafGrim.visible = false;

    await beat('faceAsta', 'Tower Master', 'Asta... Not a single grimoire answered your call. Try again next year.');
    await beat('faceAsta', 'Crowd', 'Ha ha ha! Not a drop of mana, and not even a grimoire!');
    await beat('faceAsta', 'Asta', 'Don’t laugh! I’m not giving up! I’ll become the Wizard King anyway!');

    // Transition outside behind the Grimoire Tower for Revchi's ambush!
    assertRun(runId);
    TowerMaster.root.visible = false;
    applySceneAtmosphere('hage', 'towerExterior');
    S.sceneLabel = 'Hage Village · Behind Grimoire Tower';
    CE.root.visible = true;
    S.yunoCaptive = true;
    CY.root.position.set(3.4, 0, -11);
    CY.root.rotation.set(0, -0.3, 0);
    triggerFlash('#ffffff');
    await cap('Later, behind the Grimoire Tower', 2100);

    setShot('faceRev');
    await say('Revchi', 'A magicless brat? Hand over that four-leaf grimoire and crawl home.', 2700);
    setShot('faceAsta');
    await sleep(850);

    setCine(false);
    setShot('follow', false);
    S.phase = 1;
    S.lock = false;
    S.chainCd = 1.4;
    showHint('Move with Arrow keys / WASD. Dodge with Shift or Space. Avoid the chasing chains!');

    await until(() => S.p1Time > 7);
    talk('Revchi', 'Run all you like! My chains track prey wherever they flee!', 3000);
    await until(() => S.p1Time > 13.5);

    S.lock = true;
    S.phase = 2;
    chainSys.clearAll();
    S.bindTimer = 0;
    chainSys.spawnChasingChain(S.E.z, -S.E.x, S.A.z, -S.A.x, { speed: 18, turnRate: 7 });
    await sleep(950);

    chainSys.clearAll();
    S.A.hp = 22;
    S.A.st = 'kneel';
    S.invuln = 0;
    setCine(true);
    setShot('kneel');
    setShot('faceRev');
    await say('Revchi', 'You are nothing. No magic, no grimoire. Stay down.', 2800);
    setShot('kneel');
    await say('Asta', '...I only wanted to prove I was worth something.', 2700);
    setShot('yuno');
    await say('Yuno', 'Asta! Get up. You’re my rival. Act like it!', 2800);

    // Actual staged winter flashback scene ("Years ago"): snowy Hage lane with Young Asta, Young Yuno & the Thief
    const fbSavedAx = S.A.x;
    const fbSavedAz = S.A.z;
    applySceneAtmosphere('hage', 'flashback');
    S.sceneLabel = 'Flashback · Snowy Hage Lane';
    CE.root.visible = false;
    S.yunoCaptive = false;
    CA.root.scale.setScalar(0.76);
    CY.root.scale.setScalar(0.76);
    CY.root.position.set(1.55, 0, 1.35);
    CY.root.rotation.set(0, Math.PI - 0.35, 0);
    Thief.root.visible = true;
    Thief.root.position.set(-0.2, 0, -2.4);
    Thief.root.rotation.set(0, 0.25, 0);
    thiefPendant.visible = true;
    scriptedRigs.add(Thief);
    Thief.armR.rotation.set(-1.35, 0, -0.2);
    Thief.fR.rotation.x = -0.45;
    S.A.x = -3.8;
    S.A.z = 0;
    S.A.ry = Math.PI;
    S.A.st = 'idle';
    sepiaActive = true;
    emitHud();

    setShot('fbWide');
    await cap('Years ago', 2100);
    await beat('fbYuno', 'Young Yuno', 'Give it back! That necklace is all I have!');
    setShot('fbThief');
    await say('Thief', 'A priceless stone on a church orphan? Finders keepers, runt!', 2400);

    S.A.st = 'run';
    setShot('fbWide');
    await tween(900, (k) => {
      S.A.x = lerp(-3.8, 0.2, ease(k));
    });
    S.A.st = 'hurt';
    Thief.armL.rotation.x = -1.6;
    spawnRing(-0.1, 0.9, -0.5, 0xffe0a6);
    sound.sfx(140, 0.24, 'triangle', 0.08);
    await sleep(360);
    Thief.armL.rotation.x = 0;
    S.A.st = 'kneel';
    await beat('fbAsta', 'Young Asta', 'I do not care how many times you hit me! Give Yuno his necklace back!');
    S.A.st = 'idle';
    thiefPendant.visible = false;
    await walkRigTo(Thief, -0.2, -2.4, -3.5, -13.0, 950);
    Thief.root.visible = false;
    scriptedRigs.delete(Thief);

    await beat('fbYuno', 'Young Yuno', 'Asta... I will stop crying. I will get stronger too.');
    await beat('fbAsta', 'Young Asta', 'Then let us compete. Whoever becomes the Wizard King first wins!');

    // Restore present-day alleyway state seamlessly
    thiefPendant.visible = false;
    Thief.root.visible = false;
    scriptedRigs.delete(Thief);
    CA.root.scale.setScalar(1);
    CY.root.scale.setScalar(1);
    applySceneAtmosphere('hage', 'towerExterior');
    S.sceneLabel = 'Hage Village · Behind Grimoire Tower';
    CE.root.visible = true;
    S.yunoCaptive = true;
    CY.root.position.set(3.4, 0, -11);
    CY.root.rotation.set(0, -0.32, 0);
    S.A.x = fbSavedAx;
    S.A.z = fbSavedAz;
    S.A.st = 'kneel';
    sepiaActive = false;
    emitHud();

    await sleep(450);
    setShot('kneel');
    const c = await presentChoice(
      'Your answer?',
      [
        { label: '“Yuno’s my rival. Nobody touches his book!”', tag: 'Determined' },
        { label: '“Give it back, you thief!”', tag: 'Reckless' },
        { label: '[Say nothing. Charge.]', tag: 'Resolve' },
      ],
      true,
    );
    const tones = [
      { name: 'Determined', bond: 2, hp: 70, line: 'Yuno’s my rival. Nobody touches his book!' },
      { name: 'Reckless', bond: 0, hp: 50, line: 'Give it back, you thief!' },
      { name: 'Resolve', bond: 1, hp: 60, line: '' },
    ][c];
    S.tone = tones.name;
    S.bond = tones.bond;
    S.A.hp = tones.hp;
    if (c === 1) S.dmgMult = 1.35;
    if (c === 2) S.spdMult = 1.25;

    setShot('faceAsta');
    if (tones.line) await say('Asta', tones.line, 2100);
    else await sleep(800);

    await revealFiveLeafGrimoire();

    setShot('faceRev');
    await say('Revchi', 'A five-leaf clover?! What is that massive black sword?!', 2400);

    setCine(false);
    setShot('follow', false);
    S.phase = 3;
    S.lock = false;
    S.chainCd = 1.1;
    showHint('Enter / Click slashes & cuts chains! Hold F / Right-Click to Block & Parry with your sword!');

    await until(() => S.E.hp <= 0);
    S.lock = true;
    chainSys.clearAll();
    S.bindTimer = 0;
    S.E.st = 'down';
    S.E.t = 0;
    S.timeScale = 0.25;
    setCine(true);
    setShot('finish');
    triggerFlash('#ffffff');
    sound.sfx(60, 0.6, 'sawtooth', 0.1);
    await sleep(1300);
    S.timeScale = 1;

    setShot('faceAsta');
    await say('Asta', 'Your chains are powerless against this blade. Let Yuno go!', 2300);

    // Anime Ep. 2: Asta cleaves Yuno's captivity chains with the Demon-Slayer Sword!
    S.A.x = 9.1;
    S.A.z = 2.15;
    setShot('unchain');
    await sleep(350);
    S.A.st = 'slash';
    S.A.t = 0.08;
    await sleep(220);
    chainSys.shatterAt(3.4, 1.0, -11, 24);
    spawnRing(3.4, 1.0, -11, 0xff425c);
    spawnBurst(3.4, 1.0, -11, 0xffe066, 36);
    sound.sfxSwordClang(true);
    sound.sfxDispel();
    triggerFlash('#ffe5ec');
    S.yunoCaptive = false;
    S.A.st = 'idle';
    CY.root.position.set(3.0, 0, -10.5);
    await sleep(600);

    setShot('yunoF');
    await say(
      'Yuno',
      ['Heh. Took you long enough. He’s my rival.', 'You’re loud, Asta. But you saved my grimoire.', 'You didn’t hesitate once. Idiot.'][c],
      2700,
    );
    setShot('victory');
    await say('Asta', 'I’m going to be the Wizard King!', 2300);
    await say('Yuno', 'No. I am.', 1900);
    await beat('victory', 'Asta', 'Come on, Yuno. Six months from now, we take the Magic Knights Exam!');
    await cap('They bump fists and vow to claim the Wizard King’s crown', 2800);
    await sleep(900);

    endingState = {
      title: 'Gate Cleared: Grimoire Day',
      summaryLines: [
        `Tone: ${S.tone}`,
        `Bond with Yuno: +${S.bond}`,
        'Weapon Awakened: Demon-Slayer Sword',
        'Next Gate: The Magic Knights Entrance Exam',
      ],
      canContinueChapter2: true,
    };
    emitHud();
    } catch (err) {
      if ((err as Error)?.message !== RUN_ABORTED) throw err;
    }
  };

  const runChapter2 = async () => {
    const runId = ++activeRunId;
    clearStoryUi();
    try {
      S.started = true;
      S.chapter = 2;
      S.sceneName = 'hage';
      S.sceneLabel = 'Hage Village · Parish Church';
      S.ch2Active = true;
      S.mirSekke = false;
      S.yunoCaptive = false;
      S.sword = true;
      S.phase = 0;
      S.dmgMult = 1;
      S.spdMult = 1;
      S.lock = true;
      if (S.fiveLeafGrimoire) {
        scene.remove(S.fiveLeafGrimoire);
        S.fiveLeafGrimoire = null;
      }
      grimoireGlow.intensity = 0;
      resetCombatActors();

      CE.root.visible = false;
      CN.root.visible = false;
      CS.root.visible = false;
      CYa.root.visible = false;
      CY.root.visible = true;
      CY.root.position.set(-2.4, 0, 4.8);
      CY.root.rotation.set(0, Math.PI + 0.3, 0);
      Orsi.root.visible = Nash.root.visible = Lily.root.visible = true;
      Orsi.root.position.set(-1.8, 0, -4);
      Nash.root.position.set(0.2, 0, -4);
      Lily.root.position.set(2.0, 0, -4);
      CAP.forEach((c) => (c.m.root.visible = false));
      TowerMaster.root.visible = false;
      yunoWindRings.forEach((r) => (r.visible = false));
      applySceneAtmosphere('hage', 'church');

    setCine(true);
    setShot('crane');
    await cap('Chapter 2: The Magic Knights Entrance Exam', 3000);
    await sleep(800);
    void cap('Gate 1: Six months later, Hage Village', 2400);
    setShot('duo');
    await sleep(1800);

    const tr = await presentChoice(
      'How does Asta train?',
      [
        { label: 'Pure physical strength' },
        { label: 'Sword drills against Yuno' },
        { label: 'Help Sister Lily at the church first' },
      ],
      false,
    );
    const res = [
      { name: 'Strength', spd: 1.15, bond: 0 },
      { name: 'Drills', spd: 1.15, bond: 1 },
      { name: 'Church', spd: 1.0, bond: 2 },
    ][tr];
    S.spdMult = res.spd;
    S.bond = res.bond;

    await beat(
      'asta2',
      'Asta',
      [
        'Every swing and every push-up, I am getting stronger! Yuno, fire your Wind Orbs!',
        'Yuno, again! Hit me with everything you have!',
        'Chores are done—now test my sword against your Wind Magic, Yuno!',
      ][tr],
    );
    await beat('duo', 'Yuno', 'Do not complain if you get blown back. Ready your sword, Asta.');

    // Interactive Hage Sword & Guard Drill against Yuno's Wind Orbs!
    S.drillMode = 'yuno';
    S.drillCd = 0.5;
    S.phase = 2;
    S.dmgMult = 3.5;
    S.E.name = 'YUNO GRINBERRYALL';
    S.E.title = 'Wind Magic Drill';
    S.E.hp = 100;
    S.E.x = 5.5;
    S.E.z = 0;
    S.E.zt = 0;
    S.E.visible = true;
    S.lock = false;
    setCine(false);
    setShot('follow', false);
    showHint('Slash (Enter / Click) or Block (F / R-Click) Yuno’s Wind Orbs—or rush in to strike!');

    await until(() => S.E.hp <= 0);
    S.drillMode = 'none';
    magicBolts.forEach((b) => scene.remove(b.mesh));
    magicBolts.length = 0;
    S.E.st = 'idle';
    S.E.visible = false;
    S.phase = 0;
    S.lock = true;
    setCine(true);
    CY.root.position.set(-2.4, 0, 4.8);
    CY.root.rotation.set(0, Math.PI + 0.3, 0);
    spawnBurst(0, 1.4, -2, 0x72f2b0, 32);
    sound.sfxDispel();
    await beat('duo', 'Yuno', 'Tch... You actually cut straight through my wind spheres. Don’t get cocky.');

    // Farewell dinner INSIDE the Hage Church around the feast table
    assertRun(runId);
    S.sceneLabel = 'Hage Village · Church Dining Hall';
    applySceneAtmosphere('hage', 'churchInterior');
    triggerFlash('#fff6e2');

    Orsi.root.position.set(-1.35, 0, -1.85);
    Orsi.root.rotation.set(0, 0, 0);
    Nash.root.position.set(0.0, 0, -1.85);
    Nash.root.rotation.set(0, 0, 0);
    Lily.root.position.set(1.35, 0, -1.85);
    Lily.root.rotation.set(0, 0, 0);
    S.A.x = -0.85;
    S.A.z = 0.85;
    S.A.ry = Math.PI;
    CY.root.position.set(-0.95, 0, 0.85);
    CY.root.rotation.set(0, Math.PI, 0);

    CA.sw.visible = false;
    [CA, CY, Orsi, Nash, Lily].forEach((m) => {
      scriptedRigs.add(m);
      sitPose(m, true);
    });

    setShot('dinner');
    await cap('The farewell dinner at the church', 2400);
    await beat('dinnerFamily', 'Father Orsi', 'Eat well, both of you. Asta... I worry about you facing nobles without any mana.');
    await beat('dinner', 'Nash', 'Orphans and peasants never beat nobles. You will get crushed.');
    await beat('dinnerBoys', 'Asta', 'Where you are born does not decide how far you go. Watch me.');

    // Step back outside the church for Sister Lily's send-off
    assertRun(runId);
    [CA, CY, Orsi, Nash, Lily].forEach((m) => {
      sitPose(m, false);
      scriptedRigs.delete(m);
    });
    CA.sw.visible = S.sword;
    S.sceneLabel = 'Hage Village · Parish Church';
    applySceneAtmosphere('hage', 'church');
    Orsi.root.position.set(-1.8, 0, -4);
    Orsi.root.rotation.set(0, 0, 0);
    Nash.root.position.set(0.2, 0, -4);
    Nash.root.rotation.set(0, 0, 0);
    Lily.root.position.set(2.0, 0, -4);
    Lily.root.rotation.set(0, 0, 0);
    S.A.x = -5;
    S.A.z = 0;
    S.A.ry = Math.PI;
    CY.root.position.set(-2.4, 0, 4.8);
    CY.root.rotation.set(0, Math.PI + 0.3, 0);
    triggerFlash('#ffffff');
    await cap('The farewell outside the church', 2000);
    await beat('send', 'Sister Lily', 'Be careful, you two. This home will always be here for you.');
    await cap('They set off for the Royal Capital', 2000);

    // Cinematic Wilderness Road (Asta running hard along the road + Yuno flying with Wind Magic!)
    assertRun(runId);
    S.sceneName = 'wild';
    S.sceneLabel = 'Wilderness Road · Forest Trail';
    applySceneAtmosphere('wild');
    Orsi.root.visible = Nash.root.visible = Lily.root.visible = false;
    triggerFlash('#ffffff');
    S.A.x = -12;
    S.A.z = 1.1;
    S.A.st = 'run';
    S.A.vx = 5.6;
    S.A.vz = 0;
    S.A.ry = Math.PI;
    yunoWindRings.forEach((r) => (r.visible = true));
    CY.root.position.set(-1.35, 1.85, -S.A.x - 1.2);
    CY.root.rotation.set(0, Math.PI, 0);
    await cap('Six months on the road', 2400);

    scriptedRigs.add(CY);
    let lastWindTrailK = -1;
    const race = tween(10500, (k) => {
      S.A.x = lerp(-12, 16, k);
      S.yunoCastTime = S.t;
      const bob = Math.sin(k * 26);
      const yunoX = -1.35 + Math.sin(k * 12) * 0.28;
      const yunoY = 1.85 + bob * 0.22;
      const yunoZ = -S.A.x - 1.35 - Math.cos(k * 8) * 0.35;
      CY.root.position.set(yunoX, yunoY, yunoZ);
      CY.root.rotation.set(0, Math.PI + Math.sin(k * 10) * 0.06, Math.cos(k * 12) * 0.09);
      CY.hips.position.y = 0.98;
      CY.hips.rotation.set(0.36, 0, Math.cos(k * 12) * 0.06);
      CY.legL.rotation.set(0.34 + bob * 0.08, 0, 0.06);
      CY.legR.rotation.set(0.48 - bob * 0.08, 0, -0.06);
      CY.sL.rotation.x = 0.35;
      CY.sR.rotation.x = 0.48;
      CY.armL.rotation.set(0.42, 0, 0.28);
      CY.armR.rotation.set(-0.32, 0, -0.26);
      CY.fL.rotation.x = -0.35;
      CY.fR.rotation.x = -0.45;
      CY.head.rotation.set(-0.2, 0, 0);
      if (k - lastWindTrailK >= 0.095) {
        lastWindTrailK = k;
        spawnRing(yunoX, yunoY - 0.15, yunoZ, 0x72f2b0);
        spawnBurst(yunoX, yunoY + 0.1, yunoZ + 0.25, 0x7fe8ff, 8);
      }
    });
    setShot('trailSide');
    await say('Asta', 'Hills, rivers, rain, I do not care. Keep up, Yuno!', 3400);
    setShot('trailAhead');
    await say('Yuno', 'You run on legs. I soar on wind. Admit I am faster.', 3400);
    setShot('trailAerial');
    await say('Asta', 'I admit nothing! Race you across the bridge!!', 2800);
    await race;
    scriptedRigs.delete(CY);
    yunoWindRings.forEach((r) => (r.visible = false));

    S.A.st = 'idle';
    S.A.vx = 0;
    CY.root.position.y = 0;
    CY.root.rotation.set(0, Math.PI, 0);
    CY.hips.position.y = 0.98;
    [CY.legL, CY.legR, CY.armL, CY.armR, CY.sL, CY.sR, CY.fL, CY.fR, CY.hips, CY.head].forEach((m) =>
      m.rotation.set(0, 0, 0),
    );
    await cap('Camp: swords, wind, and relentless drills', 2200);
    S.A.x = -3;
    S.A.z = -1.2;
    CY.root.position.set(1.6, 0, 1.5);
    CY.root.rotation.y = -2;
    S.A.st = 'slash';
    S.A.t = 0.05;
    await beat('camp', 'Yuno', 'You’ve swung that giant sword a thousand times since dusk. Sit down.');
    S.A.st = 'idle';
    await beat('camp', 'Asta', 'Not until I hit ten thousand! Tomorrow we see the Royal Capital!');

    // Royal Capital -> Arrival Cutscene + Free-Roam Exploration with Directions to the Colosseum!
    assertRun(runId);
    S.sceneName = 'capital';
    S.sceneLabel = 'Royal Capital · Clover Kingdom';
    applySceneAtmosphere('capital');
    triggerFlash('#ffffff');
    S.A.x = -8.5;
    S.A.z = 0;
    S.A.ry = Math.PI;
    CY.root.position.set(-2.4, 0, 4.8);
    CY.root.rotation.set(0, Math.PI + 0.3, 0);
    await cap('The Royal Capital', 2200);
    setShot('ridge');
    await sleep(2200);
    await beat('gate', 'Asta', 'Whoa! Look at those towers and markets! Even the air smells rich!');
    await beat('gate', 'Yuno', 'The Colosseum Gate is straight North up the Royal Boulevard. Let’s head inside.');

    // Hand movement control to the player through the Royal Capital!
    CY.root.position.set(2.3, 0, -21.8);
    CY.root.rotation.set(0, -0.25, 0);
    S.exploreMode = 'capital';
    S.phase = 0;
    S.lock = false;
    setCine(false);
    setShot('follow', false);
    showHint('WASD / Arrows to explore streets & alleys · Press E near townsfolk to talk · Follow golden arrows North!');

    await until(() => S.A.x >= 22.8 && Math.abs(S.A.z) < 4.5);

    S.exploreMode = 'none';
    S.lock = true;
    S.A.st = 'idle';
    S.A.vx = 0;
    S.A.vz = 0;
    spawnRing(0, 1.6, -24.0, 0xffe066);
    sound.sfx(520, 0.28, 'triangle', 0.08);
    await sleep(360);

    // Colosseum + Anti-Birds & Nero (Anime Ep. 4)
    assertRun(runId);
    S.sceneName = 'colo';
    S.sceneLabel = 'Entrance Exam Colosseum';
    applySceneAtmosphere('colo');
    S.A.x = -5;
    S.A.z = 0;
    S.A.ry = Math.PI;
    CY.root.position.set(-2.4, 0, 4.8);
    CY.root.rotation.set(0, Math.PI + 0.3, 0);
    CAP.forEach((c) => (c.m.root.visible = true));
    triggerFlash('#ffffff');
    setCine(true);
    setShot('colo');
    await sleep(1900);

    antiBirdGroup.visible = true;
    await cap('Anti-Birds gather around the examinees', 2000);
    await beat('antiBirds', 'Applicant', 'Look! Not a single Anti-Bird landed on that tall guy... while that short kid is swarmed by them!');
    await beat('antiBirds', 'Asta', 'Hey!! Stop pecking my head!! Wait—why won’t this little black one get off?!');

    // Yami grabs Asta's head (Anime Ep. 4)
    antiBirdGroup.visible = false;
    CYa.root.visible = true;
    CYa.root.position.set(1.35, 0, 3.85);
    CYa.root.rotation.y = -0.785;
    sitPose(CYa, false);
    await cap('A wrong foot with Captain Yami', 2000);
    await beat('yamiF', 'Stranger', 'Oi, brat. Watch where you swing that thing.');

    // Yami strides forward, flares Dark Magic aura, and clamps his hand on Asta's head!
    await walkRigTo(CYa, 1.35, 3.85, 0.62, 4.35, 580, -0.95);
    scriptedRigs.add(CYa);
    CYa.armR.rotation.set(-1.52, -0.32, 0);
    CYa.fR.rotation.set(-0.15, 0, 0);
    yamiDarkRing.position.set(0.62, 0.08, 4.35);
    (yamiDarkRing.material as THREE.MeshBasicMaterial).opacity = 0.72;
    spawnRing(0.62, 1.2, 4.35, 0x8d2de2);
    sound.sfx(80, 0.45, 'sawtooth', 0.09);
    S.shake = 0.35;
    await beat('yamiGrab', 'Stranger', 'Do you wanna die, shrimp? Take one more step and I crush your skull.');
    (yamiDarkRing.material as THREE.MeshBasicMaterial).opacity = 0;
    scriptedRigs.delete(CYa);
    CYa.armR.rotation.set(0, 0, -0.12);
    CYa.fR.rotation.set(-0.2, 0, 0);

    const b = await presentChoice(
      'What does Asta say to the stranger?',
      [{ label: 'Loud and rude' }, { label: 'Stubborn but polite' }, { label: 'Crack a joke' }],
      false,
    );
    S.impAnswer = b;
    await beat(
      'asta2',
      'Asta',
      [
        'WHO ARE YOU CALLING A SHRIMP, OLD MAN?!',
        'Sorry, sir! But I am not moving. I will become a Magic Knight!',
        'Nice robe! Is that a squad cloak or a very grumpy blanket?',
      ][b],
    );
    await beat(
      'yamiF',
      'Yami',
      ['Loud. Hm. I like loud.', 'Polite and stubborn. Rare combo.', 'Ha! Grumpy blanket. You got nerve, kid.'][b],
    );
    CYa.root.position.set(2, 7.2, -35.0);
    CYa.root.rotation.y = 0;
    sitPose(CYa, true);

    await cap('The Nine Magic Knight Captains Appear', 2200);
    await beat('arena', 'Applicant', 'Look at that kid from earlier. Zero magic! Why is he even here?');
    // Yami silences the noisy crowd
    (yamiDarkRing.material as THREE.MeshBasicMaterial).opacity = 0.85;
    yamiDarkRing.position.set(2, 7.3, -35.0);
    sound.sfx(70, 0.5, 'sawtooth', 0.09);
    await beat('capF', 'Yami', 'Hey, maggots. Shut your mouths before I shut them for you.');
    (yamiDarkRing.material as THREE.MeshBasicMaterial).opacity = 0;
    await beat('balc', 'William', 'I am William Vangeance of the Golden Dawn. Let the Magic Knights Entrance Exam begin.');

    await cap('Test 1: Broom Flight — Magic Tree Descent', 2200);
    await world.showWorldTree(tween);
    await beat('tree', 'William', 'Take a broom and fly. If you cannot even hover, you are unfit to be a Magic Knight.');
    world.broomYuno.visible = true;
    world.broomAsta.visible = true;
    world.broomAsta.position.set(0, 0.14, 5);
    await tween(550, (k) => {
      const e = ease(k);
      CY.root.position.y = lerp(0, 3, e);
      world.broomYuno.position.set(-2.4, lerp(0.14, 3.05, e), 4.8);
    });
    await beat('broom', 'Crowd', 'Look at that boy from the sticks—Yuno is standing effortlessly mid-air!');
    S.A.st = 'run';
    await beat('asta2', 'Asta', 'Fly!! Why won’t you lift?! Fly, you stupid broom!!');
    await beat('asta2', 'Crowd', 'Ha ha! He’s trying to sprint on it across the dirt!');
    S.A.st = 'idle';
    await tween(500, (k) => {
      const e = ease(k);
      CY.root.position.y = lerp(3, 0, e);
      world.broomYuno.position.set(-2.4, lerp(3.05, 0.14, e), 4.8);
    });
    world.broomYuno.visible = world.broomAsta.visible = false;
    world.hideWorldTree(tween);

    await cap('Test 2: Magic Power & Destruction', 2200);
    CA.root.visible = false;
    S.yunoCastTime = S.t;
    CY.armR.rotation.x = -1.6;
    await sleep(750);
    triggerFlash('#ffffff');
    spawnBurst(-2.4, 1.5, 2, 0x9fe8b0, 40);
    sound.sfx(300, 0.3, 'sawtooth', 0.1);
    await beat('yunoF', 'Crowd', 'That gale shredded the target wall in one breath! Yuno is a prodigy!');
    CY.armR.rotation.x = 0;
    CA.root.visible = true;
    await beat('asta2', 'Asta', 'Hmph... Nothing came out. Fine! Just wait until the real fight!');

    CN.root.visible = true;
    CN.root.position.set(-2, 0, 3.8);
    CN.root.rotation.y = 2.3;
    await beat('asta2', 'Sekke', 'Bah-ha! You look down, pal. Stick with me—I’ll help you pass the final test.');
    await beat('asta2', 'Asta', 'Really?! Thanks! You’re the first person here who didn’t laugh at me!');

    await cap('Gate 3: The Combat Exam', 2200);
    await beat('balc', 'William', 'For the final trial, pair up and duel with everything you have.');
    await beat('asta2', 'Sekke', 'Bah-ha! You and me, buddy. Let’s put on a show.');

    S.mirSekke = true;
    S.E.name = 'SEKKE BRONZAZZA';
    S.E.title = 'Bronze Magic';
    S.E.visible = true;
    S.E.hp = 100;
    S.E.x = 6;
    S.E.z = 0;
    setShot('arena');
    await sleep(1000);
    await beat('duel', 'Sekke', 'Bah-ha! You really fell for it, peasant! Bronze Creation Magic: Magnum Cannonball!!');

    const c = await presentChoice(
      'How does Asta fight?',
      [{ label: 'Fast rush' }, { label: 'Guard and counter' }, { label: 'Show off' }],
      false,
    );
    if (c === 0) S.spdMult *= 1.25;
    if (c === 1) S.shieldBlessing = true;
    S.styleName = ['Rush', 'Counter', 'Showy'][c];
    await beat(
      'asta2',
      'Asta',
      ['No tricks. Straight at him!', 'He casts first. I block or cut it, then strike!', 'Watch this, everyone!'][c],
    );

    setCine(false);
    setShot('follow', false);
    S.phase = 2;
    S.lock = false;
    S.dmgMult = 12;
    S.lizardSpeed = c === 1 ? 0.8 : 1.0;
    S.lizardsOn = true;
    S.lizardCd = 0.6;
    bronzeSphere.position.set(S.E.z, 1.4, -S.E.x);
    bronzeSphere.visible = true;
    S.E.castTime = S.t;
    showHint('Slash (Enter / Click) or Block (F / Right-Click) Sekke’s bronze attacks, then shatter his sphere!');

    await until(() => S.E.hp <= 0);
    S.lizardsOn = false;
    lizards.forEach((l) => scene.remove(l.group));
    lizards.length = 0;
    bronzeSphere.visible = false;
    spawnBurst(S.E.z, 1.4, -S.E.x, 0xc9853f, 60);
    S.shake = 0.6;
    sound.sfx(140, 0.4, 'sawtooth', 0.1);
    S.lock = true;
    S.E.st = 'down';
    S.E.t = 0;
    S.timeScale = 0.25;
    setCine(true);
    setShot('finish');
    triggerFlash('#ffffff');
    sound.sfx(60, 0.6, 'sawtooth', 0.1);
    await sleep(1600);
    S.timeScale = 1;

    await beat('asta2', 'Asta', 'I am going to be the Wizard King!');
    await beat('capF', 'William', 'Reinforcement magic? That speed is not normal.');
    await beat('capF', 'Yami', 'No. That is raw strength. And a sword that slices straight through magic.');

    CN.root.visible = false;
    S.mirSekke = false;
    S.E.visible = false;

    await cap('Gate 4: Yuno’s Fight — Towering Tornado', 2200);
    // Keep Asta out of the Colosseum floor during Yuno's solo match!
    CA.root.visible = false;
    CY.root.position.set(2.6, 0, -1);
    CY.root.rotation.set(0, -Math.PI / 2, 0);
    CS.root.visible = true;
    CS.root.position.set(-2.6, 0, -1);
    CS.root.rotation.set(0, Math.PI / 2, 0);
    yunoWindRings.forEach((r) => (r.visible = true));

    await beat('side', 'Salim', 'A peasant from the Forsaken Realm? Let House Hapshass teach you your place!');
    S.salimCastTime = S.t;
    CS.armR.rotation.x = -1.6;
    spawnBurst(-2.6, 1.6, -1, 0xb070ff, 30);
    await sleep(1300);

    S.yunoCastTime = S.t;
    CY.armR.rotation.x = -1.6;
    await sleep(800);
    triggerFlash('#ffffff');
    spawnRing(2.6, 1.2, -1, 0x9fe8b0);
    spawnRing(0, 1.4, -1, 0x7fe8ff);
    spawnBurst(0, 1.5, -1, 0x9fe8b0, 60);
    sound.sfx(300, 0.3, 'sawtooth', 0.1);
    S.shake = 0.55;
    await tween(900, (k) => {
      CS.root.position.x = lerp(-2.6, -11, ease(k));
      CS.root.position.y = Math.sin(k * 3.14) * 2.2;
      CS.root.rotation.z = k * 2.5;
    });
    CY.armR.rotation.x = 0;
    CS.root.visible = false;
    CA.root.visible = true;
    await beat(
      'asta2',
      'Asta',
      S.bond >= 1 ? 'Yuno... Good. I will catch up. Watch me.' : 'Tch. Rival. Fine. I will pass you too.',
    );
    await cap('Gate 5: The Captains Choose', 2400);
    await beat('balc', 'William', 'The captains will now raise their hands. A candidate joins a squad only if a captain chooses them.');

    // All 9 Magic Knight Captains actually raise their hands for Yuno!
    setShot('balc');
    const raiseOrder = [4, 3, 2, 8, 1, 5, 0, 6, 7];
    for (let i = 0; i < raiseOrder.length; i++) {
      const capIdx = raiseOrder[i];
      captainRaiseTarget[capIdx] = 1;
      const capX = capIdx === 8 ? 2 : CAP_SPECS[capIdx].x;
      spawnBurst(capX, 9.8, -35.0, 0xffe066, 10);
      sound.sfx(340 + i * 28, 0.12, 'triangle', 0.045);
      await sleep(95);
    }
    await sleep(520);
    await beat('balc', 'William', 'All nine captains have raised their hands for Yuno. Choose your squad.');
    await beat('yunoF', 'Yuno', 'I choose the Golden Dawn.');

    // All 9 Captains lower their hands — nobody raises a hand for Asta
    captainRaiseTarget.fill(0);
    setShot('balc');
    await sleep(650);
    await beat('balc', 'William', 'Number 165, Asta. No captain has raised a hand.');

    CYa.root.position.set(2.6, 0, 2.4);
    CYa.root.rotation.y = -0.785;
    sitPose(CYa, false);
    await beat('yamiF', 'Yami', 'Oi, no-magic brat. Nobody wants you. Why do you even bother?');

    const v = await presentChoice(
      'Asta answers Yami:',
      [
        { label: 'A vow: “I will be Wizard King!”' },
        { label: 'Defiance: “Try to stop me.”' },
        { label: 'Silence: stand there, unfazed' },
      ],
      false,
    );
    setShot('asta2');
    if (v < 2) await say('Asta', ['Even if no squad picks me, I will become the Wizard King!', 'Try to stop me. I am never backing down!'][v], 2800);
    else await sleep(1800);
    S.vowName = ['Vow', 'Defiance', 'Silence'][v];
    await beat('yamiF', 'Yami', 'All talk is cheap, kid. Survive my Dark Magic slash if you want into the Black Bulls!');

    // Interactive Captain Yami Dark Magic Reflex Test!
    S.drillMode = 'yami';
    S.drillCd = 0.45;
    S.phase = 4;
    S.dmgMult = 3.0;
    S.E.name = 'YAMI SUKEHIRO';
    S.E.title = 'Dark Magic Test';
    S.E.hp = 100;
    S.E.x = 5.8;
    S.E.z = 0;
    S.E.zt = 0;
    S.E.visible = true;
    S.A.x = -4.8;
    S.A.z = 0;
    S.lock = false;
    setCine(false);
    setShot('follow', false);
    showHint('Block (F / R-Click), Slash (Enter / Click), or Dodge Yami’s Dark Magic waves!');

    await until(() => S.E.hp <= 0);
    S.drillMode = 'none';
    magicBolts.forEach((b) => scene.remove(b.mesh));
    magicBolts.length = 0;
    (yamiDarkRing.material as THREE.MeshBasicMaterial).opacity = 0;
    S.E.st = 'idle';
    S.E.visible = false;
    S.phase = 0;
    S.lock = true;
    setCine(true);
    CYa.root.position.set(2.6, 0, 2.4);
    CYa.root.rotation.y = -0.785;
    spawnBurst(0, 1.5, 0, 0x9b3dff, 36);
    sound.sfxSwordClang(true);

    await beat(
      'yamiF',
      'Yami',
      [
        'Ha! You actually stood your ground! Come join the Black Bulls!',
        'Good eyes—you didn’t flinch once. Welcome to the Black Bulls.',
        'Hah! Even held off Dark Magic with pure grit. You’re in the Black Bulls.',
      ][v],
    );
    // Equip Asta with the Black Bulls Squad Mantle!
    astaBlackBullCloak.visible = true;
    spawnRing(S.A.z, 1.35, -S.A.x, 0xffd166);
    spawnBurst(S.A.z, 1.35, -S.A.x, 0xd92d44, 30);
    sound.sfx(420, 0.28, 'triangle', 0.08);
    await beat('victory', 'Yami', 'Wear the robe proud, rookie. Welcome to the worst squad in the Clover Kingdom!');

    endingState = {
      title: 'Gate Cleared: The Entrance Exam',
      summaryLines: [
        `Training Focus: ${res.name}`,
        `First Words to Yami: ${['Rude', 'Polite', 'Joke'][S.impAnswer]}`,
        `Combat Style: ${S.styleName}`,
        `Answer to Yami: ${S.vowName}`,
        'Yuno joined Golden Dawn · Asta joined Black Bulls',
      ],
      canContinueChapter2: false,
    };
    emitHud();
    } catch (err) {
      if ((err as Error)?.message !== RUN_ABORTED) throw err;
    }
  };

  // ========== MAIN UPDATE & RENDER LOOP ==========
  let frameId = 0;
  let lastNow = performance.now();
  let hudTick = 0;
  let disposed = false;

  const updateGame = (dt: number) => {
    const wd = S.freeze > 0 ? 0 : dt * S.timeScale;
    S.freeze = Math.max(0, S.freeze - dt);
    S.t += wd;
    S.A.t += wd;
    S.E.t += wd;
    S.invuln = Math.max(0, S.invuln - wd);

    // Guard Stamina regeneration / drain
    if (S.A.st === 'block') {
      S.A.blockTime += wd;
      S.A.guardStamina = Math.max(0, S.A.guardStamina - 6 * dt);
      if (S.A.guardStamina <= 0) {
        S.A.st = 'idle';
        showHint('Guard broken! Recover stamina or dodge!');
      }
    } else {
      S.A.guardStamina = Math.min(100, S.A.guardStamina + 26 * dt);
    }

    // Movement & Action state transitions (smooth human acceleration, deceleration & turning)
    if (!S.lock && (S.A.st === 'idle' || S.A.st === 'run' || S.A.st === 'block')) {
      if (S.exploreMode === 'capital') {
        const fwd = (up() ? 1 : 0) - (dn() ? 1 : 0);
        const turn = (lt() ? 1 : 0) - (rt() ? 1 : 0);
        if (turn !== 0) {
          S.A.ry += turn * 2.85 * wd;
        }
        const moveMag = fwd !== 0 ? fwd : turn !== 0 ? 0.72 : 0;
        const maxSpd = (blockInputHeld && S.sword ? 2.2 : moveMag < 0 ? 3.8 : 6.1) * S.spdMult;
        if (blockInputHeld && S.sword && S.A.guardStamina > 8) {
          if (S.A.st !== 'block') {
            S.A.st = 'block';
            S.A.blockTime = 0;
          }
        }
        const tvz = Math.sin(S.A.ry) * moveMag * maxSpd;
        const tvx = -Math.cos(S.A.ry) * moveMag * maxSpd;
        const blend = Math.min(1, (moveMag !== 0 ? 20 : 15) * wd);
        S.A.vx = lerp(S.A.vx, tvx, blend);
        S.A.vz = lerp(S.A.vz, tvz, blend);
        S.A.backpedal = moveMag < 0;
        const curSpd = Math.hypot(S.A.vx, S.A.vz);
        if (S.A.st !== 'block') {
          S.A.st = moveMag !== 0 || curSpd > 0.45 ? 'run' : 'idle';
          if (curSpd > 0.35) {
            S.A.walkPhase += (curSpd / 5.4) * 11.5 * wd;
          }
        }
        S.A.x += S.A.vx * wd;
        S.A.z += S.A.vz * wd;
      } else {
        let dx = (up() ? 1 : 0) - (dn() ? 1 : 0);
        let dz = (rt() ? 1 : 0) - (lt() ? 1 : 0);
        const mag = Math.hypot(dx, dz);
        if (mag > 1) {
          dx /= mag;
          dz /= mag;
        }

        if (blockInputHeld && S.sword && S.A.guardStamina > 8) {
          if (S.A.st !== 'block') {
            S.A.st = 'block';
            S.A.blockTime = 0;
          }
          const tvx = dx * 2.2;
          const tvz = dz * 2.2;
          const blend = Math.min(1, 18 * wd);
          S.A.vx = lerp(S.A.vx, tvx, blend);
          S.A.vz = lerp(S.A.vz, tvz, blend);
          S.A.backpedal = false;
        } else {
          const maxSpd = 5.6 * S.spdMult;
          const tvx = dx * maxSpd;
          const tvz = dz * maxSpd;
          const blend = Math.min(1, (mag > 0 ? 22 : 16) * wd);
          S.A.vx = lerp(S.A.vx, tvx, blend);
          S.A.vz = lerp(S.A.vz, tvz, blend);
          S.A.backpedal = S.A.vx < -0.9;
          const curSpd = Math.hypot(S.A.vx, S.A.vz);
          S.A.st = mag > 0 || curSpd > 0.45 ? 'run' : 'idle';
          if (curSpd > 0.35) {
            S.A.walkPhase += (curSpd / 5.4) * 11.5 * wd;
          }
        }
        S.A.x += S.A.vx * wd;
        S.A.z += S.A.vz * wd;
      }
    } else if (!S.lock) {
      S.A.vx = lerp(S.A.vx, 0, Math.min(1, 12 * wd));
      S.A.vz = lerp(S.A.vz, 0, Math.min(1, 12 * wd));
      S.A.backpedal = false;
    }

    if (S.A.st === 'dodge') {
      S.A.x += S.A.dx * 9.2 * wd;
      S.A.z += S.A.dz * 9.2 * wd;
    }
    if (S.A.st === 'slash' && S.A.t < 0.2) {
      if (S.exploreMode === 'capital') {
        S.A.x += -Math.cos(S.A.ry) * 2.2 * wd;
        S.A.z += Math.sin(S.A.ry) * 2.2 * wd;
      } else {
        S.A.x += 2.2 * wd;
      }
    }

    if (!S.lock) {
      if (S.exploreMode === 'capital') {
        const res = world.resolveCapitalCollision(S.A.z, -S.A.x, 0.68);
        S.A.z = res.x;
        S.A.x = -res.z;
      } else {
        S.A.z = clamp(S.A.z, -6.2, 6.2);
        S.A.x = clamp(S.A.x, -9.2, S.E.st === 'down' ? 9.2 : S.E.x - 1.15);
      }
    }

    if (
      (S.A.st === 'slash' && S.A.t > 0.4) ||
      (S.A.st === 'breakfree' && S.A.t > 0.38) ||
      (S.A.st === 'hurt' && S.A.t > 0.3) ||
      (S.A.st === 'dodge' && S.A.t > 0.35)
    ) {
      S.A.st = blockInputHeld && S.sword && S.A.guardStamina > 8 ? 'block' : 'idle';
      if (S.A.st === 'block') S.A.blockTime = 0;
    }

    // Active Sword Slash Hitbox (cleaves chains, eruptions, lizards, and bosses)
    if (S.A.st === 'slash' && !S.A.hitDealt && S.A.t > 0.12) {
      S.A.hitDealt = true;
      spawnSlashTrail();
      sound.sfx(175, 0.12, 'sawtooth', 0.06);

      if (
        S.E.visible &&
        S.E.st !== 'down' &&
        Math.abs(S.E.z - S.A.z) < 1.45 &&
        S.E.x - S.A.x > -0.2 &&
        S.E.x - S.A.x < 3.0
      ) {
        hitEnemy();
      }
    }
    if (S.E.st === 'hurt' && S.E.t > 0.3) {
      S.E.st = 'idle';
    }

    // Phase 1 & Phase 3 Revchi AI (fires multi-chain fan barrages + ground eruptions)
    if (S.phase === 1 && !S.lock) S.p1Time += wd;
    if (!S.ch2Active && S.phase > 0 && S.phase !== 2 && !S.lock && S.E.st !== 'down') {
      S.chainCd -= wd;
      if (S.chainCd <= 0) {
        const r = Math.random();
        if (S.phase === 3) {
          if (r < 0.45) {
            // Triple-chain spread barrage ("Chain Magic: Dance of Iron Snakes")
            [-0.92, 0, 0.92].forEach((bias) => {
              chainSys.spawnChasingChain(S.E.z, -S.E.x, S.A.z, -S.A.x, {
                speed: 13.8,
                turnRate: 3.7,
                lateralBias: bias,
              });
            });
            sound.sfx(200, 0.3, 'triangle', 0.07);
          } else if (r < 0.75) {
            // Ground eruption trap + twin flanking chasing chains
            chainSys.spawnEruption(S.A.z, -S.A.x);
            [-0.75, 0.75].forEach((bias) => {
              chainSys.spawnChasingChain(S.E.z, -S.E.x, S.A.z, -S.A.x, {
                speed: 13.5,
                turnRate: 3.9,
                lateralBias: bias,
              });
            });
            sound.sfx(185, 0.28, 'triangle', 0.06);
          } else {
            // Twin pincer chains + extra ground burst
            [-0.65, 0.65].forEach((bias) => {
              chainSys.spawnChasingChain(S.E.z, -S.E.x, S.A.z, -S.A.x, {
                speed: 14.4,
                turnRate: 4.1,
                lateralBias: bias,
              });
            });
            sound.sfx(210, 0.26, 'triangle', 0.06);
          }
          S.E.castTime = S.t;
          S.chainCd = 1.95;
        } else {
          // Phase 1: escalates from single chain to twin multi-chain salvos
          if (S.p1Time > 7.5 && r < 0.24) {
            chainSys.spawnEruption(S.A.z, -S.A.x);
            chainSys.spawnChasingChain(S.E.z, -S.E.x, S.A.z, -S.A.x, { speed: 11.4, turnRate: 2.9 });
          } else if (S.p1Time > 3.2 && r < 0.85) {
            [-0.68, 0.68].forEach((bias) => {
              chainSys.spawnChasingChain(S.E.z, -S.E.x, S.A.z, -S.A.x, {
                speed: 11.6,
                turnRate: 2.95,
                lateralBias: bias,
              });
            });
            sound.sfx(200, 0.28, 'triangle', 0.06);
          } else {
            chainSys.spawnChasingChain(S.E.z, -S.E.x, S.A.z, -S.A.x, { speed: 11.5, turnRate: 2.9 });
            sound.sfx(200, 0.28, 'triangle', 0.06);
          }
          S.E.castTime = S.t;
          S.chainCd = 2.25;
        }
      }

      S.strafeCd -= wd;
      if (S.strafeCd <= 0) {
        S.E.zt = clamp(S.A.z + (Math.random() - 0.5) * 5.2, -5.2, 5.2);
        S.strafeCd = 2.1;
      }
    }

    if (S.phase === 3 && !S.ch2Active && S.E.st !== 'down') {
      S.E.x += (Math.min(8.5, Math.max(S.A.x + 4.2, 3)) - S.E.x) * Math.min(1, 2 * wd);
    }
    S.E.z += (S.E.zt - S.E.z) * Math.min(1, 6 * wd);

    // Update Living Chasing Chains, Ground Eruptions, and Body Wrap
    chainSys.update(
      wd,
      S.t,
      S.A.x,
      S.A.z,
      {
        locked: S.lock,
        invulnerable: S.invuln > 0,
        dodging: S.A.st === 'dodge',
        slashing: S.A.st === 'slash',
        slashTime: S.A.t,
        blocking: S.A.st === 'block',
        blockTime: S.A.blockTime,
        canBlock: S.sword && S.A.guardStamina > 4,
      },
      {
        onChainStartLaunch: () => {
          sound.sfx(110, 0.2, 'sawtooth', 0.06);
          S.shake = Math.max(S.shake, 0.18);
        },
        onEruptionBurst: () => {
          sound.sfx(85, 0.25, 'sawtooth', 0.08);
          S.shake = Math.max(S.shake, 0.35);
        },
        onSlashNullify: handleNullifyBySlash,
        onBlockNullify: handleNullifyByBlock,
        onHitAsta: (hx, hy, hz, shouldWrap) => {
          hurtAsta(shouldWrap);
          spawnRing(hx, hy, hz, 0xff5577);
        },
      },
    );

    if (S.bindTimer > 0) {
      S.bindTimer = Math.max(0, S.bindTimer - wd);
      S.invuln = Math.max(S.invuln, 0.35);
      chainSys.updateWrap(wd, S.A.z, -S.A.x);
      if (S.bindTimer <= 0 || S.A.st !== 'bound') {
        S.bindTimer = 0;
        if (S.A.st === 'bound') S.A.st = 'idle';
        chainSys.shatterAt(S.A.z, 1.1, -S.A.x, 18);
        spawnBurst(S.A.z, 1.1, -S.A.x, 0xaab4c4, 34);
        sound.sfxDispel();
      }
    }

    // Update Anti-Birds flapping around Asta when visible
    if (antiBirdGroup.visible) {
      antiBirdGroup.position.set(S.A.z, 0, -S.A.x);
      antiBirds.forEach((b, idx) => {
        const ang = S.t * (2.4 + idx * 0.22) + b.phase;
        if (b.isNero) {
          b.bird.group.position.set(0, 2.38 + Math.sin(S.t * 4) * 0.03, 0.02);
          b.bird.group.rotation.y = Math.sin(S.t * 1.4) * 0.25;
        } else {
          b.bird.group.position.set(
            Math.cos(ang) * b.radius,
            b.height + Math.sin(S.t * 6 + b.phase) * 0.14,
            Math.sin(ang) * b.radius,
          );
          b.bird.group.rotation.y = -ang + Math.PI / 2;
        }
        const flap = Math.sin(S.t * 24 + b.phase) * 0.55;
        b.bird.wingL.rotation.z = flap;
        b.bird.wingR.rotation.z = -flap;
      });
    }

    // Chapter 2 Sekke Bronze Lizards + Bronze Cannonball Volley (slashable & blockable!)
    if (S.lizardsOn && !S.lock && S.E.st !== 'down') {
      S.lizardCd -= wd;
      if (S.lizardCd <= 0) {
        spawnBronzeLizard();
        if (S.E.hp < 75) {
          spawnMagicBolt('bronze', (Math.random() - 0.5) * 0.28);
        }
        S.lizardCd = 2.1;
      }
    }
    for (let i = lizards.length - 1; i >= 0; i--) {
      const l = lizards[i];
      const g = l.group;
      const tx = S.A.z;
      const tz = -S.A.x;
      const dx = tx - g.position.x;
      const dz = tz - g.position.z;
      const d = Math.hypot(dx, dz) || 1;
      g.lookAt(tx, 0.38, tz);
      g.position.x += (dx / d) * 5.2 * S.lizardSpeed * wd;
      g.position.z += (dz / d) * 5.2 * S.lizardSpeed * wd;
      g.position.y = 0.38 + Math.abs(Math.sin(S.t * 14)) * 0.08;

      let remove = false;
      if (S.A.st === 'slash' && d < 2.6 && S.A.t > 0.06) {
        remove = true;
        handleNullifyBySlash(g.position.x, 0.7, g.position.z);
        S.E.hp = Math.max(0, S.E.hp - 6);
      } else if (S.A.st === 'block' && d < 1.45 && S.A.guardStamina > 4) {
        remove = true;
        handleNullifyByBlock(g.position.x, 0.7, g.position.z, S.A.blockTime <= 0.28);
        S.E.hp = Math.max(0, S.E.hp - 6);
      } else if (d < 0.92) {
        remove = true;
        if (S.A.st !== 'dodge') {
          if (S.shieldBlessing) {
            S.shieldBlessing = false;
            showParryBanner('COUNTER SHIELD!');
            sound.sfxSwordClang(true);
          } else {
            hurtAsta(false);
          }
        }
      }
      if (remove || S.E.st === 'down') {
        spawnBurst(g.position.x, 0.5, g.position.z, 0xc9833d, 22);
        scene.remove(g);
        lizards.splice(i, 1);
      }
    }

    // Chapter 2 Interactive Drill Spawners (Yuno Wind Orbs + Yami Dark Magic Waves)
    if (S.drillMode !== 'none' && !S.lock) {
      S.drillCd -= wd;
      if (S.drillCd <= 0) {
        if (S.drillMode === 'yuno') {
          S.yunoCastTime = S.t;
          S.E.castTime = S.t;
          spawnMagicBolt('wind', -0.18);
          if (S.E.hp <= 60) spawnMagicBolt('wind', 0.18);
          sound.sfx(390, 0.18, 'triangle', 0.06);
          S.drillCd = 1.45;
        } else {
          S.E.castTime = S.t;
          spawnMagicBolt('dark', (Math.random() - 0.5) * 0.22);
          sound.sfx(92, 0.3, 'sawtooth', 0.075);
          yamiDarkRing.position.set(S.E.z, 0.1, -S.E.x);
          (yamiDarkRing.material as THREE.MeshBasicMaterial).opacity = 0.78;
          S.drillCd = 1.5;
        }
      }
      S.strafeCd -= wd;
      if (S.strafeCd <= 0) {
        S.E.zt = clamp(S.A.z + (Math.random() - 0.5) * 4.4, -4.5, 4.5);
        S.strafeCd = 1.8;
      }
    }

    // Update Magic Bolts (Wind Orbs, Bronze Shots, Dark Magic Crescent Waves)
    for (let i = magicBolts.length - 1; i >= 0; i--) {
      const b = magicBolts[i];
      b.life -= wd;
      const g = b.mesh;
      const tx = S.A.z;
      const tz = -S.A.x;
      const dx = tx - g.position.x;
      const dz = tz - g.position.z;
      const d = Math.hypot(dx, dz) || 1;

      if (b.turnRate > 0) {
        const nx = dx / d;
        const nz = dz / d;
        b.vx = lerp(b.vx, nx, Math.min(1, b.turnRate * wd));
        b.vz = lerp(b.vz, nz, Math.min(1, b.turnRate * wd));
        const len = Math.hypot(b.vx, b.vz) || 1;
        b.vx /= len;
        b.vz /= len;
      }

      g.position.x += b.vx * b.speed * wd;
      g.position.z += b.vz * b.speed * wd;
      if (b.kind === 'wind') {
        g.rotation.y += 4.5 * wd;
      }

      let remove = b.life <= 0;
      const slashReach = b.kind === 'dark' ? 2.75 : 2.5;
      const blockReach = b.kind === 'dark' ? 1.85 : 1.5;
      const hitReach = b.kind === 'dark' ? 1.25 : 0.9;

      if (!remove && S.A.st === 'slash' && d < slashReach && S.A.t > 0.06) {
        remove = true;
        const col = b.kind === 'wind' ? 0x72f2b0 : b.kind === 'dark' ? 0x9b3dff : 0xc9833d;
        spawnRing(g.position.x, 1.1, g.position.z, col);
        spawnBurst(g.position.x, 1.1, g.position.z, 0xf4dfaa, 26);
        sound.sfxDispel();
        showParryBanner(b.kind === 'dark' ? 'DARK MAGIC CLEAVED!' : 'SPELL CLEAVED!');
        if (S.drillMode === 'yuno') S.E.hp = Math.max(0, S.E.hp - 20);
        else if (S.drillMode === 'yami') S.E.hp = Math.max(0, S.E.hp - 25);
        else if (S.phase === 2) S.E.hp = Math.max(0, S.E.hp - 8);
      } else if (!remove && S.A.st === 'block' && d < blockReach && S.A.guardStamina > 4) {
        remove = true;
        handleNullifyByBlock(g.position.x, 1.1, g.position.z, S.A.blockTime <= 0.3);
        if (S.drillMode === 'yuno') S.E.hp = Math.max(0, S.E.hp - 20);
        else if (S.drillMode === 'yami') S.E.hp = Math.max(0, S.E.hp - 25);
        else if (S.phase === 2) S.E.hp = Math.max(0, S.E.hp - 8);
      } else if (!remove && d < hitReach) {
        remove = true;
        if (S.A.st !== 'dodge') {
          hurtAsta(false);
        } else if (S.drillMode === 'yami') {
          showParryBanner('DARK SLASH DODGED!');
          S.E.hp = Math.max(0, S.E.hp - 15);
        }
      }

      if (remove || (S.drillMode === 'none' && S.phase !== 2)) {
        scene.remove(g);
        magicBolts.splice(i, 1);
      }
    }

    // Update particles, rings, trails
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life -= dt;
      r.mesh.scale.setScalar(1 + (0.4 - r.life) * 10);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, r.life / 0.4);
      if (r.life <= 0) {
        scene.remove(r.mesh);
        rings.splice(i, 1);
      }
    }

    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= dt;
      const posAttr = b.points.geometry.attributes.position as THREE.BufferAttribute;
      b.velocities.forEach((v, j) => {
        v[1] -= 12 * dt;
        posAttr.array[j * 3] += v[0] * dt;
        posAttr.array[j * 3 + 1] += v[1] * dt;
        posAttr.array[j * 3 + 2] += v[2] * dt;
      });
      posAttr.needsUpdate = true;
      (b.points.material as THREE.PointsMaterial).opacity = Math.max(0, b.life * 2);
      if (b.life <= 0) {
        scene.remove(b.points);
        bursts.splice(i, 1);
      }
    }

    for (let i = slashTrails.length - 1; i >= 0; i--) {
      const tr = slashTrails[i];
      tr.life -= dt;
      (tr.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, tr.life / 0.24);
      tr.mesh.scale.setScalar(1 + (0.24 - tr.life) * 0.85);
      if (tr.life <= 0) {
        CA.root.remove(tr.mesh);
        slashTrails.splice(i, 1);
      }
    }

    // Ambient mana motes drift
    const mArr = moteGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < MOTE_COUNT; i++) {
      mArr.array[i * 3 + 1] += dt * 0.45;
      mArr.array[i * 3] += dt * 0.25;
      if (mArr.array[i * 3 + 1] > 9) mArr.array[i * 3 + 1] = 0;
      if (mArr.array[i * 3] > 21) mArr.array[i * 3] = -21;
    }
    mArr.needsUpdate = true;

    // Update character transforms & human poses
    if (S.exploreMode === 'capital') {
      // Keep Asta's steering rotation directly under player control
      while (S.A.ry > Math.PI) S.A.ry -= Math.PI * 2;
      while (S.A.ry < -Math.PI) S.A.ry += Math.PI * 2;
    } else {
      let targetRy = Math.PI - clamp((S.E.z - S.A.z) * 0.1, -0.4, 0.4);
      if (S.lock && S.A.st === 'run' && S.sceneName === 'wild') {
        targetRy = Math.PI;
      } else if (!S.lock && S.A.st === 'run' && Math.hypot(S.A.vx, S.A.vz) > 0.6 && S.A.vx >= -0.9) {
        targetRy = Math.atan2(S.A.vz, -S.A.vx);
      }
      // Shortest-angle interpolation so turning never spins the wrong way
      let dRy = targetRy - S.A.ry;
      while (dRy > Math.PI) dRy -= Math.PI * 2;
      while (dRy < -Math.PI) dRy += Math.PI * 2;
      S.A.ry += dRy * Math.min(1, 12 * dt);
    }

    const onWildBridge =
      S.sceneName === 'wild' && -S.A.x >= -14.7 && -S.A.x <= -9.3 && Math.abs(S.A.z) <= 3.1;
    CA.root.position.set(S.A.z, onWildBridge ? 0.34 : 0, -S.A.x);
    CA.root.rotation.y = S.A.ry;
    poseAsta(dt);

    CE.root.position.set(S.E.z, CE.root.position.y, -S.E.x);
    CE.root.rotation.y = Math.atan2(S.A.z - S.E.z, S.E.x - S.A.x);
    poseEnemy(dt);

    if (S.mirSekke) {
      CN.root.position.copy(CE.root.position);
      CN.root.rotation.copy(CE.root.rotation);
      (['hips', 'head', 'armL', 'armR', 'fL', 'fR', 'legL', 'legR', 'sL', 'sR'] as const).forEach((k) => {
        CN[k].position.copy(CE[k].position);
        CN[k].rotation.copy(CE[k].rotation);
      });
      CN.root.visible = true;
      CE.root.visible = false;
    }

    if (S.drillMode === 'yuno') {
      CY.root.position.set(S.E.z, 0, -S.E.x);
      CY.root.rotation.y = Math.atan2(S.A.z - S.E.z, S.E.x - S.A.x);
      CE.root.visible = false;
    } else if (S.drillMode === 'yami') {
      CYa.root.position.set(S.E.z, 0, -S.E.x);
      CYa.root.rotation.y = Math.atan2(S.A.z - S.E.z, S.E.x - S.A.x);
      CE.root.visible = false;
    }

    poseYuno(dt);

    // Rotate active elemental magic sigils
    if (bronzeSphere.visible) {
      bronzeSigil.rotation.z = S.t * 1.4;
    }
    if ((yamiDarkRing.material as THREE.MeshBasicMaterial).opacity > 0.01) {
      yamiDarkRing.rotation.z = -S.t * 1.8;
    }
    const yunoCasting = CY.root.visible && S.t - S.yunoCastTime < 1.5;
    (yunoWindSigil.material as THREE.MeshBasicMaterial).opacity = lerp(
      (yunoWindSigil.material as THREE.MeshBasicMaterial).opacity,
      yunoCasting ? 0.86 : 0,
      Math.min(1, 10 * dt),
    );
    yunoWindSigil.rotation.z = S.t * 2.1;
    yunoWindRings.forEach((r, idx) => {
      if (!r.visible) return;
      r.rotation.z = S.t * (idx === 0 ? 4.4 : -3.8);
      r.scale.setScalar(1 + Math.sin(S.t * 7 + idx * 1.4) * 0.1);
    });

    // Update all visible NPCs, examinees, and seated Magic Knight Captains with natural human motion
    const speaker = dialogueState?.who ?? '';
    if (TowerMaster.root.visible && !scriptedRigs.has(TowerMaster)) {
      applyHumanIdle(TowerMaster, S.t, dt, 1.1, speaker === 'Tower Master');
    }
    if (Orsi.root.visible && !scriptedRigs.has(Orsi)) {
      applyHumanIdle(Orsi, S.t, dt, 0.4, speaker === 'Father Orsi', 0.15);
    }
    if (Nash.root.visible && !scriptedRigs.has(Nash)) {
      applyHumanIdle(Nash, S.t, dt, 1.7, speaker === 'Nash', 0);
    }
    if (Lily.root.visible && !scriptedRigs.has(Lily)) {
      applyHumanIdle(Lily, S.t, dt, 2.9, speaker === 'Sister Lily', -0.18);
    }
    if (CN.root.visible && !S.mirSekke && !scriptedRigs.has(CN)) {
      applyHumanIdle(CN, S.t, dt, 3.6, speaker === 'Sekke');
    }
    if (CS.root.visible && S.t - S.salimCastTime >= 1.2 && !scriptedRigs.has(CS)) {
      applyHumanIdle(CS, S.t, dt, 4.3, speaker === 'Salim');
    }
    if (Thief.root.visible && !scriptedRigs.has(Thief)) {
      applyHumanIdle(Thief, S.t, dt, 1.9, speaker === 'Thief');
    }
    if (CYa.root.visible && !scriptedRigs.has(CYa)) {
      const yamiSeated = CYa.root.position.y > 2.5;
      if (yamiSeated) {
        poseSeatedCaptain(CYa, 8, S.t, dt, speaker === 'Yami');
      } else {
        applyHumanIdle(CYa, S.t, dt, 2.2, speaker === 'Yami' || speaker === 'Stranger');
      }
    }
    CAP.forEach((capObj, idx) => {
      if (capObj.m.root.visible && !scriptedRigs.has(capObj.m)) {
        poseSeatedCaptain(capObj.m, idx, S.t, dt, speaker === capObj.n);
      }
    });

    // Floating Spell Grimoires (hinged open with spinning inner arcane sigil!)
    floaters.forEach((f) => {
      f.k = lerp(f.k, f.shouldShow() ? 1 : 0, 0.18);
      f.group.visible = f.k > 0.03;
      if (!f.group.visible) return;
      const r = f.rig.root;
      const y = r.rotation.y;
      const s = f.side;
      f.group.position.set(
        r.position.x + Math.cos(y) * 0.9 * s + Math.sin(y) * 0.36,
        r.position.y + 1.72 + Math.sin(S.t * 2.5) * 0.06,
        r.position.z - Math.sin(y) * 0.9 * s + Math.cos(y) * 0.36,
      );
      f.group.rotation.set(0, y + 0.25 * s, 0);
      f.group.scale.setScalar(0.55 * f.k + 0.01);
      f.pv.rotation.y = -2.35 * f.k;
      f.bk.position.x = 0.42 * f.k;
      (f.innerSigil.material as THREE.MeshBasicMaterial).opacity = 0.82 * f.k;
      f.innerSigil.rotation.z = S.t * 2.2;
    });

    // Asta's Five-Leaf Grimoire orbiting at his hip
    if (S.fiveLeafGrimoire) {
      const g = S.fiveLeafGrimoire;
      const q = Math.min(1, 6 * dt);
      g.position.x += (S.A.z + 0.7 - g.position.x) * q;
      g.position.y += (1.15 + Math.sin(S.t * 2.2) * 0.06 - g.position.y) * q;
      g.position.z += (-S.A.x - 0.4 - g.position.z) * q;
      g.rotation.y = lerp(g.rotation.y, -0.15, 0.1);
      grimoireGlow.position.copy(g.position);
      S.grimGlowAlpha = lerp(S.grimGlowAlpha, S.A.st === 'slash' || S.A.st === 'block' ? 1 : 0, 0.2);
      grimoireGlow.intensity = 0.65 + S.grimGlowAlpha * 1.8;
      const pl = g.userData.pl as THREE.Sprite;
      pl.scale.setScalar(0.4 + S.grimGlowAlpha * 1.3 + Math.sin(S.t * 3) * 0.05);
    }

    // Keep scene-appropriate fog ranges (interiors, wilderness, capital, giant Colosseum)
    if (S.sceneName === 'colo') {
      sceneFog.near = 88;
      sceneFog.far = 265;
    } else if (S.sceneName === 'wild') {
      sceneFog.near = 34;
      sceneFog.far = 138;
    } else if (S.sceneName === 'hage' && world.churchInteriorGroup.visible) {
      sceneFog.near = 18;
      sceneFog.far = 52;
    } else if (S.sceneName === 'hage' && world.towerInteriorGroup.visible) {
      sceneFog.near = 26;
      sceneFog.far = 76;
    } else {
      sceneFog.near = 46;
      sceneFog.far = 185;
    }

    world.updateWorld(S.t, S.sceneName);
    sound.setCombatMode(!S.cine && S.phase > 0 && !S.lock);

    // Detect closest Royal Capital citizen or Yuno to talk with
    if (S.exploreMode === 'capital' && !S.lock && !isTalkingNpc && !dialogueState) {
      let best: { id: number; name: string; role: string; lines: string[]; x: number; z: number } | null = null;
      let bestD = 2.95;
      const cits = world.getCapitalCitizens();
      for (let i = 0; i < cits.length; i++) {
        const c = cits[i];
        const d = Math.hypot(c.x - S.A.z, c.z - -S.A.x);
        if (d < bestD) {
          bestD = d;
          best = { id: c.id, name: c.name, role: c.role, lines: c.lines, x: c.x, z: c.z };
        }
      }
      if (CY.root.visible) {
        const dy = Math.hypot(CY.root.position.x - S.A.z, CY.root.position.z - -S.A.x);
        if (dy < bestD) {
          best = {
            id: -1,
            name: 'Yuno',
            role: 'Wind Mage Rival',
            lines: [
              'The Magic Knights Entrance Exam starts any minute. Walk straight through the golden portal when you are ready.',
              'Go on and talk to the townsfolk down the streets if you want—let them remember your name.',
            ],
            x: CY.root.position.x,
            z: CY.root.position.z,
          };
        }
      }
      nearestNpc = best;
    } else if (S.exploreMode !== 'capital') {
      nearestNpc = null;
    }

    // Camera Director update
    S.shake *= Math.exp(-9 * dt);
    const shotElapsed = (performance.now() - CD.t0) / 1000;
    const shotFn = SHOTS[CD.shot] || SHOTS.follow;
    const [p, l, f, k] = shotFn(shotElapsed);
    const alpha = 1 - Math.exp(-k * dt);
    const isCineShot = CD.shot !== 'follow';

    if (CD.cut) {
      camera.position.copy(p);
      S.look.copy(l);
      CD.fov = f;
      CD.cut = false;
    } else {
      camera.position.lerp(p, alpha);
      S.look.lerp(l, Math.min(1, alpha * 1.4));
      CD.fov += (f - CD.fov) * (1 - Math.exp(-4 * dt));
    }

    const vz = (S.A.z - CD.pz) / Math.max(dt, 0.001);
    CD.pz = S.A.z;
    CD.roll += ((isCineShot ? 0 : clamp(-vz * 0.006, -0.06, 0.06)) - CD.roll) * (1 - Math.exp(-6 * dt));

    const shakeScale = reducedShake ? 0.08 : 0.3;
    const sk = S.shake * shakeScale;
    const br = isCineShot ? Math.sin(S.t * 0.8) * 0.015 : 0;
    camera.position.x += (Math.random() - 0.5) * sk + br;
    camera.position.y += (Math.random() - 0.5) * sk + br;
    camera.up.set(Math.sin(CD.roll), Math.cos(CD.roll), 0);
    camera.lookAt(S.look);
    camera.fov = (CD.fov + S.shake * (reducedShake ? 1 : 5)) * (camera.aspect < 1 ? 1.35 : 1);
    camera.updateProjectionMatrix();
    rimLight.intensity = isCineShot ? 1.1 : 0.55;

    sun.target.position.set(S.A.z * 0.5, 0, -S.A.x - 4);
    sun.position.set(S.A.z * 0.5 - 7, 12, -S.A.x + 7);

    // Throttle HUD emissions (~20Hz during active combat)
    hudTick += dt;
    if (hudTick >= 0.05) {
      hudTick = 0;
      emitHud();
    }
  };

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 5);
  }

  const tick = () => {
    if (disposed) return;
    const now = performance.now();
    const dt = paused || contextLost ? 0 : Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    if (!paused && !contextLost) {
      updateGame(dt);
    }
    if (!contextLost) {
      const viewW = mountEl.clientWidth || window.innerWidth;
      const viewH = mountEl.clientHeight || window.innerHeight;
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, viewW, viewH);
      renderer.clear(true, true, true);
      renderer.render(scene, camera);

      const showMinimap =
        S.started &&
        !S.cine &&
        !paused &&
        !endingState &&
        !choiceState &&
        minimapRect &&
        minimapRect.w > 10 &&
        minimapRect.h > 10;
      if (showMinimap && minimapRect) {
        mmPlayerBeacon.position.set(S.A.z, 3.2, -S.A.x);
        mmPlayerBeacon.rotation.y = S.A.ry;
        mmEnemyBeacon.visible = S.E.visible && S.phase > 0 && S.E.st !== 'down';
        if (mmEnemyBeacon.visible) {
          mmEnemyBeacon.position.set(S.E.z, 3.1, -S.E.x);
          mmEnemyBeacon.rotation.y = S.t * 2.5;
        }
        mmYunoBeacon.visible = CY.root.visible && !S.ch2Active && S.yunoCaptive;
        if (mmYunoBeacon.visible) {
          mmYunoBeacon.position.set(CY.root.position.x, 3.0, CY.root.position.z);
          mmYunoBeacon.rotation.y = -S.t * 2.0;
        }
        mmGoalBeacon.visible = S.exploreMode === 'capital';
        if (mmGoalBeacon.visible) {
          mmGoalBeacon.position.set(0, 3.4 + Math.sin(S.t * 3.5) * 0.2, -24.0);
          mmGoalBeacon.rotation.y = S.t * 2.2;
        }

        const indoorHall = S.sceneName === 'hage' && world.towerInteriorGroup.visible;
        const camH = indoorHall ? 13.5 : S.exploreMode === 'capital' ? 24 : 21;
        const camBack = indoorHall ? 9.5 : S.exploreMode === 'capital' ? 18.5 : 16.5;
        minimapCam.aspect = minimapRect.w / minimapRect.h;
        minimapCam.updateProjectionMatrix();
        if (S.exploreMode === 'capital') {
          const bx = -Math.sin(S.A.ry);
          const bz = -Math.cos(S.A.ry);
          minimapCam.position.set(S.A.z + bx * camBack, camH, -S.A.x + bz * camBack);
          minimapCam.lookAt(S.A.z - bx * 3.0, 0, -S.A.x - bz * 3.0);
        } else {
          minimapCam.position.set(S.A.z, camH, -S.A.x + camBack);
          minimapCam.lookAt(S.A.z, 0, -S.A.x - 2.2);
        }

        renderer.clearDepth();
        renderer.setScissorTest(true);
        renderer.setViewport(minimapRect.x, minimapRect.y, minimapRect.w, minimapRect.h);
        renderer.setScissor(minimapRect.x, minimapRect.y, minimapRect.w, minimapRect.h);
        const prevBg = scene.background;
        const prevFog = scene.fog;
        scene.background = minimapBgColor;
        scene.fog = minimapFog;
        renderer.render(scene, minimapCam);
        scene.background = prevBg;
        scene.fog = prevFog;
        renderer.setScissorTest(false);
        renderer.setViewport(0, 0, viewW, viewH);
      }
    }
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  };

  // Start rendering title backdrop immediately
  applySceneAtmosphere('hage', 'towerExterior');
  setShot('title', true);
  emitHud();
  tick();

  // Window, WebGL Context & Input Listeners
  const onResize = () => {
    const w = mountEl.clientWidth || window.innerWidth;
    const h = mountEl.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  const onContextLost = (e: Event) => {
    e.preventDefault();
    contextLost = true;
    paused = true;
    emitHud();
  };
  const onContextRestored = () => {
    contextLost = false;
    lastNow = performance.now();
    emitHud();
  };
  const onKeyDownEvent = (e: KeyboardEvent) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k.startsWith('arrow') || k === ' ' || k === 'enter') e.preventDefault();
    handleKeyDown(k);
  };
  const onKeyUpEvent = (e: KeyboardEvent) => handleKeyUp(e.key);
  const onMouseDown = (e: MouseEvent) => {
    if ((e.target as HTMLElement)?.closest('button, input, label')) return;
    sound.unlock();
    if (paused || contextLost) return;
    if (activeSkipResolver) {
      activeSkipResolver();
      return;
    }
    if (!S.lock) {
      if (e.button === 0) {
        if (S.exploreMode === 'capital') {
          camDragActive = true;
          camDragLastX = e.clientX;
        } else {
          performAttack();
        }
      }
      if (e.button === 2) setBlockActive(true);
    }
  };
  const onMouseMove = (e: MouseEvent) => {
    if (camDragActive && S.exploreMode === 'capital' && !S.lock && !paused && !contextLost) {
      const dx = e.clientX - camDragLastX;
      camDragLastX = e.clientX;
      S.A.ry -= dx * 0.0065;
    }
  };
  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) camDragActive = false;
    if (e.button === 2) setBlockActive(false);
  };
  const onContextMenu = (e: MouseEvent) => {
    if (!S.lock) e.preventDefault();
  };

  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', onKeyDownEvent);
  window.addEventListener('keyup', onKeyUpEvent);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('contextmenu', onContextMenu);
  renderer.domElement.addEventListener('webglcontextlost', onContextLost);
  renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

  const skipScene = () => {
    if (!(S.started && !endingState && !choiceState && (S.lock || S.cine))) return;
    paused = false;
    S.skipFlag = true;
    [...activeTimers].forEach((fn) => fn());
    activeSkipResolver?.();
  };

  const returnToTitle = () => {
    activeRunId++;
    clearStoryUi();
    S.started = false;
    S.phase = 0;
    S.sword = false;
    S.exploreMode = 'none';
    S.lock = true;
    S.cine = false;
    S.sceneName = 'hage';
    S.sceneLabel = 'Hage Village · Grimoire Tower';
    if (S.fiveLeafGrimoire) {
      scene.remove(S.fiveLeafGrimoire);
      S.fiveLeafGrimoire = null;
    }
    grimoireGlow.intensity = 0;
    resetCombatActors();
    Orsi.root.visible = Nash.root.visible = Lily.root.visible = false;
    TowerMaster.root.visible = false;
    CN.root.visible = CS.root.visible = CYa.root.visible = false;
    CAP.forEach((c) => (c.m.root.visible = false));
    CE.root.visible = true;
    CY.root.visible = true;
    CY.root.position.set(3.4, 0, -11);
    CY.root.rotation.y = -0.32;
    applySceneAtmosphere('hage', 'towerExterior');
    setShot('title', true);
    sound.setCombatMode(false);
    emitHud();
  };

  return {
    startChapter1: () => {
      sound.unlock();
      void runChapter1();
    },
    startChapter2: () => {
      sound.unlock();
      void runChapter2();
    },
    restart: () => {
      sound.unlock();
      if (S.chapter === 2) void runChapter2();
      else void runChapter1();
    },
    returnToTitle,
    togglePause,
    setPaused,
    skipScene,
    advanceDialogue: () => {
      if (!paused) activeSkipResolver?.();
    },
    selectChoice: (idx: number) => {
      if (!paused) activeChoiceResolver?.(idx);
    },
    talkToNearby: () => {
      void performTalk();
    },
    toggleMute: () => {
      sound.toggleMute();
      persistPrefs();
      emitHud();
    },
    setVolume: (percent: number) => {
      sound.setVolume(percent);
      persistPrefs();
      emitHud();
    },
    toggleCameraMode: () => {
      camWide = !camWide;
      persistPrefs();
      emitHud();
    },
    toggleReducedShake: () => {
      reducedShake = !reducedShake;
      persistPrefs();
      emitHud();
    },
    setMinimapRect: (rect) => {
      if (!rect) {
        minimapRect = null;
        return;
      }
      const viewH = mountEl.clientHeight || window.innerHeight;
      minimapRect = {
        x: Math.round(rect.x),
        y: Math.round(viewH - (rect.y + rect.height)),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
      };
    },
    pressKey: (key: string) => handleKeyDown(key),
    releaseKey: (key: string) => handleKeyUp(key),
    triggerAttack: () => performAttack(),
    setBlocking: (active: boolean) => setBlockActive(active),
    triggerDodge: () => performDodge(),
    dispose: () => {
      disposed = true;
      activeRunId++;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDownEvent);
      window.removeEventListener('keyup', onKeyUpEvent);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      sound.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    },
  };
}
