import * as THREE from 'three';
import {
  createArenaSandTexture,
  createBrickWallTexture,
  createGrassTexture,
  createRadialGlowTexture,
  createStoneCourtyardTexture,
  createSunRayTexture,
  createTravertineStoneTexture,
  createVoxelFaceTexture,
  createWoodPlankTexture,
} from './textures';
import { SceneName } from './types';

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
  sendOffGroup: THREE.Group;
  wildGroup: THREE.Group;
  capitalGroup: THREE.Group;
  coloGroup: THREE.Group;
  worldTreeGroup: THREE.Group;
  broomYuno: THREE.Group;
  broomAsta: THREE.Group;
  sunRays: THREE.Mesh[];
  campLight: THREE.PointLight;
  campFlames: THREE.Mesh[];
  grassLeaves: THREE.InstancedMesh;
  setScene: (name: SceneName, showTower?: boolean) => void;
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

  // Main ground plane (expanded to support the massive Colosseum footprint)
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

  // Distant mountain horizon silhouettes
  const mountainData: Array<[number, number, number]> = [
    [-38, 0x6c88a8, 20],
    [-54, 0x7e99b6, 28],
    [-72, 0x93adc7, 36],
  ];
  mountainData.forEach(([z, col, h], layer) => {
    const mMat = stdMat(col, 0.95, 0);
    for (let i = -7; i <= 7; i++) {
      const m = addMesh(
        scene,
        new THREE.ConeGeometry(11 + layer * 4, h + (Math.abs(i) % 3) * 4, 6),
        mMat,
        i * (15 + layer * 5) + layer * 4,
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

  // Weathered sandstone courtyard plaza around the duel zone
  const plazaDisc = addMesh(
    towerGroup,
    new THREE.CircleGeometry(12.2, 48),
    stdMat(0xffffff, 0.88, 0.02, courtyardTex),
    0,
    0.025,
    -1,
    false,
    true,
  );
  plazaDisc.rotation.x = -Math.PI / 2;

  const towerApron = addMesh(
    towerGroup,
    new THREE.BoxGeometry(22, 0.1, 24),
    stdMat(0xbfb08e, 0.9, 0.02, courtyardTex),
    0,
    0.015,
    -3,
    false,
    true,
  );
  towerApron.receiveShadow = true;

  // Grimoire Tower (aged grey stone + indigo-violet conical roof + arched iron door + buttresses)
  const towerStoneMat = stdMat(0xa4a2ae, 0.86, 0.04, stoneTex);
  const towerTrimMat = stdMat(0x6e6a78, 0.78, 0.08);
  const towerRoofMat = stdMat(0x4b336e, 0.72, 0.08);

  addMesh(towerGroup, new THREE.CylinderGeometry(4.3, 5.0, 21, 16), towerStoneMat, 0, 10.5, -17.5, !isSoftwareGl, true);
  addMesh(towerGroup, new THREE.ConeGeometry(5.5, 5.6, 16), towerRoofMat, 0, 23.6, -17.5, !isSoftwareGl, true);
  addMesh(towerGroup, new THREE.CylinderGeometry(0.18, 0.25, 2.2, 8), stdMat(0xd6b55a, 0.35, 0.75), 0, 27.1, -17.5);
  for (let i = 0; i < 5; i++) {
    const ring = addMesh(towerGroup, new THREE.TorusGeometry(4.65 - i * 0.1, 0.15, 8, 28), towerTrimMat, 0, 3 + i * 4.2, -17.5);
    ring.rotation.x = Math.PI / 2;
  }
  // Tower arched doorway & arcane slit windows
  addMesh(towerGroup, new THREE.BoxGeometry(3.0, 4.0, 0.5), stdMat(0x524c58, 0.85), 0, 2.0, -12.7);
  addMesh(towerGroup, new THREE.BoxGeometry(2.3, 3.4, 0.55), stdMat(0x3a261a, 0.82, 0.05, woodTex), 0, 1.7, -12.68);
  [7, 12, 17].forEach((wy) => {
    addMesh(towerGroup, new THREE.BoxGeometry(0.5, 1.6, 0.25), new THREE.MeshBasicMaterial({ color: 0xffe49e }), 0, wy, -13.1);
  });

  // Ruined brick/stone alley flanking walls + wooden crates/barrels
  const brickMat = stdMat(0xffffff, 0.88, 0.02, brickTex);
  const ruinStoneMat = stdMat(0x8c877e, 0.9, 0.04, stoneTex);
  const mossMat = stdMat(0x4b8736, 0.92, 0.0);
  const crateMat = stdMat(0xffffff, 0.82, 0.04, woodTex);

  [-1, 1].forEach((s) => {
    addMesh(towerGroup, new THREE.BoxGeometry(8.2, 3.2, 1.1), ruinStoneMat, s * 8.4, 1.6, -13.6, !isSoftwareGl, true);
    for (let i = 0; i < 7; i++) {
      if (i === 3) continue;
      const z = 5 - i * 3.2;
      const h = 0.85 + ((i * 3) % 4) * 0.22;
      addMesh(towerGroup, new THREE.BoxGeometry(0.95, h, 2.7), i % 2 ? brickMat : ruinStoneMat, s * 8.6, h / 2, z, !isSoftwareGl, true);
    }
    for (let i = 0; i < 3; i++) {
      const h = 2.7 + (i % 2) * 1.1;
      addMesh(towerGroup, new THREE.BoxGeometry(1.3, h, 3.2), i % 2 ? ruinStoneMat : brickMat, s * 12.6, h / 2, 2 - i * 5.2, false, true);
    }
    addMesh(towerGroup, new THREE.BoxGeometry(2.4, 0.42, 2.4), mossMat, s * 8.6, 1.05, -3.2);
    addMesh(towerGroup, new THREE.BoxGeometry(1.1, 1.0, 1.1), crateMat, s * 7.4, 0.5, -10.8, !isSoftwareGl, true);
    addMesh(towerGroup, new THREE.CylinderGeometry(0.45, 0.45, 1.05, 10), crateMat, s * 6.3, 0.52, -11.4, !isSoftwareGl, true);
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

  // Hage Village cottages in the meadows
  const cottageWallMat = stdMat(0xc7ad82, 0.88);
  const thatchMat = stdMat(0xd1ab5a, 0.9);
  [
    [10, -35],
    [18, -28],
    [25, -20],
    [-29, -18],
    [23, -41],
  ].forEach(([cx, cz]) => {
    addMesh(hageGroup, new THREE.BoxGeometry(3.2, 2.2, 2.6), cottageWallMat, cx, 1.1, cz);
    const roof = addMesh(hageGroup, new THREE.ConeGeometry(2.9, 1.8, 4), thatchMat, cx, 3.0, cz);
    roof.rotation.y = Math.PI / 4;
  });

  // Lush nature foliage around Hage (composite trees, bushes, rocks, instanced grass & wildflowers)
  const foliageColors = [0x3d7d34, 0x4b8f3e, 0x346f2d, 0x5ca042];
  const trunkMat = stdMat(0x6b4a2e, 0.92);
  const rockMatA = stdMat(0x8d887e, 0.92);
  const rockMatB = stdMat(0x76726a, 0.92);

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
  }

  for (let i = 0; i < 18; i++) {
    const sd = i % 2 ? 1 : -1;
    const bush = addMesh(
      hageGroup,
      new THREE.IcosahedronGeometry(0.55 + Math.random() * 0.35, 1),
      stdMat(foliageColors[i % foliageColors.length], 0.92),
      sd * (10.5 + Math.random() * 4),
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
      (Math.random() < 0.5 ? -1 : 1) * (9.5 + Math.random() * 11),
      0.22,
      12 - Math.random() * 42,
    );
    rock.scale.y = 0.65;
    rock.rotation.set(Math.random(), Math.random(), 0);
  }

  // Instanced grass blades & wildflowers around Hage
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
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();
  const grassPalette = [0x58983c, 0x478434, 0x72aa48, 0x649a3d];
  const flowerPalette = [0xffffff, 0xf7d64d, 0xeb6e8d, 0xb280e8];

  const placeMeadowSpot = (): [number, number] => {
    let x = 0;
    let z = 0;
    do {
      x = (Math.random() - 0.5) * 84;
      z = 16 - Math.random() * 62;
    } while (x * x + z * z < 165);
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
  const churchRoof = stdMat(0x6d4b32, 0.84, 0.04, woodTex);
  addMesh(sendOffGroup, new THREE.BoxGeometry(8.5, 4.2, 6.4), churchStone, 0, 2.1, -9, false, true);
  const mainRoof = addMesh(sendOffGroup, new THREE.CylinderGeometry(3.8, 3.8, 9.0, 3), churchRoof, 0, 5.3, -9);
  mainRoof.rotation.z = Math.PI / 2;
  addMesh(sendOffGroup, new THREE.BoxGeometry(1.7, 3.2, 1.7), churchStone, -3.1, 5.6, -9);
  addMesh(sendOffGroup, new THREE.ConeGeometry(1.45, 1.7, 4), churchRoof, -3.1, 8.4, -9).rotation.y = Math.PI / 4;
  addMesh(sendOffGroup, new THREE.BoxGeometry(1.5, 2.4, 0.25), stdMat(0x2f1d13, 0.82, 0.05, woodTex), 0, 1.2, -5.85);

  const dirtYard = addMesh(sendOffGroup, new THREE.CircleGeometry(9.5, 32), stdMat(0xb89664, 0.94), 0, 0.03, -2);
  dirtYard.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 9; i++) {
    addMesh(sendOffGroup, new THREE.BoxGeometry(0.16, 1.05, 0.16), churchRoof, -9 + i * 2.25, 0.52, 8);
  }
  addMesh(sendOffGroup, new THREE.BoxGeometry(18.2, 0.14, 0.12), churchRoof, 0, 0.88, 8);
  for (let i = 0; i < 24; i++) {
    addMesh(sendOffGroup, new THREE.BoxGeometry(0.95, 0.38, 0.65), mossMat, 11 + (i % 4) * 1.8, 0.19, -8 + ((i / 4) | 0) * 2.2);
  }

  // ========== 3. WILDERNESS ROAD & CAMPFIRE ==========
  const wildGroup = new THREE.Group();
  wildGroup.visible = false;
  scene.add(wildGroup);

  addMesh(wildGroup, new THREE.BoxGeometry(7.2, 0.06, 94), stdMat(0xb69462, 0.94), 0, 0.03, -25);
  const pineTrunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.28, 2.2, 7), trunkMat, 80);
  const pineCanopies = new THREE.InstancedMesh(new THREE.ConeGeometry(1.3, 4.2, 7), stdMat(0xffffff, 0.9), 80);
  for (let i = 0; i < 80; i++) {
    const s = i % 2 ? 1 : -1;
    const px = s * (7.5 + Math.random() * 20);
    const pz = -60 + Math.random() * 76;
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

  // Campfire stone ring, logs, animated flames, and warm light
  for (let i = 0; i < 8; i++) {
    addMesh(wildGroup, new THREE.SphereGeometry(0.32, 7, 5), rockMatA, 2 + Math.cos(i * 0.785) * 0.95, 0.22, 2 + Math.sin(i * 0.785) * 0.95);
  }
  [0, 1].forEach((i) => {
    const log = addMesh(wildGroup, new THREE.CylinderGeometry(0.12, 0.12, 1.25, 6), trunkMat, 2 + i * 0.3 - 0.15, 0.22, 2);
    log.rotation.z = 1.2;
    log.rotation.y = i * 1.4;
  });
  const flameOuter = addMesh(wildGroup, new THREE.ConeGeometry(0.38, 0.95, 6), new THREE.MeshBasicMaterial({ color: 0xff8b24 }), 2, 0.62, 2, false, false);
  const flameInner = addMesh(wildGroup, new THREE.ConeGeometry(0.22, 0.55, 6), new THREE.MeshBasicMaterial({ color: 0xffe478 }), 2, 0.48, 2, false, false);
  const campLight = new THREE.PointLight(0xff9436, 0, 16);
  campLight.position.set(2, 1.2, 2);
  wildGroup.add(campLight);

  // ========== 4. ROYAL CAPITAL ==========
  const capitalGroup = new THREE.Group();
  capitalGroup.visible = false;
  scene.add(capitalGroup);

  const capitalStoneMat = stdMat(0xd9ceb2, 0.84, 0.04, courtyardTex);
  const royalRoofRed = stdMat(0xb64538, 0.75, 0.08);
  const royalRoofBlue = stdMat(0x365a8e, 0.75, 0.08);
  const castleWhiteMat = stdMat(0xf2ead9, 0.78, 0.04);

  const cobbleRoad = addMesh(capitalGroup, new THREE.BoxGeometry(16, 0.08, 70), stdMat(0xb6a892, 0.88, 0.02, coloBorderTex), 0, 0.03, -10);
  cobbleRoad.receiveShadow = true;

  [-1, 1].forEach((s) => {
    addMesh(capitalGroup, new THREE.BoxGeometry(36, 9, 2.5), capitalStoneMat, s * 23, 4.5, -22);
    addMesh(capitalGroup, new THREE.CylinderGeometry(2.2, 2.4, 13, 12), capitalStoneMat, s * 5.4, 6.5, -22);
    addMesh(capitalGroup, new THREE.ConeGeometry(3.1, 4.2, 12), royalRoofRed, s * 5.4, 15, -22);
    addMesh(capitalGroup, new THREE.BoxGeometry(1.4, 4.2, 0.12), stdMat(s > 0 ? 0xc03a3a : 0x2a5fa8, 0.8), s * 3.4, 5.1, -20.6);
    addMesh(capitalGroup, new THREE.CylinderGeometry(2.6, 2.9, 20, 12), castleWhiteMat, s * 9.5, 10, -60);
    addMesh(capitalGroup, new THREE.ConeGeometry(3.3, 6.2, 12), royalRoofBlue, s * 9.5, 23, -60);
  });
  addMesh(capitalGroup, new THREE.BoxGeometry(8, 2.4, 2.7), capitalStoneMat, 0, 8, -22);
  addMesh(capitalGroup, new THREE.CylinderGeometry(4.1, 5.1, 26, 12), castleWhiteMat, 0, 13, -62);
  addMesh(capitalGroup, new THREE.ConeGeometry(4.7, 8.2, 12), royalRoofRed, 0, 30, -62);

  for (let i = 0; i < 34; i++) {
    const x = (Math.random() - 0.5) * 70;
    const z = -27 - Math.random() * 26;
    if (Math.abs(x) < 6.5) continue;
    const h = 3.2 + Math.random() * 4.8;
    addMesh(capitalGroup, new THREE.BoxGeometry(3.5, h, 3.5), stdMat([0xe8dac0, 0xcb8e62, 0xdbceb4][i % 3], 0.85), x, h / 2, z);
    addMesh(capitalGroup, new THREE.ConeGeometry(2.8, 1.9, 4), i % 2 ? royalRoofRed : royalRoofBlue, x, h + 0.95, z).rotation.y = Math.PI / 4;
  }

  const stallColors = [0xc23e3a, 0x2d62ad, 0xe2c14e, 0x328c4e, 0x6f3194];
  for (let i = 0; i < 5; i++) {
    const sx = -12 + i * 6;
    addMesh(capitalGroup, new THREE.BoxGeometry(2.9, 0.95, 1.5), crateMat, sx, 0.48, -8);
    addMesh(capitalGroup, new THREE.BoxGeometry(3.3, 0.16, 2.3), stdMat(stallColors[i], 0.8), sx, 2.45, -8);
  }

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

  // Articulated Multi-Part Voxel Crowd (Spectators in tiers + Examinees on arena floor)
  const crowdFaceTex = createVoxelFaceTexture(
    {
      skinHex: '#e8c498',
      eyeHex: '#3c527a',
      browHex: '#3b2d22',
    },
    anisotropy,
  );
  const crowdSkinMat = stdMat(0xffffff, 0.78, 0.02);
  const crowdFaceMat = new THREE.MeshStandardMaterial({
    map: crowdFaceTex,
    color: 0xffffff,
    roughness: 0.76,
    metalness: 0.02,
  });
  const crowdHeadMats = [crowdSkinMat, crowdSkinMat, crowdSkinMat, crowdSkinMat, crowdFaceMat, crowdSkinMat];

  const MAX_SPEC = 2100;
  const specTorsos = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.54, 0.28), stdMat(0xffffff, 0.84), MAX_SPEC);
  const specHeads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), crowdHeadMats, MAX_SPEC);
  const specHair = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.18, 0.42), stdMat(0xffffff, 0.82), MAX_SPEC);
  const specArmL = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.46, 0.15), stdMat(0xffffff, 0.84), MAX_SPEC);
  const specArmR = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.46, 0.15), stdMat(0xffffff, 0.84), MAX_SPEC);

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
  const animatedSpecs: AnimatedCrowdEntry[] = [];
  const rotMat = new THREE.Matrix4();
  const posTmp = new THREE.Vector3();
  const quatTmp = new THREE.Quaternion();
  const scaleTmp = new THREE.Vector3();
  const eulerTmp = new THREE.Euler();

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
      // Leave clear aisles around the 4 cardinal entry tunnels and behind the Captains' Tribune
      const modAisle = Math.abs(((a + Math.PI / 8) % (Math.PI / 2)) - Math.PI / 8);
      if (modAisle < 0.055 && t < 5) continue;
      if (a > 4.28 && a < 5.14 && t < 4) continue;

      const rr = r + 1.45 + ((i % 3) - 1) * 0.16;
      const sx = Math.cos(a) * rr;
      const sz = -1 + Math.sin(a) * rr;
      const sy = tierY + 1.56;
      const sc = 0.94 + (specIdx % 4) * 0.045;
      const yaw = Math.atan2(-sx, -1 - sz);
      const cheer = specIdx % 3 === 0;

      // Torso
      eulerTmp.set(0, yaw, 0);
      quatTmp.setFromEuler(eulerTmp);
      posTmp.set(sx, sy + 0.16 * sc, sz);
      scaleTmp.set(sc, sc, sc);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      specTorsos.setMatrixAt(specIdx, rotMat);
      const tunicCol = tunicPal[(specIdx * 7 + t) % tunicPal.length];
      specTorsos.setColorAt(specIdx, cTmp.setHex(tunicCol));

      // Faced Head (local +Z points toward arena center!)
      posTmp.set(sx, sy + 0.64 * sc, sz);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      specHeads.setMatrixAt(specIdx, rotMat);
      specHeads.setColorAt(specIdx, cTmp.setHex(skinTintPal[specIdx % skinTintPal.length]));

      // Hair cap
      posTmp.set(sx, sy + 0.8 * sc, sz);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      specHair.setMatrixAt(specIdx, rotMat);
      specHair.setColorAt(specIdx, cTmp.setHex(hairPal[(specIdx * 5 + i) % hairPal.length]));

      // Left & Right Arms (resting or raised cheering)
      const sideX = Math.cos(yaw);
      const sideZ = -Math.sin(yaw);
      const armColor = tunicCol;

      eulerTmp.set(cheer ? -2.3 : 0.15, yaw, cheer ? 0.22 : 0.08, 'YXZ');
      quatTmp.setFromEuler(eulerTmp);
      posTmp.set(sx - sideX * 0.31 * sc, sy + (cheer ? 0.45 : 0.18) * sc, sz - sideZ * 0.31 * sc);
      rotMat.compose(posTmp, quatTmp, scaleTmp);
      specArmL.setMatrixAt(specIdx, rotMat);
      specArmL.setColorAt(specIdx, cTmp.setHex(armColor));

      eulerTmp.set(cheer && specIdx % 2 === 0 ? -2.4 : 0.12, yaw, cheer ? -0.22 : -0.08, 'YXZ');
      quatTmp.setFromEuler(eulerTmp);
      posTmp.set(sx + sideX * 0.31 * sc, sy + (cheer && specIdx % 2 === 0 ? 0.45 : 0.18) * sc, sz + sideZ * 0.31 * sc);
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
  [specTorsos, specHeads, specHair, specArmL, specArmR].forEach((im) => {
    im.count = specIdx;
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
    const isPortal = i % 9 === 0; // 4 cardinal grand entry portals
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
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.22;
    const bGroup = new THREE.Group();
    bGroup.position.set(Math.cos(a) * 66.8, 20.5, -1 + Math.sin(a) * 66.8);
    bGroup.lookAt(0, 20.5, -1);
    coloGroup.add(bGroup);

    addMesh(bGroup, new THREE.BoxGeometry(4.0, 0.32, 0.28), goldTrimMat, 0, 4.4, 0.1);
    addMesh(bGroup, new THREE.BoxGeometry(3.4, 8.4, 0.14), stdMat(squadBannerColors[i], 0.8), 0, 0, 0);
    addMesh(bGroup, new THREE.BoxGeometry(3.6, 0.35, 0.18), goldTrimMat, 0, -4.1, 0.04);
    addMesh(bGroup, new THREE.BoxGeometry(1.1, 1.1, 0.2), goldTrimMat, 0, 1.3, 0.08);
  }

  // Royal Captains' Viewing Tribune (anchored at z = -14.8, y = 5 so CAP/CYa/balc/capF stay framed)
  const royalCrimsonMat = stdMat(0x8e1e2c, 0.82, 0.06);
  // Main stone podium
  addMesh(coloGroup, new THREE.BoxGeometry(22.4, 5.0, 4.2), coloWallMat, 0, 2.5, -14.8);
  // Connecting broad stairway bridge back toward north stands
  addMesh(coloGroup, new THREE.BoxGeometry(14.0, 4.4, 17.5), coloDarkWallMat, 0, 2.2, -25.4);
  // Front balustrade parapet (z = -12.9 facing arena) + crimson royal drape + gold trim
  addMesh(coloGroup, new THREE.BoxGeometry(22.6, 0.78, 0.42), pillarMat, 0, 5.39, -12.9);
  addMesh(coloGroup, new THREE.BoxGeometry(21.2, 1.4, 0.16), royalCrimsonMat, 0, 4.45, -12.66);
  addMesh(coloGroup, new THREE.BoxGeometry(22.8, 0.2, 0.5), goldTrimMat, 0, 5.82, -12.9);
  // Rear wall & gilded canopy roof over Captains
  addMesh(coloGroup, new THREE.BoxGeometry(22.4, 4.8, 0.45), coloDarkWallMat, 0, 7.4, -16.6);
  [-10.6, -5.3, 0, 5.3, 10.6].forEach((bx) => {
    addMesh(coloGroup, new THREE.CylinderGeometry(0.38, 0.46, 5.0, 10), pillarMat, bx, 7.5, -13.1);
    addMesh(coloGroup, new THREE.BoxGeometry(0.95, 0.35, 0.95), goldTrimMat, bx, 9.85, -13.1);
  });
  addMesh(coloGroup, new THREE.BoxGeometry(23.8, 0.62, 5.0), coloWallMat, 0, 10.3, -14.8);
  addMesh(coloGroup, new THREE.BoxGeometry(24.2, 0.28, 5.2), goldTrimMat, 0, 10.65, -14.8);

  // Articulated Voxel Examinee Crowd standing around the arena floor
  const MAX_APP = 140;
  const appTorsos = new THREE.InstancedMesh(new THREE.BoxGeometry(0.46, 0.54, 0.28), stdMat(0xffffff, 0.84), MAX_APP);
  const appLegs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.54, 0.24), stdMat(0x232432, 0.88), MAX_APP);
  const appHeads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), crowdHeadMats, MAX_APP);
  const appHair = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.18, 0.42), stdMat(0xffffff, 0.82), MAX_APP);
  const appArmL = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.48, 0.15), stdMat(0xffffff, 0.84), MAX_APP);
  const appArmR = new THREE.InstancedMesh(new THREE.BoxGeometry(0.15, 0.48, 0.15), stdMat(0xffffff, 0.84), MAX_APP);

  const animatedApps: AnimatedCrowdEntry[] = [];
  let appN = 0;
  for (let i = 0; i < MAX_APP; i++) {
    const a = (i / MAX_APP) * Math.PI * 2;
    const r = 13.5 + ((i * 3.17) % 13.5);
    const ax = Math.cos(a) * r;
    const az = -1 + Math.sin(a) * r;
    // Keep duel/cutscene center and front of Captains' Tribune clear
    if (az > 4.2 && Math.abs(ax) < 8.5) continue;
    if (az < -11.5 && Math.abs(ax) < 12.2) continue;

    const sc = 0.95 + (i % 3) * 0.05;
    const yaw = Math.atan2(-ax, -1 - az) + (((i % 5) - 2) * 0.08);
    const tunicCol = tunicPal[(i * 3 + 1) % tunicPal.length];
    const hairCol = hairPal[(i * 5 + 2) % hairPal.length];

    eulerTmp.set(0, yaw, 0);
    quatTmp.setFromEuler(eulerTmp);
    scaleTmp.set(sc, sc, sc);

    posTmp.set(ax, 0.29 * sc + 0.14, az);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    appLegs.setMatrixAt(appN, rotMat);

    posTmp.set(ax, 0.84 * sc + 0.14, az);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    appTorsos.setMatrixAt(appN, rotMat);
    appTorsos.setColorAt(appN, cTmp.setHex(tunicCol));

    posTmp.set(ax, 1.32 * sc + 0.14, az);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    appHeads.setMatrixAt(appN, rotMat);
    appHeads.setColorAt(appN, cTmp.setHex(skinTintPal[appN % skinTintPal.length]));

    posTmp.set(ax, 1.48 * sc + 0.14, az);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    appHair.setMatrixAt(appN, rotMat);
    appHair.setColorAt(appN, cTmp.setHex(hairCol));

    const sideX = Math.cos(yaw);
    const sideZ = -Math.sin(yaw);
    posTmp.set(ax - sideX * 0.31 * sc, 0.84 * sc + 0.14, az - sideZ * 0.31 * sc);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    appArmL.setMatrixAt(appN, rotMat);
    appArmL.setColorAt(appN, cTmp.setHex(tunicCol));

    posTmp.set(ax + sideX * 0.31 * sc, 0.84 * sc + 0.14, az + sideZ * 0.31 * sc);
    rotMat.compose(posTmp, quatTmp, scaleTmp);
    appArmR.setMatrixAt(appN, rotMat);
    appArmR.setColorAt(appN, cTmp.setHex(tunicCol));

    animatedApps.push({
      idx: appN,
      x: ax,
      y: 0.14,
      z: az,
      yaw,
      scale: sc,
      phase: appN * 0.73,
      cheer: appN % 4 === 0,
    });
    appN++;
  }
  [appTorsos, appLegs, appHeads, appHair, appArmL, appArmR].forEach((im) => {
    im.count = appN;
    im.computeBoundingSphere();
    coloGroup.add(im);
  });

  // World Tree + Flying Brooms (Chapter 2 Test 1)
  const worldTreeGroup = new THREE.Group();
  worldTreeGroup.visible = false;
  worldTreeGroup.position.set(0, 0, -4);
  coloGroup.add(worldTreeGroup);

  addMesh(worldTreeGroup, new THREE.CylinderGeometry(1.15, 2.0, 9.2, 10), trunkMat, 0, 4.6, 0);
  [
    [0, 10, 0, 5.1],
    [-3.1, 8.6, 1, 3.4],
    [3.1, 8.6, -1, 3.4],
    [0, 12.1, 1, 3.3],
  ].forEach(([cx, cy, cz, cr]) => {
    addMesh(worldTreeGroup, new THREE.IcosahedronGeometry(cr, 1), stdMat(0x3b8a48, 0.88), cx, cy, cz);
  });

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

  const setScene = (name: SceneName, showTower = true) => {
    hageGroup.visible = name === 'hage';
    sendOffGroup.visible = name === 'hage' && !showTower;
    towerGroup.visible = name === 'hage' && showTower;
    wildGroup.visible = name === 'wild';
    capitalGroup.visible = name === 'capital';
    coloGroup.visible = name === 'colo';

    const groundTint: Record<SceneName, number> = {
      hage: 0xffffff,
      wild: 0x8dbd75,
      capital: 0xb6a890,
      colo: 0xc2b294,
    };
    groundMat.color.setHex(groundTint[name]);
    groundMat.map = name === 'hage' || name === 'wild' ? grassTex : null;
    groundMat.needsUpdate = true;
    campLight.intensity = name === 'wild' ? 2.4 : 0;
  };

  const updateWorld = (time: number, sceneName: SceneName) => {
    sunRays.forEach((m, i) => {
      (m.material as THREE.MeshBasicMaterial).opacity = 0.14 + 0.11 * Math.sin(time * 0.65 + i * 1.7);
    });
    if (sceneName === 'wild') {
      const flicker = 2.0 + Math.sin(time * 17) * 0.4 + Math.cos(time * 23) * 0.25;
      campLight.intensity = flicker;
      flameOuter.scale.set(1, 0.9 + Math.sin(time * 14) * 0.18, 1);
      flameInner.scale.set(1, 0.9 + Math.cos(time * 19) * 0.2, 1);
    } else if (sceneName === 'colo') {
      // Subtle cheering wave on front-row tier spectators
      for (let i = 0; i < animatedSpecs.length; i++) {
        const s = animatedSpecs[i];
        const wave = Math.sin(time * 5.2 + s.phase);
        const hop = Math.max(0, wave) * 0.08 * s.scale;
        const sideX = Math.cos(s.yaw);
        const sideZ = -Math.sin(s.yaw);
        scaleTmp.set(s.scale, s.scale, s.scale);

        eulerTmp.set(-2.25 + wave * 0.25, s.yaw, 0.22, 'YXZ');
        quatTmp.setFromEuler(eulerTmp);
        posTmp.set(s.x - sideX * 0.31 * s.scale, s.y + 0.45 * s.scale + hop, s.z - sideZ * 0.31 * s.scale);
        rotMat.compose(posTmp, quatTmp, scaleTmp);
        specArmL.setMatrixAt(s.idx, rotMat);

        if (s.idx % 2 === 0) {
          eulerTmp.set(-2.35 - wave * 0.25, s.yaw, -0.22, 'YXZ');
          quatTmp.setFromEuler(eulerTmp);
          posTmp.set(s.x + sideX * 0.31 * s.scale, s.y + 0.45 * s.scale + hop, s.z + sideZ * 0.31 * s.scale);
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

        eulerTmp.set(a.cheer ? -0.45 + sw * 0.15 : sw * 0.08, a.yaw, 0.06, 'YXZ');
        quatTmp.setFromEuler(eulerTmp);
        posTmp.set(a.x - sideX * 0.31 * a.scale, a.y + 0.84 * a.scale + Math.abs(sw) * 0.02, a.z - sideZ * 0.31 * a.scale);
        rotMat.compose(posTmp, quatTmp, scaleTmp);
        appArmL.setMatrixAt(a.idx, rotMat);

        eulerTmp.set(-sw * 0.08, a.yaw, -0.06, 'YXZ');
        quatTmp.setFromEuler(eulerTmp);
        posTmp.set(a.x + sideX * 0.31 * a.scale, a.y + 0.84 * a.scale + Math.abs(sw) * 0.02, a.z + sideZ * 0.31 * a.scale);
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
    sendOffGroup,
    wildGroup,
    capitalGroup,
    coloGroup,
    worldTreeGroup,
    broomYuno,
    broomAsta,
    sunRays,
    campLight,
    campFlames: [flameOuter, flameInner],
    grassLeaves,
    setScene,
    updateWorld,
    showWorldTree,
    hideWorldTree,
  };
}
