import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { ChainMagicSystem } from './chains';
import {
  buildAntiBird,
  buildBlackBullsCloak,
  buildCeremonyGrimoire,
  buildDemonSlayerSword,
  buildVoxelHuman,
  buildYunoCaptivityProps,
} from './characters';
import { createBlobShadowTexture, createRadialGlowTexture, createSkyGradientTexture } from './textures';
import {
  AstaActionState,
  CharacterRig,
  ChoiceOption,
  EnemyState,
  GameController,
  HudSnapshot,
  SceneName,
} from './types';
import { buildWorld, WorldHandles } from './world';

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

export function createAstaGame(
  mountEl: HTMLElement,
  onHudChange: (snapshot: HudSnapshot) => void,
): GameController {
  const isSoftwareGl = detectSoftwareWebGL();
  const sound = new SoundEngine();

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
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  mountEl.appendChild(renderer.domElement);

  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  scene.background = createSkyGradientTexture();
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

  // Upgrade Asta's Demon-Slayer Sword aura reference
  const { sword: customSword, antiAura: swordAntiAura } = buildDemonSlayerSword(!isSoftwareGl);
  CA.fR.remove(CA.sw);
  CA.sw = customSword;
  CA.sw.position.set(0, -0.36, 0);
  CA.sw.rotation.x = -1.0;
  CA.sw.visible = false;
  CA.fR.add(CA.sw);

  // Anti-Magic Guard Shield Ward (visible on sword when blocking; +Z is local voxel forward)
  const guardWardMat = new THREE.MeshBasicMaterial({
    color: 0xff425c,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const guardWard = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.92, 6), guardWardMat);
  guardWard.position.set(0, 1.35, 0.58);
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
  const yunoFourLeafGrim = buildCeremonyGrimoire(0x1f5f4e, 4, 0xffe066);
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

  // Yami Dark Magic pressure aura ring
  const yamiDarkRing = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 1.45, 28),
    new THREE.MeshBasicMaterial({
      color: 0x7220a8,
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

  // 2. Yuno (CY) -> Stylized Voxel Humanoid with raven hair, golden eyes & Four-Leaf Clover pendant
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

  // Yuno Wind Spirit rings (shown when casting in Ch2)
  const windRingMat = new THREE.MeshBasicMaterial({ color: 0x7fe8ff, transparent: true, opacity: 0.75 });
  const yunoWindRings: THREE.Mesh[] = [0.45, 0.78].map((y) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.038, 6, 18), windRingMat);
    t.position.y = y;
    t.rotation.x = Math.PI / 2;
    t.visible = false;
    CY.hips.add(t);
    return t;
  });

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
  Orsi.root.position.set(-1.8, 0, -4);
  Nash.root.position.set(0.2, 0, -4);
  Lily.root.position.set(2.0, 0, -4);

  const sitPose = (m: CharacterRig, seated: boolean) => {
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
    m.root.position.set(sp.x, 5, -14.3);
    sitPose(m, true);
    return { n: sp.n, m };
  });
  CYa.root.position.set(2, 5, -14.3);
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

  // Floating Grimoires (appear only while owner casts)
  const floaters: FloatingGrimoire[] = [];
  const createFloater = (
    rig: CharacterRig,
    coverColor: number,
    cloverLeaves: number,
    emblemColor: number,
    shouldShow: () => boolean,
    side = 1,
  ) => {
    const g = new THREE.Group();
    const coverMat = new THREE.MeshStandardMaterial({ color: coverColor, roughness: 0.72, metalness: 0.1 });
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xe8dab4, roughness: 0.9 });
    const embMat = new THREE.MeshBasicMaterial({ color: emblemColor });

    const back = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.66, 0.08), coverMat);
    g.add(back);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.6, 0.1), pageMat);
    pages.position.x = 0.02;
    g.add(pages);
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.66, 0.04), coverMat);
    front.position.z = 0.07;
    g.add(front);
    for (let i = 0; i < cloverLeaves; i++) {
      const a = (i / cloverLeaves) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.065, 8), embMat);
      leaf.position.set(Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0.025);
      front.add(leaf);
    }
    g.visible = false;
    scene.add(g);
    floaters.push({ rig, group: g, shouldShow, k: 0, side });
  };

  // Sekke's Bronze Magic Sphere + Homing Bronze Lizards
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
  bronzeSphere.visible = false;
  scene.add(bronzeSphere);

  interface BronzeLizard {
    group: THREE.Group;
  }
  const lizards: BronzeLizard[] = [];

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

  createFloater(CE, 0x2e8a4a, 3, 0xffd166, () => !S.ch2Active && S.t - S.E.castTime < 1.15);
  createFloater(CY, 0x3b6b4a, 4, 0xd8e060, () => S.t - S.yunoCastTime < 1.6);
  createFloater(CN, 0xb87333, 3, 0xffd166, () => S.ch2Active && S.t - S.E.castTime < 1.2);
  createFloater(CS, 0x4a1a6a, 3, 0xffd166, () => S.t - S.salimCastTime < 1.4);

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
  let dialogueState: { who: string; text: string } | null = null;
  let captionText: string | null = null;
  let hintText: string | null = null;
  let hintTimer: number | null = null;
  let choiceState: HudSnapshot['choice'] = null;
  let endingState: HudSnapshot['ending'] = null;
  let activeSkipResolver: (() => void) | null = null;
  let activeChoiceResolver: ((idx: number) => void) | null = null;
  const activeTimers = new Set<() => void>();

  const emitHud = () => {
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
      flashColor,
      speedLines: speedLinesActive,
      sepia: sepiaActive,
      bw: bwActive,
      parryBanner: parryBannerText,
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

  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      if (S.skipFlag) {
        resolve();
        return;
      }
      let tid = 0;
      const done = () => {
        clearTimeout(tid);
        activeTimers.delete(done);
        resolve();
      };
      tid = window.setTimeout(done, ms);
      activeTimers.add(done);
    });

  const tween = (ms: number, fn: (k: number) => void) =>
    new Promise<void>((resolve) => {
      if (S.skipFlag) {
        fn(1);
        resolve();
        return;
      }
      const start = performance.now();
      const step = (now: number) => {
        const k = S.skipFlag ? 1 : Math.min(1, (now - start) / ms);
        fn(k);
        if (k < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });

  const until = (pred: () => boolean) =>
    new Promise<void>((resolve) => {
      const iv = window.setInterval(() => {
        if (pred()) {
          clearInterval(iv);
          resolve();
        }
      }, 80);
    });

  const say = (who: string, text: string, ms = 2700) =>
    new Promise<void>((resolve) => {
      if (S.skipFlag) {
        resolve();
        return;
      }
      dialogueState = { who, text };
      emitHud();
      sound.sfx(520, 0.03, 'triangle', 0.02);
      const tm = window.setTimeout(() => activeSkipResolver?.(), ms);
      activeSkipResolver = () => {
        clearTimeout(tm);
        dialogueState = null;
        activeSkipResolver = null;
        emitHud();
        resolve();
      };
    });

  const talk = (who: string, text: string, ms = 2700) => {
    void say(who, text, ms);
  };

  const cap = async (text: string, ms: number) => {
    captionText = text;
    emitHud();
    await sleep(ms);
    captionText = null;
    emitHud();
    await sleep(380);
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
      const g = clamp(S.E.x - S.A.x, 2, 14);
      CD.sm = lerp(CD.sm, S.A.st === 'run' ? 1 : 0, 0.06);
      return [
        V(S.A.z * 0.8 + 1.3, 2.75 + g * 0.08, -S.A.x + 5.7 + g * 0.22),
        V(lerp(S.A.z, S.E.z, 0.35), 1.5, -S.A.x - 6 - g * 0.5),
        46 + g * 0.7 + CD.sm * 3,
        5.5,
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
      return [V(S.A.z + 7.5 - s * 0.4, 1.3, m), V((S.A.z + S.E.z) / 2, 1.5, m), 36, 10];
    },
    victory(s) {
      return [orb(S.A.z, -S.A.x, 5, Math.PI - 0.5 - s * 0.12, 1.6 + s * 0.12), V(S.A.z, 1.8, -S.A.x), 42, 10];
    },
    send() {
      return [V(2, 2.4, 9.5), V(0, 2.2, -5), 50, 8];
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
      return [V(0, 7.2, 1.8), V(0, 6.2, -14.8), 48, 8];
    },
    capF(s) {
      return [V(-1 + s * 0.1, 6, -10.8), V(0, 6.3, -14.8), 30, 10];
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

  // Five-Leaf Grimoire & Demon-Slayer reveal sequence
  const buildCloverEmblem = () => {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0);
    sh.bezierCurveTo(-0.05, 0.08, -0.26, 0.14, -0.22, 0.3);
    sh.bezierCurveTo(-0.19, 0.42, -0.04, 0.4, 0, 0.3);
    sh.bezierCurveTo(0.04, 0.4, 0.19, 0.42, 0.22, 0.3);
    sh.bezierCurveTo(0.26, 0.14, 0.05, 0.08, 0, 0);
    const geo = new THREE.ShapeGeometry(sh, 12);
    const G = new THREE.Group();
    const redMat = new THREE.MeshBasicMaterial({ color: 0xd0201a, side: THREE.DoubleSide });
    const blkMat = new THREE.MeshBasicMaterial({ color: 0x050404, side: THREE.DoubleSide });
    for (let i = 0; i < 5; i++) {
      const a = new THREE.Group();
      a.rotation.z = (i / 5) * Math.PI * 2;
      const r = new THREE.Mesh(geo, redMat);
      r.position.set(0, 0.05, -0.002);
      r.scale.set(1.08, 1.28, 1);
      a.add(r);
      const b = new THREE.Mesh(geo, blkMat);
      b.position.set(0, 0.1, 0.002);
      b.scale.set(0.86, 1, 1);
      a.add(b);
      G.add(a);
    }
    return G;
  };

  const createFiveLeafGrimoire = () => {
    const g = new THREE.Group();
    const bk = new THREE.Group();
    g.add(bk);

    const coverMat = new THREE.MeshStandardMaterial({ color: 0x5c1a16, roughness: 0.65, metalness: 0.12 });
    const spineMat = new THREE.MeshStandardMaterial({ color: 0x2a0e0a, roughness: 0.7 });
    const pageMat = new THREE.MeshStandardMaterial({ color: 0xe8dab4, roughness: 0.88 });
    const inkMat = new THREE.MeshBasicMaterial({ color: 0x8a7650 });

    const backC = new THREE.Mesh(new THREE.BoxGeometry(1, 1.3, 0.07), coverMat);
    backC.position.z = -0.07;
    bk.add(backC);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.22, 0.1), pageMat);
    pages.position.z = 0.015;
    bk.add(pages);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.32, 0.26), spineMat);
    spine.position.set(-0.5, 0, 0.02);
    bk.add(spine);

    [-0.35, -0.15, 0.05, 0.25].forEach((y) => {
      const ink = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.02, 0.01), inkMat);
      ink.position.set(0.05, y, 0.07);
      bk.add(ink);
    });

    const pv = new THREE.Group();
    pv.position.set(-0.5, 0, 0.1);
    bk.add(pv);
    const frontC = new THREE.Mesh(new THREE.BoxGeometry(1, 1.3, 0.07), coverMat);
    frontC.position.x = 0.5;
    pv.add(frontC);
    const frontP = new THREE.Mesh(new THREE.BoxGeometry(0.94, 1.22, 0.03), pageMat);
    frontP.position.set(0.5, 0, -0.05);
    pv.add(frontP);

    const cl = buildCloverEmblem();
    cl.scale.setScalar(0.7);
    cl.position.set(0.5, -0.04, 0.05);
    pv.add(cl);

    const cb = buildCloverEmblem();
    cb.scale.setScalar(0.7);
    cb.rotation.y = Math.PI;
    cb.position.set(0, -0.04, -0.115);
    bk.add(cb);

    const mkSprite = (c: string, sz: number, z: number) => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: createRadialGlowTexture(c),
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          fog: false,
        }),
      );
      s.scale.set(sz, sz, 1);
      s.position.z = z;
      g.add(s);
      return s;
    };
    mkSprite('rgba(255,70,50,0.85)', 3.4, -0.2);
    const pl = mkSprite('rgba(255,235,200,0.95)', 0.01, 0.25);
    g.userData = { pv, bk, pl };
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
    const { pv, bk, pl } = g.userData as { pv: THREE.Group; bk: THREE.Group; pl: THREE.Sprite };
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
    });

    S.fiveLeafGrimoire = g;
    S.A.st = 'idle';
    bwActive = false;
    emitHud();
    await sleep(450);
  };

  // Choice helpers
  const presentChoice = (title: string, options: ChoiceOption[], timed: boolean): Promise<number> =>
    new Promise((resolve) => {
      S.skipFlag = false;
      if (timed) S.timeScale = 0.08;
      const start = performance.now();
      let done = false;
      let iv = 0;

      const finish = (idx: number) => {
        if (done) return;
        done = true;
        clearInterval(iv);
        choiceState = null;
        activeChoiceResolver = null;
        S.timeScale = 1;
        emitHud();
        resolve(idx);
      };

      activeChoiceResolver = finish;
      choiceState = { title, options, timed, progress: 1 };
      emitHud();

      if (timed) {
        iv = window.setInterval(() => {
          const k = (performance.now() - start) / 7000;
          if (k >= 1) {
            finish(options.length - 1);
          } else if (choiceState) {
            choiceState = { ...choiceState, progress: 1 - k };
            emitHud();
          }
        }, 50);
      }
    });

  const beat = async (shotName: string, who: string, text: string) => {
    setShot(shotName);
    await say(who, text, Math.max(3200, text.length * 88));
    await sleep(450);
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
          armRRx = -0.52 + b * 0.04;
          fRRx = -1.05;
        } else {
          armRRx = -0.45 + Math.sin(t * 6.0) * 0.3;
          fRRx = -0.92;
        }
      } else {
        armLRx = 0.12 + b * 0.035;
        armLRz = 0.13;
        fLRx = -0.48 - b * 0.03;
        if (S.sword) {
          armRRx = -0.48 + b * 0.025;
          armRRz = -0.14;
          fRRx = -1.04;
        } else {
          armRRx = -b * 0.035;
          armRRz = -0.12;
          fRRx = -0.28;
        }
      }
    } else if (st === 'run') {
      const spd = Math.hypot(S.A.vx, S.A.vz);
      const amp = S.lock ? 1 : clamp(spd / 4.2, 0.45, 1.08);
      const p = S.lock ? t * 12 : S.A.walkPhase;
      const dirSign = !S.lock && S.A.vx < -0.9 ? -1 : 1;
      const s2 = Math.sin(p) * amp;
      const c2 = Math.cos(p) * amp;
      legLRx = s2 * 0.9 * dirSign;
      legRRx = -s2 * 0.9 * dirSign;
      sLRx = Math.max(0, -Math.sin(p + 0.9) * dirSign) * 1.2 * amp + 0.12;
      sRRx = Math.max(0, Math.sin(p + 0.9) * dirSign) * 1.2 * amp + 0.12;
      armLRx = -s2 * 0.85 * dirSign;
      armLRz = 0.13;
      fLRx = -1.3;
      if (S.sword) {
        armRRx = s2 * 0.28 - 0.55;
        armRRz = -0.14;
        fRRx = -1.12;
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
      hipsRy = -0.45 * settle;
      legLRx = -0.32 * settle;
      legLRz = 0.16 * settle;
      legRRx = 0.22 * settle;
      legRRz = -0.16 * settle;
      sLRx = 0.45 * settle;
      sRRx = 0.35 * settle;
      armRRx = -1.15 * settle;
      armRRy = 0.48 * settle;
      armRRz = -0.35 * settle;
      fRRx = -1.1 * settle;
      fRRy = 0.35 * settle;
      fRRz = 0.5 * settle;
      armLRx = -1.1 * settle;
      armLRy = -0.5 * settle;
      armLRz = 0.35 * settle;
      fLRx = -1.15 * settle;
      fLRz = -0.3 * settle;
      headRx = -0.12 * settle;
      headRy = 0.42 * settle;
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
      if (p < 0.3) {
        const k = ease(p / 0.3);
        a = lerp(0, 2.7, k);
        tw = -0.5 * k;
        f = -0.2 - 0.9 * k;
      } else if (p < 0.55) {
        const k = ease((p - 0.3) / 0.25);
        a = lerp(2.7, -1.3, k);
        tw = lerp(-0.5, 0.5, k);
        f = lerp(-1.1, -0.1, k);
      } else {
        const k = (p - 0.55) / 0.45;
        a = lerp(-1.3, 0, k);
        tw = 0.5 * (1 - k);
        f = lerp(-0.1, -0.2, k);
      }
      armRRx = a;
      fRRx = f;
      hipsRy = tw;
      if (S.A.combo === 2) {
        armLRx = a * 0.9;
        fLRx = f;
      } else {
        armLRx = -a * 0.3;
      }
      if (S.A.combo === 1) hipsRz = 0.35 * Math.sin(p * 3.14);
      const lg = p < 0.3 ? 0 : p < 0.55 ? ease((p - 0.3) / 0.25) : Math.max(0, 1 - (p - 0.55) / 0.45);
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
    S.A.dx = (up() ? 1 : 0) - (dn() ? 1 : 0);
    S.A.dz = (rt() ? 1 : 0) - (lt() ? 1 : 0);
    if (!S.A.dx && !S.A.dz) S.A.dx = -1;
    S.A.st = 'dodge';
    S.A.t = 0;
    S.invuln = 0.45;
    sound.sfx(135, 0.1, 'triangle');
  };

  const setBlockActive = (active: boolean) => {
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

  const handleKeyDown = (rawKey: string) => {
    sound.unlock();
    const k = rawKey.toLowerCase();
    K[k] = true;

    if (choiceState && ['1', '2', '3'].includes(k)) {
      const idx = Number(k) - 1;
      if (idx >= 0 && idx < choiceState.options.length) {
        activeChoiceResolver?.(idx);
      }
      return;
    }
    if (S.started && !endingState && !choiceState && (S.lock || S.cine) && (k === 'escape' || k === ' ')) {
      skipScene();
      return;
    }
    if (k === 'm') {
      sound.toggleMute();
      emitHud();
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
    bronzeSphere.visible = false;
    S.bindTimer = 0;
    S.lizardsOn = false;
    S.A.hp = 100;
    S.A.guardStamina = 100;
    S.A.st = 'idle';
    S.A.t = 0;
    S.A.x = -5;
    S.A.z = 0;
    S.A.vx = 0;
    S.A.vz = 0;
    S.A.walkPhase = 0;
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
    ceremonyGroup.visible = false;
    yunoFourLeafGrim.visible = false;
    antiBirdGroup.visible = false;
    astaBlackBullCloak.visible = false;
    (yamiDarkRing.material as THREE.MeshBasicMaterial).opacity = 0;
  };

  const runChapter1 = async () => {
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
    endingState = null;
    if (S.fiveLeafGrimoire) {
      scene.remove(S.fiveLeafGrimoire);
      S.fiveLeafGrimoire = null;
    }
    grimoireGlow.intensity = 0;
    resetCombatActors();

    // Scene 0 (Anime Ep. 1): Hage Church Proposal & Sister Lily's Holy Fist of Love!
    world.setScene('hage', false);
    CE.root.visible = false;
    CY.root.visible = true;
    CY.root.position.set(-2.3, 0, 4.6);
    CY.root.rotation.set(0, Math.PI + 0.35, 0);
    CN.root.visible = false;
    CS.root.visible = false;
    CYa.root.visible = false;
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

    // Transition to Grimoire Tower & Ceremony (Anime Ep. 1)
    Orsi.root.visible = Nash.root.visible = Lily.root.visible = false;
    world.setScene('hage', true);
    S.sceneLabel = 'Hage Village · Grimoire Tower';
    CE.root.visible = true;
    CY.root.position.set(3.4, 0, -11);
    CY.root.rotation.set(0, -0.3, 0);
    S.A.x = -5;
    S.A.z = 0;
    S.yunoCaptive = true;

    triggerFlash('#ffffff');
    setShot('crane');
    await cap('Grimoire Acceptance Ceremony', 2200);

    // Floating Ceremony Grimoires descending from the tower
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

    sepiaActive = true;
    emitHud();
    await cap('Years ago', 2100);
    await beat('yuno', 'Young Yuno', 'Give it back! That necklace is all I have!');
    await beat('faceAsta', 'Young Asta', 'Hey, thief! Give Yuno his necklace back!');
    await beat('kneel', 'Young Asta', 'I do not care how many times you hit me. I am not stopping!');
    await beat('yuno', 'Young Yuno', 'Asta... I will stop crying. I will get stronger too.');
    await beat('faceAsta', 'Young Asta', 'Then let us compete. Whoever becomes the Wizard King first wins!');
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
  };

  const runChapter2 = async () => {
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
    endingState = null;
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
    yunoWindRings.forEach((r) => (r.visible = false));
    world.setScene('hage', false);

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
        'Every swing and every push-up, I am getting stronger!',
        'Yuno, again! This time I will land a hit!',
        'First the church chores. Then I train twice as hard.',
      ][tr],
    );
    await beat('duo', 'Yuno', 'We leave tomorrow. Try not to trip over your own sword.');
    await cap('The farewell dinner at the church', 2400);
    await beat('send', 'Father Orsi', 'Eat well, both of you. Asta... I worry about you facing nobles without any mana.');
    await beat('send', 'Nash', 'Orphans and peasants never beat nobles. You will get crushed.');
    await beat('asta2', 'Asta', 'Where you are born does not decide how far you go. Watch me.');
    await cap('The farewell outside the church', 2200);
    await beat('send', 'Sister Lily', 'Be careful, you two. This home will always be here for you.');
    await cap('They set off for the Royal Capital', 2200);

    // Road & Campfire
    S.sceneName = 'wild';
    S.sceneLabel = 'Wilderness Road · Forest Trail';
    world.setScene('wild');
    Orsi.root.visible = Nash.root.visible = Lily.root.visible = false;
    triggerFlash('#ffffff');
    S.A.x = -5;
    S.A.z = 0;
    S.A.st = 'run';
    CY.root.position.set(-2.2, 0, -S.A.x + 0.3);
    CY.root.rotation.set(0, Math.PI, 0);
    await cap('Six months on the road', 2500);

    scriptedRigs.add(CY);
    const race = tween(9500, (k) => {
      S.A.x = lerp(-5, 4.5, k);
      const w = Math.sin(k * 150);
      CY.root.position.set(-2.2, Math.abs(w) * 0.08, -S.A.x + 0.3);
      CY.legL.rotation.x = w * 0.9;
      CY.legR.rotation.x = -w * 0.9;
      CY.sL.rotation.x = Math.max(0, -Math.sin(k * 150 + 0.9)) * 1.2 + 0.1;
      CY.sR.rotation.x = Math.max(0, Math.sin(k * 150 + 0.9)) * 1.2 + 0.1;
      CY.armL.rotation.x = -w * 0.8;
      CY.armR.rotation.x = w * 0.8;
      CY.fL.rotation.x = CY.fR.rotation.x = -1.3;
      CY.hips.rotation.x = 0.2;
      CY.hips.rotation.y = w * 0.12;
      CY.head.rotation.x = -0.15;
    });
    setShot('trail');
    await say('Asta', 'Hills, rivers, rain, I do not care. Keep up, Yuno!', 3200);
    await say('Yuno', 'You run on legs. I use wind. Admit I am faster.', 3200);
    await say('Asta', 'I admit nothing!', 2500);
    await race;
    scriptedRigs.delete(CY);

    S.A.st = 'idle';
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

    // Royal Capital
    S.sceneName = 'capital';
    S.sceneLabel = 'Royal Capital · Clover Kingdom';
    world.setScene('capital');
    triggerFlash('#ffffff');
    S.A.x = -5;
    S.A.z = 0;
    CY.root.position.set(-2.4, 0, 4.8);
    CY.root.rotation.set(0, Math.PI + 0.3, 0);
    await cap('The Royal Capital', 2400);
    setShot('ridge');
    await sleep(2400);
    await beat('gate', 'Asta', 'Whoa! Look at those towers and markets! Even the air smells rich!');
    await beat('gate', 'Yuno', 'Keep moving. The Magic Knights Entrance Exam starts soon.');

    // Colosseum + Anti-Birds & Nero (Anime Ep. 4)
    S.sceneName = 'colo';
    S.sceneLabel = 'Entrance Exam Colosseum';
    world.setScene('colo');
    CAP.forEach((c) => (c.m.root.visible = true));
    triggerFlash('#ffffff');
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
    CYa.root.position.set(2, 5, -14.3);
    CYa.root.rotation.y = 0;
    sitPose(CYa, true);

    await cap('The Nine Magic Knight Captains Appear', 2200);
    await beat('arena', 'Applicant', 'Look at that kid from earlier. Zero magic! Why is he even here?');
    // Yami silences the noisy crowd
    (yamiDarkRing.material as THREE.MeshBasicMaterial).opacity = 0.8;
    yamiDarkRing.position.set(2, 5.1, -14.3);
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
    S.yunoCastTime = S.t;
    CY.armR.rotation.x = -1.6;
    await sleep(750);
    triggerFlash('#ffffff');
    spawnBurst(-2.4, 1.5, 2, 0x9fe8b0, 40);
    sound.sfx(300, 0.3, 'sawtooth', 0.1);
    await beat('duo', 'Crowd', 'That gale shredded the target wall in one breath! Yuno is a prodigy!');
    CY.armR.rotation.x = 0;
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
    await beat(
      'duel',
      'Asta',
      S.bond >= 1 ? 'Yuno... Good. I will catch up. Watch me.' : 'Tch. Rival. Fine. I will pass you too.',
    );

    CS.root.visible = false;
    await cap('Gate 5: The Captains Choose', 2400);
    await beat('balc', 'William', 'The captains will now raise their hands. A candidate joins a squad only if a captain chooses them.');

    // All 9 Magic Knight Captains actually raise their hands for Yuno!
    setShot('balc');
    const raiseOrder = [4, 3, 2, 8, 1, 5, 0, 6, 7];
    for (let i = 0; i < raiseOrder.length; i++) {
      const capIdx = raiseOrder[i];
      captainRaiseTarget[capIdx] = 1;
      const capX = capIdx === 8 ? 2 : CAP_SPECS[capIdx].x;
      spawnBurst(capX, 7.6, -14.3, 0xffe066, 10);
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
    await beat(
      'yamiF',
      'Yami',
      [
        'Ha! I like that madness. Come join the Black Bulls!',
        'Good eyes. I like a brat who refuses to kneel. Black Bulls.',
        'Not a single flinch. Fine. You’re in the Black Bulls.',
      ][v],
    );
    S.vowName = ['Vow', 'Defiance', 'Silence'][v];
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
      } else {
        const maxSpd = 5.6 * S.spdMult;
        const tvx = dx * maxSpd;
        const tvz = dz * maxSpd;
        const blend = Math.min(1, (mag > 0 ? 22 : 16) * wd);
        S.A.vx = lerp(S.A.vx, tvx, blend);
        S.A.vz = lerp(S.A.vz, tvz, blend);
        const curSpd = Math.hypot(S.A.vx, S.A.vz);
        S.A.st = mag > 0 || curSpd > 0.45 ? 'run' : 'idle';
        if (curSpd > 0.35) {
          S.A.walkPhase += (curSpd / 5.4) * 11.5 * wd;
        }
      }
      S.A.x += S.A.vx * wd;
      S.A.z += S.A.vz * wd;
    } else if (!S.lock) {
      S.A.vx = lerp(S.A.vx, 0, Math.min(1, 12 * wd));
      S.A.vz = lerp(S.A.vz, 0, Math.min(1, 12 * wd));
    }

    if (S.A.st === 'dodge') {
      S.A.x += S.A.dx * 9.2 * wd;
      S.A.z += S.A.dz * 9.2 * wd;
    }
    if (S.A.st === 'slash' && S.A.t < 0.2) {
      S.A.x += 2.2 * wd;
    }

    S.A.z = clamp(S.A.z, -6.2, 6.2);
    S.A.x = clamp(S.A.x, -9.2, S.E.st === 'down' ? 9.2 : S.E.x - 1.15);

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

    // Phase 1 & Phase 3 Revchi AI (fires chasing serpentine chains + ground eruptions)
    if (S.phase === 1 && !S.lock) S.p1Time += wd;
    if (!S.ch2Active && S.phase > 0 && S.phase !== 2 && !S.lock && S.E.st !== 'down') {
      S.chainCd -= wd;
      if (S.chainCd <= 0) {
        const r = Math.random();
        if (S.phase === 3 && r < 0.34) {
          chainSys.spawnEruption(S.A.z, -S.A.x);
          S.E.castTime = S.t;
        } else if (S.phase === 1 && S.p1Time > 7.5 && r < 0.28) {
          chainSys.spawnEruption(S.A.z, -S.A.x);
          S.E.castTime = S.t;
        } else {
          const speed = S.phase === 3 ? 13.5 : 11.5;
          const turnRate = S.phase === 3 ? 3.8 : 2.9;
          chainSys.spawnChasingChain(S.E.z, -S.E.x, S.A.z, -S.A.x, { speed, turnRate });
          S.E.castTime = S.t;
          sound.sfx(200, 0.28, 'triangle', 0.06);
          if (S.phase === 3 && r > 0.72) {
            window.setTimeout(() => {
              if (!S.lock && S.phase === 3 && S.E.st !== 'down') {
                chainSys.spawnChasingChain(S.E.z, -S.E.x, S.A.z, -S.A.x, {
                  speed: 14,
                  turnRate: 4.1,
                  lateralBias: -0.7,
                });
              }
            }, 420);
          }
        }
        S.chainCd = S.phase === 3 ? 1.75 : 2.35;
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

    // Chapter 2 Sekke Bronze Lizards (also slashable AND blockable!)
    if (S.lizardsOn && !S.lock && S.E.st !== 'down') {
      S.lizardCd -= wd;
      if (S.lizardCd <= 0) {
        spawnBronzeLizard();
        S.lizardCd = 2.2;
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
      } else if (S.A.st === 'block' && d < 1.45 && S.A.guardStamina > 4) {
        remove = true;
        handleNullifyByBlock(g.position.x, 0.7, g.position.z, S.A.blockTime <= 0.28);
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
    let targetRy = Math.PI - clamp((S.E.z - S.A.z) * 0.1, -0.4, 0.4);
    if (!S.lock && S.A.st === 'run' && Math.hypot(S.A.vx, S.A.vz) > 0.6 && S.A.vx >= -0.9) {
      // Turn naturally toward forward/lateral movement direction while running
      targetRy = Math.atan2(S.A.vz, -S.A.vx);
    }
    // Shortest-angle interpolation so turning never spins the wrong way
    let dRy = targetRy - S.A.ry;
    while (dRy > Math.PI) dRy -= Math.PI * 2;
    while (dRy < -Math.PI) dRy += Math.PI * 2;
    S.A.ry += dRy * Math.min(1, 12 * dt);

    CA.root.position.set(S.A.z, 0, -S.A.x);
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

    poseYuno(dt);

    // Update all visible NPCs, examinees, and seated Magic Knight Captains with natural human motion
    const speaker = dialogueState?.who ?? '';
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

    // Floating Grimoires
    floaters.forEach((f) => {
      f.k = lerp(f.k, f.shouldShow() ? 1 : 0, 0.18);
      f.group.visible = f.k > 0.03;
      if (!f.group.visible) return;
      const r = f.rig.root;
      const y = r.rotation.y;
      const s = f.side;
      f.group.position.set(
        r.position.x + Math.cos(y) * 0.85 * s + Math.sin(y) * 0.3,
        r.position.y + 1.7 + Math.sin(S.t * 2.5) * 0.06,
        r.position.z - Math.sin(y) * 0.85 * s + Math.cos(y) * 0.3,
      );
      f.group.rotation.set(0, y + 0.25 * s, 0);
      f.group.scale.setScalar(0.9 * f.k + 0.01);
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

    // Push fog further back inside the giant Colosseum so far stands & banners stay vibrant
    const inColo = S.sceneName === 'colo';
    sceneFog.near = inColo ? 88 : 44;
    sceneFog.far = inColo ? 265 : 175;

    world.updateWorld(S.t, S.sceneName);
    sound.setCombatMode(!S.cine && S.phase > 0 && !S.lock);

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

    const sk = S.shake * 0.3;
    const br = isCineShot ? Math.sin(S.t * 0.8) * 0.015 : 0;
    camera.position.x += (Math.random() - 0.5) * sk + br;
    camera.position.y += (Math.random() - 0.5) * sk + br;
    camera.up.set(Math.sin(CD.roll), Math.cos(CD.roll), 0);
    camera.lookAt(S.look);
    camera.fov = (CD.fov + S.shake * 5) * (camera.aspect < 1 ? 1.35 : 1);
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
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    updateGame(dt);
    renderer.render(scene, camera);
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  };

  // Start rendering title backdrop immediately
  world.setScene('hage', true);
  setShot('title', true);
  emitHud();
  tick();

  // Window & Input Listeners
  const onResize = () => {
    const w = mountEl.clientWidth || window.innerWidth;
    const h = mountEl.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  const onKeyDownEvent = (e: KeyboardEvent) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (k.startsWith('arrow') || k === ' ' || k === 'enter') e.preventDefault();
    handleKeyDown(k);
  };
  const onKeyUpEvent = (e: KeyboardEvent) => handleKeyUp(e.key);
  const onMouseDown = (e: MouseEvent) => {
    if ((e.target as HTMLElement)?.closest('button')) return;
    sound.unlock();
    if (activeSkipResolver) {
      activeSkipResolver();
      return;
    }
    if (!S.lock) {
      if (e.button === 0) performAttack();
      if (e.button === 2) setBlockActive(true);
    }
  };
  const onMouseUp = (e: MouseEvent) => {
    if (e.button === 2) setBlockActive(false);
  };
  const onContextMenu = (e: MouseEvent) => {
    if (!S.lock) e.preventDefault();
  };

  window.addEventListener('resize', onResize);
  window.addEventListener('keydown', onKeyDownEvent);
  window.addEventListener('keyup', onKeyUpEvent);
  window.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('contextmenu', onContextMenu);

  const skipScene = () => {
    if (!(S.started && !endingState && !choiceState && (S.lock || S.cine))) return;
    S.skipFlag = true;
    [...activeTimers].forEach((fn) => fn());
    activeSkipResolver?.();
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
      window.location.reload();
    },
    skipScene,
    advanceDialogue: () => {
      activeSkipResolver?.();
    },
    selectChoice: (idx: number) => {
      activeChoiceResolver?.(idx);
    },
    toggleMute: () => {
      sound.toggleMute();
      emitHud();
    },
    pressKey: (key: string) => handleKeyDown(key),
    releaseKey: (key: string) => handleKeyUp(key),
    triggerAttack: () => performAttack(),
    setBlocking: (active: boolean) => setBlockActive(active),
    triggerDodge: () => performDodge(),
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDownEvent);
      window.removeEventListener('keyup', onKeyUpEvent);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContextMenu);
      sound.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === mountEl) {
        mountEl.removeChild(renderer.domElement);
      }
    },
  };
}
