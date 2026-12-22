import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { SoundEngine } from './audio';
import { ChainMagicSystem } from './chains';
import {
  buildAnimeGrimoire,
  buildAntiBird,
  buildBlackBullsCloak,
  buildCeremonyGrimoire,
  buildDemonDwellerSword,
  buildDemonSlayerSword,
  buildVoxelHuman,
  buildYunoCaptivityProps,
  updateCharacterClothPhysics,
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
  buildFollowUpChoices,
  buildNpcChoices,
  buildOpeningLine,
  createPerceptionTracker,
  DialogueContext,
  DialoguePlace,
  getPerceptionColor,
  getPerceptionTier,
} from './npcDialogue';
import {
  AstaActionState,
  CharacterRig,
  ChoiceOption,
  EnemyState,
  ExportableAssetId,
  GameController,
  HudSnapshot,
  RoamPlace,
  SavedGameSummary,
  SceneName,
  SpellShout,
  SwordId,
} from './types';
import { buildWorld, HageMode, WorldHandles } from './world';
import { CASTER_KITS, availableSpells, splitSpellName } from './spells';
import * as progression from './progression';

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

const SAVE_KEY = 'asta_vow_save_v1';

const VALID_ROAM_PLACES: RoamPlace[] = ['hage', 'capital', 'bulls', 'bullsHall', 'saussy', 'dungeon'];

function loadSavedProgress(): SavedGameSummary | null {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as Partial<SavedGameSummary>;
    const chapter = (p.chapter === 2 || p.chapter === 3 || p.chapter === 4 ? p.chapter : 1) as 1 | 2 | 3 | 4;
    const highestChapter = (
      p.highestChapter === 2 || p.highestChapter === 3 || p.highestChapter === 4 ? p.highestChapter : chapter
    ) as 1 | 2 | 3 | 4;
    const completedChapters = Array.isArray(p.completedChapters)
      ? Array.from(new Set(p.completedChapters.filter((n): n is number => n === 1 || n === 2 || n === 3 || n === 4))).sort()
      : [];
    const roamPlace =
      p.roamPlace && VALID_ROAM_PLACES.includes(p.roamPlace) ? p.roamPlace : null;
    const demonDwellerUnlocked = Boolean(p.demonDwellerUnlocked);
    const equippedSword: SwordId =
      demonDwellerUnlocked && p.equippedSword === 'dweller' ? 'dweller' : 'slayer';
    return {
      chapter,
      highestChapter,
      completedChapters,
      roamPlace,
      demonDwellerUnlocked,
      equippedSword,
      storyFlags: p.storyFlags && typeof p.storyFlags === 'object' ? { ...p.storyFlags } : {},
      perception:
        p.perception && typeof p.perception === 'object'
          ? {
              globalReputation:
                typeof p.perception.globalReputation === 'number' ? p.perception.globalReputation : -8,
              records: Array.isArray(p.perception.records) ? p.perception.records : [],
            }
          : undefined,
      updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function writeSavedProgress(data: SavedGameSummary) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

function deleteSavedProgress() {
  try {
    window.localStorage.removeItem(SAVE_KEY);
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
  let savedProgress: SavedGameSummary | null = loadSavedProgress();
  let demonDwellerUnlocked = savedProgress?.demonDwellerUnlocked ?? false;
  let equippedSword: SwordId =
    demonDwellerUnlocked && savedProgress?.equippedSword === 'dweller' ? 'dweller' : 'slayer';
  let highestChapter: 1 | 2 | 3 | 4 = savedProgress?.highestChapter ?? 1;
  let completedChapters: number[] = savedProgress?.completedChapters ? [...savedProgress.completedChapters] : [];
  let storyFlags: Record<string, string> = savedProgress?.storyFlags ? { ...savedProgress.storyFlags } : {};
  let saveNoticeText: string | null = null;
  let saveNoticeTimer: number | null = null;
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
    460,
  );
  camera.position.set(-7, 6.2, 6);

  // GTA 6-style oblique 3D Minimap camera (renders Layer 0 world + Layer 1 radar markers)
  const minimapCam = new THREE.PerspectiveCamera(42, 1.55, 0.5, 220);
  minimapCam.layers.enable(1);
  const minimapBgColor = new THREE.Color(0x0b1220);
  const minimapFog = new THREE.Fog(0x0b1220, 74, 220);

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
      skin: 0xf0c9a5,
      hair: 0xd4c9a8,
      cloth: 0xece6d8,
      collar: 0xe6dfd0,
      belt: 0x7a4d32,
      arm: 0xf0c9a5,
      band: 0x22303c,
      pants: 0x263642,
      boot: 0x4b3628,
      eye: '#34b566',
      brow: '#a89a78',
      hairStyle: 'spiky',
      headband: { color: 0x262326, starColor: 0xc82b32 },
      variant: 'asta',
    },
    maxAniso,
    blobTex,
    !isSoftwareGl,
  );
  scene.add(CA.root);

  // Attach both Demon-Slayer and Demon-Dweller blades on the identical hand-grip pivot for instant swapping
  const { sword: slayerSword, antiAura: slayerAura } = buildDemonSlayerSword(!isSoftwareGl);
  const { sword: dwellerSword, antiAura: dwellerAura } = buildDemonDwellerSword(!isSoftwareGl);
  CA.fR.remove(CA.sw);
  [slayerSword, dwellerSword].forEach((bladeMesh) => {
    bladeMesh.position.set(0, -0.33, 0.21);
    bladeMesh.rotation.set(-Math.PI / 2, Math.PI / 2, 0);
    bladeMesh.visible = false;
    CA.fR.add(bladeMesh);
  });
  CA.sw = equippedSword === 'dweller' && demonDwellerUnlocked ? dwellerSword : slayerSword;
  const syncSwordMesh = () => {
    const useDweller = S.sword && demonDwellerUnlocked && equippedSword === 'dweller';
    slayerSword.visible = S.sword && !useDweller;
    dwellerSword.visible = S.sword && useDweller;
    CA.sw = useDweller ? dwellerSword : slayerSword;
  };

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
  const astaBlackBullCloak = buildBlackBullsCloak(maxAniso, CA.root);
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
      skin: 0xf1cba8,
      hair: 0x1f251f,
      cloth: 0x23262c,
      collar: 0x1e2128,
      belt: 0x74482c,
      arm: 0x23262c,
      band: 0xcfb056,
      pants: 0x282c34,
      boot: 0x5c402c,
      eye: '#d49028',
      brow: '#262c26',
      hairStyle: 'side',
      variant: 'yuno',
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
    skin: 0xeec6a4,
    hair: 0xb9a46d,
    cloth: 0x272d27,
    belt: 0x6e482c,
    collar: 0x7b9562,
    arm: 0x272d27,
    band: 0xcfb056,
    pants: 0x272d27,
    boot: 0x5c402c,
    eye: '#6a5634',
    brow: '#7e6a42',
    hairStyle: 'pompadour',
    variant: 'sekke',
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

  // Chapter 3 Cast: Black Bulls Squadmates + Heath Grice + Saussy Villagers
  const CMagna = makeCastVoxel({
    skin: 0xeac2a0,
    hair: 0x6e2c91,
    cloth: 0x232329,
    belt: 0x6c462e,
    collar: 0x942c30,
    arm: 0x232329,
    band: 0x942c30,
    pants: 0x28282f,
    boot: 0x423832,
    eye: '#6a5e44',
    brow: '#2d1c38',
    hairStyle: 'pompadour',
    variant: 'magna',
  });
  const CNoelle = makeCastVoxel({
    skin: 0xf4dac0,
    hair: 0xe0e6f2,
    cloth: 0x422d72,
    coat: 0x2c1d4e,
    cloak: 0x15151d,
    cloakTrim: 0xd8b44c,
    belt: 0xe6c468,
    collar: 0xf6f6fa,
    arm: 0x422d72,
    band: 0xe6c468,
    pants: 0x281e46,
    boot: 0x1d172e,
    eye: '#7c64d8',
    hairStyle: 'twintails',
    bust: true,
    blush: true,
  });
  const CLuck = makeCastVoxel({
    skin: 0xedd2a8,
    hair: 0xf5cf54,
    cloth: 0x1c6896,
    coat: 0x144d70,
    cloak: 0x15151d,
    cloakTrim: 0xd8b44c,
    belt: 0x30261e,
    collar: 0x62e2ff,
    arm: 0x1c6896,
    band: 0x62e2ff,
    pants: 0x1a1e2e,
    boot: 0x141824,
    eye: '#3cb4e8',
    hairStyle: 'spiky',
    spikyTufts: true,
    smirk: true,
    scale: 0.92,
  });
  const CVanessa = makeCastVoxel({
    skin: 0xf0d2b8,
    hair: 0xea8fb4,
    cloth: 0x741c48,
    coat: 0x4c1230,
    cloak: 0x15151d,
    cloakTrim: 0xd8b44c,
    belt: 0xd8b44c,
    collar: 0x9e2d66,
    arm: 0xf0d2b8,
    band: 0xd8b44c,
    pants: 0x241626,
    boot: 0x1a111d,
    eye: '#a84488',
    hairStyle: 'long',
    bust: true,
    hat: 'witch',
    smirk: true,
  });
  const CFinral = makeCastVoxel({
    skin: 0xeccca0,
    hair: 0x6a4730,
    cloth: 0x31664c,
    coat: 0x254d39,
    cloak: 0x15151d,
    cloakTrim: 0xd8b44c,
    belt: 0x523926,
    collar: 0xe8dec2,
    arm: 0x254d39,
    band: 0xe8dec2,
    pants: 0x1e2228,
    boot: 0x15171d,
    eye: '#568048',
    hairStyle: 'side',
    smirk: true,
  });
  const CHeath = makeCastVoxel({
    skin: 0xdfe8f0,
    hair: 0x8cbcd6,
    cloth: 0x1f3652,
    coat: 0x182b44,
    cloak: 0xe8f4fc,
    cloakTrim: 0x56c8f2,
    belt: 0x56c8f2,
    collar: 0xe8f4fc,
    arm: 0x182b44,
    band: 0x56c8f2,
    pants: 0x162236,
    boot: 0x101824,
    eye: '#64d2ff',
    hairStyle: 'back',
    smirk: true,
    broad: true,
  });
  const Vil1 = makeCastVoxel({
    skin: 0xdab890,
    hair: 0x7b756c,
    cloth: 0x5c4938,
    coat: 0x4b3b2d,
    belt: 0x2c221b,
    collar: 0xcdc4b4,
    arm: 0x5c4938,
    band: 0x2c221b,
    eye: '#4a4035',
    hairStyle: 'back',
    mustache: true,
  });
  const Vil2 = makeCastVoxel({
    skin: 0xe8ccb0,
    hair: 0x5a4232,
    cloth: 0x62738c,
    coat: 0x4e5c72,
    belt: 0x8b6a48,
    collar: 0xe8e0d0,
    arm: 0x62738c,
    band: 0x8b6a48,
    eye: '#3e546e',
    hairStyle: 'long',
    scale: 0.78,
  });
  const ch3Cast = [CMagna, CNoelle, CLuck, CVanessa, CFinral, CHeath, Vil1, Vil2];

  // Chapter 4 Cast: Lotus Whomalt, Mars, Klaus Lunettes, Mimosa Vermillion
  const CLotus = makeCastVoxel({
    skin: 0xdcc29a,
    hair: 0x8e959c,
    cloth: 0x36423d,
    coat: 0x262e2a,
    cloak: 0x3c4d42,
    cloakTrim: 0x6ba88a,
    belt: 0x4d3a2c,
    collar: 0x5c7365,
    arm: 0x262e2a,
    band: 0x5c7365,
    pants: 0x1d2320,
    boot: 0x121514,
    eye: '#72b898',
    hairStyle: 'back',
    smirk: true,
    mustache: true,
  });
  const CMars = makeCastVoxel({
    skin: 0xe3e8ee,
    hair: 0x99d2ff,
    cloth: 0xedeef2,
    coat: 0x8f1d30,
    cloak: 0xd9dbe3,
    cloakTrim: 0xff3b5c,
    belt: 0x5c1020,
    collar: 0xff3b5c,
    arm: 0xedeef2,
    band: 0x70e4ff,
    pants: 0x1e222e,
    boot: 0x151822,
    eye: '#ff385c',
    hairStyle: 'spiky',
    spikyTufts: true,
    broad: true,
  });
  const CKlaus = makeCastVoxel({
    skin: 0xe8ccaa,
    hair: 0x1c2c52,
    cloth: 0x24345c,
    coat: 0x1a2644,
    cloak: 0xf4efe0,
    cloakTrim: 0xdcb45c,
    belt: 0xdcb45c,
    collar: 0xdcb45c,
    arm: 0x1a2644,
    band: 0xdcb45c,
    pants: 0x1a2030,
    boot: 0x111520,
    eye: '#4d7ac2',
    hairStyle: 'back',
    glasses: 0xdde5ef,
  });
  const CMimosa = makeCastVoxel({
    skin: 0xf0d6bc,
    hair: 0xe88b3a,
    cloth: 0x568259,
    coat: 0x456b48,
    cloak: 0xf4efe0,
    cloakTrim: 0xdcb45c,
    belt: 0xdcb45c,
    collar: 0xe8e0c8,
    arm: 0x568259,
    band: 0xdcb45c,
    pants: 0x456b48,
    boot: 0x4a3524,
    eye: '#59a86c',
    hairStyle: 'long',
    bust: true,
  });
  const ch4Cast = [CLotus, CMars, CKlaus, CMimosa];

  // Father Orsi, Nash, Sister Lily (Hage Church)
  const Orsi = makeCastVoxel({
    skin: 0xeec7a4,
    hair: 0xc4c4bc,
    cloth: 0x22262e,
    belt: 0x4a3b30,
    collar: 0xf2efe8,
    arm: 0x22262e,
    band: 0xf0ede6,
    pants: 0x22252b,
    boot: 0x4f3828,
    eye: '#5c4130',
    brow: '#a4a59f',
    hairStyle: 'back',
    variant: 'orsi',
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
    skin: 0xf4d4bc,
    hair: 0x222a36,
    cloth: 0x1f2633,
    belt: 0x584030,
    collar: 0xf2ede2,
    arm: 0x1f2633,
    band: 0xf2ede2,
    eye: '#4c94e8',
    hairStyle: 'none',
    bust: true,
    hat: 'veil',
    blush: true,
    variant: 'lily',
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
    bust?: boolean;
  }> = [
    { n: 'Jack', hair: 0x2c5234, cloth: 0x2e643a, cloak: 0x3b8446, trim: 0xd8c058, st: 'spiky', x: -8 },
    { n: 'Charlotte', hair: 0xe6c86e, cloth: 0x2758a0, cloak: 0x2b5ea8, trim: 0xdfe4ee, st: 'long', x: -6, bust: true },
    { n: 'Nozel', hair: 0xd2d6e2, cloth: 0x5c6d92, cloak: 0xcbd2de, trim: 0x90a0c4, st: 'long', x: -4 },
    { n: 'Fuegoleon', hair: 0xc43928, cloth: 0x8c1e22, cloak: 0xb83030, trim: 0xe6be4c, st: 'back', x: -2 },
    { n: 'William', hair: 0xd6cde0, cloth: 0x293a6e, cloak: 0xe6c14a, trim: 0x3a4d84, st: 'long', x: 0, hat: 'mask' },
    { n: 'Dorothy', hair: 0xd984b4, cloth: 0xd86b64, cloak: 0xe47b6f, trim: 0xf4d482, st: 'long', x: 4, hat: 'witch', bust: true },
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
      bust: sp.bust,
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

  // Every character rig in the game participates in secondary cloth/hair physics
  const allClothRigs: CharacterRig[] = [
    CA,
    CY,
    CE,
    CN,
    CS,
    CYa,
    Orsi,
    Nash,
    Lily,
    TowerMaster,
    Thief,
    ...ch3Cast,
    ...ch4Cast,
    ...CAP.map((c) => c.m),
  ];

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
    kind: 'wind' | 'bronze' | 'dark' | 'fire' | 'ice' | 'water' | 'smoke' | 'crystal' | 'antimagic';
    life: number;
    reflected?: boolean;
    trailCd?: number;
  }
  const magicBolts: MagicBolt[] = [];

  const antiMagicWaveGeo = new THREE.TorusGeometry(1.55, 0.16, 8, 24, Math.PI * 0.92);
  const antiMagicWaveMat = new THREE.MeshBasicMaterial({
    color: 0xff2a4d,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const antiMagicCoreMat = new THREE.MeshBasicMaterial({
    color: 0x0d060b,
    transparent: true,
    opacity: 0.94,
  });
  const reflectedHaloGeo = new THREE.TorusGeometry(0.62, 0.065, 6, 18);
  const reflectedHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffd166,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const astaSurgeAura = new THREE.Mesh(
    new THREE.RingGeometry(0.95, 1.55, 28),
    new THREE.MeshBasicMaterial({
      color: 0xff2442,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  astaSurgeAura.rotation.x = -Math.PI / 2;
  astaSurgeAura.position.y = 0.12;
  astaSurgeAura.visible = false;
  CA.root.add(astaSurgeAura);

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

  const fireBoltGeo = new THREE.SphereGeometry(0.34, 12, 10);
  const fireBoltMat = new THREE.MeshBasicMaterial({ color: 0xff6b22 });
  const fireRingGeo = new THREE.TorusGeometry(0.5, 0.06, 6, 16);
  const fireRingMat = new THREE.MeshBasicMaterial({
    color: 0xffd26a,
    transparent: true,
    opacity: 0.88,
  });

  const iceLanceGeo = new THREE.ConeGeometry(0.22, 1.45, 6);
  iceLanceGeo.rotateX(Math.PI / 2);
  const iceLanceMat = new THREE.MeshStandardMaterial({
    color: 0x8ce8ff,
    emissive: 0x1a78a8,
    emissiveIntensity: 0.75,
    roughness: 0.18,
    metalness: 0.25,
    transparent: true,
    opacity: 0.92,
  });
  const iceRingGeo = new THREE.TorusGeometry(0.34, 0.04, 6, 14);
  const iceRingMat = new THREE.MeshBasicMaterial({
    color: 0xd8f8ff,
    transparent: true,
    opacity: 0.82,
  });

  const waterBoltGeo = new THREE.SphereGeometry(0.3, 12, 10);
  const waterBoltMat = new THREE.MeshStandardMaterial({
    color: 0x3ec4ff,
    emissive: 0x105b9e,
    emissiveIntensity: 0.6,
    roughness: 0.14,
    transparent: true,
    opacity: 0.88,
  });
  const waterRingGeo = new THREE.TorusGeometry(0.44, 0.05, 6, 14);
  const waterRingMat = new THREE.MeshBasicMaterial({
    color: 0xc2f2ff,
    transparent: true,
    opacity: 0.8,
  });

  const smokeBoltGeo = new THREE.DodecahedronGeometry(0.42, 0);
  const smokeBoltMat = new THREE.MeshStandardMaterial({
    color: 0x4c6e62,
    emissive: 0x162b23,
    emissiveIntensity: 0.5,
    roughness: 0.92,
    transparent: true,
    opacity: 0.86,
  });
  const smokeRingGeo = new THREE.TorusGeometry(0.54, 0.06, 6, 12);
  const smokeRingMat = new THREE.MeshBasicMaterial({
    color: 0x7bc2a4,
    transparent: true,
    opacity: 0.65,
  });

  const crystalShardGeo = new THREE.OctahedronGeometry(0.42, 0);
  crystalShardGeo.scale(0.65, 0.65, 1.85);
  const crystalShardMat = new THREE.MeshStandardMaterial({
    color: 0x78eaff,
    emissive: 0x2482ab,
    emissiveIntensity: 0.7,
    roughness: 0.14,
    metalness: 0.35,
    transparent: true,
    opacity: 0.92,
  });
  const crystalCrimsonMat = new THREE.MeshStandardMaterial({
    color: 0xff4c6d,
    emissive: 0x9c1830,
    emissiveIntensity: 0.7,
    roughness: 0.14,
    metalness: 0.35,
    transparent: true,
    opacity: 0.92,
  });

  // Noelle's Unstable Water Magic Trap Bubble (player slashes it open to save her!)
  const noelleBubbleGroup = new THREE.Group();
  noelleBubbleGroup.visible = false;
  const noelleBubbleSphere = new THREE.Mesh(
    new THREE.SphereGeometry(1.58, 28, 22),
    new THREE.MeshStandardMaterial({
      color: 0x2fb6ff,
      emissive: 0x0b4b8a,
      emissiveIntensity: 0.45,
      roughness: 0.1,
      metalness: 0.12,
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  noelleBubbleGroup.add(noelleBubbleSphere);
  const nbRing1 = new THREE.Mesh(
    new THREE.TorusGeometry(1.66, 0.08, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xaef0ff, transparent: true, opacity: 0.8 }),
  );
  nbRing1.rotation.x = Math.PI * 0.36;
  noelleBubbleGroup.add(nbRing1);
  const nbRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(1.72, 0.06, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0x56c8ff, transparent: true, opacity: 0.72 }),
  );
  nbRing2.rotation.x = -Math.PI * 0.42;
  nbRing2.rotation.y = Math.PI * 0.3;
  noelleBubbleGroup.add(nbRing2);
  const nbBaseFoam = new THREE.Mesh(
    new THREE.TorusGeometry(1.38, 0.14, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xdff8ff, transparent: true, opacity: 0.65 }),
  );
  nbBaseFoam.rotation.x = Math.PI / 2;
  nbBaseFoam.position.y = -1.2;
  noelleBubbleGroup.add(nbBaseFoam);
  const nbDrops: THREE.Mesh[] = [];
  const nbDropGeo = new THREE.SphereGeometry(0.14, 8, 6);
  const nbDropMat = new THREE.MeshBasicMaterial({ color: 0xbcf2ff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 6; i++) {
    const dm = new THREE.Mesh(nbDropGeo, nbDropMat);
    noelleBubbleGroup.add(dm);
    nbDrops.push(dm);
  }
  scene.add(noelleBubbleGroup);

  // ========== GAME STATE ==========
  const S = {
    started: false,
    chapter: 1 as 1 | 2 | 3 | 4,
    sceneName: 'hage' as SceneName,
    sceneLabel: 'Hage Village · Grimoire Tower',
    A: {
      x: -5,
      z: 0,
      st: 'idle' as AstaActionState,
      t: 0,
      hp: 100,
      guardStamina: 100,
      sprintStamina: 100,
      isSprinting: false,
      blockTime: 0,
      combo: 0,
      lastSlash: -9,
      hitDealt: false,
      ry: Math.PI,
      bodyRy: Math.PI,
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
    magnaCastTime: -9,
    noelleCastTime: -9,
    heathCastTime: -9,
    heathPhase: 0,
    lotusCastTime: -9,
    marsCastTime: -9,
    marsPhase: 0,
    demonDwellerAwakened: false,
    saussyMistCleared: false,
    lizardsOn: false,
    lizardCd: 0,
    lizardSpeed: 1,
    drillMode: 'none' as 'none' | 'yuno' | 'yami' | 'magna' | 'heath' | 'noelleBubble' | 'lotus' | 'mars',
    drillCd: 0,
    exploreMode: 'none' as 'none' | 'capital' | 'roam',
    roamPlace: 'bulls' as RoamPlace,
    roamGoal: null as { x: number; z: number; label: string } | null,
    shieldBlessing: false,
    bindTimer: 0,
    skipFlag: false,
    look: new THREE.Vector3(0, 1.5, -10),
    fiveLeafGrimoire: null as THREE.Group | null,
    grimGlowAlpha: 0,
    impAnswer: 0,
    styleName: 'Rush',
    vowName: 'Vow',
    antiMagic: 35,
    surgeTimer: 0,
    dashStrikeCd: 0,
    dashStrikeTimer: 0,
    dashStrikeHit: false,
    waveCd: 0,
    hitStreak: 0,
    hitStreakTimer: 0,
  };

  createFloater(CE, 0x2e8a4a, 3, 0xffd166, 'chain', '#c074ff', '#ff477e', () => S.chapter === 1 && !S.ch2Active && S.t - S.E.castTime < 1.15);
  createFloater(CY, 0x2b6248, 4, 0xffe066, 'wind', '#72f2b0', '#7fe8ff', () => S.t - S.yunoCastTime < 1.6);
  createFloater(CN, 0xb87333, 3, 0xffd166, 'bronze', '#e8a248', '#ffe49e', () => S.ch2Active && S.t - S.E.castTime < 1.2);
  createFloater(CS, 0x4a1a6a, 3, 0xffd166, 'dark', '#b66eff', '#ff477e', () => S.t - S.salimCastTime < 1.4);
  createFloater(CMagna, 0xb8361c, 3, 0xffd166, 'bronze', '#ff7034', '#ffd268', () => S.t - S.magnaCastTime < 1.5);
  createFloater(CNoelle, 0x2b4e9c, 3, 0xa8e8ff, 'wind', '#56c8ff', '#dcf8ff', () => S.t - S.noelleCastTime < 2.1);
  createFloater(CHeath, 0x1e4c78, 3, 0xb8f0ff, 'dark', '#64d2ff', '#eafaff', () => S.t - S.heathCastTime < 1.6);
  createFloater(CLotus, 0x264238, 3, 0x92d4b8, 'chain', '#72b898', '#c8f0dc', () => S.t - S.lotusCastTime < 1.5);
  createFloater(CMars, 0x8f1d30, 4, 0x78eaff, 'dark', '#ff4c6d', '#78eaff', () => S.t - S.marsCastTime < 1.6);

  const bursts: ParticleBurst[] = [];
  const rings: RingFx[] = [];
  const slashTrails: SlashTrail[] = [];

  const K: Record<string, boolean> = {};
  let blockInputHeld = false;
  let sprintInputHeld = false;
  let sprintDustTimer = 0;
  let parryBannerText: string | null = null;
  let parryBannerTimer: number | null = null;
  let spellShoutState: SpellShout | null = null;
  let spellShoutTimer: number | null = null;
  let spellShoutSeq = 0;
  let lastEnemySpellIdx = -1;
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
  let dialogueState: HudSnapshot['dialogue'] = null;
  let captionText: string | null = null;
  let hintText: string | null = null;
  let hintTimer: number | null = null;
  let choiceState: HudSnapshot['choice'] = null;
  let endingState: HudSnapshot['ending'] = null;
  let activeSkipResolver: (() => void) | null = null;
  let activeChoiceResolver: ((idx: number) => void) | null = null;
  let nearestNpc: { id: number; name: string; role: string; lines: string[]; x: number; z: number } | null = null;
  let isTalkingNpc = false;
  const perception = createPerceptionTracker();
  if (savedProgress?.perception) {
    perception.importState(savedProgress.perception);
  }
  const getDialogueContext = (): DialogueContext => {
    const place: DialoguePlace =
      S.exploreMode === 'capital'
        ? 'capital'
        : S.exploreMode === 'roam'
          ? S.roamPlace
          : S.sceneName === 'dungeon'
            ? 'dungeon'
            : S.sceneName === 'saussy'
              ? 'saussy'
              : S.sceneName === 'bulls'
                ? world.bullsExtGroup.visible
                  ? 'bulls'
                  : 'bullsHall'
                : S.sceneName === 'hage'
                  ? 'hage'
                  : 'none';
    return {
      chapter: S.chapter,
      place,
      demonDwellerUnlocked,
      storyFlags,
    };
  };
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
      sceneFog.near = 96;
      sceneFog.far = 420;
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
    } else if (name === 'bulls') {
      scene.background = new THREE.Color(0x20130d);
      sceneFog.color.setHex(0x2c1b11);
      sceneFog.near = 18;
      sceneFog.far = 58;
      hemiLight.color.setHex(0xffd6a0);
      hemiLight.groundColor.setHex(0x52321e);
      hemiLight.intensity = 0.88;
      sun.color.setHex(0xffc982);
      sun.intensity = 1.05;
    } else if (name === 'saussy') {
      const clear = S.saussyMistCleared;
      world.saussyMistGroup.visible = !clear;
      if (clear) world.heathIceSpireGroup.visible = false;
      scene.background = new THREE.Color(clear ? 0x9cd0f2 : 0xc4d9e8);
      sceneFog.color.setHex(clear ? 0xd2e8f6 : 0xd6e6f2);
      sceneFog.near = clear ? 38 : 13;
      sceneFog.far = clear ? 156 : 50;
      hemiLight.color.setHex(clear ? 0xe4f2ff : 0xd0e6f8);
      hemiLight.groundColor.setHex(clear ? 0x7b90a4 : 0x62788f);
      hemiLight.intensity = clear ? 0.96 : 0.8;
      sun.color.setHex(clear ? 0xfff5e0 : 0xdbeeff);
      sun.intensity = clear ? 1.48 : 0.98;
    } else if (name === 'dungeon') {
      scene.background = new THREE.Color(0x16141d);
      sceneFog.color.setHex(0x1e1a28);
      sceneFog.near = 30;
      sceneFog.far = 105;
      hemiLight.color.setHex(0x88b4d8);
      hemiLight.groundColor.setHex(0x4f3c2c);
      hemiLight.intensity = 0.78;
      sun.color.setHex(0xffd79e);
      sun.intensity = 1.05;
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
      sceneFog.near = 68;
      sceneFog.far = 260;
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
      const worldX = S.A.z;
      const worldZ = -S.A.x;
      if (worldZ > 82 && worldX < -30 && worldX > -72) return `St. Clover Cathedral · Colosseum ${dist}m ↑`;
      if (worldZ > 82 && worldX > 30 && worldX < 72) return `Grand Bazaar · Colosseum ${dist}m ↑`;
      if (worldZ > 82 && worldX <= -72) return `West Orchard · Colosseum ${dist}m ↑`;
      if (worldZ > 82 && worldX >= 72) return `Freight Warehouses · Colosseum ${dist}m ↑`;
      if (worldZ > 118) return `South Gatehouse · Colosseum ${dist}m ↑`;
      if (worldZ > 82) return `Herald Square · Colosseum ${dist}m ↑`;
      if (worldX < -82) return `Windmill Quarter · Colosseum ${dist}m ↑`;
      if (worldX > 82) return `Knights Barracks · Colosseum ${dist}m ↑`;
      if (worldX < -42) return `Clock Tower District · Colosseum ${dist}m ↑`;
      if (worldX > 42) return `Blacksmith Forge · Colosseum ${dist}m ↑`;
      if (worldX < -10) return `West Market · Colosseum ${dist}m ↑`;
      if (worldX > 10) return `East Market & Gazebo · Colosseum ${dist}m ↑`;
      return `Royal Boulevard · Colosseum ${dist}m ↑`;
    }
    if (S.exploreMode === 'roam') {
      if (S.roamGoal) {
        const d = Math.max(0, Math.round(Math.hypot(S.roamGoal.x - S.A.z, S.roamGoal.z - -S.A.x)));
        return `${S.roamGoal.label} (${d}m) · E Talk`;
      }
      const names: Record<RoamPlace, string> = {
        hage: 'Explore Hage Village · E Talk to villagers',
        capital: 'Explore Royal Capital · E Talk',
        bulls: 'Explore Black Bulls Courtyard · E Talk or enter Mansion',
        bullsHall: 'Explore Black Bulls Great Hall · E Talk or step Outside',
        saussy: 'Explore Saussy Village · E Talk to squad & locals',
        dungeon: 'Explore Border Dungeon · E Talk or inspect Vault',
      };
      return names[S.roamPlace];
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
    if (S.drillMode === 'magna') {
      return 'Deflect Magna’s Exploding Fireballs (Enter / Click or Hold F)';
    }
    if (S.drillMode === 'noelleBubble') {
      return 'Save Noelle! Run to the Water Bubble & Slash (Enter / Click) to burst it!';
    }
    if (S.drillMode === 'heath') {
      return S.heathPhase === 2
        ? 'Protect Saussy Village · Cleave Heath’s Ice Barrage (Enter / Hold F)'
        : 'Cleave or Parry Heath Grice’s Ice Lances (Enter / Hold F)';
    }
    if (S.drillMode === 'lotus') {
      return 'Cleave or Parry Lotus’s Smoke Magic Orbs (Enter / Hold F)';
    }
    if (S.drillMode === 'mars') {
      return S.marsPhase === 2
        ? 'Demon-Dweller Awakened · Shatter Mars’s Crystal Blizzard!'
        : 'Parry Mars’s Crystal Lances (Enter / Hold F)';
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

  // Multi-location Title Screen state (declared before emitHud to avoid TDZ)
  const TITLE_LOCATION_LABELS = [
    'Hage Village · Parish Church & Demon Skull',
    'Hage Village · Grimoire Tower',
    'Royal Capital · Clover Boulevard',
    'Royal Capital · Exam Colosseum',
    'Black Bulls · Courtyard',
    'Black Bulls · Great Hall',
    'Saussy Village',
    'Border Dungeon · Inner Vault',
  ];
  let titleLocationIndex = 0;
  let titleLocationFade = false;
  let titleAutoTimer = 0;
  let titleSwitchTimer: number | null = null;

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
      equippedSword,
      demonDwellerUnlocked,
      astaHp: Math.max(0, Math.round(S.A.hp)),
      guardStamina: Math.max(0, Math.round(S.A.guardStamina)),
      sprintStamina: Math.max(0, Math.round(S.A.sprintStamina)),
      isSprinting: S.A.isSprinting,
      isBlocking: S.A.st === 'block',
      isBound: S.bindTimer > 0,
      bindProgress: S.bindTimer > 0 ? clamp(1 - S.bindTimer / 1.5, 0, 1) : 0,
      bindCanSwordBreak: S.bindTimer > 0 && S.sword,
      comboCount: S.A.combo,
      antiMagic: Math.round(S.antiMagic),
      surgeActive: S.surgeTimer > 0,
      hitStreak: S.hitStreak,
      dashCooldown: clamp(S.dashStrikeCd / 2.0, 0, 1),
      waveCooldown: clamp(S.waveCd / 1.15, 0, 1),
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
      spellShout: spellShoutState,
      minimapVisible,
      talkTarget:
        S.exploreMode !== 'none' && !S.lock && !dialogueState && !choiceState && !isTalkingNpc && nearestNpc
          ? (() => {
              const st = perception.getStatus(nearestNpc);
              return {
                name: nearestNpc.name,
                role: nearestNpc.role,
                perceptionTier: st.tier,
                perceptionColor: st.color,
              };
            })()
          : null,
      capitalRep:
        S.exploreMode === 'capital'
          ? (() => {
              const score = perception.getGlobalRep();
              const tier = getPerceptionTier(score);
              return { score, tier, color: getPerceptionColor(tier) };
            })()
          : null,
      savedGame: savedProgress,
      saveNotice: saveNoticeText,
      titleLocationLabel: TITLE_LOCATION_LABELS[titleLocationIndex] ?? TITLE_LOCATION_LABELS[0],
      titleLocationIndex,
      titleLocationCount: TITLE_LOCATION_LABELS.length,
      titleLocationFade,
    });
  };

  const showSaveNotice = (msg: string) => {
    saveNoticeText = msg;
    emitHud();
    if (saveNoticeTimer !== null) clearTimeout(saveNoticeTimer);
    saveNoticeTimer = window.setTimeout(() => {
      saveNoticeText = null;
      emitHud();
    }, 2200);
  };

  const persistProgress = (
    showNotice = false,
    override?: { completedChapter?: 1 | 2 | 3 | 4; unlockNext?: 1 | 2 | 3 | 4; roamPlace?: RoamPlace | null },
  ) => {
    if (override?.completedChapter && !completedChapters.includes(override.completedChapter)) {
      completedChapters = [...completedChapters, override.completedChapter].sort();
    }
    const candidateHighest = Math.max(highestChapter, S.chapter, override?.unlockNext ?? 1) as 1 | 2 | 3 | 4;
    highestChapter = candidateHighest;
    const nextRoam =
      override && 'roamPlace' in override
        ? (override.roamPlace ?? null)
        : S.exploreMode !== 'none'
          ? S.roamPlace
          : null;
    savedProgress = {
      chapter: S.chapter,
      highestChapter,
      completedChapters: [...completedChapters],
      roamPlace: nextRoam,
      demonDwellerUnlocked,
      equippedSword: demonDwellerUnlocked ? equippedSword : 'slayer',
      storyFlags: { ...storyFlags },
      perception: perception.exportState(),
      updatedAt: Date.now(),
    };
    writeSavedProgress(savedProgress);
    if (showNotice) {
      showSaveNotice('Progress Saved');
    } else {
      emitHud();
    }
  };

  const switchSword = (target?: SwordId) => {
    if (!S.started || !S.sword) return;
    if (!demonDwellerUnlocked) {
      showHint('Unlock the Demon-Dweller Sword inside the Border Dungeon (Ch. 4)');
      return;
    }
    const nextSword: SwordId = target ?? (equippedSword === 'dweller' ? 'slayer' : 'dweller');
    if (nextSword === equippedSword) return;
    equippedSword = nextSword;
    syncSwordMesh();
    const isDweller = equippedSword === 'dweller';
    spawnRing(S.A.z, 1.25, -S.A.x, isDweller ? 0x3de2ff : 0xff405c);
    spawnBurst(S.A.z, 1.25, -S.A.x, isDweller ? 0x8ef2ff : 0xffd166, 20);
    sound.sfxSwordClang(isDweller);
    showParryBanner(isDweller ? 'DEMON-DWELLER EQUIPPED' : 'DEMON-SLAYER EQUIPPED');
    persistProgress(false);
    emitHud();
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

  const showSpellShout = (
    caster: string,
    attribute: string,
    spellName: string,
    color: string,
    isPlayer = false,
  ) => {
    if (!S.started || S.cine) return;
    spellShoutState = { caster, attribute, spellName, color, isPlayer, id: ++spellShoutSeq };
    sound.speakShout(`${attribute}! ${spellName}`, isPlayer);
    emitHud();
    if (spellShoutTimer !== null) clearTimeout(spellShoutTimer);
    spellShoutTimer = window.setTimeout(() => {
      spellShoutState = null;
      emitHud();
    }, 1750);
  };

  /** Cast one spell from a caster's attribute kit: shout, bolts, ring, sfx. Returns the cooldown to wait. */
  const castKitSpell = (kitId: string, phase = 0): number => {
    const kit = CASTER_KITS[kitId];
    const pool = availableSpells(kit, S.E.hp, phase);
    const spell = pool[pickSpellIndex(pool.length)];
    const { prefix, shout } = splitSpellName(spell.name);
    showSpellShout(kit.name, prefix || kit.attribute, shout, kit.color);
    spell.bolts.forEach((bolt) => {
      const angle =
        bolt.angle === 'rand'
          ? (Math.random() - 0.5) * 0.18
          : bolt.angle === 'randSide'
            ? (Math.random() < 0.5 ? -1 : 1) * 0.22
            : bolt.angle;
      spawnMagicBolt(bolt.kind, angle);
    });
    if (spell.ring) spawnRing(S.E.z, spell.ring.radius, -S.E.x, spell.ring.color);
    sound.sfx(kit.sfx.freq, kit.sfx.dur, kit.sfx.wave, kit.sfx.vol);
    return spell.cooldown ?? kit.baseCooldown;
  };

  const pickSpellIndex = (count: number) => {
    if (count <= 1) return 0;
    let idx = Math.floor(Math.random() * count);
    if (idx === lastEnemySpellIdx) idx = (idx + 1) % count;
    lastEnemySpellIdx = idx;
    return idx;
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
        try {
          if (!paused && !contextLost && pred()) {
            clearInterval(iv);
            resolve();
          }
        } catch (err) {
          clearInterval(iv);
          reject(err);
        }
      }, 60);
    });

  const say = (
    who: string,
    text: string,
    ms = 2700,
    runId = activeRunId,
    meta?: Omit<NonNullable<HudSnapshot['dialogue']>, 'who' | 'text'>,
  ) =>
    new Promise<void>((resolve, reject) => {
      if (disposed || runId !== activeRunId) {
        reject(new Error(RUN_ABORTED));
        return;
      }
      if (S.skipFlag) {
        resolve();
        return;
      }
      dialogueState = meta ? { who, text, ...meta } : { who, text };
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
    const surge = S.surgeTimer > 0;
    const isDweller = demonDwellerUnlocked && equippedSword === 'dweller';
    const trailColor = surge
      ? 0xff2f4e
      : isDweller
        ? S.A.combo === 2
          ? 0xff3b5c
          : 0x3de2ff
        : S.A.combo === 2
          ? 0xff2f4e
          : 0xf4dfaa;
    const mesh = new THREE.Mesh(
      new THREE.RingGeometry(surge ? 1.1 : isDweller ? 1.22 : 1.15, surge ? 2.45 : isDweller ? 2.08 : 2.25, 24, 1, 0.6, 2.85),
      new THREE.MeshBasicMaterial({
        color: trailColor,
        transparent: true,
        opacity: 0.96,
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

  const spawnMagicBolt = (
    kind: 'wind' | 'bronze' | 'dark' | 'fire' | 'ice' | 'water' | 'smoke' | 'crystal',
    angleOffset = 0,
  ) => {
    const g = new THREE.Group();
    if (kind === 'wind') {
      // Swirling emerald cyclone vortex + razor crescent wind-scythe blades
      const core = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 1.3, 8, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xd8ffee,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      core.rotation.x = -Math.PI / 2;
      g.add(core);

      const spin = new THREE.Group();
      spin.userData.spinZ = 14;
      for (let k = 0; k < 3; k++) {
        const blade = new THREE.Mesh(
          new THREE.TorusGeometry(0.46 + k * 0.08, 0.055, 6, 18, Math.PI * 0.78),
          windBoltMat,
        );
        blade.position.z = 0.25 - k * 0.28;
        blade.rotation.z = (k * Math.PI * 2) / 3;
        blade.rotation.x = 0.35;
        spin.add(blade);
      }
      // Expanding rear vortex rings
      for (let r = 0; r < 2; r++) {
        const ring = new THREE.Mesh(windBoltRingGeo, windBoltRingMat);
        ring.position.z = -0.35 - r * 0.38;
        ring.scale.setScalar(0.85 + r * 0.36);
        spin.add(ring);
      }
      g.add(spin);
    } else if (kind === 'bronze') {
      // Gleaming armored bronze creation cannonball with rivets, nose cone & orbiting shields
      const hull = new THREE.Mesh(bronzeBoltGeo, bronzeBoltMat);
      hull.scale.set(1.05, 1.05, 1.25);
      g.add(hull);
      const bandMat = new THREE.MeshStandardMaterial({ color: 0x7c4a1e, roughness: 0.35, metalness: 0.85 });
      const b1 = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.055, 6, 12), bandMat);
      g.add(b1);
      const b2 = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.045, 6, 12), bandMat);
      b2.rotation.y = Math.PI / 2;
      g.add(b2);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.56, 6), bronzeBoltMat);
      nose.rotation.x = Math.PI / 2;
      nose.position.z = 0.42;
      g.add(nose);
      const orbit = new THREE.Group();
      orbit.userData.spinZ = 9;
      for (let k = 0; k < 4; k++) {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.36), bronzeBoltMat);
        const ang = (k * Math.PI) / 2;
        plate.position.set(Math.cos(ang) * 0.52, Math.sin(ang) * 0.52, -0.05);
        plate.rotation.z = ang;
        orbit.add(plate);
      }
      g.add(orbit);
    } else if (kind === 'fire') {
      // Blazing roaring meteor fireball with white-hot core & swept-back flame tongues
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xfff5b0 }),
      );
      g.add(core);
      const outer = new THREE.Mesh(
        new THREE.SphereGeometry(0.39, 12, 10),
        new THREE.MeshBasicMaterial({
          color: 0xff6218,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      g.add(outer);

      const spin = new THREE.Group();
      spin.userData.spinZ = 10;
      const tongueGeo = new THREE.ConeGeometry(0.17, 1.05, 5);
      tongueGeo.rotateX(-Math.PI / 2);
      const tongueMat = new THREE.MeshBasicMaterial({
        color: 0xff8a22,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2;
        const tongue = new THREE.Mesh(tongueGeo, k % 2 === 0 ? tongueMat : fireRingMat);
        tongue.position.set(Math.cos(ang) * 0.22, Math.sin(ang) * 0.22, -0.45);
        tongue.rotation.set(Math.sin(ang) * 0.18, -Math.cos(ang) * 0.18, ang);
        spin.add(tongue);
      }
      const halo = new THREE.Mesh(fireRingGeo, fireRingMat);
      halo.position.z = -0.15;
      spin.add(halo);
      g.add(spin);
    } else if (kind === 'water') {
      // Sculpted Sea Dragon wave head with glowing eyes, horns, dorsal fins & double-helix wake
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.96, 6), waterBoltMat);
      head.rotation.x = Math.PI / 2;
      head.position.z = 0.26;
      g.add(head);
      const body = new THREE.Mesh(waterBoltGeo, waterBoltMat);
      body.scale.set(1.15, 0.95, 1.45);
      body.position.z = -0.18;
      g.add(body);
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xe6fbff });
      ([-1, 1] as const).forEach((s) => {
        const eye = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.12), eyeMat);
        eye.position.set(s * 0.19, 0.12, 0.34);
        g.add(eye);
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.56, 4), waterRingMat);
        horn.position.set(s * 0.22, 0.24, -0.02);
        horn.rotation.set(-0.95, s * 0.22, -s * 0.3);
        g.add(horn);
      });
      // Dorsal wave crest spines
      for (let k = 0; k < 3; k++) {
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42 - k * 0.06, 4), waterRingMat);
        fin.position.set(0, 0.3 - k * 0.04, -0.12 - k * 0.34);
        fin.rotation.x = -0.6;
        g.add(fin);
      }
      const wake = new THREE.Group();
      wake.userData.spinZ = -9;
      for (let k = 0; k < 2; k++) {
        const ring = new THREE.Mesh(waterRingGeo, waterRingMat);
        ring.position.z = -0.35 - k * 0.42;
        ring.scale.setScalar(0.95 + k * 0.28);
        wake.add(ring);
      }
      g.add(wake);
    } else if (kind === 'ice') {
      // Multi-faceted frost lance flanked by 4 orbiting angled icicle shards & snowflake aura
      const spear = new THREE.Mesh(iceLanceGeo, iceLanceMat);
      spear.scale.set(1.15, 1.15, 1.25);
      g.add(spear);
      const orbit = new THREE.Group();
      orbit.userData.spinZ = 11;
      const shardGeo = new THREE.ConeGeometry(0.085, 0.65, 4);
      shardGeo.rotateX(Math.PI / 2);
      for (let k = 0; k < 4; k++) {
        const ang = (k * Math.PI) / 2;
        const sh = new THREE.Mesh(shardGeo, iceLanceMat);
        sh.position.set(Math.cos(ang) * 0.34, Math.sin(ang) * 0.34, -0.05);
        orbit.add(sh);
      }
      const star = new THREE.Mesh(iceRingGeo, iceRingMat);
      star.scale.setScalar(1.25);
      orbit.add(star);
      const hexBarGeo = new THREE.BoxGeometry(0.84, 0.045, 0.045);
      for (let k = 0; k < 3; k++) {
        const bar = new THREE.Mesh(hexBarGeo, iceRingMat);
        bar.rotation.z = (k * Math.PI) / 3;
        bar.position.z = -0.18;
        orbit.add(bar);
      }
      g.add(orbit);
    } else if (kind === 'smoke') {
      // Menacing billowing cluster of churning toxic smoke clouds around a glowing venom core
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xc292f2, transparent: true, opacity: 0.9 }),
      );
      g.add(core);
      const cloud = new THREE.Group();
      cloud.userData.spinY = 4.5;
      cloud.userData.spinZ = 3.2;
      const offsets: Array<[number, number, number, number]> = [
        [0, 0, 0, 1.0],
        [0.34, 0.16, -0.18, 0.78],
        [-0.36, -0.12, -0.22, 0.82],
        [0.14, -0.28, -0.42, 0.72],
        [-0.18, 0.28, -0.38, 0.74],
        [0.0, 0.06, -0.68, 0.66],
      ];
      offsets.forEach(([ox, oy, oz, sc]) => {
        const puff = new THREE.Mesh(smokeBoltGeo, smokeBoltMat);
        puff.position.set(ox, oy, oz);
        puff.scale.setScalar(sc);
        cloud.add(puff);
      });
      const mist = new THREE.Mesh(smokeRingGeo, smokeRingMat);
      mist.position.z = -0.2;
      cloud.add(mist);
      g.add(cloud);
    } else if (kind === 'crystal') {
      // Faceted hexagonal mineral lance with orbiting crystal prisms (cyan or crimson-fire hybrid)
      const isCrimson = S.marsPhase === 2 && Math.abs(angleOffset) > 0.1;
      const shardMat = isCrimson ? crystalCrimsonMat : crystalShardMat;
      const rimMat = isCrimson ? fireRingMat : iceRingMat;
      const lance = new THREE.Mesh(crystalShardGeo, shardMat);
      lance.scale.set(1.2, 1.2, 1.22);
      g.add(lance);
      const orbit = new THREE.Group();
      orbit.userData.spinZ = 8;
      for (let k = 0; k < 3; k++) {
        const ang = (k * Math.PI * 2) / 3;
        const p = new THREE.Mesh(crystalShardGeo, shardMat);
        p.scale.set(0.45, 0.45, 0.48);
        p.position.set(Math.cos(ang) * 0.48, Math.sin(ang) * 0.48, -0.18);
        orbit.add(p);
      }
      const ring = new THREE.Mesh(iceRingGeo, rimMat);
      ring.scale.setScalar(1.3);
      ring.position.z = -0.15;
      orbit.add(ring);
      g.add(orbit);
    } else {
      // Yami's Dark Cloaked Dimension Slash: massive void crescent + crackling violet-magenta edges
      const arc = new THREE.Mesh(darkWaveGeo, darkWaveMat);
      arc.rotation.x = Math.PI / 2;
      arc.rotation.z = Math.PI * 0.075;
      arc.scale.set(1.22, 1.22, 1.15);
      g.add(arc);
      const outerArc = new THREE.Mesh(
        darkWaveGeo,
        new THREE.MeshBasicMaterial({
          color: 0xe26eff,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      outerArc.rotation.x = Math.PI / 2;
      outerArc.rotation.z = Math.PI * 0.075;
      outerArc.scale.set(1.32, 1.32, 0.65);
      g.add(outerArc);
      const inner = new THREE.Mesh(darkWaveGeo, darkCoreMat);
      inner.rotation.x = Math.PI / 2;
      inner.rotation.z = Math.PI * 0.075;
      inner.scale.setScalar(0.98);
      g.add(inner);
      // Trailing jagged dark-matter shards along crescent horns
      ([-1, 1] as const).forEach((s) => {
        const wisp = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.85, 4), darkWaveMat);
        wisp.rotation.x = -Math.PI / 2;
        wisp.position.set(s * 1.1, 0, -0.55);
        g.add(wisp);
      });
    }

    const sx = S.E.z;
    const sz = -S.E.x + 0.8;
    const tx = S.A.z;
    const tz = -S.A.x;
    const baseAngle = Math.atan2(tx - sx, tz - sz) + angleOffset;
    const speed =
      kind === 'dark'
        ? 9.6
        : kind === 'ice'
          ? 10.2
          : kind === 'crystal'
            ? S.marsPhase === 2
              ? 10.8
              : 9.8
            : kind === 'smoke'
              ? 7.8
              : kind === 'fire'
                ? 8.6
                : kind === 'water'
                  ? 7.2
                  : kind === 'bronze'
                    ? 8.8
                    : 7.8;

    g.position.set(sx, kind === 'dark' ? 1.05 : 1.25, sz);
    g.rotation.y = baseAngle;
    scene.add(g);

    magicBolts.push({
      mesh: g,
      vx: Math.sin(baseAngle),
      vz: Math.cos(baseAngle),
      speed,
      turnRate:
        kind === 'wind'
          ? 1.45
          : kind === 'smoke'
            ? 1.25
            : kind === 'fire'
              ? 1.15
              : kind === 'water'
                ? 0.65
                : kind === 'bronze'
                  ? 0.9
                  : kind === 'crystal'
                    ? 0.6
                    : kind === 'ice'
                      ? 0.5
                      : 0.35,
      kind,
      life: 4.5,
    });
  };

  // Damage & Parry callbacks
  const hurtAsta = (shouldWrap = false) => {
    progression.recordHit();
    S.A.hp = Math.max(S.A.hp - progression.getPerks().hurtDmg, S.phase === 1 ? 24 : 0);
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

  const gainAntiMagic = (amt: number) => {
    if (!S.sword) return;
    const prev = S.antiMagic;
    const mult = (demonDwellerUnlocked && equippedSword === 'dweller' ? 1.4 : 1) * progression.getPerks().antiGain;
    S.antiMagic = clamp(S.antiMagic + amt * mult, 0, 100);
    if (prev < 100 && S.antiMagic >= 100 && S.surgeTimer <= 0) {
      sound.sfx(660, 0.2, 'triangle', 0.08);
      spawnRing(S.A.z, 1.2, -S.A.x, 0xff3b5c);
      showParryBanner('BLACK SURGE READY · PRESS Q');
    }
  };

  const addHitStreak = (antiMagicBonus = 0) => {
    S.hitStreak += 1;
    S.hitStreakTimer = 3.8;
    if (antiMagicBonus > 0) gainAntiMagic(antiMagicBonus);
  };

  const spawnAntiMagicWave = (surgeBoost = false) => {
    const g = new THREE.Group();
    const arc = new THREE.Mesh(antiMagicWaveGeo, antiMagicWaveMat);
    arc.rotation.x = Math.PI / 2;
    arc.rotation.z = Math.PI * 0.04;
    if (surgeBoost) arc.scale.setScalar(1.32);
    g.add(arc);
    const goldEdge = new THREE.Mesh(
      antiMagicWaveGeo,
      new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    goldEdge.rotation.x = Math.PI / 2;
    goldEdge.rotation.z = Math.PI * 0.04;
    goldEdge.scale.set(surgeBoost ? 1.42 : 1.08, surgeBoost ? 1.42 : 1.08, 0.48);
    g.add(goldEdge);
    const core = new THREE.Mesh(antiMagicWaveGeo, antiMagicCoreMat);
    core.rotation.x = Math.PI / 2;
    core.rotation.z = Math.PI * 0.04;
    core.scale.setScalar(surgeBoost ? 1.15 : 0.88);
    g.add(core);
    // Twin sweeping trailing energy horns along outer slash tips
    ([-1, 1] as const).forEach((s) => {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, surgeBoost ? 1.25 : 0.9, 4), antiMagicWaveMat);
      horn.rotation.x = -Math.PI / 2;
      horn.position.set(s * (surgeBoost ? 1.85 : 1.42), 0, -0.58);
      g.add(horn);
    });
    const sx = S.A.z;
    const sz = -S.A.x;
    let aimAngle: number;
    if (S.exploreMode === 'none' && S.E.visible && S.E.st !== 'down') {
      const tx = S.drillMode === 'noelleBubble' ? CNoelle.root.position.x : S.E.z;
      const tz = S.drillMode === 'noelleBubble' ? CNoelle.root.position.z : -S.E.x;
      aimAngle = Math.atan2(tx - sx, tz - sz);
    } else {
      aimAngle = S.A.ry;
    }
    g.position.set(sx, 1.18, sz);
    g.rotation.y = aimAngle;
    scene.add(g);
    magicBolts.push({
      mesh: g,
      vx: Math.sin(aimAngle),
      vz: Math.cos(aimAngle),
      speed: surgeBoost
        ? demonDwellerUnlocked && equippedSword === 'dweller'
          ? 27
          : 23
        : demonDwellerUnlocked && equippedSword === 'dweller'
          ? 25
          : 19.5,
      turnRate: 0,
      kind: 'antimagic',
      life: 1.55,
      reflected: true,
    });
  };

  const reflectBolt = (b: MagicBolt, byParry: boolean, perfectParry = false) => {
    const g = b.mesh;
    const tx = S.drillMode === 'noelleBubble' ? CNoelle.root.position.x : S.E.z;
    const tz = S.drillMode === 'noelleBubble' ? CNoelle.root.position.z : -S.E.x;
    const dx = tx - g.position.x;
    const dz = tz - g.position.z;
    const len = Math.hypot(dx, dz) || 1;
    b.vx = dx / len;
    b.vz = dz / len;
    b.turnRate = 0;
    b.speed = Math.max(15.5, b.speed * (perfectParry ? 1.85 : 1.55));
    b.life = 2.6;
    b.reflected = true;
    g.scale.setScalar(1.24);
    const halo = new THREE.Mesh(reflectedHaloGeo, reflectedHaloMat);
    halo.rotation.x = Math.PI / 2;
    g.add(halo);
    addHitStreak(perfectParry ? 22 : byParry ? 12 : 14);
    spawnRing(g.position.x, 1.15, g.position.z, perfectParry ? 0xffd166 : 0xff4c6d);
    spawnBurst(g.position.x, 1.15, g.position.z, 0xffe49e, perfectParry ? 32 : 22);
    S.freeze = perfectParry ? 0.085 : 0.05;
    S.shake = Math.max(S.shake, perfectParry ? 0.42 : 0.24);
    if (byParry) {
      handleNullifyByBlock(g.position.x, 1.1, g.position.z, perfectParry);
      showParryBanner(perfectParry ? 'PERFECT PARRY REFLECT!' : 'SPELL REFLECTED!');
    } else {
      sound.sfxDispel();
      triggerFlash('#ffe6b0');
      showParryBanner(
        b.kind === 'dark'
          ? 'DARK SLASH REFLECTED!'
          : b.kind === 'fire'
            ? 'FIREBALL REFLECTED!'
            : b.kind === 'water'
              ? 'SURGE REFLECTED!'
              : b.kind === 'ice'
                ? 'ICE LANCE REFLECTED!'
                : b.kind === 'smoke'
                  ? 'SMOKE REFLECTED!'
                  : b.kind === 'crystal'
                    ? 'CRYSTAL REFLECTED!'
                    : 'SPELL REFLECTED!',
      );
    }
    emitHud();
  };

  const applyBoltImpactToEnemy = (b: MagicBolt) => {
    const isWave = b.kind === 'antimagic';
    const surgeMult = S.surgeTimer > 0 ? 1.38 : 1;
    const hitX = S.drillMode === 'noelleBubble' ? CNoelle.root.position.x : S.E.z;
    const hitZ = S.drillMode === 'noelleBubble' ? CNoelle.root.position.z : -S.E.x;
    let dmg = 9;
    if (isWave) {
      dmg = S.drillMode === 'noelleBubble' ? 18 : 11;
    } else if (S.drillMode === 'yuno') dmg = 10;
    else if (S.drillMode === 'yami') dmg = 11;
    else if (S.drillMode === 'magna') dmg = 10;
    else if (S.drillMode === 'noelleBubble') dmg = 12;
    else if (S.drillMode === 'heath') dmg = S.heathPhase === 2 ? 7.5 : 9;
    else if (S.drillMode === 'lotus') dmg = 10;
    else if (S.drillMode === 'mars') dmg = S.demonDwellerAwakened ? 9 : 7.5;
    else if (S.phase === 2) dmg = 9;
    else dmg = 8;

    if (S.E.visible && S.E.st !== 'down') {
      S.E.hp = Math.max(0, S.E.hp - dmg * surgeMult * S.dmgMult);
      if (S.drillMode !== 'noelleBubble') {
        S.E.st = 'hurt';
        S.E.t = 0;
        S.E.x = Math.min(10.5, S.E.x + (isWave ? 0.55 : 0.35));
      }
      addHitStreak(isWave ? 0 : 8);
      S.freeze = isWave ? 0.08 : 0.055;
      S.shake = Math.max(S.shake, isWave ? 0.5 : 0.34);
      spawnRing(hitX, 1.35, hitZ, isWave ? 0xff2a4d : 0xffd166);
      spawnBurst(hitX, 1.35, hitZ, isWave ? 0xff5a7a : 0xfff0b3, isWave ? 34 : 26);
      sound.sfx(isWave ? 150 : 215, 0.16, 'sawtooth', 0.085);
      if (S.drillMode === 'noelleBubble' && S.E.hp <= 0) {
        showParryBanner('BUBBLE SHATTERED!');
      } else if (!isWave) {
        showParryBanner('DIRECT COUNTER!');
      }
      emitHud();
    }
  };

  const handleNullifyBySlash = (x: number, y: number, z: number) => {
    progression.record('nullified');
    addHitStreak(12);
    spawnRing(x, y, z, 0xff8098);
    spawnBurst(x, y, z, 0xa8ecff, 28);
    sound.sfxDispel();
    S.freeze = 0.055;
    triggerFlash('#d9f5ff');
    showParryBanner('CHAIN NULLIFIED');
  };

  const handleNullifyByBlock = (x: number, y: number, z: number, perfectParry: boolean) => {
    progression.record('nullified');
    if (perfectParry) progression.record('perfectParries');
    if (!perfectParry) {
      S.A.guardStamina = Math.max(0, S.A.guardStamina - 18);
    }
    const slayerBonus = equippedSword === 'slayer' ? 4 : 0;
    addHitStreak((perfectParry ? 18 : 10) + slayerBonus);
    S.invuln = Math.max(S.invuln, 0.35);
    S.freeze = perfectParry ? 0.09 : 0.05;
    S.shake = perfectParry ? 0.45 : 0.22;
    spawnRing(x, y, z, perfectParry ? 0xffd166 : 0x9fe8ff);
    spawnBurst(x, y, z, perfectParry ? 0xff4d6d : 0xcfefff, perfectParry ? 36 : 22);
    sound.sfxSwordClang(perfectParry);
    triggerFlash(perfectParry ? '#ffe6a8' : '#cfefff');
    showParryBanner(perfectParry ? 'ANTI-MAGIC PARRY!' : 'BLOCKED!');
  };

  const hitEnemy = (bonusMult = 1) => {
    const surgeMult = S.surgeTimer > 0 ? 1.32 : 1;
    const swordDmgMult = demonDwellerUnlocked && equippedSword === 'dweller' ? 0.95 : 1.05;
    const baseDmg = [6, 7, 11][S.A.combo] * S.dmgMult * surgeMult * swordDmgMult * bonusMult * progression.getPerks().dmgMult;
    S.E.hp = Math.max(0, S.E.hp - baseDmg);
    S.E.st = 'hurt';
    S.E.t = 0;
    S.E.x = Math.min(10.5, S.E.x + (bonusMult > 1 ? 0.85 : 0.45));
    S.freeze = S.A.combo === 2 || bonusMult > 1 ? 0.1 : 0.06;
    S.shake = S.A.combo === 2 || bonusMult > 1 ? 0.68 : 0.35;
    addHitStreak(S.surgeTimer > 0 ? 4 : 10);
    spawnBurst(S.E.z, 1.4, -S.E.x, S.surgeTimer > 0 ? 0xff4a6a : 0xfff2b0, 26);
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
      const loc = TITLE_LOCATIONS[titleLocationIndex] ?? TITLE_LOCATIONS[0];
      return loc.cam(s);
    },
    follow() {
      const backX = -Math.sin(S.A.ry);
      const backZ = -Math.cos(S.A.ry);
      if (S.exploreMode !== 'none') {
        const wideY = camWide ? 1.05 : 0;
        const wideZ = camWide ? 2.2 : 0;
        const dist = (S.roamPlace === 'bullsHall' && S.exploreMode === 'roam' ? 5.6 : 6.1) + wideZ;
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
    bullsExtWide(s) {
      return [V(-19.5 + s * 2.6, 13.5 - s * 0.6, 34.0 - s * 1.8), V(0.5, 13.5, -17.5), 56, 3.5];
    },
    bullsWide(s) {
      return [V(-12.2 + s * 0.7, 6.2, 13.5), V(0.5, 4.2, -13.2), 58, 5.5];
    },
    bullsTable(s) {
      return [V(2.8 + Math.sin(s * 0.25) * 0.8, 3.1, 6.2), V(5.2, 1.8, -5.8), 50, 7.5];
    },
    magnaF(s) {
      return [V(CMagna.root.position.x - 1.6 + s * 0.06, 1.95, CMagna.root.position.z + 3.4), V(CMagna.root.position.x, 1.7, CMagna.root.position.z), 34, 12];
    },
    noelleF(s) {
      return [V(CNoelle.root.position.x + 1.4 - s * 0.05, 1.85, CNoelle.root.position.z + 3.2), V(CNoelle.root.position.x, 1.65, CNoelle.root.position.z), 34, 12];
    },
    portalF(s) {
      return [V(0.8 + s * 0.14, 2.8, 5.2), V(5.4, 2.1, -3.2), 46, 9];
    },
    saussyWide(s) {
      return [V(-8.2 + s * 0.5, 4.8, 10.6), V(0, 1.8, -4.2), 52, 6];
    },
    heathF(s) {
      return [V(CHeath.root.position.x - 1.4 + s * 0.05, 2.0, CHeath.root.position.z + 3.5), V(CHeath.root.position.x, 1.85, CHeath.root.position.z), 34, 12];
    },
    domeF(s) {
      return [V(-0.8 + s * 0.1, 2.8, 2.2), V(-6.4, 1.8, -5.2), 48, 9];
    },
    dungeonWide(s) {
      return [V(-11.0 + s * 0.9, 6.2, 12.6), V(0, 2.6, -6.5), 54, 5.5];
    },
    lotusF(s) {
      return [V(CLotus.root.position.x - 1.5 + s * 0.06, 2.0, CLotus.root.position.z + 3.6), V(CLotus.root.position.x, 1.75, CLotus.root.position.z), 34, 12];
    },
    marsF(s) {
      return [V(CMars.root.position.x - 1.8 + s * 0.06, 2.25, CMars.root.position.z + 4.1), V(CMars.root.position.x, 1.9, CMars.root.position.z), 36, 11];
    },
    vaultSwordF(s) {
      return [V(-1.9 + s * 0.35, 3.05 - Math.sin(clamp(s * 0.5, 0, 1.5)) * 0.35, -6.2 - Math.min(s * 0.25, 0.8)), V(0, 2.3, -11.4), 40, 8];
    },
    bossIntroLotus(s) {
      const ang = -0.55 + Math.min(s * 0.26, 0.95);
      return [orb(CLotus.root.position.x, CLotus.root.position.z, 5.2, ang, 1.65 + s * 0.08), V(CLotus.root.position.x, 1.7, CLotus.root.position.z), 36, 6];
    },
    bossIntroMars(s) {
      const ang = 0.65 - Math.min(s * 0.24, 1.05);
      return [orb(CMars.root.position.x, CMars.root.position.z, 6.0, ang, 1.55 + s * 0.12), V(CMars.root.position.x, 2.0, CMars.root.position.z), 34, 6];
    },
    heroLow(s) {
      return [V(S.A.z + 1.8 - Math.min(s * 0.25, 0.8), 1.05, -S.A.x + 2.8), V(S.A.z, 1.75, -S.A.x), 36, 9];
    },
    klausF(s) {
      return [V(CKlaus.root.position.x + 1.3 - s * 0.05, 1.95, CKlaus.root.position.z + 3.2), V(CKlaus.root.position.x, 1.75, CKlaus.root.position.z), 34, 12];
    },
    mimosaF(s) {
      return [V(CMimosa.root.position.x - 1.3 + s * 0.05, 1.9, CMimosa.root.position.z + 3.1), V(CMimosa.root.position.x, 1.7, CMimosa.root.position.z), 34, 12];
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
  const grimoireTexLoader = new THREE.TextureLoader();
  const loadGrimoireCoverTex = (url: string): THREE.Texture => {
    const tex: THREE.Texture = grimoireTexLoader.load(
      url,
      (loaded) => {
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.anisotropy = maxAniso;
        loaded.needsUpdate = true;
      },
      undefined,
      () => {
        if (fiveLeafCoverTex.image) {
          tex.image = fiveLeafCoverTex.image;
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.needsUpdate = true;
        }
      },
    );
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    return tex;
  };
  const fiveLeafFrontTex = loadGrimoireCoverTex('/assets/aistudio/asta_grimorie_front_cover_70fdefc4.webp');
  const fiveLeafBackTex = loadGrimoireCoverTex('/assets/aistudio/back_cover_asta_grimorue_543ad6a7.webp');

  // Five-Leaf Grimoire & Demon-Slayer reveal sequence
  const createFiveLeafGrimoire = () => {
    const { group: g, pv, bk, pl, innerSigil } = buildAnimeGrimoire({
      coverColor: 0xffffff,
      coverMap: fiveLeafFrontTex,
      backCoverMap: fiveLeafBackTex,
      hideTrimFrame: true,
      hideEmblems: true,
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
  const presentChoice = (
    title: string,
    options: ChoiceOption[],
    timed: boolean,
    runId = activeRunId,
    subtitle?: string,
  ): Promise<number> =>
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
      choiceState = { title, subtitle, options, timed, progress: 1 };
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

    syncSwordMesh();

    // Anti-Magic aura on active sword & guard ward
    const useDweller = demonDwellerUnlocked && equippedSword === 'dweller';
    const activeAuraMat = (useDweller ? dwellerAura : slayerAura).material as THREE.MeshBasicMaterial;
    const inactiveAuraMat = (useDweller ? slayerAura : dwellerAura).material as THREE.MeshBasicMaterial;
    inactiveAuraMat.opacity = 0;
    if (st === 'block') {
      activeAuraMat.opacity = 0.42 + Math.sin(t * 20) * 0.12;
      guardWardMat.opacity = 0.25 + Math.sin(t * 16) * 0.08;
      guardWard.rotation.z = t * 2.5;
    } else if (st === 'slash' || st === 'breakfree') {
      activeAuraMat.opacity = st === 'breakfree' ? 0.85 : 0.58;
      guardWardMat.opacity = 0;
    } else {
      activeAuraMat.opacity = S.sword ? (useDweller ? 0.18 : 0.08) : 0;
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
      const sprintBoostPose = S.A.isSprinting ? 1.24 : 1;
      const amp = S.lock ? 1 : clamp(spd / 4.2, 0.45, 1.22);
      const p = S.lock ? t * 12 : S.A.walkPhase;
      const s2 = Math.sin(p) * amp;
      const c2 = Math.cos(p) * amp;
      legLRx = s2 * 0.92;
      legRRx = -s2 * 0.92;
      sLRx = Math.max(0, -Math.sin(p + 0.9)) * 1.25 * amp + 0.12;
      sRRx = Math.max(0, Math.sin(p + 0.9)) * 1.25 * amp + 0.12;
      armLRx = -s2 * 0.9 * sprintBoostPose;
      armLRz = 0.14;
      fLRx = -1.28;
      if (S.sword) {
        // Iconic Asta anime sprint: resting the Demon-Slayer / Demon-Dweller over his right shoulder
        armRRx = -1.06 + s2 * 0.12;
        armRRy = -0.16;
        armRRz = -0.22;
        fRRx = -1.56;
        fRRy = 0.12;
      } else {
        armRRx = s2 * 0.9 * sprintBoostPose;
        armRRz = -0.13;
        fRRx = -1.3;
      }
      hipsY = 0.94 + Math.abs(c2) * (S.A.isSprinting ? 0.08 : 0.065);
      hipsRx = (S.A.isSprinting ? 0.28 : 0.18) * amp;
      hipsRy = s2 * 0.12;
      hipsRz = 0;
      headRx = (S.A.isSprinting ? -0.22 : -0.14) * amp;
      headRy = -s2 * 0.08;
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
    const isCasting =
      (S.chapter === 1 && chainSys.chains.some((h) => h.state < 2)) || S.t - S.E.castTime < 0.75;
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
    progression.record('cleaveBreaks');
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
    showSpellShout('Asta', 'Anti-Magic', 'Sword Cleave Break!', '#c81e36', true);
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
    const canCancelSlash = S.A.st === 'slash' && S.A.t > 0.25;
    if (!(S.A.st === 'idle' || S.A.st === 'run' || S.A.st === 'block' || canCancelSlash)) return;
    S.A.combo = S.t - S.A.lastSlash < 1.05 ? (S.A.combo + 1) % 3 : 0;
    S.A.lastSlash = S.t;
    S.A.st = 'slash';
    S.A.t = 0;
    S.A.hitDealt = false;
    sound.sfx(S.surgeTimer > 0 ? 255 : 310, 0.08, 'triangle');
  };

  const performWave = () => {
    if (paused || contextLost || S.lock || !S.sword) return;
    if (S.antiMagic >= 100 && S.surgeTimer <= 0) {
      S.surgeTimer = 7.5;
      S.antiMagic = 0;
      S.waveCd = 0.65;
      S.A.hp = Math.min(100, S.A.hp + 15);
      S.invuln = Math.max(S.invuln, 0.55);
      S.freeze = 0.08;
      S.shake = 0.55;
      triggerFlash('#ff2a4d');
      showParryBanner('BLACK ASTA SURGE!');
      showSpellShout('Asta', 'Anti-Magic', 'Black Asta Surge!', '#c81e36', true);
      spawnRing(S.A.z, 1.2, -S.A.x, 0xff2a4d);
      spawnBurst(S.A.z, 1.3, -S.A.x, 0xff4a6a, 40);
      sound.sfxDispel();
      sound.sfx(115, 0.28, 'sawtooth', 0.09);
      spawnAntiMagicWave(true);
      speedLinesActive = true;
      window.setTimeout(() => {
        speedLinesActive = false;
        emitHud();
      }, 240);
      emitHud();
      return;
    }
    if (S.waveCd > 0) return;
    const isDweller = demonDwellerUnlocked && equippedSword === 'dweller';
    const waveCost = isDweller ? 20 : 25;
    if (S.antiMagic < waveCost) {
      showHint(`Charge Anti-Magic by slashing, parrying, or dodging (need ${waveCost}%)`);
      return;
    }
    S.antiMagic = Math.max(0, S.antiMagic - waveCost);
    S.waveCd = (isDweller ? 0.9 : 1.15) * progression.getPerks().waveCdMult;
    progression.record('waves');
    if (progression.getPerks().twinWave) {
      window.setTimeout(() => {
        if (!S.started || S.lock || paused) return;
        spawnAntiMagicWave(false);
        spawnRing(S.A.z, 1.0, -S.A.x, 0xff2a4d);
        showSpellShout('Asta', 'Anti-Magic', 'Twin Wave: Echoing Black Slash!', '#c81e36', true);
      }, 170);
    }
    S.A.combo = 2;
    S.A.lastSlash = S.t;
    S.A.st = 'slash';
    S.A.t = 0.08;
    S.A.hitDealt = true;
    spawnSlashTrail();
    spawnAntiMagicWave(S.surgeTimer > 0);
    spawnRing(S.A.z, 1.15, -S.A.x, 0xff2a4d);
    sound.sfx(145, 0.18, 'sawtooth', 0.09);
    sound.sfxDispel();
    S.shake = Math.max(S.shake, 0.3);
    showParryBanner('ANTI-MAGIC SLASH!');
    showSpellShout(
      'Asta',
      'Anti-Magic',
      isDweller ? 'Demon-Dweller: Absorbed Slash!' : 'Demon-Slayer: Black Slash!',
      isDweller ? '#3de2ff' : '#c81e36',
      true,
    );
    emitHud();
  };

  const performDashStrike = () => {
    if (paused || contextLost || S.lock || !S.sword || S.dashStrikeCd > 0) return;
    if (S.bindTimer > 0) {
      performSwordBreakFree();
      return;
    }
    S.dashStrikeCd = progression.getPerks().dashCd;
    progression.record('dashes');
    S.dashStrikeTimer = 0.24;
    S.dashStrikeHit = false;
    S.A.st = 'slash';
    S.A.t = 0.05;
    S.A.hitDealt = true;
    S.invuln = Math.max(S.invuln, 0.38);
    if (S.exploreMode === 'none' && S.E.visible && S.E.st !== 'down') {
      const realTx = S.drillMode === 'noelleBubble' ? -CNoelle.root.position.z : S.E.x;
      const tz = S.drillMode === 'noelleBubble' ? CNoelle.root.position.x : S.E.z;
      const d = Math.hypot(realTx - S.A.x, tz - S.A.z) || 1;
      S.A.dx = (realTx - S.A.x) / d;
      S.A.dz = (tz - S.A.z) / d;
    } else {
      S.A.dx = -Math.cos(S.A.ry);
      S.A.dz = Math.sin(S.A.ry);
    }
    spawnRing(S.A.z, 1.1, -S.A.x, 0xffd166);
    spawnSlashTrail();
    sound.sfx(160, 0.16, 'sawtooth', 0.085);
    const isDwellerDash = demonDwellerUnlocked && equippedSword === 'dweller';
    showSpellShout(
      'Asta',
      'Anti-Magic',
      isDwellerDash ? 'Demon-Dweller Rush!' : 'Bull Thrust!',
      isDwellerDash ? '#3de2ff' : '#c9a252',
      true,
    );
    speedLinesActive = true;
    window.setTimeout(() => {
      speedLinesActive = false;
      emitHud();
    }, 180);
    emitHud();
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
    const canCancel = S.A.st === 'slash' && S.A.t > 0.2;
    if (!(S.A.st === 'idle' || S.A.st === 'run' || S.A.st === 'block' || canCancel)) return;
    if (S.exploreMode !== 'none') {
      const sign = dn() && !up() ? -1 : 1;
      S.A.dx = -Math.cos(S.A.ry) * sign;
      S.A.dz = Math.sin(S.A.ry) * sign;
    } else {
      S.A.dx = (up() ? 1 : 0) - (dn() ? 1 : 0);
      S.A.dz = (rt() ? 1 : 0) - (lt() ? 1 : 0);
      if (!S.A.dx && !S.A.dz) S.A.dx = -1;
      const dlen = Math.hypot(S.A.dx, S.A.dz) || 1;
      S.A.dx /= dlen;
      S.A.dz /= dlen;
    }
    S.A.st = 'dodge';
    S.A.t = 0;
    S.invuln = 0.48;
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
    const canCancel = S.A.st === 'slash' && S.A.t > 0.24;
    if (active && !S.lock && S.sword && (S.A.st === 'idle' || S.A.st === 'run' || canCancel) && S.A.guardStamina > 8) {
      S.A.st = 'block';
      S.A.blockTime = 0;
    }
    emitHud();
  };

  const setSprinting = (active: boolean) => {
    sprintInputHeld = active;
    if (!active) S.A.isSprinting = false;
  };

  const setPaused = (nextPaused: boolean) => {
    if (!S.started || endingState) return;
    paused = nextPaused;
    if (paused) {
      blockInputHeld = false;
      sprintInputHeld = false;
      S.A.isSprinting = false;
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

    if (choiceState && ['1', '2', '3', '4'].includes(k)) {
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
    if (k === 'e' && S.exploreMode !== 'none' && !S.lock && !isTalkingNpc && nearestNpc) {
      void performTalk();
      return;
    }
    if (k === 'enter' || k === 'j' || k === 'z') {
      performAttack();
    }
    if (k === 'f' || k === 'k' || k === 'x') {
      setBlockActive(true);
    }
    if (k === 'shift') {
      sprintInputHeld = true;
    }
    if (k === ' ') {
      performDodge();
    }
    if (k === 'q') {
      performWave();
    }
    if (k === 'r') {
      performDashStrike();
    }
    if ((k === 'v' || k === 'tab') && S.started && S.sword && !S.lock) {
      switchSword();
    }
  };

  const performTalk = async () => {
    if (paused || contextLost || isTalkingNpc || S.exploreMode === 'none' || S.lock || !nearestNpc) return;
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

    // Special interactive world-transition doors inside Black Bulls Mansion
    if (npc.id === -901) {
      try {
        world.setBullsExterior(false);
        S.roamPlace = 'bullsHall';
        S.sceneLabel = 'Black Bulls Mansion · Great Hall';
        S.A.x = -8.2;
        S.A.z = 0;
        S.A.ry = Math.PI;
        CYa.root.visible = true;
        CYa.root.position.set(0.2, 0, -4.8);
        CMagna.root.visible = true;
        CMagna.root.position.set(2.4, 0, 1.6);
        CNoelle.root.visible = true;
        CNoelle.root.position.set(-4.6, 0, -0.8);
        CLuck.root.visible = true;
        CLuck.root.position.set(-6.2, 0, -4.8);
        CVanessa.root.visible = true;
        CVanessa.root.position.set(6.4, 0, -4.0);
        CFinral.root.visible = true;
        CFinral.root.position.set(3.8, 0, -5.2);
        applySceneAtmosphere('bulls');
        setShot('follow', true);
      } finally {
        isTalkingNpc = false;
        S.lock = false;
        emitHud();
      }
      return;
    }
    if (npc.id === -902) {
      try {
        world.setBullsExterior(true);
        S.roamPlace = 'bulls';
        S.sceneLabel = 'Black Bulls Mansion · Courtyard';
        S.A.x = 5.5;
        S.A.z = 0;
        S.A.ry = 0;
        CYa.root.visible = true;
        CYa.root.position.set(2.2, 0, -2.4);
        CMagna.root.visible = true;
        CMagna.root.position.set(-3.8, 0, -1.5);
        CNoelle.root.visible = true;
        CNoelle.root.position.set(-5.8, 0, 1.8);
        CLuck.root.visible = true;
        CLuck.root.position.set(6.2, 0, 1.2);
        CVanessa.root.visible = true;
        CVanessa.root.position.set(4.5, 0, -4.6);
        CFinral.root.visible = true;
        CFinral.root.position.set(4.2, 0, 2.2);
        scene.background = new THREE.Color(0x5d7ba3);
        sceneFog.color.setHex(0x7c97ba);
        sceneFog.near = 72;
        sceneFog.far = 215;
        setShot('follow', true);
      } finally {
        isTalkingNpc = false;
        S.lock = false;
        emitHud();
      }
      return;
    }

    const aimRy = Math.atan2(npc.x - S.A.z, npc.z - -S.A.x);
    S.A.ry = aimRy;
    if (npc.id >= 0 && S.exploreMode === 'capital') {
      world.setTalkingCitizen(npc.id, S.A.z, -S.A.x);
    } else if (npc.id === -1 && CY.root.visible) {
      CY.root.rotation.y = Math.atan2(S.A.z - CY.root.position.x, -S.A.x - CY.root.position.z);
    }
    emitHud();

    try {
      const ctx = getDialogueContext();
      const before = perception.getStatus(npc);
      const opening = buildOpeningLine(npc, before.tier, before.timesTalked, ctx, before.lastTone);
      await say(npc.name, opening, 6000, runId, {
        role: npc.role,
        perceptionTier: before.tier,
        perceptionColor: before.color,
      });

      assertRun(runId);
      const choices = buildNpcChoices(npc, before.tier, ctx, before.lastTone);
      const pickedIdx = await presentChoice(
        `Reply to ${npc.name}`,
        choices.map((c) => ({ label: c.label, tag: c.tag })),
        false,
        runId,
        `${npc.role} · Perception: ${before.tier} (${before.trust >= 0 ? '+' : ''}${before.trust})`,
      );
      const picked = choices[pickedIdx] ?? choices[0];
      const deltaRes = perception.applyDelta(npc, picked.delta, picked.globalDelta, picked.tone);
      persistProgress(false);
      const shiftedTier = deltaRes.afterTier;
      const tierMsg =
        deltaRes.beforeTier !== shiftedTier
          ? `${deltaRes.delta >= 0 ? '+' : ''}${deltaRes.delta} · ${deltaRes.beforeTier} → ${shiftedTier}`
          : `${deltaRes.delta >= 0 ? '+' : ''}${deltaRes.delta} Perception`;
      sound.sfx(deltaRes.delta >= 0 ? 640 : 210, 0.14, deltaRes.delta >= 0 ? 'triangle' : 'sawtooth', 0.06);

      assertRun(runId);
      await say(npc.name, picked.reply, 6200, runId, {
        role: npc.role,
        perceptionTier: shiftedTier,
        perceptionColor: getPerceptionColor(shiftedTier),
        perceptionDelta: tierMsg,
      });

      // Second interactive follow-up round (ask how they view you, get directions, or leave)
      assertRun(runId);
      const followUps = buildFollowUpChoices(npc, shiftedTier, ctx);
      const fIdx = await presentChoice(
        `Continue talking with ${npc.name}`,
        followUps.map((f) => ({ label: f.label, tag: f.tag })),
        false,
        runId,
        `${npc.role} · Perception: ${shiftedTier} (${deltaRes.trust >= 0 ? '+' : ''}${deltaRes.trust})`,
      );
      const fPick = followUps[fIdx];
      if (fPick && fPick.reply) {
        if (fPick.delta !== 0) {
          perception.applyDelta(npc, fPick.delta, 0);
          persistProgress(false);
        }
        const cur = perception.getStatus(npc);
        assertRun(runId);
        await say(npc.name, fPick.reply, 5800, runId, {
          role: npc.role,
          perceptionTier: cur.tier,
          perceptionColor: cur.color,
          perceptionDelta: fPick.delta > 0 ? `+${fPick.delta} Perception` : undefined,
        });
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
      if ((S.exploreMode as 'none' | 'capital' | 'roam') !== 'none' && runId === activeRunId) {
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
    if (k === 'shift') {
      setSprinting(false);
    }
  };

  // ========== STORY FLOWS ==========
  const resetCombatActors = () => {
    if (titleSwitchTimer !== null) {
      window.clearTimeout(titleSwitchTimer);
      titleSwitchTimer = null;
    }
    titleLocationFade = false;
    titleAutoTimer = 0;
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
    S.roamGoal = null;
    nearestNpc = null;
    isTalkingNpc = false;
    sprintInputHeld = false;
    world.setTalkingCitizen(null);
    S.A.hp = 100;
    S.A.guardStamina = 100;
    S.A.sprintStamina = 100;
    S.A.isSprinting = false;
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
    S.antiMagic = 35;
    S.surgeTimer = 0;
    S.dashStrikeCd = 0;
    S.dashStrikeTimer = 0;
    S.dashStrikeHit = false;
    S.waveCd = 0;
    S.hitStreak = 0;
    S.hitStreakTimer = 0;
    astaSurgeAura.visible = false;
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
    ch3Cast.forEach((c) => (c.root.visible = false));
    ch4Cast.forEach((c) => (c.root.visible = false));
    world.spatialPortal.visible = false;
    world.seaDragonDome.visible = false;
    world.heathIceSpireGroup.visible = false;
    world.marsCrystalSpikes.visible = false;
    world.dungeonVaultSword.visible = false;
    world.setBullsExterior(false);
    noelleBubbleGroup.visible = false;
    CNoelle.root.position.y = 0;
    S.heathPhase = 0;
    S.marsPhase = 0;
    S.demonDwellerAwakened = false;
    S.saussyMistCleared = false;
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
    if (spellShoutTimer !== null) {
      clearTimeout(spellShoutTimer);
      spellShoutTimer = null;
    }
    spellShoutState = null;
  };

  const runChapter1 = async () => {
    const runId = ++activeRunId;
    clearStoryUi();
    try {
      S.started = true;
      S.chapter = 1;
      S.sceneName = 'hage';
      S.sceneLabel = 'Hage Village · Grimoire Tower';
      persistProgress(false, { roamPlace: null });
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
    await beat('church', 'Nash', 'Face it, Asta! You’re fifteen and you still can’t cast a single spark. How are you gonna beat the nobles?');
    await beat('church', 'Sister Lily', 'Now, Nash—be kind. Asta works harder than anyone in Hage Village. I believe in both of you.');
    await beat('church', 'Father Orsi', 'Fifteen years ago, you two were left on this church doorstep on the very same night. Hurry to the Grimoire Tower before the ceremony begins!');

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
    await beat('yunoF', 'Tower Master', 'A Four-Leaf Clover Grimoire! Three leaves hold faith, hope, and love—and within the fourth dwells good luck! The same legend the First Wizard King carried!');
    ceremonyGroup.visible = false;
    yunoFourLeafGrim.visible = false;

    await beat('faceAsta', 'Tower Master', 'Asta... Not a single grimoire answered your call. Try again next year.');
    await beat('faceAsta', 'Crowd', 'Ha ha ha! Not a drop of mana, and not even a grimoire!');
    await beat('faceAsta', 'Asta', 'Don’t laugh! I’m not giving up! I’ll become the Wizard King anyway!');
    await beat('yunoF', 'Yuno', 'Ignore them, Asta. You said it yourself—we’re rivals. I’ll be waiting.');

    // Canon Ep. 1 beat: Asta leaves to train on his own, then hears chains crashing & Yuno's voice from behind the tower!
    assertRun(runId);
    TowerMaster.root.visible = false;
    CY.root.visible = false;
    applySceneAtmosphere('hage', 'church');
    S.sceneLabel = 'Hage Village · Training Outskirts';
    S.A.x = -2.2;
    S.A.z = 0.0;
    S.A.ry = 0.25;
    S.A.st = 'idle';
    S.sword = false;
    triggerFlash('#fff7e6');
    setShot('church');
    await cap('Later that afternoon…', 1800);
    S.A.st = 'kneel';
    await beat('church', 'Asta', 'Nine hundred ninety-eight… nine hundred ninety-nine… ONE THOUSAND!!');
    S.A.st = 'idle';
    await beat('faceAsta', 'Asta', 'Even if no grimoire picked me… even if they all laugh… I’m NOT quitting!! I’ll build muscle until I can take on anybody!!');
    // Sharp metallic chain echo from behind the Grimoire Tower interrupts his training!
    sound.sfxSwordClang(false);
    sound.sfx(120, 0.36, 'sawtooth', 0.08);
    S.shake = 0.22;
    spawnRing(0.8, 1.35, -0.4, 0x9d63d4);
    await sleep(380);
    await beat('faceAsta', 'Asta', 'Whoa—what was that crashing sound?! Wait… was that YUNO yelling behind the Grimoire Tower?!');
    S.A.st = 'run';
    S.A.ry = Math.PI;
    await beat('church', 'Asta', 'Hang on, Yuno!! I’m coming!!');
    await tween(650, (k) => {
      S.A.x = lerp(-2.2, 4.8, ease(k));
    });
    S.A.st = 'idle';
    S.A.x = -5;
    S.A.z = 0;
    CY.root.visible = true;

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
    await say('Revchi', 'A magicless brat? I was kicked out of the Purple Orcas for less than this—hand over that four-leaf grimoire and crawl home.', 3100);
    await say('Revchi', 'In this kingdom, mana is everything. Nobles sit on silk while orphans like you rot in the Forsaken Realm!', 3100);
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
    showSpellShout('Revchi', 'Chain Magic', 'Iron Bind Serpent!', '#9d63d4');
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
    await beat('fbAsta', 'Young Asta', 'Even if I have no magic, I’ll protect everyone at the church! Just watch!');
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
    storyFlags.ch1_tone = tones.name.toLowerCase();
    persistProgress(false);
    if (c === 1) S.dmgMult = 1.35;
    if (c === 2) S.spdMult = 1.25;

    setShot('faceAsta');
    if (tones.line) await say('Asta', tones.line, 2100);
    else await sleep(800);

    await revealFiveLeafGrimoire();

    setShot('faceRev');
    await say('Revchi', 'A five-leaf clover?! What is that massive black sword?!', 2400);
    await say('Revchi', 'No… the legends say faith, hope, and love dwell in the first three leaves… good luck in the fourth… and within the fifth—resides a devil!', 3200);

    setCine(false);
    setShot('follow', false);
    S.phase = 3;
    S.lock = false;
    S.chainCd = 1.1;
    showHint('Enter / Click slashes & cuts chains! Hold F / Right-Click to Block & Parry with your sword!');

    await until(() => S.E.hp <= 52);

    // Mid-fight Anime Beat: Revchi loses his cool & Asta roars his vow!
    S.lock = true;
    chainSys.clearAll();
    S.bindTimer = 0;
    setCine(true);
    spawnRing(S.E.z, 1.35, -S.E.x, 0x9d63d4);
    spawnBurst(S.E.z, 1.5, -S.E.x, 0x9d63d4, 34);
    sound.sfx(140, 0.25, 'sawtooth', 0.08);
    await beat('faceRev', 'Revchi', 'Insolent little brat!! You have zero mana—why won’t my chains break you?! Dance of Iron Snakes—FULL OUTPUT!!');
    spawnRing(S.A.z, 1.2, -S.A.x, 0xff2a4d);
    spawnBurst(S.A.z, 1.35, -S.A.x, 0xff5a7a, 36);
    sound.sfxSwordClang(true);
    triggerFlash('#ffdce4');
    await beat('faceAsta', 'Asta', 'I’m not giving up! Even without magic—MY MAGIC IS NEVER GIVING UP!!');
    S.A.hp = Math.min(100, S.A.hp + 20);
    S.lock = false;
    S.chainCd = 0.7;
    setCine(false);
    setShot('follow', false);
    showHint('Revchi is enraged! Cleave his final chain barrage and finish him!');

    await until(() => S.E.hp <= 0);

    progression.recordFightWon();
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
    await beat('yunoF', 'Yuno', 'And Asta… keep holding onto that strange grimoire. Something about it isn’t ordinary.');
    await beat('yunoF', 'Yuno', 'And don’t forget our promise—we’re going to make Father Orsi, Sister Lily, and everyone in Hage proud.');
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
    persistProgress(true, { completedChapter: 1, unlockNext: 2, roamPlace: null });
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
      persistProgress(false, { roamPlace: null });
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
    S.dmgMult = 1.15;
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

    await until(() => S.E.hp <= 52);

    S.drillMode = 'none';
    magicBolts.forEach((b) => scene.remove(b.mesh));
    magicBolts.length = 0;
    S.lock = true;
    setCine(true);
    spawnRing(S.E.z, 1.35, -S.E.x, 0x4ce6a6);
    sound.sfx(420, 0.22, 'triangle', 0.07);
    await beat('duo', 'Yuno', 'Not bad, Asta. You’re reading my wind faster than I expected… Now try handling a real gale!');
    await beat('asta2', 'Asta', 'Heh! I’ve been waiting for you to get serious, Yuno! Bring it on!');
    S.drillMode = 'yuno';
    S.drillCd = 0.45;
    S.lock = false;
    setCine(false);
    setShot('follow', false);
    showHint('Yuno steps up the pace! Reflect his Wind Blades back at him!');

    await until(() => S.E.hp <= 0);

    progression.recordFightWon();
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
    await beat('church', 'Nash', 'W-Whoa… he sliced Yuno’s magic clean in half! Maybe you really aren’t normal, Asta.');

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
    await beat('dinnerFamily', 'Father Orsi', 'More roasted nomotatoes! Look at you two—barely fit through the church doors anymore! *sniff*');
    await beat('dinner', 'Nash', 'Orphans and peasants never beat nobles. You will get crushed.');
    await beat('dinnerBoys', 'Asta', 'Where you are born does not decide how far you go. Watch me.');
    await beat('dinner', 'Nash', '…Just don’t go losing on the first day, you idiots. Come back with a squad robe!');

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
    await beat('asta2', 'Asta', 'Look up at that giant demon skull, Yuno! That’s where the First Wizard King stood—one day I’m coming back wearing that cloak!');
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
    await beat('camp', 'Yuno', '…Remember the promise under the snow. Neither of us is losing to a noble tomorrow.');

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
    showHint('WASD to explore · E to talk · Follow golden arrows ↑');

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
    await beat('yunoF', 'Yuno', 'They flock to people with no mana. No wonder you look like a moving birdcage.');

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
    S.E.st = 'idle';
    S.E.t = 0;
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
    storyFlags.ch2_style = ['rush', 'counter', 'showy'][c];
    persistProgress(false);
    await beat(
      'asta2',
      'Asta',
      ['No tricks. Straight at him!', 'He casts first. I block or cut it, then strike!', 'Watch this, everyone!'][c],
    );

    setCine(false);
    setShot('follow', false);
    S.phase = 2;
    S.lock = false;
    S.dmgMult = 1.15;
    S.lizardSpeed = c === 1 ? 0.82 : 0.96;
    S.lizardsOn = true;
    S.lizardCd = 0.65;
    bronzeSphere.position.set(S.E.z, 1.4, -S.E.x);
    bronzeSphere.visible = true;
    S.E.castTime = S.t;
    showHint('Slash (Enter / Click) or Block (F / Right-Click) Sekke’s bronze attacks, then shatter his sphere!');

    await until(() => S.E.hp <= 52);

    // Mid-fight Anime Beat: Sekke panics when Asta shrugs off his bronze magic!
    S.lock = true;
    S.lizardsOn = false;
    magicBolts.forEach((b) => scene.remove(b.mesh));
    magicBolts.length = 0;
    setCine(true);
    spawnRing(S.E.z, 1.3, -S.E.x, 0xc9833d);
    sound.sfx(230, 0.24, 'sawtooth', 0.075);
    await beat('duel', 'Sekke', 'W-What the—?! That rusty hunk of metal just chewed straight through my flawless defense?! B-Bah-ha… stop messing around, peasant!');
    await beat('asta2', 'Asta', 'I’m not gonna be a stepping stone for anybody! Here comes everything I trained for!!');
    S.E.title = 'Bronze Magic · Panicked';
    S.lizardSpeed = c === 1 ? 0.96 : 1.14;
    S.lizardsOn = true;
    S.lizardCd = 0.55;
    S.lock = false;
    setCine(false);
    setShot('follow', false);
    showHint('Sekke is panicking! Cut through his Magnum Cannonball volley and win the match!');

    await until(() => S.E.hp <= 0);

    progression.recordFightWon();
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
    S.E.st = 'idle';
    S.E.t = 0;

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
    spawnRing(-2.6, 1.5, -1, 0xb070ff);
    spawnBurst(-2.6, 1.6, -1, 0xb070ff, 34);
    sound.sfx(280, 0.25, 'sawtooth', 0.08);
    await sleep(1100);

    // Clash 1: Yuno brushes aside Salim's opening volley effortlessly
    spawnRing(1.2, 1.4, -1, 0x72f2b0);
    spawnBurst(0.2, 1.4, -1, 0xb070ff, 36);
    sound.sfxDispel();
    S.shake = 0.28;
    await beat('side', 'Salim', 'What?! My noble magic dispersed like dust?! Impossible—take THIS!!');
    S.salimCastTime = S.t;
    spawnRing(-2.6, 1.5, -1, 0xc880ff);
    spawnBurst(-2.6, 1.6, -1, 0xc880ff, 44);
    sound.sfx(240, 0.28, 'sawtooth', 0.09);
    await sleep(900);

    // Yuno unleashes Towering Tornado!
    showSpellShout('Yuno', 'Wind Creation Magic', 'Towering Tornado!', '#4ce6a6');
    S.yunoCastTime = S.t;
    CY.armR.rotation.x = -1.6;
    await sleep(950);
    triggerFlash('#ffffff');
    spawnRing(2.6, 1.2, -1, 0x9fe8b0);
    spawnRing(1.2, 1.5, -1, 0x7fe8ff);
    spawnRing(0, 1.8, -1, 0x9fe8b0);
    spawnBurst(0, 1.5, -1, 0x9fe8b0, 74);
    sound.sfx(300, 0.34, 'sawtooth', 0.1);
    S.shake = 0.62;
    await tween(1250, (k) => {
      CS.root.position.x = lerp(-2.6, -11.5, ease(k));
      CS.root.position.y = Math.sin(k * 3.14) * 2.8;
      CS.root.rotation.z = k * 3.2;
    });
    CY.armR.rotation.x = 0;
    CS.root.visible = false;
    CA.root.visible = true;
    await beat('balc', 'William', 'Not a single scratch… even the proud nobles of House Hapshass could not stand against that gale.');
    await beat('capF', 'Yami', 'Heh. Both of those Forsaken Realm kids are monsters. This exam just got interesting.');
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
    storyFlags.ch2_vow = ['vow', 'defiance', 'silence'][v];
    persistProgress(false);
    await beat('yamiF', 'Yami', 'I don’t care if you’re a peasant or have zero mana. If you want to stand on my turf, surpass your limits right here, right now!');
    await beat('yamiF', 'Yami', 'All talk is cheap, kid. Survive my Dark Magic slash if you want into the Black Bulls!');

    // Interactive Captain Yami Dark Magic Reflex Test!
    S.drillMode = 'yami';
    S.drillCd = 0.45;
    S.phase = 4;
    S.dmgMult = 1.2;
    S.E.name = 'YAMI SUKEHIRO';
    S.E.title = 'Dark Magic Test';
    S.E.hp = 100;
    S.E.st = 'idle';
    S.E.t = 0;
    S.E.x = 5.8;
    S.E.z = 0;
    S.E.zt = 0;
    S.E.visible = true;
    S.A.x = -4.8;
    S.A.z = 0;
    S.A.ry = Math.PI;
    S.A.bodyRy = Math.PI;
    S.lock = false;
    setCine(false);
    setShot('follow', false);
    showHint('Block (F / R-Click), Slash (Enter / Click), or Dodge Yami’s Dark Magic waves!');

    await until(() => S.E.hp <= 52);

    // Mid-test Anime Beat: Yami turns up the pressure!
    S.drillMode = 'none';
    magicBolts.forEach((b) => scene.remove(b.mesh));
    magicBolts.length = 0;
    S.lock = true;
    setCine(true);
    spawnRing(S.E.z, 1.4, -S.E.x, 0x8a4cff);
    sound.sfx(95, 0.3, 'sawtooth', 0.085);
    await beat('yamiF', 'Yami', 'Hah! Still standing, little loudmouth? Don’t drop your sword now—I’m turning up the heat! Surpass your limits right here!');
    await beat('asta2', 'Asta', 'I’m never dropping this sword! Come at me, Captain!!');
    S.E.title = 'Dark Cloaked · Pressure';
    S.drillMode = 'yami';
    S.drillCd = 0.42;
    S.lock = false;
    setCine(false);
    setShot('follow', false);
    showHint('Yami gets serious! Reflect or dodge his Dark Cloaked Dimension Slashes!');

    await until(() => S.E.hp <= 0);

    progression.recordFightWon();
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
      canContinueChapter3: true,
    };
    persistProgress(true, { completedChapter: 2, unlockNext: 3, roamPlace: null });
    emitHud();
    } catch (err) {
      if ((err as Error)?.message !== RUN_ABORTED) throw err;
    }
  };

  const spawnAstaHipGrimoire = () => {
    if (S.fiveLeafGrimoire) {
      scene.remove(S.fiveLeafGrimoire);
      S.fiveLeafGrimoire = null;
    }
    const { group: g } = buildAnimeGrimoire({
      coverColor: 0xffffff,
      coverMap: fiveLeafFrontTex,
      backCoverMap: fiveLeafBackTex,
      hideTrimFrame: true,
      hideEmblems: true,
      cloverLeaves: 5,
      emblemColor: 0x110b0e,
      emblemRimColor: 0xc81e36,
      metalColor: 0x26171b,
      sigilVariant: 'antimagic',
      sigilStroke: '#e62e49',
      sigilInner: '#ffd166',
      scale: 0.42,
    });
    g.position.set(S.A.z + 0.7, 1.15, -S.A.x - 0.4);
    scene.add(g);
    S.fiveLeafGrimoire = g;
    grimoireGlow.intensity = 0.65;
  };

  const runChapter3 = async () => {
    const runId = ++activeRunId;
    clearStoryUi();
    try {
      S.started = true;
      S.chapter = 3;
      S.sceneName = 'bulls';
      S.sceneLabel = 'Black Bulls Hideout';
      persistProgress(false, { roamPlace: null });
      S.ch2Active = false;
      S.mirSekke = false;
      S.yunoCaptive = false;
      S.sword = true;
      S.phase = 0;
      S.dmgMult = 1;
      S.spdMult = 1;
      S.lock = true;
      resetCombatActors();

      // Hide earlier-chapter cast
      CE.root.visible = false;
      CY.root.visible = false;
      CN.root.visible = false;
      CS.root.visible = false;
      Orsi.root.visible = Nash.root.visible = Lily.root.visible = false;
      TowerMaster.root.visible = false;
      CAP.forEach((c) => (c.m.root.visible = false));

      // Place Asta & the Black Bulls squad in the hideout hall
      S.A.x = -3.8;
      S.A.z = -1.6;
      S.A.ry = Math.PI - 0.25;
      astaBlackBullCloak.visible = true;
      spawnAstaHipGrimoire();

      CYa.root.visible = true;
      CYa.root.position.set(0.2, 0, -4.8);
      CYa.root.rotation.y = -0.1;
      sitPose(CYa, false);

      CMagna.root.visible = true;
      CMagna.root.position.set(2.4, 0, 1.6);
      CMagna.root.rotation.y = -2.25;

      CNoelle.root.visible = true;
      CNoelle.root.position.set(-4.6, 0, -0.8);
      CNoelle.root.rotation.y = 0.9;

      CLuck.root.visible = true;
      CLuck.root.position.set(-6.2, 0, -4.8);
      CLuck.root.rotation.y = 0.65;

      CVanessa.root.visible = true;
      CVanessa.root.position.set(6.4, 0, -4.0);
      CVanessa.root.rotation.y = -0.8;

      CFinral.root.visible = true;
      CFinral.root.position.set(3.8, 0, -5.2);
      CFinral.root.rotation.y = -0.45;

      applySceneAtmosphere('bulls');
      setCine(true);

      // Iconic Exterior Reveal of the Chaotic Black Bulls Fortress with Asta & Yami outside!
      world.setBullsExterior(true);
      scene.background = new THREE.Color(0x5d7ba3);
      sceneFog.color.setHex(0x7c97ba);
      sceneFog.near = 42;
      sceneFog.far = 165;
      CA.root.visible = true;
      CYa.root.visible = true;
      CMagna.root.visible = CNoelle.root.visible = CLuck.root.visible = CVanessa.root.visible = CFinral.root.visible = false;
      S.A.x = -1.2;
      S.A.z = -1.5;
      S.A.ry = Math.PI - 0.15;
      CYa.root.position.set(1.6, 0, -1.8);
      CYa.root.rotation.y = -0.35;
      if (S.fiveLeafGrimoire) S.fiveLeafGrimoire.visible = true;
      setShot('bullsExtWide');
      await cap('Chapter 3: The Black Bulls Hideout', 3200);
      await beat('bullsExtWide', 'Yami', 'Here it is, kid—the Black Bulls base. Looks crooked because we break it every week.');

      // Step inside the cozy, chaotic Black Bulls Tavern Common Room!
      world.setBullsExterior(false);
      applySceneAtmosphere('bulls');
      S.A.x = -3.8;
      S.A.z = -1.6;
      S.A.ry = Math.PI - 0.25;
      CYa.root.position.set(0.2, 0, -4.8);
      CYa.root.rotation.y = -0.1;
      CA.root.visible = true;
      CYa.root.visible = CMagna.root.visible = CNoelle.root.visible = CLuck.root.visible = CVanessa.root.visible = CFinral.root.visible = true;
      setShot('bullsWide');
      await beat('bullsWide', 'Yami', 'This squad is a pile of misfits nobody else wanted—and that’s why we hit harder than anyone. Make yourself at home, and try not to break too many walls.');
      await beat('bullsTable', 'Finral', 'Hiya! I’m Finral, our Spatial Magic guy. Just—please don’t wreck the front door when you leave, okay? I fix it every Tuesday.');
      await beat('bullsTable', 'Vanessa', 'Oh, cute! Another noisy kid joined the squad. Come grab a seat by the fire.');
      await beat('bullsTable', 'Luck', 'Hey, hey! You look strong—do you wanna fight me right now?!');
      await beat('noelleF', 'Noelle', 'Hmph. Another commoner? Don’t expect royalty like me to waste time babysitting you.');
      await beat('magnaF', 'Magna', 'Back off, Luck! I’m his senior! If you want to wear that robe, pass MY baptism—outside!');

      // Brief playable Great Hall roam — walk around & chat with squadmates before stepping outside!
      S.exploreMode = 'roam';
      S.roamPlace = 'bullsHall';
      S.roamGoal = { x: 2.4, z: 1.6, label: 'Talk to Magna or head outside' };
      S.lock = false;
      setCine(false);
      setShot('follow', false);
      showHint('Walk around the Great Hall (WASD + E to chat) · Reach Magna (x=2.4) to head outside!');
      await until(() => Math.hypot(S.A.z - 2.4, -S.A.x - 1.6) < 2.8 || S.A.x < -8.2);
      S.exploreMode = 'none';
      S.roamGoal = null;
      S.lock = true;
      setCine(true);
      hintText = null;
      emitHud();

      const bChoice = await presentChoice(
        'How do you face Magna’s initiation?',
        [
          { label: 'Charge straight in with pure grit', tag: 'Aggressive' },
          { label: 'Hold your guard and deflect every shot', tag: 'Iron Defense' },
          { label: 'Shout your vow to be Wizard King!', tag: 'Squad Spirit' },
        ],
        false,
      );
      const baptismStyle = ['Head-On Rush', 'Iron Parry', 'Wizard King Vow'][bChoice];
      storyFlags.ch3_baptism = ['rush', 'parry', 'vow'][bChoice];
      persistProgress(false);
      S.dmgMult = bChoice === 0 ? 1.45 : bChoice === 2 ? 1.25 : 1.15;

      // Head OUTSIDE to the Black Bulls training yard in front of the crooked fortress!
      world.setBullsExterior(true);
      scene.background = new THREE.Color(0x5d7ba3);
      sceneFog.color.setHex(0x7c97ba);
      sceneFog.near = 42;
      sceneFog.far = 165;
      S.sceneLabel = 'Black Bulls Base · Courtyard';
      CYa.root.position.set(-5.6, 0, -3.4);
      CYa.root.rotation.y = 1.2;
      CLuck.root.position.set(-7.2, 0, -2.2);
      CLuck.root.rotation.y = 1.1;
      CVanessa.root.position.set(6.8, 0, -2.8);
      CVanessa.root.rotation.y = -1.1;
      CFinral.root.position.set(4.6, 0, -3.2);
      CFinral.root.rotation.y = -0.8;
      CNoelle.root.position.set(-3.8, 0, -3.0);
      CNoelle.root.rotation.y = 0.7;
      CMagna.root.position.set(0, 0, -4.6);
      CMagna.root.rotation.y = 0;

      setShot('magnaF');
      await say(
        'Asta',
        [
          'Bring it on, Magna! I’ll smash right through your fireballs!',
          'Hit me with your best shot—I won’t let a single spark pass!',
          'I’m gonna become the Wizard King! Your baptism won’t stop me!',
        ][bChoice],
        2600,
      );
      await beat('magnaF', 'Magna', 'Hah! Good spirit! Eat my Exploding Fireballs!');

      // Interactive Combat 1: Magna Swing's Fireball Baptism OUTSIDE the base (PURE Flame Magic!)
      chainSys.clearAll();
      S.drillMode = 'magna';
      S.drillCd = 0.55;
      S.phase = 5;
      S.E.name = 'MAGNA SWING';
      S.E.title = 'Flame Magic Baptism';
      S.E.hp = 100;
      S.E.st = 'idle';
      S.E.t = 0;
      S.E.x = 5.4;
      S.E.z = 0;
      S.E.zt = 0;
      S.E.visible = true;
      S.A.x = -4.2;
      S.A.z = 0;
      S.lock = false;
      setCine(false);
      setShot('follow', false);
      showHint('Slash (Enter / Click) or Block (F / R-Click) Magna’s Fireballs!');

      await until(() => S.E.hp <= 52);

      // Mid-baptism Anime Beat: Magna grins & busts out Vanishing Fireballs!
      S.drillMode = 'none';
      magicBolts.forEach((b) => scene.remove(b.mesh));
      magicBolts.length = 0;
      S.lock = true;
      setCine(true);
      spawnRing(S.E.z, 1.35, -S.E.x, 0xff6b35);
      spawnBurst(S.E.z, 1.45, -S.E.x, 0xffaa44, 34);
      sound.sfx(220, 0.22, 'sawtooth', 0.08);
      await beat('magnaF', 'Magna', 'OH! You’ve got guts, shrimp! Time to kick this baptism into overdrive—try dodging my Vanishing Fireball Barrage!!');
      await beat('bullsExtWide', 'Luck', 'Hehe! He’s actually pushing Magna back! Let me fight him next!');
      S.E.title = 'Flame Magic · Full Throttle';
      S.drillMode = 'magna';
      S.drillCd = 0.48;
      S.lock = false;
      setCine(false);
      setShot('follow', false);
      showHint('Magna fires blazing barrages! Cleave his flames back at him!');

      await until(() => S.E.hp <= 0);

      progression.recordFightWon();
      S.drillMode = 'none';
      chainSys.clearAll();
      magicBolts.forEach((b) => scene.remove(b.mesh));
      magicBolts.length = 0;
      S.phase = 0;
      S.lock = true;
      S.E.visible = false;
      setCine(true);

      CMagna.root.position.set(2.8, 0, -1.2);
      CMagna.root.rotation.y = -1.5;
      spawnBurst(0, 1.4, 0, 0xff8a32, 34);
      sound.sfxSwordClang(true);
      await beat('magnaF', 'Magna', 'Whoa—you cleaved my Exploding Fireball clean in two! I’m from a tiny village too, kid—if we work our butts off, nobody can look down on us! You’re a real man, Asta!');
      await beat('bullsExtWide', 'Yami', 'Nice work, meathead. Oh—and you’re on boar-hunting duty at Saussy Village. Take the new kids with you.');

      // Noelle Silva trapped INSIDE a massive swirling Water Magic Bubble OUTSIDE the base!
      CNoelle.root.position.set(0, 0.36, -1.8);
      CNoelle.root.rotation.y = 0;
      noelleBubbleGroup.position.set(0, 1.56, -1.8);
      noelleBubbleGroup.visible = true;
      noelleBubbleGroup.scale.setScalar(1);
      S.noelleCastTime = S.t;
      spawnRing(0, 1.55, -1.8, 0x56c8ff);
      spawnBurst(0, 1.55, -1.8, 0x8ae8ff, 36);
      sound.sfx(280, 0.25, 'triangle', 0.08);
      await beat('noelleF', 'Noelle', 'Do not talk down to me! I am royalty—watch my Water Magic!');
      await beat('noelleF', 'Noelle', 'W-Wait… it trapped me inside!! Asta, help—I can’t control it!!');

      // Player-controlled rescue! Run up and cleave Noelle's Water Magic Bubble open!
      S.drillMode = 'noelleBubble';
      S.drillCd = 1.1;
      S.phase = 5;
      S.E.name = 'WATER BUBBLE';
      S.E.title = 'Unstable Surge · Save Noelle!';
      S.E.hp = 100;
      S.E.st = 'idle';
      S.E.t = 0;
      S.E.x = 1.8;
      S.E.z = 0;
      S.E.zt = 0;
      S.E.visible = true;
      S.A.x = -5.2;
      S.A.z = 0;
      S.A.ry = Math.PI;
      S.A.bodyRy = Math.PI;
      S.lock = false;
      setCine(false);
      setShot('follow', false);
      showHint('Run up to Noelle’s Water Bubble and SLASH (Enter / Click) to cut her free!');

      await until(() => S.E.hp <= 0);

      progression.recordFightWon();
      S.drillMode = 'none';
      magicBolts.forEach((b) => scene.remove(b.mesh));
      magicBolts.length = 0;
      S.phase = 0;
      S.lock = true;
      S.E.visible = false;
      noelleBubbleGroup.visible = false;
      CNoelle.root.position.y = 0;
      spawnRing(0, 1.55, -1.8, 0xff4a6a);
      spawnRing(0, 1.55, -1.8, 0x9ef0ff);
      spawnBurst(0, 1.65, -1.8, 0x8ee8ff, 56);
      sound.sfxDispel();
      sound.sfxSwordClang(true);
      triggerFlash('#d9f7ff');
      showParryBanner('NOELLE SAVED!');
      setCine(true);
      await sleep(450);
      await beat('noelleF', 'Noelle', 'Y-You saved me… I mean, it’s not like I needed your help, Bakasta!');
      await beat('noelleF', 'Noelle', '…Wait. You didn’t laugh at me for losing control. Even my own siblings couldn’t stand looking at me…');

      // Finral opens the Spatial Magic Portal right outside the Black Bulls doors!
      world.spatialPortal.visible = true;
      spawnRing(5.4, 2.1, -3.2, 0x62f2ff);
      sound.sfx(460, 0.26, 'sine', 0.075);
      await beat('portalF', 'Finral', 'Spatial Magic ready! Step through—Saussy Village is right on the other side.');
      await sleep(600);

      // ========== ACT 2: SAUSSY VILLAGE & HEATH GRICE (3-STAGE ANIME SHOWDOWN) ==========
      S.sceneName = 'saussy';
      S.sceneLabel = 'Saussy Village · Ice Mist';
      S.saussyMistCleared = false;
      S.heathPhase = 1;
      world.spatialPortal.visible = false;
      world.seaDragonDome.visible = false;
      world.saussyMistGroup.visible = true;
      world.heathIceSpireGroup.visible = true;
      CYa.root.visible = CLuck.root.visible = CVanessa.root.visible = CFinral.root.visible = false;

      CMagna.root.visible = true;
      CMagna.root.position.set(-4.6, 0, -2.6);
      CMagna.root.rotation.y = 1.9;
      CNoelle.root.visible = true;
      CNoelle.root.position.set(-5.8, 0, -4.4);
      CNoelle.root.rotation.y = 1.75;
      Vil1.root.visible = true;
      Vil1.root.position.set(-6.0, 0, -5.6);
      Vil1.root.rotation.y = 1.5;
      Vil2.root.visible = true;
      Vil2.root.position.set(-7.1, 0, -5.0);
      Vil2.root.rotation.y = 1.55;
      CHeath.root.visible = true;
      CHeath.root.position.set(0, 0, -5.6);
      CHeath.root.rotation.y = 0;

      S.A.x = -4.2;
      S.A.z = 0;
      S.A.ry = Math.PI;
      applySceneAtmosphere('saussy');

      setShot('saussyWide');
      await cap('Act 2: The Mist of Saussy Village', 3000);
      await beat('saussyWide', 'Magna', 'Hey—why is the whole village frozen solid in thick mist?! Old Chief Seihi promised me roasted boars… hang on, I smell blood and ice!');
      await beat('domeF', 'Villager', 'P-Please… Magic Knights! Strange men burst through the forest in freezing fog—Chief Seihi stood in front of us to buy time!');
      await beat('heathF', 'Heath Grice', 'Ignorant beasts… your lives hold zero value. It is precisely 4:12 PM—we have forty seconds remaining before my Ice Magic erases this village.');
      await beat('magnaF', 'Magna', 'Shut your mouth, you creep! I’m from a tiny village too—nobody gets to treat Saussy like garbage!!');
      await beat('heathF', 'Heath Grice', 'Ten seconds wasted on barking dogs. Ice Magic: Mist Needle Formation.');

      const hChoice = await presentChoice(
        'Heath Grice corners the villagers!',
        [
          { label: 'Shield the villagers head-on', tag: 'Protector' },
          { label: 'Rush Heath straight through the mist', tag: 'Vanguard' },
          { label: 'Call on Noelle to trust her magic', tag: 'Teamwork' },
        ],
        false,
      );
      const heathChoiceLabel = ['Shielded Villagers', 'Rushed Through Mist', 'Inspired Noelle'][hChoice];
      storyFlags.ch3_heath = ['shield', 'rush', 'team'][hChoice];
      persistProgress(false);
      S.dmgMult = hChoice === 1 ? 1.25 : 1.1;
      await beat(
        'heathF',
        'Asta',
        [
          'Nobody touches these villagers while the Black Bulls are standing here!',
          'Shut up! I’ll shatter every shard of ice you throw at us!',
          'Noelle! Forget doubting yourself—we’ve got your back!',
        ][hChoice],
      );

      // Stage 1: Heath Grice Ice Lance Duel (100% -> 68% HP)
      chainSys.clearAll();
      S.drillMode = 'heath';
      S.drillCd = 0.52;
      S.phase = 6;
      S.E.name = 'HEATH GRICE';
      S.E.title = 'Ice Magic · Mist';
      S.E.hp = 100;
      S.E.st = 'idle';
      S.E.t = 0;
      S.E.x = 5.8;
      S.E.z = 0;
      S.E.zt = 0;
      S.E.visible = true;
      S.A.x = -4.4;
      S.A.z = 0;
      S.lock = false;
      setCine(false);
      setShot('follow', false);
      showHint('Stage 1 · Cleave (Enter / Click) or Parry (F / R-Click) Heath’s Ice Lances!');

      await until(() => S.E.hp <= 68);

      // Stage 2 Anime Beat: Noelle awakens Water Creation Magic: Sea Dragon's Nest!
      S.drillMode = 'none';
      magicBolts.forEach((b) => scene.remove(b.mesh));
      magicBolts.length = 0;
      S.lock = true;
      setCine(true);
      await beat('heathF', 'Heath Grice', 'My schedule slips by nothing. While the fool with the sword plays hero, let us dispose of the crying little girl first.');
      spawnRing(-7.1, 1.4, -5.0, 0x9ce8ff);
      sound.sfx(560, 0.25, 'sine', 0.08);
      await beat('noelleF', 'Noelle', 'My brothers called me a disgrace… said my magic was wild and useless. My hands are shaking… I can’t—');
      await beat('magnaF', 'Magna', 'HEY, NOBLE GIRL! If you’re a Black Bull, quit apologizing and protect the people right in front of you!!');
      S.noelleCastTime = S.t;
      world.seaDragonDome.visible = true;
      spawnRing(-6.4, 1.5, -5.2, 0x4fc8ff);
      spawnRing(-6.4, 0.25, -5.2, 0x9ef0ff);
      spawnBurst(-6.4, 1.8, -5.2, 0xb8f2ff, 60);
      triggerFlash('#e0f7ff');
      sound.sfx(520, 0.38, 'triangle', 0.09);
      showSpellShout('Noelle', 'Water Creation Magic', 'Sea Dragon’s Nest!', '#3bb8ff');
      await beat('domeF', 'Noelle', 'Water Creation Magic… Sea Dragon’s Nest! I won’t run away anymore—I WILL PROTECT THESE PEOPLE!!');
      // Magna joins in with a roaring fire blast!
      S.magnaCastTime = S.t;
      spawnBurst(S.E.z, 1.5, -S.E.x, 0xff7a30, 44);
      spawnRing(S.E.z, 1.2, -S.E.x, 0xffaa44);
      showSpellShout('Magna', 'Fire Magic', 'Exploding Fireball!', '#ff6b35');
      sound.sfx(200, 0.26, 'sawtooth', 0.085);
      await beat('saussyWide', 'Magna', 'YEAH!! That’s our rookie royal!! Hit him with everything, Asta—I’m covering your flank!!');

      // Stage 2: Heath Grice Heavy Ice Barrage (68% -> 34% HP)
      S.heathPhase = 2;
      S.drillMode = 'heath';
      S.drillCd = 0.48;
      S.E.title = 'Ice Magic · Blizzard';
      S.lock = false;
      setCine(false);
      setShot('follow', false);
      showHint('Stage 2 · Noelle shields the village! Shatter Heath’s triple Ice Barrage!');

      await until(() => S.E.hp <= 34);

      // Stage 3 Anime Beat: Heath's clock breaks! Final desperate blizzard!
      S.drillMode = 'none';
      magicBolts.forEach((b) => scene.remove(b.mesh));
      magicBolts.length = 0;
      S.lock = true;
      setCine(true);
      S.shake = 0.52;
      spawnRing(S.E.z, 0.3, -S.E.x, 0xaef0ff);
      spawnBurst(S.E.z, 1.7, -S.E.x, 0xcff8ff, 56);
      sound.sfx(640, 0.3, 'sawtooth', 0.085);
      await beat('heathF', 'Heath Grice', 'Impossible… we are three seconds behind schedule!! Beasts and peasants should NEVER defy our master’s clock!!');
      await beat('heathF', 'Heath Grice', 'ENDLESS ICE SPEARS—EVERYONE IN THIS VILLAGE FREEZES RIGHT NOW!!');
      await beat('saussyWide', 'Asta', 'Magna! Noelle! Give me an opening—I’m slicing straight through his whole blizzard!!');
      S.E.title = 'Ice Magic · Final Clockwork';
      S.drillMode = 'heath';
      S.drillCd = 0.44;
      S.lock = false;
      setCine(false);
      setShot('follow', false);
      showHint('Final Stage · Break through Heath’s Endless Ice Spears!');

      await until(() => S.E.hp <= 0);

      progression.recordFightWon();
      S.drillMode = 'none';
      magicBolts.forEach((b) => scene.remove(b.mesh));
      magicBolts.length = 0;
      S.phase = 0;
      S.lock = true;
      S.timeScale = 0.26;
      S.shake = 0.72;
      setCine(true);
      setShot('finish');
      triggerFlash('#e8f8ff');
      spawnBurst(S.E.z, 1.6, -S.E.x, 0x9ce8ff, 72);
      spawnRing(S.E.z, 1.2, -S.E.x, 0xffd166);
      sound.sfxSwordClang(true);
      await sleep(1250);
      S.timeScale = 1;

      // Iconic anime aftermath: Heath's desperate final line & self-freezing ice burst!
      await beat('heathF', 'Heath Grice', 'Impossible… beaten by peasants… No matter. Our master’s clock is already turning… you cannot stop what comes next.');
      spawnBurst(CHeath.root.position.x, 1.4, CHeath.root.position.z, 0xdcf6ff, 80);
      spawnRing(CHeath.root.position.x, 0.35, CHeath.root.position.z, 0x7fe4ff);
      sound.sfxDispel();
      triggerFlash('#ffffff');
      S.E.visible = false;
      CHeath.root.visible = false;
      world.heathIceSpireGroup.visible = false;

      // Victory: The ice mist lifts to crisp winter sunlight!
      S.saussyMistCleared = true;
      applySceneAtmosphere('saussy');

      await beat('saussyWide', 'Villager', 'The mist… it’s gone! The sky is clear again! Thank you, Magic Knights!');
      await beat('domeF', 'Noelle', 'I… actually protected them. Chief Seihi is safe too… that wasn’t so bad.');
      await beat(
        'magnaF',
        'Magna',
        storyFlags.ch3_baptism === 'parry'
          ? 'Hah! Same iron defense you showed me at the hideout! And Chief Seihi owes us roasted wild boar for a week! You’re a real Black Bull!'
          : 'We did it!! Wait till Captain Yami hears how awesome we were—now let’s eat that roasted boar!!',
      );
      await beat('saussyWide', 'Asta', 'Wait till Yuno hears we saved a whole village! We’re just getting started!');

      endingState = {
        title: 'Mission Complete: Saussy Village Saved',
        summaryLines: [
          `Baptism Stance: ${baptismStyle}`,
          `Magna’s Exploding Fireball: Cleaved`,
          `Response to Heath Grice: ${heathChoiceLabel}`,
          'Noelle awakened Water Creation Magic: Sea Dragon’s Nest',
          'Heath Grice defeated & Saussy Village mist cleared',
        ],
        canContinueChapter2: false,
        canContinueChapter3: false,
        canContinueChapter4: true,
      };
      persistProgress(true, { completedChapter: 3, unlockNext: 4, roamPlace: null });
      emitHud();
    } catch (err) {
      if ((err as Error)?.message !== RUN_ABORTED) throw err;
    }
  };

  // ========== CHAPTER 4: THE DUNGEON OF MIRRORS & DIAMONDS ==========
  const runChapter4 = async () => {
    const runId = ++activeRunId;
    clearStoryUi();
    try {
      S.started = true;
      S.chapter = 4;
      S.ch2Active = true;
      S.sword = true;
      S.lock = true;
      S.phase = 0;
      S.drillMode = 'none';
      S.exploreMode = 'none';
      S.roamPlace = 'dungeon';
      S.roamGoal = null;
      S.sceneName = 'dungeon';
      S.sceneLabel = 'Border Dungeon · Main Chamber';
      persistProgress(false, { roamPlace: null });
      S.dmgMult = 1.25;
      S.spdMult = 1;
      S.A.hp = 100;
      S.A.guardStamina = 100;
      S.A.sprintStamina = 100;
      S.A.isSprinting = false;
      S.A.st = 'idle';
      S.marsPhase = 0;
      S.demonDwellerAwakened = false;

      resetCombatActors();
      chainSys.clearAll();
      Orsi.root.visible = Nash.root.visible = Lily.root.visible = false;
      TowerMaster.root.visible = false;
      CE.root.visible = CN.root.visible = CS.root.visible = CYa.root.visible = false;
      CAP.forEach((c) => (c.m.root.visible = false));
      ch3Cast.forEach((c) => (c.root.visible = false));
      ch4Cast.forEach((c) => (c.root.visible = false));
      world.marsCrystalSpikes.visible = false;
      world.dungeonVaultSword.visible = false;

      astaBlackBullCloak.visible = true;
      spawnAstaHipGrimoire();
      applySceneAtmosphere('dungeon');
      sound.setCombatMode(false);
      setCine(true);
      emitHud();

      // Cast positions inside the ancient ruin chamber
      S.A.x = -3.8;
      S.A.z = 0.2;
      S.A.ry = -1.1;
      S.A.bodyRy = -1.1;
      CNoelle.root.visible = true;
      CNoelle.root.position.set(-2.4, 0, 2.2);
      CNoelle.root.rotation.y = 2.6;
      CLuck.root.visible = true;
      CLuck.root.position.set(1.8, 0, 2.6);
      CLuck.root.rotation.y = -2.4;
      CY.root.visible = true;
      CY.root.position.set(3.2, 0, -2.0);
      CY.root.rotation.y = -2.1;
      CKlaus.root.visible = true;
      CKlaus.root.position.set(4.8, 0, -3.4);
      CKlaus.root.rotation.y = -2.2;
      CMimosa.root.visible = true;
      CMimosa.root.position.set(5.4, 0, -1.2);
      CMimosa.root.rotation.y = -2.3;

      // Scene 1: Dungeon Discovery & Golden Dawn Reunion (expanded + memory-aware!)
      setShot('dungeonWide', true);
      await cap('Chapter 4 · The Dungeon of Mirrors & Diamonds', 2900, runId);
      await beat('dungeonWide', 'Asta', 'Whoa! This dungeon is massive! Ancient runes, brass torches… Captain Yami wasn’t kidding about the treasure!', runId);
      await beat(
        'noelleF',
        'Noelle',
        storyFlags.ch3_heath === 'team'
          ? 'Stop shouting, Bakasta! …Though after Saussy Village, I’m actually glad you’re on point.'
          : 'Stop shouting! You’ll wake every trap in this ruin, Bakasta!',
        runId,
      );
      await beat('heroLow', 'Luck', 'Ooh, ooh! Do you feel that prickly mana deeper inside? Somebody strong is waiting for us!', runId);
      await beat('klausF', 'Klaus', 'Hmph. The Black Bulls wandered in here too? This dungeon rests right on the Diamond Kingdom border—stand back and watch how the Golden Dawn operates.', runId);
      await beat('mimosaF', 'Mimosa', 'Oh, hello again! Cousin Noelle… I’m glad you seem so lively with your new squad! Careful—strong mana is pulsing deeper by that golden vault gate.', runId);
      await beat(
        'yunoF',
        'Yuno',
        storyFlags.ch1_tone === 'determined'
          ? 'Still carrying that stubborn look from Hage, Asta? Good. I’m clearing this dungeon first.'
          : 'I’m clearing this dungeon first, Asta.',
        runId,
      );

      const reunionChoice = await presentChoice(
        'How do you answer the Golden Dawn?',
        [
          { label: 'No way! I’m reaching the vault first!', tag: 'Rival Fire' },
          { label: 'Let’s cover each other’s backs in here.', tag: 'Teamwork' },
          { label: 'Wait—is there gold behind that door?', tag: 'Treasure Hunter' },
        ],
        false,
        runId,
        'Your answer shapes team morale and how allies remember you.',
      );
      const reunionLabel =
        reunionChoice === 0 ? 'Fierce Rival' : reunionChoice === 1 ? 'United Squad' : 'Treasure Hunter';
      storyFlags.ch4_reunion = reunionChoice === 0 ? 'rival' : reunionChoice === 1 ? 'team' : 'treasure';
      persistProgress(false);
      if (reunionChoice === 0) {
        S.dmgMult = 1.38;
        await beat('heroLow', 'Asta', 'Bring it on, Yuno! I’m not losing to you or four-eyes!', runId);
        await beat('yunoF', 'Yuno', '…Good. That’s the answer I expected.', runId);
      } else if (reunionChoice === 1) {
        S.A.hp = 100;
        S.shieldBlessing = true;
        await beat('heroLow', 'Asta', 'No matter what squad we’re in, we’re Clover Kingdom Knights! Let’s beat the traps together!', runId);
        await beat('klausF', 'Klaus', '…Hmph. A surprisingly sensible remark for a Black Bull.', runId);
      } else {
        S.spdMult = 1.08;
        await beat('heroLow', 'Asta', 'If there’s treasure, I’m sending every bronze coin straight back to Hage Church!', runId);
        await beat('mimosaF', 'Mimosa', 'Heehee—you really are thoughtful, Asta.', runId);
      }

      // Playable Border Dungeon exploration — walk around, sprint (Shift), talk to squad, approach the Vault!
      S.exploreMode = 'roam';
      S.roamPlace = 'dungeon';
      S.roamGoal = { x: 0, z: -8.6, label: 'Approach the Golden Vault Gate' };
      S.lock = false;
      setCine(false);
      setShot('follow', false);
      showHint('Explore the Dungeon (WASD · Hold Shift Sprint · E Talk) · Walk north to the Golden Vault!');
      await until(() => Math.hypot(S.A.z - 0, -S.A.x - -8.6) < 3.8, runId);
      S.exploreMode = 'none';
      S.roamGoal = null;
      S.lock = true;
      setCine(true);
      hintText = null;
      emitHud();

      // Scene 2: Lotus Whomalt's Smoke Magic Ambush (cinematic orbiting boss reveal!)
      CLuck.root.visible = false; // Luck bolts deeper to find strong opponents
      CLotus.root.visible = true;
      CLotus.root.position.set(0.2, 0, -5.8);
      CLotus.root.rotation.y = 0;
      S.lotusCastTime = S.t;
      triggerFlash('#b8ecd6');
      spawnBurst(0.2, 1.5, -5.8, 0x72b898, 46);
      spawnRing(0.2, 0.25, -5.8, 0x4c6e62);
      sound.sfx(185, 0.28, 'sawtooth', 0.08);
      await beat('bossIntroLotus', 'Lotus', 'My, my… Clover Kingdom brats already? I’m Lotus of the Diamond Kingdom. I’m just a working father trying to survive—so try not to choke on my smoke.', runId);
      await beat('noelleF', 'Noelle', 'Diamond Kingdom?! What are their mages doing inside our border dungeon?!', runId);
      await beat('klausF', 'Klaus', 'Stay sharp! His Smoke Magic hides blinding ambushes—do not let him slip behind us!', runId);

      // Battle 1: Lotus Whomalt (Smoke Magic Duel)
      S.sceneLabel = 'Dungeon · Smoke Ambush';
      S.A.x = -4.2;
      S.A.z = 0;
      S.E.x = 5.4;
      S.E.z = 0;
      S.E.zt = 0;
      S.E.hp = 100;
      S.E.st = 'idle';
      S.E.t = 0;
      S.E.name = 'LOTUS WHOMALT';
      S.E.title = 'Smoke Magic';
      S.E.visible = true;
      S.phase = 2;
      S.drillMode = 'lotus';
      S.drillCd = 0.5;
      S.lock = false;
      chainSys.clearAll();
      setCine(false);
      sound.setCombatMode(true);
      setShot('follow', false);
      showHint('Cleave (Enter / Click) or Block (F / R-Click) Lotus’s Smoke Magic Orbs!');

      await until(() => S.E.hp <= 52, runId);

      // Mid-fight Anime Beat: Lotus widens his smoke screen!
      S.drillMode = 'none';
      magicBolts.forEach((b) => scene.remove(b.mesh));
      magicBolts.length = 0;
      S.lock = true;
      setCine(true);
      spawnRing(S.E.z, 1.35, -S.E.x, 0x8e6ec2);
      spawnBurst(S.E.z, 1.45, -S.E.x, 0xa88ee0, 40);
      sound.sfx(165, 0.28, 'sawtooth', 0.08);
      await beat('bossIntroLotus', 'Lotus', 'Oho! A kid with zero mana cutting straight through my Fallen Smoky Prison? Guess I’ll stop holding back and bury you in smoke!', runId);
      await beat('heroLow', 'Asta', 'Hide all you want—I’ll slice the whole smoke screen wide open!', runId);
      S.E.title = 'Smoke Magic · Mirage';
      S.drillMode = 'lotus';
      S.drillCd = 0.46;
      S.lock = false;
      setCine(false);
      setShot('follow', false);
      showHint('Lotus activates his Smoke Mirage! Reflect his barrages back!');

      await until(() => S.E.hp <= 0, runId);

      progression.recordFightWon();
      S.drillMode = 'none';
      magicBolts.forEach((b) => scene.remove(b.mesh));
      magicBolts.length = 0;
      S.phase = 0;
      S.lock = true;
      S.E.visible = false;
      S.timeScale = 0.28;
      S.shake = 0.55;
      setCine(true);
      setShot('finish');
      triggerFlash('#d6fff0');
      spawnBurst(0, 1.5, -4.6, 0x72b898, 42);
      spawnRing(0, 1.1, -4.6, 0xa8e8cc);
      sound.sfxSwordClang(true);
      await sleep(950, runId);
      S.timeScale = 1;
      CLotus.root.visible = false;
      sound.setCombatMode(false);
      await beat('dungeonWide', 'Lotus', 'Heh… that black blade cuts right through my Smoke Magic? Time for this old man to bow out! Watch out for the boy inside—our kingdom broke him to make a monster.', runId);

      // Post-Lotus breather beat!
      await beat('mimosaF', 'Mimosa', 'Are you hurt, Asta? That counter-slash scattered every ounce of smoke!', runId);
      await beat('yunoF', 'Yuno', 'Don’t celebrate yet. I heard a strange wind whispering from deeper inside the vault—and a cold, crushing mana right behind it!', runId);

      // Scene 3: Mars of the Diamond Kingdom Awakens!
      S.sceneLabel = 'Dungeon · Treasure Vault';
      triggerFlash('#b8f4ff');
      world.marsCrystalSpikes.visible = true;
      CMars.root.visible = true;
      CMars.root.position.set(0, 0, -6.2);
      CMars.root.rotation.y = 0;
      S.marsCastTime = S.t;
      S.shake = 0.65;
      spawnBurst(0, 1.8, -6.2, 0x78eaff, 56);
      spawnRing(0, 0.25, -6.2, 0xff4c6d);
      sound.sfx(110, 0.38, 'sawtooth', 0.1);
      await beat('bossIntroMars', 'Mars', '……Crush them all. Weak things vanish… only the strong remain. Everything in this dungeon belongs to the Diamond Kingdom.', runId);
      await beat('klausF', 'Klaus', 'Impossible! That mana pressure… his Crystal Magic is shredding the chamber!', runId);
      await beat('noelleF', 'Noelle', 'He’s even stronger than Lotus… Asta, be careful!', runId);

      const marsChoice = await presentChoice(
        'Mars charges a crushing Crystal Magic lance!',
        [
          { label: 'Shield Mimosa & Noelle first!', tag: 'Stalwart Guard' },
          { label: 'Rush the vault head-on with Yuno!', tag: 'All-Out Clash' },
        ],
        false,
        runId,
        'Decide your battle stance against Mars.',
      );
      const marsStance = marsChoice === 0 ? 'Stalwart Guard' : 'All-Out Clash';
      storyFlags.ch4_mars = marsChoice === 0 ? 'guard' : 'clash';
      persistProgress(false);
      if (marsChoice === 0) {
        S.A.hp = 100;
        S.A.guardStamina = 100;
        await beat('heroLow', 'Asta', 'Stay behind me, everyone! I won’t let a single crystal touch you!', runId);
      } else {
        S.dmgMult = Math.max(S.dmgMult, 1.48);
        await beat('heroLow', 'Asta', 'Yuno! Don’t fall behind—we’re taking this guy down right now!', runId);
      }

      // Battle 2 Phase 1: Mars (Crystal Creation Magic)
      S.marsPhase = 1;
      S.A.x = -4.2;
      S.A.z = 0;
      S.E.x = 5.4;
      S.E.z = 0;
      S.E.zt = 0;
      S.E.hp = 100;
      S.E.st = 'idle';
      S.E.t = 0;
      S.E.name = 'MARS';
      S.E.title = 'Crystal Magic';
      S.E.visible = true;
      S.phase = 2;
      S.drillMode = 'mars';
      S.drillCd = 0.5;
      S.lock = false;
      chainSys.clearAll();
      setCine(false);
      sound.setCombatMode(true);
      setShot('follow', false);
      showHint('Cleave (Enter / Click) or Parry (F / R-Click) Mars’s Crystal Lances!');

      await until(() => S.E.hp <= 58, runId);

      // Mid-fight Beat: Asta discovers the DEMON-DWELLER SWORD inside the Treasure Vault!
      S.drillMode = 'none';
      magicBolts.forEach((b) => scene.remove(b.mesh));
      magicBolts.length = 0;
      S.lock = true;
      setCine(true);
      world.dungeonVaultSword.visible = true;
      world.dungeonVaultLight.intensity = 4.6;
      spawnBurst(0, 2.2, -11.4, 0xffd166, 60);
      spawnRing(0, 0.9, -11.4, 0xffd166);
      sound.sfxSwordClang(true);
      triggerFlash('#ffefb8');
      await beat('vaultSwordF', 'Asta', 'Whoa—what’s that ancient black sword inside the vault?! My grimoire’s pulling it straight to me!', runId);
      world.dungeonVaultSword.visible = false;
      S.demonDwellerAwakened = true;
      demonDwellerUnlocked = true;
      equippedSword = 'dweller';
      syncSwordMesh();
      persistProgress(true, { roamPlace: null });
      S.A.hp = Math.min(100, S.A.hp + 35);
      S.A.guardStamina = 100;
      S.A.sprintStamina = 100;
      spawnRing(S.A.z, 1.3, -S.A.x, 0xffd166);
      spawnBurst(S.A.z, 1.4, -S.A.x, 0x3de2ff, 48);
      sound.sfxDispel();
      await beat('heroLow', 'Asta', 'A second Anti-Magic sword… the Demon-Dweller Sword! Now I’m NOT done yet!!', runId);
      await beat('bossIntroMars', 'Mars', '……No matter how many blades you draw, my flames and crystals will shatter you!', runId);

      // Battle 2 Phase 2: Mars Crimson Crystal Blizzard
      S.marsPhase = 2;
      S.drillMode = 'mars';
      S.drillCd = 0.44;
      S.E.title = 'Crystal & Flame Magic';
      S.lock = false;
      setCine(false);
      setShot('follow', false);
      showHint('Demon-Dweller awakened! Press V or Tab anytime to switch swords!');

      await until(() => S.E.hp <= 22, runId);

      // Iconic Anime Twist: Mars triggers Fire Recovery Magic: Phoenix Feathers!
      S.drillMode = 'none';
      magicBolts.forEach((b) => scene.remove(b.mesh));
      magicBolts.length = 0;
      S.lock = true;
      setCine(true);
      S.marsCastTime = S.t;
      spawnRing(S.E.z, 0.35, -S.E.x, 0xff6e40);
      spawnRing(S.E.z, 1.4, -S.E.x, 0xffd166);
      spawnBurst(S.E.z, 1.7, -S.E.x, 0xff7a30, 64);
      triggerFlash('#ffe6d1');
      sound.sfx(340, 0.36, 'triangle', 0.09);
      showSpellShout('Mars', 'Fire Recovery Magic', 'Phoenix Feathers!', '#ff7645');
      S.E.hp = 44;
      emitHud();
      await beat('bossIntroMars', 'Mars', '…A second grimoire stitched into mine… Fire Recovery Magic: Phoenix Feathers. I will NOT be discarded!!', runId);
      await beat('mimosaF', 'Mimosa', 'N-No way… his wounds just closed instantly with flame magic!!', runId);
      await beat('yunoF', 'Yuno', 'Asta! I’ll clear the sky above him—finish it with that new blade!!', runId);
      S.E.title = 'Phoenix & Crystal · Final';
      S.drillMode = 'mars';
      S.drillCd = 0.42;
      S.lock = false;
      setCine(false);
      setShot('follow', false);
      showHint('Mars revived with Phoenix Feathers! Shatter his final onslaught!');

      await until(() => S.E.hp <= 0, runId);

      progression.recordFightWon();
      S.drillMode = 'none';
      magicBolts.forEach((b) => scene.remove(b.mesh));
      magicBolts.length = 0;
      S.phase = 0;
      S.lock = true;
      S.E.visible = false;
      S.timeScale = 0.25;
      S.shake = 0.72;
      setCine(true);
      setShot('finish');
      triggerFlash('#ffffff');
      spawnBurst(0, 1.8, -4.2, 0xffd166, 68);
      spawnRing(0, 1.2, -4.2, 0x78eaff);
      sound.sfxSwordClang(true);
      await sleep(1250, runId);
      S.timeScale = 1;
      CMars.root.visible = false;
      world.marsCrystalSpikes.visible = false;
      sound.setCombatMode(false);

      // Ending Beats (richer & acknowledges player choices!)
      await beat(
        'klausF',
        'Klaus',
        reunionChoice === 1
          ? 'You kept your word from the very start… I was blind to judge commoners! You two are magnificent Magic Knights of the Clover Kingdom!'
          : 'The Black Bulls… they actually saved us and defeated Mars. I was blind to judge commoners—you are magnificent Magic Knights!',
        runId,
      );
      await beat('mimosaF', 'Mimosa', 'Thank you, Asta! That second sword was incredible!', runId);
      await beat('noelleF', 'Noelle', 'D-Don’t get a big head just because you got lucky, Bakasta! …But well done.', runId);
      await beat('yunoF', 'Yuno', 'Something ancient stirred inside that vault—a warm little breeze stayed with me. Next time we meet at the Royal Capital, Asta… I’ll be even stronger.', runId);
      await cap('Two swords. One vow. The road to the Royal Capital lies ahead…', 2900, runId);

      endingState = {
        title: 'Saga Complete: Demon-Dweller Awakened',
        summaryLines: [
          `Golden Dawn Reunion: ${reunionLabel}`,
          'Lotus Whomalt’s Smoke Magic Ambush: Cleaved',
          `Stance Against Mars: ${marsStance}`,
          'Second Anti-Magic Blade Acquired: Demon-Dweller Sword',
          'Ancient Border Dungeon Captured & Squads Saved',
        ],
        canContinueChapter2: false,
        canContinueChapter3: false,
        canContinueChapter4: false,
      };
      persistProgress(true, { completedChapter: 4, unlockNext: 4, roamPlace: null });
      emitHud();
    } catch (err) {
      if ((err as Error)?.message !== RUN_ABORTED) {
        console.error('Chapter 4 recovery:', err);
        S.timeScale = 1;
        S.lock = false;
        setCine(false);
        showHint('Chapter 4 recovered from an unexpected glitch — use Pause to retry or explore.');
        emitHud();
      }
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
    S.dashStrikeCd = Math.max(0, S.dashStrikeCd - dt);
    S.waveCd = Math.max(0, S.waveCd - dt);
    if (S.surgeTimer > 0) {
      S.surgeTimer = Math.max(0, S.surgeTimer - dt);
      astaSurgeAura.visible = true;
      astaSurgeAura.rotation.z += dt * 4.5;
      const p = 1 + Math.sin(S.t * 14) * 0.14;
      astaSurgeAura.scale.set(p, p, 1);
    } else {
      astaSurgeAura.visible = false;
    }
    if (S.hitStreakTimer > 0) {
      S.hitStreakTimer -= dt;
      if (S.hitStreakTimer <= 0) {
        S.hitStreak = 0;
      }
    }
    if (!S.lock && S.sword && S.phase > 0 && S.surgeTimer <= 0) {
      S.antiMagic = clamp(S.antiMagic + 1.8 * dt, 0, 100);
    }

    const surgeSpdBoost = S.surgeTimer > 0 ? 1.25 : 1;

    // Guard Stamina regeneration / drain
    if (S.A.st === 'block') {
      S.A.blockTime += wd;
      S.A.guardStamina = Math.max(0, S.A.guardStamina - 5.5 * dt);
      if (S.A.guardStamina <= 0) {
        S.A.st = 'idle';
        showHint('Guard broken! Recover stamina or dodge!');
      }
    } else {
      S.A.guardStamina = Math.min(100, S.A.guardStamina + 30 * progression.getPerks().guardRegen * dt);
    }

    // Active Bull Thrust Dash-Strike lunge
    if (S.dashStrikeTimer > 0) {
      S.dashStrikeTimer = Math.max(0, S.dashStrikeTimer - wd);
      S.A.x += S.A.dx * 23 * wd;
      S.A.z += S.A.dz * 23 * wd;
      if (!S.dashStrikeHit && S.E.visible && S.E.st !== 'down') {
        if (S.drillMode === 'noelleBubble') {
          const dB = Math.hypot(S.A.z - CNoelle.root.position.x, -S.A.x - CNoelle.root.position.z);
          if (dB < 3.6) {
            S.dashStrikeHit = true;
            S.E.hp = Math.max(0, S.E.hp - 18);
            addHitStreak(16);
            spawnRing(CNoelle.root.position.x, 1.5, CNoelle.root.position.z, 0x72e6ff);
            spawnBurst(CNoelle.root.position.x, 1.5, CNoelle.root.position.z, 0xdcf8ff, 34);
            sound.sfxDispel();
            showParryBanner(S.E.hp <= 0 ? 'BUBBLE SHATTERED!' : 'BULL THRUST!');
            emitHud();
          }
        } else {
          const dE = Math.hypot(S.E.x - S.A.x, S.E.z - S.A.z);
          if (dE < 2.85) {
            S.dashStrikeHit = true;
            hitEnemy(1.65);
            spawnRing(S.E.z, 1.35, -S.E.x, 0xffd166);
            showParryBanner('BULL THRUST!');
          }
        }
      }
      if (S.dashStrikeTimer <= 0 && S.A.st === 'slash') {
        S.A.st = 'idle';
      }
    } else if (!S.lock && (S.A.st === 'idle' || S.A.st === 'run' || S.A.st === 'block')) {
      if (S.exploreMode !== 'none') {
        const fwd = (up() ? 1 : 0) - (dn() ? 1 : 0);
        const turn = (lt() ? 1 : 0) - (rt() ? 1 : 0);
        if (turn !== 0) {
          S.A.ry += turn * 3.05 * wd;
        }
        const moveMag = fwd !== 0 ? fwd : turn !== 0 ? 0.72 : 0;
        const moving = moveMag !== 0;
        const wantsSprint = sprintInputHeld && moving && !blockInputHeld && S.A.sprintStamina > (S.A.isSprinting ? 2 : 8);
        S.A.isSprinting = wantsSprint;
        if (wantsSprint) {
          S.A.sprintStamina = Math.max(0, S.A.sprintStamina - 22 * dt);
        } else {
          S.A.sprintStamina = Math.min(100, S.A.sprintStamina + 28 * dt);
        }
        const swordSpdBoost = S.sword && demonDwellerUnlocked && equippedSword === 'dweller' ? 1.16 : 1;
        const sprintBoost = wantsSprint ? 1.48 : 1;
        const maxSpd =
          (blockInputHeld && S.sword ? 2.4 : moveMag < 0 ? 4.4 : 6.6) *
          S.spdMult *
          surgeSpdBoost *
          swordSpdBoost *
          sprintBoost;
        if (blockInputHeld && S.sword && S.A.guardStamina > 8) {
          if (S.A.st !== 'block') {
            S.A.st = 'block';
            S.A.blockTime = 0;
          }
        }
        const tvz = Math.sin(S.A.ry) * moveMag * maxSpd;
        const tvx = -Math.cos(S.A.ry) * moveMag * maxSpd;
        const blend = Math.min(1, (moveMag !== 0 ? 22 : 16) * wd);
        S.A.vx = lerp(S.A.vx, tvx, blend);
        S.A.vz = lerp(S.A.vz, tvz, blend);
        S.A.backpedal = false;
        const curSpd = Math.hypot(S.A.vx, S.A.vz);
        if (S.A.st !== 'block') {
          S.A.st = moveMag !== 0 || curSpd > 0.45 ? 'run' : 'idle';
          if (curSpd > 0.35) {
            S.A.walkPhase += (curSpd / 5.4) * (wantsSprint ? 13.8 : 11.5) * wd;
          }
        }
        if (wantsSprint) {
          sprintDustTimer -= dt;
          if (sprintDustTimer <= 0) {
            sprintDustTimer = 0.24;
            spawnBurst(S.A.z, 0.14, -S.A.x, 0xd9cbb8, 5);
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
          S.A.isSprinting = false;
          S.A.sprintStamina = Math.min(100, S.A.sprintStamina + 24 * dt);
          if (S.A.st !== 'block') {
            S.A.st = 'block';
            S.A.blockTime = 0;
          }
          const tvx = dx * 2.9 * surgeSpdBoost;
          const tvz = dz * 2.9 * surgeSpdBoost;
          const blend = Math.min(1, 20 * wd);
          S.A.vx = lerp(S.A.vx, tvx, blend);
          S.A.vz = lerp(S.A.vz, tvz, blend);
          S.A.backpedal = false;
        } else {
          const wantsSprint = sprintInputHeld && mag > 0 && S.A.sprintStamina > (S.A.isSprinting ? 2 : 8);
          S.A.isSprinting = wantsSprint;
          if (wantsSprint) {
            S.A.sprintStamina = Math.max(0, S.A.sprintStamina - 22 * dt);
          } else {
            S.A.sprintStamina = Math.min(100, S.A.sprintStamina + 28 * dt);
          }
          const swordSpdBoost = S.sword && demonDwellerUnlocked && equippedSword === 'dweller' ? 1.16 : 1;
          const sprintBoost = wantsSprint ? 1.46 : 1;
          const maxSpd = 6.9 * S.spdMult * surgeSpdBoost * swordSpdBoost * sprintBoost;
          const tvx = dx * maxSpd;
          const tvz = dz * maxSpd;
          const blend = Math.min(1, (mag > 0 ? 25 : 18) * wd);
          S.A.vx = lerp(S.A.vx, tvx, blend);
          S.A.vz = lerp(S.A.vz, tvz, blend);
          S.A.backpedal = false;
          const curSpd = Math.hypot(S.A.vx, S.A.vz);
          S.A.st = mag > 0 || curSpd > 0.45 ? 'run' : 'idle';
          if (curSpd > 0.35) {
            S.A.walkPhase += (curSpd / 5.4) * (wantsSprint ? 14 : 11.8) * wd;
          }
          if (wantsSprint) {
            sprintDustTimer -= dt;
            if (sprintDustTimer <= 0) {
              sprintDustTimer = 0.24;
              spawnBurst(S.A.z, 0.14, -S.A.x, 0xd9cbb8, 5);
            }
          }
        }
        S.A.x += S.A.vx * wd;
        S.A.z += S.A.vz * wd;
      }
    } else if (!S.lock) {
      S.A.isSprinting = false;
      S.A.sprintStamina = Math.min(100, S.A.sprintStamina + 28 * dt);
      S.A.vx = lerp(S.A.vx, 0, Math.min(1, 14 * wd));
      S.A.vz = lerp(S.A.vz, 0, Math.min(1, 14 * wd));
      S.A.backpedal = false;
    }

    if (S.A.st === 'dodge') {
      S.A.x += S.A.dx * 10.6 * surgeSpdBoost * wd;
      S.A.z += S.A.dz * 10.6 * surgeSpdBoost * wd;
    }
    if (S.A.st === 'slash' && S.A.t < 0.2 && S.dashStrikeTimer <= 0) {
      if (S.exploreMode !== 'none') {
        S.A.x += -Math.cos(S.A.bodyRy) * 2.6 * wd;
        S.A.z += Math.sin(S.A.bodyRy) * 2.6 * wd;
      } else {
        S.A.x += 2.8 * wd;
      }
    }

    if (!S.lock) {
      if (S.exploreMode === 'capital') {
        const res = world.resolveCapitalCollision(S.A.z, -S.A.x, 0.68);
        S.A.z = res.x;
        S.A.x = -res.z;
      } else if (S.exploreMode === 'roam') {
        const bounds: Record<RoamPlace, [number, number, number, number]> = {
          hage: [-20, 20, -18, 22],
          capital: [-95, 95, -95, 130],
          bulls: [-12.5, 12.5, -10.5, 12.5],
          bullsHall: [-16, 16, -12, 13],
          saussy: [-11.5, 11.5, -11.5, 11.5],
          dungeon: [-11.5, 11.5, -11.5, 9.5],
        };
        const [minZ, maxZ, minWx, maxWx] = bounds[S.roamPlace];
        S.A.z = clamp(S.A.z, minZ, maxZ);
        const wx = clamp(-S.A.x, minWx, maxWx);
        S.A.x = -wx;
      } else {
        // Wider mission combat arena so Asta can flank, circle, and fight aggressively
        S.A.z = clamp(S.A.z, -10.5, 10.5);
        S.A.x = clamp(S.A.x, -13.5, S.E.st === 'down' ? 12.5 : S.E.x - 0.95);
      }
    }

    const slashDur = demonDwellerUnlocked && equippedSword === 'dweller' ? 0.28 : 0.36;
    if (
      (S.A.st === 'slash' && S.A.t > slashDur && S.dashStrikeTimer <= 0) ||
      (S.A.st === 'breakfree' && S.A.t > 0.36) ||
      (S.A.st === 'hurt' && S.A.t > 0.28) ||
      (S.A.st === 'dodge' && S.A.t > 0.33)
    ) {
      S.A.st = blockInputHeld && S.sword && S.A.guardStamina > 8 ? 'block' : 'idle';
      if (S.A.st === 'block') S.A.blockTime = 0;
    }

    // Active Sword Slash Hitbox (cleaves chains, eruptions, lizards, and bosses)
    if (S.A.st === 'slash' && !S.A.hitDealt && S.A.t > 0.12) {
      S.A.hitDealt = true;
      spawnSlashTrail();
      sound.sfx(175, 0.12, 'sawtooth', 0.06);

      if (S.drillMode === 'noelleBubble' && S.E.visible) {
        const distB = Math.hypot(S.A.z - CNoelle.root.position.x, -S.A.x - CNoelle.root.position.z);
        if (distB < 3.85) {
          S.E.hp = Math.max(0, S.E.hp - 15);
          addHitStreak(14);
          S.freeze = 0.075;
          S.shake = 0.45;
          spawnRing(CNoelle.root.position.x, 1.55, CNoelle.root.position.z, 0x72e6ff);
          spawnBurst(CNoelle.root.position.x, 1.55, CNoelle.root.position.z, 0xdcf8ff, 30);
          sound.sfxDispel();
          triggerFlash('#d8f8ff');
          showParryBanner(S.E.hp <= 0 ? 'BUBBLE SHATTERED!' : 'WATER MAGIC CRACKED!');
          emitHud();
        }
      } else if (
        S.E.visible &&
        S.E.st !== 'down' &&
        Math.abs(S.E.z - S.A.z) < 1.9 &&
        S.E.x - S.A.x > -0.6 &&
        S.E.x - S.A.x < 3.5
      ) {
        hitEnemy();
      }
    }
    if (S.E.st === 'hurt' && S.E.t > 0.3) {
      S.E.st = 'idle';
    }

    // Phase 1 & Phase 3 Revchi AI (STRICTLY Chapter 1 only — zero chains in Ch. 2 or Ch. 3!)
    if (S.chapter === 1 && S.phase === 1 && !S.lock) S.p1Time += wd;
    if (S.chapter === 1 && S.drillMode === 'none' && !S.ch2Active && S.phase > 0 && S.phase !== 2 && !S.lock && S.E.st !== 'down') {
      S.chainCd -= wd;
      if (S.chainCd <= 0) {
        if (S.phase === 3) {
          const sp = pickSpellIndex(3);
          if (sp === 0) {
            showSpellShout('Revchi', 'Chain Magic', 'Dance of Iron Snakes!', '#9d63d4');
            [-0.92, 0, 0.92].forEach((bias) => {
              chainSys.spawnChasingChain(S.E.z, -S.E.x, S.A.z, -S.A.x, {
                speed: 13.8,
                turnRate: 3.7,
                lateralBias: bias,
              });
            });
            sound.sfx(200, 0.3, 'triangle', 0.07);
          } else if (sp === 1) {
            showSpellShout('Revchi', 'Chain Magic', 'Iron Bind Eruption!', '#9d63d4');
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
            showSpellShout('Revchi', 'Chain Magic', 'Pincer Chain Cage!', '#9d63d4');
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
          // Phase 1: escalates across distinct Chain Magic spells
          const r = Math.random();
          if (S.p1Time > 7.5 && r < 0.28) {
            showSpellShout('Revchi', 'Chain Magic', 'Iron Bind Eruption!', '#9d63d4');
            chainSys.spawnEruption(S.A.z, -S.A.x);
            chainSys.spawnChasingChain(S.E.z, -S.E.x, S.A.z, -S.A.x, { speed: 11.4, turnRate: 2.9 });
          } else if (S.p1Time > 3.2 && r < 0.85) {
            showSpellShout('Revchi', 'Chain Magic', 'Twin Viper Chains!', '#9d63d4');
            [-0.68, 0.68].forEach((bias) => {
              chainSys.spawnChasingChain(S.E.z, -S.E.x, S.A.z, -S.A.x, {
                speed: 11.6,
                turnRate: 2.95,
                lateralBias: bias,
              });
            });
            sound.sfx(200, 0.28, 'triangle', 0.06);
          } else {
            showSpellShout('Revchi', 'Chain Magic', 'Restraining Serpent!', '#9d63d4');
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

    if (S.chapter === 1 && S.phase === 3 && !S.ch2Active && S.E.st !== 'down') {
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
        if (S.E.hp < 75 && pickSpellIndex(2) === 1) {
          showSpellShout('Sekke', 'Bronze Creation Magic', 'Twin Magnum Cannonball!', '#c9833d');
          spawnMagicBolt('bronze', -0.18);
          spawnMagicBolt('bronze', 0.18);
        } else {
          spawnBronzeLizard();
          if (S.E.hp < 75) {
            showSpellShout('Sekke', 'Bronze Creation Magic', 'Sekke Magnum Cannonball!', '#c9833d');
            spawnMagicBolt('bronze', (Math.random() - 0.5) * 0.24);
          } else {
            showSpellShout('Sekke', 'Bronze Creation Magic', 'Sekke Lizard Swarm!', '#c9833d');
          }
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
        S.E.hp = Math.max(0, S.E.hp - 4);
      } else if (S.A.st === 'block' && d < 1.45 && S.A.guardStamina > 4) {
        remove = true;
        handleNullifyByBlock(g.position.x, 0.7, g.position.z, S.A.blockTime <= 0.28);
        S.E.hp = Math.max(0, S.E.hp - 4);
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
        const kitId =
          S.drillMode === 'mars'
            ? S.marsPhase === 2
              ? 'marsP2'
              : 'marsP1'
            : S.drillMode === 'noelleBubble'
              ? 'noelle'
              : S.drillMode === 'yuno' || S.drillMode === 'magna' || S.drillMode === 'heath' || S.drillMode === 'lotus'
                ? S.drillMode
                : 'yami';
        if (S.drillMode === 'yuno') S.yunoCastTime = S.t;
        else if (S.drillMode === 'magna') S.magnaCastTime = S.t;
        else if (S.drillMode === 'heath') S.heathCastTime = S.t;
        else if (S.drillMode === 'noelleBubble') S.noelleCastTime = S.t;
        else if (S.drillMode === 'lotus') S.lotusCastTime = S.t;
        else if (S.drillMode === 'mars') S.marsCastTime = S.t;
        S.E.castTime = S.t;
        S.drillCd = castKitSpell(kitId, S.drillMode === 'heath' ? S.heathPhase : 0);
        if (kitId === 'yami') {
          yamiDarkRing.position.set(S.E.z, 0.1, -S.E.x);
          (yamiDarkRing.material as THREE.MeshBasicMaterial).opacity = 0.78;
        }
      }
      if (S.drillMode !== 'noelleBubble') {
        S.strafeCd -= wd;
        if (S.strafeCd <= 0) {
          S.E.zt = clamp(S.A.z + (Math.random() - 0.5) * 4.4, -4.5, 4.5);
          S.strafeCd = 1.8;
        }
      }
    }

    // Update Magic Bolts (Wind Orbs, Bronze Shots, Dark Magic Waves, Reflected Spells & Anti-Magic Wave)
    for (let i = magicBolts.length - 1; i >= 0; i--) {
      const b = magicBolts[i];
      b.life -= wd;
      const g = b.mesh;
      const tx = S.A.z;
      const tz = -S.A.x;
      const dx = tx - g.position.x;
      const dz = tz - g.position.z;
      const d = Math.hypot(dx, dz) || 1;

      if (!b.reflected && b.turnRate > 0) {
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
      // Always align nose / dragon head / flame comet / slash wave directly along flight trajectory
      g.rotation.y = Math.atan2(b.vx, b.vz);
      for (let c = 0; c < g.children.length; c++) {
        const ch = g.children[c];
        if (ch.userData.spinZ) ch.rotation.z += ch.userData.spinZ * (b.reflected ? 1.65 : 1) * wd;
        if (ch.userData.spinY) ch.rotation.y += ch.userData.spinY * wd;
      }
      // Subtle elemental flight trail sparks matching each power's signature color
      b.trailCd = (b.trailCd ?? 0) - wd;
      if (b.trailCd <= 0 && bursts.length < 36) {
        b.trailCd = b.kind === 'fire' || b.kind === 'antimagic' || b.kind === 'dark' ? 0.065 : 0.095;
        const trailCol =
          b.kind === 'fire'
            ? 0xff8c2e
            : b.kind === 'water'
              ? 0x7ce6ff
              : b.kind === 'wind'
                ? 0x72f2b0
                : b.kind === 'ice'
                  ? 0xd6f6ff
                  : b.kind === 'smoke'
                    ? 0xa47cc8
                    : b.kind === 'crystal'
                      ? 0x74eeff
                      : b.kind === 'bronze'
                        ? 0xe8a654
                        : b.kind === 'dark'
                          ? 0xc45cff
                          : 0xff3b5c;
        spawnBurst(g.position.x - b.vx * 0.45, g.position.y, g.position.z - b.vz * 0.45, trailCol, 2);
      }

      let remove = b.life <= 0;

      if (b.reflected) {
        // Anti-Magic Slash Wave cleaves enemy spells in its path!
        if (b.kind === 'antimagic' && !remove) {
          for (let j = magicBolts.length - 1; j >= 0; j--) {
            if (j === i) continue;
            const other = magicBolts[j];
            if (other.reflected) continue;
            const sep = Math.hypot(g.position.x - other.mesh.position.x, g.position.z - other.mesh.position.z);
            if (sep < 2.25) {
              spawnRing(other.mesh.position.x, 1.15, other.mesh.position.z, 0xff4c6d);
              spawnBurst(other.mesh.position.x, 1.15, other.mesh.position.z, 0xffe49e, 18);
              scene.remove(other.mesh);
              magicBolts.splice(j, 1);
              if (j < i) i--;
              addHitStreak(6);
              sound.sfxDispel();
            }
          }
        }
        // Check impact against boss / Noelle's water bubble
        if (!remove && S.E.visible && S.E.st !== 'down') {
          const ex = S.drillMode === 'noelleBubble' ? CNoelle.root.position.x : S.E.z;
          const ez = S.drillMode === 'noelleBubble' ? CNoelle.root.position.z : -S.E.x;
          const ed = Math.hypot(ex - g.position.x, ez - g.position.z);
          if (ed < (b.kind === 'antimagic' ? 2.4 : 1.75)) {
            remove = true;
            applyBoltImpactToEnemy(b);
          }
        }
      } else {
        const slashReach = b.kind === 'dark' ? 3.15 : 2.85;
        const blockReach = b.kind === 'dark' ? 2.05 : 1.75;
        const hitReach = b.kind === 'dark' ? 1.25 : 0.92;

        if (!remove && (S.A.st === 'slash' || S.dashStrikeTimer > 0) && d < slashReach && (S.A.t > 0.04 || S.dashStrikeTimer > 0)) {
          // Real Spell Reflection back toward the caster!
          reflectBolt(b, false, false);
        } else if (!remove && S.A.st === 'block' && d < blockReach && S.A.guardStamina > 4) {
          reflectBolt(b, true, S.A.blockTime <= 0.34);
        } else if (!remove && d < hitReach) {
          remove = true;
          if (S.A.st !== 'dodge') {
            hurtAsta(false);
          } else {
            addHitStreak(14);
            if (S.drillMode === 'yami') {
              showParryBanner('DARK SLASH DODGED!');
              S.E.hp = Math.max(0, S.E.hp - 6);
            } else if (S.drillMode === 'heath') {
              showParryBanner('ICE DODGED!');
              S.E.hp = Math.max(0, S.E.hp - 4);
            } else if (S.drillMode === 'mars') {
              showParryBanner('CRYSTAL DODGED!');
              S.E.hp = Math.max(0, S.E.hp - 5);
            } else {
              showParryBanner('CLOSE DODGE! +ANTI-MAGIC');
            }
            emitHud();
          }
        }
      }

      if (remove || (b.kind !== 'antimagic' && S.drillMode === 'none' && S.phase !== 2)) {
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
    // Separate camera/steering yaw (S.A.ry) from character facing yaw (S.A.bodyRy) so turning around
    // with Down or running sideways faces the travel direction without whipping the camera around.
    if (S.exploreMode !== 'none') {
      while (S.A.ry > Math.PI) S.A.ry -= Math.PI * 2;
      while (S.A.ry < -Math.PI) S.A.ry += Math.PI * 2;
      let targetBodyRy = S.A.bodyRy;
      if (S.lock) {
        targetBodyRy = S.A.ry;
      } else if (S.A.st === 'run' && Math.hypot(S.A.vx, S.A.vz) > 0.35) {
        targetBodyRy = Math.atan2(S.A.vz, -S.A.vx);
      } else if (S.A.st === 'idle' && !dn() && !up() && (lt() || rt())) {
        targetBodyRy = S.A.ry;
      }
      let dBody = targetBodyRy - S.A.bodyRy;
      while (dBody > Math.PI) dBody -= Math.PI * 2;
      while (dBody < -Math.PI) dBody += Math.PI * 2;
      S.A.bodyRy += dBody * Math.min(1, 14 * dt);
    } else {
      const targetCamRy = Math.PI - clamp((S.E.z - S.A.z) * 0.08, -0.35, 0.35);
      let dCam = targetCamRy - S.A.ry;
      while (dCam > Math.PI) dCam -= Math.PI * 2;
      while (dCam < -Math.PI) dCam += Math.PI * 2;
      S.A.ry += dCam * Math.min(1, 10 * dt);

      let targetBodyRy = targetCamRy;
      if (S.lock && S.A.st === 'run' && S.sceneName === 'wild') {
        targetBodyRy = Math.PI;
      } else if (!S.lock && S.A.st === 'run' && Math.hypot(S.A.vx, S.A.vz) > 0.35) {
        targetBodyRy = Math.atan2(S.A.vz, -S.A.vx);
      } else if (!S.lock && S.A.st === 'dodge' && Math.hypot(S.A.dx, S.A.dz) > 0.1) {
        targetBodyRy = Math.atan2(S.A.dz, -S.A.dx);
      }
      let dBody = targetBodyRy - S.A.bodyRy;
      while (dBody > Math.PI) dBody -= Math.PI * 2;
      while (dBody < -Math.PI) dBody += Math.PI * 2;
      S.A.bodyRy += dBody * Math.min(1, 16 * dt);
    }

    const onWildBridge =
      S.sceneName === 'wild' && -S.A.x >= -14.7 && -S.A.x <= -9.3 && Math.abs(S.A.z) <= 3.1;
    CA.root.position.set(S.A.z, onWildBridge ? 0.34 : 0, -S.A.x);
    CA.root.rotation.y = S.A.bodyRy;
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
    } else if (S.drillMode === 'magna') {
      CMagna.root.position.set(S.E.z, 0, -S.E.x);
      CMagna.root.rotation.y = Math.atan2(S.A.z - S.E.z, S.E.x - S.A.x);
      CE.root.visible = false;
    } else if (S.drillMode === 'heath') {
      CHeath.root.position.set(S.E.z, 0, -S.E.x);
      CHeath.root.rotation.y = Math.atan2(S.A.z - S.E.z, S.E.x - S.A.x);
      CE.root.visible = false;
    } else if (S.drillMode === 'lotus') {
      CLotus.root.position.set(S.E.z, 0, -S.E.x);
      CLotus.root.rotation.y = Math.atan2(S.A.z - S.E.z, S.E.x - S.A.x);
      CE.root.visible = false;
    } else if (S.drillMode === 'mars') {
      CMars.root.position.set(S.E.z, 0, -S.E.x);
      CMars.root.rotation.y = Math.atan2(S.A.z - S.E.z, S.E.x - S.A.x);
      CE.root.visible = false;
    } else if (S.drillMode === 'noelleBubble') {
      CE.root.visible = false;
    }

    // Animate Noelle's swirling Water Magic trap bubble & helpless flailing inside!
    if (noelleBubbleGroup.visible) {
      const bob = Math.sin(S.t * 3.1) * 0.14;
      const pulse = 0.96 + Math.sin(S.t * 5.2) * 0.045;
      noelleBubbleGroup.position.set(CNoelle.root.position.x, 1.56 + bob, CNoelle.root.position.z);
      noelleBubbleGroup.scale.setScalar(pulse * (S.drillMode === 'noelleBubble' ? 0.85 + 0.15 * (S.E.hp / 100) : 1));
      nbRing1.rotation.z = S.t * 2.6;
      nbRing2.rotation.z = -S.t * 2.1;
      nbRing2.rotation.y = S.t * 1.4;
      nbBaseFoam.rotation.z = S.t * 3.2;
      for (let i = 0; i < nbDrops.length; i++) {
        const a = S.t * 2.4 + (i / nbDrops.length) * Math.PI * 2;
        nbDrops[i].position.set(Math.cos(a) * 1.88, Math.sin(S.t * 3.8 + i) * 0.72, Math.sin(a) * 1.88);
      }
      CNoelle.root.position.y = 0.36 + bob;
      CNoelle.armL.rotation.x = -2.2 + Math.sin(S.t * 9.2) * 0.35;
      CNoelle.armR.rotation.x = -2.2 - Math.sin(S.t * 9.2) * 0.35;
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
    if (CMagna.root.visible && !scriptedRigs.has(CMagna)) {
      applyHumanIdle(CMagna, S.t, dt, 0.8, speaker === 'Magna');
    }
    if (CNoelle.root.visible && !scriptedRigs.has(CNoelle) && !noelleBubbleGroup.visible) {
      applyHumanIdle(CNoelle, S.t, dt, 1.5, speaker === 'Noelle');
    }
    if (CLuck.root.visible && !scriptedRigs.has(CLuck)) {
      applyHumanIdle(CLuck, S.t, dt, 2.4, speaker === 'Luck');
    }
    if (CVanessa.root.visible && !scriptedRigs.has(CVanessa)) {
      applyHumanIdle(CVanessa, S.t, dt, 3.1, speaker === 'Vanessa');
    }
    if (CFinral.root.visible && !scriptedRigs.has(CFinral)) {
      applyHumanIdle(CFinral, S.t, dt, 3.9, speaker === 'Finral');
    }
    if (CHeath.root.visible && !scriptedRigs.has(CHeath)) {
      applyHumanIdle(CHeath, S.t, dt, 1.2, speaker === 'Heath Grice');
    }
    if (CLotus.root.visible && !scriptedRigs.has(CLotus)) {
      applyHumanIdle(CLotus, S.t, dt, 2.0, speaker === 'Lotus');
    }
    if (CMars.root.visible && !scriptedRigs.has(CMars)) {
      applyHumanIdle(CMars, S.t, dt, 0.9, speaker === 'Mars');
    }
    if (CKlaus.root.visible && !scriptedRigs.has(CKlaus)) {
      applyHumanIdle(CKlaus, S.t, dt, 3.2, speaker === 'Klaus');
    }
    if (CMimosa.root.visible && !scriptedRigs.has(CMimosa)) {
      applyHumanIdle(CMimosa, S.t, dt, 4.4, speaker === 'Mimosa');
    }
    if (Vil1.root.visible && !scriptedRigs.has(Vil1)) {
      applyHumanIdle(Vil1, S.t, dt, 2.6, speaker === 'Villager');
    }
    if (Vil2.root.visible && !scriptedRigs.has(Vil2)) {
      applyHumanIdle(Vil2, S.t, dt, 4.1, false);
    }
    CAP.forEach((capObj, idx) => {
      if (capObj.m.root.visible && !scriptedRigs.has(capObj.m)) {
        poseSeatedCaptain(capObj.m, idx, S.t, dt, speaker === capObj.n);
      }
    });

    // Floating Spell Grimoires (hinged open with pages & spinning inner arcane sigil facing the character!)
    floaters.forEach((f) => {
      f.k = lerp(f.k, f.shouldShow() ? 1 : 0, 0.18);
      f.group.visible = f.k > 0.03;
      if (!f.group.visible) return;
      const r = f.rig.root;
      const y = r.rotation.y;
      const s = f.side;
      const fx = r.position.x + Math.cos(y) * 0.9 * s + Math.sin(y) * 0.42;
      const fy = r.position.y + 1.66 + Math.sin(S.t * 2.5) * 0.06;
      const fz = r.position.z - Math.sin(y) * 0.9 * s + Math.cos(y) * 0.42;
      f.group.position.set(fx, fy, fz);
      // Aim local +Z (the open parchment pages & inner sigil) directly toward the caster's face
      const yawToChar = Math.atan2(r.position.x - fx, r.position.z - fz);
      f.group.rotation.order = 'YXZ';
      f.group.rotation.set(-0.22 * f.k, yawToChar, 0);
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
      const pl = g.userData.pl as THREE.Sprite | undefined;
      if (pl) {
        pl.scale.setScalar(0.4 + S.grimGlowAlpha * 1.3 + Math.sin(S.t * 3) * 0.05);
      }
    }

    // Keep scene-appropriate fog ranges (interiors, wilderness, capital, giant Colosseum)
    if (S.sceneName === 'colo') {
      sceneFog.near = 88;
      sceneFog.far = 265;
    } else if (S.sceneName === 'wild') {
      sceneFog.near = 34;
      sceneFog.far = 138;
    } else if (S.sceneName === 'bulls') {
      if (world.bullsExtGroup.visible) {
        sceneFog.near = 88;
        sceneFog.far = 280;
      } else {
        sceneFog.near = 40;
        sceneFog.far = 110;
      }
    } else if (S.sceneName === 'saussy') {
      sceneFog.near = S.saussyMistCleared ? 42 : 13;
      sceneFog.far = S.saussyMistCleared ? 180 : 52;
    } else if (S.sceneName === 'dungeon') {
      sceneFog.near = 30;
      sceneFog.far = 105;
    } else if (S.sceneName === 'hage' && world.churchInteriorGroup.visible) {
      sceneFog.near = 18;
      sceneFog.far = 52;
    } else if (S.sceneName === 'hage' && world.towerInteriorGroup.visible) {
      sceneFog.near = 26;
      sceneFog.far = 76;
    } else {
      sceneFog.near = 96;
      sceneFog.far = 420;
    }

    world.updateWorld(S.t, S.sceneName);
    sound.setCombatMode(!S.cine && S.phase > 0 && !S.lock);

    // Detect closest NPC or Mansion Door to interact with across all playable areas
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
    } else if (S.exploreMode === 'roam' && !S.lock && !isTalkingNpc && !dialogueState) {
      const candidates: Array<{ id: number; name: string; role: string; lines: string[]; x: number; z: number }> = [];
      const addRig = (
        id: number,
        rig: CharacterRig,
        name: string,
        role: string,
        lines: string[],
      ) => {
        if (!rig.root.visible) return;
        candidates.push({ id, name, role, lines, x: rig.root.position.x, z: rig.root.position.z });
      };
      addRig(-10, Orsi, 'Father Orsi', 'Hage Church Pastor', [
        'Keep up your training, Asta—and stop shouting during morning prayers!',
        'You and Yuno are the pride of this little village.',
      ]);
      addRig(-11, Lily, 'Sister Lily', 'Hage Church Sister', [
        'Oh Asta, you’re always so full of energy. Please be careful on your journey!',
        'Make sure you write home to Nash and the kids once you become a Magic Knight.',
      ]);
      addRig(-12, Nash, 'Nash', 'Village Kid', [
        'No way a guy without magic is becoming Wizard King! …Wait, prove me wrong!',
      ]);
      addRig(-1, CY, 'Yuno', 'Wind Mage Rival', [
        'Don’t fall behind, Asta. I’m taking the Wizard King title first.',
        'Keep your eyes sharp—powerful mana always hides near ancient ruins.',
      ]);
      addRig(-20, CYa, 'Captain Yami', 'Black Bulls Captain', [
        'Quit slacking and get to training, kid. Surpass your limits right here.',
        'Try not to demolish the whole mansion while I’m in the bathroom.',
      ]);
      addRig(-21, CMagna, 'Magna Swing', 'Fire Magic Senior', [
        'Heh! Real men solve everything with Fireballs and grit!',
        'Once you’re warmed up, come find me and we’ll run another round!',
      ]);
      addRig(-22, CNoelle, 'Noelle Silva', 'Royal Water Mage', [
        'D-Don’t stare at me, Bakasta! I’m only practicing my mana control!',
        'At least I didn’t get knocked out by that crazy Diamond Kingdom mage.',
      ]);
      addRig(-23, CLuck, 'Luck Voltia', 'Lightning Mage', [
        'Hey! Hey! You look fired up—wanna fight right now?!',
        'I can sense someone crazy strong hiding deeper inside this place!',
      ]);
      addRig(-24, CVanessa, 'Vanessa Enoteca', 'Thread Magic Mage', [
        'Aww, look how tense you are, rookie. Come grab a seat and relax by the hearth!',
      ]);
      addRig(-25, CFinral, 'Finral Roulacase', 'Spatial Magic Mage', [
        'Need a ride to Saussy Village or the Capital? My portals are warmed up!',
      ]);
      addRig(-26, CKlaus, 'Klaus Lunettes', 'Golden Dawn Senior', [
        'Stay in formation! These ancient border dungeons are riddled with traps.',
      ]);
      addRig(-27, CMimosa, 'Mimosa Vermillion', 'Golden Dawn Healer', [
        'Let me know if you get hurt—my Plant Recovery Magic can patch you right up!',
      ]);
      addRig(-28, Vil1, 'Elder Villager', 'Saussy Resident', [
        'The winter mist froze our square overnight—thank goodness the Magic Knights came.',
      ]);
      addRig(-29, Vil2, 'Saussy Child', 'Local Villager', [
        'Whoa! That huge black sword looks way cooler than fire magic!',
      ]);
      // Interactive Mansion Entrance / Exit Doors!
      if (S.roamPlace === 'bulls') {
        candidates.push({
          id: -901,
          name: 'Enter Great Hall',
          role: 'Black Bulls Mansion',
          lines: ['Step inside the massive double-staircase great hall.'],
          x: 0,
          z: -9.5,
        });
      } else if (S.roamPlace === 'bullsHall') {
        candidates.push({
          id: -902,
          name: 'Step Outside',
          role: 'Mansion Courtyard',
          lines: ['Step back out into the Black Bulls Mansion courtyard.'],
          x: 0,
          z: 10.5,
        });
      }
      let best: { id: number; name: string; role: string; lines: string[]; x: number; z: number } | null = null;
      let bestD = 3.25;
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        const d = Math.hypot(c.x - S.A.z, c.z - -S.A.x);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      nearestNpc = best;
    } else if (S.exploreMode === 'none') {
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
    const dynamicFovBoost = (S.A.isSprinting && !isCineShot ? 6.5 : 0) + (S.surgeTimer > 0 && !isCineShot ? 3.5 : 0);
    camera.fov = (CD.fov + dynamicFovBoost + S.shake * (reducedShake ? 1 : 5)) * (camera.aspect < 1 ? 1.35 : 1);
    camera.updateProjectionMatrix();
    rimLight.intensity = isCineShot ? 1.15 : 0.55;

    if (!S.started) {
      sun.target.position.set(S.look.x, 0, S.look.z);
      sun.position.set(S.look.x - 10, 18, S.look.z + 12);
      if (!contextLost) {
        titleAutoTimer += dt;
        if (titleAutoTimer >= 7.5 && titleSwitchTimer === null) {
          titleAutoTimer = 0;
          transitionTitleLocation((titleLocationIndex + 1) % TITLE_LOCATIONS.length);
        }
      }
    } else {
      sun.target.position.set(S.A.z * 0.5, 0, -S.A.x - 4);
      sun.position.set(S.A.z * 0.5 - 7, 12, -S.A.x + 7);
    }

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
      updateCharacterClothPhysics(allClothRigs, dt, S.t);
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
        mmPlayerBeacon.rotation.y = S.A.bodyRy;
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
        mmGoalBeacon.visible = S.exploreMode === 'capital' || Boolean(S.roamGoal);
        if (mmGoalBeacon.visible) {
          const gx = S.exploreMode === 'capital' ? 0 : (S.roamGoal?.x ?? 0);
          const gz = S.exploreMode === 'capital' ? -24.0 : (S.roamGoal?.z ?? 0);
          mmGoalBeacon.position.set(gx, 3.4 + Math.sin(S.t * 3.5) * 0.2, gz);
          mmGoalBeacon.rotation.y = S.t * 2.2;
        }

        const indoorHall = S.sceneName === 'hage' && world.towerInteriorGroup.visible;
        const camH = indoorHall ? 13.5 : S.exploreMode !== 'none' ? 24 : 21;
        const camBack = indoorHall ? 9.5 : S.exploreMode !== 'none' ? 18.5 : 16.5;
        minimapCam.aspect = minimapRect.w / minimapRect.h;
        minimapCam.updateProjectionMatrix();
        if (S.exploreMode !== 'none') {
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

  // Multi-location Title Screen showcase (no Asta, no spoilers; only canonical ambient residents)

  const hideAllTitleActors = () => {
    CA.root.visible = false;
    CE.root.visible = false;
    CY.root.visible = false;
    CN.root.visible = false;
    CS.root.visible = false;
    CYa.root.visible = false;
    Orsi.root.visible = false;
    Nash.root.visible = false;
    Lily.root.visible = false;
    TowerMaster.root.visible = false;
    Thief.root.visible = false;
    thiefPendant.visible = false;
    antiBirdGroup.visible = false;
    noelleBubbleGroup.visible = false;
    ch3Cast.forEach((c) => (c.root.visible = false));
    ch4Cast.forEach((c) => (c.root.visible = false));
    CAP.forEach((c) => (c.m.root.visible = false));
    S.yunoCaptive = false;
    S.ch2Active = false;
    S.E.visible = false;
    world.spatialPortal.visible = false;
    world.seaDragonDome.visible = false;
    world.marsCrystalSpikes.visible = false;
    world.dungeonVaultSword.visible = false;
    yunoWindRings.forEach((r) => (r.visible = false));
    ceremonyGroup.visible = false;
    yunoFourLeafGrim.visible = false;
    astaBlackBullCloak.visible = false;
    if (S.fiveLeafGrimoire) {
      scene.remove(S.fiveLeafGrimoire);
      S.fiveLeafGrimoire = null;
    }
    grimoireGlow.intensity = 0;
  };

  interface TitleLocation {
    label: string;
    cam: (s: number) => [THREE.Vector3, THREE.Vector3, number, number];
    setup: () => void;
  }

  const TITLE_LOCATIONS: TitleLocation[] = [
    {
      label: 'Hage Village · Parish Church & Demon Skull',
      cam: (s) => [
        V(Math.sin(s * 0.16) * 2.4, 6.2 + Math.cos(s * 0.2) * 0.35, 22.0 - Math.min(s, 9) * 0.25),
        V(-8.2, 4.4, -14.0),
        52,
        4.5,
      ],
      setup: () => {
        S.sceneName = 'hage';
        S.sceneLabel = 'Hage Village · Parish Church';
        world.setBullsExterior(false);
        Orsi.root.visible = true;
        Orsi.root.position.set(-4.2, 0, -5.2);
        Orsi.root.rotation.y = 0.2;
        Lily.root.visible = true;
        Lily.root.position.set(2.8, 0, -4.4);
        Lily.root.rotation.y = -0.25;
        Nash.root.visible = true;
        Nash.root.position.set(-1.3, 0, -2.5);
        Nash.root.rotation.y = 0.15;
        applySceneAtmosphere('hage', 'church');
      },
    },
    {
      label: 'Hage Village · Grimoire Tower',
      cam: (s) => [
        V(-1.6 + Math.sin(s * 0.18) * 1.2, 4.8 + Math.cos(s * 0.22) * 0.3, 8.2),
        V(-3.4, 9.6, -21.0),
        56,
        4.5,
      ],
      setup: () => {
        S.sceneName = 'hage';
        S.sceneLabel = 'Hage Village · Grimoire Tower';
        world.setBullsExterior(false);
        applySceneAtmosphere('hage', 'towerExterior');
      },
    },
    {
      label: 'Royal Capital · Clover Boulevard',
      cam: (s) => [
        V(-5.5 + Math.sin(s * 0.15) * 2.2, 13.8, 56.0 - Math.min(s, 9) * 1.1),
        V(-6.5, 5.2, -16.0),
        54,
        4.2,
      ],
      setup: () => {
        S.sceneName = 'capital';
        S.sceneLabel = 'Royal Capital';
        world.setBullsExterior(false);
        applySceneAtmosphere('capital');
      },
    },
    {
      label: 'Royal Capital · Exam Colosseum',
      cam: (s) => [V(-44 + s * 1.5, 25, 44 - s * 0.9), V(-6.5, 6.8, -4), 54, 4.5],
      setup: () => {
        S.sceneName = 'colo';
        S.sceneLabel = 'Entrance Exam Colosseum';
        world.setBullsExterior(false);
        CAP.forEach((c) => (c.m.root.visible = true));
        CYa.root.visible = true;
        CYa.root.position.set(2, 7.2, -35.0);
        CYa.root.rotation.y = 0;
        sitPose(CYa, true);
        applySceneAtmosphere('colo');
      },
    },
    {
      label: 'Black Bulls · Courtyard',
      cam: (s) => [
        V(-18.5 + s * 1.6, 13.0 - s * 0.3, 33.5 - s * 1.1),
        V(-5.5, 11.8, -17.5),
        56,
        3.5,
      ],
      setup: () => {
        S.sceneName = 'bulls';
        S.sceneLabel = 'Black Bulls Hideout';
        applySceneAtmosphere('bulls');
        world.setBullsExterior(true);
        scene.background = new THREE.Color(0x5d7ba3);
        sceneFog.color.setHex(0x7c97ba);
        sceneFog.near = 72;
        sceneFog.far = 215;
        hemiLight.color.setHex(0xd4e6fa);
        hemiLight.groundColor.setHex(0x4d5d44);
        hemiLight.intensity = 0.85;
        sun.color.setHex(0xfff0d4);
        sun.intensity = 1.28;
      },
    },
    {
      label: 'Black Bulls · Great Hall',
      cam: (s) => [V(-11.2 + s * 0.5, 5.8, 13.0), V(-2.2, 3.8, -13.2), 58, 4.5],
      setup: () => {
        S.sceneName = 'bulls';
        S.sceneLabel = 'Black Bulls Great Hall';
        world.setBullsExterior(false);
        CYa.root.visible = true;
        CYa.root.position.set(0.2, 0, -4.8);
        CYa.root.rotation.y = 0;
        sitPose(CYa, false);
        CMagna.root.visible = true;
        CMagna.root.position.set(2.4, 0, 1.6);
        CMagna.root.rotation.y = -0.7;
        CNoelle.root.visible = true;
        CNoelle.root.position.set(-4.6, 0, -0.8);
        CNoelle.root.rotation.y = 0.6;
        CLuck.root.visible = true;
        CLuck.root.position.set(-6.2, 0, -4.8);
        CLuck.root.rotation.y = 0.4;
        CVanessa.root.visible = true;
        CVanessa.root.position.set(6.4, 0, -4.0);
        CVanessa.root.rotation.y = -0.6;
        CFinral.root.visible = true;
        CFinral.root.position.set(3.8, 0, -5.2);
        CFinral.root.rotation.y = -0.4;
        applySceneAtmosphere('bulls');
      },
    },
    {
      label: 'Saussy Village',
      cam: (s) => [V(-8.2 + s * 0.45, 5.0, 11.2), V(-2.4, 1.9, -4.2), 52, 5.0],
      setup: () => {
        S.sceneName = 'saussy';
        S.sceneLabel = 'Saussy Village';
        S.saussyMistCleared = true;
        world.setBullsExterior(false);
        Vil1.root.visible = true;
        Vil1.root.position.set(-5.8, 0, -4.6);
        Vil1.root.rotation.y = 0.5;
        Vil2.root.visible = true;
        Vil2.root.position.set(-4.2, 0, -5.8);
        Vil2.root.rotation.y = 0.25;
        applySceneAtmosphere('saussy');
      },
    },
    {
      label: 'Border Dungeon · Inner Vault',
      cam: (s) => [V(-10.2 + s * 0.65, 6.0, 12.4), V(-2.8, 2.4, -7.2), 54, 4.8],
      setup: () => {
        S.sceneName = 'dungeon';
        S.sceneLabel = 'Border Dungeon';
        world.setBullsExterior(false);
        world.dungeonVaultSword.visible = true;
        applySceneAtmosphere('dungeon');
      },
    },
  ];

  const applyTitleLocation = (index: number) => {
    const wrapped = ((index % TITLE_LOCATIONS.length) + TITLE_LOCATIONS.length) % TITLE_LOCATIONS.length;
    titleLocationIndex = wrapped;
    titleAutoTimer = 0;
    hideAllTitleActors();
    TITLE_LOCATIONS[wrapped].setup();
    setShot('title', true);
    emitHud();
  };

  const transitionTitleLocation = (index: number) => {
    if (S.started || disposed) return;
    if (titleSwitchTimer !== null) {
      window.clearTimeout(titleSwitchTimer);
      titleSwitchTimer = null;
    }
    titleLocationFade = true;
    emitHud();
    titleSwitchTimer = window.setTimeout(() => {
      titleSwitchTimer = null;
      if (S.started || disposed) {
        titleLocationFade = false;
        return;
      }
      applyTitleLocation(index);
      window.requestAnimationFrame(() => {
        if (!disposed) {
          titleLocationFade = false;
          emitHud();
        }
      });
    }, 240);
  };

  // Start rendering title backdrop immediately across curated locations
  applyTitleLocation(0);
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
    if (k.startsWith('arrow') || k === ' ' || k === 'enter' || (k === 'tab' && S.started && S.sword && demonDwellerUnlocked && !paused)) {
      e.preventDefault();
    }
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
        if (S.exploreMode !== 'none') {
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
    if (camDragActive && S.exploreMode !== 'none' && !S.lock && !paused && !contextLost) {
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
    applyTitleLocation((titleLocationIndex + 1) % TITLE_LOCATIONS.length);
    sound.setCombatMode(false);
    emitHud();
  };

  const runRoam = (place: RoamPlace) => {
    activeRunId++;
    clearStoryUi();
    resetCombatActors();
    chainSys.clearAll();
    Orsi.root.visible = Nash.root.visible = Lily.root.visible = false;
    TowerMaster.root.visible = false;
    CE.root.visible = CN.root.visible = CS.root.visible = CYa.root.visible = CY.root.visible = false;
    CAP.forEach((c) => (c.m.root.visible = false));
    ch3Cast.forEach((c) => (c.root.visible = false));
    ch4Cast.forEach((c) => (c.root.visible = false));

    S.started = true;
    S.lock = false;
    S.cine = false;
    S.phase = 0;
    S.sword = true;
    S.drillMode = 'none';
    S.roamGoal = null;
    S.roamPlace = place;
    S.A.hp = 100;
    S.A.guardStamina = 100;
    S.A.st = 'idle';
    S.A.vx = 0;
    S.A.vz = 0;
    S.A.ry = Math.PI;
    S.A.bodyRy = Math.PI;
    astaBlackBullCloak.visible = place !== 'hage' && place !== 'capital';
    sound.setCombatMode(false);

    if (place === 'capital') {
      S.exploreMode = 'capital';
      S.sceneName = 'capital';
      S.sceneLabel = 'Royal Capital · Free Roam';
      S.A.x = -62;
      S.A.z = 0;
      CY.root.visible = true;
      CY.root.position.set(1.5, 0, -18.5);
      applySceneAtmosphere('capital');
    } else {
      S.exploreMode = 'roam';
      if (place === 'hage') {
        S.sceneName = 'hage';
        S.sceneLabel = 'Hage Village · Free Roam';
        S.A.x = -4;
        S.A.z = 0;
        Orsi.root.visible = true;
        Orsi.root.position.set(-4.5, 0, -5.2);
        Lily.root.visible = true;
        Lily.root.position.set(2.8, 0, -4.4);
        Nash.root.visible = true;
        Nash.root.position.set(-1.5, 0, -2.5);
        CY.root.visible = true;
        CY.root.position.set(4.8, 0, -7.2);
        applySceneAtmosphere('hage', 'church');
      } else if (place === 'bulls') {
        S.sceneName = 'bulls';
        S.sceneLabel = 'Black Bulls Mansion · Courtyard';
        world.setBullsExterior(true);
        S.A.x = -3.8;
        S.A.z = 0;
        CYa.root.visible = true;
        CYa.root.position.set(2.2, 0, -2.4);
        sitPose(CYa, false);
        CMagna.root.visible = true;
        CMagna.root.position.set(-3.8, 0, -1.5);
        CNoelle.root.visible = true;
        CNoelle.root.position.set(-5.8, 0, 1.8);
        CLuck.root.visible = true;
        CLuck.root.position.set(6.2, 0, 1.2);
        CVanessa.root.visible = true;
        CVanessa.root.position.set(4.5, 0, -4.6);
        CFinral.root.visible = true;
        CFinral.root.position.set(4.2, 0, 2.2);
        world.spatialPortal.visible = true;
        scene.background = new THREE.Color(0x5d7ba3);
        sceneFog.color.setHex(0x7c97ba);
        sceneFog.near = 72;
        sceneFog.far = 215;
      } else if (place === 'bullsHall') {
        S.sceneName = 'bulls';
        S.sceneLabel = 'Black Bulls Mansion · Great Hall';
        world.setBullsExterior(false);
        S.A.x = -4.0;
        S.A.z = 0;
        CYa.root.visible = true;
        CYa.root.position.set(0.2, 0, -4.8);
        sitPose(CYa, false);
        CMagna.root.visible = true;
        CMagna.root.position.set(2.4, 0, 1.6);
        CNoelle.root.visible = true;
        CNoelle.root.position.set(-4.6, 0, -0.8);
        CLuck.root.visible = true;
        CLuck.root.position.set(-6.2, 0, -4.8);
        CVanessa.root.visible = true;
        CVanessa.root.position.set(6.4, 0, -4.0);
        CFinral.root.visible = true;
        CFinral.root.position.set(3.8, 0, -5.2);
        applySceneAtmosphere('bulls');
      } else if (place === 'saussy') {
        S.sceneName = 'saussy';
        S.sceneLabel = 'Saussy Village · Free Roam';
        S.saussyMistCleared = true;
        S.A.x = -4.8;
        S.A.z = 0;
        CMagna.root.visible = true;
        CMagna.root.position.set(-3.4, 0, -2.5);
        CNoelle.root.visible = true;
        CNoelle.root.position.set(3.2, 0, -2.2);
        Vil1.root.visible = true;
        Vil1.root.position.set(-5.8, 0, -4.6);
        Vil2.root.visible = true;
        Vil2.root.position.set(-4.2, 0, -5.8);
        applySceneAtmosphere('saussy');
      } else {
        S.sceneName = 'dungeon';
        S.sceneLabel = 'Border Dungeon · Free Roam';
        S.A.x = -4.0;
        S.A.z = 0;
        CY.root.visible = true;
        CY.root.position.set(3.2, 0, -2.0);
        CNoelle.root.visible = true;
        CNoelle.root.position.set(-2.4, 0, 2.2);
        CLuck.root.visible = true;
        CLuck.root.position.set(1.8, 0, 2.6);
        CKlaus.root.visible = true;
        CKlaus.root.position.set(4.8, 0, -3.4);
        CMimosa.root.visible = true;
        CMimosa.root.position.set(5.4, 0, -1.2);
        world.dungeonVaultSword.visible = true;
        applySceneAtmosphere('dungeon');
      }
    }
    setShot('follow', true);
    persistProgress(false, { roamPlace: place });
    showHint(
      demonDwellerUnlocked
        ? 'WASD Move · E Talk / Doors · Enter Slash · V / Tab Switch Sword'
        : 'WASD / Arrows Move · Drag Mouse Look · E Talk / Enter Doors · Enter Slash',
    );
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
    startChapter3: () => {
      sound.unlock();
      void runChapter3();
    },
    startChapter4: () => {
      sound.unlock();
      void runChapter4();
    },
    startRoam: (place: RoamPlace) => {
      sound.unlock();
      runRoam(place);
    },
    continueSavedGame: () => {
      sound.unlock();
      if (!savedProgress) {
        void runChapter1();
        return;
      }
      demonDwellerUnlocked = savedProgress.demonDwellerUnlocked;
      equippedSword = demonDwellerUnlocked && savedProgress.equippedSword === 'dweller' ? 'dweller' : 'slayer';
      storyFlags = savedProgress.storyFlags ? { ...savedProgress.storyFlags } : {};
      if (savedProgress.perception) {
        perception.importState(savedProgress.perception);
      }
      syncSwordMesh();
      if (savedProgress.roamPlace) {
        runRoam(savedProgress.roamPlace);
      } else if (savedProgress.chapter === 4) {
        void runChapter4();
      } else if (savedProgress.chapter === 3) {
        void runChapter3();
      } else if (savedProgress.chapter === 2) {
        void runChapter2();
      } else {
        void runChapter1();
      }
    },
    saveGame: () => {
      if (!S.started) return;
      persistProgress(true);
    },
    clearSave: () => {
      deleteSavedProgress();
      savedProgress = null;
      demonDwellerUnlocked = false;
      equippedSword = 'slayer';
      highestChapter = 1;
      completedChapters = [];
      storyFlags = {};
      perception.reset();
      syncSwordMesh();
      showSaveNotice('Save Cleared');
    },
    switchSword: (sword?: SwordId) => switchSword(sword),
    restart: () => {
      sound.unlock();
      if (S.chapter === 4) void runChapter4();
      else if (S.chapter === 3) void runChapter3();
      else if (S.chapter === 2) void runChapter2();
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
    exportGlbAsset: async (assetId: ExportableAssetId) => {
      const targetMap: Record<ExportableAssetId, THREE.Object3D> = {
        asta: CA.root,
        yuno: CY.root,
        lily: Lily.root,
        orsi: Orsi.root,
        magna: CMagna.root,
        sekke: CS.root,
        noelle: CNoelle.root,
        yami: CYa.root,
        heath: CHeath.root,
        lotus: CLotus.root,
        mars: CMars.root,
        revchi: CE.root,
        klaus: CKlaus.root,
        mimosa: CMimosa.root,
        luck: CLuck.root,
        vanessa: CVanessa.root,
        finral: CFinral.root,
        saussy_village: world.saussyGroup,
        colosseum: world.coloGroup,
        hage: world.hageGroup,
        capital: world.capitalGroup,
        bulls_hall: world.bullsGroup,
        bulls_ext: world.bullsExtGroup,
        dungeon: world.dungeonGroup,
      };
      const source = targetMap[assetId];
      if (!source) return;
      const clone = source.clone(true);
      clone.visible = true;
      clone.position.set(0, 0, 0);
      clone.rotation.set(0, 0, 0);
      clone.scale.setScalar(1);
      // Remove Sprite / Light helpers so Godot 4.8 imports pure PBR meshes cleanly
      const toRemove: THREE.Object3D[] = [];
      clone.traverse((obj) => {
        obj.visible = true;
        if (obj instanceof THREE.Sprite || obj instanceof THREE.Light || obj instanceof THREE.Points) {
          toRemove.push(obj);
        }
      });
      toRemove.forEach((obj) => obj.parent?.remove(obj));
      clone.updateMatrixWorld(true);

      const exporter = new GLTFExporter();
      const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
        exporter.parse(
          clone,
          (result) => {
            if (result instanceof ArrayBuffer) {
              resolve(result);
            } else {
              const encoded = new TextEncoder().encode(JSON.stringify(result));
              resolve(encoded.buffer);
            }
          },
          (err) => reject(err),
          { binary: true, onlyVisible: false },
        );
      });
      const blob = new Blob([buffer], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${assetId}.glb`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showSaveNotice(`Exported ${assetId}.glb`);
    },
    pressKey: (key: string) => handleKeyDown(key),
    releaseKey: (key: string) => handleKeyUp(key),
    triggerAttack: () => performAttack(),
    setBlocking: (active: boolean) => setBlockActive(active),
    setSprinting: (active: boolean) => setSprinting(active),
    triggerDodge: () => performDodge(),
    triggerWave: () => performWave(),
    triggerDashStrike: () => performDashStrike(),
    selectTitleLocation: (index: number) => transitionTitleLocation(index),
    cycleTitleLocation: (dir: 1 | -1) => transitionTitleLocation(titleLocationIndex + dir),
    dispose: () => {
      disposed = true;
      if (titleSwitchTimer !== null) {
        window.clearTimeout(titleSwitchTimer);
        titleSwitchTimer = null;
      }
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
