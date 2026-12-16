import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createArenaSandTexture,
  createBookshelfTexture,
  createBrickWallTexture,
  createCobbleRoadTexture,
  createDirtRoadTexture,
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
  const ground = addMesh(scene, new THREE.PlaneGeometry(240, 240), groundMat, 0, 0, -10, false, true);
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

  // Grimoire Tower rising directly behind the closed alley door
  const towerStoneMat = stdMat(0xa4a2ae, 0.86, 0.04, stoneTex);
  const towerTrimMat = stdMat(0x6e6a78, 0.78, 0.08);
  const towerRoofMat = stdMat(0x4b336e, 0.72, 0.08, roofBlueTex);

  addMesh(towerGroup, new THREE.CylinderGeometry(4.3, 5.0, 21, 16), towerStoneMat, 0, 10.5, -17.5, !isSoftwareGl, true);
  addMesh(towerGroup, new THREE.ConeGeometry(5.5, 5.6, 16), towerRoofMat, 0, 23.6, -17.5, !isSoftwareGl, true);
  addMesh(towerGroup, new THREE.CylinderGeometry(0.18, 0.25, 2.2, 8), stdMat(0xd6b55a, 0.35, 0.75), 0, 27.1, -17.5);
  for (let i = 0; i < 5; i++) {
    const ring = addMesh(towerGroup, new THREE.TorusGeometry(4.65 - i * 0.1, 0.15, 8, 28), towerTrimMat, 0, 3 + i * 4.2, -17.5);
    ring.rotation.x = Math.PI / 2;
  }
  [7, 12, 17].forEach((wy) => {
    addMesh(towerGroup, new THREE.BoxGeometry(0.56, 1.65, 0.25), new THREE.MeshBasicMaterial({ map: stainedGlassTex }), 0, wy, -13.1);
  });

  const brickMat = stdMat(0xffffff, 0.88, 0.02, brickTex);
  const ruinStoneMat = stdMat(0x8c877e, 0.9, 0.04, stoneTex);
  const mossMat = stdMat(0x4b8736, 0.92, 0.0);
  const crateMat = stdMat(0xffffff, 0.82, 0.04, woodTex);
  const ironMat = stdMat(0x282934, 0.5, 0.72);
  const flameOrangeMat = new THREE.MeshBasicMaterial({ color: 0xff8b24 });
  const flameCoreMat = new THREE.MeshBasicMaterial({ color: 0xffe478 });
  const towerFlames: THREE.Mesh[] = [];

  // Solid Alley End Wall closing off the far end of the alley + prominent Closed Arched Double Door at the path's end
  addMesh(towerGroup, new THREE.BoxGeometry(17.2, 5.2, 1.1), brickMat, 0, 2.6, -13.15, !isSoftwareGl, true);
  addMesh(towerGroup, new THREE.BoxGeometry(17.5, 0.36, 1.32), ruinStoneMat, 0, 5.32, -13.15);
  // Recessed stone arch frame, threshold step, closed double oak door, iron hinge straps & brass rings
  addMesh(towerGroup, new THREE.BoxGeometry(3.4, 4.1, 0.42), ruinStoneMat, 0, 2.05, -12.66, !isSoftwareGl, true);
  addMesh(towerGroup, new THREE.BoxGeometry(3.0, 0.14, 0.9), stdMat(0x9d9484, 0.88), 0, 0.07, -12.35, false, true);
  addMesh(towerGroup, new THREE.BoxGeometry(2.55, 3.55, 0.48), stdMat(0x442a1a, 0.84, 0.06, woodTex), 0, 1.82, -12.62, !isSoftwareGl, true);
  addMesh(towerGroup, new THREE.BoxGeometry(0.08, 3.55, 0.52), ironMat, 0, 1.82, -12.6);
  [0.75, 1.85, 2.95].forEach((hy) => {
    addMesh(towerGroup, new THREE.BoxGeometry(2.45, 0.12, 0.52), ironMat, 0, hy, -12.6);
  });
  [-0.32, 0.32].forEach((kx) => {
    addMesh(towerGroup, new THREE.TorusGeometry(0.11, 0.025, 6, 12), stdMat(0xd6b55a, 0.35, 0.78), kx, 1.55, -12.34);
  });
  addMesh(towerGroup, new THREE.BoxGeometry(3.75, 0.45, 0.62), stdMat(0x6e6860, 0.82, 0.12), 0, 4.18, -12.62);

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
  [-1, 1].forEach((s) => {
    // Continuous inner brick alley wall (inner face at x = ±7.2)
    addMesh(towerGroup, new THREE.BoxGeometry(1.2, 4.4, 25.0), alleyWallMatA, s * 7.8, 2.2, -0.7, !isSoftwareGl, true);
    addMesh(towerGroup, new THREE.BoxGeometry(1.4, 0.34, 25.2), alleyWallMatB, s * 7.8, 4.55, -0.7);
    // Stone buttress pilasters & flickering alley lanterns along both walls
    for (let i = 0; i < 6; i++) {
      const pz = -10.8 + i * 4.2;
      addMesh(towerGroup, new THREE.BoxGeometry(1.45, 4.5, 0.72), alleyWallMatB, s * 7.75, 2.25, pz, !isSoftwareGl, true);
      if (i % 2 === 1) {
        addMesh(towerGroup, new THREE.BoxGeometry(0.32, 0.14, 0.14), ironMat, s * 7.05, 3.05, pz);
        towerFlames.push(
          addMesh(towerGroup, new THREE.ConeGeometry(0.14, 0.36, 6), flameOrangeMat, s * 6.9, 3.22, pz, false, false),
        );
      }
    }
    // Tall timber-framed back-alley houses behind the brick walls so skyline reads like a true town alley
    for (let i = 0; i < 3; i++) {
      const bz = -9.2 + i * 7.8;
      const bh = 6.2 + (i % 2) * 1.4;
      addMesh(towerGroup, new THREE.BoxGeometry(4.4, bh, 6.4), alleyRowMat, s * 10.6, bh / 2, bz, false, true);
      const rf = addMesh(towerGroup, new THREE.ConeGeometry(3.8, 2.4, 4), alleyRoofMat, s * 10.6, bh + 1.15, bz);
      rf.rotation.y = Math.PI / 4;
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
      Math.sin(a) * 4.6,
      2.6 + (i % 5) * 2.5,
      -17.5 + Math.cos(a) * 4.6,
    );
    ivy.scale.set(1, 1.9, 0.4);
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
  const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xffe296 });
  [
    [11, -35, 0],
    [18.5, -28, -0.35],
    [25, -19.5, -0.6],
    [-29, -18, 0.45],
    [23, -41, -0.2],
  ].forEach(([cx, cz, ry], idx) => {
    const cg = new THREE.Group();
    cg.position.set(cx, 0, cz);
    cg.rotation.y = ry;
    addMesh(cg, new THREE.BoxGeometry(3.8, 0.45, 3.2), ruinStoneMat, 0, 0.22, 0, false, true);
    addMesh(cg, new THREE.BoxGeometry(3.6, 2.4, 3.0), idx % 2 ? cottageWallMatA : cottageWallMatB, 0, 1.6, 0, !isSoftwareGl, true);
    const roof = addMesh(cg, new THREE.ConeGeometry(3.2, 2.1, 4), idx % 3 === 0 ? cottageRedRoofMat : thatchRoofMat, 0, 3.75, 0);
    roof.rotation.y = Math.PI / 4;
    addMesh(cg, new THREE.BoxGeometry(0.6, 1.8, 0.6), brickMat, 1.05, 3.7, -0.55);
    addMesh(cg, new THREE.BoxGeometry(0.85, 1.55, 0.16), crateMat, 0, 1.0, 1.52);
    addMesh(cg, new THREE.BoxGeometry(1.5, 0.12, 0.9), crateMat, 0, 0.08, 1.9);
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

  // Spinning Hage Village Windmill on the eastern rise
  const windmillGroup = new THREE.Group();
  windmillGroup.position.set(16.5, 0, -13.5);
  windmillGroup.rotation.y = -0.5;
  addMesh(windmillGroup, new THREE.CylinderGeometry(1.75, 2.35, 7.2, 10), cottageWallMatA, 0, 3.6, 0);
  addMesh(windmillGroup, new THREE.ConeGeometry(2.25, 2.3, 10), thatchRoofMat, 0, 8.2, 0);
  const windmillBlades = new THREE.Group();
  windmillBlades.position.set(0, 6.2, 1.9);
  for (let b = 0; b < 4; b++) {
    const arm = new THREE.Group();
    arm.rotation.z = (b / 4) * Math.PI * 2;
    addMesh(arm, new THREE.BoxGeometry(0.16, 3.4, 0.12), crateMat, 0, 1.7, 0);
    addMesh(arm, new THREE.BoxGeometry(0.95, 2.5, 0.05), stdMat(0xf5ebd6, 0.9), 0.52, 2.0, 0.05);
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
  addMesh(sendOffGroup, new THREE.BoxGeometry(8.5, 4.2, 6.4), churchStone, 0, 2.1, -9, false, true);
  const mainRoof = addMesh(sendOffGroup, new THREE.CylinderGeometry(3.8, 3.8, 9.0, 3), churchRoof, 0, 5.3, -9);
  mainRoof.rotation.z = Math.PI / 2;
  addMesh(sendOffGroup, new THREE.BoxGeometry(1.7, 3.2, 1.7), churchStone, -3.1, 5.6, -9);
  addMesh(sendOffGroup, new THREE.ConeGeometry(1.45, 1.7, 4), churchRoof, -3.1, 8.4, -9).rotation.y = Math.PI / 4;
  addMesh(sendOffGroup, new THREE.BoxGeometry(1.5, 2.4, 0.25), stdMat(0x2f1d13, 0.82, 0.05, woodTex), 0, 1.2, -5.85);
  // Stained rose window & flanking warm church windows
  addMesh(sendOffGroup, new THREE.CircleGeometry(0.68, 16), new THREE.MeshBasicMaterial({ map: stainedGlassTex }), 0, 3.35, -5.76);
  [-2.4, 2.4].forEach((wx) => {
    addMesh(sendOffGroup, new THREE.BoxGeometry(0.85, 1.45, 0.14), warmWinMat, wx, 2.1, -5.78);
  });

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

  // Lower City stone plaza + Grand Cobblestone Boulevard + Cross-streets & Raised Sidewalks
  const plazaBase = addMesh(capitalGroup, new THREE.BoxGeometry(108, 0.04, 108), capitalPaveMat, 0, 0.01, -34, false, true);
  plazaBase.receiveShadow = true;

  const mainBlvd = addMesh(capitalGroup, new THREE.PlaneGeometry(11.6, 56), cobbleRoadMat, 0, 0.072, -10, false, true);
  mainBlvd.rotation.x = -Math.PI / 2;

  [-2, -14].forEach((cz) => {
    const crossRd = addMesh(capitalGroup, new THREE.PlaneGeometry(9.2, 86), cobbleRoadMat, 0, 0.05, cz, false, true);
    crossRd.rotation.x = -Math.PI / 2;
    crossRd.rotation.z = Math.PI / 2;
  });

  [-1, 1].forEach((s) => {
    addMesh(capitalGroup, new THREE.BoxGeometry(2.6, 0.08, 48), capitalPaveMat, s * 7.2, 0.065, -8, false, true);
  });
  // Stone-paved side alleys connecting South Market Cross-Street (z = -2) & North Plaza Street (z = -14)
  [-17.7, 18.2].forEach((ax) => {
    const alleyRd = addMesh(capitalGroup, new THREE.PlaneGeometry(3.4, 34), cobbleRoadMat, ax, 0.048, -6.5, false, true);
    alleyRd.rotation.x = -Math.PI / 2;
  });

  // Two-Story Half-Timbered Townhouses, Guildhalls & Shops lining both sides of the Royal Boulevard & Side Streets
  const capitalBoxes: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];
  const pushCapitalBox = (cx: number, cz: number, w: number, d: number) => {
    capitalBoxes.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
    });
  };

  const timberMats = [
    stdMat(0xffffff, 0.84, 0.03, timberWarmTex),
    stdMat(0xffffff, 0.84, 0.03, timberCreamTex),
    stdMat(0xffffff, 0.84, 0.03, timberSlateTex),
  ];
  const awningColors = [0xc23e3a, 0x2d62ad, 0xd49c32, 0x328c4e, 0x723d98];
  const townSpecs: Array<[number, number, number, number, number, number]> = [
    [-12.2, 7.5, 7.2, 6.2, 6.2, 0],
    [-12.8, -8.5, 7.6, 6.6, 6.4, 1],
    [-12.4, -19.5, 6.8, 5.8, 5.8, 2],
    [-22.6, 6.8, 6.8, 6.8, 6.0, 1],
    [-23.2, -8.8, 7.0, 7.2, 6.2, 0],
    [-31.0, -3.5, 6.8, 6.2, 6.4, 2],
    [12.4, 7.2, 7.2, 6.4, 6.2, 1],
    [13.4, -8.2, 7.4, 6.8, 6.2, 0],
    [12.4, -19.8, 6.8, 5.8, 5.8, 2],
    [22.8, 6.8, 6.8, 6.6, 6.0, 0],
    [23.8, -8.6, 7.0, 7.4, 6.4, 2],
    [31.5, -3.5, 6.8, 6.2, 6.4, 1],
  ];
  townSpecs.forEach(([bx, bz, bw, bh, bd, tIdx], idx) => {
    pushCapitalBox(bx, bz, bw + 0.4, bd + 0.4);
    const tg = new THREE.Group();
    tg.position.set(bx, 0, bz);
    const faceSign = bx < 0 ? 1 : -1;
    // Masonry ground plinth + half-timbered upper floors
    addMesh(tg, new THREE.BoxGeometry(bw + 0.3, 1.35, bd + 0.3), ruinStoneMat, 0, 0.68, 0, false, true);
    addMesh(tg, new THREE.BoxGeometry(bw, bh, bd), timberMats[tIdx], 0, 1.35 + bh / 2, 0, !isSoftwareGl, true);
    // Pitched roof + brick chimney
    const roof = addMesh(
      tg,
      new THREE.ConeGeometry(Math.max(bw, bd) * 0.78, 3.1, 4),
      idx % 2 === 0 ? royalRoofRed : royalRoofBlue,
      0,
      1.35 + bh + 1.55,
      0,
    );
    roof.rotation.y = Math.PI / 4;
    addMesh(tg, new THREE.BoxGeometry(0.85, 2.5, 0.85), brickMat, faceSign * 1.4, 1.35 + bh + 1.9, -bd * 0.25);
    // Wooden storefront door + sloped fabric shop awning + hanging sign
    addMesh(tg, new THREE.BoxGeometry(0.18, 2.0, 1.25), crateMat, faceSign * (bw / 2 + 0.08), 1.0, 0);
    const awn = addMesh(
      tg,
      new THREE.BoxGeometry(1.5, 0.14, 3.6),
      stdMat(awningColors[idx % awningColors.length], 0.8),
      faceSign * (bw / 2 + 0.75),
      2.65,
      0,
    );
    awn.rotation.z = -faceSign * 0.28;
    addMesh(tg, new THREE.BoxGeometry(1.1, 0.12, 0.12), ironMat, faceSign * (bw / 2 + 0.55), 3.3, 1.8);
    addMesh(tg, new THREE.BoxGeometry(0.1, 0.75, 0.9), stdMat(0xe6c14a, 0.45, 0.45), faceSign * (bw / 2 + 0.95), 2.85, 1.8);
    capitalGroup.add(tg);
  });

  // Wooden merchant wagons along the Market Boulevard
  [
    [-7.6, 2.2, 0.14],
    [8.2, -10.8, -0.25],
  ].forEach(([wx, wz, wry]) => {
    pushCapitalBox(wx, wz, 1.85, 3.0);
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

  // Colorful Market Stalls along the cross-plaza (keeping central boulevard clear)
  const stallColors = [0xc23e3a, 0x2d62ad, 0xe2c14e, 0x328c4e, 0x6f3194];
  [-11.8, -8.0, 7.6, 11.4, 15.2].forEach((sx, i) => {
    const sz = i < 2 ? -5.0 : -4.8;
    pushCapitalBox(sx, sz, 3.0, 1.7);
    addMesh(capitalGroup, new THREE.BoxGeometry(2.8, 0.95, 1.4), crateMat, sx, 0.48, sz);
    addMesh(capitalGroup, new THREE.BoxGeometry(3.1, 0.16, 2.1), stdMat(stallColors[i], 0.8), sx, 2.45, sz);
    [-1.3, 1.3].forEach((ox) =>
      [-0.7, 0.7].forEach((oz) => {
        addMesh(capitalGroup, new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), trunkMat, sx + ox, 1.2, sz + oz);
      }),
    );
    addMesh(capitalGroup, new THREE.BoxGeometry(0.65, 0.35, 0.55), stdMat(stallColors[(i + 2) % 5], 0.85), sx - 0.65, 1.12, sz + 0.12);
    addMesh(capitalGroup, new THREE.CylinderGeometry(0.28, 0.28, 0.55, 8), crateMat, sx + 0.7, 1.22, sz + 0.1);
  });

  // Royal Capital Plaza Fountain + Wrought-Iron Street Lanterns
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

  [-1, 1].forEach((s) => {
    [4, -3, -10, -18].forEach((lz) => {
      addMesh(capitalGroup, new THREE.CylinderGeometry(0.08, 0.12, 3.1, 6), ironMat, s * 6.4, 1.55, lz);
      addMesh(capitalGroup, new THREE.BoxGeometry(0.42, 0.52, 0.42), warmWinMat, s * 6.4, 3.25, lz);
    });
  });

  // Fortified Inner Kingdom Wall & Grand Gatehouse (z = -24) + Animated Clover Banners
  const capitalBanners: THREE.Mesh[] = [];
  [-1, 1].forEach((s) => {
    addMesh(capitalGroup, new THREE.BoxGeometry(42, 9.2, 2.8), capitalStoneMat, s * 27, 4.6, -24);
    for (let m = 0; m < 8; m++) {
      addMesh(capitalGroup, new THREE.BoxGeometry(2.2, 1.4, 3.0), capitalStoneMat, s * (10 + m * 4.5), 9.9, -24);
    }
    // Flanking Gatehouse Towers
    addMesh(capitalGroup, new THREE.CylinderGeometry(2.3, 2.55, 13.8, 12), capitalStoneMat, s * 6.2, 6.9, -24);
    addMesh(capitalGroup, new THREE.ConeGeometry(3.2, 4.4, 12), royalRoofRed, s * 6.2, 16.0, -24);
    // Watchtowers on outer walls
    addMesh(capitalGroup, new THREE.CylinderGeometry(2.1, 2.3, 12.6, 10), capitalStoneMat, s * 28, 6.3, -24);
    addMesh(capitalGroup, new THREE.ConeGeometry(2.8, 3.8, 10), royalRoofBlue, s * 28, 14.5, -24);
    // Gatehouse Banners
    const gBan = addMesh(capitalGroup, new THREE.BoxGeometry(1.4, 4.4, 0.12), stdMat(s > 0 ? 0xc03a3a : 0x2a5fa8, 0.8), s * 3.8, 5.4, -22.5);
    capitalBanners.push(gBan);
  });
  addMesh(capitalGroup, new THREE.BoxGeometry(10.8, 2.8, 3.0), capitalStoneMat, 0, 8.8, -24);
  addMesh(capitalGroup, new THREE.BoxGeometry(3.6, 0.75, 3.2), stdMat(0xdcb452, 0.42, 0.58), 0, 8.8, -24);

  // Elevated Noble Terrace (z = -31..-56, y = 4.2) with Grand Central Staircase & Noble Estates
  addMesh(capitalGroup, new THREE.BoxGeometry(92, 4.2, 26), capitalStoneMat, 0, 2.1, -44);
  for (let st = 0; st < 8; st++) {
    addMesh(capitalGroup, new THREE.BoxGeometry(11.6, 0.55, 6.5 - st * 0.7), capitalPaveMat, 0, 0.28 + st * 0.52, -30.5 + st * 0.35);
  }
  [-1, 1].forEach((s) => {
    // Colonnaded Noble Manor Houses on the Upper Terrace
    const nx = s * 17.5;
    addMesh(capitalGroup, new THREE.BoxGeometry(13.5, 6.8, 9.5), castleWhiteMat, nx, 4.2 + 3.4, -40);
    addMesh(capitalGroup, new THREE.ConeGeometry(8.8, 3.8, 4), s > 0 ? royalRoofBlue : royalRoofRed, nx, 4.2 + 8.7, -40).rotation.y = Math.PI / 4;
    for (let c = -2; c <= 2; c++) {
      addMesh(capitalGroup, new THREE.CylinderGeometry(0.28, 0.34, 6.2, 8), castleWhiteMat, nx + c * 2.6, 4.2 + 3.1, -34.8);
    }
    // Formal noble cypresses & secondary manor wings
    addMesh(capitalGroup, new THREE.BoxGeometry(9.2, 5.4, 8.2), timberMats[1], s * 31.5, 4.2 + 2.7, -43);
    addMesh(capitalGroup, new THREE.ConeGeometry(6.6, 3.2, 4), royalRoofRed, s * 31.5, 4.2 + 7.0, -43).rotation.y = Math.PI / 4;
    [-33.5, -47.5].forEach((tz) => {
      addMesh(capitalGroup, new THREE.CylinderGeometry(0.18, 0.24, 1.6, 6), trunkMat, s * 8.2, 4.2 + 0.8, tz);
      addMesh(capitalGroup, new THREE.ConeGeometry(1.1, 4.6, 7), stdMat(0x2d6634, 0.9), s * 8.2, 4.2 + 3.6, tz);
    });
  });

  // Monumental Clover Castle Keep (z = -68, rising to y = 38)
  addMesh(capitalGroup, new THREE.BoxGeometry(28, 13, 18), castleWhiteMat, 0, 6.5, -68);
  addMesh(capitalGroup, new THREE.CylinderGeometry(4.8, 5.8, 28, 16), castleWhiteMat, 0, 14, -68);
  addMesh(capitalGroup, new THREE.ConeGeometry(5.6, 9.2, 16), royalRoofRed, 0, 32.6, -68);
  addMesh(capitalGroup, new THREE.CylinderGeometry(0.22, 0.3, 3.4, 8), stdMat(0xe6c14a, 0.35, 0.72), 0, 38.2, -68);
  addMesh(capitalGroup, new THREE.CircleGeometry(2.4, 24), new THREE.MeshBasicMaterial({ map: stainedGlassTex }), 0, 13.5, -58.9);
  addMesh(capitalGroup, new THREE.TorusGeometry(2.55, 0.24, 8, 24), stdMat(0xe6c14a, 0.38, 0.65), 0, 13.5, -58.85);
  [-1, 1].forEach((s) => {
    addMesh(capitalGroup, new THREE.CylinderGeometry(2.8, 3.2, 22, 12), castleWhiteMat, s * 11.2, 11, -66);
    addMesh(capitalGroup, new THREE.ConeGeometry(3.6, 6.8, 12), royalRoofBlue, s * 11.2, 25.4, -66);
    addMesh(capitalGroup, new THREE.CylinderGeometry(2.0, 2.3, 17, 10), castleWhiteMat, s * 16.5, 8.5, -69);
    addMesh(capitalGroup, new THREE.ConeGeometry(2.6, 5.2, 10), royalRoofRed, s * 16.5, 19.6, -69);
    const cBan = addMesh(capitalGroup, new THREE.BoxGeometry(2.0, 6.0, 0.14), stdMat(0xd6b55a, 0.5, 0.4), s * 6.5, 11.2, -58.8);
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
      name: 'fiona',
      role: 'Capital Resident',
      lines: ['Did you check out the side alleys too? The whole city comes alive before the Knights Exam!'],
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
    { x: -4.2, z: -21.2, yaw: 0.35, patrol: false, name: 'Sir Rowan', lines: ['Step straight through the glowing golden portal inside the Gatehouse to enter the Colosseum!'] },
    { x: 4.2, z: -21.2, yaw: -0.35, patrol: false, name: 'Dame Iris', lines: ['Keep your grimoire at your side, examinee. The Magic Knights Entrance Exam is inside!'] },
    { x: -4.2, z: -26.5, yaw: 0.2, patrol: false, name: 'Gate Captain', lines: ['Only examinees and squad scouts beyond this gate. Good luck in the arena!'] },
    { x: 4.2, z: -26.5, yaw: -0.2, patrol: false, name: 'Royal Sentry', lines: ['Clover Castle stands proud behind us. Earn your robe today!'] },
    { x: -5.4, z: -16.5, yaw: 0.4, patrol: true, name: 'Patrol Knight', lines: ['Keeping the Royal Capital streets safe for Exam Day! Enjoy the city before heading North.'] },
    { x: 5.4, z: -16.5, yaw: -0.4, patrol: true, name: 'Patrol Knight', lines: ['Need directions? Follow the glowing golden arrows straight North to the Colosseum!'] },
  ].forEach((k, idx) => {
    addCitizen({
      kind: 'guard',
      name: k.name,
      role: 'Magic Knight Guard',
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
  updateCapitalCitizens(0, 0);

  const resolveCapitalCollision = (worldX: number, worldZ: number, radius = 0.68): { x: number; z: number } => {
    let x = THREE.MathUtils.clamp(worldX, -27.2, 27.6);
    let z = THREE.MathUtils.clamp(worldZ, -25.0, 11.2);
    // Keep Inner Kingdom Wall solid except through the Colosseum Gatehouse portal (x in [-3.4, +3.4])
    if (z < -22.2 && Math.abs(x) >= 3.3) {
      z = -22.2;
    }
    // Resolve AABB collisions against townhouses, market stalls, and wagons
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
    // Smooth push-out around the Stone Plaza Fountain at (7.8, -15.5)
    const fdx = x - 7.8;
    const fdz = z - -15.5;
    const fDist = Math.hypot(fdx, fdz);
    if (fDist < 3.1 && fDist > 0.001) {
      x = 7.8 + (fdx / fDist) * 3.1;
      z = -15.5 + (fdz / fDist) * 3.1;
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
  [4.5, -5.5, -15.5].forEach((cz) => {
    const chev = addMesh(capitalGroup, new THREE.ConeGeometry(0.55, 1.05, 3), chevMat, 0, 0.16, cz, false, false);
    chev.rotation.x = -Math.PI / 2;
    chev.scale.set(1.2, 1.1, 0.12);
    capitalChevrons.push(chev);
  });

  // Roadside Royal Signpost pointing North to the Entrance Exam Colosseum
  const signPost = new THREE.Group();
  signPost.position.set(-4.8, 0, 5.2);
  addMesh(signPost, new THREE.CylinderGeometry(0.09, 0.11, 2.4, 6), trunkMat, 0, 1.2, 0);
  addMesh(signPost, new THREE.BoxGeometry(1.4, 0.44, 0.14), stdMat(0x5c361d, 0.85), 0.35, 2.05, 0);
  addMesh(signPost, new THREE.ConeGeometry(0.28, 0.46, 3), stdMat(0xe4ba59, 0.4, 0.6), 1.12, 2.05, 0).rotation.z = -Math.PI / 2;
  capitalGroup.add(signPost);

  // Glowing Colosseum Entrance Portal Archway Beacon at the Inner Gatehouse (z = -24.0)
  const colosseumBeaconRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.6, 0.18, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0xe4ba59, transparent: true, opacity: 0.9 }),
  );
  colosseumBeaconRing.position.set(0, 2.75, -24.0);
  capitalGroup.add(colosseumBeaconRing);
  const colosseumPortalCore = new THREE.Mesh(
    new THREE.CircleGeometry(2.45, 28),
    new THREE.MeshBasicMaterial({
      color: 0xe62e49,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  colosseumPortalCore.position.set(0, 2.75, -24.05);
  capitalGroup.add(colosseumPortalCore);
  const colosseumGroundSeal = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 32),
    new THREE.MeshBasicMaterial({
      map: createMagicCircleTexture('#e4ba59', '#e62e49', 'bronze', anisotropy),
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  colosseumGroundSeal.rotation.x = -Math.PI / 2;
  colosseumGroundSeal.position.set(0, 0.14, -24.0);
  capitalGroup.add(colosseumGroundSeal);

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

  const setScene = (name: SceneName, hageMode: HageMode | boolean = 'towerExterior') => {
    const mode: HageMode =
      hageMode === true ? 'towerExterior' : hageMode === false ? 'church' : hageMode;
    const isHageInterior = name === 'hage' && mode === 'towerInterior';
    const isChurchInterior = name === 'hage' && mode === 'churchInterior';
    const isFlashback = name === 'hage' && mode === 'flashback';

    mountainsGroup.visible = name !== 'colo' && !isHageInterior && !isChurchInterior;
    hageGroup.visible = name === 'hage' && !isHageInterior && !isChurchInterior && !isFlashback;
    sendOffGroup.visible = name === 'hage' && mode === 'church';
    churchInteriorGroup.visible = isChurchInterior;
    towerGroup.visible = name === 'hage' && mode === 'towerExterior';
    towerInteriorGroup.visible = isHageInterior;
    flashbackGroup.visible = isFlashback;
    wildGroup.visible = name === 'wild';
    capitalGroup.visible = name === 'capital';
    coloGroup.visible = name === 'colo';
    cloudsGroup.visible = name !== 'wild' && !isHageInterior && !isChurchInterior;
    sunDisc.visible = name !== 'wild' && !isHageInterior && !isChurchInterior && !isFlashback;
    halo.visible = name !== 'wild' && !isHageInterior && !isChurchInterior && !isFlashback;
    sunRays.forEach((r) => (r.visible = name !== 'wild' && !isHageInterior && !isChurchInterior && !isFlashback));
    churchTableLight.intensity = isChurchInterior ? 2.6 : 0;

    const groundTint: Record<SceneName, number> = {
      hage: isHageInterior ? 0x6f675b : isChurchInterior ? 0x5d432e : isFlashback ? 0xdce5f0 : 0xffffff,
      wild: 0x5c7d52,
      capital: 0xb6a890,
      colo: 0xc2b294,
    };
    groundMat.color.setHex(groundTint[name]);
    groundMat.map = (name === 'hage' && !isHageInterior && !isChurchInterior && !isFlashback) || name === 'wild' ? grassTex : null;
    groundMat.needsUpdate = true;
    campLight.intensity = name === 'wild' ? 3.2 : 0;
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
    updateWorld,
    showWorldTree,
    hideWorldTree,
  };
}
