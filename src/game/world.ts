import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createBookshelfTexture,
  createBrickWallTexture,
  createCobbleRoadTexture,
  createColosseumFloorTexture,
  createDirtRoadTexture,
  createDungeonFloorTexture,
  createDungeonWallTexture,
  createGrassTexture,
  createLeadedWindowTexture,
  createMagicCircleTexture,
  createRadialGlowTexture,
  createRoofTileTexture,
  createRoseWindowTexture,
  createSaussySquareTexture,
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
  seaDragonDome: THREE.Group;
  saussyMistGroup: THREE.Group;
  heathIceSpireGroup: THREE.Group;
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
  buildings: Record<string, THREE.Group>;
}

export function buildWorld(
  scene: THREE.Scene,
  anisotropy: number,
  isSoftwareGl: boolean,
): WorldHandles {
  const buildings: Record<string, THREE.Group> = {};
  const grassTex = createGrassTexture(anisotropy);
  const courtyardTex = createStoneCourtyardTexture(anisotropy, '#d2c29d', '#8e7d61', 5);
  const coloFloorTex = createColosseumFloorTexture(anisotropy);
  const saussySquareTex = createSaussySquareTexture(anisotropy);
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
  const roseWindowTex = createRoseWindowTexture(anisotropy);
  const leadedAmberTex = createLeadedWindowTexture(anisotropy, '#ffda78');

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

  // Multi-part Alpine Mountain Ranges (layered primary peaks, flanking buttress ridges, rocky foothills,
  // and jagged snow-draped summits merged per material so the entire horizon stays only a few draw calls)
  const mountainsGroup = new THREE.Group();
  scene.add(mountainsGroup);
  const mountainRng = (seed: number) => {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const buildMountainMassif = (
    parts: Map<THREE.Material, THREE.BufferGeometry[]>,
    rockMat: THREE.Material,
    shadeMat: THREE.Material,
    snowMat: THREE.Material,
    cx: number,
    cz: number,
    baseR: number,
    height: number,
    seed: number,
    withSnow: boolean,
  ) => {
    const put = (mat: THREE.Material, g: THREE.BufferGeometry) => {
      const list = parts.get(mat);
      if (list) list.push(g);
      else parts.set(mat, [g]);
    };
    const warpCone = (r: number, h: number, segs: number, amp: number, s: number) => {
      const g = new THREE.ConeGeometry(r, h, segs, 3);
      const pos = g.attributes.position;
      for (let vi = 0; vi < pos.count; vi++) {
        const vx = pos.getX(vi);
        const vy = pos.getY(vi);
        const vz = pos.getZ(vi);
        const frac = (vy + h / 2) / h; // 0 bottom -> 1 peak
        if (frac > 0.02 && frac < 0.98) {
          const ang = Math.atan2(vz, vx);
          const ridge = 1 + (Math.sin(ang * 3 + s * 4.2) * 0.16 + (mountainRng(s + vi * 0.37) - 0.5) * amp) * (1 - frac * 0.5);
          pos.setX(vi, vx * ridge + Math.sin(s * 2.1) * frac * r * 0.08);
          pos.setZ(vi, vz * ridge + Math.cos(s * 1.7) * frac * r * 0.08);
        }
      }
      g.computeVertexNormals();
      return g;
    };
    // Primary summit crag
    const mainG = warpCone(baseR, height, 9, 0.28, seed);
    mainG.rotateY(mountainRng(seed + 1) * Math.PI * 2);
    mainG.translate(cx, height * 0.5 - 1.5, cz);
    put(rockMat, mainG);

    // 2 flanking buttress ridges creating a layered jagged silhouette
    [-1, 1].forEach((side, si) => {
      const sr = baseR * (0.58 + mountainRng(seed + 3 + si) * 0.2);
      const sh = height * (0.56 + mountainRng(seed + 5 + si) * 0.22);
      const subG = warpCone(sr, sh, 7, 0.25, seed + 11 + si * 7);
      subG.rotateY(mountainRng(seed + 9 + si) * Math.PI * 2);
      subG.translate(
        cx + side * baseR * (0.58 + mountainRng(seed + 13 + si) * 0.24),
        sh * 0.5 - 1.8,
        cz + (mountainRng(seed + 17 + si) - 0.5) * baseR * 0.55,
      );
      put(side < 0 ? shadeMat : rockMat, subG);
    });

    // Broad dark rocky foothill / scree apron grounding the peak
    const footG = new THREE.CylinderGeometry(baseR * 0.72, baseR * 1.38, height * 0.26, 8);
    footG.rotateY(mountainRng(seed + 23) * Math.PI);
    footG.translate(cx, height * 0.1 - 1.5, cz + baseR * 0.14);
    put(shadeMat, footG);

    // Jagged snowcap drifting over the upper summit ridge
    if (withSnow) {
      const capH = height * 0.34;
      const capR = baseR * 0.36;
      const capG = warpCone(capR, capH, 9, 0.24, seed + 31);
      // Slight scalloped droop around the snowline
      const cp = capG.attributes.position;
      for (let vi = 0; vi < cp.count; vi++) {
        if (cp.getY(vi) < -capH * 0.42) {
          const ang = Math.atan2(cp.getZ(vi), cp.getX(vi));
          cp.setY(vi, cp.getY(vi) - Math.abs(Math.sin(ang * 3 + seed)) * capH * 0.2);
        }
      }
      capG.computeVertexNormals();
      capG.rotateY(mountainRng(seed + 1) * Math.PI * 2);
      capG.translate(cx, height - capH * 0.5 - 1.32, cz);
      put(snowMat, capG);
    }
  };
  const mountainRanges: Array<[number, number, number, number, number, boolean]> = [
    [-86, 0x5c7696, 0x455b78, 0xcad8e8, 24, false],
    [-108, 0x6f89a8, 0x556f8e, 0xdce8f4, 34, true],
    [-132, 0x86a0bc, 0x6a83a1, 0xedf4fb, 46, true],
  ];
  mountainRanges.forEach(([z, col, shadeCol, snowCol, h, hasSnow], layer) => {
    const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const rockMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.94, metalness: 0.02, flatShading: true });
    const shadeMat = new THREE.MeshStandardMaterial({ color: shadeCol, roughness: 0.96, metalness: 0.02, flatShading: true });
    const snowMat = new THREE.MeshStandardMaterial({ color: snowCol, roughness: 0.82, metalness: 0.04, flatShading: true });
    for (let i = -7; i <= 7; i++) {
      const seed = layer * 100 + (i + 20) * 13.7;
      const mx = i * (18 + layer * 6) + layer * 5 + (mountainRng(seed + 2) - 0.5) * 6;
      // Gently arc outer peaks inward to wrap the horizon
      const mz = z + Math.abs(i) * Math.abs(i) * 0.55;
      const mh = h * (0.85 + mountainRng(seed + 4) * 0.48);
      const mr = (13 + layer * 4.5) * (0.88 + mountainRng(seed + 6) * 0.28);
      buildMountainMassif(parts, rockMat, shadeMat, snowMat, mx, mz, mr, mh, seed, hasSnow && (i % 2 === 0 || layer === 2));
    }
    parts.forEach((geos, mat) => {
      const merged = mergeParts(geos);
      addMesh(mountainsGroup, merged, mat, 0, 0, 0, false, false);
    });
  });

  // Shared multi-layered flame builder + soft glow sprite + multi-tier pine & foliage helpers
  const flameDeepMat = new THREE.MeshBasicMaterial({ color: 0xe63d17 });
  const flameGlowTex = createRadialGlowTexture('rgba(255,190,90,0.82)', 'rgba(255,80,20,0)');
  interface LayeredFlameEntry {
    group: THREE.Group;
    tongues: THREE.Mesh[];
    phase: number;
    amp: number;
    scene: SceneName;
    glow?: THREE.Sprite;
  }
  const layeredFlames: LayeredFlameEntry[] = [];
  const createLayeredFlame = (
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    scale = 1,
    sceneTag: SceneName,
    withGlow = true,
    amp = 0.24,
  ) => {
    const fg = new THREE.Group();
    fg.position.set(x, y, z);
    const tongues: THREE.Mesh[] = [];
    const mkTongue = (r: number, h: number, mat: THREE.Material, ox: number, oz: number, tiltX: number, tiltZ: number) => {
      const geo = new THREE.ConeGeometry(r, h, 7);
      geo.translate(0, h * 0.46, 0);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(ox, 0, oz);
      m.rotation.set(tiltX, 0, tiltZ);
      m.castShadow = false;
      m.receiveShadow = false;
      fg.add(m);
      tongues.push(m);
      return m;
    };
    // 3 staggered deep crimson-orange outer licking tongues
    const outerMain = mkTongue(0.28 * scale, 0.78 * scale, flameDeepMat, 0, 0, 0.04, -0.05);
    mkTongue(0.19 * scale, 0.58 * scale, flameDeepMat, -0.14 * scale, 0.06 * scale, 0.14, 0.24);
    mkTongue(0.18 * scale, 0.54 * scale, flameDeepMat, 0.14 * scale, -0.05 * scale, -0.12, -0.22);
    // 2 overlapping bright orange-amber mid tongues
    mkTongue(0.22 * scale, 0.66 * scale, flameOrangeMat, 0.03 * scale, 0.03 * scale, -0.06, 0.1);
    mkTongue(0.14 * scale, 0.46 * scale, flameOrangeMat, -0.08 * scale, -0.06 * scale, 0.1, -0.16);
    // Hot yellow-white incandescent inner core tongue
    const core = mkTongue(0.14 * scale, 0.42 * scale, flameCoreMat, 0, 0, 0, 0);
    let glow: THREE.Sprite | undefined;
    if (withGlow) {
      glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: flameGlowTex,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      glow.position.set(0, 0.34 * scale, 0);
      glow.scale.setScalar(1.55 * scale);
      fg.add(glow);
    }
    parent.add(fg);
    const entry: LayeredFlameEntry = {
      group: fg,
      tongues,
      phase: (x * 1.37 + z * 2.19 + y * 0.73) % 6.28,
      amp,
      scene: sceneTag,
      glow,
    };
    layeredFlames.push(entry);
    return { group: fg, outerMain, core };
  };

  // Multi-part tiered pine tree geometry factory (roots + tapered trunk, 5 scalloped drooping bough tiers, optional snow caps)
  const makePineGeos = (trunkH = 2.4, rBase = 1.65, tiers = 5, withSnow = false) => {
    const tParts: THREE.BufferGeometry[] = [];
    const cParts: THREE.BufferGeometry[] = [];
    const sParts: THREE.BufferGeometry[] = [];
    const bole = new THREE.CylinderGeometry(0.15, 0.32, trunkH, 8);
    bole.translate(0, trunkH * 0.5, 0);
    tParts.push(bole);
    // 3 flared surface roots anchoring the trunk into the ground
    for (let r = 0; r < 3; r++) {
      const ra = (r / 3) * Math.PI * 2 + 0.4;
      const root = new THREE.ConeGeometry(0.18, 0.85, 5);
      root.rotateZ(Math.PI * 0.36);
      root.rotateY(ra);
      root.translate(Math.cos(ra) * 0.34, 0.16, -Math.sin(ra) * 0.34);
      tParts.push(root);
    }
    // Stacked drooping bough skirts with alternating scalloped twist for natural pine silhouette
    const startY = trunkH * 0.62;
    const stepY = (rBase * 2.55) / tiers;
    for (let t = 0; t < tiers; t++) {
      const frac = t / (tiers - 1);
      const tr = rBase * (1 - frac * 0.68);
      const th = stepY * (1.68 - frac * 0.25);
      const cy = startY + t * stepY * 0.86;
      const segs = 9;
      const bough = new THREE.ConeGeometry(tr, th, segs, 1);
      const pos = bough.attributes.position;
      for (let vi = 0; vi < pos.count; vi++) {
        if (pos.getY(vi) < -th * 0.4) {
          const ang = Math.atan2(pos.getZ(vi), pos.getX(vi));
          const flare = 1 + (vi % 2 === 0 ? 0.12 : -0.06) + Math.sin(ang * 4 + t) * 0.08;
          pos.setX(vi, pos.getX(vi) * flare);
          pos.setZ(vi, pos.getZ(vi) * flare);
          pos.setY(vi, pos.getY(vi) - Math.abs(Math.sin(ang * 4.5 + t)) * th * 0.14);
        }
      }
      bough.computeVertexNormals();
      bough.rotateY(t * 0.55);
      bough.translate(0, cy + th * 0.4, 0);
      cParts.push(bough);
      if (withSnow) {
        const cap = new THREE.ConeGeometry(tr * 0.78, th * 0.48, segs, 1);
        cap.rotateY(t * 0.55 + 0.12);
        cap.translate(0, cy + th * 0.66, 0);
        sParts.push(cap);
      }
    }
    return {
      trunkGeo: mergeParts(tParts),
      canopyGeo: mergeParts(cParts),
      snowGeo: withSnow ? mergeParts(sParts) : null,
    };
  };

  // Reusable multi-part ground relief helpers (organic sculpted mounds, tufts, ferns, outcrops & mossy logs)
  const makeSculptedMound = (rx: number, h: number, rz: number, seed: number, segsW = 12, segsH = 6): THREE.BufferGeometry => {
    const geo = new THREE.SphereGeometry(1, segsW, segsH, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const ang = Math.atan2(vz, vx);
      const ridge =
        1 +
        Math.sin(ang * 3 + seed) * 0.14 +
        Math.cos(ang * 5 - seed * 1.4) * 0.08 +
        Math.sin(vx * 3.1 + vz * 2.7 + seed) * 0.06;
      const topRipple = vy > 0.15 ? 1 + Math.sin(vx * 4.2 + seed) * Math.cos(vz * 4.1 - seed) * 0.12 : 1;
      pos.setXYZ(i, vx * rx * ridge, Math.max(-0.08, vy * h * topRipple), vz * rz * ridge);
    }
    geo.computeVertexNormals();
    return geo;
  };

  const makeGrassTuftGeo = (): THREE.BufferGeometry => {
    const blades: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.3;
      const bh = i === 0 ? 0.54 : 0.38 + (i % 2) * 0.1;
      const b = new THREE.ConeGeometry(0.055, bh, 3);
      b.translate(0, bh * 0.5, 0);
      b.rotateZ(i === 0 ? 0.08 : 0.36);
      b.rotateY(a);
      b.translate(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07);
      blades.push(b);
    }
    return mergeParts(blades);
  };

  const makeFernRosetteGeo = (): THREE.BufferGeometry => {
    const fronds: THREE.BufferGeometry[] = [];
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const f = new THREE.ConeGeometry(0.18, 0.72 + (i % 2) * 0.16, 4);
      f.scale(1.0, 1.0, 0.28);
      f.translate(0, 0.34, 0);
      f.rotateZ(1.08 + (i % 2) * 0.14);
      f.rotateY(a);
      f.translate(Math.cos(a) * 0.06, 0.08, Math.sin(a) * 0.06);
      fronds.push(f);
    }
    return mergeParts(fronds);
  };

  const addGroundLog = (
    parent: THREE.Group,
    x: number,
    z: number,
    yaw: number,
    len: number,
    rad: number,
    woodMat: THREE.Material,
    mossMatLocal: THREE.Material,
    withCap = true,
  ) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    const logBody = addMesh(g, new THREE.CylinderGeometry(rad * 0.86, rad, len, 8), woodMat, 0, rad * 0.76, 0, !isSoftwareGl, true);
    logBody.rotation.z = Math.PI / 2;
    const stub = addMesh(g, new THREE.CylinderGeometry(rad * 0.22, rad * 0.36, len * 0.28, 6), woodMat, len * 0.2, rad * 1.15, rad * 0.38);
    stub.rotation.set(0.55, 0.2, -0.42);
    // Moss cushions resting along the upper curved bark
    [-0.28, 0.06, 0.32].forEach((frac, idx) => {
      const mc = addMesh(g, makeSculptedMound(rad * 1.1, rad * 0.42, rad * 0.82, x + idx * 1.7, 8, 4), mossMatLocal, len * frac, rad * 1.32, 0);
      mc.scale.set(1.0, 0.85, 0.9);
    });
    if (withCap) {
      // Cluster of small shelf mushrooms on the shadowed bark side
      [0.12, 0.24].forEach((off, mi) => {
        const cap = addMesh(g, new THREE.CylinderGeometry(rad * 0.34, rad * 0.14, 0.07, 7), stdMat(0xcbb384, 0.82), -len * off, rad * 0.9 + mi * 0.08, rad * 0.82);
        cap.rotation.x = 0.2;
      });
    }
    parent.add(g);
  };

  const addStoneOutcrop = (
    parent: THREE.Group,
    x: number,
    z: number,
    scale: number,
    matA: THREE.Material,
    matB: THREE.Material,
    capMat: THREE.Material | null,
    seed: number,
  ) => {
    const rockPartsA: THREE.BufferGeometry[] = [];
    const rockPartsB: THREE.BufferGeometry[] = [];
    const capParts: THREE.BufferGeometry[] = [];
    const main = new THREE.DodecahedronGeometry(0.95 * scale, 1);
    main.scale(1.25, 0.62, 0.98);
    main.rotateY(seed);
    main.translate(0, 0.28 * scale, 0);
    rockPartsA.push(main);

    const side1 = new THREE.DodecahedronGeometry(0.62 * scale, 0);
    side1.scale(1.15, 0.56, 0.92);
    side1.rotateY(seed + 1.1);
    side1.translate(0.78 * scale, 0.18 * scale, 0.35 * scale);
    rockPartsB.push(side1);

    const side2 = new THREE.DodecahedronGeometry(0.48 * scale, 0);
    side2.scale(1.1, 0.48, 0.95);
    side2.rotateZ(0.2);
    side2.translate(-0.74 * scale, 0.14 * scale, -0.24 * scale);
    rockPartsB.push(side2);

    const peb = new THREE.DodecahedronGeometry(0.24 * scale, 0);
    peb.scale(1.2, 0.52, 1.0);
    peb.translate(0.22 * scale, 0.08 * scale, -0.78 * scale);
    rockPartsA.push(peb);

    const g = new THREE.Group();
    g.position.set(x, 0, z);
    addMesh(g, mergeParts(rockPartsA), matA, 0, 0, 0, !isSoftwareGl, true);
    addMesh(g, mergeParts(rockPartsB), matB, 0, 0, 0, false, true);
    if (capMat) {
      const c1 = makeSculptedMound(0.86 * scale, 0.22 * scale, 0.68 * scale, seed + 0.4, 8, 4);
      c1.translate(0, 0.72 * scale, 0);
      capParts.push(c1);
      const c2 = makeSculptedMound(0.46 * scale, 0.14 * scale, 0.38 * scale, seed + 2.2, 7, 3);
      c2.translate(0.78 * scale, 0.42 * scale, 0.35 * scale);
      capParts.push(c2);
      addMesh(g, mergeParts(capParts), capMat, 0, 0, 0, false, true);
    }
    parent.add(g);
  };

  // ========== 1. HAGE VILLAGE & GRIMOIRE TOWER ==========
  const hageGroup = new THREE.Group();
  const towerGroup = new THREE.Group();
  buildings.grimoire_tower = towerGroup;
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
  const towerStainedMat = new THREE.MeshBasicMaterial({ map: stainedGlassTex });
  [10, 17, 24, 31].forEach((wy) => {
    const wg = new THREE.Group();
    wg.position.set(0, wy, -13.9);
    // Pointed Gothic tower lancet: dark recessed cavity, voussoir arch, apex keystone, leaded stained glass,
    // mullions, transom, iron saddle bars, oculus ring, sloped sill & twin corbels
    const hw = 0.62;
    const sh = 1.05;
    const ap = 1.82;
    const archS = new THREE.Shape();
    archS.moveTo(-hw, -1.42);
    archS.lineTo(hw, -1.42);
    archS.lineTo(hw, sh);
    archS.quadraticCurveTo(hw * 0.94, ap - 0.34, 0, ap);
    archS.quadraticCurveTo(-hw * 0.94, ap - 0.34, -hw, sh);
    archS.closePath();
    const recGeo = new THREE.ExtrudeGeometry(archS, { depth: 0.24, bevelEnabled: false });
    addMesh(wg, recGeo, stdMat(0x18141f, 0.95), 0, 0, -0.14, false, false);

    const glassGeo = new THREE.ShapeGeometry(archS, 14);
    const gPos = glassGeo.attributes.position as THREE.BufferAttribute;
    const gUv = glassGeo.attributes.uv as THREE.BufferAttribute;
    for (let vi = 0; vi < gPos.count; vi++) {
      gUv.setXY(vi, (gPos.getX(vi) + hw) / (hw * 2), (gPos.getY(vi) + 1.42) / (ap + 1.42));
    }
    gUv.needsUpdate = true;
    addMesh(wg, glassGeo, towerStainedMat, 0, 0, 0.11, false, false);

    // Outer chamfered stone surround & hood-moulding
    const outerS = new THREE.Shape();
    outerS.moveTo(-hw - 0.22, -1.48);
    outerS.lineTo(hw + 0.22, -1.48);
    outerS.lineTo(hw + 0.22, sh);
    outerS.quadraticCurveTo((hw + 0.22) * 0.96, ap + 0.08, 0, ap + 0.32);
    outerS.quadraticCurveTo(-(hw + 0.22) * 0.96, ap + 0.08, -hw - 0.22, sh);
    outerS.closePath();
    const innerHole = new THREE.Path(archS.getPoints(16));
    outerS.holes.push(innerHole);
    addMesh(wg, new THREE.ExtrudeGeometry(outerS, { depth: 0.34, bevelEnabled: false }), towerTrimMat, 0, 0, -0.12);
    // Apex keystone & label stops
    addMesh(wg, new THREE.BoxGeometry(0.32, 0.42, 0.38), towerTrimMat, 0, ap + 0.16, 0.1);
    [-hw - 0.26, hw + 0.26].forEach((lx) => addMesh(wg, new THREE.BoxGeometry(0.22, 0.2, 0.36), towerTrimMat, lx, sh, 0.1));
    // Slender stone mullion, transom, iron saddle bars & upper oculus tracery
    addMesh(wg, new THREE.BoxGeometry(0.08, 2.72, 0.12), towerTrimMat, 0, -0.05, 0.14);
    addMesh(wg, new THREE.BoxGeometry(hw * 1.98, 0.08, 0.12), towerTrimMat, 0, 0.22, 0.14);
    [-0.78, -0.32, 0.72].forEach((by) => addMesh(wg, new THREE.BoxGeometry(hw * 1.96, 0.035, 0.05), stdMat(0x22202a, 0.6), 0, by, 0.13, false, false));
    addMesh(wg, new THREE.TorusGeometry(0.24, 0.045, 6, 16), towerTrimMat, 0, 1.12, 0.14);
    // Sloped projecting stone sill + twin corbels
    const sill = addMesh(wg, new THREE.BoxGeometry(hw * 2 + 0.66, 0.22, 0.56), towerTrimMat, 0, -1.56, 0.12);
    sill.rotation.x = 0.08;
    [-hw + 0.06, hw - 0.06].forEach((cx) => addMesh(wg, new THREE.BoxGeometry(0.22, 0.32, 0.38), towerTrimMat, cx, -1.8, 0.06));
    towerGroup.add(wg);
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

  // Flanking iron bracket wall torches beside the closed door with multi-layered dancing flames
  [-1, 1].forEach((s) => {
    addMesh(towerGroup, new THREE.BoxGeometry(0.18, 0.9, 0.25), ironMat, s * 2.25, 2.15, -12.48);
    addMesh(towerGroup, new THREE.CylinderGeometry(0.24, 0.14, 0.22, 8), ironMat, s * 2.25, 2.6, -12.38);
    addMesh(towerGroup, new THREE.TorusGeometry(0.23, 0.03, 6, 12), ironMat, s * 2.25, 2.7, -12.38).rotation.x = Math.PI / 2;
    createLayeredFlame(towerGroup, s * 2.25, 2.68, -12.38, 0.72, 'hage', true, 0.28);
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
  const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xfff4d6, map: leadedAmberTex });
  const winRecessMat = stdMat(0x16121b, 0.96, 0.0);
  const winBarMat = stdMat(0x23202a, 0.62, 0.45);
  const winLintelMat = stdMat(0xb6afa2, 0.86, 0.03, stoneTex);

  // Reusable multi-part casement window builder (recessed reveal, leaded diamond glazing, mullions, iron saddle bars,
  // sloped stone sill + corbels, moulded header/keystone & optional louvered shutters with iron strap hinges)
  const addCasementWindow = (
    parent: THREE.Object3D,
    wx: number,
    wy: number,
    wz: number,
    w: number,
    h: number,
    opts: {
      ry?: number;
      frameMat?: THREE.Material;
      sillMat?: THREE.Material;
      glassMat?: THREE.Material;
      shutterMat?: THREE.Material;
      snowSillMat?: THREE.Material;
      mullions?: number;
      transoms?: number;
      keystone?: boolean;
    } = {},
  ) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    if (opts.ry) wg.rotation.y = opts.ry;
    const fMat = opts.frameMat ?? stdMat(0x462d1b, 0.88, 0.03);
    const sMat = opts.sillMat ?? ruinStoneMat;
    const gMat = opts.glassMat ?? warmWinMat;
    const fw = Math.max(0.08, Math.min(0.2, w * 0.12));

    // Deep dark recessed reveal box + sunken leaded diamond-quarry glass
    addMesh(wg, new THREE.BoxGeometry(w + fw * 0.5, h + fw * 0.5, 0.12), winRecessMat, 0, 0, -0.02, false, false);
    addMesh(wg, new THREE.PlaneGeometry(w - fw * 0.2, h - fw * 0.2), gMat, 0, 0, 0.055, false, false);

    // Beveled outer frame jambs, head & bottom rail
    addMesh(wg, new THREE.BoxGeometry(w + fw * 2, fw, 0.24), fMat, 0, h / 2 + fw * 0.5, 0.08, false, false);
    addMesh(wg, new THREE.BoxGeometry(w + fw * 2, fw, 0.22), fMat, 0, -h / 2 - fw * 0.5, 0.07, false, false);
    [-1, 1].forEach((side) => {
      addMesh(wg, new THREE.BoxGeometry(fw, h + fw * 0.2, 0.24), fMat, side * (w / 2 + fw * 0.5), 0, 0.08, false, false);
    });

    // Vertical mullions, horizontal transoms & iron saddle bars
    const mCount = opts.mullions ?? 1;
    for (let mi = 1; mi <= mCount; mi++) {
      const mx = -w / 2 + (w * mi) / (mCount + 1);
      addMesh(wg, new THREE.BoxGeometry(Math.max(0.055, fw * 0.52), h, 0.12), fMat, mx, 0, 0.1, false, false);
    }
    const tCount = opts.transoms ?? 1;
    for (let ti = 1; ti <= tCount; ti++) {
      const ty = -h / 2 + (h * ti) / (tCount + 1) + (tCount === 1 ? h * 0.07 : 0);
      addMesh(wg, new THREE.BoxGeometry(w, Math.max(0.055, fw * 0.48), 0.12), fMat, 0, ty, 0.1, false, false);
    }
    addMesh(wg, new THREE.BoxGeometry(w - 0.04, 0.03, 0.04), winBarMat, 0, -h * 0.26, 0.08, false, false);

    // Moulded projecting lintel (+ optional stone keystone)
    addMesh(wg, new THREE.BoxGeometry(w + fw * 2 + 0.24, fw * 1.1, 0.3), opts.keystone ? sMat : fMat, 0, h / 2 + fw * 1.35, 0.12, false, false);
    if (opts.keystone) {
      addMesh(wg, new THREE.BoxGeometry(fw * 1.65, fw * 1.85, 0.34), winLintelMat, 0, h / 2 + fw * 1.38, 0.15, false, false);
    }

    // Sloped projecting stone sill + twin carved corbel brackets (+ optional snow cap)
    const sill = addMesh(wg, new THREE.BoxGeometry(w + fw * 2 + 0.28, Math.max(0.12, fw * 1.05), 0.38), sMat, 0, -h / 2 - fw * 1.32, 0.14, false, false);
    sill.rotation.x = 0.09;
    [-w * 0.36, w * 0.36].forEach((cx) => {
      addMesh(wg, new THREE.BoxGeometry(Math.max(0.12, fw), Math.max(0.16, fw * 1.35), 0.26), sMat, cx, -h / 2 - fw * 2.15, 0.09, false, false);
    });
    if (opts.snowSillMat) {
      addMesh(wg, new THREE.BoxGeometry(w + fw * 2 + 0.22, 0.09, 0.34), opts.snowSillMat, 0, -h / 2 - fw * 0.72, 0.16, false, false);
    }

    // Optional paneled wooden shutters with iron strap hinges
    if (opts.shutterMat) {
      const sw = w * 0.36;
      [-1, 1].forEach((side) => {
        const sx = side * (w / 2 + fw + sw * 0.54);
        addMesh(wg, new THREE.BoxGeometry(sw, h + fw * 0.3, 0.065), opts.shutterMat!, sx, 0, 0.1, false, false);
        addMesh(wg, new THREE.BoxGeometry(sw * 0.74, h * 0.76, 0.08), fMat, sx, 0, 0.102, false, false);
        [-h * 0.28, h * 0.28].forEach((hy) => {
          addMesh(wg, new THREE.BoxGeometry(sw * 0.86, 0.045, 0.095), winBarMat, sx, hy, 0.105, false, false);
        });
      });
    }
    parent.add(wg);
  };

  // Reusable monumental pointed-arch Gothic window builder (for Great Hall, Cathedral, Castle & Black Bulls gables)
  const addGothicArchWindow = (
    parent: THREE.Object3D,
    wx: number,
    wy: number,
    wz: number,
    w: number,
    h: number,
    opts: {
      ry?: number;
      frameMat?: THREE.Material;
      glassMat?: THREE.Material;
      trimMat?: THREE.Material;
      mullions?: number;
    } = {},
  ) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    if (opts.ry) wg.rotation.y = opts.ry;
    const fMat = opts.frameMat ?? stdMat(0x3a2415, 0.88, 0.03);
    const tMat = opts.trimMat ?? winLintelMat;
    const gMat = opts.glassMat ?? warmWinMat;
    const hw = w * 0.5;
    const bot = -h * 0.5;
    const sh = h * 0.18;
    const ap = h * 0.5;
    const border = Math.max(0.18, w * 0.09);

    const inner = new THREE.Shape();
    inner.moveTo(-hw, bot);
    inner.lineTo(hw, bot);
    inner.lineTo(hw, sh);
    inner.quadraticCurveTo(hw * 0.94, ap - (ap - sh) * 0.28, 0, ap);
    inner.quadraticCurveTo(-hw * 0.94, ap - (ap - sh) * 0.28, -hw, sh);
    inner.closePath();

    addMesh(wg, new THREE.ExtrudeGeometry(inner, { depth: 0.24, bevelEnabled: false }), winRecessMat, 0, 0, -0.14, false, false);

    const glassGeo = new THREE.ShapeGeometry(inner, 16);
    const gp = glassGeo.attributes.position as THREE.BufferAttribute;
    const gu = glassGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < gp.count; i++) {
      gu.setXY(i, (gp.getX(i) + hw) / w, (gp.getY(i) - bot) / h);
    }
    gu.needsUpdate = true;
    addMesh(wg, glassGeo, gMat, 0, 0, 0.12, false, false);

    const outer = new THREE.Shape();
    outer.moveTo(-hw - border, bot - 0.08);
    outer.lineTo(hw + border, bot - 0.08);
    outer.lineTo(hw + border, sh);
    outer.quadraticCurveTo((hw + border) * 0.96, ap + border * 0.3, 0, ap + border * 1.18);
    outer.quadraticCurveTo(-(hw + border) * 0.96, ap + border * 0.3, -hw - border, sh);
    outer.closePath();
    outer.holes.push(new THREE.Path(inner.getPoints(18)));
    addMesh(wg, new THREE.ExtrudeGeometry(outer, { depth: 0.36, bevelEnabled: false }), fMat, 0, 0, -0.06, false, false);

    // Apex keystone & side label stops
    addMesh(wg, new THREE.BoxGeometry(border * 1.4, border * 1.65, 0.42), tMat, 0, ap + border * 0.72, 0.14, false, false);
    [-hw - border * 1.1, hw + border * 1.1].forEach((lx) => {
      addMesh(wg, new THREE.BoxGeometry(border * 0.95, border * 0.75, 0.38), tMat, lx, sh, 0.13, false, false);
    });

    // Mullions, transoms, iron saddle bars & upper oculus tracery ring
    const mCount = opts.mullions ?? (w >= 4.2 ? 3 : 1);
    for (let i = 1; i <= mCount; i++) {
      const mx = -hw + (w * i) / (mCount + 1);
      const mh = Math.abs(mx) < hw * 0.12 ? h * 0.86 : h * 0.72;
      addMesh(wg, new THREE.BoxGeometry(Math.max(0.08, w * 0.03), mh, 0.16), fMat, mx, bot + mh * 0.5, 0.16, false, false);
    }
    [bot + h * 0.34, bot + h * 0.62].forEach((ty) => {
      addMesh(wg, new THREE.BoxGeometry(w - 0.06, Math.max(0.08, w * 0.028), 0.16), fMat, 0, ty, 0.16, false, false);
    });
    const oR = Math.min(hw * 0.36, (ap - sh) * 0.38);
    addMesh(wg, new THREE.TorusGeometry(oR, Math.max(0.045, w * 0.018), 7, 18), tMat, 0, sh + (ap - sh) * 0.36, 0.17, false, false);

    // Deep sloped projecting sill + twin corbel brackets
    const sill = addMesh(wg, new THREE.BoxGeometry(w + border * 2.6, Math.max(0.2, border * 0.9), 0.56), tMat, 0, bot - border * 0.78, 0.18, false, false);
    sill.rotation.x = 0.08;
    [-hw * 0.72, hw * 0.72].forEach((cx) => {
      addMesh(wg, new THREE.BoxGeometry(Math.max(0.18, border * 0.85), Math.max(0.24, border * 1.15), 0.36), tMat, cx, bot - border * 1.65, 0.12, false, false);
    });
    parent.add(wg);
  };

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
        addMesh(towerGroup, new THREE.CylinderGeometry(0.18, 0.1, 0.18, 7), ironMat, s * 6.9, 3.12, pz);
        createLayeredFlame(towerGroup, s * 6.9, 3.16, pz, 0.54, 'hage', true, 0.26);
      }
    }
    // Tall timber-framed back-alley houses behind the brick walls (real-life 3-story town height!)
    for (let i = 0; i < 3; i++) {
      const bz = -9.2 + i * 7.8;
      const bh = 11.4 + (i % 2) * 2.6;
      addMesh(towerGroup, new THREE.BoxGeometry(6.8, bh, 7.2), alleyRowMat, s * 11.8, bh / 2, bz, false, true);
      const rf = addMesh(towerGroup, new THREE.ConeGeometry(5.6, 4.2, 4), alleyRoofMat, s * 11.8, bh + 2.05, bz);
      rf.rotation.y = Math.PI / 4;
      [-1.5, 1.5].forEach((wzOff) => {
        addCasementWindow(towerGroup, s * 8.38, bh * 0.72, bz + wzOff, 1.16, 1.44, {
          ry: s > 0 ? -Math.PI / 2 : Math.PI / 2,
          frameMat: stdMat(0x4b311e, 0.86),
          sillMat: ruinStoneMat,
          shutterMat: stdMat(0x6e4326, 0.88),
          keystone: true,
        });
      });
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
  buildings.demon_skull = skull;
  skull.position.set(-19, 3.3, -27);
  hageGroup.add(skull);

  const boneMat = stdMat(0xece2cc, 0.78, 0.04);
  const boneShadeMat = stdMat(0xd5c8ae, 0.84, 0.04);
  const hornMat = stdMat(0x9b9284, 0.72, 0.08);
  const hornDarkMat = stdMat(0x6c655c, 0.78, 0.06);
  const socketMat = new THREE.MeshBasicMaterial({ color: 0x16121e });

  // Sculpted Demon Cranium: dome, temporal plates, heavy overhanging brow ridge, zygomatic cheekbones,
  // deep recessed eye sockets with orbital rims, nasal bridge & cavity, upper maxilla & hinged lower jaw with fangs.
  const cranium = addMesh(skull, new THREE.SphereGeometry(3.1, 20, 14), boneMat, 0, 2.55, -0.15);
  cranium.scale.set(1.1, 0.94, 1.24);
  const forehead = addMesh(skull, new THREE.SphereGeometry(2.35, 16, 12), boneMat, 0, 3.35, 1.15);
  forehead.scale.set(1.14, 0.68, 0.95);
  // Heavy angular brow ridge overhanging the eye sockets
  [-1, 1].forEach((s) => {
    const brow = addMesh(skull, new THREE.BoxGeometry(1.75, 0.56, 1.35), boneMat, s * 1.18, 3.25, 2.55);
    brow.rotation.z = s * -0.18;
    brow.rotation.y = s * -0.22;
    // Deep recessed eye socket cavity + bony orbital ring
    const orbRim = addMesh(skull, new THREE.TorusGeometry(0.92, 0.2, 8, 18), boneShadeMat, s * 1.26, 2.38, 2.86);
    orbRim.rotation.y = s * 0.26;
    const eyeSock = addMesh(skull, new THREE.SphereGeometry(0.84, 12, 10), socketMat, s * 1.26, 2.38, 2.52);
    eyeSock.scale.set(1.02, 0.9, 0.62);
    // Swept zygomatic cheekbone arch leading back to jaw hinge
    const cheek = addMesh(skull, new THREE.BoxGeometry(1.1, 0.68, 2.15), boneShadeMat, s * 2.28, 1.72, 1.48);
    cheek.rotation.y = s * -0.32;
    cheek.rotation.z = s * 0.14;
    // Temple ridge & parietal flank
    const temple = addMesh(skull, new THREE.BoxGeometry(0.85, 1.45, 1.85), boneShadeMat, s * 2.85, 2.65, 0.1);
    temple.rotation.y = s * 0.16;

    // Massive curved segmented Demon Horn sweeping outward, upward & forward with growth ridges
    const hornGrp = new THREE.Group();
    hornGrp.position.set(s * 2.35, 3.95, 0.15);
    const segs = [
      { r1: 0.78, r2: 0.64, h: 1.55, p: [0, 0.65, 0], rx: -0.14, rz: -s * 0.96 },
      { r1: 0.62, r2: 0.48, h: 1.6, p: [s * 1.22, 1.58, 0.15], rx: 0.08, rz: -s * 0.68 },
      { r1: 0.46, r2: 0.3, h: 1.55, p: [s * 1.98, 2.82, 0.52], rx: 0.32, rz: -s * 0.34 },
      { r1: 0.28, r2: 0.08, h: 1.45, p: [s * 2.24, 4.02, 1.08], rx: 0.48, rz: -s * 0.06 },
    ];
    segs.forEach((sg, idx) => {
      const m = addMesh(hornGrp, new THREE.CylinderGeometry(sg.r2, sg.r1, sg.h, 10), idx % 2 === 0 ? hornMat : hornDarkMat, sg.p[0], sg.p[1], sg.p[2]);
      m.rotation.set(sg.rx, 0, sg.rz);
      const ridge = addMesh(hornGrp, new THREE.TorusGeometry((sg.r1 + sg.r2) * 0.52, 0.08, 6, 12), hornDarkMat, sg.p[0], sg.p[1], sg.p[2]);
      ridge.rotation.set(Math.PI / 2 + sg.rx, 0, sg.rz);
    });
    skull.add(hornGrp);
  });
  // Nasal bridge & triangular hollow nasal cavity
  const noseBridge = addMesh(skull, new THREE.BoxGeometry(0.68, 1.15, 0.85), boneMat, 0, 2.08, 3.05);
  noseBridge.rotation.x = -0.35;
  const nasalHole = addMesh(skull, new THREE.ConeGeometry(0.54, 0.95, 3), socketMat, 0, 1.48, 3.08);
  nasalHole.rotation.x = 0.2;
  // Upper maxilla jaw + carved upper teeth/fangs
  addMesh(skull, new THREE.BoxGeometry(3.45, 0.85, 2.35), boneMat, 0, 0.88, 2.15);
  for (let ti = -3; ti <= 3; ti++) {
    const isFang = Math.abs(ti) === 2;
    const t = addMesh(skull, new THREE.ConeGeometry(isFang ? 0.2 : 0.14, isFang ? 0.62 : 0.34, 5), boneMat, ti * 0.42, isFang ? 0.32 : 0.4, 3.16);
    t.rotation.x = Math.PI;
  }
  // Recessed dark mouth cavity + hinged lower mandible jawbone resting in the ridge
  addMesh(skull, new THREE.BoxGeometry(2.65, 0.72, 1.7), socketMat, 0, 0.35, 2.05);
  const jaw = new THREE.Group();
  jaw.position.set(0, 0.12, 0.8);
  jaw.rotation.x = 0.12;
  addMesh(jaw, new THREE.BoxGeometry(3.1, 0.56, 2.6), boneShadeMat, 0, -0.18, 1.35);
  [-1, 1].forEach((s) => {
    const ramus = addMesh(jaw, new THREE.BoxGeometry(0.56, 1.55, 0.92), boneShadeMat, s * 1.65, 0.52, 0.25);
    ramus.rotation.x = -0.22;
  });
  for (let ti = -2; ti <= 2; ti++) {
    addMesh(jaw, new THREE.ConeGeometry(0.13, 0.3, 5), boneMat, ti * 0.44, 0.2, 2.48);
  }
  skull.add(jaw);

  // First Wizard King Statue atop Demon Skull (stepped plinth, flowing cloak, pauldrons, crown, winged greatsword)
  const statueMat = stdMat(0xb6b2a6, 0.65, 0.15);
  const statueDarkMat = stdMat(0x8a877d, 0.72, 0.12);
  addMesh(skull, new THREE.BoxGeometry(1.72, 0.32, 1.72), statueDarkMat, 0, 5.18, -0.1);
  addMesh(skull, new THREE.CylinderGeometry(0.68, 0.84, 0.48, 8), statueMat, 0, 5.56, -0.1);
  // Draped lower robe & flaring cloak
  addMesh(skull, new THREE.CylinderGeometry(0.38, 0.62, 1.1, 8), statueMat, 0, 6.26, -0.1);
  const cloak = addMesh(skull, new THREE.BoxGeometry(0.95, 1.95, 0.2), statueDarkMat, 0, 6.72, -0.44);
  cloak.rotation.x = 0.2;
  // Armored torso, waist sash & shoulder pauldrons
  addMesh(skull, new THREE.BoxGeometry(0.76, 0.86, 0.46), statueMat, 0, 7.05, -0.08);
  addMesh(skull, new THREE.BoxGeometry(0.82, 0.16, 0.5), statueDarkMat, 0, 6.68, -0.08);
  [-1, 1].forEach((s) => {
    addMesh(skull, new THREE.SphereGeometry(0.24, 8, 6), statueMat, s * 0.48, 7.36, -0.08);
  });
  // Sculpted head + 4-spire regal crown
  addMesh(skull, new THREE.SphereGeometry(0.3, 10, 8), statueMat, 0, 7.78, -0.06);
  addMesh(skull, new THREE.CylinderGeometry(0.32, 0.28, 0.16, 8), statueDarkMat, 0, 8.04, -0.06);
  for (let ci = 0; ci < 5; ci++) {
    const ca = (ci / 5) * Math.PI * 2;
    addMesh(skull, new THREE.ConeGeometry(0.07, 0.26, 4), statueMat, Math.cos(ca) * 0.24, 8.2, -0.06 + Math.sin(ca) * 0.24);
  }
  // Raised right arm holding cross-guarded greatsword
  const rArm = addMesh(skull, new THREE.CylinderGeometry(0.11, 0.13, 0.85, 7), statueMat, 0.62, 7.22, 0.12);
  rArm.rotation.z = -0.35;
  addMesh(skull, new THREE.CylinderGeometry(0.055, 0.055, 0.42, 6), statueDarkMat, 0.82, 7.56, 0.22); // grip
  addMesh(skull, new THREE.BoxGeometry(0.56, 0.1, 0.1), statueDarkMat, 0.82, 7.8, 0.22); // crossguard
  addMesh(skull, new THREE.BoxGeometry(0.14, 1.85, 0.06), statueMat, 0.82, 8.78, 0.22); // blade
  addMesh(skull, new THREE.ConeGeometry(0.1, 0.26, 4), statueMat, 0.82, 9.8, 0.22); // tip
  const lArm = addMesh(skull, new THREE.CylinderGeometry(0.11, 0.13, 0.82, 7), statueMat, -0.52, 6.96, 0.02);
  lArm.rotation.z = 0.22;

  // Giant ribcage arches behind Demon Skull (tapered multi-segment ribs with dorsal ridge)
  for (let i = 0; i < 5; i++) {
    const rScale = 1 - i * 0.07;
    const rib = addMesh(hageGroup, new THREE.TorusGeometry(2.8 * rScale, 0.32 * rScale, 8, 18, Math.PI), i % 2 ? boneMat : boneShadeMat, -19, 0.35, -33 - i * 2.0);
    rib.rotation.y = Math.PI / 2;
    rib.scale.y = 0.88;
  }

  // Hage Village cottages in the meadows (multi-part half-timbered walls, stone plinths, overhanging pitched gable roofs,
  // bargeboards, corbeled brick chimneys, recessed framed windows with shutters & covered porch doorways)
  const cottageWallMatA = stdMat(0xf4ead8, 0.86, 0.03, timberWarmTex);
  const cottageWallMatB = stdMat(0xe8dec8, 0.86, 0.03, timberCreamTex);
  const thatchRoofMat = stdMat(0xdcb464, 0.88, 0.02, roofThatchTex);
  const cottageRedRoofMat = stdMat(0xb84c3e, 0.8, 0.06, roofRedTex);
  const darkTimberMat = stdMat(0x462d1b, 0.88, 0.03);
  const shutterMat = stdMat(0x5d3922, 0.86, 0.03);
  const addCottageWindow = (parent: THREE.Object3D, wx: number, wy: number, wz: number, ry = 0) => {
    addCasementWindow(parent, wx, wy, wz, 1.14, 1.34, {
      ry,
      frameMat: darkTimberMat,
      sillMat: ruinStoneMat,
      shutterMat,
      keystone: true,
    });
  };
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
    const roofM = idx % 3 === 0 ? cottageRedRoofMat : thatchRoofMat;
    // Stepped stone foundation plinth & half-timbered main wall
    addMesh(cg, new THREE.BoxGeometry(8.4, 0.72, 7.0), ruinStoneMat, 0, 0.36, 0, false, true);
    addMesh(cg, new THREE.BoxGeometry(7.8, 4.9, 6.4), idx % 2 ? cottageWallMatA : cottageWallMatB, 0, 3.15, 0, !isSoftwareGl, true);
    // Corner timber posts & mid horizontal fascia beam
    [-3.88, 3.88].forEach((px) => [-3.18, 3.18].forEach((pz) => {
      addMesh(cg, new THREE.BoxGeometry(0.28, 5.0, 0.28), darkTimberMat, px, 3.15, pz);
    }));
    addMesh(cg, new THREE.BoxGeometry(8.12, 0.22, 6.72), darkTimberMat, 0, 5.56, 0);
    // Overhanging pitched double-sloped gable roof (ridge along X) + triangular gable infill + ridge beam
    const rise = 3.2;
    const slopeHalf = 3.95;
    const ang = Math.atan2(rise, slopeHalf);
    const slopeLen = Math.hypot(slopeHalf, rise) + 0.35;
    [-1, 1].forEach((rs) => {
      const slab = addMesh(cg, new THREE.BoxGeometry(8.8, 0.28, slopeLen), roofM, 0, 5.65 + rise / 2, rs * (slopeHalf / 2), !isSoftwareGl, true);
      slab.rotation.x = rs * ang;
    });
    addMesh(cg, new THREE.BoxGeometry(9.0, 0.3, 0.34), darkTimberMat, 0, 5.75 + rise, 0);
    const gTri = new THREE.Shape();
    gTri.moveTo(-3.2, 0);
    gTri.lineTo(3.2, 0);
    gTri.lineTo(0, rise * (3.2 / slopeHalf));
    gTri.closePath();
    [-3.9, 3.62].forEach((gx) => {
      const tg = new THREE.ExtrudeGeometry(gTri, { depth: 0.28, bevelEnabled: false });
      tg.rotateY(Math.PI / 2);
      tg.translate(gx, 5.58, 0);
      addMesh(cg, tg, idx % 2 ? cottageWallMatA : cottageWallMatB, 0, 0, 0, !isSoftwareGl, true);
    });
    // Brick chimney stack with flared corbel crown & clay chimney pot
    addMesh(cg, new THREE.BoxGeometry(1.18, 4.2, 1.18), brickMat, 2.15, 7.6, -1.25);
    addMesh(cg, new THREE.BoxGeometry(1.48, 0.28, 1.48), ruinStoneMat, 2.15, 9.76, -1.25);
    addMesh(cg, new THREE.CylinderGeometry(0.24, 0.28, 0.55, 8), stdMat(0x8c4230, 0.85), 2.15, 10.15, -1.25);
    // Covered timber front porch awning, plank door with iron ring, stone step
    addMesh(cg, new THREE.BoxGeometry(2.5, 0.22, 1.5), ruinStoneMat, 0, 0.11, 3.92, false, true);
    addMesh(cg, new THREE.BoxGeometry(1.5, 2.55, 0.18), darkTimberMat, 0, 1.52, 3.22);
    addMesh(cg, new THREE.BoxGeometry(1.24, 2.34, 0.16), crateMat, 0, 1.44, 3.28);
    addMesh(cg, new THREE.TorusGeometry(0.08, 0.02, 6, 10), ironMat, 0.36, 1.38, 3.4);
    [-1.02, 1.02].forEach((px) => addMesh(cg, new THREE.BoxGeometry(0.16, 2.65, 0.16), darkTimberMat, px, 1.45, 4.2));
    const porchRoof = addMesh(cg, new THREE.BoxGeometry(2.65, 0.16, 1.55), roofM, 0, 2.9, 3.9);
    porchRoof.rotation.x = 0.28;
    // Recessed windows on front & sides with sills & shutters
    addCottageWindow(cg, -2.35, 3.15, 3.22);
    addCottageWindow(cg, 2.35, 3.15, 3.22);
    addCottageWindow(cg, -3.92, 3.15, 0, -Math.PI / 2);
    addCottageWindow(cg, 3.92, 3.15, 0, Math.PI / 2);
    hageGroup.add(cg);
  });

  // Hage Village connected dirt roads (behind the Grimoire Tower), fences, wagon cart, lanterns & spinning windmill
  const hageDirtRoadMat = stdMat(0xffffff, 0.94, 0.0, dirtRoadTex);
  const hageMainRoad = addMesh(hageGroup, new THREE.PlaneGeometry(4.6, 36), hageDirtRoadMat, 0, 0.032, -36, false, true);
  hageMainRoad.rotation.x = -Math.PI / 2;

  const hageCrossRoad = addMesh(hageGroup, new THREE.PlaneGeometry(3.8, 38), hageDirtRoadMat, 6, 0.034, -26, false, true);
  hageCrossRoad.rotation.x = -Math.PI / 2;
  hageCrossRoad.rotation.z = -1.22;

  // Raised road border kerbs & inset fieldstone pavers along northern Hage roads
  {
    const curbGeos: THREE.BufferGeometry[] = [];
    const paverGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 18; i++) {
      const rz = -19 - i * 1.95;
      [-1, 1].forEach((s) => {
        const k = new THREE.BoxGeometry(0.46, 0.12, 1.55);
        k.rotateY(((i * 7 + (s > 0 ? 3 : 0)) % 5 - 2) * 0.03);
        k.translate(s * 2.48, 0.03, rz);
        curbGeos.push(k);
      });
      if (i % 2 === 0) {
        const p = new THREE.CylinderGeometry(0.42, 0.5, 0.06, 7);
        p.scale(1.18, 1, 0.86);
        p.rotateY(i * 0.9);
        p.translate((i % 4 === 0 ? -0.9 : 0.9), 0.038, rz);
        paverGeos.push(p);
      }
    }
    addMesh(hageGroup, mergeParts(curbGeos), stdMat(0x9a9184, 0.92, 0.02, stoneTex), 0, 0, 0, false, true);
    addMesh(hageGroup, mergeParts(paverGeos), stdMat(0xb6aa98, 0.9, 0.02, cobbleTex), 0, 0, 0, false, true);
  }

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
  // Multi-part farm supply cart (spoked iron-tired wheels, slatted sideboard bed, pulling shafts, tied hay bales & sack)
  const hageCart = new THREE.Group();
  hageCart.position.set(11.8, 0, -25.2);
  hageCart.rotation.y = 0.55;
  addMesh(hageCart, new THREE.BoxGeometry(2.35, 0.14, 1.44), crateMat, 0, 0.62, 0);
  // Slatted sideboards & corner stakes
  [-0.68, 0.68].forEach((sz) => {
    addMesh(hageCart, new THREE.BoxGeometry(2.3, 0.14, 0.08), darkTimberMat, 0, 0.92, sz);
    addMesh(hageCart, new THREE.BoxGeometry(2.3, 0.14, 0.08), darkTimberMat, 0, 1.16, sz);
    [-1.02, -0.34, 0.34, 1.02].forEach((sx) => {
      addMesh(hageCart, new THREE.BoxGeometry(0.09, 0.66, 0.09), darkTimberMat, sx, 0.96, sz);
    });
  });
  addMesh(hageCart, new THREE.BoxGeometry(0.09, 0.54, 1.4), crateMat, -1.14, 0.92, 0);
  // Pulling shafts extending forward
  [-0.48, 0.48].forEach((sz) => {
    const shaft = addMesh(hageCart, new THREE.BoxGeometry(1.75, 0.1, 0.1), darkTimberMat, 1.92, 0.54, sz);
    shaft.rotation.z = -0.18;
  });
  // Spoked wheels with iron rims & central hubs
  [-0.78, 0.78].forEach((wx) =>
    [-0.82, 0.82].forEach((wz) => {
      const wg = new THREE.Group();
      wg.position.set(wx, 0.48, wz);
      addMesh(wg, new THREE.TorusGeometry(0.45, 0.055, 7, 16), stdMat(0x4f321c, 0.88), 0, 0, 0);
      addMesh(wg, new THREE.TorusGeometry(0.49, 0.02, 6, 16), ironMat, 0, 0, 0);
      addMesh(wg, new THREE.CylinderGeometry(0.11, 0.11, 0.18, 10), ironMat, 0, 0, 0).rotation.x = Math.PI / 2;
      for (let si = 0; si < 6; si++) {
        const sp = addMesh(wg, new THREE.BoxGeometry(0.05, 0.86, 0.05), stdMat(0x5d3d24, 0.88), 0, 0, 0);
        sp.rotation.z = (si * Math.PI) / 6;
      }
      hageCart.add(wg);
    }),
  );
  // Tied hay bales & burlap grain sack
  [-0.36, 0.42].forEach((hx, i) => {
    const bale = addMesh(hageCart, new THREE.CylinderGeometry(0.38, 0.38, 0.86, 9), thatchRoofMat, hx, 1.08 + i * 0.12, i === 0 ? -0.14 : 0.14);
    bale.rotation.z = Math.PI / 2;
    [-0.24, 0.24].forEach((tx) => {
      const tw = addMesh(hageCart, new THREE.TorusGeometry(0.385, 0.022, 5, 12), stdMat(0x8a6d3b, 0.9), hx + tx, 1.08 + i * 0.12, i === 0 ? -0.14 : 0.14);
      tw.rotation.y = Math.PI / 2;
    });
  });
  hageGroup.add(hageCart);

  // Multi-part Hage Village Windmill on the eastern rise (battered stone plinth, belt courses, framed windows,
  // timber gallery balcony with rail posts, domed thatched cap, tail rudder & lattice wooden sail frames)
  const windmillGroup = new THREE.Group();
  buildings.hage_windmill = windmillGroup;
  windmillGroup.position.set(20.5, 0, -14.5);
  windmillGroup.rotation.y = -0.5;
  addMesh(windmillGroup, new THREE.CylinderGeometry(4.2, 4.75, 2.2, 14), ruinStoneMat, 0, 1.1, 0, !isSoftwareGl, true);
  addMesh(windmillGroup, new THREE.CylinderGeometry(3.0, 4.2, 12.2, 14), cottageWallMatA, 0, 8.2, 0, !isSoftwareGl, true);
  [2.25, 6.2, 10.6].forEach((by, bi) => {
    const br = bi === 0 ? 4.25 : bi === 1 ? 3.85 : 3.42;
    addMesh(windmillGroup, new THREE.TorusGeometry(br, 0.16, 7, 20), ruinStoneMat, 0, by, 0).rotation.x = Math.PI / 2;
  });
  // Framed arched door & stone step
  addMesh(windmillGroup, new THREE.BoxGeometry(1.75, 2.7, 0.45), ruinStoneMat, 0, 1.35, 4.35);
  addMesh(windmillGroup, new THREE.BoxGeometry(1.28, 2.35, 0.25), darkTimberMat, 0, 1.25, 4.5);
  addMesh(windmillGroup, new THREE.BoxGeometry(2.1, 0.22, 1.15), ruinStoneMat, 0, 0.11, 4.82);
  // Two framed windows facing the square
  addCottageWindow(windmillGroup, 0, 5.2, 3.88);
  addCottageWindow(windmillGroup, 0, 8.6, 3.55);
  // Timber gallery balcony ring with radial corbels, posts & handrail
  addMesh(windmillGroup, new THREE.CylinderGeometry(4.55, 4.3, 0.26, 14), darkTimberMat, 0, 10.85, 0);
  const balRail = addMesh(windmillGroup, new THREE.TorusGeometry(4.42, 0.09, 6, 20), darkTimberMat, 0, 11.78, 0);
  balRail.rotation.x = Math.PI / 2;
  for (let pi = 0; pi < 12; pi++) {
    const pa = (pi / 12) * Math.PI * 2;
    addMesh(windmillGroup, new THREE.BoxGeometry(0.14, 0.96, 0.14), darkTimberMat, Math.cos(pa) * 4.4, 11.35, Math.sin(pa) * 4.4);
    const corb = addMesh(windmillGroup, new THREE.BoxGeometry(0.18, 0.72, 0.65), darkTimberMat, Math.cos(pa) * 3.85, 10.48, Math.sin(pa) * 3.85);
    corb.rotation.y = -pa + Math.PI / 2;
  }
  // Domed thatched rotating cap + wooden tail rudder beam
  addMesh(windmillGroup, new THREE.SphereGeometry(3.22, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), thatchRoofMat, 0, 14.2, 0);
  addMesh(windmillGroup, new THREE.ConeGeometry(1.15, 2.2, 10), thatchRoofMat, 0, 18.0, 0);
  const tailBeam = addMesh(windmillGroup, new THREE.BoxGeometry(0.24, 0.24, 6.2), darkTimberMat, 0, 12.8, -5.2);
  tailBeam.rotation.x = 0.55;
  // Windmill axle hub & 4 tapered lattice sail frames with pitched canvas panels
  const windmillBlades = new THREE.Group();
  windmillBlades.position.set(0, 13.0, 3.45);
  addMesh(windmillBlades, new THREE.CylinderGeometry(0.42, 0.5, 1.15, 10), darkTimberMat, 0, 0, 0.2).rotation.x = Math.PI / 2;
  addMesh(windmillBlades, new THREE.SphereGeometry(0.32, 8, 6), ironMat, 0, 0, 0.72);
  for (let b = 0; b < 4; b++) {
    const arm = new THREE.Group();
    arm.rotation.z = (b / 4) * Math.PI * 2;
    addMesh(arm, new THREE.BoxGeometry(0.24, 6.4, 0.2), darkTimberMat, 0, 3.2, 0.35);
    // Lattice cross-rungs along each sail
    for (let r = 0; r < 6; r++) {
      addMesh(arm, new THREE.BoxGeometry(1.55, 0.09, 0.09), darkTimberMat, 0.78, 1.45 + r * 0.9, 0.38);
    }
    addMesh(arm, new THREE.BoxGeometry(0.08, 4.9, 0.08), darkTimberMat, 1.54, 3.7, 0.38);
    const sail = addMesh(arm, new THREE.BoxGeometry(1.38, 4.65, 0.05), stdMat(0xf5ebd6, 0.9, 0, undefined, true), 0.78, 3.7, 0.44);
    sail.rotation.y = 0.14;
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

    // Wall sconce iron braziers on every pilaster with layered dancing flames
    const sx = Math.cos(a) * (intRadius - 1.35);
    const sz = intCenterZ + Math.sin(a) * (intRadius - 1.35);
    addMesh(towerInteriorGroup, new THREE.BoxGeometry(0.14, 0.42, 0.14), ironMat, sx, 3.18, sz);
    addMesh(towerInteriorGroup, new THREE.CylinderGeometry(0.22, 0.11, 0.22, 8), ironMat, sx, 3.4, sz);
    createLayeredFlame(towerInteriorGroup, sx, 3.48, sz, 0.64, 'hage', true, 0.26);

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

  // Rustic snowy split-rail fences, sculpted snowdrift banks & stepping stones lining the childhood lane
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
  {
    const driftLit: THREE.BufferGeometry[] = [];
    const driftShade: THREE.BufferGeometry[] = [];
    const rutStones: THREE.BufferGeometry[] = [];
    const driftSpots: Array<[number, number, number, number, number]> = [
      [-4.9, 5.2, 3.4, 0.72, 4.4], [5.1, 4.6, 3.6, 0.68, 4.8],
      [-5.6, -0.8, 4.2, 0.95, 5.2], [5.5, -1.6, 4.0, 0.88, 5.0],
      [-5.2, -7.2, 4.6, 1.05, 5.6], [5.8, -8.4, 4.4, 0.98, 5.4],
      [-11.8, -3.5, 6.2, 1.45, 7.6], [12.0, -4.5, 6.5, 1.55, 8.0],
      [-1.5, -19.5, 8.5, 1.8, 5.2], [8.5, -17.5, 7.4, 1.4, 5.6],
      [-12.2, -16.2, 6.8, 1.7, 5.8], [3.6, 9.8, 3.8, 0.58, 3.2],
      [-3.8, 9.4, 3.6, 0.56, 3.0],
    ];
    driftSpots.forEach(([dx, dz, rx, h, rz], idx) => {
      const m = makeSculptedMound(rx, h, rz, idx * 1.9 + 0.7);
      m.translate(dx, -0.02, dz);
      (idx % 2 === 0 ? driftLit : driftShade).push(m);
    });
    // Compacted snow-edge curbs & scattered lane stones framing the rutted path
    for (let i = 0; i < 16; i++) {
      const sz = 9 - i * 1.9;
      [-1, 1].forEach((s) => {
        const curb = new THREE.DodecahedronGeometry(0.28 + (i % 3) * 0.08, 0);
        curb.scale(1.4, 0.36, 1.1);
        curb.rotateY(i * 0.8 + s);
        curb.translate(s * 1.95, 0.05, sz);
        rutStones.push(curb);
      });
      if (i % 2 === 0) {
        const step = new THREE.CylinderGeometry(0.32, 0.38, 0.06, 7);
        step.scale(1.2, 1, 0.82);
        step.translate(Math.sin(i * 1.4) * 0.75, 0.036, sz - 0.5);
        rutStones.push(step);
      }
    }
    addMesh(flashbackGroup, mergeParts(driftLit), stdMat(0xecf3fa, 0.9, 0.02), 0, 0, 0, false, true);
    addMesh(flashbackGroup, mergeParts(driftShade), stdMat(0xc8d7e8, 0.92, 0.02), 0, 0, 0, false, true);
    addMesh(flashbackGroup, mergeParts(rutStones), stdMat(0x8a8780, 0.92, 0.02, stoneTex), 0, 0, 0, false, true);
    // Dry winter grass tufts poking along fence banks
    const wTuftGeo = makeGrassTuftGeo();
    const wTufts = new THREE.InstancedMesh(wTuftGeo, stdMat(0x8f876b, 0.94), 48);
    for (let i = 0; i < 48; i++) {
      const s = i % 2 ? 1 : -1;
      dummy.position.set(s * (2.6 + (i % 5) * 0.9), 0.04, 8.5 - i * 0.52);
      dummy.rotation.set(0, i * 1.37, 0);
      dummy.scale.setScalar(0.75 + (i % 3) * 0.25);
      dummy.updateMatrix();
      wTufts.setMatrixAt(i, dummy.matrix);
    }
    wTufts.computeBoundingSphere();
    flashbackGroup.add(wTufts);
  }
  const fbPineMat = stdMat(0x365941, 0.92);
  const fbSnowCapMat = stdMat(0xeaf2f9, 0.88);
  const fbPineGeos = makePineGeos(1.9, 1.55, 5, true);
  const fbBarkMat = stdMat(0x523b28, 0.94);
  for (let i = 0; i < 12; i++) {
    const sd = i % 2 ? 1 : -1;
    const px = sd * (6.4 + (i % 3) * 2.8);
    const pz = 7 - i * 2.4;
    const sc = 0.88 + (i % 4) * 0.12;
    const pg = new THREE.Group();
    pg.position.set(px, 0, pz);
    pg.rotation.y = i * 1.17;
    pg.scale.setScalar(sc);
    addMesh(pg, fbPineGeos.trunkGeo, fbBarkMat, 0, 0, 0, !isSoftwareGl, true);
    addMesh(pg, fbPineGeos.canopyGeo, fbPineMat, 0, 0, 0, !isSoftwareGl, true);
    if (fbPineGeos.snowGeo) addMesh(pg, fbPineGeos.snowGeo, fbSnowCapMat, 0, 0, 0, false, true);
    flashbackGroup.add(pg);
  }
  // Multi-part snow-capped Hage cottage behind the childhood lane
  const fbCot = new THREE.Group();
  fbCot.position.set(-5.5, 0, -14.5);
  fbCot.rotation.y = 0.25;
  addMesh(fbCot, new THREE.BoxGeometry(4.6, 0.45, 3.8), ruinStoneMat, 0, 0.22, 0, false, true);
  addMesh(fbCot, new THREE.BoxGeometry(4.2, 2.5, 3.4), cottageWallMatA, 0, 1.65, 0, !isSoftwareGl, true);
  [-2.08, 2.08].forEach((px) => [-1.68, 1.68].forEach((pz) => {
    addMesh(fbCot, new THREE.BoxGeometry(0.18, 2.56, 0.18), darkTimberMat, px, 1.65, pz);
  }));
  // Overhanging pitched snowy gable roof + ridge beam + stone chimney with snow cap
  [-1, 1].forEach((rs) => {
    const slab = addMesh(fbCot, new THREE.BoxGeometry(4.9, 0.2, 2.45), fbSnowCapMat, 0, 3.55, rs * 0.96, !isSoftwareGl, true);
    slab.rotation.x = rs * 0.65;
  });
  addMesh(fbCot, new THREE.BoxGeometry(5.0, 0.2, 0.24), darkTimberMat, 0, 4.25, 0);
  addMesh(fbCot, new THREE.BoxGeometry(0.76, 2.1, 0.76), ruinStoneMat, 1.15, 3.9, -0.6);
  addMesh(fbCot, new THREE.BoxGeometry(0.92, 0.2, 0.92), fbSnowCapMat, 1.15, 5.02, -0.6);
  // Framed door, step & recessed glowing window
  addMesh(fbCot, new THREE.BoxGeometry(1.1, 0.14, 0.6), ruinStoneMat, -0.65, 0.07, 1.92);
  addMesh(fbCot, new THREE.BoxGeometry(0.84, 1.48, 0.14), darkTimberMat, -0.65, 1.1, 1.72);
  addMesh(fbCot, new THREE.BoxGeometry(0.68, 1.32, 0.12), crateMat, -0.65, 1.06, 1.76);
  addCasementWindow(fbCot, 0.95, 1.62, 1.72, 0.74, 0.82, {
    frameMat: darkTimberMat,
    sillMat: ruinStoneMat,
    shutterMat,
    snowSillMat: fbSnowCapMat,
  });
  flashbackGroup.add(fbCot);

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

  // Multi-part broadleaf trees around Hage (flared surface roots, tapered trunk, forked boughs & layered shaded canopy)
  for (let i = 0; i < 28; i++) {
    const sd = i % 2 ? 1 : -1;
    const tx = sd * (14.5 + Math.random() * 14);
    const tz = 14 - i * 1.9 + (Math.random() - 0.5) * 2;
    const s = 0.9 + Math.random() * 0.7;
    const tree = new THREE.Group();
    // Main trunk + flared roots
    const trunkGeos: THREE.BufferGeometry[] = [];
    const mainTrunk = new THREE.CylinderGeometry(0.19, 0.38, 3.5, 8);
    mainTrunk.translate(0, 1.75, 0);
    trunkGeos.push(mainTrunk);
    for (let r = 0; r < 4; r++) {
      const ra = (r / 4) * Math.PI * 2 + i * 0.5;
      const root = new THREE.ConeGeometry(0.2, 0.95, 5);
      root.rotateZ(Math.PI * 0.35);
      root.rotateY(ra);
      root.translate(Math.cos(ra) * 0.4, 0.18, -Math.sin(ra) * 0.4);
      trunkGeos.push(root);
    }
    // 3–4 angled forked primary branches extending into the canopy
    const branchCount = 3 + (i % 2);
    const tipPositions: Array<[number, number, number]> = [[0, 4.9, 0]];
    for (let bi = 0; bi < branchCount; bi++) {
      const ba = (bi / branchCount) * Math.PI * 2 + i * 0.8;
      const bLen = 1.65 + (bi % 2) * 0.4;
      const tilt = 0.58 + (bi % 3) * 0.1;
      const br = new THREE.CylinderGeometry(0.08, 0.15, bLen, 6);
      br.translate(0, bLen * 0.5, 0);
      br.rotateZ(-tilt);
      br.rotateY(ba);
      br.translate(0, 2.65 + (bi % 2) * 0.35, 0);
      trunkGeos.push(br);
      tipPositions.push([
        Math.cos(ba) * Math.sin(tilt) * bLen * 0.92,
        2.75 + (bi % 2) * 0.35 + Math.cos(tilt) * bLen * 0.92,
        -Math.sin(ba) * Math.sin(tilt) * bLen * 0.92,
      ]);
    }
    addMesh(tree, mergeParts(trunkGeos), trunkMat, 0, 0, 0, !isSoftwareGl, true);

    // Layered foliage puffs grouped at branch tips (darker shadow core lower, bright sunlit clusters higher)
    const leafDark: THREE.BufferGeometry[] = [];
    const leafMid: THREE.BufferGeometry[] = [];
    const leafBright: THREE.BufferGeometry[] = [];
    tipPositions.forEach(([px, py, pz], ti) => {
      const baseR = ti === 0 ? 1.48 : 1.05 + (ti % 2) * 0.18;
      const gLow = new THREE.IcosahedronGeometry(baseR, 1);
      gLow.scale(1.12, 0.72, 1.08);
      gLow.rotateY(i + ti * 1.1);
      gLow.translate(px, py - 0.12, pz);
      leafDark.push(gLow);

      const gMid = new THREE.IcosahedronGeometry(baseR * 0.86, 1);
      gMid.scale(1.05, 0.78, 1.02);
      gMid.rotateX(ti * 0.7);
      gMid.translate(px + (ti % 2 ? 0.28 : -0.24), py + 0.38, pz + (ti % 2 ? -0.22 : 0.25));
      leafMid.push(gMid);

      if (ti < 2) {
        const gTop = new THREE.IcosahedronGeometry(baseR * 0.64, 1);
        gTop.scale(1.0, 0.74, 1.0);
        gTop.translate(px * 0.45, py + 0.82, pz * 0.45);
        leafBright.push(gTop);
      }
    });
    const baseHue = foliageColors[i % foliageColors.length];
    addMesh(tree, mergeParts(leafDark), stdMat(new THREE.Color(baseHue).multiplyScalar(0.76).getHex(), 0.94), 0, 0, 0, !isSoftwareGl, true);
    addMesh(tree, mergeParts(leafMid), stdMat(baseHue, 0.9), 0, 0, 0, !isSoftwareGl, true);
    if (leafBright.length) {
      addMesh(tree, mergeParts(leafBright), stdMat(new THREE.Color(baseHue).offsetHSL(0.015, 0.04, 0.09).getHex(), 0.86), 0, 0, 0, false, true);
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

  // Rolling meadow knolls framing Hage Village + mossy boulder outcrops & fallen hollow logs
  {
    const knollA: THREE.BufferGeometry[] = [];
    const knollB: THREE.BufferGeometry[] = [];
    const knollDefs: Array<[number, number, number, number, number]> = [
      [-24, 6, 9.5, 1.85, 8.5], [25, 4, 10.5, 2.0, 9.0],
      [-26, -12, 11.0, 2.4, 10.0], [27, -14, 10.2, 2.2, 9.6],
      [-24, -32, 12.0, 2.9, 11.0], [25, -34, 11.8, 2.7, 10.5],
      [-14, -46, 13.5, 3.1, 9.5], [14, -48, 12.5, 2.8, 9.2],
      [-32, 20, 11.2, 2.3, 9.5], [33, 18, 10.8, 2.1, 9.2],
    ];
    knollDefs.forEach(([kx, kz, rx, h, rz], idx) => {
      const m = makeSculptedMound(rx, h, rz, idx * 2.13);
      m.translate(kx, -0.06, kz);
      (idx % 2 === 0 ? knollA : knollB).push(m);
    });
    addMesh(hageGroup, mergeParts(knollA), stdMat(0x4c8a36, 0.94, 0.0, grassTex), 0, 0, 0, false, true);
    addMesh(hageGroup, mergeParts(knollB), stdMat(0x5b9940, 0.94, 0.0, grassTex), 0, 0, 0, false, true);

    [
      [-16.2, 6.4, 1.15], [16.8, 2.8, 1.05], [-17.5, -16.8, 1.32],
      [18.2, -22.5, 1.24], [-14.8, -32.2, 1.1], [15.4, -36.5, 1.28],
    ].forEach(([ox, oz, sc], idx) => {
      addStoneOutcrop(hageGroup, ox, oz, sc, rockMatA, rockMatB, mossMat, idx * 1.7 + 0.3);
    });
    addGroundLog(hageGroup, -15.6, -4.6, 0.42, 3.6, 0.34, trunkMat, mossMat, true);
    addGroundLog(hageGroup, 16.2, -9.8, -0.64, 3.2, 0.3, trunkMat, mossMat, true);
  }

  // Instanced multi-blade grass tufts, wildflowers & scattered meadow pebbles around Hage
  const GRASS_COUNT = 1400;
  const grassLeaves = new THREE.InstancedMesh(
    makeGrassTuftGeo(),
    stdMat(0xffffff, 0.9),
    GRASS_COUNT,
  );
  const flowerCount = 300;
  const flowers = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.08, 6, 5),
    new THREE.MeshBasicMaterial(),
    flowerCount,
  );
  const pebbleCount = 220;
  const hagePebbles = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.14, 0),
    rockMatA,
    pebbleCount,
  );
  const grassPalette = [0x58983c, 0x478434, 0x72aa48, 0x649a3d];
  const flowerPalette = [0xffffff, 0xf7d64d, 0xeb6e8d, 0xb280e8];

  const placeMeadowSpot = (): [number, number] => {
    let x = 0;
    let z = 0;
    do {
      x = (Math.random() - 0.5) * 86;
      z = 16 - Math.random() * 64;
    } while ((Math.abs(x) < 13.5 && z > -16 && z < 14) || Math.abs(x) < 3.4);
    return [x, z];
  };

  for (let i = 0; i < GRASS_COUNT; i++) {
    const [gx, gz] = placeMeadowSpot();
    dummy.position.set(gx, 0.01, gz);
    dummy.rotation.set((Math.random() - 0.5) * 0.12, Math.random() * 6.28, (Math.random() - 0.5) * 0.12);
    dummy.scale.set(0.85 + Math.random() * 0.55, 0.72 + Math.random() * 0.92, 0.85 + Math.random() * 0.55);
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

  for (let i = 0; i < pebbleCount; i++) {
    const [px, pz] = placeMeadowSpot();
    dummy.position.set(px, 0.04, pz);
    dummy.rotation.set(Math.random() * 0.4, Math.random() * 6.28, Math.random() * 0.4);
    dummy.scale.set(0.8 + Math.random() * 1.1, 0.42 + Math.random() * 0.32, 0.7 + Math.random() * 0.9);
    dummy.updateMatrix();
    hagePebbles.setMatrixAt(i, dummy.matrix);
  }
  hagePebbles.computeBoundingSphere();
  hageGroup.add(grassLeaves);
  hageGroup.add(flowers);
  hageGroup.add(hagePebbles);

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
    const roseMat = new THREE.MeshBasicMaterial({ map: roseWindowTex });
    const lancetGlassMat = new THREE.MeshBasicMaterial({ map: stainedGlassTex });
    const revealMat = stdMat(0x222029, 0.94, 0.02);
    const stoneTrimMat = stdMat(0xc4beb0, 0.82, 0.03, stoneTex);

    // pointed (gothic) arch outline, bottom at y=0, centred on x=0
    const arch = (p: THREE.Path, w: number, h: number, r: number, y0 = 0) => {
      p.moveTo(-w / 2, y0);
      p.lineTo(-w / 2, h);
      p.bezierCurveTo(-w / 2, h + r * 0.55, -w * 0.1, h + r * 0.8, 0, h + r);
      p.bezierCurveTo(w * 0.1, h + r * 0.8, w / 2, h + r * 0.55, w / 2, h);
      p.lineTo(w / 2, y0);
      p.closePath();
    };
    const archFill = (w: number, h: number, r: number, depth: number, normalizeUv = false) => {
      const s = new THREE.Shape();
      arch(s, w, h, r);
      const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
      if (normalizeUv) {
        const uv = g.attributes.uv;
        const pos = g.attributes.position;
        const totalH = Math.max(0.001, h + r);
        for (let i = 0; i < uv.count; i++) {
          uv.setXY(i, (pos.getX(i) + w / 2) / w, pos.getY(i) / totalH);
        }
        uv.needsUpdate = true;
      }
      return g;
    };
    const archRing = (w: number, h: number, r: number, t: number, depth: number, y0 = -0.3) => {
      const s = new THREE.Shape();
      arch(s, w + t * 2, h, r + t * 1.3, y0);
      const hole = new THREE.Path();
      arch(hole, w, h, r);
      s.holes.push(hole);
      return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
    };
    // Deep recessed Gothic stained-glass lancet window facing +Z in local space, with splayed embrasure,
    // hood-moulding, keystone, label stops, stone tracery mullions/oculus, sloped sill & twin corbels.
    const lancet = (ry: number, ox: number, oy: number, oz: number, w = 1.3, h = 2.4, r = 1.0) => {
      // Dark recessed inner reveal casing backing the arch
      const reveal = archRing(w, h, r, 0.14, 0.34, 0);
      reveal.translate(0, 0, -0.02);
      cMove(revealMat, reveal, ry, ox, oy, oz);
      // Outer sculpted stone chamfered surround
      const frame = archRing(w, h, r, 0.28, 0.44, -0.18);
      frame.translate(0, 0, -0.02);
      cMove(stoneTrimMat, frame, ry, ox, oy, oz);
      // Projecting pointed drip-stone hood moulding above the springing line
      const hood = archRing(w + 0.46, h * 0.92, r + 0.34, 0.13, 0.56, h * 0.85);
      hood.translate(0, 0, 0.0);
      cMove(churchStone, hood, ry, ox, oy, oz);
      // Carved apex keystone + flanking label stops at the arch springing
      cb(stoneTrimMat, 0.28, 0.42, 0.62, 0, h + r + 0.32, 0.3, ry, ox, oy, oz);
      [-1, 1].forEach((sx) => {
        cb(stoneTrimMat, 0.22, 0.24, 0.62, sx * (w / 2 + 0.38), h * 0.85, 0.3, ry, ox, oy, oz);
        // Side jamb colonnettes framing the recessed opening
        const col = new THREE.CylinderGeometry(0.065, 0.065, h, 8);
        col.translate(sx * (w / 2 + 0.09), h / 2, 0.34);
        cMove(stoneTrimMat, col, ry, ox, oy, oz);
        cb(stoneTrimMat, 0.18, 0.14, 0.18, sx * (w / 2 + 0.09), h + 0.02, 0.34, ry, ox, oy, oz);
      });
      // UV-normalized leaded stained-glass pane recessed inside the wall reveal
      const glass = archFill(w, h, r, 0.04, true);
      glass.translate(0, 0, 0.04);
      cMove(lancetGlassMat, glass, ry, ox, oy, oz);
      // Stone tracery: central vertical mullion + paired side mullions for wide windows
      const midH = h + r * 0.36;
      cb(stoneTrimMat, 0.09, midH, 0.16, 0, midH / 2, 0.16, ry, ox, oy, oz);
      if (w >= 1.35) {
        [-1, 1].forEach((sx) => {
          cb(stoneTrimMat, 0.065, h * 0.96, 0.14, sx * w * 0.25, h * 0.48, 0.15, ry, ox, oy, oz);
        });
      }
      // Horizontal transoms & iron saddle bars
      cb(stoneTrimMat, w, 0.09, 0.16, 0, h * 0.56, 0.16, ry, ox, oy, oz);
      cb(ironMat, w, 0.045, 0.08, 0, h * 0.28, 0.12, ry, ox, oy, oz);
      cb(ironMat, w, 0.045, 0.08, 0, h * 0.82, 0.12, ry, ox, oy, oz);
      // Upper Gothic oculus stone tracery ring tucked into the pointed arch head
      const ocR = Math.min(w * 0.26, r * 0.34);
      const oc = new THREE.TorusGeometry(ocR, 0.048, 7, 16);
      oc.translate(0, h + r * 0.46, 0.16);
      cMove(stoneTrimMat, oc, ry, ox, oy, oz);
      // Crossed diagonal bracing inside the upper oculus
      cb(stoneTrimMat, 0.04, ocR * 1.9, 0.08, 0, h + r * 0.46, 0.15, ry, ox, oy, oz);
      cb(stoneTrimMat, ocR * 1.9, 0.04, 0.08, 0, h + r * 0.46, 0.15, ry, ox, oy, oz);
      // Projecting weathered sloped stone sill + carved under-corbels
      cb(stoneTrimMat, w + 0.86, 0.18, 0.64, 0, -0.09, 0.3, ry, ox, oy, oz);
      cb(churchStone, w + 0.72, 0.14, 0.5, 0, -0.24, 0.24, ry, ox, oy, oz);
      [-1, 1].forEach((sx) => {
        cb(stoneTrimMat, 0.22, 0.32, 0.38, sx * (w * 0.36), -0.34, 0.22, ry, ox, oy, oz);
      });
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
    // Ornate recessed Gothic rose window with deep stone surround, 16 voussoirs, 12 radiating tracery spokes,
    // concentric inner medallion ring, quatrefoil cusp beads, projecting sill & corbels
    const roseY = WALLTOP + 1.25;
    const roseR = 1.28;
    // Deep recessed dark backing reveal collar
    const roseBack = new THREE.TorusGeometry(roseR + 0.04, 0.16, 8, 32);
    roseBack.translate(0, roseY, BAYF + 0.03);
    cPut(revealMat, roseBack);
    // Luminous radial stained-glass rose disc set back inside the reveal
    const rose = new THREE.CircleGeometry(roseR, 36);
    rose.translate(0, roseY, BAYF + 0.07);
    cPut(roseMat, rose);
    // Outer chamfered stone surround ring + inner step moulding
    const ringOuter = new THREE.TorusGeometry(roseR + 0.22, 0.17, 10, 36);
    ringOuter.translate(0, roseY, BAYF + 0.2);
    cPut(stoneTrimMat, ringOuter);
    const ringStep = new THREE.TorusGeometry(roseR + 0.06, 0.09, 8, 32);
    ringStep.translate(0, roseY, BAYF + 0.15);
    cPut(churchStone, ringStep);
    // 16 sculpted wedge voussoir blocks ringing the exterior surround + taller apex keystone
    for (let i = 0; i < 16; i++) {
      const va = (i / 16) * Math.PI * 2;
      const isTop = i === 4;
      const vr = roseR + (isTop ? 0.36 : 0.28);
      cb(
        stoneTrimMat,
        isTop ? 0.32 : 0.22,
        isTop ? 0.42 : 0.26,
        isTop ? 0.46 : 0.32,
        Math.cos(va) * vr,
        roseY + Math.sin(va) * vr,
        BAYF + (isTop ? 0.26 : 0.2),
        0, 0, 0, 0, va - Math.PI / 2,
      );
    }
    // 12 sculpted radial stone tracery spokes + outer ring cusp eyelet rings
    for (let i = 0; i < 12; i++) {
      const sa = (i / 12) * Math.PI * 2;
      cb(
        stoneTrimMat,
        0.055,
        roseR * 0.98,
        0.13,
        Math.cos(sa) * (roseR * 0.5),
        roseY + Math.sin(sa) * (roseR * 0.5),
        BAYF + 0.12,
        0, 0, 0, 0, sa - Math.PI / 2,
      );
      const ca = ((i + 0.5) / 12) * Math.PI * 2;
      const cusp = new THREE.TorusGeometry(0.11, 0.032, 6, 12);
      cusp.translate(Math.cos(ca) * (roseR * 0.85), roseY + Math.sin(ca) * (roseR * 0.85), BAYF + 0.13);
      cPut(stoneTrimMat, cusp);
    }
    // Concentric inner wheel tracery ring + central carved rosette hub
    const innerRing = new THREE.TorusGeometry(roseR * 0.42, 0.06, 8, 28);
    innerRing.translate(0, roseY, BAYF + 0.14);
    cPut(stoneTrimMat, innerRing);
    const hubRing = new THREE.TorusGeometry(0.17, 0.048, 8, 18);
    hubRing.translate(0, roseY, BAYF + 0.16);
    cPut(goldMat, hubRing);
    // Projecting stone ledge & twin corbels beneath the rose window
    cb(stoneTrimMat, 3.2, 0.18, 0.58, 0, roseY - roseR - 0.34, BAYF + 0.24);
    [-1.05, 1.05].forEach((cx) => {
      cb(stoneTrimMat, 0.24, 0.32, 0.42, cx, roseY - roseR - 0.56, BAYF + 0.16);
    });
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
    // slit windows with stone surrounds + sloped sills on front (+Z) and side (-X) + clock
    [
      { ry: 0, ox: TX, oy: 6.2, oz: TZ + TS / 2 - 0.02 },
      { ry: -Math.PI / 2, ox: TX - TS / 2 + 0.02, oy: 6.2, oz: TZ },
    ].forEach((sl) => {
      cMove(churchStone, archRing(0.56, 1.24, 0.36, 0.14, 0.24), sl.ry, sl.ox, sl.oy, sl.oz);
      cMove(slitMat, archFill(0.5, 1.2, 0.35, 0.08), sl.ry, sl.ox, sl.oy, sl.oz);
      cb(churchStone, 0.88, 0.14, 0.3, 0, -0.06, 0.08, sl.ry, sl.ox, sl.oy, sl.oz);
    });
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

    const hageChurchGroup = new THREE.Group();
    cParts.forEach((geos, mat) => {
      const merged = mergeParts(geos);
      const m = new THREE.Mesh(merged, mat);
      m.castShadow = !isSoftwareGl && mat !== warmWinMat && mat !== roseMat && mat !== lancetGlassMat;
      m.receiveShadow = true;
      hageChurchGroup.add(m);
    });
    sendOffGroup.add(hageChurchGroup);
    buildings.hage_church = hageChurchGroup;
  }

  const dirtYard = addMesh(sendOffGroup, new THREE.CircleGeometry(9.5, 32), stdMat(0xb89664, 0.94, 0.0, dirtRoadTex), 0, 0.04, -2);
  dirtYard.rotation.x = -Math.PI / 2;
  // Segmented weathered stone curb around the parish yard, entry flagstones, splash pad & soil berms
  {
    const yCurbs: THREE.BufferGeometry[] = [];
    const yFlags: THREE.BufferGeometry[] = [];
    const yBerms: THREE.BufferGeometry[] = [];
    const curbSegs = 28;
    for (let i = 0; i < curbSegs; i++) {
      const a = (i / curbSegs) * Math.PI * 2;
      const cz = -2 + Math.sin(a) * 9.55;
      if (Math.abs(Math.cos(a)) < 0.24 && cz > 5) continue; // open gate walkway
      const c = new THREE.BoxGeometry(1.75, 0.2, 0.42);
      c.rotateY(-a + Math.PI / 2);
      c.translate(Math.cos(a) * 9.55, 0.07, cz);
      yCurbs.push(c);
    }
    // Entry flagstones leading from the church porch out through the yard gate
    for (let i = 0; i < 8; i++) {
      const f = new THREE.CylinderGeometry(0.72 + (i % 2) * 0.12, 0.8 + (i % 2) * 0.12, 0.08, 7);
      f.scale(1.42, 1, 0.88);
      f.rotateY((i % 3 - 1) * 0.18);
      f.translate(Math.sin(i * 0.9) * 0.28, 0.035, -3.2 + i * 1.48);
      yFlags.push(f);
    }
    // Splash flagstones around the village well & scattered yard cobbles
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.CylinderGeometry(0.42, 0.48, 0.06, 6);
      sp.translate(-6.4 + Math.cos(a) * 1.48, 0.035, -4.4 + Math.sin(a) * 1.48);
      yFlags.push(sp);
    }
    // Low mossy turf transition mounds hugging the outer fence & well corner
    [[-10.4, 2.2, 2.8, 0.45, 3.2], [10.8, 1.4, 2.6, 0.42, 3.0], [-9.2, -9.8, 3.2, 0.55, 2.8]].forEach(([bx, bz, rx, h, rz], idx) => {
      const bm = makeSculptedMound(rx, h, rz, idx * 1.5 + 0.2, 10, 5);
      bm.translate(bx, -0.02, bz);
      yBerms.push(bm);
    });
    addMesh(sendOffGroup, mergeParts(yCurbs), stdMat(0x9a9386, 0.9, 0.02, stoneTex), 0, 0, 0, false, true);
    addMesh(sendOffGroup, mergeParts(yFlags), stdMat(0xc0b6a6, 0.88, 0.02, cobbleTex), 0, 0, 0, false, true);
    addMesh(sendOffGroup, mergeParts(yBerms), stdMat(0x52883c, 0.94, 0.0, grassTex), 0, 0, 0, false, true);
    // Scattered clover/fern tufts along the yard curb & stone wall
    const yFern = new THREE.InstancedMesh(makeFernRosetteGeo(), stdMat(0x4c8a36, 0.92), 18);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = 10.1 + (i % 3) * 0.65;
      dummy.position.set(Math.cos(a) * r, 0.02, -2 + Math.sin(a) * r);
      dummy.rotation.set(0, i * 1.2, 0);
      dummy.scale.setScalar(0.75 + (i % 3) * 0.25);
      dummy.updateMatrix();
      yFern.setMatrixAt(i, dummy.matrix);
    }
    yFern.computeBoundingSphere();
    sendOffGroup.add(yFern);
  }
  for (let i = 0; i < 9; i++) {
    addMesh(sendOffGroup, new THREE.BoxGeometry(0.16, 1.05, 0.16), crateMat, -9 + i * 2.25, 0.52, 8);
    addMesh(sendOffGroup, new THREE.BoxGeometry(0.32, 0.18, 0.32), churchStone, -9 + i * 2.25, 0.09, 8);
  }
  addMesh(sendOffGroup, new THREE.BoxGeometry(18.2, 0.14, 0.12), crateMat, 0, 0.88, 8);
  for (let i = 0; i < 24; i++) {
    addMesh(sendOffGroup, new THREE.BoxGeometry(0.95, 0.38, 0.65), mossMat, 11 + (i % 4) * 1.8, 0.19, -8 + ((i / 4) | 0) * 2.2);
  }
  // Multi-part stone village well (masonry curb, coping rim, dark water, mortised uprights with knee braces,
  // shingled gable roof with ridge beam, windlass drum, iron crank, hanging rope & iron-hooped bucket)
  const wellGroup = new THREE.Group();
  buildings.hage_well = wellGroup;
  wellGroup.position.set(-6.4, 0, -4.4);
  const wellWaterMat = new THREE.MeshBasicMaterial({ color: 0x162b38 });
  const wellTrimStone = stdMat(0xc0baac, 0.84, 0.03, stoneTex);
  addMesh(wellGroup, new THREE.CylinderGeometry(1.16, 1.24, 0.16, 14), wellTrimStone, 0, 0.08, 0, false, true);
  addMesh(wellGroup, new THREE.CylinderGeometry(0.96, 1.04, 0.82, 14), churchStone, 0, 0.49, 0, !isSoftwareGl, true);
  const wellRim = addMesh(wellGroup, new THREE.TorusGeometry(0.92, 0.13, 8, 16), wellTrimStone, 0, 0.92, 0);
  wellRim.rotation.x = Math.PI / 2;
  addMesh(wellGroup, new THREE.CircleGeometry(0.84, 14), wellWaterMat, 0, 0.72, 0).rotation.x = -Math.PI / 2;
  // Twin mortised timber uprights + angled knee braces supporting a double-sloped shingled gable roof
  [-0.86, 0.86].forEach((px) => {
    addMesh(wellGroup, new THREE.BoxGeometry(0.18, 1.85, 0.18), crateMat, px, 1.72, 0, !isSoftwareGl, true);
    addMesh(wellGroup, new THREE.BoxGeometry(0.24, 0.16, 0.24), crateMat, px, 0.98, 0);
    // Knee brace into eaves beam
    const br = addMesh(wellGroup, new THREE.BoxGeometry(0.12, 0.62, 0.12), crateMat, px * 0.72, 2.38, 0);
    br.rotation.z = px > 0 ? 0.75 : -0.75;
  });
  addMesh(wellGroup, new THREE.BoxGeometry(2.08, 0.16, 0.22), crateMat, 0, 2.58, 0);
  // Gable roof slabs + ridge cap + triangular gable ends
  [-1, 1].forEach((rs) => {
    const slab = addMesh(wellGroup, new THREE.BoxGeometry(2.45, 0.12, 1.38), churchRoof, 0, 2.98, rs * 0.56, !isSoftwareGl, true);
    slab.rotation.x = rs * 0.62;
  });
  addMesh(wellGroup, new THREE.BoxGeometry(2.54, 0.16, 0.2), stdMat(0x3b2616, 0.86), 0, 3.38, 0);
  // Wooden windlass drum, iron crank handle, rope coil & hanging stave bucket
  addMesh(wellGroup, new THREE.CylinderGeometry(0.13, 0.13, 1.56, 10), stdMat(0x5b3b24, 0.84), 0, 1.66, 0).rotation.z = Math.PI / 2;
  addMesh(wellGroup, new THREE.TorusGeometry(0.145, 0.03, 6, 12), stdMat(0xcbb384, 0.9), 0, 1.66, 0).rotation.y = Math.PI / 2;
  addMesh(wellGroup, new THREE.BoxGeometry(0.06, 0.34, 0.06), ironMat, 1.0, 1.8, 0);
  addMesh(wellGroup, new THREE.BoxGeometry(0.24, 0.06, 0.06), ironMat, 1.12, 1.96, 0);
  addMesh(wellGroup, new THREE.CylinderGeometry(0.025, 0.025, 0.68, 6), stdMat(0xcbb384, 0.9), 0, 1.32, 0);
  addMesh(wellGroup, new THREE.CylinderGeometry(0.22, 0.17, 0.34, 10), crateMat, 0, 1.0, 0);
  const bHoop = addMesh(wellGroup, new THREE.TorusGeometry(0.205, 0.02, 6, 12), ironMat, 0, 1.08, 0);
  bHoop.rotation.x = Math.PI / 2;
  sendOffGroup.add(wellGroup);

  // Slatted wooden yard bench with trestle legs & stretcher bar
  const benchG = new THREE.Group();
  benchG.position.set(-5.5, 0, 0.4);
  [-0.18, 0, 0.18].forEach((sz) => addMesh(benchG, new THREE.BoxGeometry(2.2, 0.08, 0.16), crateMat, 0, 0.52, sz));
  [-0.82, 0.82].forEach((lx) => {
    addMesh(benchG, new THREE.BoxGeometry(0.14, 0.48, 0.52), crateMat, lx, 0.24, 0);
  });
  addMesh(benchG, new THREE.BoxGeometry(1.75, 0.08, 0.1), crateMat, 0, 0.2, 0);
  sendOffGroup.add(benchG);

  // Hooped wooden barrel with recessed top lid & braced supply crate
  const yardBarrel = new THREE.Group();
  yardBarrel.position.set(5.4, 0, -2.5);
  addMesh(yardBarrel, new THREE.CylinderGeometry(0.42, 0.4, 0.96, 12), crateMat, 0, 0.48, 0);
  addMesh(yardBarrel, new THREE.CylinderGeometry(0.45, 0.45, 0.52, 12), crateMat, 0, 0.48, 0);
  [0.16, 0.48, 0.8].forEach((hy) => {
    const h = addMesh(yardBarrel, new THREE.TorusGeometry(hy === 0.48 ? 0.455 : 0.425, 0.026, 6, 16), ironMat, 0, hy, 0);
    h.rotation.x = Math.PI / 2;
  });
  sendOffGroup.add(yardBarrel);

  const yardCrate = new THREE.Group();
  yardCrate.position.set(6.4, 0, -1.8);
  addMesh(yardCrate, new THREE.BoxGeometry(0.84, 0.78, 0.84), crateMat, 0, 0.42, 0);
  [-0.4, 0.4].forEach((sx) => [-0.4, 0.4].forEach((sz) => {
    addMesh(yardCrate, new THREE.BoxGeometry(0.11, 0.86, 0.11), stdMat(0x553620, 0.88), sx, 0.43, sz);
  }));
  [0.06, 0.8].forEach((sy) => addMesh(yardCrate, new THREE.BoxGeometry(0.92, 0.09, 0.92), stdMat(0x553620, 0.88), 0, sy, 0));
  sendOffGroup.add(yardCrate);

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
  // Deeply recessed Gothic rose window on the back wall + carved stone surround, 12 tracery spokes, sill & gilded clover cross
  const intRoseY = 4.65;
  const intRoseR = 1.42;
  const intRoseZ = -8.42;
  const intRoseBack = addMesh(churchInteriorGroup, new THREE.TorusGeometry(intRoseR + 0.08, 0.18, 8, 32), stdMat(0x201d28, 0.92), 0, intRoseY, intRoseZ - 0.04, false, false);
  intRoseBack.castShadow = false;
  addMesh(churchInteriorGroup, new THREE.CircleGeometry(intRoseR, 36), new THREE.MeshBasicMaterial({ map: roseWindowTex }), 0, intRoseY, intRoseZ, false, false);
  addMesh(churchInteriorGroup, new THREE.TorusGeometry(intRoseR + 0.16, 0.18, 10, 36), stdMat(0xc4beb0, 0.82), 0, intRoseY, intRoseZ + 0.1);
  addMesh(churchInteriorGroup, new THREE.TorusGeometry(intRoseR * 0.44, 0.06, 8, 28), stdMat(0xc4beb0, 0.82), 0, intRoseY, intRoseZ + 0.07);
  for (let i = 0; i < 12; i++) {
    const sa = (i / 12) * Math.PI * 2;
    const sp = addMesh(
      churchInteriorGroup,
      new THREE.BoxGeometry(0.055, intRoseR * 0.98, 0.1),
      stdMat(0xc4beb0, 0.82),
      Math.cos(sa) * (intRoseR * 0.5),
      intRoseY + Math.sin(sa) * (intRoseR * 0.5),
      intRoseZ + 0.06,
      false,
      false,
    );
    sp.rotation.z = sa - Math.PI / 2;
  }
  addMesh(churchInteriorGroup, new THREE.BoxGeometry(3.4, 0.18, 0.42), stdMat(0xc4beb0, 0.82), 0, intRoseY - intRoseR - 0.28, intRoseZ + 0.16);
  // Gilded clover cross mounted on a dark oak plaque below the rose window
  addMesh(churchInteriorGroup, new THREE.BoxGeometry(1.1, 1.55, 0.1), stdMat(0x3a2415, 0.86), 0, 2.15, intRoseZ + 0.02);
  addMesh(churchInteriorGroup, new THREE.BoxGeometry(0.22, 1.28, 0.12), stdMat(0xdcb452, 0.35, 0.72), 0, 2.15, intRoseZ + 0.09);
  addMesh(churchInteriorGroup, new THREE.BoxGeometry(0.84, 0.2, 0.12), stdMat(0xdcb452, 0.35, 0.72), 0, 2.4, intRoseZ + 0.09);

  // Multi-part warm stone hearth on the left wall (stepped base, flanking jambs, firebox alcove, corbeled mantel, grate & logs)
  const hearthG = new THREE.Group();
  hearthG.position.set(-7.15, 0, -2.0);
  addMesh(hearthG, new THREE.BoxGeometry(1.85, 0.22, 3.3), stdMat(0xb8b0a0, 0.86), 0.18, 0.11, 0);
  addMesh(hearthG, new THREE.BoxGeometry(1.15, 2.1, 0.65), churchStone, 0, 1.15, -1.08);
  addMesh(hearthG, new THREE.BoxGeometry(1.15, 2.1, 0.65), churchStone, 0, 1.15, 1.08);
  addMesh(hearthG, new THREE.BoxGeometry(1.25, 0.65, 2.9), churchStone, 0, 2.02, 0);
  addMesh(hearthG, new THREE.BoxGeometry(0.95, 5.1, 2.1), churchStone, -0.1, 4.9, 0); // tapering chimney breast
  addMesh(hearthG, new THREE.BoxGeometry(1.52, 0.24, 3.2), stdMat(0x4b311e, 0.84), 0.18, 2.38, 0); // timber mantel shelf
  addMesh(hearthG, new THREE.BoxGeometry(0.5, 1.48, 1.5), new THREE.MeshBasicMaterial({ color: 0x160e10 }), 0.24, 0.96, 0);
  // Firewood logs & iron grate
  [-0.22, 0.22].forEach((lz) => {
    const log = addMesh(hearthG, new THREE.CylinderGeometry(0.11, 0.12, 0.92, 7), stdMat(0x3a2415, 0.92), 0.42, 0.32, lz);
    log.rotation.x = Math.PI / 2 + lz * 0.6;
  });
  addMesh(hearthG, new THREE.BoxGeometry(0.06, 0.34, 1.12), ironMat, 0.56, 0.32, 0);
  churchInteriorGroup.add(hearthG);
  // Multi-layered dancing hearth fire nestled inside the firewood logs
  const { outerMain: hearthFlame } = createLayeredFlame(churchInteriorGroup, -6.68, 0.38, -2.0, 1.12, 'hage', true, 0.28);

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
    addMesh(churchInteriorGroup, new THREE.CylinderGeometry(0.11, 0.14, 0.06, 8), stdMat(0xd6b55a, 0.35, 0.72), cx, 0.99, -0.5);
    addMesh(churchInteriorGroup, new THREE.CylinderGeometry(0.06, 0.07, 0.28, 8), stdMat(0xf4ead2, 0.8), cx, 1.12, -0.5);
    const { outerMain: candleFlame } = createLayeredFlame(churchInteriorGroup, cx, 1.25, -0.5, 0.28, 'hage', true, 0.24);
    churchFlames.push(candleFlame);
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

  // Forest stream cutting under z = -12 + wooden plank footbridge + rocky river banks
  const wildStream = addMesh(wildGroup, new THREE.PlaneGeometry(58, 4.6), stdMat(0xffffff, 0.22, 0.14, waterTex), 0, 0.02, -12);
  wildStream.rotation.x = -Math.PI / 2;
  addMesh(wildGroup, new THREE.BoxGeometry(6.4, 0.28, 5.4), crateMat, 0, 0.22, -12);
  [-2.95, 2.95].forEach((bx) => {
    addMesh(wildGroup, new THREE.BoxGeometry(0.22, 0.95, 5.2), crateMat, bx, 0.65, -12);
  });
  // Undulating mossy forest berms, stream cobble banks, bridge abutment logs, roadside stones & fern rosettes
  {
    const wBermsA: THREE.BufferGeometry[] = [];
    const wBermsB: THREE.BufferGeometry[] = [];
    const wBankRocks: THREE.BufferGeometry[] = [];
    const wCurbs: THREE.BufferGeometry[] = [];
    // Flanking forest floor berms along both sides of the trail (skipping stream z=-12 & campfire clearing)
    for (let i = 0; i < 14; i++) {
      const bz = 14 - i * 5.2;
      if (Math.abs(bz + 12) < 4.5) continue;
      [-1, 1].forEach((s) => {
        if (s > 0 && Math.abs(bz - 2) < 4.6) return;
        const m = makeSculptedMound(3.4 + (i % 3) * 0.9, 0.62 + (i % 4) * 0.22, 3.8 + (i % 2) * 1.1, i * 1.7 + s, 10, 5);
        m.translate(s * (7.2 + (i % 3) * 1.8), -0.05, bz);
        ((i + (s > 0 ? 1 : 0)) % 2 === 0 ? wBermsA : wBermsB).push(m);
      });
    }
    // Layered river boulders framing both banks of the forest stream
    for (let i = 0; i < 24; i++) {
      const rx = -22 + i * 1.9;
      if (Math.abs(rx) < 3.5) continue;
      [-14.3, -9.7].forEach((rz, bi) => {
        const st = new THREE.DodecahedronGeometry(0.42 + ((i + bi) % 3) * 0.2, 0);
        st.scale(1.3, 0.56, 0.92);
        st.rotateY(i * 0.9 + bi);
        st.translate(rx, 0.14, rz + (bi === 0 ? -0.25 : 0.25));
        wBankRocks.push(st);
      });
    }
    // Timber stepping-plank curbs lining both edges of Wilderness Road
    for (let i = 0; i < 24; i++) {
      const lz = 16 - i * 3.4;
      if (Math.abs(lz + 12) < 3.6) continue;
      [-1, 1].forEach((s) => {
        const st = new THREE.DodecahedronGeometry(0.26 + (i % 3) * 0.08, 0);
        st.scale(1.3, 0.44, 1.0);
        st.rotateY(i * 1.1 + s);
        st.translate(s * 3.55, 0.06, lz);
        wCurbs.push(st);
      });
    }
    // Bridge approach ramps grounding the deck to the dirt road
    [-14.75, -9.25].forEach((az) => {
      const ramp = new THREE.BoxGeometry(6.3, 0.18, 0.72);
      ramp.rotateX(az < -12 ? -0.24 : 0.24);
      ramp.translate(0, 0.14, az);
      wCurbs.push(ramp);
    });
    addMesh(wildGroup, mergeParts(wBermsA), stdMat(0x456e35, 0.94, 0.0, grassTex), 0, 0, 0, false, true);
    addMesh(wildGroup, mergeParts(wBermsB), stdMat(0x527d3c, 0.94, 0.0, grassTex), 0, 0, 0, false, true);
    addMesh(wildGroup, mergeParts(wBankRocks), rockMatB, 0, 0, 0, false, true);
    addMesh(wildGroup, mergeParts(wCurbs), rockMatA, 0, 0, 0, false, true);

    addGroundLog(wildGroup, -5.8, -4.4, 0.65, 3.8, 0.34, trunkMat, mossMat, true);
    addGroundLog(wildGroup, 6.6, -19.5, -0.48, 4.1, 0.36, trunkMat, mossMat, true);

    const wFerns = new THREE.InstancedMesh(makeFernRosetteGeo(), stdMat(0x3f7531, 0.92), 140);
    for (let i = 0; i < 140; i++) {
      const s = i % 2 ? 1 : -1;
      const fx = s * (4.1 + Math.random() * 14);
      const fz = -50 + Math.random() * 64;
      if (Math.abs(fz + 12) < 2.8) continue;
      if (s > 0 && Math.hypot(fx - 2, fz - 2) < 3.4) continue;
      dummy.position.set(fx, 0.02, fz);
      dummy.rotation.set(0, Math.random() * 6.28, 0);
      dummy.scale.setScalar(0.8 + Math.random() * 0.75);
      dummy.updateMatrix();
      wFerns.setMatrixAt(i, dummy.matrix);
    }
    wFerns.computeBoundingSphere();
    wildGroup.add(wFerns);
  }

  // Multi-tier instanced pine forest along Wilderness Road (flared roots + 5 scalloped drooping bough skirts)
  const wildPineGeos = makePineGeos(2.2, 1.48, 5, false);
  const pineTrunks = new THREE.InstancedMesh(wildPineGeos.trunkGeo, trunkMat, 80);
  const pineCanopies = new THREE.InstancedMesh(wildPineGeos.canopyGeo, stdMat(0xffffff, 0.92), 80);
  for (let i = 0; i < 80; i++) {
    const s = i % 2 ? 1 : -1;
    const px = s * (7.5 + Math.random() * 20);
    const pz = -60 + Math.random() * 76;
    if (Math.abs(pz + 12) < 3.4) continue;
    const scVal = 0.8 + Math.random() * 1.1;
    dummy.position.set(px, 0, pz);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(scVal, scVal * (0.9 + Math.random() * 0.22), scVal);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(i, dummy.matrix);
    pineCanopies.setMatrixAt(i, dummy.matrix);
    pineCanopies.setColorAt(i, cTmp.setHex(foliageColors[i % foliageColors.length]));
  }
  pineTrunks.computeBoundingSphere();
  pineCanopies.computeBoundingSphere();
  wildGroup.add(pineTrunks);
  wildGroup.add(pineCanopies);

  // Multi-part campfire: angular faceted stone ring, ash/ember mound, 4 crossed split logs & dancing layered fire
  const coalMat = new THREE.MeshStandardMaterial({ color: 0x261a18, emissive: 0xd94114, emissiveIntensity: 0.72, roughness: 0.95 });
  for (let i = 0; i < 10; i++) {
    const ra = (i / 10) * Math.PI * 2;
    const rad = 0.98 + (i % 2) * 0.08;
    const st = addMesh(
      wildGroup,
      new THREE.DodecahedronGeometry(0.24 + (i % 3) * 0.05, 0),
      i % 2 ? rockMatA : rockMatB,
      2 + Math.cos(ra) * rad,
      0.16,
      2 + Math.sin(ra) * rad,
    );
    st.scale.set(1.2, 0.72, 1.0);
    st.rotation.set(i * 0.4, ra, i * 0.25);
  }
  addMesh(wildGroup, new THREE.CylinderGeometry(0.68, 0.88, 0.14, 10), stdMat(0x28211f, 0.96), 2, 0.07, 2);
  addMesh(wildGroup, new THREE.DodecahedronGeometry(0.46, 0), coalMat, 2, 0.18, 2).scale.y = 0.48;
  for (let li = 0; li < 4; li++) {
    const la = (li / 4) * Math.PI * 2 + 0.3;
    const log = addMesh(wildGroup, new THREE.CylinderGeometry(0.085, 0.115, 1.28, 7), trunkMat, 2 + Math.cos(la) * 0.24, 0.28, 2 + Math.sin(la) * 0.24);
    log.rotation.order = 'YXZ';
    log.rotation.y = -la;
    log.rotation.z = 1.08;
  }
  const campFlameBuilt = createLayeredFlame(wildGroup, 2, 0.22, 2, 1.42, 'wild', true, 0.3);
  const flameOuter = campFlameBuilt.outerMain;
  const flameInner = campFlameBuilt.core;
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

    // --- Framed, deeply recessed leaded windows (reveal + leaded glass + mullions + saddle bar + sill/corbels + lintel/keystone + paneled shutters) ---
    const addWindow = (nx: number, nz: number, px: number, pz: number, cy: number, ww: number, hh: number, planter: boolean) => {
      const bar = 0.13;
      // Dark interior reveal backing behind frame
      fbox(winRecessMat, nx, nz, px, pz, cy, 0.08, hh + bar * 0.6, ww + bar * 0.6, -0.01);
      fbox(darkWoodMat, nx, nz, px, pz, cy + hh / 2 + bar / 2, 0.22, bar, ww + bar * 2, 0.11);
      fbox(darkWoodMat, nx, nz, px, pz, cy - hh / 2 - bar / 2, 0.22, bar, ww + bar * 2, 0.11);
      // Moulded header lintel + central keystone
      fbox(ruinStoneMat, nx, nz, px, pz, cy + hh / 2 + bar * 1.4, 0.3, 0.15, ww + bar * 2 + 0.22, 0.15);
      fbox(winLintelMat, nx, nz, px, pz, cy + hh / 2 + bar * 1.45, 0.34, 0.24, 0.22, 0.18);
      [-1, 1].forEach((s) => {
        const tx = -nz * s * (ww / 2 + bar / 2);
        const tz = nx * s * (ww / 2 + bar / 2);
        fbox(darkWoodMat, nx, nz, px + tx, pz + tz, cy, 0.22, hh, bar, 0.11);
        // paneled louvered shutters open against the wall beside the window + iron hinge straps
        const sx2 = -nz * s * (ww / 2 + bar + ww * 0.25);
        const sz2 = nx * s * (ww / 2 + bar + ww * 0.25);
        fbox(shutterMats[idx % shutterMats.length], nx, nz, px + sx2, pz + sz2, cy, 0.07, hh, ww * 0.5, 0.04);
        fbox(winBarMat, nx, nz, px + sx2, pz + sz2, cy + hh * 0.28, 0.09, 0.045, ww * 0.42, 0.055);
        fbox(winBarMat, nx, nz, px + sx2, pz + sz2, cy - hh * 0.28, 0.09, 0.045, ww * 0.42, 0.055);
      });
      fbox(warmWinMat, nx, nz, px, pz, cy, 0.04, hh, ww, 0.04); // leaded diamond-pane glass sunk behind the frame
      fbox(darkWoodMat, nx, nz, px, pz, cy, 0.11, hh, 0.06, 0.08); // vertical mullion
      fbox(darkWoodMat, nx, nz, px, pz, cy + hh * 0.08, 0.11, 0.06, ww, 0.08); // transom
      fbox(winBarMat, nx, nz, px, pz, cy - hh * 0.22, 0.07, 0.03, ww, 0.065); // iron saddle bar
      fbox(ruinStoneMat, nx, nz, px, pz, cy - hh / 2 - bar - 0.07, 0.42, 0.14, ww + 0.5, 0.2); // stone sill
      // Twin sill corbel brackets
      [-1, 1].forEach((s) => {
        const cx2 = -nz * s * (ww * 0.36);
        const cz2 = nx * s * (ww * 0.36);
        fbox(ruinStoneMat, nx, nz, px + cx2, pz + cz2, cy - hh / 2 - bar - 0.22, 0.24, 0.18, 0.14, 0.12);
      });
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
  buildings.capital_clocktower = clockSquare;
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
  // Glowing blacksmith coal bed + multi-layered roaring forge flame
  addMesh(forgeGroup, new THREE.BoxGeometry(1.36, 0.22, 0.96), coalMat, 0.9, 1.46, -0.8);
  const { outerMain: forgeFlame } = createLayeredFlame(forgeGroup, 0.9, 1.52, -0.8, 1.38, 'capital', true, 0.32);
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
  buildings.capital_fountain = fountainGroup;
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
  buildings.capital_cathedral = cathedral;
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
  // Recessed Gothic stained-glass rose window with 16 voussoirs, 12 tracery spokes, corbelled ledge & flanking tall lancets
  addMesh(cathedral, new THREE.TorusGeometry(2.72, 0.34, 8, 36), winRecessMat, 0, 13.0, -5.94, false, false);
  addMesh(cathedral, new THREE.CircleGeometry(2.6, 36), new THREE.MeshBasicMaterial({ map: roseWindowTex }), 0, 13.0, -6.02, false, false);
  addMesh(cathedral, new THREE.TorusGeometry(2.78, 0.28, 10, 36), stdMat(0xe6be4c, 0.35, 0.68), 0, 13.0, -6.08);
  addMesh(cathedral, new THREE.TorusGeometry(1.18, 0.1, 6, 24), stdMat(0xc4beb0, 0.82), 0, 13.0, -6.07);
  for (let i = 0; i < 16; i++) {
    const va = (i / 16) * Math.PI * 2;
    const vb = addMesh(cathedral, new THREE.BoxGeometry(0.38, 0.52, 0.34), capitalStoneMat, Math.cos(va) * 3.04, 13.0 + Math.sin(va) * 3.04, -6.06);
    vb.rotation.z = va - Math.PI / 2;
  }
  for (let i = 0; i < 6; i++) {
    const sp = addMesh(cathedral, new THREE.BoxGeometry(0.11, 5.1, 0.12), stdMat(0xc4beb0, 0.82), 0, 13.0, -6.06, false, false);
    sp.rotation.z = (i * Math.PI) / 6;
  }
  addMesh(cathedral, new THREE.BoxGeometry(5.6, 0.32, 0.64), capitalStoneMat, 0, 9.6, -6.08);
  // Belfry Gothic stained-glass lancets on both twin towers
  [-5.2, 5.2].forEach((tx) => {
    addGothicArchWindow(cathedral, tx, 27.5, -7.75, 1.85, 5.6, { ry: Math.PI, frameMat: capitalStoneMat, trimMat: winLintelMat, glassMat: towerStainedMat, mullions: 1 });
    addGothicArchWindow(cathedral, tx, 15.2, -7.75, 1.65, 4.8, { ry: Math.PI, frameMat: capitalStoneMat, trimMat: winLintelMat, glassMat: towerStainedMat, mullions: 1 });
  });
  addMesh(cathedral, new THREE.BoxGeometry(3.6, 5.4, 0.6), stdMat(0x523220, 0.85), 0, 2.9, -5.96);
  capitalGroup.add(cathedral);
  pushCapitalBox(-35.5, 65.5, 16.2, 14.2);

  // === NEW OUTER WARD LANDMARK 3: Grand Bazaar Rotunda Pavilion (real-life grand arcade!) ===
  const bazaar = new THREE.Group();
  buildings.capital_rotunda = bazaar;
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
  buildings.capital_windmill = capWindmillGroup;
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
  buildings.capital_barracks = barracksGroup;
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
  // Recessed Clover Castle Gothic rose window with 16 voussoirs, 12 tracery spokes & corbelled ledge
  addMesh(capitalGroup, new THREE.TorusGeometry(3.32, 0.38, 8, 36), winRecessMat, 0, 22.0, -56.98, false, false);
  addMesh(capitalGroup, new THREE.CircleGeometry(3.2, 36), new THREE.MeshBasicMaterial({ map: roseWindowTex }), 0, 22.0, -56.9, false, false);
  addMesh(capitalGroup, new THREE.TorusGeometry(3.45, 0.34, 10, 36), stdMat(0xe6c14a, 0.38, 0.65), 0, 22.0, -56.82);
  addMesh(capitalGroup, new THREE.TorusGeometry(1.42, 0.12, 6, 24), stdMat(0xd6cfc0, 0.82), 0, 22.0, -56.84);
  for (let i = 0; i < 16; i++) {
    const va = (i / 16) * Math.PI * 2;
    const vb = addMesh(capitalGroup, new THREE.BoxGeometry(0.46, 0.62, 0.38), capitalStoneMat, Math.cos(va) * 3.74, 22.0 + Math.sin(va) * 3.74, -56.82);
    vb.rotation.z = va - Math.PI / 2;
  }
  for (let i = 0; i < 6; i++) {
    const sp = addMesh(capitalGroup, new THREE.BoxGeometry(0.14, 6.2, 0.14), stdMat(0xd6cfc0, 0.82), 0, 22.0, -56.85, false, false);
    sp.rotation.z = (i * Math.PI) / 6;
  }
  addMesh(capitalGroup, new THREE.BoxGeometry(6.8, 0.38, 0.72), capitalStoneMat, 0, 18.0, -56.78);
  // Keep & turret tall arched stained-glass/leaded Gothic windows
  [-12.5, -5.8, 5.8, 12.5].forEach((wx) => {
    addGothicArchWindow(capitalGroup, wx, 13.8, -56.95, 2.2, 6.0, { frameMat: capitalStoneMat, trimMat: winLintelMat, glassMat: warmWinMat, mullions: 1 });
  });
  [-1, 1].forEach((s) => {
    addMesh(capitalGroup, new THREE.CylinderGeometry(3.6, 4.1, 38, 12), castleWhiteMat, s * 13.8, 19.0, -66);
    addMesh(capitalGroup, new THREE.ConeGeometry(4.8, 11.2, 12), royalRoofBlue, s * 13.8, 43.4, -66);
    addGothicArchWindow(capitalGroup, s * 13.8, 28.0, -62.2, 1.75, 5.2, { frameMat: capitalStoneMat, trimMat: winLintelMat, glassMat: towerStainedMat, mullions: 1 });
    addMesh(capitalGroup, new THREE.CylinderGeometry(2.6, 3.0, 30, 10), castleWhiteMat, s * 20.5, 15.0, -69);
    addMesh(capitalGroup, new THREE.ConeGeometry(3.5, 8.6, 10), royalRoofRed, s * 20.5, 34.2, -69);
    addGothicArchWindow(capitalGroup, s * 20.5, 22.0, -66.15, 1.35, 4.0, { frameMat: capitalStoneMat, trimMat: winLintelMat, glassMat: warmWinMat, mullions: 1 });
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
  buildings.capital_gate = gateGroup;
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

  // Redesigned Royal Clover Kingdom inlaid stone combat floor (r = 30.2)
  const coloBaseMat = stdMat(0xcbb996, 0.88, 0.04, coloBorderTex, true);
  addMesh(coloGroup, new THREE.CylinderGeometry(30.25, 30.25, 0.24, 72), coloBaseMat, 0, 0.02, -1, false, true);

  const arenaFloorMat = new THREE.MeshStandardMaterial({
    map: coloFloorTex,
    roughness: 0.78,
    metalness: 0.08,
  });
  const arenaFloorDisc = addMesh(coloGroup, new THREE.CircleGeometry(30.2, 72), arenaFloorMat, 0, 0.143, -1, false, true);
  arenaFloorDisc.rotation.x = -Math.PI / 2;

  const arenaBorderMat = stdMat(0xded1b8, 0.84, 0.05, coloBorderTex, true);
  const arenaApron = addMesh(coloGroup, new THREE.RingGeometry(29.9, 32.6, 72), arenaBorderMat, 0, 0.146, -1, false, true);
  arenaApron.rotation.x = -Math.PI / 2;

  // Raised sculpted brass/gold inlay trim rings catching sunlight across the arena floor
  const goldTrimMat = stdMat(0xdcb452, 0.36, 0.66);
  const darkMarbleTrimMat = stdMat(0x25383e, 0.55, 0.22);
  [
    { r: 9.75, tube: 0.075, y: 0.155 },
    { r: 19.65, tube: 0.085, y: 0.155 },
    { r: 29.95, tube: 0.16, y: 0.175 },
  ].forEach(({ r, tube, y }) => {
    const tr = addMesh(coloGroup, new THREE.TorusGeometry(r, tube, 8, 96), goldTrimMat, 0, y, -1, false, true);
    tr.rotation.x = Math.PI / 2;
  });
  const outerCurb = addMesh(coloGroup, new THREE.TorusGeometry(30.25, 0.2, 8, 96), darkMarbleTrimMat, 0, 0.16, -1, false, true);
  outerCurb.rotation.x = Math.PI / 2;

  const innerRimBand = addMesh(coloGroup, new THREE.TorusGeometry(32.15, 0.38, 8, 96), goldTrimMat, 0, 0.28, -1);
  innerRimBand.rotation.x = Math.PI / 2;

  // 8 subtle flush brass compass studs marking the duel ring axes
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const sx = Math.cos(a) * 19.65;
    const sz = -1 + Math.sin(a) * 19.65;
    const stud = addMesh(coloGroup, new THREE.CylinderGeometry(0.32, 0.42, 0.08, 6), goldTrimMat, sx, 0.16, sz, false, true);
    stud.rotation.y = -a;
  }

  // 4 cardinal pale marble entrance threshold slabs linking tunnels to the floor causeways
  for (let d = 0; d < 4; d++) {
    const a = (d * Math.PI) / 2;
    const th = addMesh(
      coloGroup,
      new THREE.BoxGeometry(3.8, 0.09, 2.4),
      arenaBorderMat,
      Math.cos(a) * 30.8,
      0.16,
      -1 + Math.sin(a) * 30.8,
      false,
      true,
    );
    th.rotation.y = -a + Math.PI / 2;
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

  // 8 Multi-part Flaming Iron Braziers (stepped stone plinth, iron tripod legs, ribbed bowl, glowing coals & layered fire)
  const coloFlames: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const bx = Math.cos(a) * 31.2;
    const bz = -1 + Math.sin(a) * 31.2;
    addMesh(coloGroup, new THREE.CylinderGeometry(0.68, 0.78, 0.26, 8), stoneStairMat, bx, 0.13, bz);
    addMesh(coloGroup, new THREE.CylinderGeometry(0.46, 0.62, 1.0, 8), stoneStairMat, bx, 0.74, bz);
    addMesh(coloGroup, new THREE.CylinderGeometry(0.68, 0.34, 0.44, 10), ironMat, bx, 1.46, bz);
    addMesh(coloGroup, new THREE.TorusGeometry(0.68, 0.06, 6, 14), ironMat, bx, 1.66, bz).rotation.x = Math.PI / 2;
    addMesh(coloGroup, new THREE.DodecahedronGeometry(0.46, 0), coalMat, bx, 1.66, bz).scale.y = 0.45;
    const { outerMain } = createLayeredFlame(coloGroup, bx, 1.72, bz, 1.48, 'colo', true, 0.32);
    coloFlames.push(outerMain);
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

  // Multi-part Ancient World Tree (7 twisting buttress roots, gnarled trunk, 5 forked boughs,
  // layered emerald-to-sunlit-gold canopy puffs & hanging mana-vine tendrils)
  const barkMat = stdMat(0x5b3d26, 0.92);
  const barkShadeMat = stdMat(0x3f2918, 0.95);
  const wtTrunkGeos: THREE.BufferGeometry[] = [];
  const mainStem = new THREE.CylinderGeometry(1.15, 2.35, 9.6, 12, 3);
  mainStem.translate(0, 4.8, 0);
  wtTrunkGeos.push(mainStem);
  for (let r = 0; r < 7; r++) {
    const ra = (r / 7) * Math.PI * 2;
    const root = new THREE.ConeGeometry(0.72, 3.8, 7);
    root.rotateZ(Math.PI * 0.32);
    root.rotateY(ra);
    root.translate(Math.cos(ra) * 1.9, 1.05, -Math.sin(ra) * 1.9);
    wtTrunkGeos.push(root);
  }
  const wtTips: Array<[number, number, number, number]> = [[0, 11.4, 0, 4.4]];
  for (let b = 0; b < 5; b++) {
    const ba = (b / 5) * Math.PI * 2 + 0.3;
    const tilt = 0.72 + (b % 2) * 0.14;
    const bLen = 4.6 + (b % 2) * 0.9;
    const limb = new THREE.CylinderGeometry(0.32, 0.68, bLen, 8);
    limb.translate(0, bLen * 0.5, 0);
    limb.rotateZ(-tilt);
    limb.rotateY(ba);
    limb.translate(0, 6.9 + (b % 2) * 0.7, 0);
    wtTrunkGeos.push(limb);
    wtTips.push([
      Math.cos(ba) * Math.sin(tilt) * bLen * 0.9,
      6.9 + (b % 2) * 0.7 + Math.cos(tilt) * bLen * 0.9,
      -Math.sin(ba) * Math.sin(tilt) * bLen * 0.9,
      3.15 + (b % 2) * 0.45,
    ]);
  }
  addMesh(worldTreeGroup, mergeParts(wtTrunkGeos), barkMat, 0, 0, 0, !isSoftwareGl, true);
  // Subtle bark collar rings along the ancient trunk
  [2.6, 5.2, 7.6].forEach((ry, ri) => {
    const collar = addMesh(worldTreeGroup, new THREE.TorusGeometry(1.75 - ri * 0.25, 0.14, 6, 12), barkShadeMat, 0, ry, 0);
    collar.rotation.x = Math.PI / 2;
  });
  // Layered shaded canopy puffs at every forked bough tip
  const wtDark: THREE.BufferGeometry[] = [];
  const wtMid: THREE.BufferGeometry[] = [];
  const wtGold: THREE.BufferGeometry[] = [];
  wtTips.forEach(([cx, cy, cz, cr], ti) => {
    const d1 = new THREE.IcosahedronGeometry(cr, 1);
    d1.scale(1.15, 0.72, 1.1);
    d1.rotateY(ti * 1.1);
    d1.translate(cx, cy - 0.35, cz);
    wtDark.push(d1);

    const m1 = new THREE.IcosahedronGeometry(cr * 0.85, 1);
    m1.scale(1.06, 0.78, 1.04);
    m1.translate(cx * 0.9, cy + 0.55, cz * 0.9);
    wtMid.push(m1);

    if (ti < 3) {
      const g1 = new THREE.IcosahedronGeometry(cr * 0.62, 1);
      g1.scale(1.0, 0.74, 1.0);
      g1.translate(cx * 0.55, cy + 1.45, cz * 0.55);
      wtGold.push(g1);
    }
  });
  addMesh(worldTreeGroup, mergeParts(wtDark), stdMat(0x256934, 0.92), 0, 0, 0);
  addMesh(worldTreeGroup, mergeParts(wtMid), stdMat(0x3a9147, 0.86), 0, 0, 0);
  addMesh(worldTreeGroup, mergeParts(wtGold), stdMat(0x69b859, 0.8), 0, 0, 0);
  // Hanging luminous mana-vine tendrils around the outer canopy
  for (let vi = 0; vi < 8; vi++) {
    const va = (vi / 8) * Math.PI * 2;
    const vLen = 2.6 + (vi % 3) * 0.8;
    addMesh(worldTreeGroup, new THREE.CylinderGeometry(0.05, 0.02, vLen, 5), stdMat(0x7be884, 0.6, 0.1), Math.cos(va) * 3.8, 7.6 - vLen * 0.4, Math.sin(va) * 3.8, false, false);
  }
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
  const bbYard = addMesh(bullsExtGroup, new THREE.CylinderGeometry(12.8, 13.4, 0.1, 36), stdMat(0x9a8262, 0.92, 0.02, dirtRoadTex), 0, 0.015, 1.2, false, true);
  bbYard.receiveShadow = true;
  // Broad curved cobblestone driveway approaching the grand entrance porch
  for (let i = 0; i < 10; i++) {
    const stone = addMesh(bullsExtGroup, new THREE.BoxGeometry(5.2 - i * 0.1, 0.12, 2.2), bullStoneMat, Math.sin(i * 0.35) * 0.7, 0.03, 18.0 - i * 2.5, false, true);
    stone.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.04;
  }
  // Worn stone curb ring framing the training yard, mossy estate berms, slate outcrops & wild ferns
  {
    const bbCurbs: THREE.BufferGeometry[] = [];
    const bbBerms: THREE.BufferGeometry[] = [];
    const bbSegs = 28;
    for (let i = 0; i < bbSegs; i++) {
      const a = (i / bbSegs) * Math.PI * 2;
      const cz = 1.2 + Math.sin(a) * 12.95;
      if (Math.abs(Math.cos(a)) < 0.3 && cz > 9) continue; // open entrance driveway
      const c = new THREE.BoxGeometry(2.1, 0.24, 0.48);
      c.rotateY(-a + Math.PI / 2);
      c.translate(Math.cos(a) * 12.95, 0.09, cz);
      bbCurbs.push(c);
    }
    [
      [-21, -2, 7.5, 1.5, 6.2], [22, -3, 7.8, 1.6, 6.5],
      [-18, 10, 6.2, 1.1, 5.2], [19, 10.5, 6.4, 1.15, 5.4],
      [-29, 7, 8.8, 2.1, 7.8], [30, 6, 9.0, 2.0, 8.0],
    ].forEach(([bx, bz, rx, h, rz], idx) => {
      const m = makeSculptedMound(rx, h, rz, idx * 2.2 + 0.5, 10, 5);
      m.translate(bx, -0.04, bz);
      bbBerms.push(m);
    });
    addMesh(bullsExtGroup, mergeParts(bbCurbs), bullStoneMat, 0, 0, 0, false, true);
    addMesh(bullsExtGroup, mergeParts(bbBerms), stdMat(0x2f432b, 0.95, 0.0, grassTex), 0, 0, 0, false, true);
    [[-14.8, 4.5, 1.3], [15.4, 3.8, 1.25], [-16.2, -5.2, 1.45], [17.0, -6.2, 1.35]].forEach(([ox, oz, sc], idx) => {
      addStoneOutcrop(bullsExtGroup, ox, oz, sc, bullStoneMat, rockMatB, stdMat(0x3a5233, 0.94), idx * 1.4);
    });
    addGroundLog(bullsExtGroup, -13.6, 8.4, 0.35, 3.8, 0.34, bullDarkWoodMat, stdMat(0x3d5c32, 0.94), true);
    const bbFerns = new THREE.InstancedMesh(makeFernRosetteGeo(), stdMat(0x35532c, 0.94), 56);
    for (let i = 0; i < 56; i++) {
      const a = (i / 56) * Math.PI * 2;
      const r = 13.8 + (i % 4) * 2.6;
      dummy.position.set(Math.cos(a) * r, 0.02, 1.2 + Math.sin(a) * r);
      dummy.rotation.set(0, i * 1.4, 0);
      dummy.scale.setScalar(0.85 + (i % 3) * 0.35);
      dummy.updateMatrix();
      bbFerns.setMatrixAt(i, dummy.matrix);
    }
    bbFerns.computeBoundingSphere();
    bullsExtGroup.add(bbFerns);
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
  // Upper-story leaded Gothic mansion windows across the broad timber facade
  [-10.2, -5.2, 0, 5.2, 10.2].forEach((wx) => {
    addCasementWindow(bbUpperCenter, wx, 0.2, 7.26, 2.35, 3.3, { frameMat: bullDarkWoodMat, sillMat: bullStoneMat, shutterMat: bullWoodMat, mullions: 1, transoms: 2, keystone: true });
  });
  bullsExtGroup.add(bbUpperCenter);

  // Towering crooked central mansion spire rising ~37m high!
  const bbSpire = new THREE.Group();
  bbSpire.position.set(-3.8, 25.8, -19.2);
  bbSpire.rotation.z = 0.085;
  addMesh(bbSpire, new THREE.BoxGeometry(8.2, 10.8, 8.2), bullWallMat, 0, 0, 0);
  addMesh(bbSpire, new THREE.BoxGeometry(9.0, 0.55, 9.0), bullDarkWoodMat, 0, 5.2, 0);
  addMesh(bbSpire, new THREE.ConeGeometry(7.2, 10.2, 4), bullSlateMat, 0, 10.2, 0).rotation.y = Math.PI / 4;
  addGothicArchWindow(bbSpire, 0, 1.0, 4.12, 2.0, 3.1, { frameMat: bullDarkWoodMat, trimMat: bullStoneMat, glassMat: warmWinMat, mullions: 1 });
  bullsExtGroup.add(bbSpire);

  // Secondary crooked side dormer turret jutting right above main roof
  const bbMidTurret = new THREE.Group();
  bbMidTurret.position.set(7.6, 23.6, -16.8);
  bbMidTurret.rotation.z = -0.075;
  addMesh(bbMidTurret, new THREE.BoxGeometry(5.6, 7.4, 5.6), bullWallMat, 0, 0, 0);
  addMesh(bbMidTurret, new THREE.ConeGeometry(5.0, 6.8, 4), bullSlateMat, 0, 7.0, 0).rotation.y = Math.PI / 4;
  addCasementWindow(bbMidTurret, 0, 0.6, 2.82, 1.45, 2.05, { frameMat: bullDarkWoodMat, sillMat: bullStoneMat, mullions: 1, transoms: 1, keystone: true });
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
    [5.8, -0.2, -5.8].forEach((wy) => {
      addCasementWindow(bbLeftWing, wx, wy, 6.32, 2.2, 3.0, { frameMat: bullDarkWoodMat, sillMat: bullStoneMat, shutterMat: bullWoodMat, mullions: 1, transoms: 1, keystone: true });
    });
  });
  bullsExtGroup.add(bbLeftWing);

  // Far-left cylindrical turret annex
  const bbFarLeftTower = new THREE.Group();
  bbFarLeftTower.position.set(-25.8, 0, -14.8);
  addMesh(bbFarLeftTower, new THREE.CylinderGeometry(4.2, 4.8, 20.0, 10), bullStoneMat, 0, 10.0, 0);
  addMesh(bbFarLeftTower, new THREE.ConeGeometry(5.8, 8.6, 10), bullSlateMat, 0, 24.1, 0);
  addGothicArchWindow(bbFarLeftTower, 0.8, 15.2, 4.24, 1.65, 2.6, { frameMat: bullDarkWoodMat, trimMat: bullStoneMat, glassMat: warmWinMat, mullions: 1 });
  bullsExtGroup.add(bbFarLeftTower);

  // Sprawling RIGHT MANSION WING & Twin Cylindrical Stone Watchtowers connected by timber walkway!
  const bbRightTower = new THREE.Group();
  bbRightTower.position.set(17.8, 0, -15.4);
  addMesh(bbRightTower, new THREE.CylinderGeometry(5.8, 6.6, 25.0, 12), bullStoneMat, 0, 12.5, 0);
  addMesh(bbRightTower, new THREE.CylinderGeometry(6.8, 6.5, 0.85, 12), bullDarkWoodMat, 0, 18.8, 0);
  addMesh(bbRightTower, new THREE.ConeGeometry(7.9, 11.4, 12), bullSlateMat, 0, 30.6, 0);
  addGothicArchWindow(bbRightTower, -0.8, 21.2, 5.86, 2.25, 3.6, { frameMat: bullDarkWoodMat, trimMat: bullStoneMat, glassMat: warmWinMat, mullions: 1 });
  addGothicArchWindow(bbRightTower, 1.2, 11.2, 6.18, 1.95, 3.2, { frameMat: bullDarkWoodMat, trimMat: bullStoneMat, glassMat: warmWinMat, mullions: 1 });
  // Overhanging side box shack welded wildly onto right tower
  const bbSideShack = new THREE.Group();
  bbSideShack.position.set(6.8, 14.5, 0.6);
  bbSideShack.rotation.z = -0.095;
  addMesh(bbSideShack, new THREE.BoxGeometry(7.2, 7.6, 7.6), bullWallMat, 0, 0, 0);
  addMesh(bbSideShack, new THREE.ConeGeometry(6.4, 5.4, 4), bullSlateMat, 0, 6.4, 0).rotation.y = Math.PI / 4;
  addCasementWindow(bbSideShack, 0, 0.4, 3.82, 1.85, 2.45, { frameMat: bullDarkWoodMat, sillMat: bullStoneMat, shutterMat: bullWoodMat, mullions: 1, transoms: 1 });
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
  // Pointed-arch Gothic entrance gable window above porch + flanking leaded tavern casement windows
  addGothicArchWindow(bullsExtGroup, 0, 10.7, -10.42, 4.0, 4.8, { frameMat: bullDarkWoodMat, trimMat: bullStoneMat, glassMat: warmWinMat, mullions: 3 });
  [-7.2, 7.2].forEach((wx) => {
    addCasementWindow(bullsExtGroup, wx, 4.8, -10.44, 2.6, 3.2, { frameMat: bullDarkWoodMat, sillMat: bullStoneMat, shutterMat: bullWoodMat, mullions: 1, transoms: 2, keystone: true });
  });

  // Estate iron lanterns, wide stone gateposts, gnarled pines & training dummy
  [[-4.8, 1.8], [4.8, 1.8], [-6.8, 10.6], [6.8, 10.6]].forEach(([lx, lz]) => {
    addMesh(bullsExtGroup, new THREE.CylinderGeometry(0.13, 0.18, 3.6, 6), ironMat, lx, 1.8, lz);
    addMesh(bullsExtGroup, new THREE.BoxGeometry(0.54, 0.64, 0.54), warmWinMat, lx, 3.7, lz, false, false);
  });
  // Multi-part gnarled dark pines encircling the Black Bulls manor estate
  const bullPineGeos = makePineGeos(4.2, 2.75, 5, false);
  const bullPineMat = stdMat(0x233827, 0.94);
  [
    [-28.0, -3.5], [28.0, -3.5], [-24.5, 6.2], [25.0, 5.8],
    [-33.0, -14.5], [34.0, -15.0], [-20.5, 11.2], [21.5, 11.0],
    [-14.5, 14.0], [15.5, 14.2], [-31.0, 3.5], [32.0, 3.2],
  ].forEach(([tx, tz], i) => {
    const sc = 1.2 + (i % 3) * 0.28;
    const pg = new THREE.Group();
    pg.position.set(tx, 0, tz);
    pg.rotation.y = i * 1.43;
    pg.scale.setScalar(sc);
    addMesh(pg, bullPineGeos.trunkGeo, bullDarkWoodMat, 0, 0, 0, !isSoftwareGl, true);
    addMesh(pg, bullPineGeos.canopyGeo, bullPineMat, 0, 0, 0, !isSoftwareGl, true);
    bullsExtGroup.add(pg);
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

  // TWO Hanging Iron Chandelier Rings with multi-layered dancing flames
  const chanGroup = new THREE.Group();
  chanGroup.position.set(0, 11.4, -5.0);
  [-5.2, 5.2].forEach((cx) => {
    const sub = new THREE.Group();
    sub.position.set(cx, 0, 0);
    addMesh(sub, new THREE.TorusGeometry(2.6, 0.12, 8, 22), ironMat, 0, 0, 0).rotation.x = Math.PI / 2;
    addMesh(sub, new THREE.CylinderGeometry(0.07, 0.07, 4.8, 6), ironMat, 0, 2.4, 0);
    for (let ci = 0; ci < 6; ci++) {
      const ca = (ci / 6) * Math.PI * 2;
      addMesh(sub, new THREE.CylinderGeometry(0.16, 0.12, 0.14, 7), ironMat, Math.cos(ca) * 2.6, 0.08, Math.sin(ca) * 2.6);
      createLayeredFlame(sub, Math.cos(ca) * 2.6, 0.14, Math.sin(ca) * 2.6, 0.72, 'bulls', true, 0.24);
    }
    chanGroup.add(sub);
  });
  bullsGroup.add(chanGroup);
  const bullsOverheadLight = new THREE.PointLight(0xffb86a, 0, 52);
  bullsOverheadLight.position.set(0, 10.6, -4.5);
  bullsGroup.add(bullsOverheadLight);

  // Monumental center pointed-arch Gothic stained-amber window with stone trim, mullions, transoms & oculus tracery!
  addGothicArchWindow(bullsGroup, 0, 10.8, -17.92, 6.6, 9.4, { frameMat: bullDarkWoodMat, trimMat: bullStoneMat, glassMat: warmWinMat, mullions: 3 });

  // Massive mansion-scale roaring stone fireplace hearth on West wall + crossed greatswords
  addMesh(bullsGroup, new THREE.BoxGeometry(4.2, 8.8, 7.6), bullStoneMat, -21.8, 4.4, -4.5);
  addMesh(bullsGroup, new THREE.BoxGeometry(2.8, 1.8, 8.2), bullDarkWoodMat, -21.0, 6.8, -4.5);
  addMesh(bullsGroup, new THREE.BoxGeometry(2.2, 3.6, 4.6), stdMat(0x141012, 0.95), -20.8, 1.8, -4.5);
  [-0.58, 0.58].forEach((rot) => {
    const sw = addMesh(bullsGroup, new THREE.BoxGeometry(0.14, 3.4, 0.1), stdMat(0xcfd6e2, 0.35, 0.75), -19.6, 9.4, -4.5, false, false);
    sw.rotation.x = rot;
  });
  // Iron fire grate, glowing charred logs & roaring multi-layered mansion hearth fire
  [-0.95, 0, 0.95].forEach((lz) => {
    const log = addMesh(bullsGroup, new THREE.CylinderGeometry(0.24, 0.26, 2.6, 7), stdMat(0x2d1c14, 0.95), -20.4, 0.46, -4.5 + lz * 0.75);
    log.rotation.x = Math.PI / 2 + lz * 0.18;
  });
  addMesh(bullsGroup, new THREE.DodecahedronGeometry(0.95, 0), coalMat, -20.3, 0.35, -4.5).scale.set(0.85, 0.42, 1.45);
  addMesh(bullsGroup, new THREE.BoxGeometry(0.12, 0.75, 2.8), ironMat, -19.85, 0.48, -4.5);
  const { outerMain: bullsFlame, core: bullsFlameCore } = createLayeredFlame(bullsGroup, -20.35, 0.55, -4.5, 2.75, 'bulls', true, 0.32);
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

  // Tall Gothic pointed-arch leaded amber windows across the massive back wall
  [-15.8, -8.6, 8.6, 15.8].forEach((wx) => {
    addGothicArchWindow(bullsGroup, wx, 4.9, -17.92, 3.2, 5.4, { frameMat: bullDarkWoodMat, trimMat: bullStoneMat, glassMat: warmWinMat, mullions: 1 });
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

  // ========== 7. SAUSSY VILLAGE IN ICY MIST (CHAPTER 3 ACT 2 — FULL REMAKE) ==========
  const saussyGroup = new THREE.Group();
  saussyGroup.visible = false;
  scene.add(saussyGroup);

  const saussySnowGroundMat = stdMat(0xdce8f4, 0.9, 0.04);
  const saussyStoneMat = stdMat(0x8893a2, 0.85, 0.06, courtyardTex);
  const snowRoofMat = stdMat(0xf1f7fd, 0.92, 0.02);
  const snowShadeMat = stdMat(0xc0d5eb, 0.9, 0.04);
  const saussySlateRoofMat = stdMat(0x3b4858, 0.78, 0.08);
  const saussyWallWarmMat = stdMat(0xb69c82, 0.88, 0.02, timberWarmTex);
  const saussyWallCreamMat = stdMat(0x9c8b78, 0.88, 0.02, timberCreamTex);
  const saussyWallSlateMat = stdMat(0x8f7c6a, 0.88, 0.02, timberSlateTex);
  const saussyLogMat = stdMat(0x5b3c25, 0.9, 0.03, woodTex);
  const saussyRopeMat = stdMat(0xcbb384, 0.92, 0.02);
  const saussyGoldTrimMat = stdMat(0xcba45a, 0.34, 0.68);
  const iceShardMat = new THREE.MeshStandardMaterial({
    color: 0x9ce8ff,
    emissive: 0x206894,
    emissiveIntensity: 0.48,
    roughness: 0.14,
    metalness: 0.18,
    transparent: true,
    opacity: 0.88,
  });
  const icicleMat = new THREE.MeshStandardMaterial({
    color: 0xdaf6ff,
    emissive: 0x2c6e98,
    emissiveIntensity: 0.25,
    roughness: 0.12,
    metalness: 0.12,
    transparent: true,
    opacity: 0.84,
  });
  const saussySmokeMat = new THREE.MeshBasicMaterial({
    color: 0xdfe8f2,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const saussyMistMat = new THREE.MeshBasicMaterial({
    color: 0xcbe6f8,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  // Expansive snow valley floor + seamless radial cobblestone battle square + brass compass inlay ring
  const saussyBase = addMesh(saussyGroup, new THREE.CylinderGeometry(48, 52, 0.18, 56), saussySnowGroundMat, 0, -0.06, 0, false, true);
  saussyBase.receiveShadow = true;
  const saussySquareBase = addMesh(saussyGroup, new THREE.CylinderGeometry(12.85, 13.4, 0.18, 56), bullStoneMat, 0, -0.01, 0, false, true);
  saussySquareBase.receiveShadow = true;
  const saussySquareTop = new THREE.Mesh(
    new THREE.CircleGeometry(12.75, 56),
    new THREE.MeshStandardMaterial({
      map: saussySquareTex,
      roughness: 0.86,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  saussySquareTop.rotation.x = -Math.PI / 2;
  saussySquareTop.position.y = 0.092;
  saussySquareTop.receiveShadow = true;
  saussyGroup.add(saussySquareTop);

  // Subtle carved brass ring framing the inner duel compass star
  const sCenterTrim = addMesh(saussyGroup, new THREE.TorusGeometry(3.2, 0.055, 8, 40), saussyGoldTrimMat, 0, 0.095, 0, false, true);
  sCenterTrim.rotation.x = Math.PI / 2;
  const sOuterTrim = addMesh(saussyGroup, new THREE.TorusGeometry(12.72, 0.08, 8, 56), saussyStoneMat, 0, 0.1, 0, false, true);
  sOuterTrim.rotation.x = Math.PI / 2;

  // Stone coping curb blocks, cardinal snow-cleared road slabs & sculpted rolling snowdrifts
  {
    const sCurb: THREE.BufferGeometry[] = [];
    const sPaths: THREE.BufferGeometry[] = [];
    const sDriftsLit: THREE.BufferGeometry[] = [];
    const sDriftsShade: THREE.BufferGeometry[] = [];
    const curbSegs = 32;
    for (let i = 0; i < curbSegs; i++) {
      const a = (i / curbSegs) * Math.PI * 2;
      // Leave clean open gateways at the 4 cardinal village roads
      const mod = ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
      if (mod < 0.24 || mod > Math.PI / 2 - 0.24) continue;
      const c = new THREE.BoxGeometry(2.3, 0.24, 0.56);
      c.rotateY(-a + Math.PI / 2);
      c.translate(Math.cos(a) * 12.82, 0.12, Math.sin(a) * 12.82);
      sCurb.push(c);
    }
    // 4 cardinal stepping-stone roads extending past the square into the village
    for (let d = 0; d < 4; d++) {
      const ang = d * (Math.PI / 2);
      for (let step = 0; step < 5; step++) {
        const dist = 13.6 + step * 1.9;
        const sl = new THREE.BoxGeometry(2.6 - step * 0.12, 0.12, 1.48);
        sl.rotateY(ang);
        sl.translate(Math.sin(ang) * dist, 0.04, Math.cos(ang) * dist);
        sPaths.push(sl);
      }
    }
    // Natural snowbanks around cottages & pine perimeter (keeping the center arena wide open)
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + 0.14;
      const r = 17.2 + (i % 3) * 4.8;
      const m = makeSculptedMound(4.8 + (i % 3) * 1.5, 0.95 + (i % 4) * 0.3, 4.1 + (i % 2) * 1.3, i * 1.85 + 0.4, 10, 5);
      m.rotateY(-a);
      m.translate(Math.cos(a) * r, -0.02, Math.sin(a) * r);
      (i % 2 === 0 ? sDriftsLit : sDriftsShade).push(m);
    }
    addMesh(saussyGroup, mergeParts(sCurb), bullStoneMat, 0, 0, 0, false, true);
    addMesh(saussyGroup, mergeParts(sPaths), stdMat(0xb6c5d4, 0.84, 0.05, stoneTex), 0, 0, 0, false, true);
    addMesh(saussyGroup, mergeParts(sDriftsLit), snowRoofMat, 0, 0, 0, false, true);
    addMesh(saussyGroup, mergeParts(sDriftsShade), snowShadeMat, 0, 0, 0, false, true);
  }

  // Helper: add hanging translucent icicles along a roof eave edge
  const addIcicleRow = (parent: THREE.Object3D, width: number, y: number, z: number, count: number, seed = 0) => {
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : (i / (count - 1)) - 0.5;
      const len = 0.42 + ((i * 37 + Math.floor(seed * 10)) % 7) * 0.1;
      const ic = new THREE.ConeGeometry(0.065 + (i % 2) * 0.02, len, 5);
      ic.rotateX(Math.PI);
      ic.translate(t * width, y - len * 0.5, z);
      parts.push(ic);
    }
    if (parts.length) addMesh(parent, mergeParts(parts), icicleMat, 0, 0, 0, false, false);
  };

  // Helper: stacked chopped firewood rack beside cottages
  const addFirewoodStack = (parent: THREE.Object3D, x: number, z: number, ry = 0) => {
    const fg = new THREE.Group();
    fg.position.set(x, 0, z);
    fg.rotation.y = ry;
    addMesh(fg, new THREE.BoxGeometry(1.9, 0.14, 0.9), darkTimberMat, 0, 0.07, 0);
    for (let row = 0; row < 3; row++) {
      const n = 5 - row;
      for (let i = 0; i < n; i++) {
        const log = addMesh(fg, new THREE.CylinderGeometry(0.13, 0.14, 0.88, 7), saussyLogMat, (i - (n - 1) / 2) * 0.28, 0.24 + row * 0.21, 0);
        log.rotation.x = Math.PI / 2;
      }
    }
    addMesh(fg, new THREE.BoxGeometry(2.05, 0.12, 1.02), snowRoofMat, 0, 0.86, 0);
    parent.add(fg);
  };

  // Chimney smoke puffs animated softly upward in updateWorld
  const saussySmokePuffs: { mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number }[] = [];
  const registerChimneySmoke = (wx: number, wy: number, wz: number, count = 3) => {
    for (let i = 0; i < count; i++) {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55 + i * 0.12, 0), saussySmokeMat);
      puff.position.set(wx, wy + i * 1.1, wz);
      saussyGroup.add(puff);
      saussySmokePuffs.push({ mesh: puff, baseX: wx, baseY: wy, baseZ: wz, phase: i / count + (wx * 0.07 + wz * 0.05) });
    }
  };

  // GRAND CENTERPIECE: Elder Seihi's Timber Hall at the North Head of the Village
  {
    const hall = new THREE.Group();
    hall.position.set(0, 0, -23.5);
    // Stepped stone foundation terrace & wide front stairs
    addMesh(hall, new THREE.BoxGeometry(16.6, 1.05, 11.4), bullStoneMat, 0, 0.52, 0, false, true);
    addMesh(hall, new THREE.BoxGeometry(6.4, 0.42, 2.2), saussyStoneMat, 0, 0.21, 6.2, false, true);
    addMesh(hall, new THREE.BoxGeometry(5.6, 0.34, 1.4), saussyStoneMat, 0, 0.56, 5.7, false, true);
    // Main two-story Nordic timber body
    addMesh(hall, new THREE.BoxGeometry(15.2, 7.6, 10.2), saussyWallWarmMat, 0, 4.8, 0, !isSoftwareGl, true);
    [-7.55, -2.5, 2.5, 7.55].forEach((px) => [-5.05, 5.05].forEach((pz) => {
      addMesh(hall, new THREE.BoxGeometry(0.38, 7.8, 0.38), darkTimberMat, px, 4.8, pz);
    }));
    addMesh(hall, new THREE.BoxGeometry(15.8, 0.28, 10.7), darkTimberMat, 0, 4.9, 0);
    addMesh(hall, new THREE.BoxGeometry(15.8, 0.32, 10.7), darkTimberMat, 0, 8.6, 0);
    // Twin-layer pitched slate roof + thick scalloped snow blanket + ridge beam
    const hRise = 4.9;
    const hHalf = 6.2;
    const hAng = Math.atan2(hRise, hHalf);
    const hLen = Math.hypot(hHalf, hRise) + 0.65;
    [-1, 1].forEach((rs) => {
      const under = addMesh(hall, new THREE.BoxGeometry(16.9, 0.26, hLen), saussySlateRoofMat, 0, 8.65 + hRise / 2, rs * (hHalf / 2), !isSoftwareGl, true);
      under.rotation.x = rs * hAng;
      const snowTop = addMesh(hall, new THREE.BoxGeometry(16.5, 0.32, hLen - 0.15), snowRoofMat, 0, 8.92 + hRise / 2, rs * (hHalf / 2), false, true);
      snowTop.rotation.x = rs * hAng;
    });
    addMesh(hall, new THREE.BoxGeometry(17.3, 0.42, 0.48), darkTimberMat, 0, 9.0 + hRise, 0);
    // Carved ridge horn finials (classic northern lodge silhouette)
    [-8.55, 8.55].forEach((rx) => {
      const fin = addMesh(hall, new THREE.ConeGeometry(0.28, 1.5, 5), saussyGoldTrimMat, rx, 9.6 + hRise, 0);
      fin.rotation.z = rx > 0 ? -0.35 : 0.35;
    });
    // Gable wall triangles
    const hTri = new THREE.Shape();
    hTri.moveTo(-5.1, 0);
    hTri.lineTo(5.1, 0);
    hTri.lineTo(0, hRise * (5.1 / hHalf));
    hTri.closePath();
    [-7.6, 7.22].forEach((gx) => {
      const tg = new THREE.ExtrudeGeometry(hTri, { depth: 0.38, bevelEnabled: false });
      tg.rotateY(Math.PI / 2);
      tg.translate(gx, 8.6, 0);
      addMesh(hall, tg, saussyWallWarmMat, 0, 0, 0);
    });
    // Hanging icicles along the front and back eaves
    addIcicleRow(hall, 15.6, 8.45, 5.95, 16, 1.2);
    addIcicleRow(hall, 15.6, 8.45, -5.95, 14, 2.7);
    // Twin stone chimneys with warm rising smoke
    [-4.8, 4.8].forEach((cx, ci) => {
      addMesh(hall, new THREE.BoxGeometry(1.7, 5.4, 1.7), bullStoneMat, cx, 11.4, -2.0);
      addMesh(hall, new THREE.BoxGeometry(2.1, 0.38, 2.1), bullStoneMat, cx, 14.2, -2.0);
      addMesh(hall, new THREE.BoxGeometry(1.9, 0.28, 1.9), snowRoofMat, cx, 14.52, -2.0);
      registerChimneySmoke(cx, 14.9, -23.5 - 2.0, ci === 0 ? 3 : 2);
    });
    // Front double doors + covered timber portico + warm lanterns
    addMesh(hall, new THREE.BoxGeometry(3.5, 3.6, 0.28), darkTimberMat, 0, 2.8, 5.15);
    [-0.78, 0.78].forEach((dx) => {
      addMesh(hall, new THREE.BoxGeometry(1.42, 3.28, 0.22), saussyLogMat, dx, 2.7, 5.22);
      addMesh(hall, new THREE.TorusGeometry(0.11, 0.025, 6, 10), saussyGoldTrimMat, dx * 0.42, 2.55, 5.38);
    });
    [-2.4, 2.4].forEach((px) => {
      addMesh(hall, new THREE.BoxGeometry(0.32, 4.2, 0.32), darkTimberMat, px, 2.9, 6.75);
      // Warm hanging porch lantern
      addMesh(hall, new THREE.BoxGeometry(0.32, 0.42, 0.32), warmWinMat, px, 4.0, 6.35, false, false);
    });
    const porticoRoof = addMesh(hall, new THREE.BoxGeometry(5.6, 0.28, 2.6), saussySlateRoofMat, 0, 4.95, 6.1);
    porticoRoof.rotation.x = 0.25;
    const porticoSnow = addMesh(hall, new THREE.BoxGeometry(5.7, 0.24, 2.45), snowRoofMat, 0, 5.18, 6.08);
    porticoSnow.rotation.x = 0.25;
    // Iconic Saussy Village carved wooden boar-head shield plaque above the portico!
    addMesh(hall, new THREE.CylinderGeometry(0.92, 0.92, 0.18, 12), saussyGoldTrimMat, 0, 6.35, 5.28).rotation.x = Math.PI / 2;
    addMesh(hall, new THREE.CylinderGeometry(0.76, 0.76, 0.22, 12), darkTimberMat, 0, 6.35, 5.3).rotation.x = Math.PI / 2;
    addMesh(hall, new THREE.BoxGeometry(0.68, 0.56, 0.36), stdMat(0x6e4a36, 0.85), 0, 6.35, 5.52);
    [-0.36, 0.36].forEach((tx) => {
      const tusk = addMesh(hall, new THREE.ConeGeometry(0.08, 0.42, 6), snowRoofMat, tx, 6.18, 5.7);
      tusk.rotation.set(0.4, 0, tx > 0 ? -0.45 : 0.45);
    });
    // Framed upper & lower glowing cottage windows
    [-5.0, -2.55, 2.55, 5.0].forEach((wx) => addCottageWindow(hall, wx, 6.45, 5.14));
    [-5.0, 5.0].forEach((wx) => addCottageWindow(hall, wx, 2.95, 5.14));
    addFirewoodStack(hall, -6.4, 5.9, 0);
    addFirewoodStack(hall, 6.4, 5.9, 0);
    saussyGroup.add(hall);
    buildings.saussy_elder_lodge = hall;
  }

  // 6 Remade frost-covered Nordic half-timbered cottages framing the square
  [
    [-19.8, -11.8, 0.56, 0],
    [19.8, -11.8, -0.56, 1],
    [-21.4, 5.6, 1.38, 2],
    [21.4, 5.6, -1.38, 0],
    [-16.2, 16.4, 2.48, 1],
    [16.2, 16.4, -2.48, 2],
  ].forEach(([cx, cz, ry, variant], ci) => {
    const hg = new THREE.Group();
    hg.position.set(cx, 0, cz);
    hg.rotation.y = ry;
    const wallMat = variant === 0 ? saussyWallWarmMat : variant === 1 ? saussyWallCreamMat : saussyWallSlateMat;
    addMesh(hg, new THREE.BoxGeometry(10.8, 0.85, 8.8), bullStoneMat, 0, 0.42, 0, false, true);
    addMesh(hg, new THREE.BoxGeometry(10.2, 6.4, 8.2), wallMat, 0, 3.9, 0, !isSoftwareGl, true);
    [-5.08, 5.08].forEach((px) => [-4.08, 4.08].forEach((pz) => {
      addMesh(hg, new THREE.BoxGeometry(0.32, 6.5, 0.32), darkTimberMat, px, 3.9, pz);
    }));
    addMesh(hg, new THREE.BoxGeometry(10.6, 0.24, 8.6), darkTimberMat, 0, 3.95, 0);
    addMesh(hg, new THREE.BoxGeometry(10.6, 0.28, 8.6), darkTimberMat, 0, 7.05, 0);
    // Double-layered slate + thick snow roof
    const sRise = 3.85;
    const sHalf = 4.95;
    const sAng = Math.atan2(sRise, sHalf);
    const sLen = Math.hypot(sHalf, sRise) + 0.5;
    [-1, 1].forEach((rs) => {
      const slate = addMesh(hg, new THREE.BoxGeometry(11.3, 0.24, sLen), saussySlateRoofMat, 0, 7.12 + sRise / 2, rs * (sHalf / 2), !isSoftwareGl, true);
      slate.rotation.x = rs * sAng;
      const slab = addMesh(hg, new THREE.BoxGeometry(11.1, 0.3, sLen - 0.12), snowRoofMat, 0, 7.36 + sRise / 2, rs * (sHalf / 2), false, true);
      slab.rotation.x = rs * sAng;
    });
    addMesh(hg, new THREE.BoxGeometry(11.55, 0.34, 0.4), darkTimberMat, 0, 7.45 + sRise, 0);
    addIcicleRow(hg, 10.6, 6.96, 4.98, 10, ci * 1.9);
    const sTri = new THREE.Shape();
    sTri.moveTo(-4.1, 0);
    sTri.lineTo(4.1, 0);
    sTri.lineTo(0, sRise * (4.1 / sHalf));
    sTri.closePath();
    [-5.1, 4.78].forEach((gx) => {
      const tg = new THREE.ExtrudeGeometry(sTri, { depth: 0.32, bevelEnabled: false });
      tg.rotateY(Math.PI / 2);
      tg.translate(gx, 7.05, 0);
      addMesh(hg, tg, wallMat, 0, 0, 0);
    });
    // Corbeled stone chimney with snow cap + rising smoke on first 3 cottages
    addMesh(hg, new THREE.BoxGeometry(1.55, 4.6, 1.55), bullStoneMat, 2.75, 9.6, -1.35);
    addMesh(hg, new THREE.BoxGeometry(1.9, 0.34, 1.9), bullStoneMat, 2.75, 11.98, -1.35);
    addMesh(hg, new THREE.BoxGeometry(1.78, 0.24, 1.78), snowRoofMat, 2.75, 12.24, -1.35);
    if (ci < 3) {
      const localSmoke = new THREE.Vector3(2.75, 12.6, -1.35).applyAxisAngle(new THREE.Vector3(0, 1, 0), ry);
      registerChimneySmoke(cx + localSmoke.x, localSmoke.y, cz + localSmoke.z, 2);
    }
    // Warm recessed windows on front & sides
    [-2.45, 2.45].forEach((wx) => [2.6, 5.45].forEach((wy) => {
      addCottageWindow(hg, wx, wy, 4.14);
    }));
    // Covered timber porch, stone step & planked door with iron ring
    addMesh(hg, new THREE.BoxGeometry(2.9, 0.28, 1.8), bullStoneMat, 0, 0.14, 4.95, false, true);
    addMesh(hg, new THREE.BoxGeometry(1.8, 2.65, 0.22), darkTimberMat, 0, 1.68, 4.12);
    addMesh(hg, new THREE.BoxGeometry(1.48, 2.42, 0.18), bullWoodMat, 0, 1.6, 4.18);
    addMesh(hg, new THREE.TorusGeometry(0.1, 0.024, 6, 10), ironMat, 0.44, 1.55, 4.32);
    [-1.25, 1.25].forEach((px) => addMesh(hg, new THREE.BoxGeometry(0.2, 2.9, 0.2), darkTimberMat, px, 1.6, 5.28));
    const pRoof = addMesh(hg, new THREE.BoxGeometry(3.1, 0.22, 1.9), saussySlateRoofMat, 0, 3.12, 4.92);
    pRoof.rotation.x = 0.28;
    const pSnow = addMesh(hg, new THREE.BoxGeometry(3.12, 0.2, 1.75), snowRoofMat, 0, 3.28, 4.92);
    pSnow.rotation.x = 0.28;
    addFirewoodStack(hg, 3.65, 4.85, 0);
    saussyGroup.add(hg);
    if (ci === 0) buildings.saussy_cottage = hg;
  });

  // Frozen stone village well with coping rim, timber posts, snowy gable roof, bucket & icicles
  const sWell = new THREE.Group();
  sWell.position.set(-9.4, 0, -2.5);
  addMesh(sWell, new THREE.CylinderGeometry(1.66, 1.78, 0.2, 14), bullStoneMat, 0, 0.1, 0, false, true);
  addMesh(sWell, new THREE.CylinderGeometry(1.36, 1.48, 0.92, 14), bullStoneMat, 0, 0.56, 0);
  addMesh(sWell, new THREE.TorusGeometry(1.28, 0.16, 8, 16), saussyStoneMat, 0, 1.06, 0).rotation.x = Math.PI / 2;
  addMesh(sWell, new THREE.CircleGeometry(1.16, 14), iceShardMat, 0, 0.88, 0).rotation.x = -Math.PI / 2;
  [-1.18, 1.18].forEach((px) => {
    addMesh(sWell, new THREE.BoxGeometry(0.2, 2.15, 0.2), darkTimberMat, px, 1.98, 0);
    const br = addMesh(sWell, new THREE.BoxGeometry(0.14, 0.72, 0.14), darkTimberMat, px * 0.74, 2.75, 0);
    br.rotation.z = px > 0 ? 0.72 : -0.72;
  });
  [-1, 1].forEach((rs) => {
    const slate = addMesh(sWell, new THREE.BoxGeometry(3.15, 0.14, 1.76), saussySlateRoofMat, 0, 3.38, rs * 0.68);
    slate.rotation.x = rs * 0.62;
    const sl = addMesh(sWell, new THREE.BoxGeometry(3.05, 0.18, 1.7), snowRoofMat, 0, 3.5, rs * 0.68);
    sl.rotation.x = rs * 0.62;
  });
  addIcicleRow(sWell, 2.7, 2.95, 1.32, 6, 4.1);
  addMesh(sWell, new THREE.BoxGeometry(3.2, 0.18, 0.22), darkTimberMat, 0, 3.96, 0);
  addMesh(sWell, new THREE.CylinderGeometry(0.14, 0.14, 2.18, 8), bullWoodMat, 0, 1.88, 0).rotation.z = Math.PI / 2;
  addMesh(sWell, new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), saussyRopeMat, 0, 1.52, 0);
  addMesh(sWell, new THREE.CylinderGeometry(0.24, 0.18, 0.36, 10), bullWoodMat, 0, 1.18, 0);
  saussyGroup.add(sWell);
  buildings.saussy_well = sWell;

  // Wild Boar Feast Roasting Rack (Magna's favorite promise from Chief Seihi!)
  {
    const rack = new THREE.Group();
    rack.position.set(8.6, 0, -5.2);
    rack.rotation.y = -0.58;
    // Stone fire pit ring + glowing coals + warm layered flame
    addMesh(rack, new THREE.TorusGeometry(0.95, 0.18, 7, 14), bullStoneMat, 0, 0.12, 0).rotation.x = Math.PI / 2;
    addMesh(rack, new THREE.CylinderGeometry(0.84, 0.88, 0.12, 12), stdMat(0x2a1812, 0.9), 0, 0.06, 0);
    createLayeredFlame(rack, 0, 0.12, 0, 0.88, 'saussy', true, 0.24);
    // Timber A-frame spit posts + horizontal iron rod + rustic barrel
    [-1.18, 1.18].forEach((px) => {
      addMesh(rack, new THREE.CylinderGeometry(0.06, 0.07, 1.75, 6), saussyLogMat, px, 0.86, 0);
    });
    addMesh(rack, new THREE.CylinderGeometry(0.045, 0.045, 2.55, 6), ironMat, 0, 1.58, 0).rotation.z = Math.PI / 2;
    // Snow-dusted crates & cider barrel beside the feast pit
    addMesh(rack, new THREE.BoxGeometry(0.88, 0.72, 0.88), bullWoodMat, 1.9, 0.36, 0.25);
    addMesh(rack, new THREE.BoxGeometry(0.9, 0.1, 0.9), snowRoofMat, 1.9, 0.75, 0.25);
    addMesh(rack, new THREE.CylinderGeometry(0.34, 0.36, 0.88, 10), saussyLogMat, -1.85, 0.44, 0.35);
    addMesh(rack, new THREE.TorusGeometry(0.35, 0.025, 6, 12), ironMat, -1.85, 0.68, 0.35).rotation.x = Math.PI / 2;
    addMesh(rack, new THREE.TorusGeometry(0.36, 0.025, 6, 12), ironMat, -1.85, 0.22, 0.35).rotation.x = Math.PI / 2;
    saussyGroup.add(rack);
    buildings.saussy_roasting_pit = rack;
  }

  // Saussy Village wooden entrance signpost at the southern road
  {
    const sign = new THREE.Group();
    sign.position.set(3.8, 0, 12.6);
    sign.rotation.y = -0.35;
    addMesh(sign, new THREE.BoxGeometry(0.24, 2.45, 0.24), darkTimberMat, 0, 1.22, 0);
    const board = addMesh(sign, new THREE.BoxGeometry(1.75, 0.52, 0.12), bullWoodMat, 0.35, 2.02, 0.12);
    board.rotation.z = -0.04;
    addMesh(sign, new THREE.BoxGeometry(1.82, 0.1, 0.18), snowRoofMat, 0.35, 2.31, 0.12);
    addMesh(sign, new THREE.BoxGeometry(0.42, 0.24, 0.42), bullStoneMat, 0, 0.12, 0);
    saussyGroup.add(sign);
  }

  // Rustic split-rail snow-capped timber fences flanking the village gardens
  [
    [-13.8, 8.8, 0.55],
    [13.8, 8.8, -0.55],
    [-13.2, -9.2, -0.52],
    [13.2, -9.2, 0.52],
  ].forEach(([fx, fz, fry]) => {
    const fg = new THREE.Group();
    fg.position.set(fx, 0, fz);
    fg.rotation.y = fry;
    [-2.4, 0, 2.4].forEach((px) => {
      addMesh(fg, new THREE.BoxGeometry(0.2, 1.15, 0.2), darkTimberMat, px, 0.57, 0);
      addMesh(fg, new THREE.BoxGeometry(0.24, 0.08, 0.24), snowRoofMat, px, 1.18, 0);
    });
    [0.42, 0.88].forEach((ry) => {
      addMesh(fg, new THREE.BoxGeometry(5.1, 0.12, 0.1), saussyLogMat, 0, ry, 0);
    });
    addMesh(fg, new THREE.BoxGeometry(5.12, 0.06, 0.14), snowRoofMat, 0, 0.96, 0);
    saussyGroup.add(fg);
  });

  // 4 Stone-plinth fire braziers framing the square + 4 wrought-iron street lanterns with festive bunting lines
  const sLanternPts: [number, number][] = [[-10.8, 6.8], [10.8, 6.8], [-10.8, -6.8], [10.8, -6.8]];
  sLanternPts.forEach(([lx, lz]) => {
    const lg = new THREE.Group();
    lg.position.set(lx, 0, lz);
    addMesh(lg, new THREE.CylinderGeometry(0.28, 0.36, 0.42, 8), bullStoneMat, 0, 0.21, 0);
    addMesh(lg, new THREE.CylinderGeometry(0.09, 0.14, 3.25, 8), ironMat, 0, 1.9, 0);
    addMesh(lg, new THREE.BoxGeometry(0.56, 0.09, 0.56), ironMat, 0, 3.52, 0);
    addMesh(lg, new THREE.BoxGeometry(0.42, 0.56, 0.42), warmWinMat, 0, 3.82, 0, false, false);
    addMesh(lg, new THREE.ConeGeometry(0.42, 0.38, 4), ironMat, 0, 4.28, 0).rotation.y = Math.PI / 4;
    addMesh(lg, new THREE.ConeGeometry(0.26, 0.14, 4), snowRoofMat, 0, 4.46, 0).rotation.y = Math.PI / 4;
    saussyGroup.add(lg);
  });

  // Warm iron-bowl fire braziers fighting back the frost at the square gateways
  [[-6.2, 11.2], [6.2, 11.2], [-6.2, -11.2], [6.2, -11.2]].forEach(([bx, bz]) => {
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    addMesh(bg, new THREE.CylinderGeometry(0.46, 0.56, 0.95, 8), bullStoneMat, 0, 0.47, 0);
    addMesh(bg, new THREE.CylinderGeometry(0.6, 0.38, 0.32, 10), ironMat, 0, 1.08, 0);
    createLayeredFlame(bg, 0, 1.18, 0, 0.85, 'saussy', true, 0.22);
    saussyGroup.add(bg);
  });

  // Festive hanging village pennant bunting spanning between the north & south lanterns
  const pennantCols = [0xc94f3d, 0x3f7b9e, 0xd8a848, 0x568a64];
  const pennantPairs: [[number, number], [number, number]][] = [
    [[-10.8, -6.8], [10.8, -6.8]],
    [[-10.8, 6.8], [10.8, 6.8]],
  ];
  pennantPairs.forEach(([[ax, az], [bx, bz]], pi) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ax, 3.6, az),
      new THREE.Vector3((ax + bx) * 0.5, 2.75 + pi * 0.15, (az + bz) * 0.5),
      new THREE.Vector3(bx, 3.6, bz),
    ]);
    addMesh(saussyGroup, new THREE.TubeGeometry(curve, 18, 0.025, 5, false), saussyRopeMat, 0, 0, 0, false, false);
    for (let k = 1; k < 10; k++) {
      const p = curve.getPoint(k / 10);
      const flag = addMesh(
        saussyGroup,
        new THREE.ConeGeometry(0.22, 0.48, 3),
        stdMat(pennantCols[(k + pi) % pennantCols.length], 0.82, 0.04),
        p.x,
        p.y - 0.25,
        p.z,
        false,
        false,
      );
      flag.rotation.x = Math.PI;
    }
  });

  // Dense two-ring snow-dusted pine forest + craggy snowy cliff outcrops framing the horizon
  const S_PINE = 44;
  const sPineGeos = makePineGeos(2.6, 1.95, 5, true);
  const sPineTrunk = new THREE.InstancedMesh(sPineGeos.trunkGeo, trunkMat, S_PINE);
  const sPineTop = new THREE.InstancedMesh(sPineGeos.canopyGeo, stdMat(0x284940, 0.94), S_PINE);
  const sPineSnow = new THREE.InstancedMesh(sPineGeos.snowGeo!, stdMat(0xecf4fb, 0.88), S_PINE);
  for (let i = 0; i < S_PINE; i++) {
    const ring = i < 24 ? 0 : 1;
    const idx = ring === 0 ? i : i - 24;
    const total = ring === 0 ? 24 : 20;
    const a = (idx / total) * Math.PI * 2 + ring * 0.18;
    const d = ring === 0 ? 27.5 + (i % 3) * 4.2 : 36.5 + (i % 4) * 2.8;
    const sc = (ring === 0 ? 0.92 : 1.18) + (i % 4) * 0.16;
    dummy.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    dummy.scale.set(sc, sc * (0.9 + (i % 3) * 0.1), sc);
    dummy.rotation.set(0, a * 1.7, 0);
    dummy.updateMatrix();
    sPineTrunk.setMatrixAt(i, dummy.matrix);
    sPineTop.setMatrixAt(i, dummy.matrix);
    sPineSnow.setMatrixAt(i, dummy.matrix);
  }
  sPineTrunk.computeBoundingSphere();
  sPineTop.computeBoundingSphere();
  sPineSnow.computeBoundingSphere();
  saussyGroup.add(sPineTrunk, sPineTop, sPineSnow);

  // Subtle ambient rim frost outcrops always present around the village edge
  [[-14.2, -1.5], [14.2, -1.5], [-10.8, -14.2], [10.8, -14.2]].forEach(([ix, iz], idx) => {
    addStoneOutcrop(saussyGroup, ix, iz, 0.95 + (idx % 2) * 0.25, bullStoneMat, saussyStoneMat, snowRoofMat, idx * 2.1);
  });

  // Heath Grice's erupting Ice Crystal Spires (rise violently during combat, shatter after defeat!)
  const heathIceSpireGroup = new THREE.Group();
  heathIceSpireGroup.visible = false;
  [[-11.8, -2.0], [11.8, -2.0], [-8.0, -10.6], [8.0, -10.6], [0, -11.8], [-11.0, 5.2], [11.0, 5.2]].forEach(([ix, iz], idx) => {
    const sp = addMesh(heathIceSpireGroup, new THREE.ConeGeometry(0.75 + (idx % 2) * 0.35, 3.9 + (idx % 3) * 0.9, 5), iceShardMat, ix, 1.7, iz);
    sp.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.18;
    const sp2 = addMesh(heathIceSpireGroup, new THREE.ConeGeometry(0.45, 2.2 + (idx % 2) * 0.65, 5), iceShardMat, ix + 0.65, 0.95, iz + 0.35);
    sp2.rotation.set(0.2, idx, -0.34);
  });
  saussyGroup.add(heathIceSpireGroup);

  // Heath Grice's swirling Ice Mist banks (low billowing fog sheets cleared when Heath falls!)
  const saussyMistGroup = new THREE.Group();
  const saussyMistSheets: { mesh: THREE.Mesh; baseAngle: number; radius: number; baseY: number; speed: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    const rad = 10.5 + (i % 3) * 4.2;
    const w = 8.5 + (i % 3) * 2.5;
    const h = 3.2 + (i % 2) * 1.4;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(w, h), saussyMistMat);
    sheet.position.set(Math.cos(ang) * rad, h * 0.42, Math.sin(ang) * rad);
    sheet.lookAt(0, h * 0.42, 0);
    saussyMistGroup.add(sheet);
    saussyMistSheets.push({ mesh: sheet, baseAngle: ang, radius: rad, baseY: h * 0.42, speed: 0.08 + (i % 3) * 0.04 });
  }
  saussyGroup.add(saussyMistGroup);

  // Upgraded Noelle's Water Creation Magic: Sea Dragon's Nest Shield Dome with swirling water rings!
  const seaDragonDome = new THREE.Group();
  seaDragonDome.position.set(-6.4, 0, -5.2);
  seaDragonDome.visible = false;
  const sdShell = new THREE.Mesh(
    new THREE.SphereGeometry(3.45, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.56),
    new THREE.MeshBasicMaterial({
      color: 0x3ec8ff,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const sdBaseSeal = new THREE.Mesh(
    new THREE.RingGeometry(2.95, 3.55, 36),
    new THREE.MeshBasicMaterial({
      color: 0x9ef0ff,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sdBaseSeal.rotation.x = -Math.PI / 2;
  sdBaseSeal.position.y = 0.08;
  const sdSwirlA = new THREE.Mesh(
    new THREE.TorusGeometry(3.25, 0.08, 8, 40),
    new THREE.MeshBasicMaterial({
      color: 0x8ef2ff,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sdSwirlA.rotation.x = Math.PI / 2 - 0.22;
  sdSwirlA.position.y = 1.05;
  const sdSwirlB = new THREE.Mesh(
    new THREE.TorusGeometry(2.65, 0.07, 8, 36),
    new THREE.MeshBasicMaterial({
      color: 0xc2f8ff,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  sdSwirlB.rotation.x = Math.PI / 2 + 0.26;
  sdSwirlB.position.y = 2.05;
  seaDragonDome.add(sdShell, sdBaseSeal, sdSwirlA, sdSwirlB);
  saussyGroup.add(seaDragonDome);

  // Falling swirling ice/snow particles across Saussy Village
  const SAUSSY_SNOW = 320;
  const sSnowPos = new Float32Array(SAUSSY_SNOW * 3);
  const sSnowSeeds = new Float32Array(SAUSSY_SNOW);
  for (let i = 0; i < SAUSSY_SNOW; i++) {
    sSnowSeeds[i] = Math.random() * 10;
    sSnowPos[i * 3] = (Math.random() - 0.5) * 52;
    sSnowPos[i * 3 + 1] = Math.random() * 18;
    sSnowPos[i * 3 + 2] = (Math.random() - 0.5) * 48;
  }
  const sSnowGeo = new THREE.BufferGeometry();
  sSnowGeo.setAttribute('position', new THREE.BufferAttribute(sSnowPos, 3));
  const saussySnow = new THREE.Points(
    sSnowGeo,
    new THREE.PointsMaterial({ color: 0xeaf6ff, size: 0.23, transparent: true, opacity: 0.88, depthWrite: false }),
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
      addMesh(pg, new THREE.CylinderGeometry(0.42, 0.24, 0.5, 8), dgDarkMat, ix, 2.8, 0, false, true);
      addMesh(pg, new THREE.TorusGeometry(0.41, 0.04, 6, 12), dgGoldGlowMat, ix, 3.04, 0, false, false).rotation.x = Math.PI / 2;
      addMesh(pg, new THREE.DodecahedronGeometry(0.26, 0), coalMat, ix, 3.02, 0, false, false).scale.y = 0.45;
      addMesh(pg, new THREE.CylinderGeometry(0.06, 0.06, 0.8, 5), dgDarkMat, ix, 2.35, 0, false, false);
      createLayeredFlame(pg, ix, 3.04, 0, 1.05, 'dungeon', true, 0.3);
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
      addMesh(dungeonGroup, new THREE.CylinderGeometry(0.18, 0.12, 0.18, 7), dgDarkMat, Math.cos(fa) * 2.1, 14.3, cz + Math.sin(fa) * 2.1, false, false);
      createLayeredFlame(dungeonGroup, Math.cos(fa) * 2.1, 14.36, cz + Math.sin(fa) * 2.1, 0.78, 'dungeon', true, 0.26);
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
  buildings.dungeon_vault = vaultGroup;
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

    // Animate only the active scene's multi-layered dancing flames (each tongue sways & stretches out of phase)
    for (let i = 0; i < layeredFlames.length; i++) {
      const lf = layeredFlames[i];
      if (lf.scene !== sceneName) continue;
      for (let t = 0; t < lf.tongues.length; t++) {
        const tm = lf.tongues[t];
        const ph = lf.phase + t * 1.45;
        const sy = 0.84 + Math.sin(time * (13 + t * 2.1) + ph) * lf.amp;
        const sxz = 0.92 + Math.cos(time * (11 + t * 1.7) + ph) * (lf.amp * 0.45);
        tm.scale.set(sxz, sy, sxz);
      }
      if (lf.glow) {
        (lf.glow.material as THREE.SpriteMaterial).opacity = 0.34 + Math.sin(time * 14 + lf.phase) * 0.1;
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
        let ny = ss.array[i * 3 + 1] - (saussyMistGroup.visible ? 0.068 : 0.036);
        if (ny < 0.08) ny = 17.8;
        ss.array[i * 3 + 1] = ny;
        ss.array[i * 3] += Math.sin(time * 1.4 + sSnowSeeds[i]) * (saussyMistGroup.visible ? 0.024 : 0.012);
      }
      ss.needsUpdate = true;
      for (let i = 0; i < saussySmokePuffs.length; i++) {
        const sp = saussySmokePuffs[i];
        const ph = (time * 0.24 + sp.phase) % 1;
        sp.mesh.position.set(
          sp.baseX + Math.sin(time * 0.7 + i) * 0.4 + ph * 2.2,
          sp.baseY + ph * 6.8,
          sp.baseZ + Math.cos(time * 0.6 + i) * 0.35,
        );
        sp.mesh.scale.setScalar(0.75 + ph * 1.45);
      }
      if (saussyMistGroup.visible) {
        for (let i = 0; i < saussyMistSheets.length; i++) {
          const ms = saussyMistSheets[i];
          const ang = ms.baseAngle + time * ms.speed;
          ms.mesh.position.set(
            Math.cos(ang) * ms.radius,
            ms.baseY + Math.sin(time * 0.9 + i) * 0.32,
            Math.sin(ang) * ms.radius,
          );
          ms.mesh.lookAt(0, ms.baseY, 0);
        }
      }
      if (seaDragonDome.visible) {
        (sdShell.material as THREE.MeshBasicMaterial).opacity = 0.24 + Math.sin(time * 3.8) * 0.08;
        sdBaseSeal.rotation.z = time * 0.85;
        sdSwirlA.rotation.z = -time * 1.4;
        sdSwirlB.rotation.z = time * 1.9;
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
    saussyMistGroup,
    heathIceSpireGroup,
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
    buildings,
  };
}
