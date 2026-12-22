import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  createAstaFaceTexture,
  createAstaHeadbandTexture,
  createBlackBullsCrestTexture,
  createDemonBladeTexture,
  createGoldenDawnCrestTexture,
  createGreenMantisCrestTexture,
  createGrimoirePageTexture,
  createLilyFaceTexture,
  createMagnaFaceTexture,
  createMagicCircleTexture,
  createOrsiFaceTexture,
  createRadialGlowTexture,
  createSekkeFaceTexture,
  createVoxelFaceTexture,
  createYunoFaceTexture,
  MagicSigilVariant,
} from './textures';
import { CharacterRig } from './types';

export type VoxelHairStyle = 'spiky' | 'back' | 'side' | 'long' | 'pompadour' | 'twintails' | 'none';

export interface VoxelCharacterSpec {
  skin: number;
  hair: number;
  cloth: number;
  coat?: number;
  cloak?: number;
  cloakTrim?: number;
  collar?: number;
  belt?: number;
  arm?: number;
  band?: number;
  pants?: number;
  boot?: number;
  eye: string;
  brow?: string;
  hairStyle: VoxelHairStyle;
  scar?: boolean;
  stubble?: boolean;
  smirk?: boolean;
  blush?: boolean;
  bust?: boolean;
  glasses?: number;
  hat?: 'witch' | 'mask' | 'veil' | 'priest';
  katana?: boolean;
  cigarette?: boolean;
  mustache?: boolean;
  broad?: boolean;
  headband?: { color: number; starColor: number };
  pendant?: number;
  spikyTufts?: boolean;
  scale?: number;
  variant?: 'asta' | 'yuno' | 'lily' | 'orsi' | 'magna' | 'sekke';
}

export interface ClothNode {
  obj: THREE.Object3D;
  baseRx: number;
  baseRy: number;
  baseRz: number;
  rx: number;
  rz: number;
  vx: number;
  vz: number;
  stiffness: number;
  damping: number;
  windAmp: number;
  windFreq: number;
  windPhase: number;
  inertiaX: number;
  inertiaZ: number;
  minRx: number;
  maxRx: number;
  minRz: number;
  maxRz: number;
  legMode?: 'front' | 'back' | 'left' | 'right';
}

export function registerClothNode(
  root: THREE.Object3D,
  obj: THREE.Object3D,
  opts: Partial<Omit<ClothNode, 'obj' | 'baseRx' | 'baseRy' | 'baseRz' | 'rx' | 'rz' | 'vx' | 'vz'>> = {},
): ClothNode {
  const node: ClothNode = {
    obj,
    baseRx: obj.rotation.x,
    baseRy: obj.rotation.y,
    baseRz: obj.rotation.z,
    rx: 0,
    rz: 0,
    vx: 0,
    vz: 0,
    stiffness: opts.stiffness ?? 34,
    damping: opts.damping ?? 6.2,
    windAmp: opts.windAmp ?? 0.032,
    windFreq: opts.windFreq ?? 1.85,
    windPhase: opts.windPhase ?? Math.random() * Math.PI * 2,
    inertiaX: opts.inertiaX ?? 0.065,
    inertiaZ: opts.inertiaZ ?? 0.055,
    minRx: opts.minRx ?? -0.45,
    maxRx: opts.maxRx ?? 0.65,
    minRz: opts.minRz ?? -0.45,
    maxRz: opts.maxRz ?? 0.45,
    legMode: opts.legMode,
  };
  let list = root.userData.clothNodes as ClothNode[] | undefined;
  if (!list) {
    list = [];
    root.userData.clothNodes = list;
  }
  list.push(node);
  return node;
}

/**
 * Steps second-order spring-damper cloth/secondary-motion nodes for capes, veils,
 * pleated skirts, aprons, ribbon tails, and rosaries using each rig's velocity,
 * turn rate, ambient breeze, and walking leg swing.
 */
export function updateCharacterClothPhysics(rigs: CharacterRig[], dt: number, t: number): void {
  if (dt <= 0) return;
  const subDt = Math.min(0.033, dt);

  for (let i = 0; i < rigs.length; i++) {
    const rig = rigs[i];
    const nodes = rig.root.userData.clothNodes as ClothNode[] | undefined;
    if (!nodes || nodes.length === 0) continue;

    let prev = rig.root.userData.clothPrev as { x: number; y: number; z: number; ry: number } | undefined;
    const px = rig.root.position.x;
    const py = rig.root.position.y;
    const pz = rig.root.position.z;
    const ry = rig.root.rotation.y;

    let localVx = 0;
    let localVz = 0;
    let velY = 0;
    let yawRate = 0;

    if (!prev) {
      prev = { x: px, y: py, z: pz, ry };
      rig.root.userData.clothPrev = prev;
    } else {
      const dx = px - prev.x;
      const dy = py - prev.y;
      const dz = pz - prev.z;
      let dry = ry - prev.ry;
      while (dry > Math.PI) dry -= Math.PI * 2;
      while (dry < -Math.PI) dry += Math.PI * 2;

      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq > 6.25) {
        // Scene teleport: settle cloth instantly instead of snapping
        for (let n = 0; n < nodes.length; n++) {
          const nd = nodes[n];
          nd.rx = 0;
          nd.rz = 0;
          nd.vx = 0;
          nd.vz = 0;
          nd.obj.rotation.set(nd.baseRx, nd.baseRy, nd.baseRz);
        }
      } else {
        const vx = dx / subDt;
        const vz = dz / subDt;
        velY = THREE.MathUtils.clamp(dy / subDt, -8, 8);
        yawRate = THREE.MathUtils.clamp(dry / subDt, -8, 8);
        const s = Math.sin(ry);
        const c = Math.cos(ry);
        // Project world velocity into character local axes (+Z forward, +X left)
        localVz = THREE.MathUtils.clamp(vx * s + vz * c, -9, 9);
        localVx = THREE.MathUtils.clamp(vx * c - vz * s, -9, 9);
      }
      prev.x = px;
      prev.y = py;
      prev.z = pz;
      prev.ry = ry;
    }

    const legSwing = Math.max(Math.abs(rig.legL.rotation.x), Math.abs(rig.legR.rotation.x));
    const speedMag = Math.min(9, Math.hypot(localVx, localVz));

    for (let n = 0; n < nodes.length; n++) {
      const nd = nodes[n];
      const wave =
        Math.sin(t * nd.windFreq + nd.windPhase) * nd.windAmp +
        Math.sin(t * nd.windFreq * 2.13 + nd.windPhase * 1.7) * (nd.windAmp * 0.42);
      const swayZ =
        Math.cos(t * (nd.windFreq * 0.87) + nd.windPhase * 1.3) * (nd.windAmp * 0.65);

      // Drag from running (+localVz swings hanging cloth backward -> +rx) + gentle bounce flare
      let targetRx = wave + localVz * nd.inertiaX + (velY < -0.5 ? Math.min(0.18, -velY * 0.025) : 0);
      let targetRz = swayZ - localVx * nd.inertiaZ;

      // Centrifugal flare on sharp turns
      const turnPush = Math.abs(yawRate) * 0.026;
      if (nd.legMode === 'left') {
        targetRz -= turnPush + speedMag * 0.012;
      } else if (nd.legMode === 'right') {
        targetRz += turnPush + speedMag * 0.012;
      } else if (nd.legMode === 'front') {
        targetRx -= legSwing * 0.56;
      } else if (nd.legMode === 'back') {
        targetRx += legSwing * 0.34 + turnPush * 0.6;
      } else {
        targetRz += yawRate * nd.inertiaZ * 0.35;
      }

      targetRx = THREE.MathUtils.clamp(targetRx, nd.minRx, nd.maxRx);
      targetRz = THREE.MathUtils.clamp(targetRz, nd.minRz, nd.maxRz);

      const ax = (targetRx - nd.rx) * nd.stiffness - nd.vx * nd.damping;
      const az = (targetRz - nd.rz) * nd.stiffness - nd.vz * nd.damping;
      nd.vx += ax * subDt;
      nd.vz += az * subDt;
      nd.rx = THREE.MathUtils.clamp(nd.rx + nd.vx * subDt, nd.minRx, nd.maxRx);
      nd.rz = THREE.MathUtils.clamp(nd.rz + nd.vz * subDt, nd.minRz, nd.maxRz);

      nd.obj.rotation.set(nd.baseRx + nd.rx, nd.baseRy, nd.baseRz + nd.rz);
    }
  }
}

function mat(color: number, roughness = 0.76, metalness = 0.04, doubleSide = false): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function addMeshPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  x = 0,
  y = 0,
  z = 0,
  castShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function hexStr(c: number): string {
  return '#' + new THREE.Color(c).getHexString();
}

/**
 * Remade Demon-Slayer Sword: broad, battle-worn greatsword with stepped Demon-Slayer silhouette,
 * planar-mapped obsidian-iron blade texture, raised fuller ridge, gleaming bevel rails,
 * winged tarnished-bronze crossguard, ribbed leather grip, heavy pommel, and contoured Anti-Magic aura.
 */
export function buildDemonSlayerSword(castShadow = true): {
  sword: THREE.Group;
  antiAura: THREE.Mesh;
} {
  const sword = new THREE.Group();

  // Wide straight blackened-steel Demon-Slayer slab matching the anime reference
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.275, 0.36);
  bladeShape.lineTo(0.275, 1.72);
  bladeShape.lineTo(-0.275, 1.72);
  bladeShape.lineTo(-0.275, 0.36);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.018,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.02);

  // Normalize planar UVs so the mottled blackened patina & subtle bevel shading map evenly
  const posAttr = bladeGeo.attributes.position;
  const uvAttr = bladeGeo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    uvAttr.setXY(
      i,
      THREE.MathUtils.clamp((px + 0.295) / 0.59, 0, 1),
      THREE.MathUtils.clamp(py / 1.72, 0, 1),
    );
  }
  uvAttr.needsUpdate = true;

  const bladeTex = createDemonBladeTexture(4);
  const ironMat = new THREE.MeshStandardMaterial({
    map: bladeTex,
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.42,
  });
  const blade = new THREE.Mesh(bladeGeo, ironMat);
  blade.position.y = -1.88;
  blade.castShadow = castShadow;
  sword.add(blade);

  // Tarnished olive-bronze hardware & pronounced upper central spine extending halfway down the blade
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0x5c5334,
    roughness: 0.44,
    metalness: 0.64,
  });
  const spineMat = new THREE.MeshStandardMaterial({
    color: 0x4b432a,
    roughness: 0.48,
    metalness: 0.58,
  });

  // Tang bridge across the slight gap below crossguard + upper bronze spine rib
  addMeshPart(sword, new THREE.BoxGeometry(0.052, 0.94, 0.076), spineMat, 0, -0.53, 0, false);

  // Contoured Anti-Magic crimson-black edge aura hugging the slab blade
  const auraShape = new THREE.Shape();
  auraShape.moveTo(0, -0.08);
  auraShape.lineTo(0.35, 0.36);
  auraShape.lineTo(0.35, 1.78);
  auraShape.lineTo(-0.35, 1.78);
  auraShape.lineTo(-0.35, 0.36);
  auraShape.closePath();

  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xe62e49,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const antiAura = new THREE.Mesh(new THREE.ShapeGeometry(auraShape), auraMat);
  antiAura.position.set(0, -1.88, 0.042);
  sword.add(antiAura);

  // Slim straight horizontal tarnished olive-bronze crossguard + subtle central boss
  addMeshPart(sword, new THREE.BoxGeometry(0.72, 0.048, 0.088), guardMat, 0, -0.06, 0, castShadow);
  [-0.37, 0.37].forEach((gx) => {
    const cap = addMeshPart(sword, new THREE.ConeGeometry(0.032, 0.08, 6), guardMat, gx, -0.06, 0, false);
    cap.rotation.z = gx > 0 ? -Math.PI / 2 : Math.PI / 2;
  });
  const boss = addMeshPart(sword, new THREE.CylinderGeometry(0.042, 0.042, 0.098, 8), guardMat, 0, -0.06, 0, false);
  boss.rotation.x = Math.PI / 2;

  // Long slim tarnished dark-bronze/soot-wrapped cylindrical grip + compact cap pommel
  const gripMat = mat(0x3a3222, 0.72, 0.28);
  addMeshPart(sword, new THREE.CylinderGeometry(0.035, 0.039, 0.48, 10), gripMat, 0, 0.2, 0, castShadow);
  addMeshPart(sword, new THREE.CylinderGeometry(0.052, 0.042, 0.065, 8), guardMat, 0, 0.46, 0, castShadow);

  return { sword, antiAura };
}

/**
 * Builds Asta's second Anti-Magic blade, the Demon-Dweller Sword (Shukuma no Tsurugi),
 * matching the exact hand-grip pivot and API of buildDemonSlayerSword so mid-fight
 * switching is seamless. Slender blackened-iron double-edged blade, engraved central
 * fuller with faint cyan/crimson rune ticks, ornate swept crossguard, and ring pommel.
 */
export function buildDemonDwellerSword(castShadow = true): {
  sword: THREE.Group;
  antiAura: THREE.Mesh;
} {
  const sword = new THREE.Group();

  // Sleek, tapered double-edged longsword profile
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, -0.06);
  bladeShape.lineTo(0.135, 0.34);
  bladeShape.lineTo(0.148, 1.78);
  bladeShape.lineTo(-0.148, 1.78);
  bladeShape.lineTo(-0.135, 0.34);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.016);

  const posAttr = bladeGeo.attributes.position;
  const uvAttr = bladeGeo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    uvAttr.setXY(
      i,
      THREE.MathUtils.clamp((px + 0.165) / 0.33, 0, 1),
      THREE.MathUtils.clamp((py + 0.06) / 1.84, 0, 1),
    );
  }
  uvAttr.needsUpdate = true;

  const bladeTex = createDemonBladeTexture(4);
  const ironMat = new THREE.MeshStandardMaterial({
    map: bladeTex,
    color: 0xd9e6f2,
    roughness: 0.44,
    metalness: 0.62,
  });
  const blade = new THREE.Mesh(bladeGeo, ironMat);
  blade.position.y = -1.94;
  blade.castShadow = castShadow;
  sword.add(blade);

  // Dark obsidian fuller ridge & etched mana-absorbing rune bands
  const fullerMat = new THREE.MeshStandardMaterial({
    color: 0x161926,
    roughness: 0.42,
    metalness: 0.72,
  });
  addMeshPart(sword, new THREE.BoxGeometry(0.056, 1.56, 0.062), fullerMat, 0, -0.96, 0, false);

  const runeCyanMat = new THREE.MeshBasicMaterial({
    color: 0x4be6ff,
    transparent: true,
    opacity: 0.72,
  });
  const runeCrimsonMat = new THREE.MeshBasicMaterial({
    color: 0xff3b5c,
    transparent: true,
    opacity: 0.68,
  });
  [-0.42, -0.78, -1.14, -1.46].forEach((ry, i) => {
    const rMat = i % 2 === 0 ? runeCyanMat : runeCrimsonMat;
    addMeshPart(sword, new THREE.BoxGeometry(0.095, 0.022, 0.068), rMat, 0, ry, 0, false);
  });

  // Contoured Anti-Magic cyan-crimson edge aura hugging the slender blade
  const auraShape = new THREE.Shape();
  auraShape.moveTo(0, -0.14);
  auraShape.lineTo(0.205, 0.34);
  auraShape.lineTo(0.215, 1.84);
  auraShape.lineTo(-0.215, 1.84);
  auraShape.lineTo(-0.205, 0.34);
  auraShape.closePath();

  const auraMat = new THREE.MeshBasicMaterial({
    color: 0x3de2ff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const antiAura = new THREE.Mesh(new THREE.ShapeGeometry(auraShape), auraMat);
  antiAura.position.set(0, -1.94, 0.036);
  sword.add(antiAura);

  // Ornate swept curved bronze-gold crossguard with diamond collar
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0x8f7342,
    roughness: 0.36,
    metalness: 0.76,
  });
  addMeshPart(sword, new THREE.BoxGeometry(0.56, 0.056, 0.088), guardMat, 0, -0.08, 0, castShadow);
  [-1, 1].forEach((side) => {
    const wing = addMeshPart(sword, new THREE.BoxGeometry(0.18, 0.045, 0.072), guardMat, side * 0.29, -0.13, 0, castShadow);
    wing.rotation.z = side * -0.58;
    const tip = addMeshPart(sword, new THREE.ConeGeometry(0.032, 0.09, 6), guardMat, side * 0.37, -0.2, 0, false);
    tip.rotation.z = side * -2.2;
  });
  const collar = addMeshPart(sword, new THREE.OctahedronGeometry(0.068, 0), guardMat, 0, -0.08, 0, false);
  collar.scale.set(0.9, 1.35, 0.78);

  // Slender dark leather grip + signature hollow circular pommel ring
  const gripMat = mat(0x231d28, 0.72, 0.25);
  addMeshPart(sword, new THREE.CylinderGeometry(0.032, 0.035, 0.44, 10), gripMat, 0, 0.16, 0, castShadow);
  [-0.02, 0.12, 0.26, 0.36].forEach((wy) => {
    addMeshPart(sword, new THREE.TorusGeometry(0.036, 0.008, 6, 12), guardMat, 0, wy, 0, false).rotation.x = Math.PI / 2;
  });
  const pommelRing = addMeshPart(sword, new THREE.TorusGeometry(0.068, 0.016, 8, 16), guardMat, 0, 0.45, 0, castShadow);
  pommelRing.rotation.y = Math.PI / 2;

  return { sword, antiAura };
}

/**
 * Builds a crisp Minecraft-like blocky voxel humanoid rig (~2.38 units tall)
 * with pixel-art face, boxy cube head, layered voxel hair, squad cloaks,
 * accessories, and articulated limb pivots.
 */
export function buildVoxelHuman(
  spec: VoxelCharacterSpec,
  anisotropy: number,
  blobTex: THREE.Texture,
  castShadow = true,
): CharacterRig {
  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.98;
  root.add(hips);

  // Soft contact shadow grounded at Y = 0.025
  const bs = new THREE.Mesh(
    new THREE.CircleGeometry(0.76, 20),
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }),
  );
  bs.rotation.x = -Math.PI / 2;
  bs.position.y = 0.025;
  bs.userData.blob = 1;
  root.add(bs);

  const skinMat = mat(spec.skin, 0.74, 0.02);
  const clothMat = mat(spec.cloth, 0.84, 0.04);
  const coatMat = mat(spec.coat ?? spec.cloth, 0.84, 0.05, true);
  const pantsMat = mat(spec.pants ?? 0x1e202c, 0.86, 0.03);
  const bootMat = mat(spec.boot ?? 0x15141c, 0.62, 0.12);
  const beltMat = mat(spec.belt ?? 0x523927, 0.6, 0.16);
  const metalMat = mat(0xd8bf6a, 0.3, 0.8);
  const hairMat = mat(spec.hair, 0.76, 0.04);
  const armMat = mat(spec.arm ?? spec.cloth, 0.82, 0.04);
  const bandMat = mat(spec.band ?? spec.cloth, 0.76, 0.06);
  const collarMat = mat(spec.collar ?? spec.cloth, 0.8, 0.04);

  const wMul = spec.broad ? 1.16 : 1.0;
  const isAsta = spec.variant === 'asta';
  const isYuno = spec.variant === 'yuno';
  const isLily = spec.variant === 'lily';
  const isOrsi = spec.variant === 'orsi';
  const isMagna = spec.variant === 'magna';
  const isSekke = spec.variant === 'sekke';

  if (isAsta) {
    const shirtMat = mat(0xece6d8, 0.88, 0.02);
    const shirtShadeMat = mat(0xd8d0be, 0.9, 0.02);
    const jacketMat = mat(0x22303c, 0.82, 0.05);
    const jacketDarkMat = mat(0x18222b, 0.86, 0.04);
    const cuffMat = mat(0xe6dfd0, 0.86, 0.02);
    const beltLeatherMat = mat(0x7a4d32, 0.62, 0.12);
    const pouchMat = mat(0x78482c, 0.66, 0.1);
    const pouchFlapMat = mat(0x5a341e, 0.72, 0.08);
    const buckleMat = mat(0xb4b8c2, 0.34, 0.78);
    const buckleDarkMat = mat(0x2c221d, 0.8, 0.08);
    const pageEdgeMat = mat(0xdfd6c0, 0.9, 0.0);

    // Cream inner tunic torso + lower hem skirt extending past belt with side vents
    addMeshPart(hips, new THREE.BoxGeometry(0.54, 0.2, 0.3), pantsMat, 0, 0.06, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.55, 0.58, 0.31), shirtMat, 0, 0.47, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.52, 0.16, 0.33), shirtMat, 0, 0.09, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.52, 0.025, 0.336), shirtShadeMat, 0, 0.02, 0, false);
    // Side hem notches
    addMeshPart(hips, new THREE.BoxGeometry(0.03, 0.075, 0.06), jacketDarkMat, -0.262, 0.05, 0, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.03, 0.075, 0.06), jacketDarkMat, 0.262, 0.05, 0, false);

    // Subtle V-neck skin notch at center throat
    addMeshPart(hips, new THREE.BoxGeometry(0.18, 0.11, 0.028), skinMat, 0, 0.72, 0.155, false);

    // Cropped dark slate-navy open jacket worn over the cream tunic
    addMeshPart(hips, new THREE.BoxGeometry(0.59, 0.39, 0.08), jacketMat, 0, 0.55, -0.142, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.07, 0.39, 0.34), jacketMat, -0.268, 0.55, 0.0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.07, 0.39, 0.34), jacketMat, 0.268, 0.55, 0.0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.18, 0.39, 0.08), jacketMat, -0.21, 0.55, 0.138, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.18, 0.39, 0.08), jacketMat, 0.21, 0.55, 0.138, castShadow);
    // Jacket collar & lower hem trim
    addMeshPart(hips, new THREE.BoxGeometry(0.59, 0.04, 0.35), jacketDarkMat, 0, 0.365, -0.005, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.17, 0.05, 0.35), jacketMat, -0.2, 0.74, -0.01, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.17, 0.05, 0.35), jacketMat, 0.2, 0.74, -0.01, false);
    // Rolled shirt cuffs peeking at front lapels are handled on arms below, plus subtle inner shoulder crease
    addMeshPart(hips, new THREE.BoxGeometry(0.24, 0.04, 0.33), cuffMat, 0, 0.74, -0.02, false);

    // Thick saddle-brown leather belt + pewter hollow rectangular buckle + tucked tail
    addMeshPart(hips, new THREE.BoxGeometry(0.59, 0.115, 0.36), beltLeatherMat, 0, 0.215, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.6, 0.018, 0.368), pouchFlapMat, 0, 0.265, 0, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.6, 0.018, 0.368), pouchFlapMat, 0, 0.165, 0, false);
    // Rectangular silver frame buckle
    addMeshPart(hips, new THREE.BoxGeometry(0.12, 0.125, 0.035), buckleMat, 0, 0.215, 0.182, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.068, 0.072, 0.04), buckleDarkMat, 0, 0.215, 0.184, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.045, 0.018, 0.046), buckleMat, 0.01, 0.215, 0.186, false);
    // Belt loop + diagonal tucked tail on character-left (+X, viewer-right)
    addMeshPart(hips, new THREE.BoxGeometry(0.038, 0.135, 0.04), pouchFlapMat, 0.115, 0.215, 0.186, false);
    const beltTail = addMeshPart(hips, new THREE.BoxGeometry(0.18, 0.078, 0.032), beltLeatherMat, 0.175, 0.155, 0.184, false);
    beltTail.rotation.z = -0.34;
    addMeshPart(beltTail, new THREE.BoxGeometry(0.025, 0.076, 0.034), buckleMat, 0.082, 0, 0, false);

    // Grimoire leather hip pouch on Asta's LEFT hip (+X = viewer-right on front view, viewer-left on back view)
    const pouch = new THREE.Group();
    pouch.position.set(0.325, 0.145, -0.01);
    pouch.rotation.z = 0.2;
    addMeshPart(pouch, new THREE.BoxGeometry(0.09, 0.16, 0.16), pouchFlapMat, -0.03, 0.095, 0, false);
    addMeshPart(pouch, new THREE.BoxGeometry(0.145, 0.29, 0.23), pouchMat, 0.035, -0.105, 0, castShadow);
    // Parchment book edges peeking inside top edge
    addMeshPart(pouch, new THREE.BoxGeometry(0.11, 0.035, 0.19), pageEdgeMat, 0.035, 0.042, 0, false);
    // Fold-over flap + brass clasp button
    addMeshPart(pouch, new THREE.BoxGeometry(0.158, 0.14, 0.242), pouchFlapMat, 0.035, -0.005, 0, false);
    addMeshPart(pouch, new THREE.BoxGeometry(0.032, 0.09, 0.06), beltLeatherMat, 0.108, -0.065, 0, false);
    addMeshPart(pouch, new THREE.BoxGeometry(0.038, 0.038, 0.038), metalMat, 0.118, -0.095, 0, false);
    hips.add(pouch);
  } else if (isYuno) {
    const tunicMat = mat(0x23262c, 0.82, 0.06);
    const tunicShadeMat = mat(0x181b20, 0.86, 0.05);
    const whiteTrimMat = mat(0xe3e5ea, 0.8, 0.06);
    const goldMat = mat(0xcfb056, 0.32, 0.72);
    const mantleMat = mat(0xdfd0a6, 0.85, 0.04, true);
    const mantleGoldMat = mat(0xb89c52, 0.36, 0.65, true);
    const furMat = mat(0xede2c4, 0.94, 0.0);
    const furShadeMat = mat(0xcbbba0, 0.94, 0.0);
    const beltLeatherMat = mat(0x74482c, 0.62, 0.12);
    const beltDarkMat = mat(0x52311d, 0.74, 0.08);
    const pouchMat = mat(0x78482c, 0.66, 0.1);
    const pouchSmallMat = mat(0x683e26, 0.68, 0.1);
    const buckleMat = mat(0xb8bcc6, 0.32, 0.78);
    const pageEdgeMat = mat(0xdfd6c0, 0.9, 0.0);
    const gemBlueMat = new THREE.MeshStandardMaterial({
      color: 0x3b78d8,
      emissive: 0x1d4ea0,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.35,
    });
    const gemHiMat = new THREE.MeshStandardMaterial({
      color: 0x82c4ff,
      emissive: 0x3b86e0,
      emissiveIntensity: 0.5,
      roughness: 0.18,
      metalness: 0.2,
    });
    const cordMat = mat(0x9a7d3a, 0.48, 0.55);

    const gdCrestTex = createGoldenDawnCrestTexture(anisotropy);
    const gdCrestMat = new THREE.MeshStandardMaterial({
      map: gdCrestTex,
      transparent: true,
      alphaTest: 0.12,
      roughness: 0.42,
      metalness: 0.52,
      side: THREE.DoubleSide,
    });

    // Core dark charcoal military tunic + flared lower coat skirt with crisp white hem & gold vertical stripes
    addMeshPart(hips, new THREE.BoxGeometry(0.54, 0.2, 0.3), pantsMat, 0, 0.06, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.55, 0.58, 0.31), tunicMat, 0, 0.47, 0, castShadow);
    // High standing military collar peeking cleanly above the fur ring
    addMeshPart(hips, new THREE.BoxGeometry(0.32, 0.15, 0.29), tunicShadeMat, 0, 0.765, 0, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.032, 0.11, 0.03), whiteTrimMat, 0, 0.77, 0.15, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.042, 0.028, 0.032), goldMat, -0.055, 0.77, 0.148, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.042, 0.028, 0.032), goldMat, 0.055, 0.77, 0.148, false);

    // Crisp white vertical placket & double gold piping down front chest
    addMeshPart(hips, new THREE.BoxGeometry(0.044, 0.5, 0.026), whiteTrimMat, 0, 0.46, 0.155, false);
    ([-1, 1] as const).forEach((s) => {
      addMeshPart(hips, new THREE.BoxGeometry(0.026, 0.5, 0.028), goldMat, s * 0.135, 0.46, 0.154, false);
      // Paired brass buttons
      [0.44, 0.34].forEach((by) => {
        addMeshPart(hips, new THREE.BoxGeometry(0.032, 0.032, 0.03), goldMat, s * 0.092, by, 0.156, false);
      });
    });

    // Flared lower coat skirt below belt with white bottom hem & gold front piping
    addMeshPart(hips, new THREE.BoxGeometry(0.58, 0.25, 0.345), tunicMat, 0, 0.035, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.588, 0.034, 0.354), whiteTrimMat, 0, -0.088, 0, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.046, 0.255, 0.028), whiteTrimMat, 0, 0.035, 0.172, false);
    ([-1, 1] as const).forEach((s) => {
      addMeshPart(hips, new THREE.BoxGeometry(0.026, 0.255, 0.03), goldMat, s * 0.145, 0.035, 0.172, false);
    });

    // Brown leather belt + silver rectangular X-bevel buckle
    addMeshPart(hips, new THREE.BoxGeometry(0.59, 0.105, 0.365), beltLeatherMat, 0, 0.195, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.6, 0.016, 0.372), beltDarkMat, 0, 0.242, 0, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.6, 0.016, 0.372), beltDarkMat, 0, 0.148, 0, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.125, 0.115, 0.034), buckleMat, 0, 0.195, 0.186, false);
    const xb1 = addMeshPart(hips, new THREE.BoxGeometry(0.11, 0.016, 0.038), beltDarkMat, 0, 0.195, 0.188, false);
    xb1.rotation.z = 0.72;
    const xb2 = addMeshPart(hips, new THREE.BoxGeometry(0.11, 0.016, 0.038), beltDarkMat, 0, 0.195, 0.188, false);
    xb2.rotation.z = -0.72;

    // Dual leather hip pouches matching the turnaround: large grimoire satchel on +X (viewer-right front), smaller pouch on -X
    const pouchL = new THREE.Group();
    pouchL.position.set(0.325, 0.13, -0.01);
    pouchL.rotation.z = 0.18;
    addMeshPart(pouchL, new THREE.BoxGeometry(0.085, 0.15, 0.15), beltDarkMat, -0.03, 0.09, 0, false);
    addMeshPart(pouchL, new THREE.BoxGeometry(0.145, 0.29, 0.23), pouchMat, 0.035, -0.105, 0, castShadow);
    addMeshPart(pouchL, new THREE.BoxGeometry(0.11, 0.035, 0.19), pageEdgeMat, 0.035, 0.042, 0, false);
    addMeshPart(pouchL, new THREE.BoxGeometry(0.156, 0.14, 0.24), beltDarkMat, 0.035, -0.005, 0, false);
    addMeshPart(pouchL, new THREE.BoxGeometry(0.032, 0.09, 0.056), beltLeatherMat, 0.108, -0.065, 0, false);
    addMeshPart(pouchL, new THREE.BoxGeometry(0.038, 0.038, 0.038), goldMat, 0.118, -0.092, 0, false);
    hips.add(pouchL);

    const pouchR = new THREE.Group();
    pouchR.position.set(-0.315, 0.125, -0.01);
    pouchR.rotation.z = -0.14;
    addMeshPart(pouchR, new THREE.BoxGeometry(0.075, 0.12, 0.12), beltDarkMat, 0.025, 0.075, 0, false);
    addMeshPart(pouchR, new THREE.BoxGeometry(0.11, 0.22, 0.17), pouchSmallMat, -0.025, -0.075, 0, castShadow);
    addMeshPart(pouchR, new THREE.BoxGeometry(0.118, 0.095, 0.178), beltDarkMat, -0.025, -0.005, 0, false);
    addMeshPart(pouchR, new THREE.BoxGeometry(0.028, 0.032, 0.032), goldMat, -0.088, -0.06, 0, false);
    hips.add(pouchR);

    // ===== GOLDEN DAWN HALF-CLOAK / SHOULDER MANTLE =====
    const gdBackPivot = new THREE.Group();
    gdBackPivot.position.set(0, 0.76, -0.232);
    gdBackPivot.rotation.x = 0.08;
    hips.add(gdBackPivot);

    const gdBackShape = new THREE.Shape();
    gdBackShape.moveTo(-0.34, 0);
    gdBackShape.lineTo(0.34, 0);
    gdBackShape.quadraticCurveTo(0.56, -0.18, 0.64, -0.44);
    gdBackShape.quadraticCurveTo(0.0, -0.56, -0.64, -0.44);
    gdBackShape.quadraticCurveTo(-0.56, -0.18, -0.34, 0);
    gdBackShape.closePath();
    addMeshPart(
      gdBackPivot,
      new THREE.ExtrudeGeometry(gdBackShape, {
        depth: 0.056,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.01,
        bevelSegments: 2,
      }),
      mantleMat,
      0,
      0,
      0,
      castShadow,
    );

    const gdBackTrim = new THREE.Shape();
    gdBackTrim.moveTo(-0.64, -0.415);
    gdBackTrim.quadraticCurveTo(0.0, -0.535, 0.64, -0.415);
    gdBackTrim.lineTo(0.64, -0.462);
    gdBackTrim.quadraticCurveTo(0.0, -0.582, -0.64, -0.462);
    gdBackTrim.closePath();
    addMeshPart(
      gdBackPivot,
      new THREE.ExtrudeGeometry(gdBackTrim, { depth: 0.084, bevelEnabled: false }),
      mantleGoldMat,
      0,
      0,
      -0.014,
      false,
    );

    const gdBackCrest = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), gdCrestMat);
    gdBackCrest.position.set(0, -0.26, -0.022);
    gdBackCrest.rotation.y = Math.PI;
    gdBackPivot.add(gdBackCrest);
    registerClothNode(root, gdBackPivot, {
      stiffness: 26,
      damping: 5.2,
      windAmp: 0.036,
      windFreq: 1.7,
      inertiaX: 0.085,
      inertiaZ: 0.05,
      minRx: -0.04,
      maxRx: 0.65,
      minRz: -0.18,
      maxRz: 0.18,
      legMode: 'back',
    });

    // Shoulder yokes draping gracefully across both shoulders
    ([-1, 1] as const).forEach((s) => {
      const sh = addMeshPart(hips, new THREE.BoxGeometry(0.32, 0.115, 0.46), mantleMat, s * 0.285, 0.72, -0.01, castShadow);
      sh.rotation.z = -s * 0.28;
      const shG = addMeshPart(hips, new THREE.BoxGeometry(0.055, 0.05, 0.468), mantleGoldMat, s * 0.435, 0.66, -0.01, false);
      shG.rotation.z = -s * 0.28;
    });

    // Asymmetric diagonal front mantle fastened at viewer-left (-X) collarbone
    const gdFrontPivot = new THREE.Group();
    gdFrontPivot.position.set(0, 0.76, 0.178);
    gdFrontPivot.rotation.x = -0.06;
    hips.add(gdFrontPivot);

    const gdFrontShape = new THREE.Shape();
    gdFrontShape.moveTo(-0.34, 0);
    gdFrontShape.lineTo(-0.08, -0.04);
    gdFrontShape.lineTo(0.08, -0.07);
    gdFrontShape.lineTo(0.34, 0);
    gdFrontShape.quadraticCurveTo(0.56, -0.18, 0.6, -0.38);
    gdFrontShape.lineTo(0.04, -0.44);
    gdFrontShape.lineTo(-0.22, -0.14);
    gdFrontShape.lineTo(-0.56, -0.32);
    gdFrontShape.quadraticCurveTo(-0.52, -0.14, -0.34, 0);
    gdFrontShape.closePath();
    addMeshPart(
      gdFrontPivot,
      new THREE.ExtrudeGeometry(gdFrontShape, {
        depth: 0.052,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.008,
        bevelSegments: 2,
      }),
      mantleMat,
      0,
      0,
      0,
      castShadow,
    );

    const gfPts: Array<[number, number]> = [
      [-0.56, -0.32],
      [-0.22, -0.14],
      [0.04, -0.44],
      [0.6, -0.38],
    ];
    const gdFrontTrim = new THREE.Shape();
    gdFrontTrim.moveTo(gfPts[0][0], gfPts[0][1] + 0.028);
    gfPts.slice(1).forEach(([tx, ty]) => gdFrontTrim.lineTo(tx, ty + 0.028));
    for (let i = gfPts.length - 1; i >= 0; i--) {
      gdFrontTrim.lineTo(gfPts[i][0], gfPts[i][1] - 0.016);
    }
    gdFrontTrim.closePath();
    addMeshPart(
      gdFrontPivot,
      new THREE.ExtrudeGeometry(gdFrontTrim, { depth: 0.08, bevelEnabled: false }),
      mantleGoldMat,
      0,
      0,
      -0.014,
      false,
    );

    // Square gold clasp pin at viewer-left collarbone (-X)
    addMeshPart(gdFrontPivot, new THREE.BoxGeometry(0.105, 0.105, 0.036), beltDarkMat, -0.19, -0.095, 0.066, false);
    addMeshPart(gdFrontPivot, new THREE.BoxGeometry(0.082, 0.082, 0.042), goldMat, -0.19, -0.095, 0.07, false);

    // Golden Dawn shield crest on front-left chest (+X, viewer-right)
    const gdFrontCrest = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), gdCrestMat);
    gdFrontCrest.position.set(0.24, -0.23, 0.072);
    gdFrontPivot.add(gdFrontCrest);

    // Blue magicite cross pendant hanging on gold cord over front mantle
    const cordL = addMeshPart(gdFrontPivot, new THREE.BoxGeometry(0.016, 0.28, 0.016), cordMat, -0.065, -0.13, 0.074, false);
    cordL.rotation.z = 0.44;
    const cordR = addMeshPart(gdFrontPivot, new THREE.BoxGeometry(0.016, 0.28, 0.016), cordMat, 0.065, -0.13, 0.074, false);
    cordR.rotation.z = -0.44;
    const pendant = new THREE.Group();
    pendant.position.set(0, -0.32, 0.078);
    addMeshPart(pendant, new THREE.BoxGeometry(0.048, 0.14, 0.028), gemBlueMat, 0, 0, 0, false);
    addMeshPart(pendant, new THREE.BoxGeometry(0.13, 0.048, 0.028), gemBlueMat, 0, 0.012, 0, false);
    addMeshPart(pendant, new THREE.BoxGeometry(0.036, 0.036, 0.034), gemHiMat, 0, 0.012, 0.004, false);
    addMeshPart(pendant, new THREE.BoxGeometry(0.026, 0.026, 0.032), goldMat, 0, 0.078, 0, false);
    gdFrontPivot.add(pendant);

    // Fluffy cream-beige fur collar encircling the entire neck
    const furTuftGeo = new THREE.ConeGeometry(0.068, 0.16, 4);
    const furCount = 16;
    for (let i = 0; i < furCount; i++) {
      const ang = (i / furCount) * Math.PI * 2;
      const fx = Math.sin(ang) * 0.285;
      const fz = Math.cos(ang) * 0.215 - 0.01;
      const ft = addMeshPart(hips, furTuftGeo, i % 2 === 0 ? furMat : furShadeMat, fx, 0.765, fz, false);
      ft.rotation.order = 'YXZ';
      ft.rotation.set(Math.PI / 2 + 0.26, ang, 0);
      ft.scale.set(0.95, 0.9 + (i % 3) * 0.12, 0.72);
    }
    addMeshPart(hips, new THREE.BoxGeometry(0.56, 0.095, 0.42), furShadeMat, 0, 0.77, -0.015, false);
    registerClothNode(root, gdFrontPivot, {
      stiffness: 32,
      damping: 6.0,
      windAmp: 0.024,
      windFreq: 1.9,
      inertiaX: 0.035,
      inertiaZ: 0.035,
      minRx: -0.28,
      maxRx: 0.03,
      minRz: -0.12,
      maxRz: 0.12,
    });
  } else if (isLily) {
    const habitMat = mat(0x1f2633, 0.86, 0.05, true);
    const habitPleatMat = mat(0x283142, 0.85, 0.05, true);
    const whiteMat = mat(0xf2ede2, 0.88, 0.02, true);
    const creamShadeMat = mat(0xdcd4c5, 0.9, 0.02, true);
    const beltMatL = mat(0x584030, 0.66, 0.12);
    const woodBeadMat = mat(0x7a5436, 0.58, 0.1);
    const woodCrossMat = mat(0x8e603b, 0.56, 0.1);
    const goldMat = mat(0xe0b84e, 0.3, 0.78);
    const goldHiMat = mat(0xffdf80, 0.24, 0.82);

    // Core dark navy habit bodice + soft contoured chest bust bump
    addMeshPart(hips, new THREE.BoxGeometry(0.54, 0.2, 0.3), habitMat, 0, 0.1, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.55, 0.56, 0.31), habitMat, 0, 0.47, 0, castShadow);

    const upperSlope = addMeshPart(hips, new THREE.BoxGeometry(0.47, 0.13, 0.11), habitMat, 0, 0.58, 0.155, castShadow);
    upperSlope.rotation.x = -0.38;
    const lobeGeo = new THREE.SphereGeometry(0.134, 12, 10);
    ([-1, 1] as const).forEach((side) => {
      const lobe = addMeshPart(hips, lobeGeo, habitMat, side * 0.125, 0.515, 0.18, castShadow);
      lobe.scale.set(1.0, 0.82, 0.88);
    });
    addMeshPart(hips, new THREE.BoxGeometry(0.24, 0.14, 0.125), habitMat, 0, 0.515, 0.18, false);
    const lowerSlope = addMeshPart(hips, new THREE.BoxGeometry(0.44, 0.11, 0.11), habitMat, 0, 0.435, 0.158, false);
    lowerSlope.rotation.x = 0.34;

    // White front center apron bib panel hugging gently across chest
    addMeshPart(hips, new THREE.BoxGeometry(0.32, 0.34, 0.045), whiteMat, 0, 0.38, 0.165, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.26, 0.16, 0.08), whiteMat, 0, 0.53, 0.228, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.33, 0.025, 0.05), creamShadeMat, 0, 0.23, 0.168, false);

    // Scalloped white shoulder wimple collar framing the neckline
    addMeshPart(hips, new THREE.BoxGeometry(0.56, 0.14, 0.35), whiteMat, 0, 0.705, 0.005, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.42, 0.09, 0.06), whiteMat, 0, 0.635, 0.195, false);
    [-0.14, 0, 0.14].forEach((sx) => {
      addMeshPart(hips, new THREE.BoxGeometry(0.08, 0.05, 0.062), whiteMat, sx, 0.585, 0.205, false);
    });
    addMeshPart(hips, new THREE.BoxGeometry(0.44, 0.03, 0.36), creamShadeMat, 0, 0.63, 0.002, false);

    // Golden beaded necklace + warm gold cross pendant over chest bib
    const cL = addMeshPart(hips, new THREE.BoxGeometry(0.016, 0.22, 0.016), goldMat, -0.065, 0.695, 0.232, false);
    cL.rotation.z = 0.48;
    const cR = addMeshPart(hips, new THREE.BoxGeometry(0.016, 0.22, 0.016), goldMat, 0.065, 0.695, 0.232, false);
    cR.rotation.z = -0.48;
    const crossG = new THREE.Group();
    crossG.position.set(0, 0.565, 0.268);
    addMeshPart(crossG, new THREE.BoxGeometry(0.038, 0.125, 0.022), goldMat, 0, 0, 0, false);
    addMeshPart(crossG, new THREE.BoxGeometry(0.1, 0.038, 0.022), goldMat, 0, 0.016, 0, false);
    addMeshPart(crossG, new THREE.BoxGeometry(0.022, 0.022, 0.028), goldHiMat, 0, 0.016, 0.004, false);
    hips.add(crossG);

    // Warm brown waist belt
    addMeshPart(hips, new THREE.BoxGeometry(0.57, 0.075, 0.345), beltMatL, 0, 0.19, 0, castShadow);

    // ===== HANGING WOODEN ROSARY BEADS & CROSS (pendulum cloth physics) =====
    const rosaryPivot = new THREE.Group();
    rosaryPivot.position.set(-0.26, 0.175, 0.155);
    hips.add(rosaryPivot);
    const beadGeo = new THREE.SphereGeometry(0.022, 6, 5);
    for (let bi = 0; bi < 10; bi++) {
      const bt = bi / 9;
      const bx = -Math.sin(bt * Math.PI) * 0.07;
      const by = -bt * 0.27;
      const bz = Math.sin(bt * Math.PI) * 0.04;
      addMeshPart(rosaryPivot, beadGeo, woodBeadMat, bx, by, bz, false);
    }
    for (let bi = 0; bi < 4; bi++) {
      addMeshPart(rosaryPivot, beadGeo, woodBeadMat, -0.02, -0.28 - bi * 0.048, 0.02, false);
    }
    addMeshPart(rosaryPivot, new THREE.BoxGeometry(0.032, 0.13, 0.02), woodCrossMat, -0.02, -0.52, 0.02, false);
    addMeshPart(rosaryPivot, new THREE.BoxGeometry(0.095, 0.032, 0.02), woodCrossMat, -0.02, -0.495, 0.02, false);
    registerClothNode(root, rosaryPivot, {
      stiffness: 18,
      damping: 3.4,
      windAmp: 0.048,
      windFreq: 2.1,
      inertiaX: 0.095,
      inertiaZ: 0.085,
      minRx: -0.42,
      maxRx: 0.65,
      minRz: -0.52,
      maxRz: 0.22,
    });

    // ===== 4-PANEL FLARED PLEATED FLOOR-LENGTH SKIRT (cloth physics) =====
    const makeSkirtPanel = (
      px: number,
      pz: number,
      rotX: number,
      rotZ: number,
      topW: number,
      botW: number,
      len: number,
      depth: number,
      isFrontOrBack: boolean,
      mode: 'front' | 'back' | 'left' | 'right',
    ) => {
      const pv = new THREE.Group();
      pv.position.set(px, 0.165, pz);
      pv.rotation.set(rotX, 0, rotZ);
      hips.add(pv);

      const shp = new THREE.Shape();
      shp.moveTo(-topW / 2, 0);
      shp.lineTo(topW / 2, 0);
      shp.lineTo(botW / 2, -len);
      shp.lineTo(-botW / 2, -len);
      shp.closePath();

      const pGeo = new THREE.ExtrudeGeometry(shp, { depth, bevelEnabled: false });
      pGeo.translate(0, 0, -depth / 2);
      const panelMesh = addMeshPart(pv, pGeo, habitMat, 0, 0, 0, castShadow);
      if (!isFrontOrBack) {
        panelMesh.rotation.y = Math.PI / 2;
      }

      // Alternating pleat vertical ribs
      [-0.25, 0, 0.25].forEach((f) => {
        const rib = addMeshPart(
          pv,
          new THREE.BoxGeometry(isFrontOrBack ? 0.048 : depth + 0.022, len - 0.08, isFrontOrBack ? depth + 0.022 : 0.048),
          habitPleatMat,
          isFrontOrBack ? f * botW * 0.72 : 0,
          -len * 0.52,
          isFrontOrBack ? 0 : f * botW * 0.72,
          false,
        );
        rib.rotation.z = isFrontOrBack ? f * 0.16 : 0;
        rib.rotation.x = isFrontOrBack ? 0 : -f * 0.16;
      });

      // Crisp white bottom hem trim band
      const hemShp = new THREE.Shape();
      hemShp.moveTo(-botW * 0.49, -len + 0.075);
      hemShp.lineTo(botW * 0.49, -len + 0.075);
      hemShp.lineTo(botW * 0.51, -len);
      hemShp.lineTo(-botW * 0.51, -len);
      hemShp.closePath();
      const hGeo = new THREE.ExtrudeGeometry(hemShp, { depth: depth + 0.028, bevelEnabled: false });
      hGeo.translate(0, 0, -(depth + 0.028) / 2);
      const hemMesh = addMeshPart(pv, hGeo, whiteMat, 0, 0, 0, false);
      if (!isFrontOrBack) {
        hemMesh.rotation.y = Math.PI / 2;
      }

      registerClothNode(root, pv, {
        stiffness: 24,
        damping: 5.0,
        windAmp: 0.036,
        windFreq: 1.65,
        inertiaX: 0.078,
        inertiaZ: 0.068,
        minRx: mode === 'front' ? -0.58 : mode === 'back' ? -0.04 : -0.18,
        maxRx: mode === 'front' ? 0.04 : mode === 'back' ? 0.65 : 0.18,
        minRz: mode === 'left' ? -0.5 : mode === 'right' ? -0.04 : -0.16,
        maxRz: mode === 'left' ? 0.04 : mode === 'right' ? 0.5 : 0.16,
        legMode: mode,
      });
      return pv;
    };

    makeSkirtPanel(0, 0.155, -0.15, 0, 0.55, 0.92, 0.96, 0.042, true, 'front');
    makeSkirtPanel(0, -0.155, 0.18, 0, 0.56, 0.98, 0.96, 0.042, true, 'back');
    makeSkirtPanel(-0.27, 0, 0, -0.17, 0.34, 0.58, 0.96, 0.042, false, 'left');
    makeSkirtPanel(0.27, 0, 0, 0.17, 0.34, 0.58, 0.96, 0.042, false, 'right');

    // Front white rectangular apron tabard layered cleanly over front pleated skirt (cloth physics)
    const apronPivot = new THREE.Group();
    apronPivot.position.set(0, 0.165, 0.192);
    apronPivot.rotation.x = -0.17;
    hips.add(apronPivot);
    const apronShape = new THREE.Shape();
    apronShape.moveTo(-0.175, 0);
    apronShape.lineTo(0.175, 0);
    apronShape.lineTo(0.245, -0.74);
    apronShape.quadraticCurveTo(0, -0.78, -0.245, -0.74);
    apronShape.closePath();
    const apronGeo = new THREE.ExtrudeGeometry(apronShape, { depth: 0.028, bevelEnabled: false });
    addMeshPart(apronPivot, apronGeo, whiteMat, 0, 0, 0, castShadow);
    const apronTrim = addMeshPart(
      apronPivot,
      new THREE.BoxGeometry(0.45, 0.028, 0.032),
      creamShadeMat,
      0,
      -0.735,
      0.014,
      false,
    );
    apronTrim.rotation.z = 0;
    registerClothNode(root, apronPivot, {
      stiffness: 21,
      damping: 4.5,
      windAmp: 0.048,
      windFreq: 1.85,
      inertiaX: 0.088,
      inertiaZ: 0.06,
      minRx: -0.62,
      maxRx: 0.03,
      minRz: -0.22,
      maxRz: 0.22,
      legMode: 'front',
    });
  } else if (isOrsi) {
    const cassockMat = mat(0x22262e, 0.86, 0.05, true);
    const cassockPleatMat = mat(0x2d333e, 0.84, 0.05, true);
    const underRobeMat = mat(0xdcd7ca, 0.9, 0.02, true);
    const mantleWhiteMat = mat(0xf2efe8, 0.86, 0.03, true);
    const mantleShadeMat = mat(0xdad4c6, 0.88, 0.02, true);
    const whiteTrimMat = mat(0xebe8e0, 0.88, 0.02, true);
    const goldTrimMat = mat(0xc8ae68, 0.36, 0.62, true);
    const goldMat = mat(0xe0b84e, 0.28, 0.78);
    const goldHiMat = mat(0xffe288, 0.22, 0.84);
    const sashMat = mat(0x4a3b30, 0.82, 0.05, true);
    const sashDarkMat = mat(0x362a22, 0.86, 0.04, true);
    const clericalWhiteMat = mat(0xf6f6f6, 0.85, 0.02);

    // Core dark charcoal cassock torso & cream inner under-robe lining
    addMeshPart(hips, new THREE.BoxGeometry(0.55, 0.2, 0.31), cassockMat, 0, 0.1, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.57, 0.58, 0.32), cassockMat, 0, 0.47, 0, castShadow);
    // Subtle cream inner lining down the center-front split (below waist)
    addMeshPart(hips, new THREE.BoxGeometry(0.24, 0.72, 0.04), underRobeMat, 0, -0.34, 0.11, false);
    // Faint front vertical button seam on upper chest
    addMeshPart(hips, new THREE.BoxGeometry(0.032, 0.36, 0.028), cassockPleatMat, 0, 0.44, 0.165, false);

    // Roman clerical white collar tab peeking at throat under chin
    addMeshPart(hips, new THREE.BoxGeometry(0.24, 0.11, 0.22), cassockMat, 0, 0.77, 0.015, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.115, 0.085, 0.035), clericalWhiteMat, 0, 0.772, 0.128, false);

    // High standing white priest collar split open cleanly at front center
    const collarBack = addMeshPart(hips, new THREE.BoxGeometry(0.46, 0.115, 0.065), mantleWhiteMat, 0, 0.755, -0.155, castShadow);
    collarBack.rotation.x = 0.08;
    ([-1, 1] as const).forEach((s) => {
      const collarSide = addMeshPart(hips, new THREE.BoxGeometry(0.065, 0.115, 0.32), mantleWhiteMat, s * 0.215, 0.755, -0.01, castShadow);
      collarSide.rotation.z = -s * 0.1;
      const collarFront = addMeshPart(hips, new THREE.BoxGeometry(0.11, 0.11, 0.06), mantleWhiteMat, s * 0.145, 0.75, 0.14, castShadow);
      collarFront.rotation.y = -s * 0.22;
      addMeshPart(hips, new THREE.BoxGeometry(0.115, 0.018, 0.066), goldTrimMat, s * 0.145, 0.805, 0.142, false);
    });
    addMeshPart(hips, new THREE.BoxGeometry(0.468, 0.018, 0.072), goldTrimMat, 0, 0.812, -0.156, false);

    // White pellegrina shoulder mantle (yokes + cloth-physics front & back draped panels with antique-gold hem)
    ([-1, 1] as const).forEach((s) => {
      const shYoke = addMeshPart(hips, new THREE.BoxGeometry(0.32, 0.095, 0.44), mantleWhiteMat, s * 0.275, 0.7, -0.01, castShadow);
      shYoke.rotation.z = -s * 0.34;
      const shGold = addMeshPart(hips, new THREE.BoxGeometry(0.04, 0.032, 0.448), goldTrimMat, s * 0.425, 0.642, -0.01, false);
      shGold.rotation.z = -s * 0.34;
    });

    // Back pellegrina cape (cloth physics)
    const pBackPivot = new THREE.Group();
    pBackPivot.position.set(0, 0.715, -0.175);
    pBackPivot.rotation.x = 0.24;
    hips.add(pBackPivot);
    const pbShape = new THREE.Shape();
    pbShape.moveTo(-0.34, 0);
    pbShape.lineTo(0.34, 0);
    pbShape.lineTo(0.54, -0.34);
    pbShape.quadraticCurveTo(0, -0.44, -0.54, -0.34);
    pbShape.closePath();
    const pbGeo = new THREE.ExtrudeGeometry(pbShape, {
      depth: 0.052,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.006,
      bevelSegments: 2,
    });
    pbGeo.translate(0, 0, -0.026);
    addMeshPart(pBackPivot, pbGeo, mantleWhiteMat, 0, 0, 0, castShadow);
    // Subtle fold pleats
    [-0.18, 0.0, 0.18].forEach((fx) => {
      addMeshPart(pBackPivot, new THREE.BoxGeometry(0.045, 0.3, 0.064), mantleShadeMat, fx, -0.18, -0.006, false);
    });
    // Antique-gold lower border trim
    const pbTrim = new THREE.Shape();
    pbTrim.moveTo(-0.545, -0.322);
    pbTrim.quadraticCurveTo(0, -0.422, 0.545, -0.322);
    pbTrim.lineTo(0.555, -0.352);
    pbTrim.quadraticCurveTo(0, -0.452, -0.555, -0.352);
    pbTrim.closePath();
    const pbTrimGeo = new THREE.ExtrudeGeometry(pbTrim, { depth: 0.068, bevelEnabled: false });
    pbTrimGeo.translate(0, 0, -0.034);
    addMeshPart(pBackPivot, pbTrimGeo, goldTrimMat, 0, 0, 0, false);
    registerClothNode(root, pBackPivot, {
      stiffness: 24,
      damping: 5.0,
      windAmp: 0.034,
      windFreq: 1.75,
      inertiaX: 0.075,
      inertiaZ: 0.045,
      minRx: -0.04,
      maxRx: 0.58,
      minRz: -0.16,
      maxRz: 0.16,
      legMode: 'back',
    });

    // Split front pellegrina panels (-X viewer-left, +X viewer-right) leaving chest open for cross
    ([-1, 1] as const).forEach((s) => {
      const pfPivot = new THREE.Group();
      pfPivot.position.set(s * 0.24, 0.71, 0.165);
      pfPivot.rotation.x = -0.16;
      pfPivot.rotation.z = -s * 0.12;
      hips.add(pfPivot);

      const pfShape = new THREE.Shape();
      if (s < 0) {
        pfShape.moveTo(0.11, 0);
        pfShape.lineTo(-0.14, 0);
        pfShape.lineTo(-0.32, -0.28);
        pfShape.quadraticCurveTo(-0.1, -0.32, 0.09, -0.2);
      } else {
        pfShape.moveTo(-0.11, 0);
        pfShape.lineTo(0.14, 0);
        pfShape.lineTo(0.32, -0.28);
        pfShape.quadraticCurveTo(0.1, -0.32, -0.09, -0.2);
      }
      pfShape.closePath();
      const pfGeo = new THREE.ExtrudeGeometry(pfShape, {
        depth: 0.048,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.006,
        bevelSegments: 2,
      });
      pfGeo.translate(0, 0, -0.024);
      addMeshPart(pfPivot, pfGeo, mantleWhiteMat, 0, 0, 0, castShadow);

      // Thin antique-gold hem stripe along front lower curve
      const pfTrim = new THREE.Shape();
      if (s < 0) {
        pfTrim.moveTo(-0.325, -0.268);
        pfTrim.quadraticCurveTo(-0.1, -0.308, 0.092, -0.188);
        pfTrim.lineTo(0.088, -0.214);
        pfTrim.quadraticCurveTo(-0.1, -0.334, -0.332, -0.292);
      } else {
        pfTrim.moveTo(0.325, -0.268);
        pfTrim.quadraticCurveTo(0.1, -0.308, -0.092, -0.188);
        pfTrim.lineTo(-0.088, -0.214);
        pfTrim.quadraticCurveTo(0.1, -0.334, 0.332, -0.292);
      }
      pfTrim.closePath();
      const pfTrimGeo = new THREE.ExtrudeGeometry(pfTrim, { depth: 0.062, bevelEnabled: false });
      pfTrimGeo.translate(0, 0, -0.031);
      addMeshPart(pfPivot, pfTrimGeo, goldTrimMat, 0, 0, 0, false);

      registerClothNode(root, pfPivot, {
        stiffness: 30,
        damping: 5.8,
        windAmp: 0.024,
        windFreq: 1.9,
        inertiaX: 0.038,
        inertiaZ: 0.04,
        minRx: -0.28,
        maxRx: 0.04,
        minRz: s < 0 ? -0.22 : -0.08,
        maxRz: s < 0 ? 0.08 : 0.22,
      });
    });

    // Gold beaded V-cord + warm gold cross pendant at chest center (pendulum cloth physics)
    const crossCordPivot = new THREE.Group();
    crossCordPivot.position.set(0, 0.72, 0.19);
    hips.add(crossCordPivot);
    const beadGeo = new THREE.BoxGeometry(0.024, 0.024, 0.024);
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      addMeshPart(crossCordPivot, beadGeo, i % 2 === 0 ? goldMat : goldHiMat, -0.125 * (1 - t), -0.02 - 0.18 * t, 0.015, false);
      addMeshPart(crossCordPivot, beadGeo, i % 2 === 0 ? goldMat : goldHiMat, 0.125 * (1 - t), -0.02 - 0.18 * t, 0.015, false);
    }
    addMeshPart(crossCordPivot, new THREE.BoxGeometry(0.048, 0.17, 0.03), goldMat, 0, -0.28, 0.022, false);
    addMeshPart(crossCordPivot, new THREE.BoxGeometry(0.135, 0.048, 0.03), goldMat, 0, -0.258, 0.022, false);
    addMeshPart(crossCordPivot, new THREE.BoxGeometry(0.03, 0.03, 0.036), goldHiMat, 0, -0.258, 0.024, false);
    registerClothNode(root, crossCordPivot, {
      stiffness: 38,
      damping: 4.2,
      windAmp: 0.022,
      windFreq: 2.3,
      inertiaX: 0.06,
      inertiaZ: 0.075,
      minRx: -0.22,
      maxRx: 0.06,
      minRz: -0.22,
      maxRz: 0.22,
    });

    // Dark brown/espresso wrapped cloth waist sash + layered folds
    addMeshPart(hips, new THREE.BoxGeometry(0.59, 0.155, 0.36), sashMat, 0, 0.2, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.602, 0.024, 0.372), sashDarkMat, 0, 0.245, 0, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.602, 0.024, 0.372), sashDarkMat, 0, 0.155, 0, false);
    const sashFold = addMeshPart(hips, new THREE.BoxGeometry(0.596, 0.026, 0.366), sashDarkMat, 0, 0.2, 0, false);
    sashFold.rotation.z = 0.04;

    // Sash knot & long dangling cloth tail on character-left (+X, viewer-right on Front View)
    addMeshPart(hips, new THREE.BoxGeometry(0.12, 0.16, 0.075), sashDarkMat, 0.155, 0.2, 0.185, castShadow);
    const sashTailPivot = new THREE.Group();
    sashTailPivot.position.set(0.16, 0.15, 0.21);
    sashTailPivot.rotation.x = -0.14;
    sashTailPivot.rotation.z = 0.08;
    hips.add(sashTailPivot);
    addMeshPart(sashTailPivot, new THREE.BoxGeometry(0.115, 0.44, 0.036), sashMat, 0.015, -0.22, 0, castShadow);
    addMeshPart(sashTailPivot, new THREE.BoxGeometry(0.03, 0.43, 0.042), sashDarkMat, -0.025, -0.215, 0.002, false);
    const st2 = addMeshPart(sashTailPivot, new THREE.BoxGeometry(0.085, 0.39, 0.032), sashDarkMat, 0.045, -0.195, -0.014, false);
    st2.rotation.z = 0.08;
    registerClothNode(root, sashTailPivot, {
      stiffness: 18,
      damping: 4.0,
      windAmp: 0.068,
      windFreq: 2.05,
      inertiaX: 0.12,
      inertiaZ: 0.1,
      minRx: -0.58,
      maxRx: 0.28,
      minRz: -0.24,
      maxRz: 0.42,
      legMode: 'front',
    });

    // Floor-length split-front dark charcoal cassock skirt (5 hip-pivoted cloth-physics panels)
    const makeOrsiPanel = (
      px: number,
      pz: number,
      rotX: number,
      rotZ: number,
      topW: number,
      botW: number,
      len: number,
      depth: number,
      isFrontOrBack: boolean,
      mode: 'front' | 'back' | 'left' | 'right',
      frontSplitSide?: -1 | 1,
    ) => {
      const pv = new THREE.Group();
      pv.position.set(px, 0.16, pz);
      pv.rotation.set(rotX, 0, rotZ);
      hips.add(pv);

      const shp = new THREE.Shape();
      shp.moveTo(-topW / 2, 0);
      shp.lineTo(topW / 2, 0);
      shp.lineTo(botW / 2, -len);
      shp.lineTo(-botW / 2, -len);
      shp.closePath();

      const pGeo = new THREE.ExtrudeGeometry(shp, { depth, bevelEnabled: false });
      pGeo.translate(0, 0, -depth / 2);
      const panelMesh = addMeshPart(pv, pGeo, cassockMat, 0, 0, 0, castShadow);
      if (!isFrontOrBack) panelMesh.rotation.y = Math.PI / 2;

      // Subtle vertical cloth pleat ridges
      const ribOffsets = frontSplitSide ? [0] : [-0.26, 0, 0.26];
      ribOffsets.forEach((f) => {
        const rib = addMeshPart(
          pv,
          new THREE.BoxGeometry(isFrontOrBack ? 0.048 : depth + 0.02, len - 0.09, isFrontOrBack ? depth + 0.02 : 0.048),
          cassockPleatMat,
          isFrontOrBack ? f * botW * 0.68 : 0,
          -len * 0.5,
          isFrontOrBack ? 0 : f * botW * 0.68,
          false,
        );
        rib.rotation.z = isFrontOrBack ? f * 0.14 : 0;
        rib.rotation.x = isFrontOrBack ? 0 : -f * 0.14;
      });

      // Crisp white bottom hem trim band matching front & back turnaround
      const hemShp = new THREE.Shape();
      hemShp.moveTo(-botW * 0.495, -len + 0.072);
      hemShp.lineTo(botW * 0.495, -len + 0.072);
      hemShp.lineTo(botW * 0.51, -len);
      hemShp.lineTo(-botW * 0.51, -len);
      hemShp.closePath();
      const hGeo = new THREE.ExtrudeGeometry(hemShp, { depth: depth + 0.026, bevelEnabled: false });
      hGeo.translate(0, 0, -(depth + 0.026) / 2);
      const hemMesh = addMeshPart(pv, hGeo, whiteTrimMat, 0, 0, 0, false);
      if (!isFrontOrBack) hemMesh.rotation.y = Math.PI / 2;

      // Crisp white inner vertical border trim down both sides of the split-front opening
      if (frontSplitSide) {
        const innerTopX = frontSplitSide < 0 ? topW / 2 - 0.025 : -topW / 2 + 0.025;
        const innerBotX = frontSplitSide < 0 ? botW / 2 - 0.025 : -botW / 2 + 0.025;
        const dx = innerBotX - innerTopX;
        const edgeLen = Math.hypot(dx, len);
        const edgeAng = Math.atan2(dx, len);
        const edgeTrim = addMeshPart(
          pv,
          new THREE.BoxGeometry(0.048, edgeLen, depth + 0.028),
          whiteTrimMat,
          (innerTopX + innerBotX) / 2,
          -len / 2,
          0.004,
          false,
        );
        edgeTrim.rotation.z = edgeAng;
      }

      registerClothNode(root, pv, {
        stiffness: 24,
        damping: 5.0,
        windAmp: 0.036,
        windFreq: 1.65,
        inertiaX: 0.078,
        inertiaZ: 0.068,
        minRx: mode === 'front' ? -0.58 : mode === 'back' ? -0.04 : -0.18,
        maxRx: mode === 'front' ? 0.04 : mode === 'back' ? 0.65 : 0.18,
        minRz: mode === 'left' ? -0.5 : mode === 'right' ? -0.04 : -0.16,
        maxRz: mode === 'left' ? 0.04 : mode === 'right' ? 0.5 : 0.16,
        legMode: mode,
      });
    };

    // Split front flaps angle slightly outward leaving a clean vertical cream-lined center slit
    makeOrsiPanel(-0.155, 0.155, -0.12, -0.08, 0.25, 0.34, 0.96, 0.044, true, 'front', -1);
    makeOrsiPanel(0.155, 0.155, -0.12, 0.08, 0.25, 0.34, 0.96, 0.044, true, 'front', 1);
    makeOrsiPanel(0, -0.155, 0.16, 0, 0.57, 0.94, 0.96, 0.044, true, 'back');
    makeOrsiPanel(-0.275, 0, 0, -0.15, 0.34, 0.56, 0.96, 0.044, false, 'left');
    makeOrsiPanel(0.275, 0, 0, 0.15, 0.34, 0.56, 0.96, 0.044, false, 'right');
  } else if (isMagna) {
    const shirtMat = mat(0xe5e0d4, 0.88, 0.02);
    const shirtShadeMat = mat(0xcbc4b4, 0.9, 0.02);
    const scuffMat = mat(0xb6a48e, 0.92, 0.0);
    const jacketMat = mat(0x232329, 0.72, 0.12);
    const jacketDarkMat = mat(0x18181d, 0.8, 0.1);
    const crimsonMat = mat(0x942c30, 0.76, 0.06);
    const crimsonDarkMat = mat(0x702024, 0.82, 0.04);
    const beltLeatherMat = mat(0x6c462e, 0.62, 0.12);
    const beltDarkMat = mat(0x4a2e1d, 0.72, 0.1);
    const silverMat = mat(0xb8bec8, 0.28, 0.84);
    const pouchMat = mat(0x78482c, 0.66, 0.1);
    const pouchFlapMat = mat(0x5a341e, 0.72, 0.08);
    const pageEdgeMat = mat(0xdfd6c0, 0.9, 0.0);

    // Scuffed cream V-neck inner shirt + lower hem
    addMeshPart(hips, new THREE.BoxGeometry(0.54, 0.2, 0.3), pantsMat, 0, 0.06, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.55, 0.58, 0.31), shirtMat, 0, 0.47, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.52, 0.16, 0.33), shirtMat, 0, 0.09, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.52, 0.025, 0.336), shirtShadeMat, 0, 0.02, 0, false);
    // Subtle battle scuffs on front tee
    addMeshPart(hips, new THREE.BoxGeometry(0.14, 0.08, 0.015), scuffMat, 0.04, 0.36, 0.156, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.1, 0.06, 0.015), scuffMat, -0.05, 0.48, 0.156, false);
    // V-neck skin notch at throat
    addMeshPart(hips, new THREE.BoxGeometry(0.18, 0.14, 0.028), skinMat, 0, 0.71, 0.155, false);

    // Cropped black leather biker jacket with crimson-red lining & lapels
    addMeshPart(hips, new THREE.BoxGeometry(0.59, 0.42, 0.08), jacketMat, 0, 0.535, -0.145, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.072, 0.42, 0.34), jacketMat, -0.268, 0.535, 0.0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.072, 0.42, 0.34), jacketMat, 0.268, 0.535, 0.0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.175, 0.42, 0.08), jacketMat, -0.21, 0.535, 0.14, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.175, 0.42, 0.08), jacketMat, 0.21, 0.535, 0.14, castShadow);
    // Lower cropped jacket hem border
    addMeshPart(hips, new THREE.BoxGeometry(0.596, 0.036, 0.354), jacketDarkMat, 0, 0.34, -0.005, false);
    // Crimson inner collar & turned-out lapel stripes framing open front
    addMeshPart(hips, new THREE.BoxGeometry(0.04, 0.41, 0.088), crimsonMat, -0.125, 0.54, 0.145, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.04, 0.41, 0.088), crimsonMat, 0.125, 0.54, 0.145, false);
    const lapelR = addMeshPart(hips, new THREE.BoxGeometry(0.11, 0.13, 0.042), crimsonMat, -0.165, 0.695, 0.175, false);
    lapelR.rotation.z = 0.28;
    const lapelL = addMeshPart(hips, new THREE.BoxGeometry(0.11, 0.13, 0.042), crimsonMat, 0.165, 0.695, 0.175, false);
    lapelL.rotation.z = -0.28;
    addMeshPart(hips, new THREE.BoxGeometry(0.32, 0.06, 0.08), crimsonDarkMat, 0, 0.745, -0.12, false);
    // Small flap chest pocket & silver stud on right chest (-X, viewer-left front)
    addMeshPart(hips, new THREE.BoxGeometry(0.11, 0.042, 0.025), jacketDarkMat, -0.22, 0.53, 0.184, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.024, 0.024, 0.028), silverMat, -0.22, 0.525, 0.19, false);

    // Signature Black Bulls shoulder-pivoted half-cloak (cloth physics + gold trim + crests)
    hips.add(buildBlackBullsCloak(anisotropy, root));

    // Saddle-brown leather belt + hollow silver buckle + diagonal hanging tail with silver chevron tip
    addMeshPart(hips, new THREE.BoxGeometry(0.59, 0.115, 0.36), beltLeatherMat, 0, 0.215, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.6, 0.018, 0.368), beltDarkMat, 0, 0.265, 0, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.6, 0.018, 0.368), beltDarkMat, 0, 0.165, 0, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.12, 0.125, 0.036), silverMat, 0, 0.215, 0.182, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.068, 0.072, 0.04), beltDarkMat, 0, 0.215, 0.184, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.045, 0.018, 0.046), silverMat, 0.01, 0.215, 0.186, false);

    // Hanging leather belt tail with cloth sway on character-left (+X, viewer-right front)
    const beltTailPivot = new THREE.Group();
    beltTailPivot.position.set(0.145, 0.19, 0.19);
    beltTailPivot.rotation.set(-0.08, 0, 0.12);
    hips.add(beltTailPivot);
    addMeshPart(beltTailPivot, new THREE.BoxGeometry(0.076, 0.24, 0.03), beltLeatherMat, 0, -0.12, 0, castShadow);
    addMeshPart(beltTailPivot, new THREE.BoxGeometry(0.082, 0.055, 0.034), silverMat, 0, -0.245, 0, false);
    registerClothNode(root, beltTailPivot, {
      stiffness: 22,
      damping: 4.5,
      windAmp: 0.052,
      windFreq: 2.1,
      inertiaX: 0.1,
      inertiaZ: 0.09,
      minRx: -0.45,
      maxRx: 0.25,
      minRz: -0.25,
      maxRz: 0.35,
      legMode: 'front',
    });

    // Silver metal wallet chain curving along character-right (-X) hip (visible front & back!)
    const chainPivot = new THREE.Group();
    chainPivot.position.set(-0.275, 0.18, 0.0);
    hips.add(chainPivot);
    const linkGeo = new THREE.TorusGeometry(0.032, 0.011, 6, 10);
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      const cz = 0.165 - t * 0.33;
      const cy = -Math.sin(t * Math.PI) * 0.2 - 0.02;
      const cx = -0.028 - Math.sin(t * Math.PI) * 0.04;
      const link = addMeshPart(chainPivot, linkGeo, silverMat, cx, cy, cz, false);
      link.rotation.set(i % 2 === 0 ? Math.PI / 2 : 0, Math.PI / 2, 0);
    }
    registerClothNode(root, chainPivot, {
      stiffness: 26,
      damping: 4.8,
      windAmp: 0.032,
      windFreq: 2.3,
      inertiaX: 0.08,
      inertiaZ: 0.09,
      minRx: -0.25,
      maxRx: 0.25,
      minRz: -0.25,
      maxRz: 0.12,
      legMode: 'left',
    });

    // Brown leather Grimoire hip pouch on character-left (+X, viewer-right front, viewer-left back)
    const pouch = new THREE.Group();
    pouch.position.set(0.325, 0.145, -0.01);
    pouch.rotation.z = 0.2;
    addMeshPart(pouch, new THREE.BoxGeometry(0.09, 0.16, 0.16), pouchFlapMat, -0.03, 0.095, 0, false);
    addMeshPart(pouch, new THREE.BoxGeometry(0.145, 0.29, 0.23), pouchMat, 0.035, -0.105, 0, castShadow);
    addMeshPart(pouch, new THREE.BoxGeometry(0.11, 0.035, 0.19), pageEdgeMat, 0.035, 0.042, 0, false);
    addMeshPart(pouch, new THREE.BoxGeometry(0.158, 0.14, 0.242), pouchFlapMat, 0.035, -0.005, 0, false);
    addMeshPart(pouch, new THREE.BoxGeometry(0.032, 0.09, 0.06), beltLeatherMat, 0.108, -0.065, 0, false);
    addMeshPart(pouch, new THREE.BoxGeometry(0.038, 0.038, 0.038), metalMat, 0.118, -0.095, 0, false);
    hips.add(pouch);
  } else if (isSekke) {
    const tunicMat = mat(0x272d27, 0.84, 0.06);
    const tunicShadeMat = mat(0x1b201c, 0.88, 0.05);
    const sagePanelMat = mat(0x7b9562, 0.84, 0.04, true);
    const mantleMat = mat(0x8ea874, 0.84, 0.04, true);
    const mantleShadeMat = mat(0x768e5e, 0.86, 0.04, true);
    const goldMat = mat(0xcfb056, 0.34, 0.7);
    const mantleGoldMat = mat(0xb89c4e, 0.38, 0.62, true);
    const beltLeatherMat = mat(0x6e482c, 0.62, 0.12);
    const beltDarkMat = mat(0x4d311d, 0.74, 0.08);
    const silverMat = mat(0xb8bec8, 0.3, 0.8);
    const pouchMat = mat(0x78482c, 0.66, 0.1);
    const pouchFlapMat = mat(0x5a341e, 0.72, 0.08);
    const pageEdgeMat = mat(0xdfd6c0, 0.9, 0.0);

    const gmCrestTex = createGreenMantisCrestTexture(anisotropy);
    const gmCrestMat = new THREE.MeshStandardMaterial({
      map: gmCrestTex,
      transparent: true,
      alphaTest: 0.12,
      roughness: 0.48,
      metalness: 0.32,
      side: THREE.DoubleSide,
    });

    // Core dark forest-charcoal tunic + high standing gold-trimmed collar
    addMeshPart(hips, new THREE.BoxGeometry(0.54, 0.2, 0.3), pantsMat, 0, 0.06, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.55, 0.58, 0.31), tunicMat, 0, 0.47, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.32, 0.145, 0.29), tunicShadeMat, 0, 0.76, 0, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.33, 0.022, 0.3), goldMat, 0, 0.822, 0, false);

    // Signature sage-green vertical center chest panel flanked by gold piping & brass buttons
    addMeshPart(hips, new THREE.BoxGeometry(0.24, 0.5, 0.024), sagePanelMat, 0, 0.45, 0.155, false);
    ([-1, 1] as const).forEach((s) => {
      addMeshPart(hips, new THREE.BoxGeometry(0.026, 0.5, 0.028), goldMat, s * 0.125, 0.45, 0.156, false);
      [0.44, 0.34].forEach((by) => {
        addMeshPart(hips, new THREE.BoxGeometry(0.032, 0.032, 0.03), goldMat, s * 0.075, by, 0.158, false);
      });
    });

    // Lower flared tunic skirt below belt with sage center insert & continuous gold bottom hem
    addMeshPart(hips, new THREE.BoxGeometry(0.58, 0.19, 0.34), tunicMat, 0, 0.065, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.25, 0.192, 0.03), sagePanelMat, 0, 0.065, 0.16, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.026, 0.195, 0.034), goldMat, -0.125, 0.065, 0.162, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.026, 0.195, 0.034), goldMat, 0.125, 0.065, 0.162, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.59, 0.028, 0.35), goldMat, 0, -0.025, 0, false);

    // Green Mantis shoulder mantle: soft draped hood collar + shoulder-pivoted back & diagonal front capes
    const hoodRing = addMeshPart(hips, new THREE.BoxGeometry(0.56, 0.095, 0.42), mantleShadeMat, 0, 0.76, -0.02, false);
    hoodRing.rotation.x = 0.06;
    const hoodBackFold = addMeshPart(hips, new THREE.BoxGeometry(0.52, 0.12, 0.14), mantleMat, 0, 0.755, -0.22, castShadow);
    hoodBackFold.rotation.x = 0.25;

    // Back shoulder-pivoted Green Mantis cape with cloth physics
    const gmBackPivot = new THREE.Group();
    gmBackPivot.position.set(0, 0.75, -0.185);
    gmBackPivot.rotation.x = 0.12;
    hips.add(gmBackPivot);

    const gmBackShape = new THREE.Shape();
    gmBackShape.moveTo(-0.34, 0);
    gmBackShape.lineTo(0.34, 0);
    gmBackShape.quadraticCurveTo(0.54, -0.19, 0.62, -0.45);
    gmBackShape.quadraticCurveTo(0.0, -0.55, -0.62, -0.45);
    gmBackShape.quadraticCurveTo(-0.54, -0.19, -0.34, 0);
    gmBackShape.closePath();
    addMeshPart(
      gmBackPivot,
      new THREE.ExtrudeGeometry(gmBackShape, {
        depth: 0.056,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.008,
        bevelSegments: 2,
      }),
      mantleMat,
      0,
      0,
      0,
      castShadow,
    );
    const gmBackTrim = new THREE.Shape();
    gmBackTrim.moveTo(-0.62, -0.425);
    gmBackTrim.quadraticCurveTo(0.0, -0.525, 0.62, -0.425);
    gmBackTrim.lineTo(0.62, -0.478);
    gmBackTrim.quadraticCurveTo(0.0, -0.578, -0.62, -0.478);
    gmBackTrim.closePath();
    addMeshPart(
      gmBackPivot,
      new THREE.ExtrudeGeometry(gmBackTrim, { depth: 0.084, bevelEnabled: false }),
      mantleGoldMat,
      0,
      0,
      -0.014,
      false,
    );
    const gmBackCrest = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.38), gmCrestMat);
    gmBackCrest.position.set(0, -0.255, -0.022);
    gmBackCrest.rotation.y = Math.PI;
    gmBackPivot.add(gmBackCrest);
    registerClothNode(root, gmBackPivot, {
      stiffness: 26,
      damping: 5.2,
      windAmp: 0.036,
      windFreq: 1.7,
      inertiaX: 0.085,
      inertiaZ: 0.05,
      minRx: -0.04,
      maxRx: 0.65,
      minRz: -0.18,
      maxRz: 0.18,
      legMode: 'back',
    });

    // Shoulder yokes
    ([-1, 1] as const).forEach((s) => {
      const sh = addMeshPart(hips, new THREE.BoxGeometry(0.32, 0.115, 0.45), mantleMat, s * 0.28, 0.715, -0.01, castShadow);
      sh.rotation.z = -s * 0.3;
      const shG = addMeshPart(hips, new THREE.BoxGeometry(0.05, 0.045, 0.458), mantleGoldMat, s * 0.43, 0.654, -0.01, false);
      shG.rotation.z = -s * 0.3;
    });

    // Asymmetric diagonal front mantle fastened at viewer-left (-X) collarbone
    const gmFrontPivot = new THREE.Group();
    gmFrontPivot.position.set(0, 0.75, 0.178);
    gmFrontPivot.rotation.x = -0.06;
    hips.add(gmFrontPivot);

    const gmFrontShape = new THREE.Shape();
    gmFrontShape.moveTo(-0.34, 0);
    gmFrontShape.lineTo(-0.08, -0.04);
    gmFrontShape.lineTo(0.08, -0.06);
    gmFrontShape.lineTo(0.34, 0);
    gmFrontShape.quadraticCurveTo(0.56, -0.18, 0.6, -0.37);
    gmFrontShape.lineTo(0.02, -0.43);
    gmFrontShape.lineTo(-0.22, -0.13);
    gmFrontShape.lineTo(-0.56, -0.31);
    gmFrontShape.quadraticCurveTo(-0.52, -0.14, -0.34, 0);
    gmFrontShape.closePath();
    addMeshPart(
      gmFrontPivot,
      new THREE.ExtrudeGeometry(gmFrontShape, {
        depth: 0.052,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.008,
        bevelSegments: 2,
      }),
      mantleMat,
      0,
      0,
      0,
      castShadow,
    );
    const sfPts: Array<[number, number]> = [
      [-0.56, -0.31],
      [-0.22, -0.13],
      [0.02, -0.43],
      [0.6, -0.37],
    ];
    const gmFrontTrim = new THREE.Shape();
    gmFrontTrim.moveTo(sfPts[0][0], sfPts[0][1] + 0.028);
    sfPts.slice(1).forEach(([tx, ty]) => gmFrontTrim.lineTo(tx, ty + 0.028));
    for (let i = sfPts.length - 1; i >= 0; i--) {
      gmFrontTrim.lineTo(sfPts[i][0], sfPts[i][1] - 0.016);
    }
    gmFrontTrim.closePath();
    addMeshPart(
      gmFrontPivot,
      new THREE.ExtrudeGeometry(gmFrontTrim, { depth: 0.08, bevelEnabled: false }),
      mantleGoldMat,
      0,
      0,
      -0.014,
      false,
    );
    // Square gold clasp pin at viewer-left collarbone (-X)
    addMeshPart(gmFrontPivot, new THREE.BoxGeometry(0.1, 0.1, 0.036), beltDarkMat, -0.19, -0.09, 0.066, false);
    addMeshPart(gmFrontPivot, new THREE.BoxGeometry(0.08, 0.08, 0.042), goldMat, -0.19, -0.09, 0.07, false);
    // Green Mantis shield crest on front-left chest (+X, viewer-right)
    const gmFrontCrest = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.25), gmCrestMat);
    gmFrontCrest.position.set(0.24, -0.22, 0.072);
    gmFrontPivot.add(gmFrontCrest);
    registerClothNode(root, gmFrontPivot, {
      stiffness: 32,
      damping: 6.0,
      windAmp: 0.024,
      windFreq: 1.9,
      inertiaX: 0.035,
      inertiaZ: 0.035,
      minRx: -0.28,
      maxRx: 0.03,
      minRz: -0.12,
      maxRz: 0.12,
    });

    // Saddle-brown leather belt + silver buckle + hanging tail + left-hip Grimoire pouch
    addMeshPart(hips, new THREE.BoxGeometry(0.59, 0.115, 0.36), beltLeatherMat, 0, 0.215, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.6, 0.018, 0.368), beltDarkMat, 0, 0.265, 0, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.6, 0.018, 0.368), beltDarkMat, 0, 0.165, 0, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.12, 0.125, 0.036), silverMat, 0, 0.215, 0.182, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.068, 0.072, 0.04), beltDarkMat, 0, 0.215, 0.184, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.045, 0.018, 0.046), silverMat, 0.01, 0.215, 0.186, false);

    const sTailPivot = new THREE.Group();
    sTailPivot.position.set(0.145, 0.19, 0.19);
    sTailPivot.rotation.set(-0.08, 0, 0.14);
    hips.add(sTailPivot);
    addMeshPart(sTailPivot, new THREE.BoxGeometry(0.074, 0.23, 0.03), beltLeatherMat, 0, -0.115, 0, castShadow);
    addMeshPart(sTailPivot, new THREE.BoxGeometry(0.08, 0.052, 0.034), silverMat, 0, -0.232, 0, false);
    registerClothNode(root, sTailPivot, {
      stiffness: 22,
      damping: 4.5,
      windAmp: 0.052,
      windFreq: 2.1,
      inertiaX: 0.1,
      inertiaZ: 0.09,
      minRx: -0.45,
      maxRx: 0.25,
      minRz: -0.25,
      maxRz: 0.35,
      legMode: 'front',
    });

    const pouch = new THREE.Group();
    pouch.position.set(0.325, 0.145, -0.01);
    pouch.rotation.z = 0.2;
    addMeshPart(pouch, new THREE.BoxGeometry(0.09, 0.16, 0.16), pouchFlapMat, -0.03, 0.095, 0, false);
    addMeshPart(pouch, new THREE.BoxGeometry(0.145, 0.29, 0.23), pouchMat, 0.035, -0.105, 0, castShadow);
    addMeshPart(pouch, new THREE.BoxGeometry(0.11, 0.035, 0.19), pageEdgeMat, 0.035, 0.042, 0, false);
    addMeshPart(pouch, new THREE.BoxGeometry(0.158, 0.14, 0.242), pouchFlapMat, 0.035, -0.005, 0, false);
    addMeshPart(pouch, new THREE.BoxGeometry(0.032, 0.09, 0.06), beltLeatherMat, 0.108, -0.065, 0, false);
    addMeshPart(pouch, new THREE.BoxGeometry(0.038, 0.038, 0.038), metalMat, 0.118, -0.095, 0, false);
    hips.add(pouch);
  } else {
    // Blocky Minecraft-style pelvis + chest/tunic torso
    addMeshPart(hips, new THREE.BoxGeometry(0.54 * wMul, 0.2, 0.3), pantsMat, 0, 0.08, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.56 * wMul, 0.58, 0.32), clothMat, 0, 0.47, 0, castShadow);
    if (spec.bust) {
      // Contoured stylized chest silhouette blending smoothly from collarbone to lower torso
      const upperSlope = addMeshPart(
        hips,
        new THREE.BoxGeometry(0.48 * wMul, 0.13, 0.11),
        clothMat,
        0,
        0.585,
        0.16,
        castShadow,
      );
      upperSlope.rotation.x = -0.4;

      const lobeGeo = new THREE.SphereGeometry(0.138, 12, 10);
      ([-1, 1] as const).forEach((side) => {
        const lobe = addMeshPart(hips, lobeGeo, clothMat, side * 0.128 * wMul, 0.515, 0.185, castShadow);
        lobe.scale.set(1.02, 0.84, 0.92);
      });

      const centerFill = addMeshPart(
        hips,
        new THREE.BoxGeometry(0.24 * wMul, 0.15, 0.13),
        clothMat,
        0,
        0.515,
        0.185,
        false,
      );
      centerFill.rotation.x = 0.08;

      const lowerSlope = addMeshPart(
        hips,
        new THREE.BoxGeometry(0.44 * wMul, 0.11, 0.11),
        clothMat,
        0,
        0.435,
        0.162,
        false,
      );
      lowerSlope.rotation.x = 0.34;
    }
    addMeshPart(hips, new THREE.BoxGeometry(0.32 * wMul, 0.12, 0.335), collarMat, 0, 0.73, 0.005, false);

    // Yuno's Four-Leaf Clover emerald necklace pendant
    if (spec.pendant !== undefined) {
      const cordMat = mat(0x523927, 0.72, 0.1);
      const goldMat = mat(0xe3bd52, 0.28, 0.8);
      const gemMat = new THREE.MeshStandardMaterial({
        color: spec.pendant,
        emissive: spec.pendant,
        emissiveIntensity: 0.55,
        roughness: 0.22,
        metalness: 0.32,
      });
      addMeshPart(hips, new THREE.BoxGeometry(0.24, 0.04, 0.03), cordMat, 0, 0.72, 0.165, false);
      addMeshPart(hips, new THREE.BoxGeometry(0.09, 0.09, 0.03), goldMat, 0, 0.62, 0.172, false);
      addMeshPart(hips, new THREE.BoxGeometry(0.055, 0.055, 0.035), gemMat, 0, 0.62, 0.18, false);
    }

    // Blocky belt + gold buckle
    addMeshPart(hips, new THREE.BoxGeometry(0.58 * wMul, 0.1, 0.34), beltMat, 0, 0.19, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.11, 0.1, 0.035), metalMat, 0, 0.19, 0.175, false);
  }

  // Coat skirt flaps (open at front +Z so legs move cleanly, with hip-pivoted cloth physics)
  if (spec.coat !== undefined) {
    const backFlap = new THREE.Group();
    backFlap.position.set(0, 0.17, -0.155);
    hips.add(backFlap);
    addMeshPart(backFlap, new THREE.BoxGeometry(0.58 * wMul, 0.42, 0.06), coatMat, 0, -0.21, 0, castShadow);
    registerClothNode(root, backFlap, {
      stiffness: 26,
      damping: 5.2,
      windAmp: 0.036,
      windFreq: 1.75,
      inertiaX: 0.078,
      inertiaZ: 0.05,
      minRx: -0.05,
      maxRx: 0.62,
      minRz: -0.16,
      maxRz: 0.16,
      legMode: 'back',
    });

    const leftFlap = new THREE.Group();
    leftFlap.position.set(-0.275 * wMul, 0.17, 0);
    hips.add(leftFlap);
    addMeshPart(leftFlap, new THREE.BoxGeometry(0.06, 0.42, 0.32), coatMat, 0, -0.21, 0, castShadow);
    registerClothNode(root, leftFlap, {
      stiffness: 28,
      damping: 5.4,
      windAmp: 0.032,
      windFreq: 1.85,
      inertiaX: 0.06,
      inertiaZ: 0.072,
      minRx: -0.18,
      maxRx: 0.18,
      minRz: -0.45,
      maxRz: 0.04,
      legMode: 'left',
    });

    const rightFlap = new THREE.Group();
    rightFlap.position.set(0.275 * wMul, 0.17, 0);
    hips.add(rightFlap);
    addMeshPart(rightFlap, new THREE.BoxGeometry(0.06, 0.42, 0.32), coatMat, 0, -0.21, 0, castShadow);
    registerClothNode(root, rightFlap, {
      stiffness: 28,
      damping: 5.4,
      windAmp: 0.032,
      windFreq: 1.85,
      inertiaX: 0.06,
      inertiaZ: 0.072,
      minRx: -0.18,
      maxRx: 0.18,
      minRz: -0.04,
      maxRz: 0.45,
      legMode: 'right',
    });
  }

  // Blocky Magic Knight Squad Half-Cloak / Shoulder Mantle (back cape pivots with cloth physics)
  if (spec.cloak !== undefined) {
    const cloakMat = mat(spec.cloak, 0.85, 0.04, true);
    const trimMat = mat(spec.cloakTrim ?? 0xd8bf6a, 0.38, 0.54, true);
    addMeshPart(hips, new THREE.BoxGeometry(0.68 * wMul, 0.2, 0.38), cloakMat, 0, 0.69, -0.02, castShadow);
    const cloakCapePivot = new THREE.Group();
    cloakCapePivot.position.set(0, 0.63, -0.19);
    hips.add(cloakCapePivot);
    addMeshPart(cloakCapePivot, new THREE.BoxGeometry(0.6 * wMul, 0.54, 0.08), cloakMat, 0, -0.27, 0, castShadow);
    addMeshPart(cloakCapePivot, new THREE.BoxGeometry(0.6 * wMul, 0.055, 0.09), trimMat, 0, -0.54, 0, false);
    registerClothNode(root, cloakCapePivot, {
      stiffness: 24,
      damping: 4.8,
      windAmp: 0.042,
      windFreq: 1.7,
      inertiaX: 0.088,
      inertiaZ: 0.055,
      minRx: -0.04,
      maxRx: 0.68,
      minRz: -0.18,
      maxRz: 0.18,
      legMode: 'back',
    });
    addMeshPart(hips, new THREE.BoxGeometry(0.08, 0.08, 0.035), trimMat, -0.16 * wMul, 0.68, 0.185, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.08, 0.08, 0.035), trimMat, 0.16 * wMul, 0.68, 0.185, false);
    addMeshPart(hips, new THREE.BoxGeometry(0.32 * wMul, 0.032, 0.025), trimMat, 0, 0.68, 0.182, false);
  }

  // Blocky Katana scabbard at hip (for Yami)
  if (spec.katana) {
    const scabbard = new THREE.Group();
    scabbard.position.set(-0.33 * wMul, 0.16, -0.02);
    scabbard.rotation.set(0.32, 0, 0.14);
    addMeshPart(scabbard, new THREE.BoxGeometry(0.05, 0.055, 1.18), mat(0x161620, 0.4, 0.5), 0, 0, -0.25, castShadow);
    addMeshPart(scabbard, new THREE.BoxGeometry(0.11, 0.11, 0.025), metalMat, 0, 0, 0.34, false);
    addMeshPart(scabbard, new THREE.BoxGeometry(0.045, 0.05, 0.28), mat(0x4b1822, 0.8, 0.05), 0, 0, 0.49, false);
    hips.add(scabbard);
  }

  // Blocky neck
  addMeshPart(hips, new THREE.BoxGeometry(0.2, 0.14, 0.2), skinMat, 0, 0.83, 0, false);

  // Iconic Minecraft Cube Head with crisp pixel-art face (or crisp anime grin for Asta)
  const head = new THREE.Group();
  head.position.set(0, 1.13, 0);
  hips.add(head);

  const faceTex = isAsta
    ? createAstaFaceTexture(anisotropy)
    : isYuno
      ? createYunoFaceTexture(anisotropy)
      : isLily
        ? createLilyFaceTexture(anisotropy)
        : isOrsi
          ? createOrsiFaceTexture(anisotropy)
          : isMagna
            ? createMagnaFaceTexture(anisotropy)
            : isSekke
              ? createSekkeFaceTexture(anisotropy)
              : createVoxelFaceTexture(
                  {
                    skinHex: hexStr(spec.skin),
                    eyeHex: spec.eye,
                    browHex: spec.brow ?? hexStr(spec.hair),
                    scar: spec.scar,
                    stubble: spec.stubble,
                    smirk: spec.smirk,
                    blush: spec.blush,
                  },
                  anisotropy,
                );
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: 0.74,
    metalness: 0.02,
  });

  const headTopMat = spec.hairStyle !== 'none' ? hairMat : skinMat;
  const headBackMat = spec.hairStyle !== 'none' ? hairMat : skinMat;
  addMeshPart(
    head,
    new THREE.BoxGeometry(0.56, 0.56, 0.56),
    [skinMat, skinMat, headTopMat, skinMat, faceMat, headBackMat],
    0,
    0.03,
    0,
    castShadow,
  );

  // Optional mustache (Kaiser)
  if (spec.mustache) {
    addMeshPart(head, new THREE.BoxGeometry(0.24, 0.055, 0.05), hairMat, 0, -0.09, 0.295, false);
  }

  // Father Orsi's subtle 3D trimmed grey-silver goatee tuft on chin edge
  if (isOrsi) {
    const goateeMat = mat(0xb6b7ae, 0.84, 0.03);
    addMeshPart(head, new THREE.BoxGeometry(0.21, 0.095, 0.06), goateeMat, 0, -0.228, 0.275, false);
    addMeshPart(head, new THREE.BoxGeometry(0.14, 0.05, 0.05), goateeMat, 0, -0.268, 0.265, false);
  }

  // Optional cigarette (Yami)
  if (spec.cigarette) {
    const cig = addMeshPart(head, new THREE.BoxGeometry(0.026, 0.026, 0.15), mat(0xf4f1ea, 0.9, 0), 0.07, -0.14, 0.34, false);
    cig.rotation.x = 0.15;
    addMeshPart(cig, new THREE.BoxGeometry(0.03, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: 0xff6228 }), 0, 0, 0.08, false);
  }

  // Iconic tinted sunglasses (non-remodeled characters)
  if (spec.glasses !== undefined && !isMagna) {
    const lensMat = new THREE.MeshStandardMaterial({
      color: spec.glasses,
      emissive: spec.glasses,
      emissiveIntensity: 0.22,
      roughness: 0.2,
      metalness: 0.6,
    });
    const frameMat = mat(0x16141a, 0.4, 0.5);
    addMeshPart(head, new THREE.BoxGeometry(0.5, 0.035, 0.05), frameMat, 0, 0.08, 0.295, false);
    addMeshPart(head, new THREE.BoxGeometry(0.18, 0.11, 0.045), frameMat, -0.13, 0.04, 0.292, false);
    addMeshPart(head, new THREE.BoxGeometry(0.18, 0.11, 0.045), frameMat, 0.13, 0.04, 0.292, false);
    addMeshPart(head, new THREE.BoxGeometry(0.14, 0.075, 0.05), lensMat, -0.13, 0.04, 0.298, false);
    addMeshPart(head, new THREE.BoxGeometry(0.14, 0.075, 0.05), lensMat, 0.13, 0.04, 0.298, false);
    // Side arms of sunglasses
    addMeshPart(head, new THREE.BoxGeometry(0.035, 0.035, 0.36), frameMat, -0.285, 0.07, 0.12, false);
    addMeshPart(head, new THREE.BoxGeometry(0.035, 0.035, 0.36), frameMat, 0.285, 0.07, 0.12, false);
  }

  // Magna Swing's forehead goggles + strap wrapping full head + left-ear silver hoop earring
  if (isMagna) {
    const strapMat = mat(0x4a382c, 0.78, 0.08);
    const frameMat = mat(0x52555e, 0.36, 0.68);
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x26282e,
      roughness: 0.16,
      metalness: 0.72,
    });
    const glareMat = new THREE.MeshBasicMaterial({ color: 0xaab4c4 });
    const silverEarMat = mat(0xc2c8d2, 0.24, 0.88);
    // Full head leather goggle strap (sits visibly over swept-back hair in Back View!)
    addMeshPart(head, new THREE.BoxGeometry(0.618, 0.078, 0.635), strapMat, 0, 0.195, -0.015, false);
    // Twin gunmetal goggle housings resting on forehead above brows
    ([-1, 1] as const).forEach((s) => {
      addMeshPart(head, new THREE.BoxGeometry(0.21, 0.125, 0.075), frameMat, s * 0.135, 0.205, 0.3, castShadow);
      addMeshPart(head, new THREE.BoxGeometry(0.165, 0.085, 0.082), lensMat, s * 0.135, 0.205, 0.305, false);
      const gl = addMeshPart(head, new THREE.BoxGeometry(0.095, 0.022, 0.085), glareMat, s * 0.135 - 0.015, 0.222, 0.306, false);
      gl.rotation.z = 0.28;
    });
    // Center bridge bar
    addMeshPart(head, new THREE.BoxGeometry(0.075, 0.042, 0.068), frameMat, 0, 0.21, 0.3, false);
    // Single silver hoop earring hanging from character-left ear (+X, viewer-right front)
    const hoop = addMeshPart(head, new THREE.TorusGeometry(0.036, 0.009, 6, 12), silverEarMat, 0.295, -0.075, 0.02, false);
    hoop.rotation.y = Math.PI / 2;
  }

  // Layered blocky voxel hair (dense multi-spike anime crowns for Asta & Yuno)
  const hair = new THREE.Group();
  head.add(hair);
  if (isAsta) {
    buildAstaHair(hair, hairMat, mat(0xb8ab88, 0.82, 0.04), castShadow);
  } else if (isYuno) {
    buildYunoHair(hair, hairMat, mat(0x2d362c, 0.82, 0.05), castShadow);
  } else if (isLily) {
    const lilyHair = mat(0x222a36, 0.78, 0.06);
    const lilyHairHi = mat(0x323e50, 0.76, 0.06);
    // Side-swept dark navy bangs peeking right under the white wimple band
    const bangGeo = new THREE.ConeGeometry(0.088, 0.24, 4);
    const b1 = addMeshPart(hair, bangGeo, lilyHair, -0.17, 0.14, 0.29, false);
    b1.rotation.set(2.86, 0.08, -0.22);
    b1.scale.set(0.95, 0.82, 0.48);
    const b2 = addMeshPart(hair, bangGeo, lilyHairHi, -0.02, 0.135, 0.296, false);
    b2.rotation.set(2.88, 0.0, 0.22);
    b2.scale.set(1.05, 0.86, 0.48);
    const b3 = addMeshPart(hair, bangGeo, lilyHair, 0.15, 0.135, 0.29, false);
    b3.rotation.set(2.86, -0.08, 0.28);
    b3.scale.set(0.95, 0.82, 0.48);
    // Framing cheek locks tucked under veil edges
    addMeshPart(hair, new THREE.BoxGeometry(0.085, 0.34, 0.1), lilyHair, -0.265, -0.01, 0.2, false);
    addMeshPart(hair, new THREE.BoxGeometry(0.085, 0.34, 0.1), lilyHair, 0.265, -0.01, 0.2, false);
  } else if (isOrsi) {
    buildOrsiHair(hair, hairMat, mat(0xa2a39b, 0.82, 0.04), castShadow);
  } else if (isMagna) {
    buildMagnaHair(hair, castShadow);
  } else if (isSekke) {
    buildSekkeHair(hair, castShadow);
    // Thin black hairband curving over the front crown behind his sweeping forelock
    const bandMat = mat(0x222024, 0.72, 0.1);
    addMeshPart(head, new THREE.BoxGeometry(0.618, 0.044, 0.052), bandMat, 0, 0.345, 0.145, false);
    ([-1, 1] as const).forEach((s) => {
      const bs = addMeshPart(head, new THREE.BoxGeometry(0.044, 0.34, 0.052), bandMat, s * 0.296, 0.18, 0.14, false);
      bs.rotation.z = s * 0.08;
    });
    // Small silver earrings (single hoop on viewer-left -X, twin rings on viewer-right +X)
    const earMat = mat(0xc2c8d2, 0.24, 0.88);
    const eR = addMeshPart(head, new THREE.TorusGeometry(0.032, 0.008, 6, 12), earMat, -0.296, -0.07, 0.04, false);
    eR.rotation.y = Math.PI / 2;
    const eL1 = addMeshPart(head, new THREE.TorusGeometry(0.03, 0.008, 6, 12), earMat, 0.296, -0.068, 0.01, false);
    eL1.rotation.y = Math.PI / 2;
    const eL2 = addMeshPart(head, new THREE.TorusGeometry(0.026, 0.007, 6, 12), earMat, 0.296, -0.078, 0.068, false);
    eL2.rotation.y = Math.PI / 2;
  } else {
    buildVoxelHair(hair, spec.hairStyle, hairMat, castShadow, spec.spikyTufts, root);
  }

  // Asta's charcoal headband wrap + crimson jagged 4-point star + gold Black Bulls crest + back knot & ties
  if (spec.headband) {
    if (isAsta) {
      const hbMat = mat(spec.headband.color, 0.86, 0.04, true);
      const hbFrontTex = createAstaHeadbandTexture(anisotropy);
      const hbFrontMat = new THREE.MeshStandardMaterial({
        map: hbFrontTex,
        roughness: 0.82,
        metalness: 0.08,
      });
      addMeshPart(
        head,
        new THREE.BoxGeometry(0.605, 0.135, 0.605),
        [hbMat, hbMat, hbMat, hbMat, hbFrontMat, hbMat],
        0,
        0.195,
        0.0,
        castShadow,
      );
      // Tied back knot + two flared triangular ribbon tails centered at back of head
      addMeshPart(head, new THREE.BoxGeometry(0.115, 0.095, 0.075), hbMat, 0, 0.19, -0.322, false);
      const tailShape = new THREE.Shape();
      tailShape.moveTo(0, 0);
      tailShape.lineTo(0.055, -0.22);
      tailShape.lineTo(0.0, -0.195);
      tailShape.lineTo(-0.04, -0.225);
      tailShape.closePath();
      const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.025, bevelEnabled: false });
      const tieL = addMeshPart(head, tailGeo, hbMat, -0.045, 0.165, -0.335, false);
      tieL.rotation.set(0.28, 0.1, -0.46);
      const tieR = addMeshPart(head, tailGeo, hbMat, 0.045, 0.165, -0.335, false);
      tieR.rotation.set(0.28, -0.1, 0.46);
      registerClothNode(root, tieL, {
        stiffness: 16,
        damping: 3.8,
        windAmp: 0.085,
        windFreq: 2.5,
        inertiaX: 0.14,
        inertiaZ: 0.11,
        minRx: -0.05,
        maxRx: 0.92,
        minRz: -0.55,
        maxRz: 0.35,
      });
      registerClothNode(root, tieR, {
        stiffness: 16,
        damping: 3.8,
        windAmp: 0.085,
        windFreq: 2.6,
        inertiaX: 0.14,
        inertiaZ: 0.11,
        minRx: -0.05,
        maxRx: 0.92,
        minRz: -0.35,
        maxRz: 0.55,
      });
    } else {
      const hbMat = mat(spec.headband.color, 0.82, 0.06, true);
      const starMat = new THREE.MeshStandardMaterial({
        color: spec.headband.starColor,
        emissive: spec.headband.starColor,
        emissiveIntensity: 0.28,
        roughness: 0.45,
        metalness: 0.15,
      });
      addMeshPart(head, new THREE.BoxGeometry(0.585, 0.11, 0.585), hbMat, 0, 0.2, 0, false);
      addMeshPart(head, new THREE.BoxGeometry(0.036, 0.09, 0.022), starMat, 0, 0.2, 0.3, false);
      addMeshPart(head, new THREE.BoxGeometry(0.09, 0.036, 0.022), starMat, 0, 0.2, 0.3, false);

      const tieLPivot = new THREE.Group();
      tieLPivot.position.set(-0.08, 0.18, -0.31);
      tieLPivot.rotation.set(0.32, 0, 0.22);
      head.add(tieLPivot);
      addMeshPart(tieLPivot, new THREE.BoxGeometry(0.06, 0.22, 0.03), hbMat, 0, -0.11, 0, false);

      const tieRPivot = new THREE.Group();
      tieRPivot.position.set(0.08, 0.18, -0.31);
      tieRPivot.rotation.set(0.32, 0, -0.22);
      head.add(tieRPivot);
      addMeshPart(tieRPivot, new THREE.BoxGeometry(0.06, 0.22, 0.03), hbMat, 0, -0.11, 0, false);

      registerClothNode(root, tieLPivot, {
        stiffness: 16,
        damping: 3.8,
        windAmp: 0.085,
        windFreq: 2.5,
        inertiaX: 0.14,
        inertiaZ: 0.11,
        minRx: -0.05,
        maxRx: 0.92,
        minRz: -0.55,
        maxRz: 0.35,
      });
      registerClothNode(root, tieRPivot, {
        stiffness: 16,
        damping: 3.8,
        windAmp: 0.085,
        windFreq: 2.6,
        inertiaX: 0.14,
        inertiaZ: 0.11,
        minRx: -0.05,
        maxRx: 0.92,
        minRz: -0.35,
        maxRz: 0.55,
      });
    }
  }

  // Iconic blocky headgear (masks, witch hat, nun veil, priest collar)
  if (spec.hat === 'mask') {
    // William Vangeance's exact helmet from reference photo:
    // Asymmetric gold (viewer left / right cheek) & royal-blue (viewer right / left cheek) shell,
    // red-rimmed & white-rimmed almond eye cutouts, swept-back ribbed gold crown lobes,
    // twin tall white feathers with fine dark rachis/vane ticks, and asymmetric red + white fur puffs.
    const goldBone = mat(0xd8c28a, 0.42, 0.24, true);
    const goldShade = mat(0xbda66e, 0.48, 0.2);
    const blueSide = mat(0x1f5f94, 0.34, 0.26, true);
    const redFur = mat(0xc41820, 0.96, 0.0);
    const whiteFur = mat(0xf2f4f8, 0.94, 0.0);
    const voidEye = mat(0x0c0b10, 0.92, 0.05);
    const whiteTrim = mat(0xeef2f8, 0.4, 0.15);
    const redTrim = mat(0xb82428, 0.4, 0.15);

    const helm = new THREE.Group();
    helm.position.set(0, 0.08, 0.01);

    // Build crisp asymmetric front-face canvas texture (viewer left = gold + red eye, viewer right = blue + white eye)
    const faceCanv = document.createElement('canvas');
    faceCanv.width = 256;
    faceCanv.height = 192;
    const fctx = faceCanv.getContext('2d');
    if (fctx) {
      // Base split: right side of character (x < 128 on front) = champagne gold; left side = royal blue
      fctx.fillStyle = '#d8c28a';
      fctx.fillRect(0, 0, 128, 192);
      fctx.fillStyle = '#1f5f94';
      fctx.fillRect(128, 0, 128, 192);

      // Subtle shaded nose bridge seam curving down center
      const bridgeGrad = fctx.createLinearGradient(110, 0, 146, 0);
      bridgeGrad.addColorStop(0, '#c6ae76');
      bridgeGrad.addColorStop(0.55, '#dfd0a0');
      bridgeGrad.addColorStop(1, '#c6ae76');
      fctx.fillStyle = bridgeGrad;
      fctx.beginPath();
      fctx.moveTo(116, 0);
      fctx.lineTo(134, 0);
      fctx.lineTo(138, 184);
      fctx.lineTo(110, 184);
      fctx.closePath();
      fctx.fill();

      // Right eye (viewer left, on gold half): dark almond slit with bold crimson flame trim
      fctx.save();
      fctx.strokeStyle = '#b42224';
      fctx.lineWidth = 8;
      fctx.lineCap = 'round';
      fctx.beginPath();
      fctx.moveTo(28, 108);
      fctx.quadraticCurveTo(68, 72, 106, 122);
      fctx.quadraticCurveTo(66, 142, 28, 108);
      fctx.closePath();
      fctx.fillStyle = '#0d0b10';
      fctx.fill();
      fctx.stroke();
      // Upward flame wisps on red trim
      fctx.lineWidth = 5;
      fctx.beginPath();
      fctx.moveTo(42, 92);
      fctx.quadraticCurveTo(32, 66, 48, 56);
      fctx.moveTo(64, 84);
      fctx.quadraticCurveTo(60, 58, 76, 52);
      fctx.moveTo(86, 98);
      fctx.quadraticCurveTo(92, 76, 104, 70);
      fctx.stroke();
      fctx.restore();

      // Left eye (viewer right, on blue half): dark almond slit with crisp white stylized flame trim
      fctx.save();
      fctx.strokeStyle = '#eef3fa';
      fctx.lineWidth = 7;
      fctx.lineCap = 'round';
      fctx.beginPath();
      fctx.moveTo(150, 122);
      fctx.quadraticCurveTo(188, 72, 228, 108);
      fctx.quadraticCurveTo(190, 142, 150, 122);
      fctx.closePath();
      fctx.fillStyle = '#0d0b10';
      fctx.fill();
      fctx.stroke();
      // Sweeping white flame/eyelash curls
      fctx.lineWidth = 4.5;
      fctx.beginPath();
      fctx.moveTo(164, 98);
      fctx.quadraticCurveTo(168, 68, 186, 56);
      fctx.moveTo(190, 86);
      fctx.quadraticCurveTo(206, 62, 224, 58);
      fctx.moveTo(212, 100);
      fctx.quadraticCurveTo(230, 88, 240, 82);
      fctx.stroke();
      fctx.restore();
    }
    const faceTex = new THREE.CanvasTexture(faceCanv);
    faceTex.colorSpace = THREE.SRGBColorSpace;
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.36,
      metalness: 0.22,
    });

    // Core curved dome helmet shell (blue left side, gold right side)
    const shellBlue = addMeshPart(
      helm,
      new THREE.SphereGeometry(0.355, 22, 16, 0, Math.PI, 0, Math.PI * 0.62),
      blueSide,
      0,
      0.08,
      0.0,
      castShadow,
    );
    shellBlue.scale.set(0.97, 0.94, 1.02);
    const shellGold = addMeshPart(
      helm,
      new THREE.SphereGeometry(0.355, 22, 16, Math.PI, Math.PI, 0, Math.PI * 0.62),
      goldBone,
      0,
      0.08,
      0.0,
      castShadow,
    );
    shellGold.scale.set(0.97, 0.94, 1.02);

    // Rounded lower front faceplate wrapping the painted red/white eyes cleanly over the brow & nose
    const visorFace = addMeshPart(
      helm,
      new THREE.CylinderGeometry(0.352, 0.325, 0.3, 20, 1, false, -Math.PI * 0.44, Math.PI * 0.88),
      faceMat,
      0,
      0.03,
      0.015,
      castShadow,
    );
    visorFace.scale.set(0.96, 1.0, 1.02);

    // Central raised nose ridge separating the gold and blue halves
    const noseRidge = addMeshPart(helm, new THREE.BoxGeometry(0.055, 0.28, 0.055), goldBone, 0.0, 0.0, 0.338, false);
    noseRidge.rotation.x = 0.08;
    // Small 3D relief rims flanking the painted eyes so they pop at every angle
    const eyeReliefR = addMeshPart(helm, new THREE.BoxGeometry(0.03, 0.03, 0.02), redTrim, -0.13, 0.06, 0.33, false);
    eyeReliefR.rotation.z = 0.25;
    const eyeReliefL = addMeshPart(helm, new THREE.BoxGeometry(0.03, 0.03, 0.02), whiteTrim, 0.13, 0.06, 0.33, false);
    eyeReliefL.rotation.z = -0.25;
    voidEye.side = THREE.FrontSide;

    // Iconic sculpted overlapping RIBBED GOLD CROWN LOBES sweeping backward across the top & side!
    const lobeGeo = new THREE.CapsuleGeometry(0.052, 0.34, 6, 10);
    [-0.22, -0.12, -0.02, 0.08, 0.18].forEach((lx, i) => {
      const lobe = addMeshPart(helm, lobeGeo, i % 2 === 0 ? goldBone : goldShade, lx, 0.31 - Math.abs(lx) * 0.38, -0.01, castShadow);
      lobe.rotation.set(Math.PI * 0.44 + Math.abs(lx) * 0.18, 0, -lx * 0.9);
    });
    // Additional horizontal ribbed gold fingers wrapping the blue left temple (seen clearly in right photo!)
    [0.14, 0.05, -0.04].forEach((ly, i) => {
      const sideLobe = addMeshPart(helm, lobeGeo, i % 2 === 0 ? goldBone : goldShade, 0.31, ly + 0.08, -0.06, castShadow);
      sideLobe.scale.set(0.86, 0.84, 0.9);
      sideLobe.rotation.set(Math.PI * 0.46 + (i - 1) * 0.1, 0.24, -0.12);
    });
    // Right-side gold dome cheek lobes framing the gold half back to the red fur
    [0.14, 0.05].forEach((ly, i) => {
      const rLobe = addMeshPart(helm, lobeGeo, i % 2 === 0 ? goldBone : goldShade, -0.305, ly + 0.08, -0.05, castShadow);
      rLobe.scale.set(0.82, 0.82, 0.86);
      rLobe.rotation.set(Math.PI * 0.46 + i * 0.08, -0.2, 0.1);
    });

    // Build crisp feathered CanvasTexture for the two tall sweeping white feathers
    const fCanv = document.createElement('canvas');
    fCanv.width = 64;
    fCanv.height = 192;
    const fc = fCanv.getContext('2d');
    if (fc) {
      fc.fillStyle = '#f2f4f8';
      fc.fillRect(0, 0, 64, 192);
      fc.strokeStyle = '#9aa3b4';
      fc.lineWidth = 2;
      fc.beginPath();
      fc.moveTo(32, 8);
      fc.lineTo(32, 188);
      fc.stroke();
      fc.strokeStyle = '#626b7c';
      fc.lineWidth = 1.6;
      for (let y = 20; y < 178; y += 16) {
        fc.beginPath();
        fc.moveTo(32, y + 6);
        fc.lineTo(6, y - 4);
        fc.moveTo(32, y + 6);
        fc.lineTo(58, y - 4);
        fc.stroke();
      }
    }
    const featherTex = new THREE.CanvasTexture(fCanv);
    featherTex.colorSpace = THREE.SRGBColorSpace;
    const featherMat = new THREE.MeshStandardMaterial({
      map: featherTex,
      roughness: 0.62,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });

    // Two tall iconic white feathers rising prominently UP and BACK from the rear crown
    const featherShape = new THREE.Shape();
    featherShape.moveTo(0, 0);
    featherShape.quadraticCurveTo(0.095, 0.24, 0.078, 0.56);
    featherShape.quadraticCurveTo(0.02, 0.72, 0, 0.78);
    featherShape.quadraticCurveTo(-0.02, 0.72, -0.078, 0.56);
    featherShape.quadraticCurveTo(-0.095, 0.24, 0, 0);
    const featherGeo = new THREE.ExtrudeGeometry(featherShape, { depth: 0.014, bevelEnabled: false });

    const featherL = addMeshPart(helm, featherGeo, featherMat, 0.14, 0.28, -0.18, castShadow);
    featherL.rotation.set(-0.46, 0.22, -0.22);
    const featherR = addMeshPart(helm, featherGeo, featherMat, -0.1, 0.28, -0.2, castShadow);
    featherR.rotation.set(-0.56, -0.16, 0.14);

    // Fluffy asymmetric fur trim: WHITE fur wrapping left side + back rim, CRIMSON RED puffs on right cheek & rear crest!
    const puffGeo = new THREE.IcosahedronGeometry(0.115, 1);
    const whitePuffs: Array<[number, number, number, number]> = [
      [0.32, -0.02, 0.02, 1.0],
      [0.34, -0.05, -0.1, 1.05],
      [0.26, -0.04, -0.23, 1.08],
      [0.12, -0.04, -0.32, 1.02],
      [-0.02, -0.03, -0.35, 1.0],
      [0.06, 0.28, -0.28, 1.15], // white upper plume cushion behind feathers
    ];
    whitePuffs.forEach(([px, py, pz, sc]) => {
      const p = addMeshPart(helm, puffGeo, whiteFur, px, py, pz, false);
      p.scale.set(sc * 1.1, sc * 0.92, sc * 1.1);
    });

    const redPuffs: Array<[number, number, number, number]> = [
      [-0.31, -0.02, 0.04, 1.08],
      [-0.34, -0.04, -0.1, 1.12],
      [-0.27, -0.02, -0.23, 1.15],
      [-0.14, 0.04, -0.34, 1.2],
      [-0.02, 0.13, -0.36, 1.12],
      [0.14, 0.12, -0.34, 1.16],
    ];
    redPuffs.forEach(([px, py, pz, sc]) => {
      const p = addMeshPart(helm, puffGeo, redFur, px, py, pz, false);
      p.scale.set(sc * 1.15, sc * 1.05, sc * 1.12);
    });

    head.add(helm);
  } else if (spec.hat === 'witch') {
    const hatMat = mat(0x4a2468, 0.78, 0.06, true);
    const bandMatHat = mat(0xf092b4, 0.65, 0.1);
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.32, 0);
    hatGroup.rotation.z = -0.08;
    addMeshPart(hatGroup, new THREE.BoxGeometry(1.12, 0.065, 1.12), hatMat, 0, 0, 0, castShadow);
    addMeshPart(hatGroup, new THREE.BoxGeometry(0.64, 0.14, 0.64), bandMatHat, 0, 0.09, 0, false);
    addMeshPart(hatGroup, new THREE.BoxGeometry(0.14, 0.11, 0.05), metalMat, 0, 0.09, 0.33, false);
    addMeshPart(hatGroup, new THREE.BoxGeometry(0.48, 0.28, 0.48), hatMat, 0, 0.29, -0.02, castShadow);
    const tip = addMeshPart(hatGroup, new THREE.BoxGeometry(0.24, 0.34, 0.24), hatMat, 0, 0.56, -0.09, castShadow);
    tip.rotation.x = -0.32;
    head.add(hatGroup);
  } else if (spec.hat === 'veil') {
    if (isLily) {
      const veilMat = mat(0x1f2633, 0.86, 0.05, true);
      const veilShadeMat = mat(0x283242, 0.85, 0.05, true);
      const wimpleMat = mat(0xf2ede2, 0.88, 0.02, true);
      const whiteTrim = mat(0xebe6da, 0.86, 0.02, true);

      // Crisp white wimple forehead band + dark veil crown cap
      addMeshPart(head, new THREE.BoxGeometry(0.59, 0.13, 0.59), wimpleMat, 0, 0.215, 0.01, false);
      addMeshPart(head, new THREE.BoxGeometry(0.625, 0.115, 0.625), veilMat, 0, 0.305, -0.01, castShadow);
      addMeshPart(head, new THREE.BoxGeometry(0.56, 0.045, 0.58), veilShadeMat, 0, 0.365, -0.01, false);

      // Long flared back veil panel with curved scallop edge & white trim (cloth physics!)
      const bvPivot = new THREE.Group();
      bvPivot.position.set(0, 0.28, -0.28);
      bvPivot.rotation.x = 0.2;
      head.add(bvPivot);
      const bvShape = new THREE.Shape();
      bvShape.moveTo(-0.31, 0);
      bvShape.lineTo(0.31, 0);
      bvShape.lineTo(0.54, -0.84);
      bvShape.quadraticCurveTo(0, -0.96, -0.54, -0.84);
      bvShape.closePath();
      addMeshPart(
        bvPivot,
        new THREE.ExtrudeGeometry(bvShape, { depth: 0.055, bevelEnabled: false }),
        veilMat,
        0,
        0,
        -0.025,
        castShadow,
      );
      const bvTrim = new THREE.Shape();
      bvTrim.moveTo(-0.54, -0.8);
      bvTrim.quadraticCurveTo(0, -0.92, 0.54, -0.8);
      bvTrim.lineTo(0.54, -0.855);
      bvTrim.quadraticCurveTo(0, -0.975, -0.54, -0.855);
      bvTrim.closePath();
      addMeshPart(
        bvPivot,
        new THREE.ExtrudeGeometry(bvTrim, { depth: 0.072, bevelEnabled: false }),
        whiteTrim,
        0,
        0,
        -0.032,
        false,
      );
      registerClothNode(root, bvPivot, {
        stiffness: 20,
        damping: 4.4,
        windAmp: 0.055,
        windFreq: 1.75,
        inertiaX: 0.11,
        inertiaZ: 0.065,
        minRx: -0.04,
        maxRx: 0.78,
        minRz: -0.2,
        maxRz: 0.2,
        legMode: 'back',
      });

      // Flowing left & right side veil drape flaps with crisp white outer trim strips (cloth physics!)
      ([-1, 1] as const).forEach((s) => {
        const svPivot = new THREE.Group();
        svPivot.position.set(s * 0.305, 0.29, -0.02);
        svPivot.rotation.z = s * 0.16;
        head.add(svPivot);
        const svShape = new THREE.Shape();
        svShape.moveTo(-0.08, 0);
        svShape.lineTo(0.28, 0);
        svShape.lineTo(0.36, -0.76);
        svShape.lineTo(-0.14, -0.74);
        svShape.closePath();
        const svGeo = new THREE.ExtrudeGeometry(svShape, { depth: 0.052, bevelEnabled: false });
        svGeo.translate(0, 0, -0.026);
        const svMesh = addMeshPart(svPivot, svGeo, veilMat, 0, 0, 0, castShadow);
        svMesh.rotation.y = -Math.PI / 2;
        // White front & bottom border edging
        const frontTrimEdge = addMeshPart(svPivot, new THREE.BoxGeometry(0.062, 0.77, 0.045), whiteTrim, 0, -0.38, 0.31, false);
        frontTrimEdge.rotation.x = -0.105;
        addMeshPart(svPivot, new THREE.BoxGeometry(0.064, 0.048, 0.51), whiteTrim, 0, -0.745, 0.105, false);

        registerClothNode(root, svPivot, {
          stiffness: 22,
          damping: 4.8,
          windAmp: 0.048,
          windFreq: 1.9,
          inertiaX: 0.085,
          inertiaZ: 0.075,
          minRx: -0.1,
          maxRx: 0.48,
          minRz: s < 0 ? -0.45 : -0.03,
          maxRz: s < 0 ? 0.03 : 0.45,
          legMode: s < 0 ? 'left' : 'right',
        });
      });
    } else {
      const veilMat = mat(0x191a24, 0.85, 0.04, true);
      const wimpleMat = mat(0xf3f1eb, 0.85, 0.02, true);
      addMeshPart(head, new THREE.BoxGeometry(0.59, 0.14, 0.59), wimpleMat, 0, 0.24, 0, false);
      addMeshPart(head, new THREE.BoxGeometry(0.62, 0.64, 0.12), veilMat, 0, 0.02, -0.28, castShadow);
      addMeshPart(head, new THREE.BoxGeometry(0.08, 0.52, 0.36), veilMat, -0.3, 0.04, -0.06, castShadow);
      addMeshPart(head, new THREE.BoxGeometry(0.08, 0.52, 0.36), veilMat, 0.3, 0.04, -0.06, castShadow);
      addMeshPart(hips, new THREE.BoxGeometry(0.58, 0.16, 0.35), wimpleMat, 0, 0.695, 0.005, false);
    }
  } else if (spec.hat === 'priest') {
    addMeshPart(hips, new THREE.BoxGeometry(0.26, 0.1, 0.24), mat(0xf4f4f6, 0.85), 0, 0.78, 0.04, false);
  }

  // Blocky Minecraft Arms (pivoted at shoulder; rolled cream cuffs + bare forearms for Asta)
  const makeArm = (s: number): [THREE.Group, THREE.Group] => {
    const upper = new THREE.Group();
    upper.position.set(s * (0.4 * wMul), 0.68, 0);
    hips.add(upper);

    if (isSekke) {
      const sleeveMat = mat(0x272d27, 0.84, 0.06);
      const whiteTrimMat = mat(0xe3e5ea, 0.82, 0.06);
      const goldMat = mat(0xcfb056, 0.34, 0.7);
      addMeshPart(upper, new THREE.BoxGeometry(0.23, 0.34, 0.23), sleeveMat, 0, -0.15, 0, castShadow);

      const fore = new THREE.Group();
      fore.position.set(0, -0.32, 0);
      upper.add(fore);

      addMeshPart(fore, new THREE.BoxGeometry(0.22, 0.26, 0.22), sleeveMat, 0, -0.125, 0, castShadow);
      // Outer forearm gold chevron emblem + dual wrist stripes + white cuff edge
      addMeshPart(fore, new THREE.BoxGeometry(0.028, 0.14, 0.11), goldMat, s * 0.106, -0.075, 0, false);
      addMeshPart(fore, new THREE.BoxGeometry(0.232, 0.024, 0.232), goldMat, 0, -0.165, 0, false);
      addMeshPart(fore, new THREE.BoxGeometry(0.232, 0.024, 0.232), goldMat, 0, -0.205, 0, false);
      addMeshPart(fore, new THREE.BoxGeometry(0.234, 0.026, 0.234), whiteTrimMat, 0, -0.242, 0, false);
      // Warm peach chunky blocky fist + inward thumb
      addMeshPart(fore, new THREE.BoxGeometry(0.215, 0.135, 0.215), skinMat, 0, -0.315, 0.005, castShadow);
      addMeshPart(fore, new THREE.BoxGeometry(0.06, 0.08, 0.075), skinMat, -s * 0.105, -0.295, 0.06, false);
      return [upper, fore];
    }

    if (isMagna) {
      const sleeveMat = mat(0x232329, 0.74, 0.1);
      const crimsonCuff = mat(0x942c30, 0.76, 0.06);
      const crimsonSeam = mat(0x6e2024, 0.82, 0.04);
      const gloveMat = mat(0x26252a, 0.78, 0.08);
      const gloveTrim = mat(0x3a3840, 0.72, 0.12);
      addMeshPart(upper, new THREE.BoxGeometry(0.24, 0.31, 0.24), sleeveMat, 0, -0.145, 0, castShadow);

      const fore = new THREE.Group();
      fore.position.set(0, -0.31, 0);
      upper.add(fore);

      // Thick folded crimson-red rolled cuff around elbow
      addMeshPart(fore, new THREE.BoxGeometry(0.268, 0.12, 0.268), crimsonCuff, 0, -0.04, 0, castShadow);
      addMeshPart(fore, new THREE.BoxGeometry(0.272, 0.02, 0.272), crimsonSeam, 0, -0.095, 0, false);
      // Bare muscular forearm
      addMeshPart(fore, new THREE.BoxGeometry(0.205, 0.175, 0.205), skinMat, 0, -0.165, 0, castShadow);
      // Black fingerless brawler glove + knuckle guard + exposed peach fingers/thumb
      addMeshPart(fore, new THREE.BoxGeometry(0.228, 0.115, 0.228), gloveMat, 0, -0.27, 0.004, castShadow);
      addMeshPart(fore, new THREE.BoxGeometry(0.232, 0.028, 0.232), gloveTrim, 0, -0.22, 0.004, false);
      addMeshPart(fore, new THREE.BoxGeometry(0.22, 0.075, 0.22), skinMat, 0, -0.345, 0.005, castShadow);
      addMeshPart(fore, new THREE.BoxGeometry(0.064, 0.082, 0.078), skinMat, -s * 0.11, -0.305, 0.065, false);
      return [upper, fore];
    }

    if (isOrsi) {
      const sleeveMat = mat(0x22262e, 0.86, 0.05);
      const cuffWhite = mat(0xf0ede6, 0.88, 0.02);
      const cuffShade = mat(0xd6d1c4, 0.9, 0.02);
      addMeshPart(upper, new THREE.BoxGeometry(0.24, 0.33, 0.24), sleeveMat, 0, -0.15, 0, castShadow);

      const fore = new THREE.Group();
      fore.position.set(0, -0.32, 0);
      upper.add(fore);

      addMeshPart(fore, new THREE.BoxGeometry(0.225, 0.18, 0.225), sleeveMat, 0, -0.085, 0, castShadow);
      // Thick crisp white turned-back priest cuff
      addMeshPart(fore, new THREE.BoxGeometry(0.27, 0.12, 0.27), cuffWhite, 0, -0.21, 0, castShadow);
      addMeshPart(fore, new THREE.BoxGeometry(0.274, 0.02, 0.274), cuffShade, 0, -0.158, 0, false);
      // Sturdy warm mature peach blocky fist + inward thumb
      addMeshPart(fore, new THREE.BoxGeometry(0.215, 0.14, 0.215), skinMat, 0, -0.318, 0.005, castShadow);
      addMeshPart(fore, new THREE.BoxGeometry(0.062, 0.082, 0.075), skinMat, -s * 0.105, -0.295, 0.06, false);
      return [upper, fore];
    }

    if (isLily) {
      const sleeveMat = mat(0x1f2633, 0.86, 0.05);
      const cuffWhite = mat(0xf2ede2, 0.88, 0.02);
      const cuffShade = mat(0xdcd4c5, 0.9, 0.02);
      // Soft puffed upper shoulder + dark sleeve
      addMeshPart(upper, new THREE.BoxGeometry(0.255, 0.17, 0.255), sleeveMat, 0, -0.08, 0, castShadow);
      addMeshPart(upper, new THREE.BoxGeometry(0.215, 0.18, 0.215), sleeveMat, 0, -0.22, 0, castShadow);

      const fore = new THREE.Group();
      fore.position.set(0, -0.31, 0);
      upper.add(fore);

      addMeshPart(fore, new THREE.BoxGeometry(0.205, 0.19, 0.205), sleeveMat, 0, -0.095, 0, castShadow);
      // Thick crisp white turned-back nun cuff
      addMeshPart(fore, new THREE.BoxGeometry(0.258, 0.115, 0.258), cuffWhite, 0, -0.215, 0, castShadow);
      addMeshPart(fore, new THREE.BoxGeometry(0.262, 0.018, 0.262), cuffShade, 0, -0.165, 0, false);
      // Warm fair-peach blocky hand + inward thumb
      addMeshPart(fore, new THREE.BoxGeometry(0.198, 0.135, 0.198), skinMat, 0, -0.315, 0.004, castShadow);
      addMeshPart(fore, new THREE.BoxGeometry(0.055, 0.075, 0.07), skinMat, -s * 0.095, -0.295, 0.055, false);
      return [upper, fore];
    }

    if (isYuno) {
      const sleeveMat = mat(0x23262c, 0.82, 0.06);
      const whiteTrimMat = mat(0xe3e5ea, 0.8, 0.06);
      const goldMat = mat(0xcfb056, 0.32, 0.72);
      addMeshPart(upper, new THREE.BoxGeometry(0.23, 0.34, 0.23), sleeveMat, 0, -0.15, 0, castShadow);

      const fore = new THREE.Group();
      fore.position.set(0, -0.32, 0);
      upper.add(fore);

      addMeshPart(fore, new THREE.BoxGeometry(0.22, 0.26, 0.22), sleeveMat, 0, -0.125, 0, castShadow);
      // Outer forearm gold chevron emblem + dual wrist stripes + white cuff edge
      addMeshPart(fore, new THREE.BoxGeometry(0.028, 0.14, 0.11), goldMat, s * 0.106, -0.075, 0, false);
      addMeshPart(fore, new THREE.BoxGeometry(0.232, 0.024, 0.232), goldMat, 0, -0.165, 0, false);
      addMeshPart(fore, new THREE.BoxGeometry(0.232, 0.024, 0.232), goldMat, 0, -0.205, 0, false);
      addMeshPart(fore, new THREE.BoxGeometry(0.234, 0.026, 0.234), whiteTrimMat, 0, -0.242, 0, false);
      // Warm peach chunky blocky fist + thumb knuckle
      addMeshPart(fore, new THREE.BoxGeometry(0.215, 0.135, 0.215), skinMat, 0, -0.315, 0.005, castShadow);
      addMeshPart(fore, new THREE.BoxGeometry(0.06, 0.08, 0.075), skinMat, -s * 0.105, -0.295, 0.06, false);
      return [upper, fore];
    }

    if (isAsta) {
      const sleeveMat = mat(0x22303c, 0.82, 0.05);
      const cuffMat = mat(0xe6dfd0, 0.86, 0.02);
      const cuffSeamMat = mat(0xa89f8e, 0.9, 0.0);
      addMeshPart(upper, new THREE.BoxGeometry(0.24, 0.31, 0.24), sleeveMat, 0, -0.145, 0, castShadow);

      const fore = new THREE.Group();
      fore.position.set(0, -0.31, 0);
      upper.add(fore);

      // Thick folded cream rolled cuff around elbow
      addMeshPart(fore, new THREE.BoxGeometry(0.268, 0.115, 0.268), cuffMat, 0, -0.035, 0, castShadow);
      addMeshPart(fore, new THREE.BoxGeometry(0.272, 0.018, 0.272), cuffSeamMat, 0, -0.09, 0, false);
      // Bare muscular forearm & chunky blocky fist
      addMeshPart(fore, new THREE.BoxGeometry(0.205, 0.21, 0.205), skinMat, 0, -0.175, 0, castShadow);
      addMeshPart(fore, new THREE.BoxGeometry(0.225, 0.14, 0.225), skinMat, 0, -0.315, 0.005, castShadow);
      // Inward thumb knuckle accent
      addMeshPart(fore, new THREE.BoxGeometry(0.065, 0.085, 0.08), skinMat, -s * 0.11, -0.29, 0.065, false);
      return [upper, fore];
    }

    addMeshPart(
      upper,
      new THREE.BoxGeometry(0.22, 0.34, 0.22),
      spec.cloak !== undefined ? mat(spec.cloak, 0.82) : armMat,
      0,
      -0.15,
      0,
      castShadow,
    );

    const fore = new THREE.Group();
    fore.position.set(0, -0.32, 0);
    upper.add(fore);

    addMeshPart(fore, new THREE.BoxGeometry(0.21, 0.28, 0.21), armMat, 0, -0.14, 0, castShadow);
    addMeshPart(fore, new THREE.BoxGeometry(0.225, 0.085, 0.225), bandMat, 0, -0.23, 0, false);
    addMeshPart(fore, new THREE.BoxGeometry(0.2, 0.13, 0.2), skinMat, 0, -0.32, 0, castShadow);
    return [upper, fore];
  };

  // Blocky Minecraft Legs & Boots (baggy slate trousers + bare ankles + grey-toe brown work boots for Asta)
  const makeLeg = (s: number): [THREE.Group, THREE.Group] => {
    const thigh = new THREE.Group();
    thigh.position.set(s * (0.145 * wMul), -0.02, 0);
    hips.add(thigh);

    if (isSekke) {
      const trouserMat = mat(0x272d27, 0.86, 0.04);
      const bootMatS = mat(0x5c402c, 0.68, 0.1);
      const bootCuffMat = mat(0x6f4e35, 0.66, 0.1);
      const bootTrimGold = mat(0xc9a64c, 0.34, 0.68);
      const strapMat = mat(0x4a3120, 0.72, 0.08);
      const soleMatS = mat(0x3a281c, 0.84, 0.06);

      addMeshPart(thigh, new THREE.BoxGeometry(0.26, 0.46, 0.27), trouserMat, 0, -0.23, 0, castShadow);

      const shin = new THREE.Group();
      shin.position.set(0, -0.46, 0);
      thigh.add(shin);

      // Tailored dark forest-charcoal trouser tuck above belted brown boots
      addMeshPart(shin, new THREE.BoxGeometry(0.255, 0.15, 0.265), trouserMat, 0, -0.06, 0, castShadow);
      // Tall brown leather boots with gold-trimmed top cuff & dual ankle straps
      addMeshPart(shin, new THREE.BoxGeometry(0.285, 0.075, 0.295), bootCuffMat, 0, -0.155, 0.005, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.292, 0.024, 0.302), bootTrimGold, 0, -0.185, 0.005, false);
      addMeshPart(shin, new THREE.BoxGeometry(0.258, 0.2, 0.27), bootMatS, 0, -0.285, 0.008, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.268, 0.036, 0.28), strapMat, 0, -0.245, 0.008, false);
      addMeshPart(shin, new THREE.BoxGeometry(0.268, 0.036, 0.28), strapMat, 0, -0.345, 0.008, false);
      addMeshPart(shin, new THREE.BoxGeometry(0.262, 0.11, 0.338), bootCuffMat, 0, -0.405, 0.036, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.274, 0.056, 0.365), soleMatS, 0, -0.474, 0.04, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.268, 0.09, 0.08), soleMatS, 0, -0.415, -0.1, false);
      return [thigh, shin];
    }

    if (isMagna) {
      const trouserMat = mat(0x28282f, 0.84, 0.05);
      const cuffDarkMat = mat(0x1c1c22, 0.88, 0.04);
      const bootUpperMat = mat(0x423832, 0.68, 0.1);
      const bootMidMat = mat(0x52463f, 0.66, 0.1);
      const soleMatM = mat(0x2b2420, 0.88, 0.06);
      const laceMat = mat(0x7d7066, 0.78, 0.06);

      addMeshPart(thigh, new THREE.BoxGeometry(0.27, 0.46, 0.28), trouserMat, 0, -0.23, 0, castShadow);

      const shin = new THREE.Group();
      shin.position.set(0, -0.46, 0);
      thigh.add(shin);

      // Baggy dark slate-charcoal trouser cuff tucking into tall laced boots
      addMeshPart(shin, new THREE.BoxGeometry(0.275, 0.16, 0.285), trouserMat, 0, -0.07, 0, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.285, 0.05, 0.295), cuffDarkMat, 0, -0.15, 0, false);

      // Tall sturdy lace-up combat boots with X crisscross laces
      addMeshPart(shin, new THREE.BoxGeometry(0.282, 0.065, 0.292), bootMidMat, 0, -0.19, 0.005, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.258, 0.19, 0.272), bootUpperMat, 0, -0.3, 0.008, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.264, 0.11, 0.345), bootMidMat, 0, -0.41, 0.036, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.278, 0.056, 0.372), soleMatM, 0, -0.476, 0.04, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.27, 0.09, 0.08), soleMatM, 0, -0.42, -0.105, false);
      // Crisscross laces up boot front
      [-0.225, -0.275, -0.325].forEach((ly) => {
        const l1 = addMeshPart(shin, new THREE.BoxGeometry(0.115, 0.016, 0.022), laceMat, 0, ly, 0.145, false);
        l1.rotation.z = 0.36;
        const l2 = addMeshPart(shin, new THREE.BoxGeometry(0.115, 0.016, 0.022), laceMat, 0, ly, 0.145, false);
        l2.rotation.z = -0.36;
      });
      return [thigh, shin];
    }

    if (isOrsi) {
      const trouserMat = mat(0x22252b, 0.88, 0.04);
      const shoeUpperMat = mat(0x4f3828, 0.64, 0.12);
      const shoeVampMat = mat(0x5d4330, 0.62, 0.12);
      const soleMatO = mat(0x322318, 0.86, 0.06);
      addMeshPart(thigh, new THREE.BoxGeometry(0.245, 0.45, 0.255), trouserMat, 0, -0.225, 0, false);

      const shin = new THREE.Group();
      shin.position.set(0, -0.46, 0);
      thigh.add(shin);

      // Dark charcoal trousers peeking below floor-length cassock hem
      addMeshPart(shin, new THREE.BoxGeometry(0.235, 0.34, 0.245), trouserMat, 0, -0.17, 0, castShadow);
      // Sturdy brown leather dress shoes with raised vamp & thick dark sole
      addMeshPart(shin, new THREE.BoxGeometry(0.26, 0.12, 0.345), shoeUpperMat, 0, -0.412, 0.036, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.245, 0.048, 0.22), shoeVampMat, 0, -0.355, 0.085, false);
      addMeshPart(shin, new THREE.BoxGeometry(0.272, 0.056, 0.362), soleMatO, 0, -0.474, 0.038, castShadow);
      return [thigh, shin];
    }

    if (isLily) {
      const stockingWhite = mat(0xebe6da, 0.9, 0.02);
      const shoeMat = mat(0x42342c, 0.64, 0.12);
      const soleMatL = mat(0x2c221c, 0.86, 0.06);
      const darkUnder = mat(0x171c26, 0.9, 0.03);
      addMeshPart(thigh, new THREE.BoxGeometry(0.23, 0.44, 0.24), darkUnder, 0, -0.22, 0, false);

      const shin = new THREE.Group();
      shin.position.set(0, -0.46, 0);
      thigh.add(shin);

      // White stockings visibly peeking underneath floor-length pleated skirt
      addMeshPart(shin, new THREE.BoxGeometry(0.21, 0.34, 0.22), stockingWhite, 0, -0.17, 0, castShadow);
      // Dark espresso Mary-Jane shoes with instep strap bar & thick sole
      addMeshPart(shin, new THREE.BoxGeometry(0.245, 0.115, 0.325), shoeMat, 0, -0.415, 0.035, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.252, 0.025, 0.08), shoeMat, 0, -0.355, 0.04, false);
      addMeshPart(shin, new THREE.BoxGeometry(0.256, 0.052, 0.34), soleMatL, 0, -0.476, 0.035, castShadow);
      return [thigh, shin];
    }

    if (isYuno) {
      const bootMatY = mat(0x5c402c, 0.68, 0.1);
      const bootCuffMat = mat(0x6f4e35, 0.66, 0.1);
      const bootTrimGold = mat(0xc9a64c, 0.34, 0.68);
      const soleMatY = mat(0x3a281c, 0.84, 0.06);

      addMeshPart(thigh, new THREE.BoxGeometry(0.26, 0.46, 0.27), pantsMat, 0, -0.23, 0, castShadow);

      const shin = new THREE.Group();
      shin.position.set(0, -0.46, 0);
      thigh.add(shin);

      // Tailored dark charcoal trouser tuck above tall brown knight boot
      addMeshPart(shin, new THREE.BoxGeometry(0.255, 0.15, 0.265), pantsMat, 0, -0.06, 0, castShadow);

      // Tall brown leather knight boot with folded gold-trimmed upper collar
      addMeshPart(shin, new THREE.BoxGeometry(0.285, 0.075, 0.295), bootCuffMat, 0, -0.155, 0.005, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.292, 0.024, 0.302), bootTrimGold, 0, -0.185, 0.005, false);
      addMeshPart(shin, new THREE.BoxGeometry(0.258, 0.2, 0.27), bootMatY, 0, -0.285, 0.008, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.262, 0.11, 0.338), bootCuffMat, 0, -0.405, 0.036, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.274, 0.056, 0.365), soleMatY, 0, -0.474, 0.04, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.268, 0.09, 0.08), soleMatY, 0, -0.415, -0.1, false);
      return [thigh, shin];
    }

    if (isAsta) {
      const cuffDarkMat = mat(0x18222b, 0.88, 0.03);
      const bootUpperMat = mat(0x4b3628, 0.68, 0.1);
      const bootMidMat = mat(0x634836, 0.64, 0.12);
      const soleMat = mat(0x281d16, 0.88, 0.05);
      const toeCapMat = mat(0x9a9085, 0.62, 0.14);

      addMeshPart(thigh, new THREE.BoxGeometry(0.275, 0.46, 0.285), pantsMat, 0, -0.23, 0, castShadow);

      const shin = new THREE.Group();
      shin.position.set(0, -0.46, 0);
      thigh.add(shin);

      // Baggy lower trouser cuff + dark hem band with subtle notch
      addMeshPart(shin, new THREE.BoxGeometry(0.28, 0.16, 0.29), pantsMat, 0, -0.075, 0, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.296, 0.072, 0.304), cuffDarkMat, 0, -0.17, 0, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.055, 0.045, 0.31), skinMat, 0, -0.205, 0, false);

      // Bare peach ankle skin peeking above the work boots
      addMeshPart(shin, new THREE.BoxGeometry(0.2, 0.11, 0.205), skinMat, 0, -0.245, 0, false);

      // Chunky brown leather work boots with grey reinforced square toe cap & lugged sole
      addMeshPart(shin, new THREE.BoxGeometry(0.27, 0.16, 0.29), bootUpperMat, 0, -0.34, 0.01, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.275, 0.045, 0.305), bootMidMat, 0, -0.345, 0.015, false);
      addMeshPart(shin, new THREE.BoxGeometry(0.268, 0.11, 0.35), bootMidMat, 0, -0.415, 0.038, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.235, 0.09, 0.115), toeCapMat, 0, -0.422, 0.165, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.282, 0.06, 0.385), soleMat, 0, -0.478, 0.042, castShadow);
      addMeshPart(shin, new THREE.BoxGeometry(0.276, 0.095, 0.085), soleMat, 0, -0.422, -0.105, false);
      return [thigh, shin];
    }

    addMeshPart(thigh, new THREE.BoxGeometry(0.25, 0.46, 0.26), pantsMat, 0, -0.23, 0, castShadow);

    const shin = new THREE.Group();
    shin.position.set(0, -0.46, 0);
    thigh.add(shin);
    addMeshPart(shin, new THREE.BoxGeometry(0.24, 0.26, 0.25), pantsMat, 0, -0.13, 0, castShadow);
    addMeshPart(shin, new THREE.BoxGeometry(0.26, 0.24, 0.3), bootMat, 0, -0.38, 0.02, castShadow);
    return [thigh, shin];
  };

  const [armL, fL] = makeArm(-1);
  const [armR, fR] = makeArm(1);
  const [legL, sL] = makeLeg(-1);
  const [legR, sR] = makeLeg(1);

  const { sword } = buildDemonSlayerSword(castShadow);
  sword.position.set(0, -0.33, 0.21);
  sword.rotation.set(-Math.PI / 2, Math.PI / 2, 0);
  sword.visible = false;
  fR.add(sword);

  if (spec.scale && spec.scale !== 1) {
    root.scale.setScalar(spec.scale);
  }

  return { root, hips, head, hair, armL, armR, fL, fR, legL, legR, sL, sR, sw: sword };
}

/**
 * Builds Asta's signature dense spiky ash-blonde hair matching the front/back turnaround:
 * full inner crown, 3 sharp forehead bangs under the headband, radial crown & back spikes,
 * flared side temple tufts, nape spikes under the knot, and tall curved ahoge.
 */
function buildAstaHair(
  hair: THREE.Group,
  hairMat: THREE.Material,
  shadeMat: THREE.Material,
  castShadow: boolean,
) {
  // Inner crown shell covering top, sides & back cleanly
  addMeshPart(hair, new THREE.BoxGeometry(0.61, 0.2, 0.61), hairMat, 0, 0.31, -0.01, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.6, 0.42, 0.14), hairMat, 0, 0.08, -0.24, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.11, 0.28, 0.24), hairMat, -0.265, 0.14, -0.05, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.11, 0.28, 0.24), hairMat, 0.265, 0.14, -0.05, castShadow);

  const spikeGeo = new THREE.ConeGeometry(0.105, 0.32, 4);
  const addSpike = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    sx = 1,
    sy = 1,
    sz = 1,
    dark = false,
  ) => {
    const m = addMeshPart(hair, spikeGeo, dark ? shadeMat : hairMat, x, y, z, castShadow);
    m.rotation.set(rx, ry, rz);
    m.scale.set(sx, sy, sz);
    return m;
  };

  // Forehead bangs sweeping downward under the headband
  addSpike(-0.18, 0.13, 0.305, 2.75, 0.15, -0.26, 0.92, 0.68, 0.55);
  addSpike(-0.04, 0.11, 0.315, 2.86, 0.0, 0.12, 0.85, 0.72, 0.52);
  addSpike(0.14, 0.13, 0.305, 2.75, -0.15, 0.28, 0.92, 0.68, 0.55);

  // Signature tall curved ahoge rising from top center
  addSpike(-0.02, 0.55, 0.06, -0.22, 0.18, 0.34, 0.58, 1.15, 0.52);
  addSpike(-0.08, 0.65, 0.01, -0.5, 0.18, 0.82, 0.38, 0.66, 0.38);

  // Upper radial crown spikes (front, left, right, back-left, back-right, center)
  addSpike(0, 0.49, -0.05, -0.18, 0.4, 0, 1.15, 1.02, 0.95);
  addSpike(-0.17, 0.47, 0.06, 0.24, 0.25, 0.46, 1.05, 0.96, 0.86);
  addSpike(0.17, 0.47, 0.06, 0.24, -0.25, -0.46, 1.05, 0.96, 0.86);
  addSpike(-0.27, 0.41, -0.06, -0.18, 0.2, 0.76, 1.05, 1.06, 0.88);
  addSpike(0.27, 0.41, -0.06, -0.18, -0.2, -0.76, 1.05, 1.06, 0.88);
  addSpike(-0.18, 0.44, -0.2, -0.68, 0.3, 0.44, 1.02, 1.02, 0.92, true);
  addSpike(0.18, 0.44, -0.2, -0.68, -0.3, -0.44, 1.02, 1.02, 0.92, true);
  addSpike(0, 0.44, -0.26, -0.82, 0.4, 0, 1.08, 1.04, 0.92, true);

  // Side temple spiky ear-tufts flaring boldly outward
  ([-1, 1] as const).forEach((s) => {
    addSpike(s * 0.36, 0.27, -0.02, -0.08, 0, -s * 1.12, 0.95, 0.98, 0.85);
    addSpike(s * 0.37, 0.12, -0.08, -0.16, 0, -s * 1.32, 0.92, 0.95, 0.82, true);
    addSpike(s * 0.34, -0.01, -0.12, 0.14, 0, -s * 1.72, 0.82, 0.85, 0.72);
    addSpike(s * 0.29, -0.04, 0.1, 0.25, 0, -s * 2.18, 0.68, 0.68, 0.56);
  });

  // Layered spiky back hair above and below the headband knot
  const backAngles = [-0.26, -0.13, 0, 0.13, 0.26];
  backAngles.forEach((bx, idx) => {
    addSpike(
      bx,
      0.29,
      -0.31,
      -1.26,
      bx * 1.2,
      -bx * 0.8,
      0.92,
      0.96 + (idx % 2) * 0.12,
      0.82,
      idx % 2 === 1,
    );
    addSpike(
      bx * 1.05,
      -0.02,
      -0.31,
      -2.38,
      bx * 0.9,
      -bx * 1.1,
      0.92,
      0.94 + ((idx + 1) % 2) * 0.1,
      0.8,
      idx % 2 === 0,
    );
  });
  // Extra nape center tuft directly under knot
  addSpike(-0.08, -0.13, -0.29, -2.55, 0.2, 0.3, 0.82, 0.84, 0.72, true);
  addSpike(0.08, -0.13, -0.29, -2.55, -0.2, -0.3, 0.82, 0.84, 0.72, true);
}

/**
 * Builds Yuno's layered messy dark charcoal-olive hair matching the front/back turnaround:
 * full crown, signature tall sweeping peak toward viewer-left, sharp jagged forehead bangs,
 * flared temple & cheek spikes, and full layered back nape mane over the fur collar.
 */
function buildYunoHair(
  hair: THREE.Group,
  hairMat: THREE.Material,
  highlightMat: THREE.Material,
  castShadow: boolean,
) {
  addMeshPart(hair, new THREE.BoxGeometry(0.6, 0.22, 0.6), hairMat, 0, 0.3, -0.01, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.58, 0.48, 0.16), hairMat, 0, 0.04, -0.24, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.11, 0.3, 0.26), hairMat, -0.265, 0.12, -0.04, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.11, 0.3, 0.26), hairMat, 0.265, 0.12, -0.04, castShadow);

  const spikeGeo = new THREE.ConeGeometry(0.105, 0.34, 4);
  const addSpike = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    sx = 1,
    sy = 1,
    sz = 1,
    alt = false,
  ) => {
    const m = addMeshPart(hair, spikeGeo, alt ? highlightMat : hairMat, x, y, z, castShadow);
    m.rotation.set(rx, ry, rz);
    m.scale.set(sx, sy, sz);
    return m;
  };

  // Signature tall sweeping top peak slightly off-center-left
  addSpike(-0.08, 0.56, 0.02, -0.1, 0.2, 0.18, 0.95, 1.32, 0.78);
  addSpike(-0.03, 0.68, -0.02, -0.22, 0.25, -0.35, 0.52, 0.75, 0.48, true);
  addSpike(0.14, 0.52, -0.04, -0.16, -0.2, -0.38, 0.98, 1.08, 0.8, true);
  addSpike(-0.24, 0.46, -0.04, -0.12, 0.25, 0.62, 0.98, 1.02, 0.84);
  addSpike(0.26, 0.42, -0.06, -0.18, -0.25, -0.78, 0.96, 1.0, 0.82);

  // Sharp long pointed forehead bangs framing both amber eyes
  addSpike(-0.22, 0.16, 0.295, 2.8, 0.12, -0.24, 0.88, 0.86, 0.52);
  addSpike(-0.1, 0.14, 0.305, 2.88, 0.06, -0.08, 0.85, 0.92, 0.5);
  addSpike(0.02, 0.15, 0.31, 2.9, 0.0, 0.12, 0.82, 0.86, 0.5, true);
  addSpike(0.15, 0.14, 0.305, 2.86, -0.08, 0.22, 0.86, 0.92, 0.5);
  addSpike(0.24, 0.17, 0.285, 2.76, -0.18, 0.32, 0.82, 0.78, 0.48);

  // Messy flared side temple & cheek spikes
  ([-1, 1] as const).forEach((s) => {
    addSpike(s * 0.36, 0.32, 0.0, -0.08, 0, -s * 1.15, 0.96, 1.02, 0.84, s > 0);
    addSpike(s * 0.39, 0.14, -0.06, -0.14, 0, -s * 1.38, 0.95, 1.04, 0.8);
    addSpike(s * 0.35, -0.02, -0.1, 0.16, 0, -s * 1.85, 0.86, 0.9, 0.72, true);
    addSpike(s * 0.29, -0.09, 0.11, 0.24, 0, -s * 2.25, 0.7, 0.82, 0.55);
  });

  // Full layered back mane cascading cleanly over the top of the fur collar
  [-0.24, -0.12, 0, 0.12, 0.24].forEach((bx, idx) => {
    addSpike(bx, 0.36, -0.3, -1.16, bx * 1.0, -bx * 0.7, 1.0, 1.05 + (idx % 2) * 0.1, 0.84, idx % 2 === 1);
    addSpike(bx * 1.05, 0.1, -0.32, -1.96, bx * 0.8, -bx * 0.9, 1.02, 1.02, 0.84, idx % 2 === 0);
    addSpike(bx * 0.98, -0.16, -0.3, -2.52, bx * 0.7, -bx * 1.0, 0.94, 0.96, 0.78, idx % 2 === 1);
  });
}

/**
 * Builds Father Orsi's swept-back silver-grey hair matching the front/back turnaround:
 * textured crown swept backward with center-parting volume ridges, flared side temple tufts,
 * and a neatly tapered layered nape stopping above the high white collar.
 */
function buildOrsiHair(
  hair: THREE.Group,
  hairMat: THREE.Material,
  shadeMat: THREE.Material,
  castShadow: boolean,
) {
  const hiMat = mat(0xdcdbd3, 0.78, 0.03);
  // Full crown & thick back shell
  addMeshPart(hair, new THREE.BoxGeometry(0.61, 0.2, 0.62), hairMat, 0, 0.295, -0.01, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.6, 0.44, 0.16), hairMat, 0, 0.04, -0.25, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.58, 0.18, 0.18), shadeMat, 0, -0.14, -0.23, false);

  // Swept-back sculpted forehead crest ridges
  const addRidge = (x: number, y: number, z: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number, tone: 'main' | 'shade' | 'hi' = 'main') => {
    const m = addMeshPart(hair, new THREE.BoxGeometry(sx, sy, sz), tone === 'hi' ? hiMat : tone === 'shade' ? shadeMat : hairMat, x, y, z, castShadow);
    m.rotation.set(rx, ry, rz);
    return m;
  };
  addRidge(0, 0.4, 0.03, -0.14, 0, 0, 0.34, 0.11, 0.56, 'hi');
  addRidge(-0.18, 0.385, 0.01, -0.12, 0.12, 0.14, 0.24, 0.1, 0.56, 'main');
  addRidge(0.18, 0.385, 0.01, -0.12, -0.12, -0.14, 0.24, 0.1, 0.56, 'main');

  // Swept-back receding temple wave above brow
  addRidge(-0.14, 0.27, 0.27, -0.36, 0.1, 0.12, 0.22, 0.09, 0.12, 'hi');
  addRidge(0.14, 0.27, 0.27, -0.36, -0.1, -0.12, 0.22, 0.09, 0.12, 'hi');
  addRidge(0, 0.285, 0.26, -0.32, 0, 0, 0.18, 0.08, 0.11, 'main');

  // Side temple volume & swept sideburns framing both cheeks cleanly
  ([-1, 1] as const).forEach((s) => {
    addRidge(s * 0.29, 0.17, -0.02, -0.08, 0, -s * 0.14, 0.1, 0.28, 0.46, 'main');
    addRidge(s * 0.3, 0.23, 0.1, -0.22, 0, -s * 0.2, 0.1, 0.14, 0.28, 'hi');
    addRidge(s * 0.275, 0.04, 0.18, 0.06, 0, -s * 0.06, 0.085, 0.24, 0.12, 'shade');
    addRidge(s * 0.315, 0.05, -0.14, 0.18, 0, -s * 0.18, 0.1, 0.24, 0.2, 'shade');
  });

  // Layered feathered back tufts swept gently downward toward nape
  const tuftGeo = new THREE.ConeGeometry(0.095, 0.24, 4);
  [-0.22, -0.11, 0, 0.11, 0.22].forEach((bx, idx) => {
    const t1 = addMeshPart(hair, tuftGeo, idx % 2 === 0 ? hiMat : hairMat, bx, 0.34, -0.3, castShadow);
    t1.rotation.set(-1.35, bx * 0.5, -bx * 0.4);
    t1.scale.set(0.95, 0.9, 0.72);
    const t2 = addMeshPart(hair, tuftGeo, idx % 2 === 0 ? hairMat : shadeMat, bx * 1.02, 0.14, -0.32, false);
    t2.rotation.set(-2.2, bx * 0.4, -bx * 0.5);
    t2.scale.set(0.92, 0.85, 0.68);
  });
}

/**
 * Builds Magna Swing's spiky swept-up mohawk crest matching the front/back turnaround,
 * featuring his iconic rich purple/violet spiky flanks & back nape streaks surrounding the golden-blonde crest.
 */
function buildMagnaHair(hair: THREE.Group, castShadow: boolean) {
  const baseDark = mat(0x271833, 0.84, 0.05);
  const purpleMain = mat(0x6e2c91, 0.78, 0.06);
  const purpleHi = mat(0x9a4cc4, 0.74, 0.08);
  const blondeMain = mat(0xe3c67c, 0.76, 0.05);
  const blondeHi = mat(0xf2dca0, 0.74, 0.05);

  // Full dark plum-purple crown shell & layered nape base
  addMeshPart(hair, new THREE.BoxGeometry(0.58, 0.2, 0.59), baseDark, 0, 0.27, -0.02, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.56, 0.44, 0.15), baseDark, 0, 0.03, -0.25, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.1, 0.26, 0.28), baseDark, -0.265, 0.12, -0.04, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.1, 0.26, 0.28), baseDark, 0.265, 0.12, -0.04, castShadow);

  const spikeGeo = new THREE.ConeGeometry(0.095, 0.34, 4);
  const addSpike = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    m: THREE.Material,
    sx = 1,
    sy = 1,
    sz = 1,
  ) => {
    const mesh = addMeshPart(hair, spikeGeo, m, x, y, z, castShadow);
    mesh.rotation.set(rx, ry, rz);
    mesh.scale.set(sx, sy, sz);
    return mesh;
  };

  // Signature tall golden-blonde center mohawk crest sweeping upward & back
  addSpike(0.0, 0.5, 0.18, -0.35, 0, -0.06, blondeHi, 1.05, 1.15, 0.85);
  addSpike(0.04, 0.58, 0.06, -0.3, 0, -0.24, blondeMain, 1.15, 1.32, 0.88);
  addSpike(-0.07, 0.48, 0.1, -0.28, 0.15, 0.22, blondeMain, 0.92, 1.06, 0.78);
  addSpike(0.0, 0.52, -0.1, -0.78, 0, 0, blondeHi, 1.18, 1.15, 0.9);
  addSpike(-0.12, 0.46, -0.14, -0.82, 0.25, 0.32, blondeMain, 0.96, 1.02, 0.82);
  addSpike(0.12, 0.46, -0.14, -0.82, -0.25, -0.32, blondeMain, 0.96, 1.02, 0.82);
  // Blonde front brow peaks peeking right above the goggles
  addSpike(-0.06, 0.32, 0.27, 0.45, 0.1, 0.22, blondeMain, 0.72, 0.65, 0.58);
  addSpike(0.07, 0.33, 0.27, 0.45, -0.1, -0.18, blondeHi, 0.72, 0.68, 0.58);

  // Rich purple flanking spikes surrounding the blonde mohawk crest (front & crown sides)
  ([-1, 1] as const).forEach((s) => {
    addSpike(s * 0.2, 0.44, 0.08, -0.2, 0, -s * 0.48, purpleMain, 0.96, 1.12, 0.82);
    addSpike(s * 0.28, 0.37, 0.04, -0.12, 0, -s * 0.78, purpleHi, 0.95, 1.05, 0.78);
    addSpike(s * 0.34, 0.25, 0.0, -0.08, 0, -s * 1.12, purpleMain, 0.92, 0.98, 0.74);
    addSpike(s * 0.33, 0.11, -0.04, 0.08, 0, -s * 1.48, purpleHi, 0.86, 0.86, 0.7);
    // Dark plum-purple sideburns & lower cheek spikes framing jaw
    addSpike(s * 0.3, -0.06, -0.06, 0.22, 0, -s * 1.98, baseDark, 0.78, 0.82, 0.66);
    addSpike(s * 0.29, -0.11, 0.09, 0.34, 0, -s * 2.25, baseDark, 0.66, 0.72, 0.56);
    // Upper crown inner dark purple contrast spikes right next to blonde
    addSpike(s * 0.16, 0.48, 0.12, -0.26, 0, -s * 0.28, baseDark, 0.8, 0.96, 0.72);
  });

  // Back view: blonde central crown spikes tapering into purple band above goggle strap,
  // with layered dark plum-purple & violet-tipped nape spikes below the strap
  [-0.24, -0.12, 0, 0.12, 0.24].forEach((bx, idx) => {
    addSpike(
      bx,
      0.34,
      -0.29,
      -1.26,
      bx * 0.9,
      -bx * 0.7,
      idx >= 1 && idx <= 3 ? blondeMain : purpleHi,
      0.98,
      1.02 + (idx % 2) * 0.08,
      0.82,
    );
    addSpike(bx * 1.04, 0.24, -0.31, -1.68, bx * 0.8, -bx * 0.8, idx % 2 === 0 ? purpleMain : purpleHi, 0.98, 0.94, 0.8);
    addSpike(bx * 1.02, 0.0, -0.31, -2.3, bx * 0.7, -bx * 0.9, idx % 2 === 0 ? baseDark : purpleMain, 0.95, 0.98, 0.78);
    addSpike(bx * 0.96, -0.14, -0.29, -2.62, bx * 0.6, -bx * 0.9, baseDark, 0.88, 0.86, 0.72);
  });
}

/**
 * Builds Sekke Bronzazza's swept-back dirty-blonde spiky hair matching the front/back turnaround:
 * wild spiky crown with signature tall swept peak, flared side temple spikes, full layered nape,
 * and distinctive long curved forelock sweeping down viewer-left (-X) across his brow.
 */
function buildSekkeHair(hair: THREE.Group, castShadow: boolean) {
  const hairMain = mat(0xb9a46d, 0.78, 0.04);
  const hairHi = mat(0xcfb97f, 0.76, 0.04);
  const hairShade = mat(0x8f7d50, 0.82, 0.04);

  // Full crown & thick layered back shell
  addMeshPart(hair, new THREE.BoxGeometry(0.58, 0.22, 0.59), hairMain, 0, 0.285, -0.02, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.56, 0.46, 0.16), hairMain, 0, 0.03, -0.24, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.1, 0.28, 0.28), hairMain, -0.265, 0.12, -0.04, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.1, 0.28, 0.28), hairMain, 0.265, 0.12, -0.04, castShadow);

  const spikeGeo = new THREE.ConeGeometry(0.1, 0.34, 4);
  const addSpike = (
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    m: THREE.Material,
    sx = 1,
    sy = 1,
    sz = 1,
  ) => {
    const mesh = addMeshPart(hair, spikeGeo, m, x, y, z, castShadow);
    mesh.rotation.set(rx, ry, rz);
    mesh.scale.set(sx, sy, sz);
    return mesh;
  };

  // Signature tall swept-up blonde crown spikes
  addSpike(0.06, 0.57, 0.0, -0.28, -0.1, -0.22, hairHi, 1.05, 1.32, 0.86);
  addSpike(-0.12, 0.5, 0.04, -0.2, 0.2, 0.34, hairMain, 0.96, 1.12, 0.82);
  addSpike(0.22, 0.48, -0.04, -0.24, -0.2, -0.62, hairMain, 0.98, 1.08, 0.82);
  addSpike(-0.24, 0.44, -0.06, -0.18, 0.25, 0.72, hairShade, 0.95, 1.02, 0.8);

  // Distinctive long sweeping forelock draping down viewer-left (-X) across forehead
  const fl1 = addMeshPart(hair, new THREE.BoxGeometry(0.11, 0.22, 0.09), hairHi, -0.16, 0.22, 0.275, false);
  fl1.rotation.set(0.18, 0.08, -0.28);
  const fl2 = addSpike(-0.2, 0.08, 0.285, 2.75, 0.14, -0.35, hairHi, 0.72, 0.78, 0.5);
  fl2.rotation.z = 0.22;

  // Swept-back forehead crest waves above black hairband
  addSpike(-0.02, 0.38, 0.2, -0.58, 0.0, 0.08, hairHi, 0.9, 0.86, 0.72);
  addSpike(0.12, 0.36, 0.18, -0.54, -0.1, -0.22, hairMain, 0.84, 0.82, 0.68);

  // Flared jagged side temple & cheek spikes
  ([-1, 1] as const).forEach((s) => {
    addSpike(s * 0.34, 0.3, -0.02, -0.08, 0, -s * 1.1, hairMain, 0.95, 1.0, 0.8);
    addSpike(s * 0.36, 0.14, -0.06, -0.1, 0, -s * 1.38, hairHi, 0.92, 0.96, 0.78);
    addSpike(s * 0.32, -0.04, -0.1, 0.18, 0, -s * 1.88, hairShade, 0.84, 0.86, 0.7);
  });

  // Full layered spiky nape across back view
  [-0.24, -0.12, 0, 0.12, 0.24].forEach((bx, idx) => {
    addSpike(bx, 0.36, -0.3, -1.2, bx * 0.9, -bx * 0.7, idx % 2 === 0 ? hairHi : hairMain, 1.0, 1.06 + (idx % 2) * 0.08, 0.84);
    addSpike(bx * 1.04, 0.12, -0.32, -1.96, bx * 0.8, -bx * 0.85, idx % 2 === 0 ? hairMain : hairShade, 1.0, 1.0, 0.82);
    addSpike(bx * 0.98, -0.14, -0.3, -2.52, bx * 0.7, -bx * 0.95, hairShade, 0.92, 0.92, 0.76);
  });
}

function buildVoxelHair(
  hair: THREE.Group,
  style: VoxelHairStyle,
  hairMat: THREE.Material,
  castShadow: boolean,
  spikyTufts = false,
  clothTargetRoot?: THREE.Object3D,
) {
  if (style === 'none') return;

  // Blocky top hair crown + side temples + back nape panel
  addMeshPart(hair, new THREE.BoxGeometry(0.6, 0.14, 0.6), hairMat, 0, 0.32, 0, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.58, 0.38, 0.1), hairMat, 0, 0.08, -0.26, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.08, 0.24, 0.2), hairMat, -0.28, 0.14, -0.02, castShadow);
  addMeshPart(hair, new THREE.BoxGeometry(0.08, 0.24, 0.2), hairMat, 0.28, 0.14, -0.02, castShadow);

  const addBlockLock = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    rx = 0,
    rz = 0,
  ) => {
    const m = addMeshPart(hair, new THREE.BoxGeometry(w, h, d), hairMat, x, y, z, castShadow);
    m.rotation.set(rx, 0, rz);
    return m;
  };

  if (style === 'spiky') {
    // Wild Minecraft-style spiky crown & forehead bangs (Asta / Jack / Nash)
    addBlockLock(0.14, 0.13, 0.1, -0.16, 0.24, 0.28, 0.2, 0.1);
    addBlockLock(0.14, 0.1, 0.09, 0, 0.29, 0.28, 0.22, 0);
    addBlockLock(0.14, 0.13, 0.1, 0.16, 0.24, 0.28, 0.2, -0.1);
    addBlockLock(0.18, 0.22, 0.18, 0, 0.44, -0.02, -0.15, 0);
    addBlockLock(0.16, 0.19, 0.16, -0.18, 0.4, 0.02, 0, 0.32);
    addBlockLock(0.16, 0.19, 0.16, 0.18, 0.4, 0.02, 0, -0.32);
    addBlockLock(0.15, 0.18, 0.15, 0, 0.38, -0.2, -0.45, 0);
  } else if (style === 'back') {
    // Swept-back blocky mane (Revchi, Yami, Fuegoleon, Orsi)
    addBlockLock(0.56, 0.12, 0.22, 0, 0.34, 0.18, -0.25, 0);
    addBlockLock(0.54, 0.28, 0.12, 0, 0.02, -0.3, 0.16, 0);
    addBlockLock(0.16, 0.24, 0.14, -0.18, -0.06, -0.31, 0.24, 0.12);
    addBlockLock(0.16, 0.24, 0.14, 0.18, -0.06, -0.31, 0.24, -0.12);
  } else if (style === 'side') {
    // Side-parted blocky fringe + temple tufts (Yuno, William, Salim, Rill, Kaiser)
    addBlockLock(0.28, 0.14, 0.09, -0.12, 0.23, 0.28, 0.12, 0.18);
    addBlockLock(0.18, 0.12, 0.09, 0.17, 0.25, 0.27, 0.1, -0.2);
    addBlockLock(0.09, 0.22, 0.1, -0.27, 0.06, 0.16, 0, 0.06);
    addBlockLock(0.09, 0.22, 0.1, 0.27, 0.06, 0.16, 0, -0.06);
    if (spikyTufts) {
      addBlockLock(0.16, 0.18, 0.16, -0.1, 0.42, 0, 0, 0.22);
      addBlockLock(0.18, 0.2, 0.16, 0.08, 0.43, -0.02, -0.1, -0.18);
    }
  } else if (style === 'long') {
    // Long blocky flowing back curtain (pivoted with cloth physics) + front framing locks
    const backHairPivot = new THREE.Group();
    backHairPivot.position.set(0, 0.17, -0.28);
    backHairPivot.rotation.x = 0.08;
    hair.add(backHairPivot);
    addMeshPart(backHairPivot, new THREE.BoxGeometry(0.58, 0.62, 0.12), hairMat, 0, -0.31, 0, castShadow);
    if (clothTargetRoot) {
      registerClothNode(clothTargetRoot, backHairPivot, {
        stiffness: 22,
        damping: 4.4,
        windAmp: 0.048,
        windFreq: 1.9,
        inertiaX: 0.095,
        inertiaZ: 0.065,
        minRx: -0.03,
        maxRx: 0.72,
        minRz: -0.22,
        maxRz: 0.22,
        legMode: 'back',
      });
    }
    addBlockLock(0.1, 0.42, 0.12, -0.26, -0.02, 0.14, 0, 0.05);
    addBlockLock(0.1, 0.42, 0.12, 0.26, -0.02, 0.14, 0, -0.05);
    addBlockLock(0.36, 0.12, 0.09, 0, 0.25, 0.28, 0.1, 0);
  } else if (style === 'twintails') {
    // Noelle Silva's iconic twin-tails with dark violet ribbon ties + cloth-physics lower locks
    addBlockLock(0.38, 0.13, 0.09, 0, 0.25, 0.28, 0.12, 0);
    addBlockLock(0.11, 0.44, 0.11, -0.27, -0.02, 0.12, 0, 0.06);
    addBlockLock(0.11, 0.44, 0.11, 0.27, -0.02, 0.12, 0, -0.06);
    const ribbonMat = mat(0x5a2d7c, 0.6, 0.1);
    ([-1, 1] as const).forEach((side) => {
      addMeshPart(hair, new THREE.BoxGeometry(0.15, 0.14, 0.15), ribbonMat, side * 0.36, 0.24, -0.1, false);
      const tUpper = addBlockLock(0.17, 0.34, 0.17, side * 0.43, 0.08, -0.12, 0.12, -side * 0.24);
      tUpper.rotation.z = -side * 0.28;
      const lowerPivot = new THREE.Group();
      lowerPivot.position.set(side * 0.48, -0.03, -0.15);
      lowerPivot.rotation.set(0.16, 0, -side * 0.12);
      hair.add(lowerPivot);
      addMeshPart(lowerPivot, new THREE.BoxGeometry(0.14, 0.42, 0.14), hairMat, 0, -0.21, 0, castShadow);
      if (clothTargetRoot) {
        registerClothNode(clothTargetRoot, lowerPivot, {
          stiffness: 18,
          damping: 3.9,
          windAmp: 0.072,
          windFreq: 2.35,
          inertiaX: 0.125,
          inertiaZ: 0.105,
          minRx: -0.15,
          maxRx: 0.78,
          minRz: side < 0 ? -0.52 : -0.14,
          maxRz: side < 0 ? 0.14 : 0.52,
        });
      }
    });
  } else if (style === 'pompadour') {
    // Bold curved pompadour crest (Sekke / Magna Swing)
    const pomp = addBlockLock(0.26, 0.28, 0.48, 0, 0.42, 0.15, -0.18, 0);
    pomp.rotation.x = -0.2;
    addBlockLock(0.22, 0.22, 0.26, 0, 0.45, 0.38, -0.36, 0);
  }
}

/**
 * Attaches heavy multi-link captivity chains + floor anchor shackles to Yuno's rig
 * so he looks unmistakably bound on his knees in Chapter 1.
 */
export function buildYunoCaptivityProps(yunoRig: CharacterRig): {
  bodyChains: THREE.Group;
  anchorChains: THREE.Group;
} {
  const chainMat = new THREE.MeshStandardMaterial({
    color: 0x7c8492,
    roughness: 0.32,
    metalness: 0.78,
  });
  const stakeMat = new THREE.MeshStandardMaterial({
    color: 0x3b3f48,
    roughness: 0.45,
    metalness: 0.7,
  });
  const linkGeo = new THREE.TorusGeometry(0.056, 0.02, 7, 12);

  const _X = new THREE.Vector3(1, 0, 0);
  const _dir = new THREE.Vector3();
  const _q1 = new THREE.Quaternion();
  const _q2 = new THREE.Quaternion();

  const placeStrand = (
    parent: THREE.Object3D,
    count: number,
    fn: (u: number) => THREE.Vector3,
    scale = 1,
  ) => {
    for (let i = 0; i < count; i++) {
      const u = i / Math.max(1, count - 1);
      const p = fn(u);
      const p2 = fn(Math.min(1, u + 0.5 / count));
      _dir.copy(p2).sub(p);
      if (_dir.lengthSq() < 1e-6) _dir.set(0, 0, 1);
      _dir.normalize();
      _q1.setFromUnitVectors(_X, _dir);
      _q2.setFromAxisAngle(_dir, i % 2 ? Math.PI / 2 : 0);

      const m = new THREE.Mesh(linkGeo, chainMat);
      m.position.copy(p);
      m.quaternion.copy(_q2.multiply(_q1));
      m.scale.set(1.45 * scale, scale, scale);
      m.castShadow = true;
      m.userData.keepVrmProp = true;
      parent.add(m);
    }
  };

  // Helical coils around torso + wrist shackles behind back (attached to hips)
  const bodyChains = new THREE.Group();
  yunoRig.hips.add(bodyChains);
  placeStrand(bodyChains, 72, (u) => {
    const th = u * 3.8 * Math.PI * 2 + 0.4;
    return new THREE.Vector3(Math.cos(th) * 0.46, 0.08 + u * 0.78, Math.sin(th) * 0.28);
  });
  placeStrand(
    bodyChains,
    10,
    (u) => new THREE.Vector3(THREE.MathUtils.lerp(-0.22, 0.22, u), 0.34 - Math.sin(Math.PI * u) * 0.05, -0.32),
    0.85,
  );

  // Taut diagonal anchor chains bolted to heavy floor stakes
  const anchorChains = new THREE.Group();
  yunoRig.root.add(anchorChains);
  [-1, 1].forEach((s) => {
    placeStrand(anchorChains, 20, (u) => {
      const sag = Math.sin(Math.PI * u) * 0.14;
      return new THREE.Vector3(
        THREE.MathUtils.lerp(s * 0.44, s * 1.48, u),
        THREE.MathUtils.lerp(0.92, 0.14, u) - sag,
        THREE.MathUtils.lerp(-0.08, -0.62, u),
      );
    });
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.38, 8), stakeMat);
    stake.name = 'captiveProp';
    stake.userData.keepVrmProp = true;
    stake.position.set(s * 1.48, 0.16, -0.62);
    stake.rotation.z = s * 0.22;
    stake.castShadow = true;
    anchorChains.add(stake);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 12), chainMat);
    ring.userData.keepVrmProp = true;
    ring.position.set(s * 1.48, 0.14, -0.62);
    ring.rotation.y = Math.PI / 2;
    anchorChains.add(ring);
  });

  return { bodyChains, anchorChains };
}

function isDescendantOf(obj: THREE.Object3D | null, ancestor: THREE.Object3D): boolean {
  for (let o: THREE.Object3D | null = obj; o; o = o.parent) {
    if (o === ancestor) return true;
  }
  return false;
}

export type VrmUpdater = () => void;

/**
 * Loads Asta or Yuno's VRoid VRM model (/models/asta.vrm or /models/yuno.vrm)
 * and binds its skeleton to the existing CharacterRig joints.
 */
export function loadVRMCharacter(
  rig: CharacterRig,
  url: string,
  opts: {
    attachSword?: boolean;
    swordAntiAura?: THREE.Mesh;
    castShadow: boolean;
    onLoaded?: () => void;
  },
): Promise<VrmUpdater | null> {
  const loader = new GLTFLoader();
  return new Promise((resolve) => {
    loader.load(
      url,
      (gltf) => {
        try {
          const sc0 = gltf.scene;
          const byName: Record<string, THREE.Object3D> = {};
          sc0.traverse((o) => {
            if (o.name) byName[o.name] = o;
          });

          const container = new THREE.Group();
          container.add(sc0);
          rig.root.add(container);

          rig.root.updateMatrixWorld(true);
          const Lw = new THREE.Vector3();
          const Rw = new THREE.Vector3();
          byName.J_Bip_L_UpperArm?.getWorldPosition(Lw);
          byName.J_Bip_R_UpperArm?.getWorldPosition(Rw);
          rig.root.worldToLocal(Lw);
          rig.root.worldToLocal(Rw);
          if (Lw.x < Rw.x) {
            sc0.rotation.y = Math.PI;
          }

          sc0.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (!mesh.isMesh) return;
            mesh.frustumCulled = false;
            mesh.castShadow = opts.castShadow;
            mesh.receiveShadow = true;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            const converted = mats.map((m) => {
              const std = m as THREE.MeshStandardMaterial;
              if (std.map) {
                std.map.colorSpace = THREE.SRGBColorSpace;
                std.map.needsUpdate = true;
              }
              return new THREE.MeshStandardMaterial({
                map: std.map || null,
                color: 0xffffff,
                roughness: 0.78,
                metalness: 0.02,
                emissiveMap: std.map || null,
                emissive: new THREE.Color(0xffffff),
                emissiveIntensity: 0.24,
                transparent: std.transparent,
                alphaTest: std.alphaTest,
                opacity: std.opacity,
                side: THREE.DoubleSide,
              });
            });
            mesh.material = Array.isArray(mesh.material) ? converted : converted[0];
          });

          container.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(sc0);
          const h = Math.max(0.5, box.max.y - box.min.y);
          // Use fixed standing height (2.38) so async load during kneel/action never shrinks Yuno or Asta
          const targetH = 2.38;
          const k = targetH / h;
          sc0.position.y = -box.min.y;
          container.scale.setScalar(k);
          rig.root.updateMatrixWorld(true);

          const q = new THREE.Quaternion();
          const q2 = new THREE.Quaternion();
          const qOut = new THREE.Quaternion();
          const pw = new THREE.Quaternion();
          const rw = new THREE.Quaternion();
          const rwI = new THREE.Quaternion();

          const setWorldQuat = (bone: THREE.Object3D, qw: THREE.Quaternion) => {
            if (!bone.parent) return;
            bone.parent.getWorldQuaternion(pw);
            bone.quaternion.copy(pw.invert().multiply(qw));
            bone.updateMatrixWorld(true);
          };

          const vA = new THREE.Vector3();
          const vB = new THREE.Vector3();
          (['L', 'R'] as const).forEach((sideKey) => {
            const u = byName[`J_Bip_${sideKey}_UpperArm`];
            const l = byName[`J_Bip_${sideKey}_LowerArm`];
            if (!u || !l) return;
            u.getWorldPosition(vA);
            l.getWorldPosition(vB);
            const d = vB.sub(vA).normalize();
            const target = new THREE.Vector3(Math.sign(d.x) * 0.18, -1, 0).normalize();
            u.getWorldQuaternion(q);
            setWorldQuat(u, new THREE.Quaternion().setFromUnitVectors(d, target).multiply(q));
          });

          const checkSide = (joint: THREE.Object3D, expected: 'L' | 'R') => {
            const v = new THREE.Vector3();
            joint.getWorldPosition(v);
            rig.root.worldToLocal(v);
            return v.x > 0 ? expected === 'L' : expected === 'R';
          };

          const boneMap: Array<[string, THREE.Object3D]> = [
            ['C_Hips', rig.hips],
            ['L_UpperLeg', checkSide(rig.legL, 'L') ? rig.legL : rig.legR],
            ['R_UpperLeg', checkSide(rig.legL, 'R') ? rig.legL : rig.legR],
            ['L_LowerLeg', checkSide(rig.sL, 'L') ? rig.sL : rig.sR],
            ['R_LowerLeg', checkSide(rig.sL, 'R') ? rig.sL : rig.sR],
            ['L_UpperArm', checkSide(rig.armL, 'L') ? rig.armL : rig.armR],
            ['R_UpperArm', checkSide(rig.armL, 'R') ? rig.armL : rig.armR],
            ['L_LowerArm', checkSide(rig.fL, 'L') ? rig.fL : rig.fR],
            ['R_LowerArm', checkSide(rig.fL, 'R') ? rig.fL : rig.fR],
            ['C_Head', rig.head],
          ];

          rig.root.getWorldQuaternion(rw);
          rwI.copy(rw).invert();
          const restOffsets = boneMap.map(([name]) => {
            const bone = byName[`J_Bip_${name}`];
            if (!bone) return new THREE.Quaternion();
            bone.getWorldQuaternion(q);
            return rwI.clone().multiply(q);
          });

          const hipBone = byName.J_Bip_C_Hips;
          const baseHipY = hipBone ? hipBone.position.y : 1;
          const rigHipY = 0.98;

          // Hide proxy body meshes on Asta/Yuno, preserving blob shadow, sword, and tagged props
          rig.root.traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            const keep =
              Boolean(m.userData?.blob) ||
              Boolean(m.userData?.keepVrmProp) ||
              isDescendantOf(m, container) ||
              isDescendantOf(m, rig.sw) ||
              m.name === 'captiveProp';
            if (!keep) m.visible = false;
          });

          container.updateMatrixWorld(true);

          const AX = {
            x: new THREE.Vector3(1, 0, 0),
            y: new THREE.Vector3(0, 1, 0),
            z: new THREE.Vector3(0, 0, 1),
          };
          const curlFingers = (sd: 'L' | 'R', amt: number) => {
            const hand = byName[`J_Bip_${sd}_Hand`];
            if (!hand) return;
            const hp = new THREE.Vector3();
            const tp = new THREE.Vector3();
            hand.getWorldPosition(hp);
            (['Index', 'Middle', 'Ring', 'Little', 'Thumb'] as const).forEach((finger) => {
              const bs = [1, 2, 3].map((idx) => byName[`J_Bip_${sd}_${finger}${idx}`]).filter(Boolean);
              if (bs.length < 2) return;
              const tip = bs[bs.length - 1];
              let best: ['x' | 'y' | 'z', number] = ['z', 1];
              let bestDist = 1e9;
              (['x', 'y', 'z'] as const).forEach((ax) => {
                [1, -1].forEach((sg) => {
                  const q0 = bs[0].quaternion.clone();
                  bs[0].rotateOnAxis(AX[ax], sg);
                  bs[0].updateMatrixWorld(true);
                  tip.getWorldPosition(tp);
                  const d = tp.distanceTo(hp);
                  if (d < bestDist) {
                    bestDist = d;
                    best = [ax, sg];
                  }
                  bs[0].quaternion.copy(q0);
                  bs[0].updateMatrixWorld(true);
                });
              });
              bs.forEach((b, idx) => {
                const scale = finger === 'Thumb' ? 0.6 : [1, 1.15, 0.9][idx] || 1;
                b.rotateOnAxis(AX[best[0]], best[1] * amt * scale);
              });
              bs[0].updateMatrixWorld(true);
            });
          };

          if (opts.attachSword) {
            const joint = isDescendantOf(rig.sw, rig.fR) ? rig.fR : rig.fL;
            const sd = checkSide(joint, 'L') ? 'L' : 'R';
            const od = sd === 'L' ? 'R' : 'L';
            const hand = byName[`J_Bip_${sd}_Hand`];
            const lowerArm = byName[`J_Bip_${sd}_LowerArm`];
            curlFingers(sd, 1.15);
            curlFingers(od, 0.5);
            container.updateMatrixWorld(true);
            if (hand && lowerArm) {
              const hp = new THREE.Vector3();
              const lp = new THREE.Vector3();
              hand.getWorldPosition(hp);
              lowerArm.getWorldPosition(lp);
              const dir = hp.clone().sub(lp).normalize();
              const gp = hp.clone().addScaledVector(dir, 0.05);
              hand.getWorldQuaternion(q);
              const hr = rwI.clone().multiply(q);
              const sq = hr.clone().invert().multiply(rig.sw.quaternion.clone());
              hand.add(rig.sw);
              rig.sw.scale.setScalar(1 / k);
              rig.sw.quaternion.copy(sq);
              const off = new THREE.Vector3(0, 0.14, 0).applyQuaternion(sq).multiplyScalar(1 / k);
              rig.sw.position.copy(hand.worldToLocal(gp.clone())).sub(off);
            }
          }

          const smoothed: Array<THREE.Quaternion | null> = boneMap.map(() => null);
          const updater: VrmUpdater = () => {
            rig.root.getWorldQuaternion(rw);
            rwI.copy(rw).invert();
            if (hipBone) {
              hipBone.position.y += (baseHipY + (rig.hips.position.y - rigHipY) / k - hipBone.position.y) * 0.55;
            }
            for (let idx = 0; idx < boneMap.length; idx++) {
              const [name, joint] = boneMap[idx];
              const targetBone = byName[`J_Bip_${name}`];
              if (!targetBone) continue;
              joint.getWorldQuaternion(q);
              q2.copy(rwI).multiply(q).multiply(restOffsets[idx]);
              if (!smoothed[idx]) {
                smoothed[idx] = q2.clone();
              } else {
                smoothed[idx]!.slerp(q2, 0.55);
              }
              qOut.copy(rw).multiply(smoothed[idx]!);
              setWorldQuat(targetBone, qOut);
            }
          };

          opts.onLoaded?.();
          resolve(updater);
        } catch (err) {
          console.warn('VRM setup failed', err);
          resolve(null);
        }
      },
      undefined,
      (err) => {
        console.warn('VRM load failed', err);
        resolve(null);
      },
    );
  });
}

/**
 * Builds a stylized Anti-Bird (including Nero with signature red crest/tail).
 */
export function buildAntiBird(isNero = false): {
  group: THREE.Group;
  wingL: THREE.Mesh;
  wingR: THREE.Mesh;
} {
  const group = new THREE.Group();
  const bodyMat = mat(0x161722, 0.72, 0.08);
  const wingMat = mat(0x232535, 0.75, 0.06);
  const beakMat = mat(0xd8a24a, 0.5, 0.15);
  const eyeMat = new THREE.MeshBasicMaterial({ color: isNero ? 0xf54e5e : 0xf4df8c });
  const tailMat = mat(isNero ? 0xc22a3e : 0x161722, 0.7, 0.1);

  addMeshPart(group, new THREE.SphereGeometry(0.125, 10, 8), bodyMat, 0, 0, 0, false);
  const beak = addMeshPart(group, new THREE.ConeGeometry(0.036, 0.1, 6), beakMat, 0, -0.02, 0.14, false);
  beak.rotation.x = Math.PI / 2;
  addMeshPart(group, new THREE.SphereGeometry(0.022, 6, 5), eyeMat, -0.06, 0.03, 0.1, false);
  addMeshPart(group, new THREE.SphereGeometry(0.022, 6, 5), eyeMat, 0.06, 0.03, 0.1, false);
  addMeshPart(group, new THREE.BoxGeometry(0.11, 0.05, 0.16), tailMat, 0, 0.02, -0.15, false);

  if (isNero) {
    const c1 = addMeshPart(group, new THREE.ConeGeometry(0.028, 0.14, 5), tailMat, -0.04, 0.15, -0.02, false);
    c1.rotation.z = 0.28;
    const c2 = addMeshPart(group, new THREE.ConeGeometry(0.028, 0.14, 5), tailMat, 0.04, 0.15, -0.02, false);
    c2.rotation.z = -0.28;
  }

  const wingL = addMeshPart(group, new THREE.BoxGeometry(0.18, 0.032, 0.13), wingMat, -0.17, 0.02, 0, false);
  const wingR = addMeshPart(group, new THREE.BoxGeometry(0.18, 0.032, 0.13), wingMat, 0.17, 0.02, 0, false);
  return { group, wingL, wingR };
}

/**
 * Builds a true heart-lobed 3, 4, or 5-leaf Clover crest for Grimoire covers.
 */
export function buildSculptedCloverEmblem(
  leaves: number,
  color: number,
  accentColor?: number,
): THREE.Group {
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0);
  leafShape.bezierCurveTo(-0.045, 0.075, -0.24, 0.13, -0.2, 0.28);
  leafShape.bezierCurveTo(-0.17, 0.39, -0.035, 0.37, 0, 0.28);
  leafShape.bezierCurveTo(0.035, 0.37, 0.17, 0.39, 0.2, 0.28);
  leafShape.bezierCurveTo(0.24, 0.13, 0.045, 0.075, 0, 0);

  const geo = new THREE.ShapeGeometry(leafShape, 12);
  const g = new THREE.Group();
  const frontMat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  const rimMat = accentColor
    ? new THREE.MeshBasicMaterial({ color: accentColor, side: THREE.DoubleSide })
    : null;

  for (let i = 0; i < leaves; i++) {
    const holder = new THREE.Group();
    holder.rotation.z = (i / leaves) * Math.PI * 2;
    if (rimMat) {
      const rim = new THREE.Mesh(geo, rimMat);
      rim.position.set(0, 0.045, -0.002);
      rim.scale.set(1.12, 1.24, 1);
      holder.add(rim);
    }
    const leaf = new THREE.Mesh(geo, frontMat);
    leaf.position.set(0, 0.075, 0.002);
    leaf.scale.set(0.9, 1.0, 1);
    holder.add(leaf);
    g.add(holder);
  }
  return g;
}

export interface AnimeGrimoireHandles {
  group: THREE.Group;
  pv: THREE.Group;
  bk: THREE.Group;
  pl: THREE.Sprite;
  innerSigil: THREE.Mesh;
}

/**
 * Remade Grimoire Builder: ribbed leather spine, beveled covers with metallic corner filigree
 * & cover border frame, textured parchment pages, sculpted 3/4/5-leaf Clover crest,
 * hinged front cover for spell-casting V-poses, and inner arcane sigil ring.
 */
export function buildAnimeGrimoire(opts: {
  coverColor: number;
  coverMap?: THREE.Texture;
  backCoverMap?: THREE.Texture;
  hideTrimFrame?: boolean;
  hideEmblems?: boolean;
  cloverLeaves: number;
  emblemColor: number;
  emblemRimColor?: number;
  metalColor?: number;
  sigilVariant?: MagicSigilVariant;
  sigilStroke?: string;
  sigilInner?: string;
  glowColor?: string;
  scale?: number;
}): AnimeGrimoireHandles {
  const g = new THREE.Group();
  const bk = new THREE.Group();
  g.add(bk);

  const hasFrontMap = Boolean(opts.coverMap);
  const hasBackMap = Boolean(opts.backCoverMap);
  const useWeatheredLeather = hasBackMap || (hasFrontMap && Boolean(opts.hideEmblems));

  const coverMat = new THREE.MeshStandardMaterial({
    map: opts.coverMap ?? null,
    color: hasFrontMap ? 0xffffff : opts.coverColor,
    roughness: hasFrontMap ? 0.72 : 0.56,
    metalness: hasFrontMap ? 0.08 : 0.16,
  });
  const backCoverMat = hasBackMap
    ? new THREE.MeshStandardMaterial({
        map: opts.backCoverMap,
        color: 0xffffff,
        roughness: 0.72,
        metalness: 0.08,
      })
    : coverMat;
  const leatherEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x261d18,
    roughness: 0.78,
    metalness: 0.08,
  });
  const spineMat = new THREE.MeshStandardMaterial({
    map: useWeatheredLeather ? null : (opts.coverMap ?? null),
    color: useWeatheredLeather
      ? 0x241b16
      : hasFrontMap
        ? 0x5c181d
        : new THREE.Color(opts.coverColor).multiplyScalar(0.55),
    roughness: 0.76,
    metalness: 0.08,
  });
  const metalCol = opts.metalColor ?? 0xd8b85c;
  const trimMat = new THREE.MeshStandardMaterial({
    color: metalCol,
    roughness: 0.3,
    metalness: 0.82,
  });

  const pageTex = createGrimoirePageTexture(4, hexStr(opts.emblemColor));
  const pageMat = new THREE.MeshStandardMaterial({
    map: pageTex,
    color: 0xffffff,
    roughness: 0.88,
    metalness: 0.02,
  });

  // Back cover + parchment block + ribbed rounded spine
  const backC = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 1.28, 0.065),
    useWeatheredLeather
      ? [leatherEdgeMat, leatherEdgeMat, leatherEdgeMat, leatherEdgeMat, leatherEdgeMat, backCoverMat]
      : backCoverMat,
  );
  backC.position.z = -0.07;
  bk.add(backC);

  const pages = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.1), pageMat);
  pages.position.set(0.02, 0, 0.012);
  bk.add(pages);

  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 12), spineMat);
  spine.position.set(-0.48, 0, 0.015);
  bk.add(spine);

  // Raised gold/bronze spine binding ribs (omitted on weathered Five-Leaf Grimoire)
  if (!opts.hideTrimFrame) {
    [-0.45, -0.22, 0.22, 0.45].forEach((ry) => {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.016, 6, 12), trimMat);
      rib.position.set(-0.48, ry, 0.015);
      rib.rotation.x = Math.PI / 2;
      bk.add(rib);
    });
  }

  // Front hinged cover
  const pv = new THREE.Group();
  pv.position.set(-0.48, 0, 0.095);
  bk.add(pv);

  const frontC = new THREE.Mesh(
    new THREE.BoxGeometry(0.98, 1.28, 0.06),
    useWeatheredLeather
      ? [leatherEdgeMat, leatherEdgeMat, leatherEdgeMat, leatherEdgeMat, coverMat, leatherEdgeMat]
      : coverMat,
  );
  frontC.position.x = 0.48;
  pv.add(frontC);

  const frontP = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.2, 0.025), pageMat);
  frontP.position.set(0.48, 0, -0.042);
  pv.add(frontP);

  // Metallic corner filigree brackets + cover border frame on front cover
  if (!opts.hideTrimFrame) {
    [
      [0.14, 0.56],
      [0.88, 0.56],
      [0.14, -0.56],
      [0.88, -0.56],
    ].forEach(([cx, cy]) => {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.072), trimMat);
      bracket.position.set(cx, cy, 0.002);
      pv.add(bracket);
    });
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.024, 0.068), trimMat);
    frameTop.position.set(0.51, 0.56, 0.004);
    pv.add(frameTop);
    const frameBot = frameTop.clone();
    frameBot.position.y = -0.56;
    pv.add(frameBot);
    const frameOuter = new THREE.Mesh(new THREE.BoxGeometry(0.024, 1.12, 0.068), trimMat);
    frameOuter.position.set(0.89, 0, 0.004);
    pv.add(frameOuter);
  }

  // Sculpted Clover emblems centered on both front & back covers (skipped when artwork already includes embossed emblems)
  if (!opts.hideEmblems) {
    const frontClover = buildSculptedCloverEmblem(opts.cloverLeaves, opts.emblemColor, opts.emblemRimColor);
    frontClover.scale.setScalar(opts.hideTrimFrame ? 0.78 : 0.68);
    frontClover.position.set(0.48, 0, 0.042);
    pv.add(frontClover);

    const backClover = buildSculptedCloverEmblem(opts.cloverLeaves, opts.emblemColor, opts.emblemRimColor);
    backClover.scale.setScalar(opts.hideTrimFrame ? 0.78 : 0.68);
    backClover.rotation.y = Math.PI;
    backClover.position.set(0, 0, -0.112);
    bk.add(backClover);
  }

  // Inner projected arcane sigil disc (visible when book opens while casting!)
  const sigilTex = createMagicCircleTexture(
    opts.sigilStroke ?? '#ffd166',
    opts.sigilInner ?? '#fff2b0',
    opts.sigilVariant ?? 'wind',
    4,
  );
  const innerSigil = new THREE.Mesh(
    new THREE.CircleGeometry(0.72, 32),
    new THREE.MeshBasicMaterial({
      map: sigilTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  innerSigil.position.set(0.05, 0, 0.14);
  bk.add(innerSigil);

  const pl = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: createRadialGlowTexture(opts.glowColor ?? 'rgba(255, 225, 145, 0.85)'),
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  );
  pl.scale.set(0.01, 0.01, 1);
  pl.position.z = 0.24;
  g.add(pl);

  if (opts.scale && opts.scale !== 1) {
    g.scale.setScalar(opts.scale);
  }
  g.userData = { pv, bk, pl, innerSigil };
  return { group: g, pv, bk, pl, innerSigil };
}

/**
 * Convenience wrapper for floating ceremony grimoires (Chapter 1 Grimoire Tower).
 */
export function buildCeremonyGrimoire(
  coverColor: number,
  cloverLeaves: number,
  emblemColor: number,
): THREE.Group {
  return buildAnimeGrimoire({
    coverColor,
    cloverLeaves,
    emblemColor,
    metalColor: emblemColor,
    scale: 0.62,
  }).group;
}

/**
 * Builds the iconic Black Bulls Squad asymmetric shoulder mantle awarded to Asta by Captain Yami,
 * closely matching the front/back turnaround: sweeping curved charcoal-brown mantle, gold bottom trim,
 * diagonal front drape fastened at character-right collarbone by a square gold clasp, and crisp
 * gold Black Bulls bull-skull crests on both front chest and back.
 */
export function buildBlackBullsCloak(anisotropy = 4, clothTargetRoot?: THREE.Object3D): THREE.Group {
  const cloak = new THREE.Group();
  const cloth = mat(0x282424, 0.86, 0.05, true);
  const gold = mat(0xd8b45c, 0.32, 0.76, true);
  const darkTrim = mat(0x1b1715, 0.88, 0.04);

  const crestTex = createBlackBullsCrestTexture(anisotropy);
  const crestMat = new THREE.MeshStandardMaterial({
    map: crestTex,
    transparent: true,
    alphaTest: 0.12,
    roughness: 0.42,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });

  // Back shoulder-pivoted mantle flaring gently outward away from the jacket
  const backPivot = new THREE.Group();
  backPivot.position.set(0, 0.76, -0.258);
  backPivot.rotation.x = 0.09;
  cloak.add(backPivot);

  const backShape = new THREE.Shape();
  backShape.moveTo(-0.34, 0);
  backShape.lineTo(0.34, 0);
  backShape.quadraticCurveTo(0.54, -0.2, 0.62, -0.48);
  backShape.quadraticCurveTo(0.0, -0.58, -0.62, -0.48);
  backShape.quadraticCurveTo(-0.54, -0.2, -0.34, 0);
  backShape.closePath();

  const backGeo = new THREE.ExtrudeGeometry(backShape, {
    depth: 0.06,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.01,
    bevelSegments: 2,
  });
  addMeshPart(backPivot, backGeo, cloth, 0, 0, 0, true);

  // Gold curved bottom hem trim wrapping cleanly across both faces of the back cape
  const backTrim = new THREE.Shape();
  backTrim.moveTo(-0.62, -0.45);
  backTrim.quadraticCurveTo(0.0, -0.55, 0.62, -0.45);
  backTrim.lineTo(0.62, -0.505);
  backTrim.quadraticCurveTo(0.0, -0.605, -0.62, -0.505);
  backTrim.closePath();
  addMeshPart(
    backPivot,
    new THREE.ExtrudeGeometry(backTrim, { depth: 0.092, bevelEnabled: false }),
    gold,
    0,
    0,
    -0.016,
    false,
  );

  // Prominent Black Bulls skull crest seated cleanly proud of the outer -Z face
  const backCrest = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), crestMat);
  backCrest.position.set(0, -0.28, -0.022);
  backCrest.rotation.y = Math.PI;
  backPivot.add(backCrest);

  // Curved shoulder yokes wrapping smoothly across left and right shoulders
  ([-1, 1] as const).forEach((s) => {
    const sh = addMeshPart(cloak, new THREE.BoxGeometry(0.32, 0.12, 0.49), cloth, s * 0.28, 0.725, -0.015, true);
    sh.rotation.z = -s * 0.28;
    const shGold = addMeshPart(cloak, new THREE.BoxGeometry(0.06, 0.055, 0.498), gold, s * 0.43, 0.665, -0.015, false);
    shGold.rotation.z = -s * 0.28;
  });

  // Front shoulder-pivoted asymmetric diagonal mantle: high on viewer-left (-X), deep on viewer-right (+X)
  const frontPivot = new THREE.Group();
  frontPivot.position.set(0, 0.76, 0.186);
  frontPivot.rotation.x = -0.06;
  cloak.add(frontPivot);

  const frontShape = new THREE.Shape();
  frontShape.moveTo(-0.34, 0);
  frontShape.lineTo(-0.08, -0.04);
  frontShape.lineTo(0.08, -0.08);
  frontShape.lineTo(0.34, 0);
  frontShape.quadraticCurveTo(0.54, -0.2, 0.58, -0.42);
  frontShape.lineTo(0.05, -0.45);
  frontShape.lineTo(-0.22, -0.14);
  frontShape.lineTo(-0.56, -0.34);
  frontShape.quadraticCurveTo(-0.52, -0.14, -0.34, 0);
  frontShape.closePath();

  const frontGeo = new THREE.ExtrudeGeometry(frontShape, {
    depth: 0.055,
    bevelEnabled: true,
    bevelThickness: 0.01,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  addMeshPart(frontPivot, frontGeo, cloth, 0, 0, 0, true);

  // Gold diagonal border trim along the front asymmetric drape
  const fTrimPts: Array<[number, number]> = [
    [-0.56, -0.34],
    [-0.22, -0.14],
    [0.05, -0.45],
    [0.58, -0.42],
  ];
  const frontTrim = new THREE.Shape();
  frontTrim.moveTo(fTrimPts[0][0], fTrimPts[0][1] + 0.032);
  fTrimPts.slice(1).forEach(([tx, ty]) => frontTrim.lineTo(tx, ty + 0.032));
  for (let i = fTrimPts.length - 1; i >= 0; i--) {
    frontTrim.lineTo(fTrimPts[i][0], fTrimPts[i][1] - 0.018);
  }
  frontTrim.closePath();
  addMeshPart(
    frontPivot,
    new THREE.ExtrudeGeometry(frontTrim, { depth: 0.084, bevelEnabled: false }),
    gold,
    0,
    0,
    -0.014,
    false,
  );

  // Square gold clasp pin fastening the collar on viewer-left (-X)
  addMeshPart(frontPivot, new THREE.BoxGeometry(0.11, 0.11, 0.035), darkTrim, -0.18, -0.085, 0.068, false);
  addMeshPart(frontPivot, new THREE.BoxGeometry(0.085, 0.085, 0.042), gold, -0.18, -0.085, 0.072, false);

  // Small crisp gold Black Bulls skull crest seated cleanly proud of the outer +Z front face
  const frontCrest = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), crestMat);
  frontCrest.position.set(0.24, -0.25, 0.074);
  frontPivot.add(frontCrest);

  if (clothTargetRoot) {
    registerClothNode(clothTargetRoot, backPivot, {
      stiffness: 24,
      damping: 4.9,
      windAmp: 0.04,
      windFreq: 1.8,
      inertiaX: 0.095,
      inertiaZ: 0.055,
      minRx: -0.04,
      maxRx: 0.72,
      minRz: -0.2,
      maxRz: 0.2,
      legMode: 'back',
    });
    registerClothNode(clothTargetRoot, frontPivot, {
      stiffness: 32,
      damping: 5.8,
      windAmp: 0.024,
      windFreq: 1.95,
      inertiaX: 0.036,
      inertiaZ: 0.032,
      minRx: -0.32,
      maxRx: 0.03,
      minRz: -0.14,
      maxRz: 0.14,
    });
  }

  cloak.traverse((o) => {
    o.userData.keepVrmProp = true;
  });
  return cloak;
}
