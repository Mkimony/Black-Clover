import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createArenaSandTexture,
  createBookshelfTexture,
  createBrickWallTexture,
  createCobbleRoadTexture,
  createDirtRoadTexture,
  createDungeonFloorTexture,
  createDungeonWallTexture,
  createGrassTexture,
  createMagicCircleTexture,
  createRadialGlowTexture,
  createRoofTileTexture,
  createStainedGlassTexture,
  createStoneCourtyardTexture,
  createSunRayTexture,
  createTimberFrameTexture,
  createTravertineStoneTexture,
  createVoxelFaceTexture,
  createWaterTexture,
  createWoodPlankTexture,
} from './textures';
import { SceneName } from './types';

export type HageMode = 'church' | 'churchInterior' | 'towerInterior' | 'towerExterior' | 'flashback';

function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map((g) => (g.index ? g.toNonIndexed() : g));
  const merged = mergeGeometries(normalized, false);
  normalized.forEach((g) => g.dispose());
  return merged;
}

function stdMat(
  color: number,
  roughness = 0.85,
  metalness = 0.05,
  map?: THREE.Texture,
  doubleSide = false,
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    map: map ?? null,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  castShadow = false,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

export interface WorldHandles {
  ground: THREE.Mesh;
  groundMat: THREE.MeshStandardMaterial;
  hageGroup: THREE.Group;
  towerGroup: THREE.Group;
  towerInteriorGroup: THREE.Group;
  churchInteriorGroup: THREE.Group;
  flashbackGroup: THREE.Group;
  sendOffGroup: THREE.Group;
  wildGroup: THREE.Group;
  capitalGroup: THREE.Group;
  coloGroup: THREE.Group;
  bullsGroup: THREE.Group;
  bullsExtGroup: THREE.Group;
  saussyGroup: THREE.Group;
  dungeonGroup: THREE.Group;
  marsCrystalSpikes: THREE.Group;
  dungeonVaultSword: THREE.Group;
  dungeonVaultLight: THREE.PointLight;
  spatialPortal: THREE.Group;
  seaDragonDome: THREE.Mesh;
  worldTreeGroup: THREE.Group;
  broomYuno: THREE.Group;
  broomAsta: THREE.Group;
  sunRays: THREE.Mesh[];
  sunDisc: THREE.Mesh;
  halo: THREE.Sprite;
  campLight: THREE.PointLight;
  campFlames: THREE.Mesh[];
  grassLeaves: THREE.InstancedMesh;
  resolveCapitalCollision: (worldX: number, worldZ: number, radius?: number) => { x: number; z: number };
  getCapitalCitizens: () => ReadonlyArray<{ id: number; name: string; role: string; lines: string[]; x: number; z: number }>;
  setTalkingCitizen: (id: number | null, faceX?: number, faceZ?: number) => void;
  setScene: (name: SceneName, hageMode?: HageMode | boolean) => void;
  setBullsExterior: (on: boolean) => void;
  updateWorld: (time: number, sceneName: SceneName) => void;
  showWorldTree: (tw: (ms: number, fn: (k: number) => void) => Promise<void>) => Promise<void>;
  hideWorldTree: (tw: (ms: number, fn: (k: number) => void) => Promise<void>) => void;
}

export function buildWorld(
  scene: THREE.Scene,
  anisotropy: number,
  isSoftwareGl: boolean,
): WorldHandles {
  const grassTex = createGrassTexture(anisotropy);
  const courtyardTex = createStoneCourtyardTexture(anisotropy, '#d2c29d', '#8e7d61', 5);
  const coloSandTex = createArenaSandTexture(anisotropy, 12);
  const coloBorderTex = createStoneCourtyardTexture(anisotropy, '#d8cbb0', '#96876d', 12);
  const travertineTex = createTravertineStoneTexture(anisotropy, 14, 3);
  const tierMasonryTex = createTravertineStoneTexture(anisotropy, 18, 1);
  const brickTex = createBrickWallTexture(anisotropy, '#a66248', 3, 1.5);
  const stoneTex = createBrickWallTexture(anisotropy, '#8f8d88', 4, 2);
  const woodTex = createWoodPlankTexture(anisotropy, '#7a5233');
  const dirtRoadTex = createDirtRoadTexture(anisotropy, 1, 9);
  const cobbleTex = createCobbleRoadTexture(anisotropy, 2, 10);
  const timberWarmTex = createTimberFrameTexture(anisotropy, '#efe3ca', '#4f3320', 2, 2);
  const timberCreamTex = createTimberFrameTexture(anisotropy, '#e4d8c0', '#3d2719', 2, 2);
  const timberSlateTex = createTimberFrameTexture(anisotropy, '#d8d4c8', '#332922', 2, 2);
  // Window-less variants for townhouses (they now have real 3D windows)
  const townWarmTex = createTimberFrameTexture(anisotropy, '#efe3ca', '#4f3320', 2, 2, false);
  const townCreamTex = createTimberFrameTexture(anisotropy, '#e4d8c0', '#3d2719', 2, 2, false);
  const townSlateTex = createTimberFrameTexture(anisotropy, '#d8d4c8', '#332922', 2, 2, false);
  const roofRedTex = createRoofTileTexture(anisotropy, '#a64134', 3, 2);
  const roofBlueTex = createRoofTileTexture(anisotropy, '#33588b', 3, 2);
  const roofThatchTex = createRoofTileTexture(anisotropy, '#c49d4d', 3, 2);
  const bookshelfTex = createBookshelfTexture(anisotropy);
  const stainedGlassTex = createStainedGlassTexture(anisotropy);

  const waterTex = createWaterTexture(anisotropy);

  // Shared Minecraft-like blocky voxel crowd geometries, materials, palettes & scratch transforms
  const crowdFaceTex = createVoxelFaceTexture(
    {
      skinHex: '#e8c498',
      eyeHex: '#3c527a',
      browHex: '#3b2d22',
    },
    anisotropy,
  );
  const crowdSkinMat = stdMat(0xffffff, 0.74, 0.02);
  const crowdFaceMat = new THREE.MeshStandardMaterial({
    map: crowdFaceTex,
    color: 0xffffff,
    roughness: 0.74,
    metalness: 0.02,
  });

  const buildVoxelCrowdGeos = () => {
    const pPelvis = new THREE.BoxGeometry(0.54, 0.2, 0.3);
    pPelvis.translate(0, 0.08, 0);

    const pTorso = new THREE.BoxGeometry(0.56, 0.58, 0.32);
    pTorso.translate(0, 0.47, 0);

    const pCollar = new THREE.BoxGeometry(0.32, 0.12, 0.335);
    pCollar.translate(0, 0.73, 0.005);

    const pBelt = new THREE.BoxGeometry(0.58, 0.1, 0.34);
    pBelt.translate(0, 0.19, 0);

    const torsoGeo = mergeParts([pPelvis, pTorso, pCollar, pBelt]);

    const legParts: THREE.BufferGeometry[] = [];
    [-1, 1].forEach((s) => {
      const lx = s * 0.145;
      const leg = new THREE.BoxGeometry(0.25, 0.72, 0.26);
      leg.translate(lx, -0.38, 0);
      const boot = new THREE.BoxGeometry(0.26, 0.24, 0.3);
      boot.translate(lx, -0.86, 0.02);
      legParts.push(leg, boot);
    });
    const legsGeo = mergeParts(legParts);

    const sLeg = new THREE.BoxGeometry(0.24, 0.72, 0.25);
    sLeg.translate(0, -0.38, 0);
    const sBoot = new THREE.BoxGeometry(0.25, 0.24, 0.29);
    sBoot.translate(0, -0.86, 0.02);
    const singleLegGeo = mergeParts([sLeg, sBoot]);

    const hCube = new THREE.BoxGeometry(0.56, 0.56, 0.56);
    hCube.translate(0, 0.03, 0);
    const hNeck = new THREE.BoxGeometry(0.2, 0.14, 0.2);
    hNeck.translate(0, -0.3, 0);
    const headGeo = mergeParts([hCube, hNeck]);

    const facePatchGeo = new THREE.PlaneGeometry(0.54, 0.54);
    facePatchGeo.translate(0, 0.03, 0.283);

    const hairTop = new THREE.BoxGeometry(0.6, 0.14, 0.6);
    hairTop.translate(0, 0.32, 0);
    const hairBack = new THREE.BoxGeometry(0.58, 0.38, 0.1);
    hairBack.translate(0, 0.08, -0.26);
    const hairL = new THREE.BoxGeometry(0.08, 0.24, 0.2);
    hairL.translate(-0.28, 0.14, -0.02);
    const hairR = new THREE.BoxGeometry(0.08, 0.24, 0.2);
    hairR.translate(0.28, 0.14, -0.02);
    const sp1 = new THREE.BoxGeometry(0.18, 0.18, 0.18);
    sp1.rotateX(-0.15);
    sp1.translate(0, 0.42, -0.02);
    const sp2 = new THREE.BoxGeometry(0.15, 0.15, 0.15);
    sp2.rotateZ(0.28);
    sp2.translate(-0.17, 0.39, 0.02);
    const sp3 = new THREE.BoxGeometry(0.15, 0.15, 0.15);
    sp3.rotateZ(-0.28);
    sp3.translate(0.17, 0.39, 0.02);
    const hairGeo = mergeParts([hairTop, hairBack, hairL, hairR, sp1, sp2, sp3]);

    const aBody = new THREE.BoxGeometry(0.22, 0.68, 0.22);
    aBody.translate(0, -0.32, 0);
    const armGeo = mergeParts([aBody]);

    return { torsoGeo, legsGeo, singleLegGeo, headGeo, facePatchGeo, hairGeo, armGeo };
  };

  const crowdGeos = buildVoxelCrowdGeos();
  const tunicPal = [
    0xb83e38, 0x305ea0, 0xd4ad48, 0x3b804e, 0x6f398a, 0xd8cbb4, 0x8b5b3c, 0x4b6a7a, 0x9c4c5c, 0x5c6840,
  ];
  const hairPal = [0x231d1a, 0x5c3c24, 0x9a6d38, 0xc7a354, 0x8a3a2b, 0x454a5c, 0xa8a59e, 0x36283e];
  const skinTintPal = [0xfff5ea, 0xf6e2cc, 0xebcca9, 0xdfb98e];

  interface AnimatedCrowdEntry {
    idx: number;
    x: number;
    y: number;
    z: number;
    yaw: number;
    scale: number;
    phase: number;
    cheer: boolean;
  }

  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const rotMat = new THREE.Matrix4();
  const posTmp = new THREE.Vector3();
  const quatTmp = new THREE.Quaternion();
  const scaleTmp = new THREE.Vector3();
  const eulerTmp = new THREE.Euler();

  // Main ground plane (expanded to support the massive Colosseum & Kingdom footprint)
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: grassTex,
    roughness: 0.94,
    metalness: 0.0,
  });
  const ground = addMesh(scene, new THREE.PlaneGeometry(760, 760), groundMat, 0, 0, 22, false, true);
  ground.rotation.x = -Math.PI / 2;

  // Golden-hour sun disc & atmospheric halo
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(7.5, 32),
    new THREE.MeshBasicMaterial({ color: 0xffe4ad, fog: false }),
  );
  sunDisc.position.set(8, 16, -82);
  scene.add(sunDisc);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture('rgba(255, 232, 180, 0.34)'),
      blending: THREE.AdditiveBlending,
      fog: false,
      depthWrite: false,
      transparent: true,
    }),
  );
  halo.scale.set(90, 90, 1);
  halo.position.set(8, 16, -80);
  scene.add(halo);

  // Subtle volumetric sun shafts
  const rayTex = createSunRayTexture();
  const sunRays: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const ray = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8 + Math.random() * 2.2, 24),
      new THREE.MeshBasicMaterial({
        map: rayTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        opacity: 0.12,
      }),
    );
    ray.position.set(-14 + i * 5.2, 11, -16 - Math.random() * 18);
    ray.rotation.z = 0.32;
    scene.add(ray);
    sunRays.push(ray);
  }

  // Drifting low-poly sky clouds
  const cloudsGroup = new THREE.Group();
  scene.add(cloudsGroup);
  const cloudMat = new THREE.MeshBasicMaterial({ color: 0xfbf7ee, transparent: true, opacity: 0.85, fog: false });
  const clouds: Array<{ group: THREE.Group; baseX: number; speed: number }> = [];
  for (let i = 0; i < 9; i++) {
    const cg = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const puff = addMesh(
        cg,
        new THREE.IcosahedronGeometry(2.2 + (p % 2) * 0.9, 1),
        cloudMat,
        (p - (puffs - 1) * 0.5) * 2.4,
        (p % 2) * 0.65,
        (p % 3) * 0.5,
        false,
        false,
      );
      puff.scale.set(1.4, 0.68, 0.9);
    }
    const bx = -75 + i * 19;
    cg.position.set(bx, 24 + (i % 4) * 3.5, -55 - (i % 3) * 18);
    cloudsGroup.add(cg);
    clouds.push({ group: cg, baseX: bx, speed: 0.45 + (i % 3) * 0.18 });
  }

  // Distant mountain horizon silhouettes (pushed back and hidden inside the enclosed Colosseum)
  const mountainsGroup = new THREE.Group();
  scene.add(mountainsGroup);
  const mountainData: Array<[number, number, number]> = [
    [-84, 0x6c88a8, 22],
    [-104, 0x7e99b6, 30],
    [-124, 0x93adc7, 38],
  ];
  mountainData.forEach(([z, col, h], layer) => {
    const mMat = stdMat(col, 0.95, 0);
    for (let i = -7; i <= 7; i++) {
      const m = addMesh(
        mountainsGroup,
        new THREE.ConeGeometry(12 + layer * 4, h + (Math.abs(i) % 3) * 4, 6),
        mMat,
        i * (16 + layer * 5) + layer * 4,
        h / 2 - 1.5,
        z,
        false,
        false,
      );
      m.rotation.y = i * 0.6;
    }
  });

  // ========== 1. HAGE VILLAGE & GRIMOIRE TOWER ==========
  const hageGroup = new THREE.Group();
  const towerGroup = new THREE.Group();
  scene.add(hageGroup);
  scene.add(towerGroup);

  // ========== ALLEY BEHIND GRIMOIRE TOWER (Revchi Ambush) ==========
  // Continuous walled medieval alley with a central cobblestone path leading straight to a closed arched door,
  // flanked by lush green grass strips on both sides of the path.
  const alleyPathMat = stdMat(0xd6c7a8, 0.9, 0.02, cobbleTex);
  const alleyPath = addMesh(
    towerGroup,
    new THREE.BoxGeometry(4.2, 0.05, 25.4),
    alleyPathMat,
    0,
    0.025,
    0,
    false,
    true,
  );
  alleyPath.receiveShadow = true;

  // Lush green grass strips lining both sides of the alley path up to the flanking brick walls
  const alleyGrassMat = stdMat(0x5fa642, 0.94, 0.0, grassTex);
  [-1, 1].forEach((s) => {
    const grassStrip = addMesh(
      towerGroup,
      new THREE.BoxGeometry(5.6, 0.04, 25.4),
      alleyGrassMat,
      s * 4.9,
      0.014,
      0,
      false,
      true,
    );
    grassStrip.receiveShadow = true;
    // Wooden curb edging separating the central path from the flanking grass
    addMesh(towerGroup, new THREE.BoxGeometry(0.14, 0.08, 25.2), stdMat(0x6d5840, 0.9), s * 2.12, 0.042, 0, false, true);
  });

  // Grimoire Tower rising directly behind the closed alley door (real-life monumental ~48m tower!)
  const towerStoneMat = stdMat(0xa4a2ae, 0.86, 0.04, stoneTex);
  const towerTrimMat = stdMat(0x6e6a78, 0.78, 0.08);
  const towerRoofMat = stdMat(0x4b336e, 0.72, 0.08, roofBlueTex);
  addMesh(towerGroup, new THREE.CylinderGeometry(6.4, 7.4, 34, 18), towerStoneMat, 0, 17.0, -21.0, !isSoftwareGl, true);
  addMesh(towerGroup, new THREE.ConeGeometry(8.2, 10.5, 18), towerRoofMat, 0, 39.2, -21.0, !isSoftwareGl, true);
  addMesh(towerGroup, new THREE.CylinderGeometry(0.24, 0.34, 4.0, 8), stdMat(0xd6b55a, 0.35, 0.75), 0, 46.2, -21.0);
  for (let i = 0; i < 7; i++) {
    const ring = addMesh(towerGroup, new THREE.TorusGeometry(6.95 - i * 0.14, 0.2, 8, 32), towerTrimMat, 0, 4.5 + i * 4.8, -21.0);
    ring.rotation.x = Math.PI / 2;
  }
  [10, 17, 24, 31].forEach((wy) => {
    addMesh(towerGroup, new THREE.BoxGeometry(0.92, 2.8, 0.32), new THREE.MeshBasicMaterial({ map: stainedGlassTex }), 0, wy, -13.95);
  });

  const brickMat = stdMat(0xffffff, 0.88, 0.02, brickTex);
  const ruinStoneMat = stdMat(0x8c877e, 0.9, 0.04, stoneTex);
  const mossMat = stdMat(0x4b8736, 0.92, 0.0);
  const crateMat = stdMat(0xffffff, 0.82, 0.04, woodTex);
  const ironMat = stdMat(0x282934, 0.5, 0.72);
  const flameOrangeMat = new THREE.MeshBasicMaterial({ color: 0xff8b24 });
  const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xffe478 });
  const towerFlames: THREE.Mesh[] = [];

  // Solid Alley End Wall closing off the far end of the alley + prominent Closed Arched Double Door at the path's end (real-life tall stone wall & postern gate)
  addMesh(towerGroup, new THREE.BoxGeometry(17.6, 8.2, 1.2), brickMat, 0, 4.1, -13.15, !isSoftwareGl, true);
  addMesh(towerGroup, new THREE.BoxGeometry(18.0, 0.45, 1.44), ruinStoneMat, 0, 8.38, -13.15);
  // Recessed stone arch frame, threshold step, closed double oak door, iron hinge straps & brass rings
  addMesh(towerGroup, new THREE.BoxGeometry(4.2, 5.4, 0.48), ruinStoneMat, 0, 2.7, -12.66, !isSoftwareGl, true);
  addMesh(towerGroup, new THREE.BoxGeometry(3.6, 0.14, 0.96), stdMat(0x9d9484, 0.88), 0, 0.07, -12.35, false, true);
  addMesh(towerGroup, new THREE.BoxGeometry(3.15, 4.7, 0.52), stdMat(0x442a1a, 0.84, 0.06, woodTex), 0, 2.4, -12.62, !isSoftwareGl, true);
  addMesh(towerGroup, new THREE.BoxGeometry(0.08, 4.7, 0.56), ironMat, 0, 2.4, -12.6);
  [1.0, 2.4, 3.8].forEach((hy) => {
    addMesh(towerGroup, new THREE.BoxGeometry(3.05, 0.12, 0.56), ironMat, 0, hy, -12.6);
  });
  [-0.38, 0.38].forEach((kx) => {
    addMesh(towerGroup, new THREE.TorusGeometry(0.11, 0.025, 6, 12), stdMat(0xd6b55a, 0.35, 0.78), kx, 1.65, -12.32);
  });
  addMesh(towerGroup, new THREE.BoxGeometry(4.55, 0.55, 0.68), stdMat(0x6e6860, 0.82, 0.12), 0, 5.55, -12.62);

  // Flanking wall torches beside the closed door
  [-1, 1].forEach((s) => {
    addMesh(towerGroup, new THREE.BoxGeometry(0.18, 0.9, 0.25), ironMat, s * 2.25, 2.15, -12.48);
    addMesh(towerGroup, new THREE.CylinderGeometry(0.24, 0.14, 0.22, 8), ironMat, s * 2.25, 2.6, -12.38);
    towerFlames.push(
      addMesh(towerGroup, new THREE.ConeGeometry(0.18, 0.48, 6), flameOrangeMat, s * 2.25, 2.9, -12.38, false, false),
    );
  });

  // Stepping-stone flagstones spaced cleanly down the center path toward the door
  for (let i = 0; i < 9; i++) {
    const st = addMesh(
      towerGroup,
      new THREE.CylinderGeometry(0.75, 0.84, 0.04, 8),
      stdMat(0xc7b898, 0.9, 0.02, courtyardTex),
      i % 2 ? 0.32 : -0.32,
      0.056,
      -10.8 + i * 2.35,
      false,
      true,
    );
    st.rotation.y = i * 0.7;
  }

  // Tall continuous brick & stone alley side walls + pilasters + side building facades + wall-edge grass tufts
  const alleyWallMatA = brickMat;
  const alleyWallMatB = ruinStoneMat;
  const alleyRowMat = stdMat(0xe6dbc5, 0.86, 0.03, timberWarmTex);
  const alleyRoofMat = stdMat(0x9b4437, 0.82, 0.06, roofRedTex);
  const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xffe296 });
  [-1, 1].forEach((s) => {
    // Continuous inner brick alley wall (inner face at x = ±7.2, real-life tall walled street)
    addMesh(towerGroup, new THREE.BoxGeometry(1.2, 7.2, 25.0), alleyWallMatA, s * 7.8, 3.6, -0.7, !isSoftwareGl, true);
    addMesh(towerGroup, new THREE.BoxGeometry(1.48, 0.42, 25.2), alleyWallMatB, s * 7.8, 7.38, -0.7);
    // Stone buttress pilasters & flickering alley lanterns along both walls
    for (let i = 0; i < 6; i++) {
      const pz = -10.8 + i * 4.2;
      addMesh(towerGroup, new THREE.BoxGeometry(1.48, 7.3, 0.76), alleyWallMatB, s * 7.75, 3.65, pz, !isSoftwareGl, true);
      if (i % 2 === 1) {
        addMesh(towerGroup, new THREE.BoxGeometry(0.32, 0.14, 0.14), ironMat, s * 7.05, 3.05, pz);
        towerFlames.push(
          addMesh(towerGroup, new THREE.ConeGeometry(0.14, 0.36, 6), flameOrangeMat, s * 6.9, 3.22, pz, false, false),
        );
      }
    }
    // Tall timber-framed back-alley houses behind the brick walls (real-life 3-story town height!)
    for (let i = 0; i < 3; i++) {
      const bz = -9.2 + i * 7.8;
      const bh = 11.4 + (i % 2) * 2.6;
      addMesh(towerGroup, new THREE.BoxGeometry(6.8, bh, 7.2), alleyRowMat, s * 11.8, bh / 2, bz, false, true);
      const rf = addMesh(towerGroup, new THREE.ConeGeometry(5.6, 4.2, 4), alleyRoofMat, s * 11.8, bh + 2.05, bz);
      rf.rotation.y = Math.PI / 4;
      addMesh(towerGroup, new THREE.BoxGeometry(0.18, 1.4, 1.1), warmWinMat, s * 8.38, bh * 0.72, bz - 1.5, false, false);
      addMesh(towerGroup, new THREE.BoxGeometry(0.18, 1.4, 1.1), warmWinMat, s * 8.38, bh * 0.72, bz + 1.5, false, false);
    }
    // Grass tufts & moss clusters nestled inside the grass strips beside the path (x ∈ [±2.5, ±6.5])
    for (let i = 0; i < 10; i++) {
      const gz = -11.4 + i * 2.25;
      const gx = s * (2.85 + ((i * 7) % 5) * 0.62);
      const tuft = addMesh(towerGroup, new THREE.IcosahedronGeometry(0.32 + (i % 3) * 0.08, 1), mossMat, gx, 0.12, gz);
      tuft.scale.set(1.2, 0.48, 1.1);
    }
    // Stacked alley crates & barrels tucked cleanly against the side wall near the back
    addMesh(towerGroup, new THREE.BoxGeometry(1.05, 0.96, 1.05), crateMat, s * 6.35, 0.48, -10.8, !isSoftwareGl, true);
    addMesh(towerGroup, new THREE.CylinderGeometry(0.42, 0.42, 1.0, 10), crateMat, s * 5.3, 0.5, -11.5, !isSoftwareGl, true);
  });

  // Creeping ivy clusters on the Grimoire Tower
  for (let i = 0; i < 12; i++) {
    const a = -1.1 + i * 0.2;
    const ivy = addMesh(
      towerGroup,
      new THREE.IcosahedronGeometry(0.65, 1),
      stdMat(0x3f7831, 0.92),
      Math.sin(a) * 7.0,
      3.8 + (i % 5) * 4.2,
      -21.0 + Math.cos(a) * 7.0,
    );
    ivy.scale.set(1.25, 2.3, 0.45);
    ivy.rotation.y = a;
  }

  // Iconic Demon Skull on grassy ridge + First Wizard King Statue!
  const hillMat = stdMat(0x528f3d, 0.94);
  const hill = addMesh(hageGroup, new THREE.SphereGeometry(9.5, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), hillMat, -19, 0, -27);
  hill.scale.y = 0.46;

  const skull = new THREE.Group();
  skull.position.set(-19, 3.3, -27);
  hageGroup.add(skull);

  const boneMat = stdMat(0xece2cc, 0.78, 0.04);
  const hornMat = stdMat(0x9b9284, 0.72, 0.08);
  const socketMat = new THREE.MeshBasicMaterial({ color: 0x16121e });

  const cranium = addMesh(skull, new THREE.SphereGeometry(3.25, 18, 14), boneMat, 0, 2.4, 0);
  cranium.scale.set(1.12, 0.95, 1.2);
  [-1, 1].forEach((s) => {
    const eyeSock = addMesh(skull, new THREE.SphereGeometry(0.82, 10, 8), socketMat, s * 1.28, 2.55, 2.75);
    eyeSock.scale.z = 0.5;
    const hornBase = addMesh(skull, new THREE.ConeGeometry(0.76, 5.2, 9), hornMat, s * 2.65, 5.1, 0);
    hornBase.rotation.z = -s * 0.68;
  });
  addMesh(skull, new THREE.BoxGeometry(3.6, 1.1, 3.1), boneMat, 0, 0.5, 1.65);

  // First Wizard King Statue atop Demon Skull
  const statueMat = stdMat(0xb6b2a6, 0.65, 0.15);
  addMesh(skull, new THREE.CylinderGeometry(0.6, 0.75, 0.5, 10), statueMat, 0, 5.4, 0);
  addMesh(skull, new THREE.CylinderGeometry(0.36, 0.46, 1.6, 8), statueMat, 0, 6.4, 0);
  addMesh(skull, new THREE.SphereGeometry(0.38, 10, 8), statueMat, 0, 7.4, 0);
  addMesh(skull, new THREE.BoxGeometry(0.14, 1.8, 0.14), statueMat, 0.52, 7.0, 0.1);

  // Giant ribcage arches behind Demon Skull
  for (let i = 0; i < 5; i++) {
    const rib = addMesh(hageGroup, new THREE.TorusGeometry(2.7, 0.3, 6, 16, Math.PI), boneMat, -19, 0.4, -33 - i * 1.9);
    rib.rotation.y = Math.PI / 2;
    rib.scale.y = 0.82;
  }

  // Hage Village cottages in the meadows (half-timbered walls, shingled roofs, doors, porches & stone chimneys)
  const cottageWallMatA = stdMat(0xf4ead8, 0.86, 0.03, timberWarmTex);
  const cottageWallMatB = stdMat(0xe8dec8, 0.86, 0.03, timberCreamTex);
  const thatchRoofMat = stdMat(0xdcb464, 0.88, 0.02, roofThatchTex);
  const cottageRedRoofMat = stdMat(0xb84c3e, 0.8, 0.06, roofRedTex);
  // Hage Village cottages in the meadows (real-life medieval cottage footprint ~8m × 5.2m × 6.4m + steep roof!)
  [
    [13.5, -36, 0],
    [22.5, -28.5, -0.35],
    [30.5, -19.5, -0.6],
    [-33.5, -18, 0.45],
    [27.5, -43.5, -0.2],
  ].forEach(([cx, cz, ry], idx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    cg.rotation.y = ry;
    addMesh(cg, new THREE.BoxGeometry(8.2, 0.65, 6.8), ruinStoneMat, 0, 0.32, 0, false, true);
    addMesh(cg, new THREE.BoxGeometry(7.8, 5.2, 6.4), idx % 2 ? cottageWallMatA : cottageWallMatB, 0, 3.25, 0, !isSoftwareGl, true);
    const roof = addMesh(cg, new THREE.ConeGeometry(6.6, 4.4, 4), idx % 3 === 0 ? cottageRedRoofMat : thatchRoofMat, 0, 8.0, 0);
    roof.rotation.y = Math.PI / 4;
    addMesh(cg, new THREE.BoxGeometry(1.15, 3.4, 1.15), brickMat, 2.1, 8.2, -1.1);
    addMesh(cg, new THREE.BoxGeometry(1.25, 2.3, 0.22), crateMat, 0, 1.45, 3.25);
    addMesh(cg, new THREE.BoxGeometry(2.3, 0.16, 1.35), crateMat, 0, 0.12, 3.9);
    [-2.2, 2.2].forEach((wx) => {
      addMesh(cg, new THREE.BoxGeometry(1.15, 1.35, 0.14), warmWinMat, wx, 3.3, 3.24, false, false);
    });
    hageGroup.add(cg);
  });

  // Hage Village connected dirt roads (behind the Grimoire Tower), fences, wagon cart, lanterns & spinning windmill
  const hageDirtRoadMat = stdMat(0xffffff, 0.94, 0.0, dirtRoadTex);
  const hageMainRoad = addMesh(hageGroup, new THREE.PlaneGeometry(4.6, 36), hageDirtRoadMat, 0, 0.032, -36, false, true);
  hageMainRoad.rotation.x = -Math.PI / 2;

  const hageCrossRoad = addMesh(hageGroup, new THREE.PlaneGeometry(3.8, 38), hageDirtRoadMat, 6, 0.034, -26, false, true);
  hageCrossRoad.rotation.x = -Math.PI / 2;
  hageCrossRoad.rotation.z = -1.22;

  // Rustic wooden roadside fence posts & lanterns along northern Hage lanes
  for (let i = 0; i < 5; i++) {
    const fz = -21 - i * 4.8;
    [-1, 1].forEach((s) => {
      addMesh(hageGroup, new THREE.BoxGeometry(0.14, 0.95, 0.14), crateMat, s * 2.8, 0.48, fz);
      if (i % 2 === 0) {
        addMesh(hageGroup, new THREE.CylinderGeometry(0.08, 0.11, 2.2, 6), ironMat, s * 3.1, 1.1, fz);
        addMesh(hageGroup, new THREE.BoxGeometry(0.32, 0.38, 0.32), warmWinMat, s * 3.1, 2.3, fz);
      }
    });
  }
  // Farm supply cart & hay bales by the eastern lane
  const hageCart = new THREE.Group();
  hageCart.position.set(11.8, 0, -25.2);
  hageCart.rotation.y = 0.55;
  addMesh(hageCart, new THREE.BoxGeometry(2.1, 0.65, 1.35), crateMat, 0, 0.8, 0);
  [-0.8, 0.8].forEach((wx) =>
    [-0.74, 0.74].forEach((wz) => {
      const wh = addMesh(hageCart, new THREE.CylinderGeometry(0.45, 0.45, 0.14, 12), stdMat(0x4f321c, 0.88), wx, 0.45, wz);
      wh.rotation.x = Math.PI / 2;
    }),
  );
  addMesh(hageCart, new THREE.CylinderGeometry(0.46, 0.46, 0.8, 8), thatchRoofMat, 0.2, 1.35, 0).rotation.z = Math.PI / 2;
  hageGroup.add(hageCart);

  // Spinning Hage Village Windmill on the eastern rise (real-life ~19m stone windmill!)
  const windmillGroup = new THREE.Group();
  windmillGroup.position.set(20.5, 0, -14.5);
  windmillGroup.rotation.y = -0.5;
  addMesh(windmillGroup, new THREE.CylinderGeometry(3.0, 4.1, 14.2, 12), cottageWallMatA, 0, 7.1, 0);
  addMesh(windmillGroup, new THREE.ConeGeometry(3.8, 4.2, 12), thatchRoofMat, 0, 16.3, 0);
  addMesh(windmillGroup, new THREE.BoxGeometry(1.3, 2.3, 0.28), crateMat, 0, 1.15, 3.95);
  const windmillBlades = new THREE.Group();
  windmillBlades.position.set(0, 12.6, 3.25);
  for (let b = 0; b < 4; b++) {
    const arm = new THREE.Group();
    arm.rotation.z = (b / 4) * Math.PI * 2;
    addMesh(arm, new THREE.BoxGeometry(0.24, 6.2, 0.18), crateMat, 0, 3.1, 0);
    addMesh(arm, new THREE.BoxGeometry(1.45, 4.8, 0.06), stdMat(0xf5ebd6, 0.9), 0.75, 3.55, 0.06);
    windmillBlades.add(arm);
  }
  windmillGroup.add(windmillBlades);
  hageGroup.add(windmillGroup);

  // ========== 1B. GRIMOIRE TOWER INTERIOR HALL (Acceptance Ceremony) ==========
  const towerInteriorGroup = new THREE.Group();
  towerInteriorGroup.visible = false;
  scene.add(towerInteriorGroup);

  const intCenterZ = -3;
  const intRadius = 18.2;
  const intWallH = 26;
  const intFloorMat = stdMat(0xd4c7ad, 0.82, 0.05, courtyardTex);
  const intFloor = addMesh(towerInteriorGroup, new THREE.CircleGeometry(18.6, 48), intFloorMat, 0, 0.03, intCenterZ, false, true);
  intFloor.rotation.x = -Math.PI / 2;

  // Central inlaid Clover Ceremony Medallion & red ceremonial runner
  const intMedallion = addMesh(towerInteriorGroup, new THREE.RingGeometry(4.4, 5.1, 48), stdMat(0xd6b55a, 0.42, 0.55), 0, 0.055, -8.5);
  intMedallion.rotation.x = -Math.PI / 2;
  const intRunner = addMesh(towerInteriorGroup, new THREE.BoxGeometry(3.2, 0.03, 18), stdMat(0x7c202a, 0.88), 0, 0.045, -4);
  intRunner.receiveShadow = true;

  // Cylindrical stone chamber wall + wooden timber gallery & ribbed vaulted dome overhead
  const intWallMat = stdMat(0x888176, 0.88, 0.03, stoneTex, true);
  addMesh(towerInteriorGroup, new THREE.CylinderGeometry(intRadius, intRadius, intWallH, 48, 1, true), intWallMat, 0, intWallH / 2, intCenterZ);
  const intDome = addMesh(
    towerInteriorGroup,
    new THREE.SphereGeometry(intRadius + 0.2, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    stdMat(0x3a2e3e, 0.86, 0.04, undefined, true),
    0,
    intWallH - 0.5,
    intCenterZ,
  );
  intDome.scale.y = 0.38;
  // Golden oculus crown directly overhead casting ceremonial warmth
  addMesh(towerInteriorGroup, new THREE.CircleGeometry(3.2, 24), new THREE.MeshBasicMaterial({ color: 0xffe4a0, side: THREE.DoubleSide }), 0, intWallH + 5.8, intCenterZ).rotation.x = Math.PI / 2;

  // Upper wooden mezzanine gallery ring & stone cornice
  const intGallery = addMesh(towerInteriorGroup, new THREE.TorusGeometry(intRadius - 0.65, 0.55, 8, 48), stdMat(0x5a3c24, 0.84, 0.04, woodTex), 0, 11.0, intCenterZ);
  intGallery.rotation.x = Math.PI / 2;

  // Tower Master elevated podium & arcane lectern (north wall, z = -14.8..-12.6)
  const podiumStoneMat = stdMat(0x9d9486, 0.85, 0.04, travertineTex);
  addMesh(towerInteriorGroup, new THREE.CylinderGeometry(2.9, 3.2, 0.3, 16), podiumStoneMat, 0, 0.15, -14.2);
  addMesh(towerInteriorGroup, new THREE.CylinderGeometry(2.3, 2.5, 0.28, 16), podiumStoneMat, 0, 0.42, -14.2);
  addMesh(towerInteriorGroup, new THREE.BoxGeometry(1.15, 1.15, 0.72), crateMat, 0, 1.12, -12.65);
  addMesh(towerInteriorGroup, new THREE.BoxGeometry(1.3, 0.14, 0.86), stdMat(0xd6b55a, 0.35, 0.68), 0, 1.72, -12.65).rotation.x = 0.22;

  // 10 perimeter bookshelves, stone pilasters, stained-glass lancets & wall sconces
  const bookshelfMat = stdMat(0xffffff, 0.82, 0.04, bookshelfTex);
  const stainedMat = new THREE.MeshBasicMaterial({ map: stainedGlassTex });
  const interiorFlames: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const pilX = Math.cos(a) * (intRadius - 0.65);
    const pilZ = intCenterZ + Math.sin(a) * (intRadius - 0.65);
    addMesh(towerInteriorGroup, new THREE.CylinderGeometry(0.55, 0.68, intWallH - 0.5, 8), podiumStoneMat, pilX, (intWallH - 0.5) / 2, pilZ);

    // Wall sconce torches on every pilaster
    const sx = Math.cos(a) * (intRadius - 1.35);
    const sz = intCenterZ + Math.sin(a) * (intRadius - 1.35);
    addMesh(towerInteriorGroup, new THREE.CylinderGeometry(0.18, 0.1, 0.22, 6), ironMat, sx, 3.4, sz);
    interiorFlames.push(addMesh(towerInteriorGroup, new THREE.ConeGeometry(0.16, 0.44, 6), flameOrangeMat, sx, 3.68, sz, false, false));

    // Mid-bay bookshelves & upper stained glass lancets
    const midA = a + Math.PI / 10;
    const bayGroup = new THREE.Group();
    bayGroup.position.set(Math.cos(midA) * (intRadius - 0.55), 0, intCenterZ + Math.sin(midA) * (intRadius - 0.55));
    bayGroup.lookAt(0, 0, intCenterZ);
    addMesh(bayGroup, new THREE.BoxGeometry(6.8, 9.6, 0.75), bookshelfMat, 0, 4.9, 0);
    addMesh(bayGroup, new THREE.BoxGeometry(2.2, 6.2, 0.22), stainedMat, 0, 16.2, 0);
    addMesh(bayGroup, new THREE.BoxGeometry(2.6, 0.35, 0.4), stdMat(0xd6b55a, 0.4, 0.65), 0, 12.9, 0.1);
    towerInteriorGroup.add(bayGroup);
  }

  // Minecraft-like Village Youths & Citizens gathered along side arcs inside the Ceremony Hall
  const MAX_CEREM = 36;
  const cerTorsos = new THREE.InstancedMesh(crowdGeos.torsoGeo, stdMat(0xffffff, 0.82), MAX_CEREM);
  const cerLegs = new THREE.InstancedMesh(crowdGeos.legsGeo, stdMat(0x282632, 0.86), MAX_CEREM);
  const cerHeads = new THREE.InstancedMesh(crowdGeos.headGeo, crowdSkinMat, MAX_CEREM);
  const cerFaces = new THREE.InstancedMesh(crowdGeos.facePatchGeo, crowdFaceMat, MAX_CEREM);
  const cerHair = new THREE.InstancedMesh(crowdGeos.hairGeo, stdMat(0xffffff, 0.78), MAX_CEREM);
  const cerArmL = new THREE.InstancedMesh(crowdGeos.armGeo, stdMat(0xffffff, 0.82), MAX_CEREM);
  const cerArmR = new THREE.InstancedMesh(crowdGeos.armGeo, stdMat(0xffffff, 0.82), MAX_CEREM);
  let cerN = 0;
  for (let i = 0; i < MAX_CEREM; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2) % 3;
    const col = Math.floor(i / 6);
    const cx = side * (7.2 + row * 2.1 + (col % 2) * 0.65);
    const cz = -11.5 + col * 2.7;
    if (Math.hypot(cx, cz - intCenterZ) > 15.2) continue;

    const sc = 0.94 + (i % 4) * 0.03;
    const hipsY = 0.03 + 0.98 * sc;
    const yaw = Math.atan2(-cx, -11.5 - cz);
    const tunicCol = tunicPal[(i * 3 + 2) % tunicPal.length];
    const hairCol = hairPal[(i * 5 + 1) % hairPal.length];

    eulerTmp.set(0, yaw, 0);
    quatTmp.setFromEuler(eulerTmp);
    scaleTmp.set(sc, sc, sc);

    posTmp.set(cx, hipsY, cz);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    cerLegs.setMatrixAt(cerN, rotMat);
    cerTorsos.setMatrixAt(cerN, rotMat);
    cerTorsos.setColorAt(cerN, cTmp.setHex(tunicCol));

    posTmp.set(cx, hipsY + 1.13 * sc, cz);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    cerHeads.setMatrixAt(cerN, rotMat);
    cerHeads.setColorAt(cerN, cTmp.setHex(skinTintPal[cerN % skinTintPal.length]));
    cerFaces.setMatrixAt(cerN, rotMat);
    cerFaces.setColorAt(cerN, cTmp.setHex(skinTintPal[cerN % skinTintPal.length]));
    cerHair.setMatrixAt(cerN, rotMat);
    cerHair.setColorAt(cerN, cTmp.setHex(hairCol));

    const sideX = Math.cos(yaw);
    const sideZ = -Math.sin(yaw);
    eulerTmp.set(0.05, yaw, 0.08, 'YXZ');
    quatTmp.setFromEuler(eulerTmp);
    posTmp.set(cx - sideX * 0.4 * sc, hipsY + 0.68 * sc, cz - sideZ * 0.4 * sc);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    cerArmL.setMatrixAt(cerN, rotMat);
    cerArmL.setColorAt(cerN, cTmp.setHex(tunicCol));

    eulerTmp.set(0.05, yaw, -0.08, 'YXZ');
    quatTmp.setFromEuler(eulerTmp);
    posTmp.set(cx + sideX * 0.4 * sc, hipsY + 0.68 * sc, cz + sideZ * 0.4 * sc);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    cerArmR.setMatrixAt(cerN, rotMat);
    cerArmR.setColorAt(cerN, cTmp.setHex(tunicCol));
    cerN++;
  }
  [cerTorsos, cerLegs, cerHeads, cerFaces, cerHair, cerArmL, cerArmR].forEach((im) => {
    im.count = cerN;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    towerInteriorGroup.add(im);
  });

  // ========== 1C. WINTER FLASHBACK LANE ("Years Ago" Child Memory) ==========
  const flashbackGroup = new THREE.Group();
  flashbackGroup.visible = false;
  scene.add(flashbackGroup);

  const snowGroundMat = stdMat(0xdce5f0, 0.95, 0.02);
  const fbSnowFloor = addMesh(flashbackGroup, new THREE.PlaneGeometry(58, 58), snowGroundMat, 0, 0.025, -4, false, true);
  fbSnowFloor.rotation.x = -Math.PI / 2;
  const fbLane = addMesh(flashbackGroup, new THREE.PlaneGeometry(3.6, 36), stdMat(0x9a8974, 0.94, 0.0, dirtRoadTex), 0, 0.04, -4, false, true);
  fbLane.rotation.x = -Math.PI / 2;

  // Rustic snowy split-rail fences & pine trees lining the childhood lane
  for (let i = 0; i < 8; i++) {
    const fz = 8 - i * 3.2;
    [-1, 1].forEach((s) => {
      addMesh(flashbackGroup, new THREE.BoxGeometry(0.16, 0.92, 0.16), crateMat, s * 3.2, 0.46, fz, !isSoftwareGl, true);
      if (i < 7) {
        addMesh(flashbackGroup, new THREE.BoxGeometry(0.08, 0.09, 3.2), crateMat, s * 3.2, 0.72, fz - 1.6);
        addMesh(flashbackGroup, new THREE.BoxGeometry(0.08, 0.09, 3.2), crateMat, s * 3.2, 0.38, fz - 1.6);
      }
    });
  }
  const fbPineMat = stdMat(0x3c5f46, 0.9);
  const fbSnowCapMat = stdMat(0xe8eff6, 0.92);
  for (let i = 0; i < 12; i++) {
    const sd = i % 2 ? 1 : -1;
    const px = sd * (6.4 + (i % 3) * 2.8);
    const pz = 7 - i * 2.4;
    addMesh(flashbackGroup, new THREE.CylinderGeometry(0.18, 0.28, 1.8, 7), stdMat(0x523b28, 0.92), px, 0.9, pz);
    addMesh(flashbackGroup, new THREE.ConeGeometry(1.5, 3.4, 8), fbPineMat, px, 2.9, pz, !isSoftwareGl, true);
    addMesh(flashbackGroup, new THREE.ConeGeometry(1.12, 1.4, 8), fbSnowCapMat, px, 3.85, pz);
  }
  // Distant snow-capped Hage cottage behind the lane
  addMesh(flashbackGroup, new THREE.BoxGeometry(4.2, 2.5, 3.4), cottageWallMatA, -5.5, 1.25, -14.5, !isSoftwareGl, true);
  addMesh(flashbackGroup, new THREE.ConeGeometry(3.4, 2.2, 4), fbSnowCapMat, -5.5, 3.55, -14.5).rotation.y = Math.PI / 4;

  // Softly drifting snow particles during flashback
  const SNOW_COUNT = 180;
  const snowPos = new Float32Array(SNOW_COUNT * 3);
  const snowSeeds = new Float32Array(SNOW_COUNT);
  for (let i = 0; i < SNOW_COUNT; i++) {
    snowPos[i * 3] = (Math.random() - 0.5) * 26;
    snowPos[i * 3 + 1] = Math.random() * 10;
    snowPos[i * 3 + 2] = (Math.random() - 0.5) * 28 - 3;
    snowSeeds[i] = Math.random() * 6.28;
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowPoints = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({ color: 0xf4f8ff, size: 0.14, transparent: true, opacity: 0.85 }),
  );
  flashbackGroup.add(snowPoints);

  // Lush nature foliage around Hage (composite wind-swaying trees, bushes, rocks, instanced grass & wildflowers)
  const foliageColors = [0x3d7d34, 0x4b8f3e, 0x346f2d, 0x5ca042];
  const trunkMat = stdMat(0x6b4a2e, 0.92);
  const rockMatA = stdMat(0x8d887e, 0.92);
  const rockMatB = stdMat(0x76726a, 0.92);
  const hageTrees: Array<{ group: THREE.Group; phase: number }> = [];

  for (let i = 0; i < 28; i++) {
    const sd = i % 2 ? 1 : -1;
    const tx = sd * (14.5 + Math.random() * 14);
    const tz = 14 - i * 1.9 + (Math.random() - 0.5) * 2;
    const s = 0.9 + Math.random() * 0.7;
    const tree = new THREE.Group();
    addMesh(tree, new THREE.CylinderGeometry(0.18, 0.34, 3.8, 8), trunkMat, 0, 1.9, 0);
    for (let j = 0; j < 5; j++) {
      const f = addMesh(
        tree,
        new THREE.IcosahedronGeometry(1.15 + Math.random() * 0.65, 1),
        stdMat(foliageColors[(i + j) % foliageColors.length], 0.9),
        (Math.random() - 0.5) * 1.6,
        3.8 + Math.random() * 1.5,
        (Math.random() - 0.5) * 1.6,
      );
      f.scale.y = 0.84;
    }
    tree.position.set(tx, 0, tz);
    tree.scale.setScalar(s);
    hageGroup.add(tree);
    hageTrees.push({ group: tree, phase: i * 0.7 });
  }

  for (let i = 0; i < 18; i++) {
    const sd = i % 2 ? 1 : -1;
    const bush = addMesh(
      hageGroup,
      new THREE.IcosahedronGeometry(0.55 + Math.random() * 0.35, 1),
      stdMat(foliageColors[i % foliageColors.length], 0.92),
      sd * (13.6 + Math.random() * 4.5),
      0.38,
      10 - i * 1.5,
    );
    bush.scale.y = 0.78;
  }

  for (let i = 0; i < 16; i++) {
    const rock = addMesh(
      hageGroup,
      new THREE.DodecahedronGeometry(0.45 + Math.random() * 0.5, 0),
      i % 2 ? rockMatA : rockMatB,
      (Math.random() < 0.5 ? -1 : 1) * (13.2 + Math.random() * 10),
      0.22,
      12 - Math.random() * 42,
    );
    rock.scale.y = 0.65;
    rock.rotation.set(Math.random(), Math.random(), 0);
  }

  // Instanced grass blades & wildflowers around Hage (outside the enclosed alley bounds)
  const GRASS_COUNT = 1000;
  const grassLeaves = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.05, 0.55, 3),
    stdMat(0xffffff, 0.9),
    GRASS_COUNT,
  );
  const flowerCount = 260;
  const flowers = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.08, 6, 5),
    new THREE.MeshBasicMaterial(),
    flowerCount,
  );
  const grassPalette = [0x58983c, 0x478434, 0x72aa48, 0x649a3d];
  const flowerPalette = [0xffffff, 0xf7d64d, 0xeb6e8d, 0xb280e8];

  const placeMeadowSpot = (): [number, number] => {
    let x = 0;
    let z = 0;
    do {
      x = (Math.random() - 0.5) * 84;
      z = 16 - Math.random() * 62;
    } while ((Math.abs(x) < 13.5 && z > -16 && z < 14) || Math.abs(x) < 3.4);
    return [x, z];
  };

  for (let i = 0; i < GRASS_COUNT; i++) {
    const [gx, gz] = placeMeadowSpot();
    dummy.position.set(gx, 0.27, gz);
    dummy.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * 6.28, (Math.random() - 0.5) * 0.35);
    dummy.scale.set(1, 0.7 + Math.random() * 0.9, 1);
    dummy.updateMatrix();
    grassLeaves.setMatrixAt(i, dummy.matrix);
    grassLeaves.setColorAt(i, cTmp.setHex(grassPalette[i % grassPalette.length]));
  }
  grassLeaves.computeBoundingSphere();

  for (let i = 0; i < flowerCount; i++) {
    const [fx, fz] = placeMeadowSpot();
    dummy.position.set(fx, 0.36, fz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(0.8 + Math.random() * 0.6);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    flowers.setColorAt(i, cTmp.setHex(flowerPalette[i % flowerPalette.length]));
  }
  flowers.computeBoundingSphere();
  hageGroup.add(grassLeaves);
  hageGroup.add(flowers);

  // ========== 2. HAGE CHURCH SEND-OFF (Chapter 2 Opening) ==========
  const sendOffGroup = new THREE.Group();
  sendOffGroup.visible = false;
  scene.add(sendOffGroup);

  const churchStone = stdMat(0xa5a096, 0.88, 0.03, stoneTex);
  const churchRoof = stdMat(0x7c4836, 0.82, 0.05, roofRedTex);
  // Parish Stone Church, built from many separate pieces (merged per material so it stays a few draw calls):
  // moulded plinth + string course + cornice, stepped buttresses, pointed-arch lancet windows with recessed glass,
  // cross-gabled front bay with rose window + pointed stone doorway + steps, thick overhanging roofs, and a front bell
  // tower with clock, belfry openings, pinnacles, an octagonal spire with lucarnes and a gold cross.
  {
    const cParts = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const cPut = (mat: THREE.Material, g: THREE.BufferGeometry) => {
      const l = cParts.get(mat);
      if (l) l.push(g);
      else cParts.set(mat, [g]);
    };
    // box with local offset, then rotated about Y and moved into place
    const cb = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, ox = 0, oy = 0, oz = 0, rz = 0) => {
      const g = new THREE.BoxGeometry(w, h, d);
      if (rz) g.rotateZ(rz);
      g.translate(x, y, z);
      if (ry) g.rotateY(ry);
      g.translate(ox, oy, oz);
      cPut(mat, g);
    };
    const cMove = (mat: THREE.Material, g: THREE.BufferGeometry, ry: number, ox: number, oy: number, oz: number) => {
      if (ry) g.rotateY(ry);
      g.translate(ox, oy, oz);
      cPut(mat, g);
    };
    const darkWood = stdMat(0x3b2616, 0.86, 0.04);
    const doorWood = stdMat(0x2f1d13, 0.82, 0.05, woodTex);
    const goldMat = stdMat(0xd6b55a, 0.35, 0.78);
    const slitMat = stdMat(0x1c1a22, 0.9, 0.0);
    const clockMat = stdMat(0xf1e6c8, 0.6, 0.0);
    const roseMat = new THREE.MeshBasicMaterial({ map: stainedGlassTex });

    // pointed (gothic) arch outline, bottom at y=0, centred on x=0
    const arch = (p: THREE.Path, w: number, h: number, r: number, y0 = 0) => {
      p.moveTo(-w / 2, y0);
      p.lineTo(-w / 2, h);
      p.bezierCurveTo(-w / 2, h + r * 0.55, -w * 0.1, h + r * 0.8, 0, h + r);
      p.bezierCurveTo(w * 0.1, h + r * 0.8, w / 2, h + r * 0.55, w / 2, h);
      p.lineTo(w / 2, y0);
      p.closePath();
    };
    const archFill = (w: number, h: number, r: number, depth: number) => {
      const s = new THREE.Shape();
      arch(s, w, h, r);
      return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
    };
    const archRing = (w: number, h: number, r: number, t: number, depth: number) => {
      const s = new THREE.Shape();
      arch(s, w + t * 2, h, r + t * 1.3, -0.3);
      const hole = new THREE.Path();
      arch(hole, w, h, r);
      s.holes.push(hole);
      return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
    };
    // Lancet window facing +Z in local space, then rotated/moved onto a wall
    const lancet = (ry: number, ox: number, oy: number, oz: number, w = 1.3, h = 2.4, r = 1.0) => {
      cMove(churchStone, archRing(w, h, r, 0.26, 0.38), ry, ox, oy, oz);
      const glass = archFill(w, h, r, 0.04);
      glass.translate(0, 0, 0.06);
      cMove(warmWinMat, glass, ry, ox, oy, oz);
      cb(darkWood, 0.07, h + r * 0.75, 0.12, 0, (h + r * 0.75) / 2, 0.1, ry, ox, oy, oz);
      cb(darkWood, w, 0.07, 0.12, 0, h * 0.55, 0.1, ry, ox, oy, oz);
      cb(churchStone, w + 0.75, 0.16, 0.55, 0, -0.08, 0.27, ry, ox, oy, oz); // sill
    };
    // Stepped buttress against a wall; (nx,nz) is the outward normal, px/pz the wall point
    const buttress = (px: number, pz: number, nx: number, nz: number) => {
      const ry = nz > 0 ? 0 : nz < 0 ? Math.PI : nx > 0 ? Math.PI / 2 : -Math.PI / 2;
      cb(churchStone, 0.8, 6.2, 0.9, 0, 0.8 + 3.1, 0.45, ry, px, 0, pz);
      cb(churchStone, 0.62, 2.6, 0.6, 0, 7.0 + 1.3, 0.3, ry, px, 0, pz);
      cb(churchStone, 0.74, 0.22, 0.74, 0, 9.0 + 0.0, 0.3, ry, px, 0, pz);
      cb(churchStone, 0.9, 0.26, 1.0, 0, 0.93, 0.5, ry, px, 0, pz);
    };
    // Gabled roof pair + gable infill, built in local space (ridge along local Z), then rotated/moved
    const roofSet = (ry: number, ox: number, oy: number, oz: number, upW: number, upD: number, rise: number, frontOnly: boolean) => {
      const hw = upW / 2 + 0.7;
      const ang = Math.atan2(rise, hw);
      const slope = Math.hypot(hw, rise) + 0.2;
      const len = upD + 1.1;
      const zc = frontOnly ? 0.45 : 0;
      cb(churchRoof, slope, 0.34, len, hw / 2, rise / 2 + 0.05, zc, ry, ox, oy, oz, -ang);
      cb(churchRoof, slope, 0.34, len, -hw / 2, rise / 2 + 0.05, zc, ry, ox, oy, oz, ang);
      cb(darkWood, 0.42, 0.34, len + 0.12, 0, rise + 0.16, zc, ry, ox, oy, oz);
      const gh = (rise * (upW / 2)) / hw;
      const tri = new THREE.Shape();
      tri.moveTo(-upW / 2, 0);
      tri.lineTo(upW / 2, 0);
      tri.lineTo(0, gh);
      tri.closePath();
      [frontOnly ? 1 : -1, 1].forEach((sz, i) => {
        if (frontOnly && i === 0) return;
        const g = new THREE.ExtrudeGeometry(tri, { depth: 0.34, bevelEnabled: false });
        g.translate(0, 0, sz > 0 ? upD / 2 - 0.34 : -upD / 2);
        cMove(churchStone, g, ry, ox, oy, oz);
        cb(darkWood, hw * 2 + 0.2, 0.18, 0.2, 0, 0.0, sz * (upD / 2 + 0.05), ry, ox, oy, oz);
      });
      return gh;
    };

    const CZ = -12.0; // nave centre z
    const NW = 15.5; // nave width (x)
    const ND = 11.5; // nave depth (z)
    const FRONT = CZ + ND / 2; // -6.25
    const BACK = CZ - ND / 2; // -17.75
    const WALLTOP = 9.2;

    // --- Plinth, walls, string course, cornice ---
    cb(churchStone, NW + 0.5, 0.8, ND + 0.5, 0, 0.4, CZ);
    cb(churchStone, NW + 0.7, 0.14, ND + 0.7, 0, 0.78, CZ);
    cb(churchStone, NW, WALLTOP - 0.8, ND, 0, 0.8 + (WALLTOP - 0.8) / 2, CZ);
    cb(churchStone, NW + 0.22, 0.2, ND + 0.22, 0, 5.4, CZ);
    cb(churchStone, NW + 0.6, 0.4, ND + 0.6, 0, WALLTOP - 0.05, CZ);
    cb(darkWood, NW + 0.4, 0.18, ND + 0.4, 0, WALLTOP - 0.35, CZ);

    // --- Buttresses ---
    [-7.6, 7.6].forEach((x) => [FRONT, BACK].forEach((z) => buttress(x, z, 0, z === FRONT ? 1 : -1)));
    [-6.9, -2.3, 2.3, 6.9].forEach((x) => buttress(x, BACK, 0, -1));
    [-1, 1].forEach((sx) => [-14.4, -9.6].forEach((z) => buttress(sx * (NW / 2), z, sx, 0)));
    buttress(7.6 - 3.6, FRONT, 0, 1);

    // --- Lancet windows on every wall ---
    lancet(0, 5.7, 3.1, FRONT, 1.5, 2.8, 1.1);
    [-4.6, 0, 4.6].forEach((x) => lancet(Math.PI, x, 3.1, BACK, 1.4, 2.8, 1.1));
    [-1, 1].forEach((sx) => [-13.2, -10.8, CZ].forEach((z, i) => {
      if (i === 2) lancet(sx > 0 ? Math.PI / 2 : -Math.PI / 2, sx * (NW / 2), 3.1, z, 1.6, 3.4, 1.3);
      else lancet(sx > 0 ? Math.PI / 2 : -Math.PI / 2, sx * (NW / 2), 3.4, z, 1.0, 2.3, 0.9);
    }));

    // --- Front cross-gable bay: rose window, pointed doorway, steps, lanterns ---
    const BAYW = 7.6;
    const BAYF = FRONT + 1.4; // -4.85
    const BAYC = (BAYF + FRONT - 2.0) / 2;
    const BAYD = BAYF - (FRONT - 2.0);
    cb(churchStone, BAYW, WALLTOP - 0.8, BAYD, 0, 0.8 + (WALLTOP - 0.8) / 2, BAYC);
    cb(churchStone, BAYW + 0.5, 0.8, BAYD + 0.4, 0, 0.4, BAYC);
    cb(churchStone, BAYW + 0.22, 0.2, BAYD + 0.22, 0, 5.4, BAYC);
    cb(churchStone, BAYW + 0.6, 0.4, BAYD + 0.6, 0, WALLTOP - 0.05, BAYC);
    const bayRise = 4.4;
    roofSet(0, 0, WALLTOP + 0.1, BAYC, BAYW, BAYD, bayRise, true);
    // gold finial cross at the gable apex
    cb(goldMat, 0.12, 1.1, 0.12, 0, WALLTOP + bayRise + 0.9, BAYF - 0.3);
    cb(goldMat, 0.55, 0.12, 0.12, 0, WALLTOP + bayRise + 1.1, BAYF - 0.3);
    // bay corner buttresses
    [-1, 1].forEach((sx) => buttress(sx * (BAYW / 2), BAYF, 0, 1));
    // rose window with stone ring + spokes
    const roseY = WALLTOP + 1.15;
    const rose = new THREE.CircleGeometry(1.2, 28);
    rose.translate(0, roseY, BAYF + 0.04);
    cPut(roseMat, rose);
    const ring = new THREE.TorusGeometry(1.3, 0.14, 8, 28);
    ring.translate(0, roseY, BAYF + 0.05);
    cPut(churchStone, ring);
    for (let i = 0; i < 4; i++) cb(churchStone, 0.07, 2.4, 0.1, 0, roseY, BAYF + 0.08, 0, 0, 0, 0, (i * Math.PI) / 4);
    // pointed stone doorway with recessed planked door
    cMove(churchStone, archRing(2.3, 2.9, 1.1, 0.42, 0.5), 0, 0, 0.8, BAYF - 0.04);
    const doorLeaf = archFill(2.3, 2.9, 1.1, 0.1);
    cMove(doorWood, doorLeaf, 0, 0, 0.8, BAYF + 0.02);
    cb(darkWood, 0.08, 3.9, 0.06, 0, 0.8 + 1.95, BAYF + 0.14); // door centre seam
    [0.9, 2.3].forEach((hy) => cb(ironMat, 2.3, 0.12, 0.05, 0, 0.8 + hy, BAYF + 0.15));
    [-0.3, 0.3].forEach((hx) => cb(ironMat, 0.14, 0.14, 0.08, hx, 0.8 + 1.4, BAYF + 0.18));
    // landing + 3 steps + low cheek walls
    cb(churchStone, 3.4, 0.8, 1.0, 0, 0.4, BAYF + 0.5);
    cb(churchStone, 3.0, 0.5, 0.7, 0, 0.25, BAYF + 1.3);
    cb(churchStone, 2.6, 0.26, 0.6, 0, 0.13, BAYF + 1.8);
    [-1, 1].forEach((sx) => cb(churchStone, 0.3, 0.9, 2.3, sx * 1.85, 0.45, BAYF + 1.05));
    // lanterns either side of the door
    [-1, 1].forEach((sx) => {
      cb(ironMat, 0.5, 0.06, 0.06, sx * 1.9, 3.7, BAYF + 0.25);
      cb(warmWinMat, 0.26, 0.4, 0.26, sx * 2.15, 3.45, BAYF + 0.3);
      cb(ironMat, 0.34, 0.06, 0.34, sx * 2.15, 3.7, BAYF + 0.3);
    });

    // --- Main nave roof (ridge along X) ---
    roofSet(Math.PI / 2, 0, WALLTOP + 0.1, CZ, ND, NW, 4.9, false);

    // --- Front bell tower (left) ---
    const TX = -5.4;
    const TZ = FRONT - 1.1; // protrudes out of the front wall
    const TS = 4.4;
    cb(churchStone, TS + 0.5, 0.8, TS + 0.5, TX, 0.4, TZ);
    cb(churchStone, TS, 13.2, TS, TX, 0.8 + 6.6, TZ);
    [5.0, 9.6].forEach((y) => cb(churchStone, TS + 0.28, 0.24, TS + 0.28, TX, y, TZ));
    [-1, 1].forEach((sx) => {
      [1, -1].forEach((sz) => {
        cb(churchStone, 0.8, 7.4, 0.8, TX + sx * (TS / 2 + 0.2), 0.8 + 3.7, TZ + sz * (TS / 2 + 0.2));
        cb(churchStone, 0.6, 3.2, 0.6, TX + sx * (TS / 2 + 0.1), 0.8 + 7.4 + 1.6, TZ + sz * (TS / 2 + 0.1));
      });
    });
    // slit windows + clock (front, +Z) and slit on the left side
    cMove(slitMat, archFill(0.5, 1.2, 0.35, 0.06), 0, TX, 6.2, TZ + TS / 2 - 0.02);
    const clock = new THREE.CircleGeometry(0.95, 24);
    clock.translate(TX, 11.5, TZ + TS / 2 + 0.16);
    cPut(clockMat, clock);
    const cring = new THREE.TorusGeometry(1.0, 0.1, 8, 24);
    cring.translate(TX, 11.5, TZ + TS / 2 + 0.16);
    cPut(darkWood, cring);
    cb(darkWood, 0.07, 0.62, 0.05, 0, 0.3, TZ + TS / 2 + 0.2, 0, TX, 11.5, 0);
    cb(darkWood, 0.6, 0.07, 0.05, 0.28, 0.0, TZ + TS / 2 + 0.2, 0, TX, 11.5, 0);
    // belfry stage with pointed louvred openings on all four sides
    const BY = 0.8 + 13.2;
    cb(churchStone, TS - 0.3, 4.4, TS - 0.3, TX, BY + 2.2, TZ);
    [0, Math.PI / 2, Math.PI, -Math.PI / 2].forEach((ry) => {
      const bring = archRing(1.2, 1.8, 0.6, 0.22, 0.3);
      bring.translate(0, 0, (TS - 0.3) / 2 - 0.04);
      cMove(churchStone, bring, ry, TX, BY + 0.9, TZ);
      const open = archFill(1.2, 1.8, 0.6, 0.05);
      open.translate(0, 0, (TS - 0.3) / 2 + 0.0);
      cMove(slitMat, open, ry, TX, BY + 0.9, TZ);
    });
    cb(churchStone, TS + 0.7, 0.4, TS + 0.7, TX, BY + 4.5, TZ);
    // corner pinnacles
    [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => {
      cb(churchStone, 0.5, 1.0, 0.5, TX + sx * (TS / 2 + 0.1), BY + 5.2, TZ + sz * (TS / 2 + 0.1));
      const pc = new THREE.ConeGeometry(0.42, 0.9, 4);
      pc.rotateY(Math.PI / 4);
      pc.translate(TX + sx * (TS / 2 + 0.1), BY + 6.15, TZ + sz * (TS / 2 + 0.1));
      cPut(churchRoof, pc);
    }));
    // octagonal spire, lucarnes, gold cross
    const SY = BY + 4.7;
    const spire = new THREE.ConeGeometry(2.6, 8.2, 8);
    spire.rotateY(Math.PI / 8);
    spire.translate(TX, SY + 4.1, TZ);
    cPut(churchRoof, spire);
    [0, 1, 2, 3].forEach((i) => {
      const a = (i * Math.PI) / 2;
      const rr = 2.6 * (1 - 2.2 / 8.2) - 0.1;
      const lx = TX + Math.sin(a) * rr;
      const lz = TZ + Math.cos(a) * rr;
      cb(churchStone, 0.7, 1.0, 0.6, 0, 0, 0, a, lx, SY + 2.2, lz);
      const lr = new THREE.ConeGeometry(0.55, 0.7, 4);
      lr.rotateY(Math.PI / 4);
      lr.translate(0, 0.85, 0);
      cMove(churchRoof, lr, a, lx, SY + 2.2, lz);
      cb(slitMat, 0.28, 0.55, 0.05, 0, 0, 0.32, a, lx, SY + 2.15, lz);
    });
    cb(goldMat, 0.1, 2.2, 0.1, 0, 0, 0, 0, TX, SY + 9.3, TZ);
    cb(goldMat, 0.1, 0.1, 0.1, 0, 0, 0, 0, TX, SY + 9.3, TZ);
    cb(goldMat, 0.8, 0.12, 0.12, 0, 0, 0, 0, TX, SY + 9.6, TZ);
    const ball = new THREE.SphereGeometry(0.2, 8, 6);
    ball.translate(TX, SY + 8.3, TZ);
    cPut(goldMat, ball);

    cParts.forEach((geos, mat) => {
      const merged = mergeParts(geos);
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = !isSoftwareGl && mat !== warmWinMat && mat !== roseMat;
      m.receiveShadow = true;
      sendOffGroup.add(m);
    });
  }

  const dirtYard = addMesh(sendOffGroup, new THREE.CircleGeometry(9.5, 32), stdMat(0xb89664, 0.94), 0, 0.04, -2);
  dirtYard.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 9; i++) {
    addMesh(sendOffGroup, new THREE.BoxGeometry(0.16, 1.05, 0.16), crateMat, -9 + i * 2.25, 0.52, 8);
  }
  addMesh(sendOffGroup, new THREE.BoxGeometry(18.2, 0.14, 0.12), crateMat, 0, 0.88, 8);
  for (let i = 0; i < 24; i++) {
    addMesh(sendOffGroup, new THREE.BoxGeometry(0.95, 0.38, 0.65), mossMat, 11 + (i % 4) * 1.8, 0.19, -8 + ((i / 4) | 0) * 2.2);
  }
  // Rustic stone village well + wooden bench + supply barrels in the yard
  const wellGroup = new THREE.Group();
  wellGroup.position.set(-6.4, 0, -4.4);
  addMesh(wellGroup, new THREE.CylinderGeometry(0.95, 1.05, 0.9, 12), churchStone, 0, 0.45, 0);
  addMesh(wellGroup, new THREE.BoxGeometry(0.16, 1.8, 0.16), crateMat, -0.78, 1.35, 0);
  addMesh(wellGroup, new THREE.BoxGeometry(0.16, 1.8, 0.16), crateMat, 0.78, 1.35, 0);
  addMesh(wellGroup, new THREE.ConeGeometry(1.35, 0.95, 4), churchRoof, 0, 2.45, 0).rotation.y = Math.PI / 4;
  sendOffGroup.add(wellGroup);
  addMesh(sendOffGroup, new THREE.BoxGeometry(2.1, 0.14, 0.58), crateMat, -5.5, 0.52, 0.4);
  addMesh(sendOffGroup, new THREE.BoxGeometry(0.18, 0.5, 0.5), crateMat, -6.3, 0.25, 0.4);
  addMesh(sendOffGroup, new THREE.BoxGeometry(0.18, 0.5, 0.5), crateMat, -4.7, 0.25, 0.4);
  addMesh(sendOffGroup, new THREE.CylinderGeometry(0.45, 0.48, 0.95, 10), crateMat, 5.4, 0.48, -2.5);
  addMesh(sendOffGroup, new THREE.BoxGeometry(0.9, 0.85, 0.9), crateMat, 6.4, 0.42, -1.8);

  // ========== 2B. HAGE CHURCH INTERIOR (Farewell Dinner Scene) ==========
  const churchInteriorGroup = new THREE.Group();
  churchInteriorGroup.visible = false;
  scene.add(churchInteriorGroup);

  const chFloor = addMesh(
    churchInteriorGroup,
    new THREE.PlaneGeometry(16, 16),
    stdMat(0x8e6442, 0.86, 0.04, woodTex),
    0,
    0.03,
    -1,
    false,
    true,
  );
  chFloor.rotation.x = -Math.PI / 2;
  // Woven orphanage dining rug under the table
  const chRug = addMesh(churchInteriorGroup, new THREE.BoxGeometry(6.8, 0.03, 4.4), stdMat(0x7c292b, 0.92), 0, 0.045, -0.5);
  chRug.receiveShadow = true;

  // Enclosed warm stone walls, timber ceiling beams, stained glass window & stone hearth
  addMesh(churchInteriorGroup, new THREE.BoxGeometry(16.4, 7.6, 0.6), churchStone, 0, 3.8, -8.8);
  [-8.0, 8.0].forEach((wx) => {
    addMesh(churchInteriorGroup, new THREE.BoxGeometry(0.6, 7.6, 16.4), churchStone, wx, 3.8, -1.0);
  });
  addMesh(churchInteriorGroup, new THREE.BoxGeometry(16.4, 0.5, 16.4), stdMat(0x4b311e, 0.88, 0.04, woodTex), 0, 7.6, -1.0);
  [-5, -1, 3].forEach((bz) => {
    addMesh(churchInteriorGroup, new THREE.BoxGeometry(16, 0.42, 0.42), stdMat(0x3a2415, 0.86), 0, 7.1, bz);
  });
  // Arched stained-glass church window on the back wall + clover cross crest
  addMesh(churchInteriorGroup, new THREE.CircleGeometry(1.35, 24), new THREE.MeshBasicMaterial({ map: stainedGlassTex }), 0, 4.6, -8.42);
  addMesh(churchInteriorGroup, new THREE.BoxGeometry(0.24, 1.3, 0.14), stdMat(0xdcb452, 0.4, 0.6), 0, 2.5, -8.42);
  addMesh(churchInteriorGroup, new THREE.BoxGeometry(0.85, 0.22, 0.14), stdMat(0xdcb452, 0.4, 0.6), 0, 2.75, -8.42);

  // Warm stone hearth on the left wall
  addMesh(churchInteriorGroup, new THREE.BoxGeometry(1.2, 2.8, 2.8), churchStone, -7.2, 1.4, -2.0);
  addMesh(churchInteriorGroup, new THREE.BoxGeometry(0.5, 0.9, 1.4), new THREE.MeshBasicMaterial({ color: 0x1a1012 }), -6.75, 0.55, -2.0);
  const hearthFlame = addMesh(churchInteriorGroup, new THREE.ConeGeometry(0.32, 0.8, 6), flameOrangeMat, -6.68, 0.55, -2.0, false, false);

  // Long wooden orphanage feast table + benches + stew bowls + flickering candles
  const tableWoodMat = stdMat(0x6e4729, 0.8, 0.05, woodTex);
  addMesh(churchInteriorGroup, new THREE.BoxGeometry(5.2, 0.16, 2.1), tableWoodMat, 0, 0.88, -0.5, true, true);
  [-2.2, 2.2].forEach((lx) =>
    [-0.75, 0.75].forEach((lz) => {
      addMesh(churchInteriorGroup, new THREE.BoxGeometry(0.18, 0.86, 0.18), tableWoodMat, lx, 0.43, -0.5 + lz);
    }),
  );
  // Benches along front & back of table
  [-1.85, 0.85].forEach((bz) => {
    addMesh(churchInteriorGroup, new THREE.BoxGeometry(4.8, 0.12, 0.58), tableWoodMat, 0, 0.48, bz);
    addMesh(churchInteriorGroup, new THREE.BoxGeometry(0.16, 0.46, 0.48), tableWoodMat, -1.9, 0.23, bz);
    addMesh(churchInteriorGroup, new THREE.BoxGeometry(0.16, 0.46, 0.48), tableWoodMat, 1.9, 0.23, bz);
  });
  // Stew bowls, baked nomotatoes, mugs & candlesticks across the table
  const bowlMat = stdMat(0xc49a6c, 0.78);
  const stewMat = stdMat(0xdf8c3a, 0.65);
  [-1.7, -0.6, 0.6, 1.7].forEach((bx) => {
    addMesh(churchInteriorGroup, new THREE.CylinderGeometry(0.24, 0.16, 0.14, 10), bowlMat, bx, 1.03, -1.05);
    addMesh(churchInteriorGroup, new THREE.CylinderGeometry(0.2, 0.2, 0.04, 10), stewMat, bx, 1.09, -1.05);
    addMesh(churchInteriorGroup, new THREE.CylinderGeometry(0.24, 0.16, 0.14, 10), bowlMat, bx, 1.03, 0.05);
    addMesh(churchInteriorGroup, new THREE.CylinderGeometry(0.2, 0.2, 0.04, 10), stewMat, bx, 1.09, 0.05);
  });
  // Center platter & two flickering table candles
  addMesh(churchInteriorGroup, new THREE.CylinderGeometry(0.42, 0.38, 0.1, 12), stdMat(0xd6cfc2, 0.72), 0, 1.01, -0.5);
  addMesh(churchInteriorGroup, new THREE.SphereGeometry(0.22, 8, 6), stdMat(0x9b5a34, 0.82), 0, 1.12, -0.5);
  const churchFlames: THREE.Mesh[] = [hearthFlame];
  [-1.15, 1.15].forEach((cx) => {
    addMesh(churchInteriorGroup, new THREE.CylinderGeometry(0.06, 0.07, 0.28, 8), stdMat(0xf4ead2, 0.8), cx, 1.1, -0.5);
    churchFlames.push(addMesh(churchInteriorGroup, new THREE.ConeGeometry(0.06, 0.18, 6), flameOrangeMat, cx, 1.32, -0.5, false, false));
  });
  const churchTableLight = new THREE.PointLight(0xffb566, 0, 18);
  churchTableLight.position.set(0, 2.9, -0.5);
  churchInteriorGroup.add(churchTableLight);

  // ========== 3. WILDERNESS ROAD & CAMPFIRE ==========
  const wildGroup = new THREE.Group();
  wildGroup.visible = false;
  scene.add(wildGroup);

  const wildRoad = addMesh(wildGroup, new THREE.PlaneGeometry(6.8, 96), hageDirtRoadMat, 0, 0.032, -24, false, true);
  wildRoad.rotation.x = -Math.PI / 2;

  // Forest stream cutting under z = -12 + wooden plank footbridge
  const wildStream = addMesh(wildGroup, new THREE.PlaneGeometry(58, 4.6), stdMat(0xffffff, 0.22, 0.14, waterTex), 0, 0.02, -12);
  wildStream.rotation.x = -Math.PI / 2;
  addMesh(wildGroup, new THREE.BoxGeometry(6.4, 0.28, 5.4), crateMat, 0, 0.22, -12);
  [-2.95, 2.95].forEach((bx) => {
    addMesh(wildGroup, new THREE.BoxGeometry(0.22, 0.95, 5.2), crateMat, bx, 0.65, -12);
  });

  const pineTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.28, 2.2, 7), trunkMat, 80);
  const pineCanopies = new THREE.InstancedMesh(new THREE.ConeGeometry(1.3, 4.2, 7), stdMat(0xffffff, 0.9), 80);
  for (let i = 0; i < 80; i++) {
    const s = i % 2 ? 1 : -1;
    const px = s * (7.5 + Math.random() * 20);
    const pz = -60 + Math.random() * 76;
    if (Math.abs(pz + 12) < 3.4) continue;
    const scVal = 0.8 + Math.random() * 1.15;
    dummy.position.set(px, 1.1 * scVal, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(scVal);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(px, 3.2 * scVal, pz);
    dummy.updateMatrix();
    pineCanopies.setMatrixAt(i, dummy.matrix);
    pineCanopies.setColorAt(i, cTmp.setHex(foliageColors[i % foliageColors.length]));
  }
  pineTrunks.computeBoundingSphere();
  pineCanopies.computeBoundingSphere();
  wildGroup.add(pineTrunks);
  wildGroup.add(pineCanopies);

  // Campfire stone ring, logs, animated flames, twilight embers, hanging lantern & warm light
  for (let i = 0; i < 8; i++) {
    addMesh(wildGroup, new THREE.SphereGeometry(0.32, 7, 5), rockMatA, 2 + Math.cos(i * 0.785) * 0.95, 0.22, 2 + Math.sin(i * 0.785) * 0.95);
  }
  [0, 1].forEach((i) => {
    const log = addMesh(wildGroup, new THREE.CylinderGeometry(0.12, 0.12, 1.25, 6), trunkMat, 2 + i * 0.3 - 0.15, 0.22, 2);
    log.rotation.z = 1.2;
    log.rotation.y = i * 1.4;
  });
  const flameOuter = addMesh(wildGroup, new THREE.ConeGeometry(0.38, 0.95, 6), flameOrangeMat, 2, 0.62, 2, false, false);
  const flameInner = addMesh(wildGroup, new THREE.ConeGeometry(0.22, 0.55, 6), flameCoreMat, 2, 0.48, 2, false, false);
  const campLight = new THREE.PointLight(0xff9436, 0, 22);
  campLight.position.set(2, 1.4, 2);
  wildGroup.add(campLight);

  // Camp log bench, travel packs, lantern post, trail boulders & twilight stars/moon
  const campLog = addMesh(wildGroup, new THREE.CylinderGeometry(0.24, 0.26, 2.2, 8), trunkMat, 3.6, 0.24, 2.2);
  campLog.rotation.x = Math.PI / 2;
  addMesh(wildGroup, new THREE.BoxGeometry(0.75, 0.55, 0.55), stdMat(0x6b4728, 0.85), 3.7, 0.28, 0.6);
  addMesh(wildGroup, new THREE.CylinderGeometry(0.08, 0.1, 2.1, 6), trunkMat, 4.1, 1.05, 3.1);
  addMesh(wildGroup, new THREE.BoxGeometry(0.3, 0.38, 0.3), warmWinMat, 4.1, 1.95, 3.1);
  const milePost = new THREE.Group();
  milePost.position.set(-4.1, 0, -5.5);
  addMesh(milePost, new THREE.CylinderGeometry(0.11, 0.13, 2.1, 6), trunkMat, 0, 1.05, 0);
  addMesh(milePost, new THREE.BoxGeometry(1.15, 0.35, 0.1), crateMat, 0.35, 1.85, 0).rotation.y = 0.2;
  wildGroup.add(milePost);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 ? 1 : -1;
    const rb = addMesh(
      wildGroup,
      new THREE.DodecahedronGeometry(0.42 + (i % 3) * 0.25, 0),
      i % 2 ? rockMatA : rockMatB,
      side * (4.6 + (i % 4) * 1.1),
      0.24,
      8 - i * 4.4,
    );
    rb.scale.y = 0.65;
  }

  // Twilight moon & stars + rising campfire sparks
  const moonDisc = new THREE.Mesh(
    new THREE.CircleGeometry(4.4, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff0cc, fog: false }),
  );
  moonDisc.position.set(-16, 24, -76);
  wildGroup.add(moonDisc);
  const STAR_COUNT = 110;
  const starArr = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    starArr[i * 3] = (Math.random() - 0.5) * 150;
    starArr[i * 3 + 1] = 16 + Math.random() * 44;
    starArr[i * 3 + 2] = -55 - Math.random() * 45;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starArr, 3));
  wildGroup.add(
    new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xe6eeff, size: 0.35, transparent: true, opacity: 0.85, fog: false }),
    ),
  );

  const EMBER_COUNT = 42;
  const emberPos = new Float32Array(EMBER_COUNT * 3);
  const emberSeeds = new Float32Array(EMBER_COUNT);
  for (let i = 0; i < EMBER_COUNT; i++) {
    emberSeeds[i] = Math.random();
    emberPos[i * 3] = 2 + (Math.random() - 0.5) * 0.6;
    emberPos[i * 3 + 1] = 0.5 + Math.random() * 4.5;
    emberPos[i * 3 + 2] = 2 + (Math.random() - 0.5) * 0.6;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
  const campEmbers = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({
      color: 0xffb347,
      size: 0.16,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  wildGroup.add(campEmbers);

  // ========== 4. CLOVER KINGDOM & ROYAL CAPITAL ==========
  const capitalGroup = new THREE.Group();
  capitalGroup.visible = false;
  scene.add(capitalGroup);

  const capitalStoneMat = stdMat(0xd9ceb2, 0.84, 0.04, travertineTex);
  const capitalPaveMat = stdMat(0xc8bca2, 0.88, 0.02, courtyardTex);
  const cobbleRoadMat = stdMat(0xffffff, 0.88, 0.02, cobbleTex);
  const royalRoofRed = stdMat(0xc4483a, 0.74, 0.08, roofRedTex);
  const royalRoofBlue = stdMat(0x3a649e, 0.74, 0.08, roofBlueTex);
  const castleWhiteMat = stdMat(0xf4ede0, 0.78, 0.04, travertineTex);

  // Massive Lower & Outer City stone plaza (184m x 124m) + Royal Boulevard + 7 Cross-Streets + 10 Avenues
  const plazaBase = addMesh(capitalGroup, new THREE.BoxGeometry(188, 0.04, 126), capitalPaveMat, 0, 0.01, 35, false, true);
  plazaBase.receiveShadow = true;
  const upperTerraceBase = addMesh(capitalGroup, new THREE.BoxGeometry(194, 0.04, 62), capitalPaveMat, 0, 0.01, -55, false, true);
  upperTerraceBase.receiveShadow = true;

  // Main North-South Royal Boulevard (extending all the way past the Grand South Gatehouse)
  const mainBlvd = addMesh(capitalGroup, new THREE.PlaneGeometry(11.6, 134), cobbleRoadMat, 0, 0.072, 42, false, true);
  mainBlvd.rotation.x = -Math.PI / 2;

  // 7 Wide East-West Cross-Streets spanning the entire 176m walled capital
  [-14.8, -2.0, 11.2, 23.8, 36.2, 54.0, 68.5, 82.0].forEach((cz, idx) => {
    const rw = idx < 2 || cz === 54.0 ? 7.0 : 6.2;
    const crossRd = addMesh(capitalGroup, new THREE.PlaneGeometry(rw, 174), cobbleRoadMat, 0, 0.052, cz, false, true);
    crossRd.rotation.x = -Math.PI / 2;
    crossRd.rotation.z = Math.PI / 2;
  });

  // Raised stone sidewalks lining the Grand Royal Boulevard
  [-1, 1].forEach((s) => {
    addMesh(capitalGroup, new THREE.BoxGeometry(2.6, 0.08, 64), capitalPaveMat, s * 7.2, 0.065, 9, false, true);
    addMesh(capitalGroup, new THREE.BoxGeometry(2.6, 0.08, 40), capitalPaveMat, s * 7.2, 0.065, 70, false, true);
  });

  // Inner Side Alleys, Outer Avenues & Far-Ward Ring Roads connecting every district
  [
    [-17.7, 3.6],
    [18.2, 3.6],
    [-32.2, 4.6],
    [32.2, 4.6],
    [-47.8, 5.2],
    [47.8, 5.2],
    [-64.0, 4.4],
    [64.0, 4.4],
    [-79.5, 4.0],
    [79.5, 4.0],
  ].forEach(([ax, aw]) => {
    const alleyRd = addMesh(capitalGroup, new THREE.PlaneGeometry(aw, 116), cobbleRoadMat, ax, 0.048, 34.0, false, true);
    alleyRd.rotation.x = -Math.PI / 2;
  });

  // Collision registry (AABBs + circular landmarks)
  const capitalBoxes: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];
  const capitalCircles: Array<{ x: number; z: number; r: number }> = [];
  const pushCapitalBox = (cx: number, cz: number, w: number, d: number) => {
    capitalBoxes.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
    });
  };
  const pushCapitalCircle = (x: number, z: number, r: number) => {
    capitalCircles.push({ x, z, r });
  };

  const timberMats = [
    stdMat(0xffffff, 0.84, 0.03, townWarmTex),
    stdMat(0xffffff, 0.84, 0.03, townCreamTex),
    stdMat(0xffffff, 0.84, 0.03, townSlateTex),
  ];
  const awningColors = [0xc23e3a, 0x2d62ad, 0xd49c32, 0x328c4e, 0x723d98];

  // Helper: composite half-timbered townhouse / shop / guildhall
  // Built from many separate pieces (plinth, jettied storeys, corner posts, corbels, framed + recessed windows with
  // sills/shutters/planters, stone door surround + steps, gabled roof slabs with overhang, dormer, stepped chimney)
  // and merged per-material so each house still costs only a handful of draw calls.
  const darkWoodMat = stdMat(0x4a2f1b, 0.86, 0.03);
  const plantMat = stdMat(0x3f8a3a, 0.92, 0.0);
  const shutterMats = awningColors.map((c) => stdMat(c, 0.8));
  const awnMats = awningColors.map((c) => stdMat(c, 0.8, 0.0, undefined, true));
  const roofMats = [royalRoofRed, royalRoofBlue, stdMat(0x4b5568, 0.76, 0.08)];
  const addTownhouse = (
    bx: number,
    bz: number,
    bw: number,
    bh: number,
    bd: number,
    tIdx: number,
    idx: number,
    doorFace: 'E' | 'W' | 'N' | 'S' = bx < 0 ? 'E' : 'W',
  ) => {
    pushCapitalBox(bx, bz, bw + 0.4, bd + 0.4);
    const tg = new THREE.Group();
    tg.position.set(bx, 0, bz);
    // Rotate group so +X is always storefront face
    const rotY = doorFace === 'E' ? 0 : doorFace === 'W' ? Math.PI : doorFace === 'N' ? Math.PI / 2 : -Math.PI / 2;
    tg.rotation.y = rotY;
    const W = doorFace === 'E' || doorFace === 'W' ? bw : bd; // x extent (front face is at +X)
    const D = doorFace === 'E' || doorFace === 'W' ? bd : bw; // z extent (width of the storefront)

    const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const put = (mat: THREE.Material, g: THREE.BufferGeometry, x: number, y: number, z: number, rz = 0, ry = 0) => {
      if (rz) g.rotateZ(rz);
      if (ry) g.rotateY(ry);
      g.translate(x, y, z);
      const list = parts.get(mat);
      if (list) list.push(g);
      else parts.set(mat, [g]);
    };
    const box = (mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rz = 0) =>
      put(mat, new THREE.BoxGeometry(w, h, d), x, y, z, rz);
    // Box placed against a wall face: n = outward normal (nx,nz), p = point on the wall surface,
    // depth along the normal, width along the wall, `off` = how far its centre sits out from the wall.
    const fbox = (
      mat: THREE.Material, nx: number, nz: number, px: number, pz: number, y: number,
      depth: number, h: number, width: number, off: number,
    ) => {
      const cx = px + nx * off;
      const cz = pz + nz * off;
      if (nx !== 0) box(mat, depth, h, width, cx, y, cz);
      else box(mat, width, h, depth, cx, y, cz);
    };

    const realBh = bh * 1.65;
    const plinthH = 1.0;
    const floors = realBh > 8.4 ? 3 : 2;
    const fh = realBh / floors;
    const timberMat = timberMats[tIdx];
    const jet = 0.25; // upper floors overhang each side

    // --- Stone plinth with a moulded top course ---
    box(ruinStoneMat, W + 0.3, plinthH, D + 0.3, 0, plinthH / 2, 0);
    box(ruinStoneMat, W + 0.46, 0.12, D + 0.46, 0, plinthH - 0.04, 0);

    // --- Storeys (upper ones jetty out), beams, corner posts and corbels ---
    for (let k = 0; k < floors; k++) {
      const fw = k === 0 ? W : W + jet * 2;
      const fd = k === 0 ? D : D + jet * 2;
      const y0 = plinthH + k * fh;
      box(timberMat, fw, fh, fd, 0, y0 + fh / 2, 0);
      // dark corner posts stand proud of the walls
      [-1, 1].forEach((sx) => [-1, 1].forEach((sz) => {
        box(darkWoodMat, 0.26, fh, 0.26, sx * fw / 2, y0 + fh / 2, sz * fd / 2);
      }));
      // horizontal beam capping each storey
      box(darkWoodMat, fw + 0.14, 0.26, fd + 0.14, 0, y0 + fh - 0.13, 0);
      if (k > 0) {
        // jetty beam + corbel brackets under the overhang (front & sides)
        box(darkWoodMat, fw + 0.14, 0.3, fd + 0.14, 0, y0 + 0.02, 0);
        const nC = Math.max(2, Math.round(D / 2));
        for (let c = 0; c < nC; c++) {
          const cz = -D / 2 + (D * (c + 0.5)) / nC;
          box(darkWoodMat, 0.34, 0.34, 0.2, W / 2 + 0.1, y0 - 0.2, cz, Math.PI / 4);
        }
        [-1, 1].forEach((sz) => box(darkWoodMat, 0.2, 0.34, 0.34, 0, y0 - 0.2, sz * (D / 2 + 0.1), Math.PI / 4));
      }
      // intermediate framing studs on the front face for the half-timbered look
      const nS = Math.max(2, Math.round(D / 1.7));
      for (let s = 0; s <= nS; s++) {
        const sz = -fd / 2 + (fd * s) / nS;
        box(darkWoodMat, 0.1, fh - 0.3, 0.14, fw / 2 + 0.03, y0 + fh / 2 - 0.02, sz);
      }
    }

    const topY = plinthH + realBh;

    // --- Framed, recessed windows (frame bars + sunken glass + mullions + sill + shutters) ---
    const addWindow = (nx: number, nz: number, px: number, pz: number, cy: number, ww: number, hh: number, planter: boolean) => {
      const bar = 0.13;
      fbox(darkWoodMat, nx, nz, px, pz, cy + hh / 2 + bar / 2, 0.22, bar, ww + bar * 2, 0.11);
      fbox(darkWoodMat, nx, nz, px, pz, cy - hh / 2 - bar / 2, 0.22, bar, ww + bar * 2, 0.11);
      [-1, 1].forEach((s) => {
        const tx = -nz * s * (ww / 2 + bar / 2);
        const tz = nx * s * (ww / 2 + bar / 2);
        fbox(darkWoodMat, nx, nz, px + tx, pz + tz, cy, 0.22, hh, bar, 0.11);
        // shutters open against the wall beside the window
        const sx2 = -nz * s * (ww / 2 + bar + ww * 0.25);
        const sz2 = nx * s * (ww / 2 + bar + ww * 0.25);
        fbox(shutterMats[idx % shutterMats.length], nx, nz, px + sx2, pz + sz2, cy, 0.07, hh, ww * 0.5, 0.04);
      });
      fbox(warmWinMat, nx, nz, px, pz, cy, 0.04, hh, ww, 0.03); // glass sunk behind the frame
      fbox(darkWoodMat, nx, nz, px, pz, cy, 0.1, hh, 0.06, 0.07); // vertical mullion
      fbox(darkWoodMat, nx, nz, px, pz, cy, 0.1, 0.06, ww, 0.07); // transom
      fbox(ruinStoneMat, nx, nz, px, pz, cy - hh / 2 - bar - 0.07, 0.42, 0.14, ww + 0.5, 0.2); // stone sill
      if (planter) {
        fbox(darkWoodMat, nx, nz, px, pz, cy - hh / 2 - bar - 0.3, 0.3, 0.24, ww + 0.15, 0.17);
        fbox(plantMat, nx, nz, px, pz, cy - hh / 2 - bar - 0.12, 0.26, 0.18, ww, 0.17);
      }
    };
    const wwid = D < 5 ? 0.85 : 1.05;
    const whgt = Math.min(1.5, fh * 0.45);
    const wz = Math.min(2.0, D * 0.31);
    for (let k = 0; k < floors; k++) {
      const fw = k === 0 ? W : W + jet * 2;
      const fd = k === 0 ? D : D + jet * 2;
      const cy = plinthH + k * fh + fh * 0.52;
      const zs = k === 0 ? [-wz, wz] : D >= 5 ? [-wz, 0, wz] : [-wz * 0.8, wz * 0.8];
      zs.forEach((z) => addWindow(1, 0, fw / 2, z, cy, wwid, whgt, k <= 1));
      [-1, 1].forEach((sz) => addWindow(0, sz, 0, sz * fd / 2, cy, wwid, whgt, false));
    }

    // --- Door: stone surround, lintel + keystone, recessed planked door, strap hinges, landing & steps ---
    const doorH = 2.2;
    [-1, 1].forEach((s) => box(ruinStoneMat, 0.34, doorH + 0.3, 0.3, W / 2 + 0.17, plinthH + (doorH + 0.3) / 2, s * 0.82));
    box(ruinStoneMat, 0.4, 0.3, 1.95, W / 2 + 0.2, plinthH + doorH + 0.15, 0);
    box(ruinStoneMat, 0.46, 0.4, 0.34, W / 2 + 0.23, plinthH + doorH + 0.2, 0); // keystone
    box(crateMat, 0.12, doorH, 1.35, W / 2 + 0.02, plinthH + doorH / 2, 0);
    [0.45, 1.6].forEach((hy) => box(ironMat, 0.05, 0.1, 1.35, W / 2 + 0.09, plinthH + hy, 0));
    put(ironMat, new THREE.SphereGeometry(0.07, 8, 6), W / 2 + 0.12, plinthH + 1.1, 0.5);
    box(ruinStoneMat, 0.8, plinthH + 0.03, 2.0, W / 2 + 0.4, (plinthH + 0.03) / 2, 0); // landing
    box(ruinStoneMat, 0.5, 0.66, 1.8, W / 2 + 1.05, 0.33, 0); // step 1
    box(ruinStoneMat, 0.5, 0.33, 1.7, W / 2 + 1.5, 0.165, 0); // step 2

    // --- Fabric awning on posts, plus hanging guild sign on an iron bracket ---
    const awnW = Math.min(3.6, D * 0.78);
    const awnY = plinthH + Math.min(2.9, fh - 0.45);
    box(awnMats[idx % awnMats.length], 1.5, 0.1, awnW, W / 2 + 0.8, awnY, 0, -0.28);
    [-1, 1].forEach((s) => put(darkWoodMat, new THREE.CylinderGeometry(0.06, 0.06, awnY - 0.1, 6), W / 2 + 1.5, (awnY - 0.1) / 2, s * (awnW / 2 - 0.12)));
    const armZ = D / 2 - 0.3;
    box(ironMat, 1.0, 0.07, 0.07, W / 2 + 0.5, plinthH + fh - 0.4, armZ);
    box(ruinStoneMat, 0.1, 0.1, 0.1, W / 2 + 0.05, plinthH + fh - 0.4, armZ);
    box(stdMat(0xe6c14a, 0.42, 0.5), 0.1, 0.7, 0.8, W / 2 + 0.9, plinthH + fh - 0.85, armZ);

    // --- Gabled roof: thick slabs with eave overhang, gable-end infill, ridge cap ---
    const upW = W + jet * 2;
    const upD = D + jet * 2;
    const hw = upW / 2 + 0.6;
    const rise = 3.4 + (idx % 3) * 0.7;
    const ang = Math.atan2(rise, hw);
    const slopeLen = Math.hypot(hw, rise) + 0.15;
    const roofLen = upD + 1.1;
    const roofMat = roofMats[idx % 3];
    box(roofMat, slopeLen, 0.28, roofLen, hw / 2, topY + rise / 2 + 0.04, 0, -ang);
    box(roofMat, slopeLen, 0.28, roofLen, -hw / 2, topY + rise / 2 + 0.04, 0, ang);
    box(darkWoodMat, 0.36, 0.3, roofLen + 0.12, 0, topY + rise + 0.14, 0); // ridge cap
    const gableH = (rise * (upW / 2)) / hw;
    const tri = new THREE.Shape();
    tri.moveTo(-upW / 2, 0);
    tri.lineTo(upW / 2, 0);
    tri.lineTo(0, gableH);
    tri.closePath();
    [-1, 1].forEach((sz) => {
      put(timberMat, new THREE.ExtrudeGeometry(tri, { depth: 0.3, bevelEnabled: false }), 0, topY, sz > 0 ? upD / 2 - 0.3 : -upD / 2);
      box(darkWoodMat, upW + 0.2, 0.2, 0.22, 0, topY + 0.1, sz * (upD / 2 - 0.02)); // tie beam
    });

    // --- Front dormer with its own little roof ---
    if (idx % 2 === 0) {
      const dx = hw * 0.42;
      const dy = topY + rise * (1 - 0.42) + 0.65;
      box(timberMat, 1.5, 1.3, 1.4, dx, dy, 0);
      addWindow(1, 0, dx + 0.75, 0, dy, 0.6, 0.7, false);
      put(roofMat, new THREE.ConeGeometry(1.25, 0.9, 4), dx, dy + 1.1, 0, 0, Math.PI / 4);
    }

    // --- Stepped brick chimney with cap and pots ---
    const chx = -hw * 0.3;
    const chz = -upD * 0.22;
    const chBot = topY + rise * 0.55;
    const chTop = topY + rise + 1.3;
    box(brickMat, 1.0, chTop - chBot, 1.0, chx, (chTop + chBot) / 2, chz);
    box(ruinStoneMat, 1.3, 0.22, 1.3, chx, chTop + 0.05, chz);
    [-0.2, 0.2].forEach((o) => put(ironMat, new THREE.CylinderGeometry(0.13, 0.16, 0.5, 8), chx + o, chTop + 0.4, chz));

    parts.forEach((geos, mat) => {
      const merged = mergeParts(geos);
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = !isSoftwareGl && mat !== warmWinMat;
      m.receiveShadow = true;
      tg.add(m);
    });
    capitalGroup.add(tg);
  };

  // 30+ Distinct Townhouses, Shops, Inns & Guildhalls cleanly aligned to every city block
  const townSpecs: Array<[number, number, number, number, number, number, 'E' | 'W' | 'N' | 'S']> = [
    // Row N (against Inner Kingdom Wall, z = -20.4)
    [-12.0, -20.4, 6.8, 5.8, 3.8, 2, 'S'],
    [12.0, -20.4, 6.8, 5.8, 3.8, 0, 'S'],
    [-24.4, -20.4, 7.2, 6.2, 3.8, 1, 'S'],
    [24.8, -20.4, 7.2, 6.4, 3.8, 2, 'S'],
    [-40.0, -20.4, 7.6, 6.8, 3.8, 0, 'S'],
    [40.0, -20.4, 7.6, 6.6, 3.8, 1, 'S'],

    // Row MN (between North Fountain Blvd & Grand Market Cross-Street, z = -8.5)
    [-12.0, -8.5, 6.8, 6.6, 5.2, 1, 'E'],
    [12.0, -8.5, 6.8, 6.8, 5.2, 0, 'W'],
    [-24.4, -8.5, 7.4, 7.2, 5.2, 0, 'S'],
    [24.8, -8.5, 7.4, 7.4, 5.2, 2, 'S'],
    // (-40.0, -8.5) reserved for West Clock Tower Square!
    // (+40.0, -8.5) reserved for East Blacksmith Forge!

    // Row MS (between Grand Market & South Market Avenue, z = +4.8)
    [-12.0, 4.8, 6.8, 6.2, 5.4, 0, 'E'],
    [12.0, 4.8, 6.8, 6.4, 5.4, 1, 'W'],
    [-24.4, 4.8, 7.2, 6.8, 5.4, 2, 'N'],
    [24.8, 4.8, 7.2, 6.6, 5.4, 0, 'N'],
    [-40.0, 4.8, 7.6, 7.0, 5.4, 1, 'E'],
    [40.0, 4.8, 7.6, 6.4, 5.4, 2, 'W'],

    // Row S (between South Market Avenue & Southern Artisan Avenue, z = +17.5)
    [-12.0, 17.5, 6.8, 6.0, 5.2, 2, 'E'],
    [12.0, 17.5, 6.8, 6.2, 5.2, 0, 'W'],
    // (-24.4, 17.5) reserved for West Wishing Well Courtyard!
    // (+24.8, 17.5) reserved for East Royal Gazebo Garden!
    [-40.0, 17.5, 7.6, 6.6, 5.2, 0, 'N'],
    [40.0, 17.5, 7.6, 6.8, 5.2, 1, 'N'],

    // Row SG (South Gate District, z = +30.4)
    // (-12.0, 30.4) reserved for Clover Inn & Tavern!
    // (+12.0, 30.4) reserved for Royal Stables & Hay Yard!
    [-24.4, 30.4, 7.2, 6.4, 5.4, 1, 'N'],
    [24.8, 30.4, 7.2, 6.2, 5.4, 2, 'N'],
    [-40.0, 30.4, 7.6, 7.0, 5.4, 2, 'E'],
    [40.0, 30.4, 7.6, 6.8, 5.4, 0, 'W'],
  ];
  townSpecs.forEach(([bx, bz, bw, bh, bd, tIdx, face], idx) => {
    addTownhouse(bx, bz, bw, bh, bd, tIdx, idx, face);
  });

  // === DISTRICT LANDMARK 1: West Clockwork Bell Tower Square (-40.0, -8.5) ===
  const clockSquare = new THREE.Group();
  clockSquare.position.set(-40.0, 0, -8.5);
  addMesh(clockSquare, new THREE.CylinderGeometry(3.2, 3.5, 0.25, 8), capitalStoneMat, 0, 0.125, 0);
  addMesh(clockSquare, new THREE.BoxGeometry(4.2, 14.5, 4.2), castleWhiteMat, 0, 7.45, 0, !isSoftwareGl, true);
  // Decorative cornice rings
  addMesh(clockSquare, new THREE.BoxGeometry(4.8, 0.48, 4.8), capitalStoneMat, 0, 10.6, 0);
  addMesh(clockSquare, new THREE.BoxGeometry(5.0, 0.55, 5.0), capitalStoneMat, 0, 14.8, 0);
  // Clock faces (4 directions)
  const clockFaceTex = (() => {
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 128;
    const ctx = cv.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#f8f0dc';
      ctx.beginPath();
      ctx.arc(64, 64, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c89e3c';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.fillStyle = '#1f1916';
      for (let h = 0; h < 12; h++) {
        const a = (h / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(64 + Math.cos(a) * 42, 64 + Math.sin(a) * 42, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = '#1f1916';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(64, 64);
      ctx.lineTo(64, 30);
      ctx.moveTo(64, 64);
      ctx.lineTo(90, 64);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const clockFaceMat = new THREE.MeshBasicMaterial({ map: clockFaceTex });
  [
    [0, 12.6, 2.13, 0],
    [0, 12.6, -2.13, Math.PI],
    [2.13, 12.6, 0, Math.PI / 2],
    [-2.13, 12.6, 0, -Math.PI / 2],
  ].forEach(([cx, cy, cz, ry]) => {
    const cf = addMesh(clockSquare, new THREE.CircleGeometry(1.38, 24), clockFaceMat, cx, cy, cz, false, false);
    cf.rotation.y = ry;
  });
  // Belfry open cupola + brass bell + tall spire
  [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]].forEach(([px, pz]) => {
    addMesh(clockSquare, new THREE.CylinderGeometry(0.24, 0.28, 3.2, 8), capitalStoneMat, px, 16.6, pz);
  });
  addMesh(clockSquare, new THREE.ConeGeometry(1.05, 1.35, 10), stdMat(0xe2b74a, 0.32, 0.78), 0, 16.4, 0);
  addMesh(clockSquare, new THREE.ConeGeometry(3.8, 6.2, 4), royalRoofBlue, 0, 21.1, 0).rotation.y = Math.PI / 4;
  addMesh(clockSquare, new THREE.CylinderGeometry(0.14, 0.2, 2.4, 6), stdMat(0xe6c14a, 0.3, 0.8), 0, 24.8, 0);
  clockSquare.scale.set(1.25, 1.85, 1.25);
  capitalGroup.add(clockSquare);
  pushCapitalCircle(-40.0, -8.5, 4.3);

  // === DISTRICT LANDMARK 2: West Wishing Well Courtyard (-24.4, 17.5) ===
  const capWellGroup = new THREE.Group();
  capWellGroup.position.set(-24.4, 0, 17.5);
  addMesh(capWellGroup, new THREE.CylinderGeometry(4.0, 4.1, 0.08, 12), capitalStoneMat, 0, 0.04, 0);
  addMesh(capWellGroup, new THREE.CylinderGeometry(1.25, 1.4, 1.05, 12), ruinStoneMat, 0, 0.56, 0, true, true);
  const capWellWater = addMesh(capWellGroup, new THREE.CircleGeometry(1.0, 16), stdMat(0x4698c9, 0.16, 0.2, waterTex), 0, 1.02, 0);
  capWellWater.rotation.x = -Math.PI / 2;
  [-1.15, 1.15].forEach((wx) => {
    addMesh(capWellGroup, new THREE.CylinderGeometry(0.1, 0.12, 2.4, 6), trunkMat, wx, 1.85, 0);
  });
  addMesh(capWellGroup, new THREE.ConeGeometry(1.95, 1.35, 4), royalRoofRed, 0, 3.45, 0).rotation.y = Math.PI / 4;
  addMesh(capWellGroup, new THREE.CylinderGeometry(0.08, 0.08, 2.5, 6), crateMat, 0, 2.35, 0).rotation.z = Math.PI / 2;
  capitalGroup.add(capWellGroup);
  pushCapitalCircle(-24.4, 17.5, 1.85);

  // === DISTRICT LANDMARK 3: East Blacksmith Forge & Armory (40.0, -8.5) ===
  const forgeGroup = new THREE.Group();
  forgeGroup.position.set(40.0, 0, -8.5);
  addMesh(forgeGroup, new THREE.BoxGeometry(7.2, 0.2, 5.4), ruinStoneMat, 0, 0.1, 0);
  addMesh(forgeGroup, new THREE.BoxGeometry(7.0, 6.4, 1.2), ruinStoneMat, 0, 3.3, -2.0, true, true);
  addMesh(forgeGroup, new THREE.BoxGeometry(1.2, 6.4, 5.2), ruinStoneMat, 2.9, 3.3, 0, true, true);
  // Sloped timber canopy over open forge front
  const fRoof = addMesh(forgeGroup, new THREE.BoxGeometry(7.9, 0.36, 6.4), stdMat(0x473022, 0.88), 0, 6.5, 0);
  fRoof.rotation.x = 0.14;
  addMesh(forgeGroup, new THREE.CylinderGeometry(0.16, 0.2, 6.2, 6), trunkMat, -3.1, 3.2, 2.2);
  addMesh(forgeGroup, new THREE.CylinderGeometry(0.16, 0.2, 6.2, 6), trunkMat, 2.9, 3.2, 2.2);
  // Towering Brick Forge Chimney + Glowing Hearth
  addMesh(forgeGroup, new THREE.BoxGeometry(2.1, 12.2, 2.1), brickMat, 0.9, 6.1, -1.6);
  addMesh(forgeGroup, new THREE.BoxGeometry(1.5, 0.95, 1.2), stdMat(0x1e1819, 0.9), 0.9, 1.0, -0.8);
  const forgeFlame = addMesh(
    forgeGroup,
    new THREE.ConeGeometry(0.45, 1.05, 6),
    new THREE.MeshBasicMaterial({ color: 0xff7b28 }),
    0.9,
    1.55,
    -0.8,
    false,
    false,
  );
  // Iron Anvil + Quench Barrel + Weapon Rack
  addMesh(forgeGroup, new THREE.CylinderGeometry(0.32, 0.36, 0.72, 8), trunkMat, -1.4, 0.45, 0.6);
  addMesh(forgeGroup, new THREE.BoxGeometry(0.85, 0.34, 0.36), stdMat(0x3a3f4a, 0.38, 0.85), -1.4, 0.95, 0.6);
  addMesh(forgeGroup, new THREE.CylinderGeometry(0.42, 0.46, 0.86, 10), crateMat, 1.9, 0.52, 0.7);
  addMesh(forgeGroup, new THREE.BoxGeometry(1.8, 1.5, 0.18), crateMat, -1.6, 1.1, -1.2);
  [-0.5, 0, 0.5].forEach((ox) => {
    addMesh(forgeGroup, new THREE.BoxGeometry(0.08, 1.35, 0.04), stdMat(0xcfd6e2, 0.28, 0.9), -1.6 + ox, 1.25, -1.02);
  });
  capitalGroup.add(forgeGroup);
  pushCapitalBox(40.0, -8.5, 7.6, 5.8);

  // === DISTRICT LANDMARK 4: East Royal Gazebo & Park Garden (24.8, 17.5) ===
  const gardenGroup = new THREE.Group();
  gardenGroup.position.set(24.8, 0, 17.5);
  addMesh(gardenGroup, new THREE.BoxGeometry(8.8, 0.12, 6.2), stdMat(0x4f8c44, 0.92), 0, 0.06, 0);
  addMesh(gardenGroup, new THREE.CylinderGeometry(2.3, 2.5, 0.32, 6), castleWhiteMat, 0, 0.24, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addMesh(gardenGroup, new THREE.CylinderGeometry(0.14, 0.18, 4.2, 6), castleWhiteMat, Math.cos(a) * 1.95, 2.4, Math.sin(a) * 1.95);
  }
  addMesh(gardenGroup, new THREE.ConeGeometry(2.9, 2.4, 6), royalRoofBlue, 0, 5.65, 0);
  addMesh(gardenGroup, new THREE.OctahedronGeometry(0.38, 0), stdMat(0xe6c14a, 0.3, 0.8), 0, 7.0, 0);
  // Colorful flower beds
  [
    [-3.1, -1.9, 0xe24a62],
    [3.1, -1.9, 0xf2c14e],
    [-3.1, 1.9, 0x9b6eff],
    [3.1, 1.9, 0xff7b9c],
  ].forEach(([fx, fz, col]) => {
    addMesh(gardenGroup, new THREE.BoxGeometry(1.5, 0.35, 1.2), ruinStoneMat, fx, 0.25, fz);
    addMesh(gardenGroup, new THREE.BoxGeometry(1.25, 0.28, 0.95), stdMat(col, 0.86), fx, 0.52, fz);
  });
  capitalGroup.add(gardenGroup);
  pushCapitalCircle(24.8, 17.5, 2.45);

  // === DISTRICT LANDMARK 5: South Clover Inn & Tavern (-12.0, 30.4) ===
  addTownhouse(-12.0, 30.4, 7.2, 6.6, 5.4, 0, 3, 'N');
  const tavernPorch = new THREE.Group();
  tavernPorch.position.set(-12.0, 0, 26.8);
  [-2.2, 2.2].forEach((tx) => {
    addMesh(tavernPorch, new THREE.CylinderGeometry(0.45, 0.45, 0.72, 10), crateMat, tx, 0.36, 0);
    addMesh(tavernPorch, new THREE.CylinderGeometry(0.68, 0.68, 0.08, 12), stdMat(0x7c4e28, 0.82), tx, 0.76, 0);
  });
  addMesh(tavernPorch, new THREE.BoxGeometry(0.6, 0.82, 0.6), crateMat, -3.1, 0.41, -0.4);
  capitalGroup.add(tavernPorch);

  // === DISTRICT LANDMARK 6: South Royal Stables & Hay Yard (12.0, 30.4) ===
  const stables = new THREE.Group();
  stables.position.set(12.0, 0, 30.4);
  addMesh(stables, new THREE.BoxGeometry(7.2, 5.6, 4.8), stdMat(0x6e4726, 0.88), 0, 2.8, 0.4, !isSoftwareGl, true);
  addMesh(stables, new THREE.ConeGeometry(5.9, 3.8, 4), stdMat(0xb88b3a, 0.9), 0, 7.45, 0.4).rotation.y = Math.PI / 4;
  // Golden hay bales & paddock fence
  [[-2.2, -2.2], [-1.1, -2.2], [-1.7, -2.2]].forEach(([hx, hz], idx) => {
    addMesh(stables, new THREE.BoxGeometry(1.0, 0.72, 0.8), stdMat(0xdcb44e, 0.94), hx, idx === 2 ? 1.08 : 0.36, hz);
  });
  addMesh(stables, new THREE.BoxGeometry(2.0, 0.52, 0.7), crateMat, 1.9, 0.26, -2.1);
  capitalGroup.add(stables);
  pushCapitalBox(12.0, 30.4, 7.6, 5.4);

  // Wooden merchant wagons parked neatly across town districts
  [
    [-7.6, 2.2, 0.14],
    [8.2, -10.8, -0.25],
    [-29.2, 14.5, 0.08],
    [35.2, 14.8, -0.18],
    [-9.2, 24.5, 1.48],
  ].forEach(([wx, wz, wry]) => {
    pushCapitalBox(wx, wz, 2.1, 2.8);
    const wg = new THREE.Group();
    wg.position.set(wx, 0, wz);
    wg.rotation.y = wry;
    addMesh(wg, new THREE.BoxGeometry(1.6, 0.85, 2.8), crateMat, 0, 0.95, 0);
    addMesh(wg, new THREE.CylinderGeometry(0.85, 0.85, 2.75, 10, 1, false, 0, Math.PI), stdMat(0xefe4ce, 0.85), 0, 1.4, 0).rotation.x = Math.PI / 2;
    [-0.9, 0.9].forEach((ox) =>
      [-0.95, 0.95].forEach((oz) => {
        const wheel = addMesh(wg, new THREE.CylinderGeometry(0.48, 0.48, 0.14, 12), stdMat(0x4b2f1c, 0.86), ox, 0.48, oz);
        wheel.rotation.z = Math.PI / 2;
      }),
    );
    capitalGroup.add(wg);
  });

  // 11 Colorful Market Stalls along Grand Market & South Market cross-streets
  const stallColors = [0xc23e3a, 0x2d62ad, 0xe2c14e, 0x328c4e, 0x6f3194];
  const stallCoords: Array<[number, number]> = [
    [-11.8, -5.0],
    [-8.0, -5.0],
    [7.6, -4.8],
    [11.4, -4.8],
    [15.2, -4.8],
    [-23.5, -5.0],
    [23.5, -5.0],
    [-11.8, 8.2],
    [11.8, 8.2],
    [-24.2, 8.2],
    [24.6, 8.2],
  ];
  stallCoords.forEach(([sx, sz], i) => {
    pushCapitalBox(sx, sz, 3.0, 1.7);
    const stg = new THREE.Group();
    stg.position.set(sx, 0, sz);
    addMesh(stg, new THREE.BoxGeometry(2.8, 0.95, 1.4), crateMat, 0, 0.48, 0);
    addMesh(stg, new THREE.BoxGeometry(3.1, 0.16, 2.1), stdMat(stallColors[i % stallColors.length], 0.8), 0, 2.45, 0);
    [-1.3, 1.3].forEach((ox) =>
      [-0.7, 0.7].forEach((oz) => {
        addMesh(stg, new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), trunkMat, ox, 1.2, oz);
      }),
    );
    addMesh(stg, new THREE.BoxGeometry(0.65, 0.35, 0.55), stdMat(stallColors[(i + 2) % 5], 0.85), -0.65, 1.12, 0.12);
    addMesh(stg, new THREE.CylinderGeometry(0.28, 0.28, 0.55, 8), crateMat, 0.7, 1.22, 0.1);
    capitalGroup.add(stg);
  });

  // Royal Capital Plaza Fountain + Wrought-Iron Street Lanterns + Benches + Shade Trees
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(7.8, 0, -15.5);
  addMesh(fountainGroup, new THREE.CylinderGeometry(2.4, 2.65, 0.55, 16), capitalStoneMat, 0, 0.28, 0);
  const fWater = addMesh(fountainGroup, new THREE.CircleGeometry(2.15, 24), stdMat(0xffffff, 0.18, 0.15, waterTex), 0, 0.57, 0);
  fWater.rotation.x = -Math.PI / 2;
  addMesh(fountainGroup, new THREE.CylinderGeometry(0.45, 0.6, 1.55, 10), capitalStoneMat, 0, 1.05, 0);
  const fJet = addMesh(
    fountainGroup,
    new THREE.ConeGeometry(0.28, 1.15, 10),
    new THREE.MeshBasicMaterial({ color: 0xa6e8ff, transparent: true, opacity: 0.72 }),
    0,
    2.2,
    0,
    false,
    false,
  );
  capitalGroup.add(fountainGroup);
  pushCapitalCircle(7.8, -15.5, 3.1);

  // Wooden park benches placed nicely along squares & avenues
  [
    [-36.5, -5.0, 0],
    [-43.5, -5.0, 0],
    [21.6, 14.2, 0.4],
    [28.0, 14.2, -0.4],
    [-21.2, 14.5, 0.4],
    [-6.6, 17.5, Math.PI / 2],
    [6.6, 17.5, Math.PI / 2],
  ].forEach(([bx, bz, ry]) => {
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    bg.rotation.y = ry;
    addMesh(bg, new THREE.BoxGeometry(1.7, 0.12, 0.55), stdMat(0x6e4728, 0.85), 0, 0.46, 0);
    addMesh(bg, new THREE.BoxGeometry(1.7, 0.42, 0.1), stdMat(0x6e4728, 0.85), 0, 0.72, -0.22);
    [-0.7, 0.7].forEach((lx) => {
      addMesh(bg, new THREE.BoxGeometry(0.12, 0.46, 0.48), ironMat, lx, 0.23, 0);
    });
    capitalGroup.add(bg);
  });

  // Wrought-iron lanterns lining Royal Boulevard & outer cross-streets
  [-1, 1].forEach((s) => {
    [28, 17, 4, -3, -10, -18].forEach((lz) => {
      addMesh(capitalGroup, new THREE.CylinderGeometry(0.08, 0.12, 3.1, 6), ironMat, s * 6.4, 1.55, lz);
      addMesh(capitalGroup, new THREE.BoxGeometry(0.42, 0.52, 0.42), warmWinMat, s * 6.4, 3.25, lz, false, false);
    });
    [-22, -35, -45, -58, -74].forEach((lx) => {
      [-5.6, 1.6, 14.8, 28.0, 41.2, 50.0, 62.5, 76.0].forEach((lz) => {
        if ((Math.abs(lx) === 35 || Math.abs(lx) === 45) && lz > 56 && lz < 74) return;
        addMesh(capitalGroup, new THREE.CylinderGeometry(0.08, 0.12, 3.0, 6), ironMat, s * Math.abs(lx), 1.5, lz);
        addMesh(capitalGroup, new THREE.BoxGeometry(0.38, 0.48, 0.38), warmWinMat, s * Math.abs(lx), 3.12, lz, false, false);
      });
    });
    // Boulevard lamps running south across the canal to the Grand South Gate
    [40, 52, 62, 74, 86].forEach((lz) => {
      addMesh(capitalGroup, new THREE.CylinderGeometry(0.08, 0.12, 3.1, 6), ironMat, s * 6.4, 1.55, lz);
      addMesh(capitalGroup, new THREE.BoxGeometry(0.42, 0.52, 0.42), warmWinMat, s * 6.4, 3.25, lz, false, false);
    });
  });

  // === GRAND ROYAL CANAL (z = 42.5..48.5) WITH 3 ARCHED STONE BRIDGES ===
  const canalWater = addMesh(
    capitalGroup,
    new THREE.PlaneGeometry(176, 6.2),
    stdMat(0x2f7fb8, 0.16, 0.25, waterTex),
    0,
    0.04,
    45.5,
    false,
    true,
  );
  canalWater.rotation.x = -Math.PI / 2;
  // Stone canal embankments
  [42.2, 48.8].forEach((cz) => {
    addMesh(capitalGroup, new THREE.BoxGeometry(176, 0.65, 0.85), capitalStoneMat, 0, 0.32, cz);
  });
  // 3 wide walkable stone arch bridges across the canal
  [
    { x: 0, w: 12.2 },
    { x: -47.8, w: 7.4 },
    { x: 47.8, w: 7.4 },
  ].forEach(({ x: bx, w: bw }) => {
    const brg = new THREE.Group();
    brg.position.set(bx, 0, 45.5);
    brg.userData.capBridge = true;
    addMesh(brg, new THREE.BoxGeometry(bw, 0.34, 7.6), capitalPaveMat, 0, 0.14, 0, false, true);
    [-1, 1].forEach((rs) => {
      addMesh(brg, new THREE.BoxGeometry(0.55, 1.15, 7.8), capitalStoneMat, rs * (bw * 0.5 + 0.15), 0.58, 0);
      addMesh(brg, new THREE.BoxGeometry(0.85, 1.45, 0.85), capitalStoneMat, rs * (bw * 0.5 + 0.15), 0.72, -3.7);
      addMesh(brg, new THREE.BoxGeometry(0.85, 1.45, 0.85), capitalStoneMat, rs * (bw * 0.5 + 0.15), 0.72, 3.7);
    });
    capitalGroup.add(brg);
  });

  // === NEW OUTER WARD LANDMARK 1: Herald Square & Golden Clover Obelisk (0, 61.5) ===
  const heraldSquare = new THREE.Group();
  heraldSquare.position.set(0, 0, 61.5);
  addMesh(heraldSquare, new THREE.CylinderGeometry(8.5, 8.9, 0.12, 16), capitalStoneMat, 0, 0.06, 0);
  addMesh(heraldSquare, new THREE.BoxGeometry(3.2, 1.2, 3.2), capitalStoneMat, 0, 0.65, 0);
  addMesh(heraldSquare, new THREE.BoxGeometry(1.75, 9.5, 1.75), castleWhiteMat, 0, 5.9, 0);
  addMesh(heraldSquare, new THREE.ConeGeometry(1.3, 2.2, 4), stdMat(0xe6be4c, 0.28, 0.82), 0, 11.7, 0).rotation.y = Math.PI / 4;
  capitalGroup.add(heraldSquare);
  pushCapitalCircle(0, 61.5, 2.3);

  // === NEW OUTER WARD LANDMARK 2: St. Clover Grand Cathedral & Twin Belfries (real-life ~47m spires!) ===
  const cathedral = new THREE.Group();
  cathedral.position.set(-35.5, 0, 65.5);
  addMesh(cathedral, new THREE.BoxGeometry(16.5, 0.6, 15.0), capitalStoneMat, 0, 0.3, 0);
  addMesh(cathedral, new THREE.BoxGeometry(14.0, 19.5, 11.8), castleWhiteMat, 0, 10.05, 0);
  const cathRoof = addMesh(cathedral, new THREE.CylinderGeometry(0.5, 10.2, 13.0, 3), royalRoofBlue, 0, 22.8, 0);
  cathRoof.rotation.set(Math.PI / 2, Math.PI / 6, 0);
  // Twin Monumental Belfry Spires facing North toward the canal
  [-5.2, 5.2].forEach((tx) => {
    addMesh(cathedral, new THREE.BoxGeometry(3.8, 34.0, 3.8), castleWhiteMat, tx, 17.0, -5.8);
    addMesh(cathedral, new THREE.ConeGeometry(3.1, 11.5, 4), royalRoofBlue, tx, 39.5, -5.8).rotation.y = Math.PI / 4;
    addMesh(cathedral, new THREE.CylinderGeometry(0.14, 0.2, 3.0, 6), stdMat(0xe6be4c, 0.3, 0.82), tx, 46.8, -5.8);
  });
  // Glowing stained glass rose window + grand arched portal
  addMesh(cathedral, new THREE.CircleGeometry(2.6, 24), new THREE.MeshBasicMaterial({ map: stainedGlassTex }), 0, 13.0, -6.0);
  addMesh(cathedral, new THREE.TorusGeometry(2.75, 0.24, 8, 24), stdMat(0xe6be4c, 0.35, 0.68), 0, 13.0, -6.0);
  addMesh(cathedral, new THREE.BoxGeometry(3.6, 5.4, 0.6), stdMat(0x523220, 0.85), 0, 2.9, -5.96);
  capitalGroup.add(cathedral);
  pushCapitalBox(-35.5, 65.5, 16.2, 14.2);

  // === NEW OUTER WARD LANDMARK 3: Grand Bazaar Rotunda Pavilion (real-life grand arcade!) ===
  const bazaar = new THREE.Group();
  bazaar.position.set(35.5, 0, 65.5);
  addMesh(bazaar, new THREE.CylinderGeometry(7.2, 7.5, 0.45, 16), capitalStoneMat, 0, 0.22, 0);
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    addMesh(bazaar, new THREE.CylinderGeometry(0.38, 0.46, 10.2, 8), castleWhiteMat, Math.cos(ang) * 5.8, 5.3, Math.sin(ang) * 5.8);
  }
  addMesh(bazaar, new THREE.CylinderGeometry(6.8, 7.0, 1.35, 16), capitalStoneMat, 0, 10.9, 0);
  addMesh(bazaar, new THREE.ConeGeometry(6.8, 6.4, 16), royalRoofRed, 0, 14.7, 0);
  addMesh(bazaar, new THREE.SphereGeometry(0.95, 10, 8), stdMat(0xe6be4c, 0.28, 0.8), 0, 18.2, 0);
  capitalGroup.add(bazaar);
  pushCapitalCircle(35.5, 65.5, 3.6);
  // Extra Bazaar stalls encircling the Rotunda
  [
    [25.5, 58.0], [45.5, 58.0], [25.5, 74.0], [45.5, 74.0],
    [13.5, 60.5], [13.5, 74.5], [-13.5, 60.5], [-13.5, 74.5],
  ].forEach(([sx, sz], i) => {
    pushCapitalBox(sx, sz, 3.0, 1.7);
    const bsg = new THREE.Group();
    bsg.position.set(sx, 0, sz);
    addMesh(bsg, new THREE.BoxGeometry(2.8, 0.95, 1.4), crateMat, 0, 0.48, 0);
    addMesh(bsg, new THREE.BoxGeometry(3.1, 0.16, 2.1), stdMat(stallColors[(i + 1) % stallColors.length], 0.8), 0, 2.45, 0);
    [-1.3, 1.3].forEach((ox) =>
      [-0.7, 0.7].forEach((oz) => {
        addMesh(bsg, new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), trunkMat, ox, 1.2, oz);
      }),
    );
    capitalGroup.add(bsg);
  });

  // === NEW OUTER WARD LANDMARK 4: Far West Giant Windmill & Grain Quarter (-71.5, 5.0) ===
  const capWindmillGroup = new THREE.Group();
  capWindmillGroup.position.set(-71.5, 0, 5.0);
  addMesh(capWindmillGroup, new THREE.CylinderGeometry(3.8, 5.2, 24.0, 12), capitalStoneMat, 0, 12.0, 0);
  addMesh(capWindmillGroup, new THREE.ConeGeometry(4.6, 5.6, 12), royalRoofRed, 0, 26.8, 0);
  const capWindmillBlades = new THREE.Group();
  capWindmillBlades.position.set(0, 21.0, 4.2);
  for (let b = 0; b < 4; b++) {
    const bladePivot = new THREE.Group();
    bladePivot.rotation.z = (b * Math.PI) / 2;
    addMesh(bladePivot, new THREE.BoxGeometry(0.32, 11.4, 0.24), trunkMat, 0, 5.7, 0);
    addMesh(bladePivot, new THREE.BoxGeometry(2.1, 9.2, 0.08), stdMat(0xf4ead2, 0.88), 1.05, 6.2, 0.08);
    capWindmillBlades.add(bladePivot);
  }
  capWindmillGroup.add(capWindmillBlades);
  // Grain sacks & hay bales around the mill
  [[-3.2, 3.8], [-2.2, 4.3], [3.0, 3.6]].forEach(([gx, gz]) => {
    addMesh(capWindmillGroup, new THREE.BoxGeometry(1.1, 0.85, 0.85), stdMat(0xc9ad6c, 0.9), gx, 0.42, gz);
  });
  capitalGroup.add(capWindmillGroup);
  pushCapitalCircle(-71.5, 5.0, 5.4);

  // === NEW OUTER WARD LANDMARK 5: Far East Magic Knights Barracks & Training Yard (71.5, 5.0) ===
  const barracksGroup = new THREE.Group();
  barracksGroup.position.set(71.5, 0, 5.0);
  addMesh(barracksGroup, new THREE.BoxGeometry(12.2, 13.5, 7.8), ruinStoneMat, 0, 6.75, -6.5);
  addMesh(barracksGroup, new THREE.ConeGeometry(8.9, 5.6, 4), royalRoofBlue, 0, 16.2, -6.5).rotation.y = Math.PI / 4;
  // Sand sparring ring & 4 wooden training dummies
  const sparSand = addMesh(barracksGroup, new THREE.CylinderGeometry(5.6, 5.6, 0.14, 18), stdMat(0xdcb97b, 0.94), 0, 0.07, 4.2);
  sparSand.receiveShadow = true;
  [[-2.8, 2.5], [2.8, 2.5], [-2.8, 6.0], [2.8, 6.0]].forEach(([dx, dz]) => {
    addMesh(barracksGroup, new THREE.CylinderGeometry(0.16, 0.2, 1.9, 6), trunkMat, dx, 0.95, dz);
    addMesh(barracksGroup, new THREE.BoxGeometry(1.15, 0.18, 0.18), trunkMat, dx, 1.45, dz);
    addMesh(barracksGroup, new THREE.BoxGeometry(0.45, 0.52, 0.45), stdMat(0xc7a354, 0.88), dx, 1.32, dz);
    addMesh(barracksGroup, new THREE.SphereGeometry(0.24, 7, 6), stdMat(0xc7a354, 0.88), dx, 1.95, dz);
  });
  capitalGroup.add(barracksGroup);
  pushCapitalBox(71.5, -1.5, 12.6, 8.0);

  // === Extra Outer Ward Multi-Story Townhouses, Bakeries, Cottages & Warehouses ===
  const outerHouses: Array<[number, number, number, number, number, number, 'E' | 'W' | 'N' | 'S']> = [
    [-55.8, -8.5, 8.2, 8.8, 6.8, 0, 'E'],
    [-55.8, 17.5, 8.4, 7.6, 6.8, 1, 'E'],
    [-55.8, 30.0, 8.0, 8.2, 6.2, 2, 'N'],
    [55.8, -8.5, 8.2, 9.0, 6.8, 1, 'W'],
    [55.8, 17.5, 8.4, 7.8, 6.8, 2, 'W'],
    [55.8, 30.0, 8.0, 8.0, 6.2, 0, 'N'],
    [-71.5, 29.8, 8.8, 7.2, 6.4, 0, 'N'],
    [-71.5, -19.0, 8.6, 7.4, 5.2, 1, 'S'],
    [71.5, 29.8, 9.2, 8.4, 6.4, 2, 'N'],
    [71.5, -19.0, 8.6, 7.6, 5.2, 1, 'S'],
    // South-West Orchard Cottages & South-East Freight Warehouses
    [-56.0, 61.5, 8.2, 6.4, 6.8, 0, 'S'],
    [-56.0, 75.5, 8.4, 6.8, 6.4, 1, 'N'],
    [-71.5, 61.5, 7.8, 5.8, 6.2, 2, 'S'],
    [-71.5, 75.5, 8.2, 6.2, 6.4, 0, 'N'],
    [56.0, 61.5, 9.6, 8.2, 7.4, 1, 'S'],
    [56.0, 75.5, 9.4, 7.8, 7.0, 2, 'N'],
    [71.5, 61.5, 9.8, 8.6, 7.2, 0, 'S'],
    [71.5, 75.5, 9.2, 8.0, 6.8, 1, 'N'],
    // Houses lining the Grand South Gate Boulevard
    [-12.5, 86.2, 7.4, 6.8, 5.6, 2, 'N'],
    [12.5, 86.2, 7.4, 7.0, 5.6, 0, 'N'],
    [-25.5, 86.2, 7.8, 7.2, 5.6, 1, 'N'],
    [25.5, 86.2, 7.8, 6.8, 5.6, 2, 'N'],
    [-39.5, 30.2, 8.2, 7.4, 6.2, 0, 'N'],
    [39.5, 30.2, 8.2, 7.8, 6.2, 1, 'N'],
    [-24.4, 30.2, 7.8, 7.0, 6.0, 2, 'N'],
    [24.4, 30.2, 7.8, 7.2, 6.0, 0, 'N'],
  ];
  outerHouses.forEach(([bx, bz, bw, bh, bd, tIdx, face], idx) => {
    addTownhouse(bx, bz, bw, bh, bd, tIdx, idx + 40, face);
  });

  // Lush manicured Royal Capital Trees (Instanced trunks & canopies across EVERY ward!)
  const capTreeCoords: Array<[number, number]> = [
    [-35.2, -13.2], [-44.8, -13.2], [-35.2, -3.8], [-44.8, -3.8],
    [20.4, 14.0], [29.2, 14.0], [20.4, 21.0], [29.2, 21.0],
    [-20.4, 14.0], [-28.4, 14.0], [-20.4, 21.0],
    // Canal bank promenades
    [-14, 40.2], [-28, 40.2], [-39, 40.2], [-58, 40.2], [-73, 40.2],
    [14, 40.2], [28, 40.2], [39, 40.2], [58, 40.2], [73, 40.2],
    [-14, 50.8], [-28, 50.8], [-39, 50.8], [-58, 50.8], [-73, 50.8],
    [14, 50.8], [28, 50.8], [39, 50.8], [58, 50.8], [73, 50.8],
    // Herald Square corners & Cathedral courtyard
    [-9.5, 56.5], [9.5, 56.5], [-9.5, 66.5], [9.5, 66.5],
    [-46.2, 58.2], [-46.2, 72.5], [-24.8, 58.2], [-24.8, 72.5],
    // Far West Orchard trees
    [-82.5, 56.0], [-82.5, 64.0], [-82.5, 72.0], [-82.5, 80.0],
    [-64.0, 56.8], [-64.0, 79.8], [-76.0, 56.8], [-76.0, 79.8],
    // Outer Gate avenue trees & perimeter woodland backdrop
    [-8.5, 93.8], [8.5, 93.8], [-22, 95.5], [22, 95.5], [-40, 96.5], [40, 96.5], [-62, 96.5], [62, 96.5],
    [-93, -10], [-93, 12], [-93, 34], [-93, 56], [-93, 78],
    [93, -10], [93, 12], [93, 34], [93, 56], [93, 78],
  ];
  const capTrunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.3, 2.2, 7), trunkMat, capTreeCoords.length);
  const capLeafInst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.55, 1), stdMat(0xffffff, 0.88), capTreeCoords.length);
  const leafPal = [0x2e6f38, 0x3b8442, 0x265e30, 0x4b8e48];
  capTreeCoords.forEach(([tx, tz], i) => {
    const sc = 0.85 + (i % 4) * 0.14;
    dummy.position.set(tx, 1.1 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.updateMatrix();
    capTrunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 2.85 * sc, tz);
    dummy.scale.set(sc * 1.05, sc * 1.15, sc * 1.05);
    dummy.updateMatrix();
    capLeafInst.setMatrixAt(i, dummy.matrix);
    capLeafInst.setColorAt(i, cTmp.setHex(leafPal[i % leafPal.length]));
  });
  capTrunkInst.computeBoundingSphere();
  capLeafInst.computeBoundingSphere();
  if (capLeafInst.instanceColor) capLeafInst.instanceColor.needsUpdate = true;
  capitalGroup.add(capTrunkInst, capLeafInst);

  // Fortified Inner Kingdom Wall & Grand Gatehouse (z = -24) + MASSIVE Outer City Walls (x = ±88, z = 92)
  const capitalBanners: THREE.Mesh[] = [];
  [-1, 1].forEach((s) => {
    // Inner North Wall (real-life medieval citadel wall: 15m tall + 24m gatehouse towers!)
    addMesh(capitalGroup, new THREE.BoxGeometry(85, 15.2, 3.0), capitalStoneMat, s * 47.5, 7.6, -24);
    for (let m = 0; m < 17; m++) {
      addMesh(capitalGroup, new THREE.BoxGeometry(2.2, 1.8, 3.2), capitalStoneMat, s * (9.5 + m * 4.7), 16.0, -24);
    }
    // Flanking Gatehouse Towers
    addMesh(capitalGroup, new THREE.CylinderGeometry(2.7, 3.0, 22.8, 12), capitalStoneMat, s * 6.2, 11.4, -24);
    addMesh(capitalGroup, new THREE.ConeGeometry(3.8, 6.8, 12), royalRoofRed, s * 6.2, 26.2, -24);
    // Mid & Corner Bastion Watchtowers on Inner Wall
    [28, 56, 88].forEach((wx, wi) => {
      addMesh(capitalGroup, new THREE.CylinderGeometry(2.7, 3.1, 21.0 + wi * 1.5, 10), capitalStoneMat, s * wx, 10.5 + wi * 0.75, -24);
      addMesh(capitalGroup, new THREE.ConeGeometry(3.7, 6.2, 10), wi % 2 ? royalRoofRed : royalRoofBlue, s * wx, 24.0 + wi * 1.5, -24);
    });

    // Massive West & East Outer Curtain Walls (14m tall!)
    addMesh(capitalGroup, new THREE.BoxGeometry(3.0, 14.0, 118), capitalStoneMat, s * 88, 7.0, 34);
    for (let cm = -20; cm <= 88; cm += 6.0) {
      addMesh(capitalGroup, new THREE.BoxGeometry(3.2, 1.75, 2.3), capitalStoneMat, s * 88, 14.8, cm);
    }
    [14, 45.5, 68].forEach((wz, wi) => {
      addMesh(capitalGroup, new THREE.CylinderGeometry(2.7, 3.0, 20.0, 10), capitalStoneMat, s * 88, 10.0, wz);
      addMesh(capitalGroup, new THREE.ConeGeometry(3.7, 6.2, 10), wi % 2 ? royalRoofRed : royalRoofBlue, s * 88, 23.0, wz);
    });
    // Corner South Bastion Towers
    addMesh(capitalGroup, new THREE.CylinderGeometry(3.2, 3.6, 22.8, 10), capitalStoneMat, s * 88, 11.4, 92);
    addMesh(capitalGroup, new THREE.ConeGeometry(4.5, 7.2, 10), royalRoofRed, s * 88, 26.4, 92);

    // Grand South City Wall & Gatehouse Arch (z = 92)
    addMesh(capitalGroup, new THREE.BoxGeometry(82, 14.0, 3.0), capitalStoneMat, s * 47.0, 7.0, 92);
    for (let sm = 0; sm < 16; sm++) {
      addMesh(capitalGroup, new THREE.BoxGeometry(2.2, 1.75, 3.2), capitalStoneMat, s * (9.5 + sm * 4.9), 14.8, 92);
    }
    addMesh(capitalGroup, new THREE.CylinderGeometry(2.8, 3.1, 21.8, 10), capitalStoneMat, s * 6.4, 10.9, 92);
    addMesh(capitalGroup, new THREE.ConeGeometry(3.8, 6.4, 10), royalRoofBlue, s * 6.4, 24.9, 92);
    const sBan = addMesh(capitalGroup, new THREE.BoxGeometry(1.7, 6.2, 0.14), stdMat(s > 0 ? 0x2a5fa8 : 0xc03a3a, 0.8), s * 4.1, 7.6, 90.3);
    capitalBanners.push(sBan);
  });
  // Inner Gatehouse Bridge & Gold Crest
  addMesh(capitalGroup, new THREE.BoxGeometry(10.8, 4.4, 3.2), capitalStoneMat, 0, 14.0, -24);
  addMesh(capitalGroup, new THREE.BoxGeometry(4.2, 1.1, 3.4), stdMat(0xdcb452, 0.42, 0.58), 0, 14.0, -24);
  // South Gatehouse Arch Lintel
  addMesh(capitalGroup, new THREE.BoxGeometry(10.8, 4.2, 3.2), capitalStoneMat, 0, 13.0, 92);

  // Elevated Noble Terrace (z = -31..-56, y = 4.2) with Grand Central Staircase & Noble Estates
  addMesh(capitalGroup, new THREE.BoxGeometry(106, 4.2, 26), capitalStoneMat, 0, 2.1, -44);
  for (let st = 0; st < 8; st++) {
    addMesh(capitalGroup, new THREE.BoxGeometry(11.6, 0.55, 6.5 - st * 0.7), capitalPaveMat, 0, 0.28 + st * 0.52, -30.5 + st * 0.35);
  }
  [-1, 1].forEach((s) => {
    const nx = s * 17.5;
    addMesh(capitalGroup, new THREE.BoxGeometry(13.5, 11.4, 9.5), castleWhiteMat, nx, 4.2 + 5.7, -40);
    addMesh(capitalGroup, new THREE.ConeGeometry(9.2, 5.8, 4), s > 0 ? royalRoofBlue : royalRoofRed, nx, 4.2 + 14.2, -40).rotation.y = Math.PI / 4;
    for (let c = -2; c <= 2; c++) {
      addMesh(capitalGroup, new THREE.CylinderGeometry(0.32, 0.38, 10.2, 8), castleWhiteMat, nx + c * 2.6, 4.2 + 5.1, -34.8);
    }
    addMesh(capitalGroup, new THREE.BoxGeometry(9.2, 9.2, 8.2), timberMats[1], s * 31.5, 4.2 + 4.6, -43);
    addMesh(capitalGroup, new THREE.ConeGeometry(6.8, 4.8, 4), royalRoofRed, s * 31.5, 4.2 + 11.6, -43).rotation.y = Math.PI / 4;
    addMesh(capitalGroup, new THREE.BoxGeometry(10.0, 9.8, 8.0), castleWhiteMat, s * 45.0, 4.2 + 4.9, -42);
    addMesh(capitalGroup, new THREE.ConeGeometry(7.2, 5.2, 4), royalRoofBlue, s * 45.0, 4.2 + 12.4, -42).rotation.y = Math.PI / 4;
    [-33.5, -47.5].forEach((tz) => {
      addMesh(capitalGroup, new THREE.CylinderGeometry(0.18, 0.24, 1.6, 6), trunkMat, s * 8.2, 4.2 + 0.8, tz);
      addMesh(capitalGroup, new THREE.ConeGeometry(1.1, 4.6, 7), stdMat(0x2d6634, 0.9), s * 8.2, 4.2 + 3.6, tz);
    });
  });

  // Monumental Real-Life Clover Castle Keep (z = -68, soaring to y = 66m!)
  addMesh(capitalGroup, new THREE.BoxGeometry(34, 22, 22), castleWhiteMat, 0, 11.0, -68);
  addMesh(capitalGroup, new THREE.CylinderGeometry(6.2, 7.4, 48, 16), castleWhiteMat, 0, 24.0, -68);
  addMesh(capitalGroup, new THREE.ConeGeometry(7.6, 15.0, 16), royalRoofRed, 0, 55.4, -68);
  addMesh(capitalGroup, new THREE.CylinderGeometry(0.28, 0.38, 5.5, 8), stdMat(0xe6c14a, 0.35, 0.72), 0, 65.5, -68);
  addMesh(capitalGroup, new THREE.CircleGeometry(3.2, 24), new THREE.MeshBasicMaterial({ map: stainedGlassTex }), 0, 22.0, -56.9);
  addMesh(capitalGroup, new THREE.TorusGeometry(3.4, 0.3, 8, 24), stdMat(0xe6c14a, 0.38, 0.65), 0, 22.0, -56.85);
  [-1, 1].forEach((s) => {
    addMesh(capitalGroup, new THREE.CylinderGeometry(3.6, 4.1, 38, 12), castleWhiteMat, s * 13.8, 19.0, -66);
    addMesh(capitalGroup, new THREE.ConeGeometry(4.8, 11.2, 12), royalRoofBlue, s * 13.8, 43.4, -66);
    addMesh(capitalGroup, new THREE.CylinderGeometry(2.6, 3.0, 30, 10), castleWhiteMat, s * 20.5, 15.0, -69);
    addMesh(capitalGroup, new THREE.ConeGeometry(3.5, 8.6, 10), royalRoofRed, s * 20.5, 34.2, -69);
    const cBan = addMesh(capitalGroup, new THREE.BoxGeometry(2.6, 9.2, 0.16), stdMat(0xd6b55a, 0.5, 0.4), s * 8.2, 18.2, -56.8);
    capitalBanners.push(cBan);
  });

  // Living, Walking, Conversing Royal Citizens & Patrolling Knights
  interface CapitalCitizen {
    id: number;
    kind: 'walk' | 'talk' | 'guard';
    name: string;
    role: string;
    lines: string[];
    x: number;
    z: number;
    yaw: number;
    scale: number;
    tunicCol: number;
    hairCol: number;
    skinCol: number;
    phase: number;
    speed: number;
    waypoints: Array<[number, number]>;
    wpIdx: number;
    waitTimer: number;
    stridePhase: number;
    talkPairIdx: number;
    speechSprite?: THREE.Sprite;
  }

  const createChatBubbleTexture = () => {
    const cv = document.createElement('canvas');
    cv.width = 128;
    cv.height = 84;
    const ctx = cv.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(13, 10, 18, 0.92)';
      ctx.strokeStyle = '#e4ba59';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(10, 8, 108, 56, 18);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(54, 64);
      ctx.lineTo(64, 78);
      ctx.lineTo(74, 64);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ['#e62e49', '#e4ba59', '#f5efe0'].forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(38 + i * 26, 36, 6.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const chatBubbleTex = createChatBubbleTexture();

  const citizens: CapitalCitizen[] = [];
  const addCitizen = (
    c: Omit<CapitalCitizen, 'id' | 'stridePhase' | 'waitTimer' | 'wpIdx' | 'talkPairIdx' | 'speechSprite'> & {
      talkPairIdx?: number;
      showBubble?: boolean;
    },
  ) => {
    const id = citizens.length;
    let speechSprite: THREE.Sprite | undefined;
    if (c.showBubble) {
      speechSprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: chatBubbleTex, transparent: true, depthWrite: false }),
      );
      speechSprite.scale.set(0.82, 0.54, 1);
      speechSprite.position.set(c.x, 2.55, c.z);
      capitalGroup.add(speechSprite);
    }
    citizens.push({
      ...c,
      id,
      wpIdx: 1 % Math.max(1, c.waypoints.length),
      waitTimer: 0,
      stridePhase: c.phase,
      talkPairIdx: c.talkPairIdx ?? -1,
      speechSprite,
    });
  };

  // Conversing Pairs living daily life in streets, markets, fountain & alleys
  const pairSpecs: Array<{
    a: { name: string; role: string; lines: string[]; x: number; z: number };
    b: { name: string; role: string; lines: string[]; x: number; z: number };
  }> = [
    {
      a: {
        name: 'Gideon',
        role: 'Market Baker',
        x: -7.9,
        z: -3.2,
        lines: [
          'Fresh roasted potato tarts! Even the Magic Knights stop by for breakfast before the exam.',
          'Wait—you have a Hage accent! Best of luck out there against the nobles, kid!',
        ],
      },
      b: {
        name: 'Mina',
        role: 'Street Shopper',
        x: -7.2,
        z: -2.1,
        lines: [
          'Smell those tarts! I always check the West Market stall before heading up to the fountain.',
        ],
      },
    },
    {
      a: {
        name: 'Bram',
        role: 'Grimoire Merchant',
        x: -11.8,
        z: -3.2,
        lines: [
          'Fine leather grimoire pouches, stitched right here in the Royal Capital!',
          'Hold on... your grimoire looks Pitch Black and covered in grime. Wait—how many leaves are on that?!',
        ],
      },
      b: {
        name: 'Theo',
        role: 'Exam Hopeful',
        x: -11.1,
        z: -1.9,
        lines: [
          'I traveled three days to buy a proper satchel before stepping into the Colosseum!',
        ],
      },
    },
    {
      a: {
        name: 'Lord Cedric',
        role: 'Nobleman',
        x: -20.2,
        z: -1.9,
        lines: [
          'Hmph. Commoners flooding our noble avenues just because it is Exam Day.',
          'You actually think muscle alone can impress nine Magic Knight Captains? Don’t make me laugh.',
        ],
      },
      b: {
        name: 'Lady Vivienne',
        role: 'Noblewoman',
        x: -19.0,
        z: -2.3,
        lines: [
          'I heard William Vangeance of the Golden Dawn is personally watching the arena today!',
        ],
      },
    },
    {
      a: {
        name: 'Sera',
        role: 'Silk Vendor',
        x: 11.4,
        z: -3.1,
        lines: [
          'Scarlet banners, Golden Dawn sashes, silver thread—take a look around the East Market!',
        ],
      },
      b: {
        name: 'Kael',
        role: 'Courier',
        x: 12.1,
        z: -1.8,
        lines: [
          'Busy morning! Packages to the noble terrace, then straight down to the Colosseum Gate.',
        ],
      },
    },
    {
      a: {
        name: 'Hanna',
        role: 'Fountain Sightseer',
        x: 5.2,
        z: -14.2,
        lines: [
          'Look up past the Inner Wall—Clover Castle towers over the entire kingdom!',
          'One day a true hero will stand at the top and protect everyone equally.',
        ],
      },
      b: {
        name: 'Lukas',
        role: 'Royal Scholar',
        x: 4.5,
        z: -15.3,
        lines: [
          'The fountain plaza draws people from every corner of the realm during the Entrance Exam.',
        ],
      },
    },
    {
      a: {
        name: 'Toma',
        role: 'Alley Dreamer',
        x: -17.6,
        z: -7.5,
        lines: [
          'Psst! Another commoner taking the Magic Knights Exam?!',
          'Do not listen to the nobles on the main street—show them what a Forsaken Realm fighter can do!',
        ],
      },
      b: {
        name: 'Nora',
        role: 'Alley Local',
        x: -17.2,
        z: -6.2,
        lines: [
          'These side alleys are quiet compared to the boulevard, right? Come back anytime!',
        ],
      },
    },
    {
      a: {
        name: 'Doran',
        role: 'Blacksmith Apprentice',
        x: 20.5,
        z: -13.3,
        lines: [
          'Whoa—what kind of giant slab of iron are you carrying on your back?!',
          'It looks ancient and heavy enough to split a boulder in half!',
        ],
      },
      b: {
        name: 'Rina',
        role: 'Flower Seller',
        x: 19.6,
        z: -14.4,
        lines: [
          'Even steel needs steady hands. Breathe easy before you step through the Colosseum Gate!',
        ],
      },
    },
    {
      a: {
        name: 'Alden',
        role: 'Town Herald',
        x: -4.2,
        z: 3.4,
        lines: [
          'Hear ye! The Magic Knights Entrance Exam begins shortly through the North Gatehouse!',
          'Follow the glowing golden chevrons straight ahead up the Royal Boulevard!',
        ],
      },
      b: {
        name: 'Clara',
        role: 'Citizen',
        x: -3.2,
        z: 4.3,
        lines: [
          'Everyone is heading North toward the Colosseum! Look at the banners waving in the wind.',
        ],
      },
    },
    {
      a: {
        name: 'Hector',
        role: 'Clockmaker',
        x: -36.8,
        z: -4.2,
        lines: [
          'Listen close—you can hear the Royal Clock Tower chime across every district of the capital!',
          'We built this square so merchants and travelers can always tell the hour.',
        ],
      },
      b: {
        name: 'Iris',
        role: 'Traveler',
        x: -35.8,
        z: -3.1,
        lines: [
          'What a huge tower! The West District is way livelier than I expected.',
        ],
      },
    },
    {
      a: {
        name: 'Martha',
        role: 'Water Bearer',
        x: -22.2,
        z: 17.5,
        lines: [
          'Cool spring water straight from under the capital cobblestones. Help yourself!',
          'Head East back to the Royal Boulevard whenever you’re ready for the Entrance Exam.',
        ],
      },
      b: {
        name: 'Sam',
        role: 'Apprentice Baker',
        x: -21.2,
        z: 16.4,
        lines: [
          'Every morning we draw water from this Wishing Well for our sweet potato dough!',
        ],
      },
    },
    {
      a: {
        name: 'Garrick',
        role: 'Master Blacksmith',
        x: 36.2,
        z: -6.8,
        lines: [
          'By the Clover—what metal is that colossal black blade made from?!',
          'Never seen steel that absorbs light like that. Careful where you swing it, boy!',
        ],
      },
      b: {
        name: 'Valen',
        role: 'Silver Eagle Scout',
        x: 35.1,
        z: -5.9,
        lines: [
          'I stopped by to inspect new swords before the Entrance Exam starts. Good forge here.',
        ],
      },
    },
    {
      a: {
        name: 'Celine',
        role: 'Royal Poet',
        x: 22.8,
        z: 14.8,
        lines: [
          'The East Garden Gazebo is the calmest corner of the Royal Capital.',
          'All the flowers bloom bright on Magic Knights Exam Day!',
        ],
      },
      b: {
        name: 'Julian',
        role: 'Young Noble',
        x: 23.7,
        z: 13.7,
        lines: [
          'My family donated the marble pillars here. Enjoy the shade before you face the Captains!',
        ],
      },
    },
    {
      a: {
        name: 'Barney',
        role: 'Clover Innkeeper',
        x: -10.8,
        z: 25.4,
        lines: [
          'Welcome to the Clover Inn! Hot stew, soft beds, and loud music every night.',
          'Become a Magic Knight and your first meal back here is on the house!',
        ],
      },
      b: {
        name: 'Pip',
        role: 'Traveling Bard',
        x: -9.8,
        z: 26.2,
        lines: [
          'I’m tuning my lute for a ballad about a peasant boy becoming Wizard King!',
        ],
      },
    },
    {
      a: {
        name: 'Wren',
        role: 'Stablehand',
        x: 10.6,
        z: 26.2,
        lines: [
          'The South Gate just opened wide for examinees riding in from the Common and Forsaken Realms!',
        ],
      },
      b: {
        name: 'Kip',
        role: 'Country Examinee',
        x: 9.7,
        z: 25.2,
        lines: [
          'My first time inside the Royal Capital walls! The streets go on forever!',
        ],
      },
    },
  ];

  pairSpecs.forEach((p, idx) => {
    const yawAB = Math.atan2(p.b.x - p.a.x, p.b.z - p.a.z);
    const yawBA = Math.atan2(p.a.x - p.b.x, p.a.z - p.b.z);
    addCitizen({
      kind: 'talk',
      name: p.a.name,
      role: p.a.role,
      lines: p.a.lines,
      x: p.a.x,
      z: p.a.z,
      yaw: yawAB,
      scale: 0.96 + (idx % 3) * 0.03,
      tunicCol: tunicPal[(idx * 3 + 1) % tunicPal.length],
      hairCol: hairPal[(idx * 5 + 2) % hairPal.length],
      skinCol: skinTintPal[idx % skinTintPal.length],
      phase: idx * 1.15,
      speed: 0,
      waypoints: [[p.a.x, p.a.z]],
      talkPairIdx: idx,
      showBubble: true,
    });
    addCitizen({
      kind: 'talk',
      name: p.b.name,
      role: p.b.role,
      lines: p.b.lines,
      x: p.b.x,
      z: p.b.z,
      yaw: yawBA,
      scale: 0.95 + ((idx + 1) % 3) * 0.03,
      tunicCol: tunicPal[(idx * 7 + 4) % tunicPal.length],
      hairCol: hairPal[(idx * 2 + 5) % hairPal.length],
      skinCol: skinTintPal[(idx + 1) % skinTintPal.length],
      phase: idx * 1.15 + 2.4,
      speed: 0,
      waypoints: [[p.b.x, p.b.z]],
      talkPairIdx: idx,
    });
  });

  // Strolling Townsfolk actively walking streets, markets, plazas & side alleys
  const walkerSpecs: Array<{
    name: string;
    role: string;
    lines: string[];
    waypoints: Array<[number, number]>;
    speed: number;
  }> = [
    {
      name: 'Corin',
      role: 'Strolling Citizen',
      lines: ['Walking down the Royal Boulevard always puts me in high spirits! Good luck at the exam!'],
      waypoints: [[-4.9, 8.2], [-4.9, -18.5], [-2.8, -18.5], [-4.9, -1.5]],
      speed: 1.45,
    },
    {
      name: 'Elise',
      role: 'Town Shopper',
      lines: ['First the East Market stalls, then a stroll past the fountain. Nothing beats market day!'],
      waypoints: [[4.8, -19.0], [4.8, 6.5], [10.8, 0.2], [4.8, -12.0]],
      speed: 1.35,
    },
    {
      name: 'Rolf',
      role: 'Delivery Porter',
      lines: ['Heavy crates all morning! Still lighter than that giant black sword on your back, though!'],
      waypoints: [[-24.5, -1.2], [-6.5, -1.2], [-6.5, -13.5], [-24.5, -13.5]],
      speed: 1.55,
    },
    {
      name: 'Fiona',
      role: 'Capital Resident',
      lines: ['Did you check out the Cathedral and Windmill Quarter too? The whole city comes alive before the Knights Exam!'],
      waypoints: [[24.5, -1.5], [18.2, -1.5], [18.2, -13.5], [24.5, -13.5]],
      speed: 1.28,
    },
    {
      name: 'Toby',
      role: 'Young Messenger',
      lines: ['Running messages across town—move aside, future Wizard King coming through!'],
      waypoints: [[-17.6, -15.0], [-17.6, 4.5], [-10.0, -2.0], [-17.6, -2.0]],
      speed: 1.85,
    },
    {
      name: 'Marin',
      role: 'Weaver',
      lines: ['Every Magic Knight squad wears its own proud mantle. Which squad do you want to join?'],
      waypoints: [[10.2, -13.2], [25.0, -13.2], [25.0, -15.8], [10.2, -15.8]],
      speed: 1.2,
    },
    {
      name: 'Owen',
      role: 'Merchant',
      lines: ['Prices are fair if you know where to look down the West Cross-Street!'],
      waypoints: [[-25.5, -3.4], [-8.5, -3.4], [-8.5, -0.6], [-25.5, -0.6]],
      speed: 1.32,
    },
    {
      name: 'Sylvia',
      role: 'Noble Spectator',
      lines: ['Everyone is gathering at the Gatehouse. Make sure you don’t miss the Captains’ arrival!'],
      waypoints: [[1.2, -16.2], [11.8, -16.2], [11.8, -12.2], [1.2, -12.2]],
      speed: 1.25,
    },
    {
      name: 'Garrett',
      role: 'Wanderer',
      lines: ['From the Outer District to the Noble Terrace—walk far enough and you’ll see all of Clover Kingdom.'],
      waypoints: [[18.2, 5.2], [18.2, -15.0], [14.5, -15.0], [18.2, -2.0]],
      speed: 1.38,
    },
    {
      name: 'Lia',
      role: 'Student Mage',
      lines: ['Next year I’ll be taking the Magic Knights Entrance Exam too. Show us a great fight!'],
      waypoints: [[-4.4, -4.0], [4.4, -4.0], [4.4, 4.0], [-4.4, 4.0]],
      speed: 1.42,
    },
    {
      name: 'Benson',
      role: 'Clock Square Stroller',
      lines: ['The Clock Tower district is bustling today. Make sure you explore down the West Avenue!'],
      waypoints: [[-32.2, -14.8], [-32.2, 23.8], [-47.8, 23.8], [-47.8, -14.8]],
      speed: 1.48,
    },
    {
      name: 'Nadia',
      role: 'Garden Visitor',
      lines: ['Take a breath by the East Garden Gazebo if the crowds on the main road get too noisy!'],
      waypoints: [[32.2, -14.8], [32.2, 23.8], [47.8, 23.8], [47.8, -14.8]],
      speed: 1.38,
    },
    {
      name: 'Hugo',
      role: 'Wagon Driver',
      lines: ['Just rolled in through the South Gate with flour sacks for the Clover Inn!'],
      waypoints: [[-3.8, 32.0], [-3.8, 11.2], [-28.0, 11.2], [-3.8, 23.8]],
      speed: 1.34,
    },
    {
      name: 'Tess',
      role: 'Market Runner',
      lines: ['We’ve got eleven market stalls open today—check both the North and South cross-streets!'],
      waypoints: [[3.8, 23.8], [30.0, 23.8], [30.0, 11.2], [3.8, 11.2]],
      speed: 1.56,
    },
    {
      name: 'Fletcher',
      role: 'Armory Courier',
      lines: ['Delivering iron ingots straight east to Master Garrick’s Forge!'],
      waypoints: [[18.2, -2.0], [47.8, -2.0], [47.8, -14.8], [18.2, -14.8]],
      speed: 1.44,
    },
    {
      name: 'Greta',
      role: 'Town Elder',
      lines: ['Back in my day this town was half this size. Now it spans all the way to the East Forge and West Clock Tower!'],
      waypoints: [[-17.7, 23.8], [-32.2, 23.8], [-32.2, 11.2], [-17.7, 11.2]],
      speed: 1.08,
    },
    {
      name: 'Leo',
      role: 'Exam Candidate',
      lines: ['Look how tall Clover Castle looks from the South Gate! Let’s both pass the exam!'],
      waypoints: [[2.5, 31.5], [2.5, -18.5], [-2.5, -18.5], [-2.5, 31.5]],
      speed: 1.62,
    },
    {
      name: 'Mabel',
      role: 'Herbalist',
      lines: ['Fresh sage and lavender from the East Garden—keeps any mage calm before a duel!'],
      waypoints: [[18.2, 23.8], [18.2, 11.2], [32.2, 11.2], [32.2, 23.8]],
      speed: 1.24,
    },
  ];
  walkerSpecs.forEach((w, idx) => {
    const start = w.waypoints[0];
    const next = w.waypoints[1] ?? start;
    addCitizen({
      kind: 'walk',
      name: w.name.charAt(0).toUpperCase() + w.name.slice(1),
      role: w.role,
      lines: w.lines,
      x: start[0],
      z: start[1],
      yaw: Math.atan2(next[0] - start[0], next[1] - start[1]),
      scale: 0.94 + (idx % 4) * 0.03,
      tunicCol: tunicPal[(idx * 5 + 2) % tunicPal.length],
      hairCol: hairPal[(idx * 3 + 1) % hairPal.length],
      skinCol: skinTintPal[(idx + 2) % skinTintPal.length],
      phase: idx * 0.9,
      speed: w.speed,
      waypoints: w.waypoints,
    });
  });

  // Gatehouse & Patrol Magic Knights
  [
    { x: -4.2, z: -21.2, yaw: 0.35, patrol: false, name: 'Sir Rowan', lines: ['Step straight through the open gate arch of the Gatehouse to enter the Colosseum!'] },
    { x: 4.2, z: -21.2, yaw: -0.35, patrol: false, name: 'Dame Iris', lines: ['Keep your grimoire at your side, examinee. The Magic Knights Entrance Exam is inside!'] },
    { x: -4.2, z: -26.5, yaw: 0.2, patrol: false, name: 'Gate Captain', lines: ['Only examinees and squad scouts beyond this gate. Good luck in the arena!'] },
    { x: 4.2, z: -26.5, yaw: -0.2, patrol: false, name: 'Royal Sentry', lines: ['Clover Castle stands proud behind us. Earn your robe today!'] },
    { x: -5.4, z: -16.5, yaw: 0.4, patrol: true, name: 'Patrol Knight', lines: ['Keeping the Royal Capital streets safe for Exam Day! Enjoy the city before heading North.'] },
    { x: 5.4, z: -16.5, yaw: -0.4, patrol: true, name: 'Patrol Knight', lines: ['Need directions? Follow the glowing golden arrows straight North to the Colosseum!'] },
    { x: -4.2, z: 33.4, yaw: 0.25, patrol: false, name: 'Canal Bridge Sentry', lines: ['Cross the Royal Canal bridge south to reach Herald Square, the Cathedral, and the Grand Bazaar!'] },
    { x: 4.2, z: 33.4, yaw: -0.25, patrol: false, name: 'Canal Bridge Sentry', lines: ['Head straight North up Royal Boulevard for the Colosseum!'] },
    { x: -32.2, z: 0.0, yaw: 0.0, patrol: true, name: 'West Watch Knight', lines: ['All clear along the West Outer Avenue! Keep going west for the Windmill Quarter.'] },
    { x: 32.2, z: 0.0, yaw: Math.PI, patrol: true, name: 'East Watch Knight', lines: ['East District leads straight to the Magic Knights Barracks & Training Yard!'] },
    { x: -4.8, z: 88.2, yaw: 0.2, patrol: false, name: 'South Gate Warden', lines: ['Welcome inside the walls of the Royal Capital! Follow the golden arrows straight North to the Colosseum!'] },
    { x: 4.8, z: 88.2, yaw: -0.2, patrol: false, name: 'South Gate Warden', lines: ['This city stretches across eight wards—talk to anyone along your way!'] },
    { x: 64.0, z: 4.2, yaw: -Math.PI / 2, patrol: true, name: 'Barracks Captain', lines: ['Training Yard’s open to bold recruits! Let’s see if your spirit matches your sword.'] },
    { x: -29.0, z: 56.2, yaw: 0.5, patrol: false, name: 'Sister Helena', lines: ['St. Clover Cathedral welcomes every hopeful soul before the Entrance Exam.'] },
    { x: -42.0, z: 56.2, yaw: -0.5, patrol: false, name: 'Priest Matthieu', lines: ['May faith, hope, and love guide your steps across the Royal Canal and into the arena.'] },
    { x: -64.5, z: 10.5, yaw: 0.8, patrol: false, name: 'Miller Barnaby', lines: ['That giant windmill grinds flour for every baker in the Clover Kingdom!'] },
    { x: -66.2, z: 12.2, yaw: -0.4, patrol: false, name: 'Baker Colette', lines: ['Fresh warm rye straight from the ovens—better than nomo-potatoes, right?'] },
    { x: 35.5, z: 55.8, yaw: 0.0, patrol: false, name: 'Bazaar Master Jude', lines: ['The Grand Bazaar Rotunda holds treasures from all four corners of the kingdom!'] },
    { x: 24.5, z: 62.5, yaw: 0.9, patrol: false, name: 'Noble Lady Astrid', lines: ['Hmm... another Forsaken Realm applicant wandering near the Royal Bazaar?'] },
    { x: 44.5, z: 62.5, yaw: -0.9, patrol: false, name: 'Lord Cedric', lines: ['Power belongs to noble bloodlines—don’t waste the Captains’ time today.'] },
    { x: 0.0, z: 54.0, yaw: 0.0, patrol: false, name: 'Herald Crier', lines: ['Hear ye! The Magic Knights Entrance Exam begins shortly inside the Colosseum!'] },
    { x: -58.0, z: 69.5, yaw: 0.4, patrol: false, name: 'Orchard Keeper Nora', lines: ['Sweetest apples in the Capital grow right behind these stone walls!'] },
    { x: 58.0, z: 69.5, yaw: -0.4, patrol: false, name: 'Freight Broker Hale', lines: ['Cargo arrives all day through the South Gate—stay clear of the wagons!'] },
  ].forEach((k, idx) => {
    const customRole =
      k.name.startsWith('Sister') || k.name.startsWith('Priest')
        ? 'Cathedral Clergy'
        : k.name.startsWith('Miller') || k.name.startsWith('Baker')
          ? 'Artisan Baker'
          : k.name.startsWith('Bazaar') || k.name.startsWith('Freight') || k.name.startsWith('Herald')
            ? 'Capital Merchant'
            : k.name.startsWith('Noble') || k.name.startsWith('Lord')
              ? 'Royal Noble'
              : k.name.startsWith('Orchard')
                ? 'Orchard Keeper'
                : 'Magic Knight Guard';
    addCitizen({
      kind: 'guard',
      name: k.name,
      role: customRole,
      lines: k.lines,
      x: k.x,
      z: k.z,
      yaw: k.yaw,
      scale: 1.0,
      tunicCol: 0xc8cedb,
      hairCol: 0x454a5c,
      skinCol: skinTintPal[idx % skinTintPal.length],
      phase: idx * 1.4,
      speed: k.patrol ? 0.95 : 0,
      waypoints: k.patrol ? [[k.x, k.z], [k.x, k.z + 5.5]] : [[k.x, k.z]],
    });
  });

  const MAX_CIT = citizens.length;
  const citTorsos = new THREE.InstancedMesh(crowdGeos.torsoGeo, stdMat(0xffffff, 0.82), MAX_CIT);
  const citLegL = new THREE.InstancedMesh(crowdGeos.singleLegGeo, stdMat(0x242636, 0.86), MAX_CIT);
  const citLegR = new THREE.InstancedMesh(crowdGeos.singleLegGeo, stdMat(0x242636, 0.86), MAX_CIT);
  const citHeads = new THREE.InstancedMesh(crowdGeos.headGeo, crowdSkinMat, MAX_CIT);
  const citFaces = new THREE.InstancedMesh(crowdGeos.facePatchGeo, crowdFaceMat, MAX_CIT);
  const citHair = new THREE.InstancedMesh(crowdGeos.hairGeo, stdMat(0xffffff, 0.78), MAX_CIT);
  const citArmL = new THREE.InstancedMesh(crowdGeos.armGeo, stdMat(0xffffff, 0.82), MAX_CIT);
  const citArmR = new THREE.InstancedMesh(crowdGeos.armGeo, stdMat(0xffffff, 0.82), MAX_CIT);

  citizens.forEach((c, i) => {
    citTorsos.setColorAt(i, cTmp.setHex(c.tunicCol));
    citHeads.setColorAt(i, cTmp.setHex(c.skinCol));
    citFaces.setColorAt(i, cTmp.setHex(c.skinCol));
    citHair.setColorAt(i, cTmp.setHex(c.hairCol));
    citArmL.setColorAt(i, cTmp.setHex(c.tunicCol));
    citArmR.setColorAt(i, cTmp.setHex(c.tunicCol));
  });
  [citTorsos, citLegL, citLegR, citHeads, citFaces, citHair, citArmL, citArmR].forEach((im) => {
    im.count = MAX_CIT;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.frustumCulled = false;
    capitalGroup.add(im);
  });

  let talkingCitizenId: number | null = null;
  let talkingLookX = 0;
  let talkingLookZ = 0;
  let lastCapitalTime = 0;

  const updateCapitalCitizens = (time: number, dt: number) => {
    for (let i = 0; i < citizens.length; i++) {
      const c = citizens[i];
      const isTalkingToPlayer = talkingCitizenId === c.id;
      let moving = false;

      if (isTalkingToPlayer) {
        const targetYaw = Math.atan2(talkingLookX - c.x, talkingLookZ - c.z);
        let d = targetYaw - c.yaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        c.yaw += d * Math.min(1, 10 * dt);
      } else if (c.speed > 0 && c.waypoints.length > 1) {
        if (c.waitTimer > 0) {
          c.waitTimer = Math.max(0, c.waitTimer - dt);
        } else {
          const wp = c.waypoints[c.wpIdx];
          const dx = wp[0] - c.x;
          const dz = wp[1] - c.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.25) {
            c.wpIdx = (c.wpIdx + 1) % c.waypoints.length;
            c.waitTimer = 1.4;
          } else {
            moving = true;
            const step = Math.min(dist, c.speed * dt);
            c.x += (dx / dist) * step;
            c.z += (dz / dist) * step;
            const targetYaw = Math.atan2(dx, dz);
            let d = targetYaw - c.yaw;
            while (d > Math.PI) d -= Math.PI * 2;
            while (d < -Math.PI) d += Math.PI * 2;
            c.yaw += d * Math.min(1, 7 * dt);
            c.stridePhase += c.speed * 5.2 * dt;
          }
        }
      }

      const sc = c.scale;
      const walkSwing = moving ? Math.sin(c.stridePhase) * 0.65 : 0;
      const bob = moving ? Math.abs(Math.cos(c.stridePhase)) * 0.045 * sc : Math.sin(time * 2.1 + c.phase) * 0.014 * sc;
      const hipsY = 0.05 + 0.98 * sc + bob;
      const talkActive = isTalkingToPlayer || (c.kind === 'talk' && Math.sin(time * 1.4 + c.talkPairIdx * 1.7 + (c.speechSprite ? 0 : Math.PI)) > -0.15);
      const talkGestL = isTalkingToPlayer
        ? -0.45 + Math.sin(time * 6.2) * 0.25
        : c.kind === 'talk' && talkActive
          ? -0.42 + Math.sin(time * 4.8 + c.phase) * 0.24
          : walkSwing * 0.85;
      const talkGestR = isTalkingToPlayer
        ? -0.35 + Math.cos(time * 5.4) * 0.22
        : c.kind === 'talk' && talkActive
          ? -0.3 + Math.cos(time * 4.2 + c.phase) * 0.22
          : -walkSwing * 0.85;
      const headPitch = talkActive ? Math.sin(time * 5.8 + c.phase) * 0.06 : 0;
      const headYaw = c.kind === 'guard' && !isTalkingToPlayer ? Math.sin(time * 0.75 + c.phase) * 0.22 : 0;

      scaleTmp.set(sc, sc, sc);
      eulerTmp.set(moving ? 0.06 : 0, c.yaw, 0, 'YXZ');
      quatTmp.setFromEuler(eulerTmp);
      posTmp.set(c.x, hipsY, c.z);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      citTorsos.setMatrixAt(i, rotMat);

      eulerTmp.set(headPitch, c.yaw + headYaw, 0, 'YXZ');
      quatTmp.setFromEuler(eulerTmp);
      posTmp.set(c.x, hipsY + 1.13 * sc, c.z);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      citHeads.setMatrixAt(i, rotMat);
      citFaces.setMatrixAt(i, rotMat);
      citHair.setMatrixAt(i, rotMat);

      const sideX = Math.cos(c.yaw);
      const sideZ = -Math.sin(c.yaw);

      eulerTmp.set(walkSwing, c.yaw, 0, 'YXZ');
      quatTmp.setFromEuler(eulerTmp);
      posTmp.set(c.x - sideX * 0.145 * sc, hipsY, c.z - sideZ * 0.145 * sc);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      citLegL.setMatrixAt(i, rotMat);

      eulerTmp.set(-walkSwing, c.yaw, 0, 'YXZ');
      quatTmp.setFromEuler(eulerTmp);
      posTmp.set(c.x + sideX * 0.145 * sc, hipsY, c.z + sideZ * 0.145 * sc);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      citLegR.setMatrixAt(i, rotMat);

      eulerTmp.set(talkGestL, c.yaw, 0.09, 'YXZ');
      quatTmp.setFromEuler(eulerTmp);
      posTmp.set(c.x - sideX * 0.4 * sc, hipsY + 0.68 * sc, c.z - sideZ * 0.4 * sc);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      citArmL.setMatrixAt(i, rotMat);

      eulerTmp.set(talkGestR, c.yaw, -0.09, 'YXZ');
      quatTmp.setFromEuler(eulerTmp);
      posTmp.set(c.x + sideX * 0.4 * sc, hipsY + 0.68 * sc, c.z + sideZ * 0.4 * sc);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      citArmR.setMatrixAt(i, rotMat);

      if (c.speechSprite) {
        c.speechSprite.visible = !isTalkingToPlayer && talkingCitizenId === null;
        c.speechSprite.position.set(c.x, 2.52 + Math.sin(time * 2.8 + c.phase) * 0.08, c.z);
      }
    }
    citTorsos.instanceMatrix.needsUpdate = true;
    citLegL.instanceMatrix.needsUpdate = true;
    citLegR.instanceMatrix.needsUpdate = true;
    citHeads.instanceMatrix.needsUpdate = true;
    citFaces.instanceMatrix.needsUpdate = true;
    citHair.instanceMatrix.needsUpdate = true;
    citArmL.instanceMatrix.needsUpdate = true;
    citArmR.instanceMatrix.needsUpdate = true;
  };
  // === CITY-WIDE SPACING EXPANSION (1.42x across X & Z south of the Inner Gatehouse) ===
  const CAP_SPREAD = 1.42;
  const spreadX = (x: number) => x * CAP_SPREAD;
  const spreadZ = (z: number) => (z <= -24 ? z : -24 + (z + 24) * CAP_SPREAD);

  // Spread every building/landmark/stall/bench/lamp/chevron cleanly without stretching architecture
  capitalGroup.updateMatrixWorld(true);
  const _box = new THREE.Box3();
  const _sz = new THREE.Vector3();
  for (const child of capitalGroup.children) {
    if (
      child === capTrunkInst ||
      child === capLeafInst ||
      child === citTorsos ||
      child === citLegL ||
      child === citLegR ||
      child === citHeads ||
      child === citFaces ||
      child === citHair ||
      child === citArmL ||
      child === citArmR
    ) {
      continue;
    }
    if ((child as THREE.Sprite).isSprite) continue;
    // Keep the Colosseum Inner Gatehouse arch, banners & flanking towers tightly framed around x = 0
    if (child.position.z <= -22.2 && Math.abs(child.position.x) < 8.5) continue;

    if (child.userData.capBridge) {
      child.position.x = spreadX(child.position.x);
      child.position.z = spreadZ(child.position.z);
      child.scale.z = CAP_SPREAD;
      continue;
    }

    if (child instanceof THREE.Group) {
      child.position.x = spreadX(child.position.x);
      if (child.position.z > -24) {
        child.position.z = spreadZ(child.position.z);
      }
      continue;
    }

    if (child instanceof THREE.Mesh) {
      _box.setFromObject(child);
      _box.getSize(_sz);
      const isGroundSlab = _sz.x > 25 && _sz.z > 25;
      const isEWStrip = _sz.x > 25 && _sz.z < 12;
      const isNSStrip = _sz.z > 25 && _sz.x < 16;

      if (isGroundSlab) {
        child.position.x = spreadX(child.position.x);
        if (child.position.z > -24) child.position.z = spreadZ(child.position.z);
        child.scale.x *= CAP_SPREAD;
        child.scale.z *= CAP_SPREAD;
      } else if (isEWStrip) {
        child.position.x = spreadX(child.position.x);
        if (child.position.z > -24) child.position.z = spreadZ(child.position.z);
        // Cross-street planes are rotated +90deg around Z so local Y aligns with world X
        if (Math.abs(child.rotation.x + Math.PI / 2) < 0.05 && Math.abs(child.rotation.z - Math.PI / 2) < 0.05) {
          child.scale.y *= CAP_SPREAD;
        } else {
          child.scale.x *= CAP_SPREAD;
        }
      } else if (isNSStrip) {
        child.position.x = spreadX(child.position.x);
        if (child.position.z > -24) child.position.z = spreadZ(child.position.z);
        if (Math.abs(child.rotation.x + Math.PI / 2) < 0.05) {
          child.scale.y *= CAP_SPREAD;
        } else {
          child.scale.z *= CAP_SPREAD;
        }
      } else {
        child.position.x = spreadX(child.position.x);
        if (child.position.z > -24) {
          child.position.z = spreadZ(child.position.z);
        }
      }
    }
  }

  // Spread instanced shade trees to match the expanded avenues & canal banks
  capTreeCoords.forEach(([tx, tz], i) => {
    const sc = 0.85 + (i % 4) * 0.14;
    const ntX = spreadX(tx);
    const ntZ = spreadZ(tz);
    dummy.position.set(ntX, 1.1 * sc, ntZ);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.set(0, i * 1.1, 0);
    dummy.updateMatrix();
    capTrunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(ntX, 2.85 * sc, ntZ);
    dummy.scale.set(sc * 1.05, sc * 1.15, sc * 1.05);
    dummy.updateMatrix();
    capLeafInst.setMatrixAt(i, dummy.matrix);
  });
  capTrunkInst.instanceMatrix.needsUpdate = true;
  capLeafInst.instanceMatrix.needsUpdate = true;
  capTrunkInst.computeBoundingSphere();
  capLeafInst.computeBoundingSphere();

  // Spread collision AABBs (keeping unstretched building widths/depths!) and circular landmarks
  for (let i = 0; i < capitalBoxes.length; i++) {
    const b = capitalBoxes[i];
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    const hw = (b.maxX - b.minX) * 0.5;
    const hd = (b.maxZ - b.minZ) * 0.5;
    const ncx = spreadX(cx);
    const ncz = spreadZ(cz);
    b.minX = ncx - hw;
    b.maxX = ncx + hw;
    b.minZ = ncz - hd;
    b.maxZ = ncz + hd;
  }
  for (let i = 0; i < capitalCircles.length; i++) {
    capitalCircles[i].x = spreadX(capitalCircles[i].x);
    capitalCircles[i].z = spreadZ(capitalCircles[i].z);
  }

  // Spread all living citizens & their walking routes onto the expanded streets & plazas
  for (let i = 0; i < citizens.length; i++) {
    const c = citizens[i];
    const keepAtInnerGate = c.z <= -21.0 && Math.abs(c.x) < 6.0;
    if (!keepAtInnerGate) {
      c.x = spreadX(c.x);
      c.z = spreadZ(c.z);
    }
    c.waypoints = c.waypoints.map(([wx, wz]) =>
      wz <= -21.0 && Math.abs(wx) < 6.0 ? [wx, wz] : [spreadX(wx), spreadZ(wz)],
    );
  }
  updateCapitalCitizens(0, 0);

  const resolveCapitalCollision = (worldX: number, worldZ: number, radius = 0.68): { x: number; z: number } => {
    let x = THREE.MathUtils.clamp(worldX, spreadX(-85.2), spreadX(85.2));
    let z = THREE.MathUtils.clamp(worldZ, -25.0, spreadZ(89.2));
    // Keep Inner Kingdom Wall solid except through the Colosseum Gatehouse portal (x in [-3.4, +3.4])
    if (z < -22.2 && Math.abs(x) >= 3.3) {
      z = -22.2;
    }
    // Keep Royal Canal solid except across the 3 wide arched stone bridges
    const cMinZ = spreadZ(41.8);
    const cMaxZ = spreadZ(49.2);
    const cMidZ = spreadZ(45.5);
    if (z > cMinZ && z < cMaxZ) {
      const onCenterBridge = Math.abs(x) < 5.6;
      const onWestBridge = Math.abs(x - spreadX(-47.8)) < 3.4;
      const onEastBridge = Math.abs(x - spreadX(47.8)) < 3.4;
      if (!onCenterBridge && !onWestBridge && !onEastBridge) {
        z = z < cMidZ ? cMinZ : cMaxZ;
      }
    }
    // Resolve AABB collisions against townhouses, market stalls, forge, stables, and wagons
    for (let i = 0; i < capitalBoxes.length; i++) {
      const b = capitalBoxes[i];
      const minX = b.minX - radius;
      const maxX = b.maxX + radius;
      const minZ = b.minZ - radius;
      const maxZ = b.maxZ + radius;
      if (x > minX && x < maxX && z > minZ && z < maxZ) {
        const dl = x - minX;
        const dr = maxX - x;
        const dn = z - minZ;
        const ds = maxZ - z;
        const m = Math.min(dl, dr, dn, ds);
        if (m === dl) x = minX;
        else if (m === dr) x = maxX;
        else if (m === dn) z = minZ;
        else z = maxZ;
      }
    }
    // Smooth push-out around circular landmarks (Fountain, Clock Tower, Wishing Well, Gazebo)
    for (let i = 0; i < capitalCircles.length; i++) {
      const c = capitalCircles[i];
      const cdx = x - c.x;
      const cdz = z - c.z;
      const cd = Math.hypot(cdx, cdz);
      const minR = c.r + radius * 0.25;
      if (cd < minR && cd > 0.001) {
        x = c.x + (cdx / cd) * minR;
        z = c.z + (cdz / cd) * minR;
      }
    }
    return { x, z };
  };

  const getCapitalCitizens = () => citizens;
  const setTalkingCitizen = (id: number | null, faceX = 0, faceZ = 0) => {
    talkingCitizenId = id;
    talkingLookX = faceX;
    talkingLookZ = faceZ;
  };

  // Glowing Directional Chevrons & Colosseum Entrance Gate Beacon along Royal Capital Boulevard
  const capitalChevrons: THREE.Mesh[] = [];
  const chevMat = new THREE.MeshBasicMaterial({
    color: 0xe4ba59,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  [80.0, 70.0, 50.0, 38.0, 26.0, 16.0, 4.5, -5.5, -15.5].forEach((cz) => {
    const chev = addMesh(capitalGroup, new THREE.ConeGeometry(0.62, 1.15, 3), chevMat, 0, 0.16, spreadZ(cz), false, false);
    chev.rotation.x = -Math.PI / 2;
    chev.scale.set(1.25, 1.15, 0.12);
    capitalChevrons.push(chev);
  });

  // Roadside Royal Signpost pointing North to the Entrance Exam Colosseum
  const signPost = new THREE.Group();
  signPost.position.set(spreadX(-4.8), 0, spreadZ(5.2));
  addMesh(signPost, new THREE.CylinderGeometry(0.09, 0.11, 2.4, 6), trunkMat, 0, 1.2, 0);
  addMesh(signPost, new THREE.BoxGeometry(1.4, 0.44, 0.14), stdMat(0x5c361d, 0.85), 0.35, 2.05, 0);
  addMesh(signPost, new THREE.ConeGeometry(0.28, 0.46, 3), stdMat(0xe4ba59, 0.4, 0.6), 1.12, 2.05, 0).rotation.z = -Math.PI / 2;
  capitalGroup.add(signPost);

  // ===== Colosseum Gate: a real stone archway with a vaulted passage, open oak doors & a raised portcullis =====
  // (Built after the city spread pass so it stays centred on x = 0, z = -24 and the passage stays x in [-3.2, +3.2])
  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, 0, -24.0);
  capitalGroup.add(gateGroup);
  const gateStoneMat = new THREE.MeshStandardMaterial({
    color: 0xd2c6a8,
    roughness: 0.86,
    metalness: 0.04,
    map: travertineTex,
    side: THREE.DoubleSide,
  });
  const gateDarkStoneMat = stdMat(0xa99c82, 0.9, 0.04, travertineTex);
  const gateGoldMat = stdMat(0xdcb452, 0.38, 0.62);
  const gateIronMat = stdMat(0x2a2c33, 0.5, 0.8);
  const gateWoodMat = stdMat(0x5a3720, 0.82, 0.05);
  const GATE_HALF_W = 3.2; // matches the walkable portal width
  const GATE_SPRING = 6.4; // height where the round arch begins
  const GATE_DEPTH = 3.0; // wall thickness

  // Wall face with a true round-arched hole (the extrusion's inner faces form the barrel-vaulted passage)
  const facade = new THREE.Shape();
  facade.moveTo(-5.2, 0);
  facade.lineTo(5.2, 0);
  facade.lineTo(5.2, 11.9);
  facade.lineTo(-5.2, 11.9);
  facade.lineTo(-5.2, 0);
  const archHole = new THREE.Path();
  archHole.moveTo(-GATE_HALF_W, 0);
  archHole.lineTo(-GATE_HALF_W, GATE_SPRING);
  archHole.absarc(0, GATE_SPRING, GATE_HALF_W, Math.PI, 0, true);
  archHole.lineTo(GATE_HALF_W, 0);
  archHole.lineTo(-GATE_HALF_W, 0);
  facade.holes.push(archHole);
  const gateGeo = new THREE.ExtrudeGeometry(facade, { depth: GATE_DEPTH, bevelEnabled: false, curveSegments: 28 });
  const gateBody = new THREE.Mesh(gateGeo, gateStoneMat);
  gateBody.position.set(0, 0, -GATE_DEPTH / 2);
  gateBody.castShadow = true;
  gateBody.receiveShadow = true;
  gateGroup.add(gateBody);

  // Archivolt: alternating voussoir stones framing both faces of the arch + gold keystone
  const VOUS = 15;
  [-1, 1].forEach((face) => {
    for (let i = 0; i < VOUS; i++) {
      const a = Math.PI - ((i + 0.5) / VOUS) * Math.PI;
      const rMid = GATE_HALF_W + 0.55;
      const isKey = i === (VOUS - 1) / 2;
      const w = (Math.PI * rMid) / VOUS - 0.04;
      const blk = addMesh(
        gateGroup,
        new THREE.BoxGeometry(1.1 + (isKey ? 0.3 : 0), isKey ? w * 1.45 : w, 0.34),
        isKey ? gateGoldMat : i % 2 ? gateStoneMat : gateDarkStoneMat,
        Math.cos(a) * rMid,
        GATE_SPRING + Math.sin(a) * rMid,
        face * (GATE_DEPTH / 2 + 0.1),
        false,
        true,
      );
      blk.rotation.z = a;
    }
    // Jamb bases & impost blocks at the spring line
    [-1, 1].forEach((s) => {
      addMesh(gateGroup, new THREE.BoxGeometry(1.5, 0.7, 0.5), gateDarkStoneMat, s * (GATE_HALF_W + 0.55), 0.35, face * (GATE_DEPTH / 2 + 0.12));
      addMesh(gateGroup, new THREE.BoxGeometry(1.7, 0.45, 0.5), gateGoldMat, s * (GATE_HALF_W + 0.55), GATE_SPRING - 0.1, face * (GATE_DEPTH / 2 + 0.14));
    });
  });
  // Cornice band + gold crest plaque over the arch (front face)
  addMesh(gateGroup, new THREE.BoxGeometry(11.0, 0.5, 0.6), gateDarkStoneMat, 0, 11.65, GATE_DEPTH / 2 + 0.1);
  addMesh(gateGroup, new THREE.BoxGeometry(2.6, 1.0, 0.3), gateGoldMat, 0, 10.7, GATE_DEPTH / 2 + 0.12);
  addMesh(gateGroup, new THREE.CylinderGeometry(0.4, 0.4, 0.1, 20), stdMat(0xa8242f, 0.5, 0.2), 0, 10.7, GATE_DEPTH / 2 + 0.28).rotation.x = Math.PI / 2;

  // Paved threshold running through the passage with a gold inlay strip
  addMesh(gateGroup, new THREE.BoxGeometry(GATE_HALF_W * 2, 0.1, GATE_DEPTH + 1.6), capitalPaveMat, 0, 0.05, 0);
  addMesh(gateGroup, new THREE.BoxGeometry(0.34, 0.12, GATE_DEPTH + 1.6), gateGoldMat, 0, 0.07, 0);
  [-1, 1].forEach((s) => addMesh(gateGroup, new THREE.BoxGeometry(0.3, 0.12, GATE_DEPTH + 1.6), gateDarkStoneMat, s * 1.9, 0.07, 0));

  // Raised iron portcullis tucked into the top of the vault
  for (let i = -5; i <= 5; i++) {
    const bx = i * 0.54;
    const topY = GATE_SPRING + Math.sqrt(Math.max(0.01, GATE_HALF_W * GATE_HALF_W - bx * bx)) - 0.12;
    const botY = 7.5;
    addMesh(gateGroup, new THREE.BoxGeometry(0.11, topY - botY, 0.11), gateIronMat, bx, (topY + botY) / 2, 0.15);
    const spike = addMesh(gateGroup, new THREE.ConeGeometry(0.1, 0.34, 6), gateIronMat, bx, botY - 0.17, 0.15);
    spike.rotation.x = Math.PI;
  }
  [7.9, 8.7].forEach((hy) => {
    const hw = Math.sqrt(Math.max(0.01, GATE_HALF_W * GATE_HALF_W - (hy - GATE_SPRING) * (hy - GATE_SPRING))) - 0.1;
    addMesh(gateGroup, new THREE.BoxGeometry(hw * 2, 0.1, 0.12), gateIronMat, 0, hy, 0.15);
  });

  // Heavy oak double doors swung wide open against the passage walls (iron bands + studs)
  [-1, 1].forEach((s) => {
    const door = new THREE.Group();
    door.position.set(s * (GATE_HALF_W - 0.16), 0, -0.1);
    const leafH = 6.0;
    addMesh(door, new THREE.BoxGeometry(0.2, leafH, 2.7), gateWoodMat, 0, leafH / 2 + 0.08, 0, false, true);
    [1.2, 3.0, 4.8].forEach((by) => {
      addMesh(door, new THREE.BoxGeometry(0.26, 0.34, 2.72), gateIronMat, 0, by, 0);
      for (let k = -1; k <= 1; k++) {
        addMesh(door, new THREE.SphereGeometry(0.07, 6, 5), gateGoldMat, -s * 0.14, by, k * 0.85);
      }
    });
    addMesh(door, new THREE.BoxGeometry(0.24, leafH + 0.1, 0.16), gateIronMat, 0, leafH / 2 + 0.08, 1.3);
    addMesh(door, new THREE.BoxGeometry(0.24, leafH + 0.1, 0.16), gateIronMat, 0, leafH / 2 + 0.08, -1.3);
    gateGroup.add(door);
  });

  // Warm daylight from the arena at the far end of the passage (replaces the old flat red disc)
  const colosseumPortalCore = new THREE.Mesh(
    new THREE.PlaneGeometry(GATE_HALF_W * 2 - 0.5, GATE_SPRING + GATE_HALF_W - 0.1),
    new THREE.MeshBasicMaterial({
      color: 0xffe2a0,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  colosseumPortalCore.position.set(0, (GATE_SPRING + GATE_HALF_W) / 2 + 0.05, -GATE_DEPTH / 2 - 0.4);
  gateGroup.add(colosseumPortalCore);

  // Wall torches either side of the arch
  const gateFlames: THREE.Mesh[] = [];
  [-1, 1].forEach((s) => {
    const tx = s * (GATE_HALF_W + 1.85);
    addMesh(gateGroup, new THREE.CylinderGeometry(0.07, 0.1, 0.9, 6), gateIronMat, tx, 4.6, GATE_DEPTH / 2 + 0.28);
    addMesh(gateGroup, new THREE.CylinderGeometry(0.2, 0.12, 0.28, 8), gateIronMat, tx, 5.18, GATE_DEPTH / 2 + 0.28);
    const flame = addMesh(
      gateGroup,
      new THREE.ConeGeometry(0.17, 0.55, 8),
      new THREE.MeshBasicMaterial({ color: 0xffa23a }),
      tx,
      5.62,
      GATE_DEPTH / 2 + 0.28,
      false,
      false,
    );
    gateFlames.push(flame);
  });

  // Royal banners hung from the cornice on either side of the crest
  [-1, 1].forEach((s) => {
    const ban = addMesh(
      gateGroup,
      new THREE.BoxGeometry(1.1, 3.6, 0.1),
      stdMat(s > 0 ? 0xc03a3a : 0x2a5fa8, 0.8),
      s * 3.95,
      9.2,
      GATE_DEPTH / 2 + 0.32,
    );
    ban.position.y = 9.6;
    capitalBanners.push(ban);
    addMesh(gateGroup, new THREE.BoxGeometry(1.3, 0.12, 0.16), gateGoldMat, s * 3.95, 11.45, GATE_DEPTH / 2 + 0.32);
  });

  // Small rotating gold sigil above the crest and a subtle seal in front of the gate (both animated below)
  const colosseumBeaconRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.05, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xe4ba59, transparent: true, opacity: 0.9 }),
  );
  colosseumBeaconRing.position.set(0, 10.7, GATE_DEPTH / 2 + 0.42);
  gateGroup.add(colosseumBeaconRing);
  const colosseumGroundSeal = new THREE.Mesh(
    new THREE.CircleGeometry(3.0, 32),
    new THREE.MeshBasicMaterial({
      map: createMagicCircleTexture('#e4ba59', '#e62e49', 'bronze', anisotropy),
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  colosseumGroundSeal.rotation.x = -Math.PI / 2;
  colosseumGroundSeal.position.set(0, 0.14, -24.0 + 3.6);
  capitalGroup.add(colosseumGroundSeal);
  void gateFlames;

  // ========== 5. MAGIC KNIGHTS ENTRANCE EXAM COLOSSEUM (GRAND CANON SCALE) ==========
  const coloGroup = new THREE.Group();
  coloGroup.visible = false;
  scene.add(coloGroup);

  // Warm packed-earth / golden-sand combat floor (r = 30) + pale travertine outer stone border (r = 30..32.5)
  const arenaSandMat = stdMat(0xead6af, 0.92, 0.02, coloSandTex);
  addMesh(coloGroup, new THREE.CylinderGeometry(30.2, 30.2, 0.24, 72), arenaSandMat, 0, 0.02, -1, false, true);

  const arenaBorderMat = stdMat(0xded1b8, 0.86, 0.04, coloBorderTex, true);
  const arenaApron = addMesh(coloGroup, new THREE.RingGeometry(29.2, 32.6, 72), arenaBorderMat, 0, 0.145, -1);
  arenaApron.rotation.x = -Math.PI / 2;

  // Carved arena duel rings & subtle stone compass lines
  const ringStoneMat = stdMat(0xa59274, 0.9, 0.03, undefined, true);
  [
    [10.2, 10.75],
    [20.4, 20.85],
  ].forEach(([rIn, rOut]) => {
    const ring = addMesh(coloGroup, new THREE.RingGeometry(rIn, rOut, 64), ringStoneMat, 0, 0.15, -1);
    ring.rotation.x = -Math.PI / 2;
  });
  const goldTrimMat = stdMat(0xdcb452, 0.42, 0.58);
  const innerRimBand = addMesh(coloGroup, new THREE.TorusGeometry(32.15, 0.38, 8, 96), goldTrimMat, 0, 0.28, -1);
  innerRimBand.rotation.x = Math.PI / 2;

  // Combat scorch decals & dirt scuffs on the arena floor
  const scorchMat = new THREE.MeshBasicMaterial({ color: 0x574632, transparent: true, opacity: 0.36 });
  for (let i = 0; i < 16; i++) {
    const r = 0.7 + (i % 4) * 0.42;
    const a = (i / 16) * Math.PI * 2 + 0.3;
    const d = 3.5 + ((i * 3.7) % 18);
    const m = addMesh(
      coloGroup,
      new THREE.CircleGeometry(r, 16),
      scorchMat,
      Math.cos(a) * d,
      0.152,
      -1 + Math.sin(a) * d,
      false,
      false,
    );
    m.rotation.x = -Math.PI / 2;
  }

  // Grand stepped travertine limestone tiers (12 tiers from r = 32 to r = 68, rising to y = 14.4)
  const tierRiserMat = stdMat(0xd5c7ab, 0.88, 0.03, tierMasonryTex, true);
  const tierTreadMat = stdMat(0xdfd3ba, 0.9, 0.02, coloBorderTex, true);
  const stoneStairMat = stdMat(0xc5b699, 0.86, 0.04);

  const MAX_SPEC = 2100;
  const specTorsos = new THREE.InstancedMesh(crowdGeos.torsoGeo, stdMat(0xffffff, 0.82), MAX_SPEC);
  const specHeads = new THREE.InstancedMesh(crowdGeos.headGeo, crowdSkinMat, MAX_SPEC);
  const specFaces = new THREE.InstancedMesh(crowdGeos.facePatchGeo, crowdFaceMat, MAX_SPEC);
  const specHair = new THREE.InstancedMesh(crowdGeos.hairGeo, stdMat(0xffffff, 0.78), MAX_SPEC);
  const specArmL = new THREE.InstancedMesh(crowdGeos.armGeo, stdMat(0xffffff, 0.82), MAX_SPEC);
  const specArmR = new THREE.InstancedMesh(crowdGeos.armGeo, stdMat(0xffffff, 0.82), MAX_SPEC);

  const animatedSpecs: AnimatedCrowdEntry[] = [];

  let specIdx = 0;
  for (let t = 0; t < 12; t++) {
    const r = 32 + t * 3.0;
    const tierY = t * 1.2;
    addMesh(coloGroup, new THREE.CylinderGeometry(r, r, 1.26, 72, 1, true), tierRiserMat, 0, tierY + 0.62, -1);
    const tread = addMesh(coloGroup, new THREE.RingGeometry(r, r + 3.05, 72), tierTreadMat, 0, tierY + 1.22, -1);
    tread.rotation.x = -Math.PI / 2;

    const mCount = Math.floor(r * 1.22);
    for (let i = 0; i < mCount && specIdx < MAX_SPEC; i++) {
      const a = (i / mCount) * Math.PI * 2;
      // Leave clear aisles around the 4 cardinal entry tunnels and the north Captains' Balcony
      const modAisle = Math.abs(((a + Math.PI / 8) % (Math.PI / 2)) - Math.PI / 8);
      if (modAisle < 0.055 && t < 5) continue;
      if (a > 4.24 && a < 5.18 && t < 5) continue;

      const rr = r + 1.45 + ((i % 3) - 1) * 0.16;
      const sx = Math.cos(a) * rr;
      const sz = -1 + Math.sin(a) * rr;
      const sc = 0.94 + (specIdx % 4) * 0.035;
      // Seated on tier bench (hips slightly above tier tread)
      const sy = tierY + 1.22 + 0.56 * sc;
      const yaw = Math.atan2(-sx, -1 - sz);
      const cheer = specIdx % 3 === 0;

      eulerTmp.set(0, yaw, 0);
      quatTmp.setFromEuler(eulerTmp);
      scaleTmp.set(sc, sc, sc);

      posTmp.set(sx, sy, sz);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      specTorsos.setMatrixAt(specIdx, rotMat);
      const tunicCol = tunicPal[(specIdx * 7 + t) % tunicPal.length];
      specTorsos.setColorAt(specIdx, cTmp.setHex(tunicCol));

      // Minecraft Head + Facial Patch + Blocky Hair
      posTmp.set(sx, sy + 1.13 * sc, sz);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      specHeads.setMatrixAt(specIdx, rotMat);
      specHeads.setColorAt(specIdx, cTmp.setHex(skinTintPal[specIdx % skinTintPal.length]));
      specFaces.setMatrixAt(specIdx, rotMat);
      specFaces.setColorAt(specIdx, cTmp.setHex(skinTintPal[specIdx % skinTintPal.length]));

      specHair.setMatrixAt(specIdx, rotMat);
      specHair.setColorAt(specIdx, cTmp.setHex(hairPal[(specIdx * 5 + i) % hairPal.length]));

      // Left & Right Arms pivoted at shoulder (0.40 side, 0.68 above hips)
      const sideX = Math.cos(yaw);
      const sideZ = -Math.sin(yaw);
      const armColor = tunicCol;

      eulerTmp.set(cheer ? -2.35 : 0.08, yaw, cheer ? 0.22 : 0.1, 'YXZ');
      quatTmp.setFromEuler(eulerTmp);
      posTmp.set(sx - sideX * 0.4 * sc, sy + 0.68 * sc, sz - sideZ * 0.4 * sc);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      specArmL.setMatrixAt(specIdx, rotMat);
      specArmL.setColorAt(specIdx, cTmp.setHex(armColor));

      eulerTmp.set(cheer && specIdx % 2 === 0 ? -2.45 : 0.06, yaw, cheer ? -0.22 : -0.1, 'YXZ');
      quatTmp.setFromEuler(eulerTmp);
      posTmp.set(sx + sideX * 0.4 * sc, sy + 0.68 * sc, sz + sideZ * 0.4 * sc);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      specArmR.setMatrixAt(specIdx, rotMat);
      specArmR.setColorAt(specIdx, cTmp.setHex(armColor));

      if (cheer && animatedSpecs.length < 220 && t < 7) {
        animatedSpecs.push({
          idx: specIdx,
          x: sx,
          y: sy,
          z: sz,
          yaw,
          scale: sc,
          phase: specIdx * 0.61,
          cheer: true,
        });
      }
      specIdx++;
    }
  }
  [specTorsos, specHeads, specFaces, specHair, specArmL, specArmR].forEach((im) => {
    im.count = specIdx;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    coloGroup.add(im);
  });

  // 8 Radial Stone Stair Aisles cutting cleanly up the tiers
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    for (let step = 0; step < 12; step++) {
      const sr = 33.4 + step * 3.0;
      const sy = step * 1.2 + 1.26;
      const stair = addMesh(
        coloGroup,
        new THREE.BoxGeometry(2.6, 0.28, 3.1),
        stoneStairMat,
        Math.cos(a) * sr,
        sy,
        -1 + Math.sin(a) * sr,
      );
      stair.rotation.y = -a + Math.PI / 2;
    }
  }

  // Monumental Outer Roman Colosseum Arcade & Double-Tiered Arches (r = 68..74, height ~30)
  const coloWallMat = stdMat(0xd4c7ad, 0.85, 0.04, travertineTex, true);
  const coloDarkWallMat = stdMat(0xb0a186, 0.88, 0.03, travertineTex, true);
  const alcoveDarkMat = stdMat(0x4c4236, 0.95, 0.0);
  const pillarMat = stdMat(0xe1d5bc, 0.8, 0.05);

  // Outer perimeter stone wall behind the arches
  addMesh(coloGroup, new THREE.CylinderGeometry(73.8, 74.2, 30, 96, 1, true), coloDarkWallMat, 0, 15, -1);

  const ARCH_BAYS = 36;
  for (let i = 0; i < ARCH_BAYS; i++) {
    const a = (i / ARCH_BAYS) * Math.PI * 2;
    const isPortal = i % 9 === 0 && i !== 27; // Keep East/South/West entry portals; leave North Captains' Balcony unobstructed
    const px = Math.cos(a) * 69.2;
    const pz = -1 + Math.sin(a) * 69.2;

    // Towering engaged fluted column pier
    addMesh(coloGroup, new THREE.CylinderGeometry(1.15, 1.4, 28.6, 10), pillarMat, px, 14.3, pz);
    // Column base & gilded capital
    addMesh(coloGroup, new THREE.BoxGeometry(3.2, 1.2, 3.2), stoneStairMat, px, 0.6, pz);
    addMesh(coloGroup, new THREE.BoxGeometry(3.1, 1.0, 3.1), goldTrimMat, px, 28.4, pz);

    // Mid-bay arch spandrel & recessed arcade niche
    const midA = a + Math.PI / ARCH_BAYS;
    const mx = Math.cos(midA) * 70.6;
    const mz = -1 + Math.sin(midA) * 70.6;
    const archGroup = new THREE.Group();
    archGroup.position.set(mx, 0, mz);
    archGroup.lookAt(0, 0, -1);
    coloGroup.add(archGroup);

    // Recessed shadowed bay back
    addMesh(archGroup, new THREE.BoxGeometry(8.8, 12.6, 0.6), alcoveDarkMat, 0, 21.2, -1.6);
    // Upper arcade lintel & keystone block
    addMesh(archGroup, new THREE.BoxGeometry(9.6, 2.8, 1.8), coloWallMat, 0, 27.6, 0);
    addMesh(archGroup, new THREE.BoxGeometry(1.4, 1.8, 2.1), goldTrimMat, 0, 26.8, 0.1);
    // Lower/mid gallery parapet ledge
    addMesh(archGroup, new THREE.BoxGeometry(9.6, 1.6, 1.9), coloWallMat, 0, 15.2, 0);

    // Roofline crenelation + Royal Clover Kingdom pennants every 3rd bay
    addMesh(archGroup, new THREE.BoxGeometry(3.2, 1.8, 1.4), pillarMat, 0, 30.2, 0);
    if (i % 3 === 0) {
      addMesh(archGroup, new THREE.CylinderGeometry(0.1, 0.12, 6.2, 6), goldTrimMat, 0, 32.5, 0);
      addMesh(
        archGroup,
        new THREE.BoxGeometry(1.9, 3.2, 0.1),
        stdMat(i % 2 === 0 ? 0xc63638 : 0x2a5ea8, 0.8),
        1.0,
        34.0,
        0,
      );
    }

    // 4 Monumental Cardinal Entry Portals cutting into the lower bowl
    if (isPortal) {
      const gx = Math.cos(a) * 32.8;
      const gz = -1 + Math.sin(a) * 32.8;
      const gate = new THREE.Group();
      gate.position.set(gx, 0, gz);
      gate.lookAt(0, 0, -1);
      coloGroup.add(gate);
      addMesh(gate, new THREE.BoxGeometry(6.8, 7.6, 3.2), alcoveDarkMat, 0, 3.8, -1.4);
      addMesh(gate, new THREE.BoxGeometry(1.6, 8.2, 2.2), pillarMat, -3.9, 4.1, 0.2);
      addMesh(gate, new THREE.BoxGeometry(1.6, 8.2, 2.2), pillarMat, 3.9, 4.1, 0.2);
      addMesh(gate, new THREE.BoxGeometry(9.8, 1.7, 2.4), coloWallMat, 0, 8.6, 0.2);
      addMesh(gate, new THREE.BoxGeometry(4.2, 0.8, 2.6), goldTrimMat, 0, 8.6, 0.3);
    }
  }

  // Grand upper entablature & gilded royal cornice ring
  addMesh(coloGroup, new THREE.CylinderGeometry(69.6, 69.6, 3.2, 96, 1, true), coloWallMat, 0, 29.4, -1);
  const outerCornice = addMesh(coloGroup, new THREE.TorusGeometry(69.5, 0.72, 8, 96), goldTrimMat, 0, 28.4, -1);
  outerCornice.rotation.x = Math.PI / 2;
  const midCornice = addMesh(coloGroup, new THREE.TorusGeometry(68.2, 0.48, 8, 96), goldTrimMat, 0, 15.2, -1);
  midCornice.rotation.x = Math.PI / 2;

  // 9 Vibrant Magic Knight Squad Banners hanging prominently around the Colosseum
  const squadBannerColors = [
    0xe6c14a, // Golden Dawn
    0x1c1c26, // Black Bulls
    0xcbd2de, // Silver Eagles
    0xb83030, // Crimson Lion
    0x2b5ea8, // Blue Rose
    0x3a8446, // Green Mantis
    0xe47b6f, // Coral Peacock
    0x5d3282, // Purple Orca
    0x3ca39c, // Aqua Deer
  ];
  const coloBanners: THREE.Mesh[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.22;
    const bGroup = new THREE.Group();
    bGroup.position.set(Math.cos(a) * 66.8, 20.5, -1 + Math.sin(a) * 66.8);
    bGroup.lookAt(0, 20.5, -1);
    coloGroup.add(bGroup);

    addMesh(bGroup, new THREE.BoxGeometry(4.0, 0.32, 0.28), goldTrimMat, 0, 4.4, 0.1);
    const cloth = addMesh(bGroup, new THREE.BoxGeometry(3.4, 8.4, 0.14), stdMat(squadBannerColors[i], 0.8), 0, 0, 0);
    coloBanners.push(cloth);
    addMesh(bGroup, new THREE.BoxGeometry(3.6, 0.35, 0.18), goldTrimMat, 0, -4.1, 0.04);
    addMesh(bGroup, new THREE.BoxGeometry(1.1, 1.1, 0.2), goldTrimMat, 0, 1.3, 0.08);
  }

  // 8 Flaming Perimeter Iron Braziers around the Colosseum arena edge (offset from the 4 cardinal portals)
  const coloFlames: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const bx = Math.cos(a) * 31.2;
    const bz = -1 + Math.sin(a) * 31.2;
    addMesh(coloGroup, new THREE.CylinderGeometry(0.45, 0.62, 1.15, 8), stoneStairMat, bx, 0.7, bz);
    addMesh(coloGroup, new THREE.CylinderGeometry(0.65, 0.36, 0.42, 8), ironMat, bx, 1.45, bz);
    coloFlames.push(
      addMesh(coloGroup, new THREE.ConeGeometry(0.42, 0.95, 6), flameOrangeMat, bx, 2.05, bz, false, false),
    );
  }

  // Royal Captains' Viewing Balcony integrated cleanly into the north perimeter wall (z = -35.2, y = 7.2)
  // Keeping the entire central sand arena open and removing ALL front pillars that obstructed the Captains!
  const royalCrimsonMat = stdMat(0x8e1e2c, 0.82, 0.06);
  // Elevated stone balcony deck integrated into the north stands
  addMesh(coloGroup, new THREE.BoxGeometry(24.6, 7.2, 5.2), coloWallMat, 0, 3.6, -35.4);
  // Wide stepped royal apron connecting down toward the north perimeter stands
  addMesh(coloGroup, new THREE.BoxGeometry(22.0, 4.8, 5.4), coloDarkWallMat, 0, 2.4, -39.8);
  // Front balustrade parapet (z = -33.0 facing arena) + crimson royal drape + gold trim (NO front columns!)
  addMesh(coloGroup, new THREE.BoxGeometry(24.8, 0.85, 0.44), pillarMat, 0, 7.62, -33.0);
  addMesh(coloGroup, new THREE.BoxGeometry(23.2, 1.75, 0.16), royalCrimsonMat, 0, 6.45, -32.76);
  addMesh(coloGroup, new THREE.BoxGeometry(25.0, 0.22, 0.52), goldTrimMat, 0, 8.08, -33.0);
  // Rear wall & pilasters behind the seated Captains (z = -37.8) + far-flanking edge piers (x = ±12.1)
  addMesh(coloGroup, new THREE.BoxGeometry(24.8, 5.4, 0.55), coloDarkWallMat, 0, 9.9, -37.8);
  [-11.8, -5.9, 0, 5.9, 11.8].forEach((bx) => {
    addMesh(coloGroup, new THREE.BoxGeometry(0.9, 5.4, 0.7), pillarMat, bx, 9.9, -37.5);
  });
  [-12.1, 12.1].forEach((ex) => {
    addMesh(coloGroup, new THREE.CylinderGeometry(0.45, 0.52, 5.6, 12), pillarMat, ex, 10.0, -33.4);
    addMesh(coloGroup, new THREE.BoxGeometry(1.1, 0.38, 1.1), goldTrimMat, ex, 12.6, -33.4);
  });
  // Cantilevered gilded canopy roof overhead
  addMesh(coloGroup, new THREE.BoxGeometry(25.8, 0.65, 5.8), coloWallMat, 0, 12.95, -35.4);
  addMesh(coloGroup, new THREE.BoxGeometry(26.2, 0.3, 6.0), goldTrimMat, 0, 13.32, -35.4);

  // Anime-proportioned Examinee Crowd standing around the arena floor (exact Asta/Yuno height!)
  const MAX_APP = 140;
  const appTorsos = new THREE.InstancedMesh(crowdGeos.torsoGeo, stdMat(0xffffff, 0.82), MAX_APP);
  const appLegs = new THREE.InstancedMesh(crowdGeos.legsGeo, stdMat(0x202230, 0.86), MAX_APP);
  const appHeads = new THREE.InstancedMesh(crowdGeos.headGeo, crowdSkinMat, MAX_APP);
  const appFaces = new THREE.InstancedMesh(crowdGeos.facePatchGeo, crowdFaceMat, MAX_APP);
  const appHair = new THREE.InstancedMesh(crowdGeos.hairGeo, stdMat(0xffffff, 0.78), MAX_APP);
  const appArmL = new THREE.InstancedMesh(crowdGeos.armGeo, stdMat(0xffffff, 0.82), MAX_APP);
  const appArmR = new THREE.InstancedMesh(crowdGeos.armGeo, stdMat(0xffffff, 0.82), MAX_APP);

  const animatedApps: AnimatedCrowdEntry[] = [];
  let appN = 0;
  for (let i = 0; i < MAX_APP; i++) {
    const a = (i / MAX_APP) * Math.PI * 2;
    const r = 12.2 + ((i * 3.17) % 15.0);
    const ax = Math.cos(a) * r;
    const az = -1 + Math.sin(a) * r;
    // Keep central cutscene/duel circle and intro corridor clear while populating the rest of the floor
    if (Math.hypot(ax, az - 1) < 10.4) continue;
    if (az > 3.6 && Math.abs(ax) < 8.5) continue;
    if (az < -28.0 && Math.abs(ax) < 13.0) continue;

    const sc = 0.96 + (i % 4) * 0.025;
    const hipsY = 0.14 + 0.98 * sc;
    const yaw = Math.atan2(-ax, -1 - az) + (((i % 5) - 2) * 0.08);
    const tunicCol = tunicPal[(i * 3 + 1) % tunicPal.length];
    const hairCol = hairPal[(i * 5 + 2) % hairPal.length];

    eulerTmp.set(0, yaw, 0);
    quatTmp.setFromEuler(eulerTmp);
    scaleTmp.set(sc, sc, sc);

    posTmp.set(ax, hipsY, az);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    appLegs.setMatrixAt(appN, rotMat);
    appTorsos.setMatrixAt(appN, rotMat);
    appTorsos.setColorAt(appN, cTmp.setHex(tunicCol));

    posTmp.set(ax, hipsY + 1.13 * sc, az);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    appHeads.setMatrixAt(appN, rotMat);
    appHeads.setColorAt(appN, cTmp.setHex(skinTintPal[appN % skinTintPal.length]));
    appFaces.setMatrixAt(appN, rotMat);
    appFaces.setColorAt(appN, cTmp.setHex(skinTintPal[appN % skinTintPal.length]));

    appHair.setMatrixAt(appN, rotMat);
    appHair.setColorAt(appN, cTmp.setHex(hairCol));

    const sideX = Math.cos(yaw);
    const sideZ = -Math.sin(yaw);
    eulerTmp.set(0.04, yaw, 0.1, 'YXZ');
    quatTmp.setFromEuler(eulerTmp);
    posTmp.set(ax - sideX * 0.4 * sc, hipsY + 0.68 * sc, az - sideZ * 0.4 * sc);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    appArmL.setMatrixAt(appN, rotMat);
    appArmL.setColorAt(appN, cTmp.setHex(tunicCol));

    eulerTmp.set(0.04, yaw, -0.1, 'YXZ');
    quatTmp.setFromEuler(eulerTmp);
    posTmp.set(ax + sideX * 0.4 * sc, hipsY + 0.68 * sc, az + sideZ * 0.4 * sc);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    appArmR.setMatrixAt(appN, rotMat);
    appArmR.setColorAt(appN, cTmp.setHex(tunicCol));

    animatedApps.push({
      idx: appN,
      x: ax,
      y: hipsY,
      z: az,
      yaw,
      scale: sc,
      phase: appN * 0.73,
      cheer: appN % 4 === 0,
    });
    appN++;
  }
  [appTorsos, appLegs, appHeads, appFaces, appHair, appArmL, appArmR].forEach((im) => {
    im.count = appN;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    coloGroup.add(im);
  });

  // World Tree + Flying Brooms (Chapter 2 Test 1)
  const worldTreeGroup = new THREE.Group();
  worldTreeGroup.visible = false;
  worldTreeGroup.position.set(0, 0, -4);
  coloGroup.add(worldTreeGroup);

  const barkMat = stdMat(0x5b3d26, 0.92);
  addMesh(worldTreeGroup, new THREE.CylinderGeometry(1.15, 2.2, 9.4, 12), barkMat, 0, 4.7, 0);
  for (let r = 0; r < 5; r++) {
    const ra = (r / 5) * Math.PI * 2;
    const root = addMesh(
      worldTreeGroup,
      new THREE.CylinderGeometry(0.35, 0.72, 3.2, 7),
      barkMat,
      Math.cos(ra) * 1.65,
      1.1,
      Math.sin(ra) * 1.65,
    );
    root.rotation.z = Math.cos(ra) * 0.62;
    root.rotation.x = -Math.sin(ra) * 0.62;
  }
  const treeCanopySpecs: Array<[number, number, number, number, number]> = [
    [0, 10.4, 0, 5.2, 0x3b8a48],
    [-3.4, 8.8, 1.1, 3.6, 0x2e7d3c],
    [3.4, 8.8, -1.1, 3.6, 0x2e7d3c],
    [0, 12.6, 1.2, 3.4, 0x4fa352],
    [-1.6, 11.4, -2.4, 3.0, 0x358241],
    [1.8, 11.2, 2.2, 3.1, 0x45964a],
  ];
  treeCanopySpecs.forEach(([cx, cy, cz, cr, col]) => {
    addMesh(worldTreeGroup, new THREE.IcosahedronGeometry(cr, 1), stdMat(col, 0.88), cx, cy, cz);
  });
  const treeSigil = new THREE.Mesh(
    new THREE.CircleGeometry(5.8, 40),
    new THREE.MeshBasicMaterial({
      map: createMagicCircleTexture('#a6f28a', '#ffd166', 'wind', anisotropy),
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  treeSigil.rotation.x = -Math.PI / 2;
  treeSigil.position.y = 0.18;
  worldTreeGroup.add(treeSigil);

  const makeBroom = () => {
    const g = new THREE.Group();
    const handle = addMesh(g, new THREE.CylinderGeometry(0.04, 0.04, 1.85, 6), stdMat(0x8c5b32, 0.8), 0, 0, 0);
    handle.rotation.x = Math.PI / 2;
    const bristles = addMesh(g, new THREE.ConeGeometry(0.22, 0.72, 7), stdMat(0xdfb45e, 0.88), 0, 0, -1.1);
    bristles.rotation.x = -Math.PI / 2;
    return g;
  };
  const broomYuno = makeBroom();
  const broomAsta = makeBroom();
  broomYuno.visible = broomAsta.visible = false;
  scene.add(broomYuno);
  scene.add(broomAsta);

  let fallenBrooms: THREE.Group[] = [];

  // ========== 6. BLACK BULLS HIDEOUT (ICONIC EXTERIOR + RICH TAVERN INTERIOR) ==========
  const bullsGroup = new THREE.Group();
  bullsGroup.visible = false;
  scene.add(bullsGroup);

  const bullsExtGroup = new THREE.Group();
  bullsExtGroup.visible = false;
  scene.add(bullsExtGroup);

  const bullWoodMat = stdMat(0x523420, 0.88);
  const bullDarkWoodMat = stdMat(0x342014, 0.9);
  const bullFloorMat = stdMat(0x462c1c, 0.84);
  const bullWallMat = stdMat(0x705742, 0.88, 0.02, timberWarmTex);
  const bullStoneMat = stdMat(0x5c5856, 0.9, 0.04, ruinStoneMat.map ?? undefined);
  const bullSlateMat = stdMat(0x232430, 0.85, 0.12);
  const bullCrimsonMat = stdMat(0x8c192b, 0.84, 0.04);
  const bullGoldMat = stdMat(0xdcb452, 0.42, 0.65);

  // ----- 6A. MASSIVE BLACK BULLS MANSION EXTERIOR (No logo/sign — sprawling crooked Gothic castle-manor!) -----
  const bbExtGround = addMesh(bullsExtGroup, new THREE.CylinderGeometry(64, 68, 0.2, 48), stdMat(0x3a4d34, 0.94, 0.02, grassTex), 0, -0.1, -12, false, true);
  bbExtGround.receiveShadow = true;
  // Wide packed-dirt training yard outside the grand mansion doors (for Magna's duel & Noelle's bubble rescue!)
  const bbYard = addMesh(bullsExtGroup, new THREE.CylinderGeometry(12.8, 13.4, 0.1, 36), stdMat(0x9a8262, 0.92, 0.02), 0, 0.015, 1.2, false, true);
  bbYard.receiveShadow = true;
  // Broad curved cobblestone driveway approaching the grand entrance porch
  for (let i = 0; i < 10; i++) {
    const stone = addMesh(bullsExtGroup, new THREE.BoxGeometry(5.2 - i * 0.1, 0.12, 2.2), bullStoneMat, Math.sin(i * 0.35) * 0.7, 0.03, 18.0 - i * 2.5, false, true);
    stone.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.04;
  }

  // Massive central stone manor keep (~24m wide × 12.5m tall × 16m deep)
  addMesh(bullsExtGroup, new THREE.BoxGeometry(24.0, 12.6, 16.0), bullStoneMat, 0, 6.3, -18.5);
  // Heavy Gothic stone buttresses flanking the central keep
  [-11.5, -5.8, 5.8, 11.5].forEach((bx) => {
    addMesh(bullsExtGroup, new THREE.BoxGeometry(1.6, 13.0, 2.4), bullStoneMat, bx, 6.5, -10.4);
  });

  // Sprawling crooked cantilevered timber upper stories (~28m wide!)
  const bbUpperCenter = new THREE.Group();
  bbUpperCenter.position.set(0.4, 16.2, -18.0);
  bbUpperCenter.rotation.z = -0.04;
  addMesh(bbUpperCenter, new THREE.BoxGeometry(28.0, 8.2, 14.5), bullWallMat, 0, 0, 0);
  addMesh(bbUpperCenter, new THREE.BoxGeometry(29.0, 0.65, 15.4), bullDarkWoodMat, 0, -3.9, 0);
  addMesh(bbUpperCenter, new THREE.BoxGeometry(29.0, 0.65, 15.4), bullDarkWoodMat, 0, 3.9, 0);
  // Steep dark slate mansion gable roof + ridge crest
  const bbMainRoof = addMesh(bbUpperCenter, new THREE.ConeGeometry(18.5, 11.2, 4), bullSlateMat, 0, 9.5, 0);
  bbMainRoof.rotation.y = Math.PI / 4;
  // Upper-story glowing mansion windows across the broad timber facade
  [-10.2, -5.2, 0, 5.2, 10.2].forEach((wx) => {
    addMesh(bbUpperCenter, new THREE.BoxGeometry(2.5, 3.6, 0.24), warmWinMat, wx, 0.2, 7.3, false, false);
    addMesh(bbUpperCenter, new THREE.BoxGeometry(2.8, 0.22, 0.35), bullDarkWoodMat, wx, 0.2, 7.34);
    addMesh(bbUpperCenter, new THREE.BoxGeometry(0.22, 3.8, 0.35), bullDarkWoodMat, wx, 0.2, 7.34);
  });
  bullsExtGroup.add(bbUpperCenter);

  // Towering crooked central mansion spire rising ~37m high!
  const bbSpire = new THREE.Group();
  bbSpire.position.set(-3.8, 25.8, -19.2);
  bbSpire.rotation.z = 0.085;
  addMesh(bbSpire, new THREE.BoxGeometry(8.2, 10.8, 8.2), bullWallMat, 0, 0, 0);
  addMesh(bbSpire, new THREE.BoxGeometry(9.0, 0.55, 9.0), bullDarkWoodMat, 0, 5.2, 0);
  addMesh(bbSpire, new THREE.ConeGeometry(7.2, 10.2, 4), bullSlateMat, 0, 10.2, 0).rotation.y = Math.PI / 4;
  addMesh(bbSpire, new THREE.BoxGeometry(2.1, 3.0, 0.24), warmWinMat, 0, 1.0, 4.16, false, false);
  addMesh(bbSpire, new THREE.BoxGeometry(0.22, 3.1, 0.32), bullDarkWoodMat, 0, 1.0, 4.2);
  addMesh(bbSpire, new THREE.BoxGeometry(2.3, 0.22, 0.32), bullDarkWoodMat, 0, 1.0, 4.2);
  bullsExtGroup.add(bbSpire);

  // Secondary crooked side dormer turret jutting right above main roof
  const bbMidTurret = new THREE.Group();
  bbMidTurret.position.set(7.6, 23.6, -16.8);
  bbMidTurret.rotation.z = -0.075;
  addMesh(bbMidTurret, new THREE.BoxGeometry(5.6, 7.4, 5.6), bullWallMat, 0, 0, 0);
  addMesh(bbMidTurret, new THREE.ConeGeometry(5.0, 6.8, 4), bullSlateMat, 0, 7.0, 0).rotation.y = Math.PI / 4;
  addMesh(bbMidTurret, new THREE.BoxGeometry(1.5, 2.1, 0.2), warmWinMat, 0, 0.6, 2.86, false, false);
  bullsExtGroup.add(bbMidTurret);

  // Sprawling LEFT MANSION WING (~13m wide × 19m tall) leaning dramatically outward!
  const bbLeftWing = new THREE.Group();
  bbLeftWing.position.set(-18.2, 9.6, -15.8);
  bbLeftWing.rotation.z = 0.06;
  bbLeftWing.rotation.y = 0.22;
  addMesh(bbLeftWing, new THREE.BoxGeometry(13.0, 19.2, 12.6), bullWallMat, 0, 0, 0);
  addMesh(bbLeftWing, new THREE.BoxGeometry(14.0, 0.7, 13.6), bullDarkWoodMat, 0, -2.5, 0);
  addMesh(bbLeftWing, new THREE.BoxGeometry(14.0, 0.7, 13.6), bullDarkWoodMat, 0, 3.8, 0);
  addMesh(bbLeftWing, new THREE.ConeGeometry(10.6, 9.6, 4), bullSlateMat, 0, 14.3, 0).rotation.y = Math.PI / 4;
  [-3.2, 3.2].forEach((wx) => {
    addMesh(bbLeftWing, new THREE.BoxGeometry(2.4, 3.2, 0.24), warmWinMat, wx, 5.8, 6.38, false, false);
    addMesh(bbLeftWing, new THREE.BoxGeometry(2.4, 3.2, 0.24), warmWinMat, wx, -0.2, 6.38, false, false);
    addMesh(bbLeftWing, new THREE.BoxGeometry(2.4, 3.2, 0.24), warmWinMat, wx, -5.8, 6.38, false, false);
  });
  bullsExtGroup.add(bbLeftWing);

  // Far-left cylindrical turret annex
  const bbFarLeftTower = new THREE.Group();
  bbFarLeftTower.position.set(-25.8, 0, -14.8);
  addMesh(bbFarLeftTower, new THREE.CylinderGeometry(4.2, 4.8, 20.0, 10), bullStoneMat, 0, 10.0, 0);
  addMesh(bbFarLeftTower, new THREE.ConeGeometry(5.8, 8.6, 10), bullSlateMat, 0, 24.1, 0);
  addMesh(bbFarLeftTower, new THREE.BoxGeometry(1.7, 2.5, 0.24), warmWinMat, 0.8, 15.2, 4.2, false, false);
  bullsExtGroup.add(bbFarLeftTower);

  // Sprawling RIGHT MANSION WING & Twin Cylindrical Stone Watchtowers connected by timber walkway!
  const bbRightTower = new THREE.Group();
  bbRightTower.position.set(17.8, 0, -15.4);
  addMesh(bbRightTower, new THREE.CylinderGeometry(5.8, 6.6, 25.0, 12), bullStoneMat, 0, 12.5, 0);
  addMesh(bbRightTower, new THREE.CylinderGeometry(6.8, 6.5, 0.85, 12), bullDarkWoodMat, 0, 18.8, 0);
  addMesh(bbRightTower, new THREE.ConeGeometry(7.9, 11.4, 12), bullSlateMat, 0, 30.6, 0);
  addMesh(bbRightTower, new THREE.BoxGeometry(2.4, 3.6, 0.28), warmWinMat, -0.8, 21.2, 5.85, false, false);
  addMesh(bbRightTower, new THREE.BoxGeometry(2.1, 3.2, 0.28), warmWinMat, 1.2, 11.2, 6.15, false, false);
  // Overhanging side box shack welded wildly onto right tower
  const bbSideShack = new THREE.Group();
  bbSideShack.position.set(6.8, 14.5, 0.6);
  bbSideShack.rotation.z = -0.095;
  addMesh(bbSideShack, new THREE.BoxGeometry(7.2, 7.6, 7.6), bullWallMat, 0, 0, 0);
  addMesh(bbSideShack, new THREE.ConeGeometry(6.4, 5.4, 4), bullSlateMat, 0, 6.4, 0).rotation.y = Math.PI / 4;
  addMesh(bbSideShack, new THREE.BoxGeometry(2.0, 2.6, 0.24), warmWinMat, 0, 0.4, 3.86, false, false);
  bbRightTower.add(bbSideShack);
  bullsExtGroup.add(bbRightTower);

  // Elevated crooked timber skybridge connecting central keep to right watchtower
  const bbSkyBridge = addMesh(bullsExtGroup, new THREE.BoxGeometry(6.8, 2.6, 3.2), bullWallMat, 13.0, 14.6, -15.2);
  bbSkyBridge.rotation.z = -0.05;

  // Massive mansion stone chimneys + drifting chimney smoke puffs
  addMesh(bullsExtGroup, new THREE.BoxGeometry(2.8, 13.5, 2.8), bullStoneMat, -10.8, 23.2, -21.0);
  addMesh(bullsExtGroup, new THREE.BoxGeometry(2.4, 11.5, 2.4), bullStoneMat, 10.6, 22.2, -20.5);
  const bbSmokeMat = stdMat(0xcfd4de, 0.96, 0);
  bbSmokeMat.transparent = true;
  bbSmokeMat.opacity = 0.45;
  const bbSmokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const p = addMesh(bullsExtGroup, new THREE.SphereGeometry(1.3 + (i % 2) * 0.5, 10, 8), bbSmokeMat, -10.8, 30.8 + i * 1.8, -21.0, false, false);
    bbSmokePuffs.push(p);
  }

  // Grand arched oak mansion porch entrance & timber balcony (NO LOGO / NO TEXT BANNER!)
  addMesh(bullsExtGroup, new THREE.BoxGeometry(8.2, 7.2, 3.4), bullStoneMat, 0, 3.6, -9.2);
  addMesh(bullsExtGroup, new THREE.BoxGeometry(4.4, 5.6, 0.35), bullDarkWoodMat, 0, 2.8, -7.45);
  addMesh(bullsExtGroup, new THREE.BoxGeometry(0.2, 5.6, 0.4), ironMat, 0, 2.8, -7.42);
  addMesh(bullsExtGroup, new THREE.BoxGeometry(9.4, 0.8, 4.2), bullSlateMat, 0, 7.4, -8.8);
  // Rustic timber-framed upper entrance gable window above porch (clean medieval mansion look)
  addMesh(bullsExtGroup, new THREE.BoxGeometry(4.2, 4.4, 0.28), warmWinMat, 0, 10.6, -10.38, false, false);
  addMesh(bullsExtGroup, new THREE.BoxGeometry(4.6, 0.28, 0.4), bullDarkWoodMat, 0, 10.6, -10.32);
  addMesh(bullsExtGroup, new THREE.BoxGeometry(0.28, 4.6, 0.4), bullDarkWoodMat, 0, 10.6, -10.32);
  // Ground-floor glowing mansion tavern windows flanking grand porch
  [-7.2, 7.2].forEach((wx) => {
    addMesh(bullsExtGroup, new THREE.BoxGeometry(2.8, 3.4, 0.24), warmWinMat, wx, 4.8, -10.38, false, false);
    addMesh(bullsExtGroup, new THREE.BoxGeometry(3.1, 0.24, 0.35), bullDarkWoodMat, wx, 4.8, -10.3);
    addMesh(bullsExtGroup, new THREE.BoxGeometry(0.24, 3.6, 0.35), bullDarkWoodMat, wx, 4.8, -10.3);
  });

  // Estate iron lanterns, wide stone gateposts, gnarled pines & training dummy
  [[-4.8, 1.8], [4.8, 1.8], [-6.8, 10.6], [6.8, 10.6]].forEach(([lx, lz]) => {
    addMesh(bullsExtGroup, new THREE.CylinderGeometry(0.13, 0.18, 3.6, 6), ironMat, lx, 1.8, lz);
    addMesh(bullsExtGroup, new THREE.BoxGeometry(0.54, 0.64, 0.54), warmWinMat, lx, 3.7, lz, false, false);
  });
  [
    [-28.0, -3.5], [28.0, -3.5], [-24.5, 6.2], [25.0, 5.8],
    [-33.0, -14.5], [34.0, -15.0], [-20.5, 11.2], [21.5, 11.0],
    [-14.5, 14.0], [15.5, 14.2], [-31.0, 3.5], [32.0, 3.2],
  ].forEach(([tx, tz], i) => {
    const sc = 1.25 + (i % 3) * 0.32;
    addMesh(bullsExtGroup, new THREE.CylinderGeometry(0.48 * sc, 0.7 * sc, 4.6 * sc, 7), bullDarkWoodMat, tx, 2.3 * sc, tz);
    addMesh(bullsExtGroup, new THREE.ConeGeometry(2.8 * sc, 5.8 * sc, 7), stdMat(0x233827, 0.92), tx, 6.0 * sc, tz);
    addMesh(bullsExtGroup, new THREE.ConeGeometry(2.2 * sc, 4.4 * sc, 7), stdMat(0x2c4530, 0.92), tx, 8.6 * sc, tz);
  });
  for (let fx = -24; fx <= 24; fx += 4.8) {
    if (Math.abs(fx) < 4.5) continue;
    addMesh(bullsExtGroup, new THREE.BoxGeometry(1.05, 2.2, 1.05), bullStoneMat, fx, 1.1, 11.8);
  }
  addMesh(bullsExtGroup, new THREE.CylinderGeometry(0.16, 0.18, 2.1, 8), bullWoodMat, 9.6, 1.05, 2.0);
  addMesh(bullsExtGroup, new THREE.BoxGeometry(1.5, 0.28, 0.28), bullWoodMat, 9.6, 1.45, 2.0);
  addMesh(bullsExtGroup, new THREE.SphereGeometry(0.32, 8, 8), stdMat(0xc4a87c, 0.88), 9.6, 2.05, 2.0);

  // ----- 6B. MASSIVE BLACK BULLS MANSION GREAT HALL INTERIOR (No logo/banner — cavernous 48×38×17m hall!) -----
  const bullFloor = addMesh(bullsGroup, new THREE.BoxGeometry(48, 0.3, 38), bullFloorMat, 0, -0.14, 0, false, true);
  bullFloor.receiveShadow = true;
  // Grand tattered crimson & gold runner rug down the mansion hall
  addMesh(bullsGroup, new THREE.BoxGeometry(8.8, 0.05, 20.5), bullCrimsonMat, 0, 0.02, -4.2, false, true);
  addMesh(bullsGroup, new THREE.BoxGeometry(7.2, 0.055, 19.0), stdMat(0x6e1322, 0.9), 0, 0.025, -4.2, false, true);
  addMesh(bullsGroup, new THREE.BoxGeometry(9.0, 0.04, 0.42), bullGoldMat, 0, 0.03, 5.6, false, true);
  addMesh(bullsGroup, new THREE.BoxGeometry(9.0, 0.04, 0.42), bullGoldMat, 0, 0.03, -14.0, false, true);

  // Towering timber & stone mansion hall walls
  addMesh(bullsGroup, new THREE.BoxGeometry(48, 17, 1.1), bullWallMat, 0, 8.5, -18.5);
  addMesh(bullsGroup, new THREE.BoxGeometry(1.1, 17, 38), bullWallMat, -23.6, 8.5, 0);
  addMesh(bullsGroup, new THREE.BoxGeometry(1.1, 17, 38), bullWallMat, 23.6, 8.5, 0);
  addMesh(bullsGroup, new THREE.BoxGeometry(47.2, 2.8, 0.3), bullDarkWoodMat, 0, 1.4, -17.85);
  [-21.0, -11.5, 11.5, 21.0].forEach((px) => {
    addMesh(bullsGroup, new THREE.BoxGeometry(0.95, 17, 0.95), bullDarkWoodMat, px, 8.5, -17.6);
  });

  // Grand wrap-around second-story mansion mezzanine balcony (back wall + both left & right wings!)
  addMesh(bullsGroup, new THREE.BoxGeometry(46.5, 0.55, 5.2), bullWoodMat, 0, 7.6, -15.6);
  addMesh(bullsGroup, new THREE.BoxGeometry(46.5, 0.32, 0.36), bullDarkWoodMat, 0, 9.0, -13.15);
  for (let rx = -22; rx <= 22; rx += 2.6) {
    addMesh(bullsGroup, new THREE.BoxGeometry(0.24, 1.4, 0.24), bullWoodMat, rx, 8.3, -13.15);
  }
  // Left & Right side balconies
  [-21.0, 21.0].forEach((bx) => {
    addMesh(bullsGroup, new THREE.BoxGeometry(4.6, 0.55, 24.0), bullWoodMat, bx, 7.6, -1.8);
    addMesh(bullsGroup, new THREE.BoxGeometry(0.36, 0.32, 24.0), bullDarkWoodMat, bx + (bx < 0 ? 2.15 : -2.15), 9.0, -1.8);
  });

  // Sweeping DOUBLE wooden mansion staircases ascending on both sides!
  for (let s = 0; s < 15; s++) {
    addMesh(bullsGroup, new THREE.BoxGeometry(3.2, 0.28, 0.8), bullWoodMat, -16.8, 0.26 + s * 0.5, -1.8 - s * 0.78);
    addMesh(bullsGroup, new THREE.BoxGeometry(3.2, 0.28, 0.8), bullWoodMat, 16.8, 0.26 + s * 0.5, -1.8 - s * 0.78);
  }

  // Soaring crooked Gothic ceiling rafters
  for (let bx = -18; bx <= 18; bx += 9) {
    const beam = addMesh(bullsGroup, new THREE.BoxGeometry(0.8, 0.95, 38), bullDarkWoodMat, bx, 16.2, 0);
    beam.rotation.z = bx === 0 ? 0.03 : bx < 0 ? -0.024 : 0.02;
  }

  // TWO Hanging Iron Chandelier Rings lighting the cavernous mansion hall
  const chanGroup = new THREE.Group();
  chanGroup.position.set(0, 11.4, -5.0);
  [-5.2, 5.2].forEach((cx) => {
    const sub = new THREE.Group();
    sub.position.set(cx, 0, 0);
    addMesh(sub, new THREE.TorusGeometry(2.6, 0.12, 8, 22), ironMat, 0, 0, 0).rotation.x = Math.PI / 2;
    addMesh(sub, new THREE.CylinderGeometry(0.07, 0.07, 4.8, 6), ironMat, 0, 2.4, 0);
    for (let ci = 0; ci < 6; ci++) {
      const ca = (ci / 6) * Math.PI * 2;
      addMesh(sub, new THREE.ConeGeometry(0.18, 0.48, 6), flameOrangeMat, Math.cos(ca) * 2.6, 0.3, Math.sin(ca) * 2.6, false, false);
    }
    chanGroup.add(sub);
  });
  bullsGroup.add(chanGroup);
  const bullsOverheadLight = new THREE.PointLight(0xffb86a, 0, 52);
  bullsOverheadLight.position.set(0, 10.6, -4.5);
  bullsGroup.add(bullsOverheadLight);

  // Towering center arched Gothic stained-amber window replacing the old logo banner!
  addMesh(bullsGroup, new THREE.BoxGeometry(6.8, 9.2, 0.3), warmWinMat, 0, 10.6, -17.95, false, false);
  addMesh(bullsGroup, new THREE.BoxGeometry(7.3, 0.38, 0.48), bullDarkWoodMat, 0, 10.6, -17.85);
  addMesh(bullsGroup, new THREE.BoxGeometry(0.38, 9.6, 0.48), bullDarkWoodMat, 0, 10.6, -17.85);
  addMesh(bullsGroup, new THREE.BoxGeometry(0.24, 9.6, 0.46), bullDarkWoodMat, -1.8, 10.6, -17.85);
  addMesh(bullsGroup, new THREE.BoxGeometry(0.24, 9.6, 0.46), bullDarkWoodMat, 1.8, 10.6, -17.85);

  // Massive mansion-scale roaring stone fireplace hearth on West wall + crossed greatswords
  addMesh(bullsGroup, new THREE.BoxGeometry(4.2, 8.8, 7.6), bullStoneMat, -21.8, 4.4, -4.5);
  addMesh(bullsGroup, new THREE.BoxGeometry(2.8, 1.8, 8.2), bullDarkWoodMat, -21.0, 6.8, -4.5);
  addMesh(bullsGroup, new THREE.BoxGeometry(2.2, 3.6, 4.6), stdMat(0x141012, 0.95), -20.8, 1.8, -4.5);
  [-0.58, 0.58].forEach((rot) => {
    const sw = addMesh(bullsGroup, new THREE.BoxGeometry(0.14, 3.4, 0.1), stdMat(0xcfd6e2, 0.35, 0.75), -19.6, 9.4, -4.5, false, false);
    sw.rotation.x = rot;
  });
  const bullsFlame = addMesh(bullsGroup, new THREE.ConeGeometry(1.0, 2.2, 7), flameOrangeMat, -20.4, 1.6, -4.5, false, false);
  const bullsFlameCore = addMesh(bullsGroup, new THREE.ConeGeometry(0.55, 1.4, 7), flameCoreMat, -20.3, 1.35, -4.5, false, false);
  const bullsLight = new THREE.PointLight(0xff9440, 0, 44);
  bullsLight.position.set(-16.2, 3.6, -4.5);
  bullsGroup.add(bullsLight);

  // Cozy mansion crimson lounge sofas near the hearth (where Luck & Vanessa lounge!)
  addMesh(bullsGroup, new THREE.BoxGeometry(5.0, 0.72, 1.9), bullCrimsonMat, -10.8, 0.58, -6.5);
  addMesh(bullsGroup, new THREE.BoxGeometry(5.0, 1.3, 0.5), bullCrimsonMat, -10.8, 1.25, -7.25);
  addMesh(bullsGroup, new THREE.BoxGeometry(0.46, 1.05, 1.9), bullDarkWoodMat, -13.2, 0.9, -6.5);
  addMesh(bullsGroup, new THREE.BoxGeometry(0.46, 1.05, 1.9), bullDarkWoodMat, -8.4, 0.9, -6.5);

  // East-side Tavern Bar Counter, stools, shelves of glowing bottles & barrels!
  addMesh(bullsGroup, new THREE.BoxGeometry(2.4, 1.45, 11.2), bullWoodMat, 14.8, 0.72, -5.8);
  addMesh(bullsGroup, new THREE.BoxGeometry(2.8, 0.24, 11.6), bullDarkWoodMat, 14.8, 1.5, -5.8);
  [-9.6, -7.4, -5.2, -3.0, -0.8].forEach((sz) => {
    addMesh(bullsGroup, new THREE.CylinderGeometry(0.42, 0.36, 1.0, 10), bullDarkWoodMat, 12.6, 0.5, sz);
  });
  [2.8, 4.4].forEach((sy) => {
    addMesh(bullsGroup, new THREE.BoxGeometry(1.1, 0.18, 9.8), bullDarkWoodMat, 22.2, sy, -5.8);
    for (let bi = 0; bi < 6; bi++) {
      const col = [0xe89c3e, 0x4ae0b0, 0xdf4f7e, 0x62b8ff, 0xf0c858, 0xc874ff][bi];
      addMesh(bullsGroup, new THREE.CylinderGeometry(0.16, 0.18, 0.54, 8), stdMat(col, 0.35, 0.15), 22.0, sy + 0.36, -9.6 + bi * 1.5, false, false);
    }
  });

  // Tall Gothic leaded amber windows across the massive back wall
  [-15.8, -8.6, 8.6, 15.8].forEach((wx) => {
    addMesh(bullsGroup, new THREE.BoxGeometry(3.4, 5.2, 0.26), warmWinMat, wx, 4.8, -17.95, false, false);
    addMesh(bullsGroup, new THREE.BoxGeometry(3.7, 0.28, 0.44), bullDarkWoodMat, wx, 4.8, -17.85);
    addMesh(bullsGroup, new THREE.BoxGeometry(0.28, 5.4, 0.44), bullDarkWoodMat, wx, 4.8, -17.85);
  });

  // Tall grimoire bookshelf + Mission Wanted Board + Dartboard
  addMesh(bullsGroup, new THREE.BoxGeometry(4.2, 5.2, 0.85), bullDarkWoodMat, -4.8, 2.6, -17.5);
  [1.2, 2.5, 3.8].forEach((ry) => {
    for (let ti = 0; ti < 7; ti++) {
      const tCol = [0x8c2432, 0x26548a, 0x2e6e44, 0x70428a, 0xa8762d, 0x2c6872][(ti + Math.round(ry)) % 6];
      addMesh(bullsGroup, new THREE.BoxGeometry(0.38, 0.72, 0.48), stdMat(tCol, 0.8), -6.2 + ti * 0.48, ry + 0.36, -17.35);
    }
  });
  addMesh(bullsGroup, new THREE.BoxGeometry(4.2, 2.8, 0.18), bullWoodMat, 5.2, 3.1, -17.75);
  [[4.1, 3.6], [5.2, 3.4], [6.2, 2.8], [4.4, 2.5]].forEach(([px, py]) => {
    addMesh(bullsGroup, new THREE.BoxGeometry(0.8, 1.0, 0.08), stdMat(0xe8dec2, 0.9), px, py, -17.62, false, false);
  });
  addMesh(bullsGroup, new THREE.CylinderGeometry(0.8, 0.8, 0.14, 16), stdMat(0xebe2ce, 0.85), 9.4, 3.1, -17.68).rotation.x = Math.PI / 2;
  addMesh(bullsGroup, new THREE.CylinderGeometry(0.46, 0.46, 0.16, 16), bullCrimsonMat, 9.4, 3.1, -17.66).rotation.x = Math.PI / 2;
  addMesh(bullsGroup, new THREE.CylinderGeometry(0.16, 0.16, 0.18, 12), bullGoldMat, 9.4, 3.1, -17.64).rotation.x = Math.PI / 2;

  // Long Mansion Banquet Table, mugs, barrels & crates
  addMesh(bullsGroup, new THREE.BoxGeometry(8.2, 0.24, 2.6), bullWoodMat, 7.6, 1.08, -8.2);
  [-3.4, 0, 3.4].forEach((lx) => {
    [-0.9, 0.9].forEach((lz) => {
      addMesh(bullsGroup, new THREE.BoxGeometry(0.28, 1.05, 0.28), bullDarkWoodMat, 7.6 + lx, 0.52, -8.2 + lz);
    });
  });
  [[5.2, -7.8], [7.2, -8.6], [9.4, -7.9], [10.8, -8.4]].forEach(([mx, mz]) => {
    addMesh(bullsGroup, new THREE.CylinderGeometry(0.12, 0.11, 0.3, 8), bullGoldMat, mx, 1.32, mz);
  });
  [[-16.4, 6.2], [-14.8, 7.2], [17.2, 4.4], [15.6, 5.8]].forEach(([bx, bz], i) => {
    addMesh(bullsGroup, new THREE.CylinderGeometry(0.62, 0.58, 1.4, 10), crateMat, bx, 0.7, bz);
    if (i % 2 === 0) addMesh(bullsGroup, new THREE.BoxGeometry(1.1, 0.95, 1.1), bullWoodMat, bx + 1.2, 0.48, bz - 0.6);
  });

  // Finral's Swirling Spatial Magic Portal Ring (opens outside the Black Bulls front doors!)
  const spatialPortal = new THREE.Group();
  spatialPortal.visible = false;
  spatialPortal.position.set(5.4, 2.1, -3.2);
  const spRing = addMesh(
    spatialPortal,
    new THREE.TorusGeometry(1.9, 0.22, 12, 32),
    new THREE.MeshBasicMaterial({ color: 0x3ef0d4, transparent: true, opacity: 0.9 }),
    0,
    0,
    0,
    false,
    false,
  );
  const spCore = addMesh(
    spatialPortal,
    new THREE.CircleGeometry(1.82, 28),
    new THREE.MeshBasicMaterial({
      color: 0x16808a,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    0,
    0,
    0,
    false,
    false,
  );
  bullsExtGroup.add(spatialPortal);

  // ========== 7. SAUSSY VILLAGE IN ICY MIST (CHAPTER 3 ACT 2) ==========
  const saussyGroup = new THREE.Group();
  saussyGroup.visible = false;
  scene.add(saussyGroup);

  const saussySnowGroundMat = stdMat(0xdce8f4, 0.9, 0.04);
  const saussyStoneMat = stdMat(0x8a95a3, 0.86, 0.06, courtyardTex);
  const snowRoofMat = stdMat(0xf0f6fc, 0.92, 0.02);
  const saussyWallMat = stdMat(0x8f7760, 0.88, 0.02, timberSlateTex);
  const iceShardMat = new THREE.MeshStandardMaterial({
    color: 0x9ce8ff,
    emissive: 0x206894,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.15,
    transparent: true,
    opacity: 0.88,
  });

  // Frost-blanketed village plaza & central stone battle square
  const saussyBase = addMesh(saussyGroup, new THREE.CylinderGeometry(36, 38, 0.16, 48), saussySnowGroundMat, 0, -0.04, 0, false, true);
  saussyBase.receiveShadow = true;
  const saussySquare = addMesh(saussyGroup, new THREE.CylinderGeometry(12.2, 12.6, 0.2, 32), saussyStoneMat, 0, 0.02, 0, false, true);
  saussySquare.receiveShadow = true;

  // Frost-covered cottages encircling Saussy Village square (real-life Nordic timber cottage scale!)
  [
    [-19.5, -11.5, 0.52],
    [19.5, -11.5, -0.52],
    [-21.0, 6.2, 1.38],
    [21.0, 6.2, -1.38],
    [-12.5, -20.5, 0.18],
    [12.5, -20.5, -0.18],
  ].forEach(([cx, cz, ry]) => {
    const hg = new THREE.Group();
    hg.position.set(cx, 0, cz);
    hg.rotation.y = ry;
    addMesh(hg, new THREE.BoxGeometry(10.2, 6.8, 8.2), saussyWallMat, 0, 3.4, 0);
    addMesh(hg, new THREE.ConeGeometry(8.2, 5.4, 4), snowRoofMat, 0, 9.4, 0).rotation.y = Math.PI / 4;
    addMesh(hg, new THREE.BoxGeometry(1.5, 3.8, 1.5), bullStoneMat, 2.6, 9.8, -1.2);
    addMesh(hg, new THREE.BoxGeometry(1.35, 1.65, 0.16), warmWinMat, -2.2, 2.6, 4.14, false, false);
    addMesh(hg, new THREE.BoxGeometry(1.35, 1.65, 0.16), warmWinMat, 2.2, 2.6, 4.14, false, false);
    addMesh(hg, new THREE.BoxGeometry(1.35, 1.45, 0.16), warmWinMat, -2.2, 5.2, 4.14, false, false);
    addMesh(hg, new THREE.BoxGeometry(1.35, 1.45, 0.16), warmWinMat, 2.2, 5.2, 4.14, false, false);
    addMesh(hg, new THREE.BoxGeometry(1.5, 2.35, 0.22), bullWoodMat, 0, 1.18, 4.12);
    saussyGroup.add(hg);
  });

  // Frozen stone village well + glowing frosty street lanterns
  addMesh(saussyGroup, new THREE.CylinderGeometry(1.4, 1.6, 1.0, 12), bullStoneMat, -9.6, 0.5, -2.5);
  addMesh(saussyGroup, new THREE.CircleGeometry(1.15, 14), iceShardMat, -9.6, 1.02, -2.5).rotation.x = -Math.PI / 2;
  [[-10.8, 6.8], [10.8, 6.8], [-10.8, -6.8], [10.8, -6.8]].forEach(([lx, lz]) => {
    addMesh(saussyGroup, new THREE.CylinderGeometry(0.1, 0.13, 3.2, 6), ironMat, lx, 1.6, lz);
    addMesh(saussyGroup, new THREE.BoxGeometry(0.45, 0.55, 0.45), warmWinMat, lx, 3.3, lz, false, false);
  });

  // Snow-dusted pine forest ring around Saussy Village
  const S_PINE = 28;
  const sPineTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.34, 3.0, 6), trunkMat, S_PINE);
  const sPineTop = new THREE.InstancedMesh(new THREE.ConeGeometry(2.1, 6.4, 7), stdMat(0xdce8ef, 0.9), S_PINE);
  for (let i = 0; i < S_PINE; i++) {
    const a = (i / S_PINE) * Math.PI * 2;
    const d = 25.5 + (i % 3) * 4.5;
    const sc = 0.95 + (i % 4) * 0.16;
    dummy.position.set(Math.cos(a) * d, 1.5 * sc, Math.sin(a) * d);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.set(0, a, 0);
    dummy.updateMatrix();
    sPineTrunk.setMatrixAt(i, dummy.matrix);

    dummy.position.set(Math.cos(a) * d, 5.2 * sc, Math.sin(a) * d);
    dummy.updateMatrix();
    sPineTop.setMatrixAt(i, dummy.matrix);
  }
  sPineTrunk.computeBoundingSphere();
  sPineTop.computeBoundingSphere();
  saussyGroup.add(sPineTrunk, sPineTop);

  // Decorative Ice Crystal spikes pushed up by Heath Grice around the village rim
  [[-12.5, -1.5], [12.5, -1.5], [-7.5, -11.8], [7.5, -11.8], [0, -13.2]].forEach(([ix, iz], idx) => {
    const sp = addMesh(saussyGroup, new THREE.ConeGeometry(0.7 + (idx % 2) * 0.35, 3.4 + (idx % 3) * 0.8, 5), iceShardMat, ix, 1.4, iz);
    sp.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.18;
  });

  // Noelle's glowing Water Creation Magic: Sea Dragon's Nest Shield Dome!
  const seaDragonDome = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
    new THREE.MeshBasicMaterial({
      color: 0x3ec8ff,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  seaDragonDome.position.set(-6.4, 0, -5.2);
  seaDragonDome.visible = false;
  saussyGroup.add(seaDragonDome);

  // Falling swirling ice/snow particles across Saussy Village
  const SAUSSY_SNOW = 220;
  const sSnowPos = new Float32Array(SAUSSY_SNOW * 3);
  const sSnowSeeds = new Float32Array(SAUSSY_SNOW);
  for (let i = 0; i < SAUSSY_SNOW; i++) {
    sSnowSeeds[i] = Math.random() * 10;
    sSnowPos[i * 3] = (Math.random() - 0.5) * 44;
    sSnowPos[i * 3 + 1] = Math.random() * 16;
    sSnowPos[i * 3 + 2] = (Math.random() - 0.5) * 40;
  }
  const sSnowGeo = new THREE.BufferGeometry();
  sSnowGeo.setAttribute('position', new THREE.BufferAttribute(sSnowPos, 3));
  const saussySnow = new THREE.Points(
    sSnowGeo,
    new THREE.PointsMaterial({ color: 0xeaf6ff, size: 0.22, transparent: true, opacity: 0.85, depthWrite: false }),
  );
  saussyGroup.add(saussySnow);

  // ========== 8. ANCIENT DUNGEON & TREASURE VAULT (CHAPTER 4) ==========
  const dungeonGroup = new THREE.Group();
  dungeonGroup.visible = false;
  scene.add(dungeonGroup);

  const dgStoneMat = stdMat(0x3a3742, 0.92, 0.08);
  const dgCarvedMat = stdMat(0x4b443e, 0.88, 0.1);
  const dgDarkMat = stdMat(0x232029, 0.95, 0.12);
  const dgGoldMat = stdMat(0xdcb45c, 0.34, 0.72);
  const dgCrystalCyan = new THREE.MeshStandardMaterial({
    color: 0x6ce8ff,
    emissive: 0x1a7fa3,
    emissiveIntensity: 0.75,
    roughness: 0.18,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
  });
  const dgCrystalRed = new THREE.MeshStandardMaterial({
    color: 0xff4c6d,
    emissive: 0x9c1830,
    emissiveIntensity: 0.65,
    roughness: 0.2,
    metalness: 0.28,
    transparent: true,
    opacity: 0.86,
  });

  // ===== REDESIGNED BORDER DUNGEON: ribbed-vault ancient hall, mirror-lined aisles, guardian statues & a grand arched treasure vault =====
  const dgFloorTex = createDungeonFloorTexture(anisotropy, 7, 8);
  const dgFloorMat = stdMat(0xd2ccdc, 0.84, 0.1, dgFloorTex);
  const dgWallMat = new THREE.MeshStandardMaterial({
    color: 0xd0cadb,
    roughness: 0.92,
    metalness: 0.06,
    map: createDungeonWallTexture(anisotropy, 0.25, 0.25),
    side: THREE.DoubleSide,
  });
  const dgPillarMat = stdMat(0xcfc9da, 0.9, 0.08, createDungeonWallTexture(anisotropy, 4, 6));
  const dgStatueMat = stdMat(0x78738a, 0.88, 0.1);
  const dgGoldGlowMat = new THREE.MeshStandardMaterial({
    color: 0xe0b64c,
    emissive: 0x6b4a10,
    emissiveIntensity: 0.6,
    metalness: 0.7,
    roughness: 0.34,
  });
  const dgMirrorMat = new THREE.MeshStandardMaterial({
    color: 0xbfe6ff,
    metalness: 0.85,
    roughness: 0.12,
    emissive: 0x1d6f93,
    emissiveIntensity: 0.55,
  });
  const dgCyanGlow = new THREE.MeshBasicMaterial({ color: 0x6ce8ff });
  const dgGoldGlow = new THREE.MeshBasicMaterial({ color: 0xffd36a });
  let dgSeed = 7;
  const dgRand = () => {
    dgSeed = (dgSeed * 16807) % 2147483647;
    return dgSeed / 2147483647;
  };

  // Wall slab with an optional round-arched opening (the extrusion's inner faces form the passage)
  const dgSlab = (w: number, h: number, d: number, hole?: { hw: number; spring: number }) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w / 2, 0);
    sh.lineTo(w / 2, 0);
    sh.lineTo(w / 2, h);
    sh.lineTo(-w / 2, h);
    sh.lineTo(-w / 2, 0);
    if (hole) {
      const hp = new THREE.Path();
      hp.moveTo(-hole.hw, 0);
      hp.lineTo(-hole.hw, hole.spring);
      hp.absarc(0, hole.spring, hole.hw, Math.PI, 0, true);
      hp.lineTo(hole.hw, 0);
      hp.lineTo(-hole.hw, 0);
      sh.holes.push(hp);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 24 });
    g.translate(0, 0, -d / 2);
    return g;
  };

  // Floor: slate tile nave, carved circular dais and a tattered royal runner from the entrance
  addMesh(dungeonGroup, new THREE.BoxGeometry(44.4, 0.3, 46.4), dgFloorMat, 0, -0.15, 5.8, false, true);
  addMesh(dungeonGroup, new THREE.CylinderGeometry(12.8, 13.5, 0.28, 48), dgCarvedMat, 0, 0.02, -1, false, true);
  addMesh(dungeonGroup, new THREE.CylinderGeometry(13.9, 14.2, 0.1, 48), dgDarkMat, 0, 0.0, -1, false, true);
  const dgRunner = addMesh(dungeonGroup, new THREE.PlaneGeometry(5.0, 14.5), stdMat(0x5c1b26, 0.9, 0.02), 0, 0.03, 19.6, false, true);
  dgRunner.rotation.x = -Math.PI / 2;
  [-1, 1].forEach((s) => {
    const trim = addMesh(dungeonGroup, new THREE.PlaneGeometry(0.28, 14.5), dgGoldGlowMat, s * 2.2, 0.035, 19.6, false, false);
    trim.rotation.x = -Math.PI / 2;
  });
  const dgCenterRing = new THREE.Mesh(
    new THREE.RingGeometry(4.8, 5.15, 48),
    new THREE.MeshBasicMaterial({ color: 0x6ce8ff, transparent: true, opacity: 0.6, side: THREE.DoubleSide }),
  );
  dgCenterRing.rotation.x = -Math.PI / 2;
  dgCenterRing.position.set(0, 0.2, -1.5);
  dungeonGroup.add(dgCenterRing);
  const dgDaisSigil = new THREE.Mesh(
    new THREE.CircleGeometry(8.4, 56),
    new THREE.MeshBasicMaterial({
      map: createMagicCircleTexture('#6ce8ff', '#ffe27a', 'bronze', anisotropy),
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  dgDaisSigil.rotation.x = -Math.PI / 2;
  dgDaisSigil.position.set(0, 0.19, -1.0);
  dungeonGroup.add(dgDaisSigil);
  const dgOuterInlay = new THREE.Mesh(
    new THREE.RingGeometry(12.0, 12.3, 56),
    new THREE.MeshBasicMaterial({ color: 0x6ce8ff, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  );
  dgOuterInlay.rotation.x = -Math.PI / 2;
  dgOuterInlay.position.set(0, 0.18, -1.0);
  dungeonGroup.add(dgOuterInlay);
  const dgGoldInlay = new THREE.Mesh(
    new THREE.RingGeometry(9.5, 9.7, 56),
    new THREE.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.7, side: THREE.DoubleSide }),
  );
  dgGoldInlay.rotation.x = -Math.PI / 2;
  dgGoldInlay.position.set(0, 0.18, -1.0);
  dungeonGroup.add(dgGoldInlay);
  // Diamond inlay (the dungeon's "Mirrors & Diamonds" motif)
  (
    [
      [3, 2, Math.PI / 4],
      [-3, 2, -Math.PI / 4],
      [3, -4, -Math.PI / 4],
      [-3, -4, Math.PI / 4],
    ] as Array<[number, number, number]>
  ).forEach(([ex, ez, ry]) => {
    const edge = addMesh(dungeonGroup, new THREE.BoxGeometry(8.5, 0.05, 0.22), dgCyanGlow, ex, 0.2, ez, false, false);
    edge.rotation.y = ry;
  });

  // Walls: continuous carved ashlar with a vaulted treasure gateway (north) and a ruined entry arch (south)
  addMesh(dungeonGroup, dgSlab(44.4, 24, 2.4, { hw: 4.6, spring: 7.4 }), dgWallMat, 0, 0, -15.8, false, true);
  addMesh(dungeonGroup, dgSlab(44.4, 24, 2.4, { hw: 3.2, spring: 5.0 }), dgWallMat, 0, 0, 27.4, false, true);
  [-1, 1].forEach((s) => {
    const sw = addMesh(dungeonGroup, dgSlab(46.4, 24, 2.4), dgWallMat, s * 22.2, 0, 5.8, false, true);
    sw.rotation.y = Math.PI / 2;
  });
  addMesh(dungeonGroup, new THREE.PlaneGeometry(8, 10), new THREE.MeshBasicMaterial({ color: 0x050407 }), 0, 5, 28.9);
  addMesh(dungeonGroup, new THREE.BoxGeometry(44.8, 0.8, 46.8), stdMat(0x17151e, 0.95, 0.05), 0, 24.4, 5.8, false, true);

  // Colonnade: two rows of fluted pillars carrying a ribbed vault, each lit by an inward-facing brazier
  const dgTorches: THREE.Mesh[] = [];
  const dgPillarZ = [-10.5, -4.0, 2.5, 9.0, 15.5, 22.0];
  const DG_PX = 13.4;
  const DG_SPRING = 19.5;
  let dgPillarIdx = 0;
  [-1, 1].forEach((s) => {
    dgPillarZ.forEach((pz) => {
      const idx = dgPillarIdx++;
      const pg = new THREE.Group();
      pg.position.set(s * DG_PX, 0, pz);
      addMesh(pg, new THREE.BoxGeometry(3.0, 1.3, 3.0), dgDarkMat, 0, 0.65, 0, true, true);
      addMesh(pg, new THREE.CylinderGeometry(1.7, 1.9, 0.5, 8), dgCarvedMat, 0, 1.55, 0, false, true);
      addMesh(pg, new THREE.CylinderGeometry(0.95, 1.12, 16.0, 8), dgPillarMat, 0, 10.3, 0, true, true);
      addMesh(pg, new THREE.CylinderGeometry(1.95, 1.0, 1.7, 8), dgCarvedMat, 0, 18.5, 0, false, true);
      addMesh(pg, new THREE.BoxGeometry(3.1, 0.7, 3.1), dgDarkMat, 0, 19.55, 0, false, true);
      addMesh(
        pg,
        new THREE.CylinderGeometry(1.0, 1.0, 0.34, 8),
        idx % 2 === 0 ? dgCyanGlow : dgGoldGlow,
        0,
        5.2,
        0,
        false,
        false,
      ).rotation.y = 0.2 * idx;
      const gem = addMesh(pg, new THREE.OctahedronGeometry(0.42), dgGoldGlowMat, -s * 1.05, 14.8, 0, false, false);
      gem.scale.set(1, 1.7, 1);
      const ix = -s * 1.35;
      addMesh(pg, new THREE.CylinderGeometry(0.4, 0.26, 0.5, 7), dgDarkMat, ix, 2.8, 0, false, true);
      addMesh(pg, new THREE.CylinderGeometry(0.06, 0.06, 0.8, 5), dgDarkMat, ix, 2.35, 0, false, false);
      dgTorches.push(
        addMesh(pg, new THREE.ConeGeometry(0.3, 0.9, 6), idx % 2 === 0 ? flameCoreMat : flameOrangeMat, ix, 3.45, 0, false, false),
      );
      dungeonGroup.add(pg);
    });
  });
  // Ribs: cross-nave arches, aisle arches and long beams (flattened half-tori)
  dgPillarZ.forEach((pz) => {
    const nave = addMesh(dungeonGroup, new THREE.TorusGeometry(DG_PX, 0.45, 6, 36, Math.PI), dgCarvedMat, 0, DG_SPRING, pz, false, false);
    nave.scale.y = 0.28;
    [-1, 1].forEach((s) => {
      const aisle = addMesh(dungeonGroup, new THREE.TorusGeometry(3.8, 0.34, 6, 20, Math.PI), dgCarvedMat, s * 17.2, DG_SPRING, pz, false, false);
      aisle.scale.y = 0.7;
    });
  });
  [-1, 1].forEach((s) => addMesh(dungeonGroup, new THREE.BoxGeometry(0.8, 0.7, 34.0), dgCarvedMat, s * DG_PX, DG_SPRING + 0.2, 5.8, false, false));
  const ridge = addMesh(dungeonGroup, new THREE.BoxGeometry(0.6, 0.6, 38.0), dgCarvedMat, 0, DG_SPRING + 13.4 * 0.28 + 0.1, 5.8, false, false);
  void ridge;

  // Hanging brass chandeliers over the nave
  [-6.5, 6.0, 17.5].forEach((cz) => {
    addMesh(dungeonGroup, new THREE.CylinderGeometry(0.05, 0.05, 9.6, 5), dgDarkMat, 0, 19.2, cz, false, false);
    const ring = addMesh(dungeonGroup, new THREE.TorusGeometry(2.1, 0.13, 6, 24), dgGoldGlowMat, 0, 14.2, cz, false, false);
    ring.rotation.x = Math.PI / 2;
    addMesh(dungeonGroup, new THREE.SphereGeometry(0.34, 8, 6), dgGoldGlowMat, 0, 13.7, cz, false, false);
    for (let f = 0; f < 6; f++) {
      const fa = (f / 6) * Math.PI * 2;
      dgTorches.push(
        addMesh(dungeonGroup, new THREE.ConeGeometry(0.2, 0.62, 6), f % 2 ? flameCoreMat : flameOrangeMat, Math.cos(fa) * 2.1, 14.65, cz + Math.sin(fa) * 2.1, false, false),
      );
    }
  });

  // Mirror panels (gold-framed, softly glowing) with floating diamonds along both aisle walls
  const dgDiamonds: THREE.Mesh[] = [];
  [-1, 1].forEach((s) => {
    [-7.25, -0.75, 5.75, 12.25, 18.75].forEach((mz, mi) => {
      const mg = new THREE.Group();
      mg.position.set(s * 20.95, 0, mz);
      mg.rotation.y = -s * (Math.PI / 2);
      addMesh(mg, new THREE.BoxGeometry(4.2, 10.8, 0.4), dgGoldGlowMat, 0, 7.4, 0.12);
      addMesh(mg, new THREE.PlaneGeometry(3.4, 9.9), dgMirrorMat, 0, 7.4, 0.36);
      addMesh(mg, new THREE.BoxGeometry(4.8, 0.5, 0.9), dgCarvedMat, 0, 1.4, 0.3);
      const dia = addMesh(mg, new THREE.OctahedronGeometry(0.75), mi % 2 ? dgCyanGlow : dgGoldGlow, 0, 14.0, 0.9, false, false);
      dia.scale.set(1, 1.8, 1);
      dia.userData.baseY = 14.0;
      dgDiamonds.push(dia);
      dungeonGroup.add(mg);
    });
  });

  // Twin guardian knight statues flanking the vault steps
  [-1, 1].forEach((s) => {
    const sg = new THREE.Group();
    sg.position.set(s * 9.2, 0, -12.6);
    addMesh(sg, new THREE.BoxGeometry(3.8, 1.4, 3.8), dgCarvedMat, 0, 0.7, 0, true, true);
    [-0.75, 0.75].forEach((lx) => addMesh(sg, new THREE.BoxGeometry(1.15, 3.4, 1.15), dgStatueMat, lx, 3.1, 0, true, true));
    addMesh(sg, new THREE.BoxGeometry(3.0, 0.8, 1.5), dgStatueMat, 0, 5.2, 0, true, true);
    addMesh(sg, new THREE.BoxGeometry(3.2, 3.4, 1.7), dgStatueMat, 0, 7.3, 0, true, true);
    [-1, 1].forEach((a) => {
      addMesh(sg, new THREE.BoxGeometry(1.35, 1.1, 1.6), dgStatueMat, a * 2.25, 8.8, 0, true, true);
      addMesh(sg, new THREE.BoxGeometry(0.9, 2.6, 0.9), dgStatueMat, a * 2.25, 6.8, 0.15, true, true);
      addMesh(sg, new THREE.BoxGeometry(0.85, 0.85, 1.9), dgStatueMat, a * 0.95, 6.5, 1.0, true, true);
    });
    addMesh(sg, new THREE.BoxGeometry(1.6, 1.7, 1.6), dgStatueMat, 0, 10.0, 0, true, true);
    addMesh(sg, new THREE.BoxGeometry(0.3, 1.0, 1.7), dgStatueMat, 0, 11.3, -0.05, true, true);
    addMesh(sg, new THREE.PlaneGeometry(1.1, 0.2), dgCyanGlow, 0, 10.05, 0.82, false, false);
    addMesh(sg, new THREE.BoxGeometry(0.5, 6.4, 0.18), stdMat(0x8a869a, 0.4, 0.6), 0, 4.7, 1.7, true, true);
    addMesh(sg, new THREE.BoxGeometry(2.2, 0.3, 0.34), dgGoldGlowMat, 0, 7.9, 1.7);
    addMesh(sg, new THREE.SphereGeometry(0.26, 8, 6), dgGoldGlowMat, 0, 8.3, 1.7);
    dungeonGroup.add(sg);
  });

  // Grand Treasure Vault gateway (north wall): voussoir arch, pilasters, steps, parted gold doors & glowing hoard beyond
  const vaultGroup = new THREE.Group();
  vaultGroup.position.set(0, 0, -14.2);
  const VG_HW = 4.6;
  const VG_SPRING = 7.4;
  const VOUS_N = 17;
  for (let i = 0; i < VOUS_N; i++) {
    const a = Math.PI - ((i + 0.5) / VOUS_N) * Math.PI;
    const rMid = VG_HW + 0.7;
    const isKey = i === (VOUS_N - 1) / 2;
    const w = (Math.PI * rMid) / VOUS_N - 0.05;
    const blk = addMesh(
      vaultGroup,
      new THREE.BoxGeometry(1.4 + (isKey ? 0.4 : 0), isKey ? w * 1.5 : w, 0.5),
      isKey ? dgGoldGlowMat : i % 2 ? dgCarvedMat : dgDarkMat,
      Math.cos(a) * rMid,
      VG_SPRING + Math.sin(a) * rMid,
      -0.24,
      false,
      true,
    );
    blk.rotation.z = a;
  }
  [-1, 1].forEach((s) => {
    addMesh(vaultGroup, new THREE.BoxGeometry(1.5, 11.0, 0.9), dgCarvedMat, s * (VG_HW + 1.6), 5.5, -0.1, false, true);
    addMesh(vaultGroup, new THREE.BoxGeometry(1.9, 0.6, 1.1), dgGoldGlowMat, s * (VG_HW + 1.6), 11.2, -0.1);
    addMesh(vaultGroup, new THREE.BoxGeometry(1.9, 0.9, 1.1), dgDarkMat, s * (VG_HW + 1.6), 0.45, -0.1);
    const lantern = addMesh(vaultGroup, new THREE.OctahedronGeometry(0.45), dgGoldGlow, s * (VG_HW + 1.6), 6.2, 0.55, false, false);
    lantern.scale.set(1, 1.6, 1);
    dgDiamonds.push(lantern);
    lantern.userData.baseY = 6.2;
  });
  // Steps up to the vault threshold
  [
    [12.0, 0.18, -1.35],
    [10.8, 0.36, -0.65],
    [9.6, 0.54, 0.05],
  ].forEach(([sw, sh, sz]) => {
    addMesh(vaultGroup, new THREE.BoxGeometry(sw, sh, 0.7), dgCarvedMat, 0, sh / 2, sz + 1.55, false, true);
  });
  // Doors recessed inside the opening, parted to reveal the hoard
  [-1, 1].forEach((s) => {
    const leaf = addMesh(vaultGroup, new THREE.BoxGeometry(2.2, 7.2, 0.5), dgGoldGlowMat, s * 3.5, 4.1, -1.35, false, true);
    leaf.rotation.y = s * 0.35;
    addMesh(vaultGroup, new THREE.OctahedronGeometry(0.5), dgGoldGlow, s * 3.5, 4.4, -1.05).scale.set(0.9, 1.8, 0.4);
  });
  addMesh(
    vaultGroup,
    new THREE.PlaneGeometry(VG_HW * 2 - 0.4, VG_SPRING + VG_HW - 0.2),
    new THREE.MeshBasicMaterial({
      color: 0xffdf88,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    0,
    (VG_SPRING + VG_HW) / 2,
    -2.7,
  );
  const dgVaultSeal = new THREE.Mesh(
    new THREE.RingGeometry(2.3, 2.75, 28),
    new THREE.MeshBasicMaterial({
      map: createMagicCircleTexture('#ffe27a', '#6ce8ff', 'bronze', anisotropy),
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  dgVaultSeal.position.set(0, 15.6, 0.55);
  vaultGroup.add(dgVaultSeal);
  dungeonGroup.add(vaultGroup);

  // Treasure chamber behind the gateway: gold hoard, chests and gleaming dust
  addMesh(dungeonGroup, new THREE.BoxGeometry(16.4, 0.6, 14.0), stdMat(0x3a2c14, 0.8, 0.2), 0, 0.3, -24.0, false, true);
  addMesh(dungeonGroup, new THREE.BoxGeometry(16.4, 16, 0.6), dgDarkMat, 0, 8, -31.0);
  [-1, 1].forEach((s) => addMesh(dungeonGroup, new THREE.BoxGeometry(0.6, 16, 14), dgDarkMat, s * 8.2, 8, -24.0));
  addMesh(dungeonGroup, new THREE.BoxGeometry(17.2, 0.6, 14.6), dgDarkMat, 0, 16.1, -24.0);
  const hoardGlow = addMesh(
    dungeonGroup,
    new THREE.PlaneGeometry(14, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false }),
    0,
    5.2,
    -30.6,
  );
  void hoardGlow;
  for (let i = 0; i < 16; i++) {
    const hr = 0.8 + dgRand() * 1.5;
    const hh = 0.6 + dgRand() * 1.4;
    addMesh(dungeonGroup, new THREE.ConeGeometry(hr, hh, 7), dgGoldGlowMat, (dgRand() - 0.5) * 13, 0.55 + hh / 2, -19.5 - dgRand() * 10);
  }
  for (let i = 0; i < 30; i++) {
    const coin = addMesh(
      dungeonGroup,
      new THREE.CylinderGeometry(0.22, 0.22, 0.06, 8),
      dgGoldGlowMat,
      (dgRand() - 0.5) * 12,
      0.64 + dgRand() * 0.7,
      -19.0 - dgRand() * 10,
    );
    coin.rotation.set(dgRand() * 1.2, 0, dgRand() * 1.2);
  }
  [-4.6, 4.6].forEach((cx) => {
    addMesh(dungeonGroup, new THREE.BoxGeometry(1.8, 1.0, 1.1), stdMat(0x5a3720, 0.8, 0.05), cx, 1.1, -22.2);
    addMesh(dungeonGroup, new THREE.BoxGeometry(1.9, 0.18, 1.2), dgGoldGlowMat, cx, 1.65, -22.2);
    const lid = addMesh(dungeonGroup, new THREE.CylinderGeometry(0.55, 0.55, 1.8, 8, 1, false, 0, Math.PI), stdMat(0x5a3720, 0.8, 0.05), cx, 1.6, -22.2);
    lid.rotation.z = Math.PI / 2;
    lid.rotation.y = Math.PI / 2;
  });

  // Pedestal + Demon-Dweller Sword inside the Treasure Vault (emerges mid-battle!)
  const dungeonVaultSword = new THREE.Group();
  dungeonVaultSword.position.set(0, 0.85, -11.4);
  addMesh(dungeonVaultSword, new THREE.CylinderGeometry(0.65, 0.85, 0.9, 8), dgDarkMat, 0, 0.45, 0);
  const dwBlade = addMesh(dungeonVaultSword, new THREE.BoxGeometry(0.28, 2.55, 0.08), stdMat(0x282730, 0.35, 0.72), 0, 2.1, 0);
  dwBlade.rotation.z = -0.14;
  const dwGuard = addMesh(dungeonVaultSword, new THREE.BoxGeometry(0.75, 0.16, 0.16), stdMat(0x524b5a, 0.45, 0.6), 0, 1.02, 0);
  dwGuard.rotation.z = -0.14;
  const dwAura = new THREE.Mesh(
    new THREE.RingGeometry(0.85, 1.25, 20),
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.7,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  dwAura.rotation.x = -Math.PI / 2;
  dwAura.position.y = 0.08;
  dungeonVaultSword.add(dwAura);
  dungeonVaultSword.visible = false;
  dungeonGroup.add(dungeonVaultSword);
  addMesh(dungeonGroup, new THREE.CylinderGeometry(1.15, 1.35, 0.42, 8), dgCarvedMat, 0, 0.21, -11.4, false, true);
  addMesh(dungeonGroup, new THREE.RingGeometry(1.5, 1.7, 24), new THREE.MeshBasicMaterial({ color: 0xffd36a, side: THREE.DoubleSide }), 0, 0.2, -11.4).rotation.x = -Math.PI / 2;

  const dungeonVaultLight = new THREE.PointLight(0xffd27a, 0, 32);
  dungeonVaultLight.position.set(0, 5.2, -10.5);
  dungeonGroup.add(dungeonVaultLight);

  // Floating arcane crystal clusters flanking the dungeon
  const ambientCrystalCoords: Array<[number, number, number, number]> = [
    [-8.4, -5.6, 1.1, 0.25],
    [8.6, -5.2, 1.05, -0.32],
    [-9.2, 2.6, 0.85, 0.45],
    [9.4, 2.4, 0.9, -0.4],
    [-17.4, -11.5, 1.3, 0.3],
    [17.6, -11.2, 1.25, -0.28],
    [-17.0, 14.0, 1.0, 0.4],
    [17.2, 13.6, 1.0, -0.35],
  ];
  ambientCrystalCoords.forEach(([cx, cz, sc, rz], idx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    cg.scale.setScalar(sc);
    const sp1 = addMesh(cg, new THREE.ConeGeometry(0.55, 2.7, 5), idx % 2 === 0 ? dgCrystalCyan : dgCrystalRed, 0, 1.35, 0);
    sp1.rotation.z = rz;
    const sp2 = addMesh(cg, new THREE.ConeGeometry(0.38, 1.9, 5), idx % 2 === 0 ? dgCrystalRed : dgCrystalCyan, 0.55, 0.95, 0.28);
    sp2.rotation.z = -rz * 1.4;
    dungeonGroup.add(cg);
  });

  // Mars's Dramatic Crystal Magic Arena Spikes (erupt when Mars appears!)
  const marsCrystalSpikes = new THREE.Group();
  marsCrystalSpikes.visible = false;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    const r = 7.4 + (i % 2) * 1.9;
    const spike = addMesh(
      marsCrystalSpikes,
      new THREE.ConeGeometry(0.62 + (i % 3) * 0.22, 3.6 + (i % 3) * 1.1, 5),
      i % 3 === 0 ? dgCrystalRed : dgCrystalCyan,
      Math.cos(a) * r,
      1.65,
      Math.sin(a) * r - 1.2,
      true,
      true,
    );
    spike.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.22;
    spike.rotation.x = Math.sin(a) * 0.16;
  }
  dungeonGroup.add(marsCrystalSpikes);

  // Drifting golden treasure dust motes inside the dungeon
  const DG_DUST = 160;
  const dgDustPos = new Float32Array(DG_DUST * 3);
  const dgDustSeeds = new Float32Array(DG_DUST);
  for (let i = 0; i < DG_DUST; i++) {
    dgDustSeeds[i] = Math.random() * 10;
    dgDustPos[i * 3] = (Math.random() - 0.5) * 40;
    dgDustPos[i * 3 + 1] = 0.4 + Math.random() * 10.5;
    dgDustPos[i * 3 + 2] = (Math.random() - 0.5) * 28 - 2;
  }
  const dgDustGeo = new THREE.BufferGeometry();
  dgDustGeo.setAttribute('position', new THREE.BufferAttribute(dgDustPos, 3));
  const dgDustPoints = new THREE.Points(
    dgDustGeo,
    new THREE.PointsMaterial({ color: 0xffdf88, size: 0.16, transparent: true, opacity: 0.72, depthWrite: false }),
  );
  dungeonGroup.add(dgDustPoints);

  const setScene = (name: SceneName, hageMode: HageMode | boolean = 'towerExterior') => {
    const mode: HageMode =
      hageMode === true ? 'towerExterior' : hageMode === false ? 'church' : hageMode;
    const isHageInterior = name === 'hage' && mode === 'towerInterior';
    const isChurchInterior = name === 'hage' && mode === 'churchInterior';
    const isFlashback = name === 'hage' && mode === 'flashback';
    const isBulls = name === 'bulls';
    const isSaussy = name === 'saussy';
    const isDungeon = name === 'dungeon';

    mountainsGroup.visible = name !== 'colo' && !isHageInterior && !isChurchInterior && !isBulls && !isDungeon;
    hageGroup.visible = name === 'hage' && !isHageInterior && !isChurchInterior && !isFlashback;
    sendOffGroup.visible = name === 'hage' && mode === 'church';
    churchInteriorGroup.visible = isChurchInterior;
    towerGroup.visible = name === 'hage' && mode === 'towerExterior';
    towerInteriorGroup.visible = isHageInterior;
    flashbackGroup.visible = isFlashback;
    wildGroup.visible = name === 'wild';
    capitalGroup.visible = name === 'capital';
    coloGroup.visible = name === 'colo';
    bullsGroup.visible = isBulls && !bullsExtVisible;
    bullsExtGroup.visible = isBulls && bullsExtVisible;
    saussyGroup.visible = isSaussy;
    dungeonGroup.visible = isDungeon;
    cloudsGroup.visible = name !== 'wild' && !isHageInterior && !isChurchInterior && !isDungeon && !(isBulls && !bullsExtVisible);
    sunDisc.visible = name !== 'wild' && !isHageInterior && !isChurchInterior && !isFlashback && !isBulls && !isSaussy && !isDungeon;
    halo.visible = sunDisc.visible;
    sunRays.forEach((r) => (r.visible = sunDisc.visible));
    churchTableLight.intensity = isChurchInterior ? 2.6 : 0;
    bullsLight.intensity = isBulls && !bullsExtVisible ? 3.2 : 0;
    bullsOverheadLight.intensity = isBulls && !bullsExtVisible ? 2.2 : 0;
    dungeonVaultLight.intensity = isDungeon ? 2.8 : 0;

    const groundTint: Record<SceneName, number> = {
      hage: isHageInterior ? 0x6f675b : isChurchInterior ? 0x5d432e : isFlashback ? 0xdce5f0 : 0xffffff,
      wild: 0x5c7d52,
      capital: 0xb6a890,
      colo: 0xc2b294,
      bulls: bullsExtVisible ? 0x3b4e34 : 0x2f1d12,
      saussy: 0xd0e2f0,
      dungeon: 0x26222e,
    };
    groundMat.color.setHex(groundTint[name]);
    groundMat.map = (name === 'hage' && !isHageInterior && !isChurchInterior && !isFlashback) || name === 'wild' || (isBulls && bullsExtVisible) ? grassTex : null;
    groundMat.needsUpdate = true;
    campLight.intensity = name === 'wild' ? 3.2 : 0;
  };

  let bullsExtVisible = false;
  const setBullsExterior = (on: boolean) => {
    bullsExtVisible = on;
    bullsGroup.visible = !on;
    bullsExtGroup.visible = on;
    mountainsGroup.visible = on;
    cloudsGroup.visible = on;
    bullsLight.intensity = !on ? 3.2 : 0;
    bullsOverheadLight.intensity = !on ? 2.2 : 0;
    groundMat.color.setHex(on ? 0x3b4e34 : 0x2f1d12);
    groundMat.map = on ? grassTex : null;
    groundMat.needsUpdate = true;
  };

  const updateWorld = (time: number, sceneName: SceneName) => {
    if (sunDisc.visible) {
      sunRays.forEach((m, i) => {
        (m.material as THREE.MeshBasicMaterial).opacity = 0.14 + 0.11 * Math.sin(time * 0.65 + i * 1.7);
      });
    }
    if (cloudsGroup.visible) {
      for (let i = 0; i < clouds.length; i++) {
        const cl = clouds[i];
        cl.group.position.x = ((cl.baseX + time * cl.speed + 85) % 170) - 85;
      }
    }

    if (sceneName === 'hage') {
      if (hageGroup.visible) {
        windmillBlades.rotation.z = -time * 0.55;
        for (let i = 0; i < hageTrees.length; i++) {
          const ht = hageTrees[i];
          ht.group.rotation.z = Math.sin(time * 1.15 + ht.phase) * 0.018;
        }
      }
      if (towerGroup.visible) {
        for (let i = 0; i < towerFlames.length; i++) {
          towerFlames[i].scale.set(1, 0.85 + Math.sin(time * 16 + i * 2) * 0.22, 1);
        }
      }
      if (towerInteriorGroup.visible) {
        for (let i = 0; i < interiorFlames.length; i++) {
          interiorFlames[i].scale.set(1, 0.84 + Math.sin(time * 14 + i * 1.3) * 0.22, 1);
        }
      }
      if (churchInteriorGroup.visible) {
        churchTableLight.intensity = 2.4 + Math.sin(time * 11) * 0.25;
        for (let i = 0; i < churchFlames.length; i++) {
          churchFlames[i].scale.set(1, 0.85 + Math.sin(time * 15 + i * 1.9) * 0.22, 1);
        }
      }
      if (flashbackGroup.visible) {
        const sArr = snowGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < SNOW_COUNT; i++) {
          const sy = sArr.array[i * 3 + 1] - 0.025;
          sArr.array[i * 3 + 1] = sy < 0.05 ? 9.8 : sy;
          sArr.array[i * 3] += Math.sin(time * 1.5 + snowSeeds[i]) * 0.008;
        }
        sArr.needsUpdate = true;
      }
    } else if (sceneName === 'wild') {
      const flicker = 2.9 + Math.sin(time * 17) * 0.55 + Math.cos(time * 23) * 0.35;
      campLight.intensity = flicker;
      flameOuter.scale.set(1, 0.9 + Math.sin(time * 14) * 0.18, 1);
      flameInner.scale.set(1, 0.9 + Math.cos(time * 19) * 0.2, 1);
      const eArr = emberGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < EMBER_COUNT; i++) {
        const life = (time * (0.28 + (i % 5) * 0.06) + emberSeeds[i]) % 1;
        eArr.array[i * 3] = 2 + Math.sin(time * 2.5 + i) * (0.2 + life * 0.55);
        eArr.array[i * 3 + 1] = 0.45 + life * 4.8;
        eArr.array[i * 3 + 2] = 2 + Math.cos(time * 2.1 + i * 1.3) * (0.2 + life * 0.55);
      }
      eArr.needsUpdate = true;
    } else if (sceneName === 'capital') {
      const capDt = Math.min(0.05, Math.max(0.001, time - lastCapitalTime));
      lastCapitalTime = time;
      updateCapitalCitizens(time, capDt);
      fJet.scale.set(1 + Math.sin(time * 8) * 0.08, 0.88 + Math.sin(time * 11) * 0.16, 1 + Math.cos(time * 8) * 0.08);
      fWater.rotation.z = time * 0.35;
      forgeFlame.scale.set(1 + Math.sin(time * 18) * 0.14, 0.88 + Math.cos(time * 22) * 0.22, 1 + Math.sin(time * 15) * 0.14);
      capWindmillBlades.rotation.z = -time * 0.42;
      canalWater.rotation.z = 0;
      if (waterTex) waterTex.offset.x = (time * 0.04) % 1;
      for (let i = 0; i < capitalBanners.length; i++) {
        capitalBanners[i].rotation.x = Math.sin(time * 2.0 + i * 1.1) * 0.045;
      }
      for (let i = 0; i < capitalChevrons.length; i++) {
        const pulse = 0.45 + 0.45 * Math.sin(time * 4.5 - i * 1.1);
        capitalChevrons[i].position.y = 0.16 + Math.sin(time * 4.5 - i * 1.1) * 0.04;
        (capitalChevrons[i].material as THREE.MeshBasicMaterial).opacity = pulse;
      }
      colosseumBeaconRing.rotation.z = time * 0.9;
      colosseumGroundSeal.rotation.z = -time * 0.65;
    } else if (sceneName === 'bulls') {
      if (bullsExtGroup.visible) {
        for (let i = 0; i < bbSmokePuffs.length; i++) {
          const tPhase = (time * 0.45 + i * 0.16) % 1;
          bbSmokePuffs[i].position.set(
            -10.8 + Math.sin(time * 1.1 + i) * 0.8 + tPhase * 2.8,
            30.2 + tPhase * 10.5,
            -21.0 + Math.cos(time * 0.9 + i) * 0.6,
          );
          bbSmokePuffs[i].scale.setScalar(1.0 + tPhase * 1.6);
        }
        if (spatialPortal.visible) {
          spRing.rotation.z = time * 2.2;
          const p = 0.95 + Math.sin(time * 5.0) * 0.08;
          spCore.scale.set(p, p, 1);
        }
      } else {
        bullsLight.intensity = 2.9 + Math.sin(time * 14) * 0.45 + Math.cos(time * 19) * 0.25;
        bullsOverheadLight.intensity = 2.05 + Math.sin(time * 9) * 0.18;
        bullsFlame.scale.set(1 + Math.sin(time * 15) * 0.1, 0.88 + Math.sin(time * 18) * 0.2, 1);
        bullsFlameCore.scale.set(1, 0.86 + Math.cos(time * 22) * 0.22, 1);
        chanGroup.rotation.y = Math.sin(time * 0.55) * 0.08;
      }
    } else if (sceneName === 'saussy') {
      const ss = sSnowGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < SAUSSY_SNOW; i++) {
        let ny = ss.array[i * 3 + 1] - 0.045;
        if (ny < 0.08) ny = 15.8;
        ss.array[i * 3 + 1] = ny;
        ss.array[i * 3] += Math.sin(time * 1.4 + sSnowSeeds[i]) * 0.015;
      }
      ss.needsUpdate = true;
      if (seaDragonDome.visible) {
        (seaDragonDome.material as THREE.MeshBasicMaterial).opacity = 0.22 + Math.sin(time * 3.8) * 0.08;
      }
    } else if (sceneName === 'dungeon') {
      dgVaultSeal.rotation.z = time * 0.45;
      dgCenterRing.rotation.z = -time * 0.22;
      dgDaisSigil.rotation.z = time * 0.12;
      dgMirrorMat.emissiveIntensity = 0.5 + Math.sin(time * 1.4) * 0.2;
      for (let i = 0; i < dgDiamonds.length; i++) {
        const dm = dgDiamonds[i];
        dm.rotation.y = time * 0.8 + i;
        dm.position.y = (dm.userData.baseY as number) + Math.sin(time * 1.3 + i * 0.9) * 0.25;
      }
      dungeonVaultLight.intensity = 2.6 + Math.sin(time * 3.2) * 0.45;
      for (let i = 0; i < dgTorches.length; i++) {
        dgTorches[i].scale.set(1, 0.85 + Math.sin(time * 15 + i * 1.7) * 0.22, 1);
      }
      if (dungeonVaultSword.visible) {
        dwAura.rotation.z = time * 1.6;
        dwBlade.position.y = 2.1 + Math.sin(time * 2.6) * 0.09;
      }
      const dArr = dgDustGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < DG_DUST; i++) {
        let dy = dArr.array[i * 3 + 1] + 0.008;
        if (dy > 11.2) dy = 0.4;
        dArr.array[i * 3 + 1] = dy;
        dArr.array[i * 3] += Math.sin(time * 0.9 + dgDustSeeds[i]) * 0.006;
      }
      dArr.needsUpdate = true;
    } else if (sceneName === 'colo') {
      if (worldTreeGroup.visible) {
        treeSigil.rotation.z = time * 0.55;
      }
      for (let i = 0; i < coloFlames.length; i++) {
        coloFlames[i].scale.set(1, 0.86 + Math.sin(time * 15 + i * 1.4) * 0.22, 1);
      }
      for (let i = 0; i < coloBanners.length; i++) {
        coloBanners[i].rotation.x = Math.sin(time * 2.1 + i * 0.9) * 0.045;
      }
      // Subtle cheering wave on front-row tier spectators (pivoted at shoulders)
      for (let i = 0; i < animatedSpecs.length; i++) {
        const s = animatedSpecs[i];
        const wave = Math.sin(time * 5.2 + s.phase);
        const hop = Math.max(0, wave) * 0.06 * s.scale;
        const sideX = Math.cos(s.yaw);
        const sideZ = -Math.sin(s.yaw);
        scaleTmp.set(s.scale, s.scale, s.scale);

        eulerTmp.set(-2.3 + wave * 0.24, s.yaw, 0.22, 'YXZ');
        quatTmp.setFromEuler(eulerTmp);
        posTmp.set(s.x - sideX * 0.4 * s.scale, s.y + 0.68 * s.scale + hop, s.z - sideZ * 0.4 * s.scale);
        rotMat.compose(posTmp, quatTmp, scaleTmp);
        specArmL.setMatrixAt(s.idx, rotMat);

        if (s.idx % 2 === 0) {
          eulerTmp.set(-2.4 - wave * 0.24, s.yaw, -0.22, 'YXZ');
          quatTmp.setFromEuler(eulerTmp);
          posTmp.set(s.x + sideX * 0.4 * s.scale, s.y + 0.68 * s.scale + hop, s.z + sideZ * 0.4 * s.scale);
          rotMat.compose(posTmp, quatTmp, scaleTmp);
          specArmR.setMatrixAt(s.idx, rotMat);
        }
      }
      specArmL.instanceMatrix.needsUpdate = true;
      specArmR.instanceMatrix.needsUpdate = true;

      // Subtle breathing & arm gestures on standing examinees
      for (let i = 0; i < animatedApps.length; i++) {
        const a = animatedApps[i];
        const sw = Math.sin(time * 2.4 + a.phase);
        const sideX = Math.cos(a.yaw);
        const sideZ = -Math.sin(a.yaw);
        scaleTmp.set(a.scale, a.scale, a.scale);

        eulerTmp.set(a.cheer ? -0.45 + sw * 0.15 : sw * 0.08, a.yaw, 0.1, 'YXZ');
        quatTmp.setFromEuler(eulerTmp);
        posTmp.set(a.x - sideX * 0.4 * a.scale, a.y + 0.68 * a.scale + Math.abs(sw) * 0.015, a.z - sideZ * 0.4 * a.scale);
        rotMat.compose(posTmp, quatTmp, scaleTmp);
        appArmL.setMatrixAt(a.idx, rotMat);

        eulerTmp.set(-sw * 0.08, a.yaw, -0.1, 'YXZ');
        quatTmp.setFromEuler(eulerTmp);
        posTmp.set(a.x + sideX * 0.4 * a.scale, a.y + 0.68 * a.scale + Math.abs(sw) * 0.015, a.z + sideZ * 0.4 * a.scale);
        rotMat.compose(posTmp, quatTmp, scaleTmp);
        appArmR.setMatrixAt(a.idx, rotMat);
      }
      appArmL.instanceMatrix.needsUpdate = true;
      appArmR.instanceMatrix.needsUpdate = true;
    }
  };

  const showWorldTree = async (tw: (ms: number, fn: (k: number) => void) => Promise<void>) => {
    worldTreeGroup.visible = true;
    worldTreeGroup.scale.setScalar(0.01);
    await tw(1100, (k) => worldTreeGroup.scale.setScalar(0.01 + (1 - Math.pow(1 - k, 2))));

    const bs: THREE.Group[] = [];
    for (let i = 0; i < 14; i++) {
      const b = makeBroom();
      b.position.set((Math.random() - 0.5) * 5, 9 + Math.random() * 3, -4 + (Math.random() - 0.5) * 4);
      b.userData = {
        x: (Math.random() - 0.5) * 18,
        z: -1 + (Math.random() - 0.2) * 10,
        y0: b.position.y,
        x0: b.position.x,
        z0: b.position.z,
        r: Math.random() * 6,
      };
      coloGroup.add(b);
      bs.push(b);
    }
    await tw(1600, (k) => {
      bs.forEach((b) => {
        const u = b.userData;
        b.position.set(
          THREE.MathUtils.lerp(u.x0, u.x, k),
          THREE.MathUtils.lerp(u.y0, 0.15, k * k),
          THREE.MathUtils.lerp(u.z0, u.z, k),
        );
        b.rotation.set(0, u.r + k * 3, 0);
      });
    });
    fallenBrooms = bs;
  };

  const hideWorldTree = (tw: (ms: number, fn: (k: number) => void) => Promise<void>) => {
    fallenBrooms.forEach((b) => coloGroup.remove(b));
    fallenBrooms = [];
    void tw(750, (k) => worldTreeGroup.scale.setScalar(Math.max(0.01, 1 - k))).then(() => {
      worldTreeGroup.visible = false;
    });
  };

  return {
    ground,
    groundMat,
    hageGroup,
    towerGroup,
    towerInteriorGroup,
    churchInteriorGroup,
    flashbackGroup,
    sendOffGroup,
    wildGroup,
    capitalGroup,
    coloGroup,
    bullsGroup,
    bullsExtGroup,
    saussyGroup,
    dungeonGroup,
    marsCrystalSpikes,
    dungeonVaultSword,
    dungeonVaultLight,
    spatialPortal,
    seaDragonDome,
    worldTreeGroup,
    broomYuno,
    broomAsta,
    sunRays,
    sunDisc,
    halo,
    campLight,
    campFlames: [flameOuter, flameInner],
    grassLeaves,
    resolveCapitalCollision,
    getCapitalCitizens,
    setTalkingCitizen,
    setScene,
    setBullsExterior,
    updateWorld,
    showWorldTree,
    hideWorldTree,
  };
}
