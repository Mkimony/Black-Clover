import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  createDemonBladeTexture,
  createGrimoirePageTexture,
  createMagicCircleTexture,
  createRadialGlowTexture,
  createVoxelFaceTexture,
  MagicSigilVariant,
} from './textures';
import { CharacterRig } from './types';

export type VoxelHairStyle = 'spiky' | 'back' | 'side' | 'long' | 'pompadour' | 'none';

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
  hat?: 'witch' | 'mask' | 'veil' | 'priest';
  katana?: boolean;
  cigarette?: boolean;
  mustache?: boolean;
  broad?: boolean;
  headband?: { color: number; starColor: number };
  pendant?: number;
  spikyTufts?: boolean;
  scale?: number;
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

  // Blocky Minecraft-style pelvis + chest/tunic torso
  addMeshPart(hips, new THREE.BoxGeometry(0.54 * wMul, 0.2, 0.3), pantsMat, 0, 0.08, 0, castShadow);
  addMeshPart(hips, new THREE.BoxGeometry(0.56 * wMul, 0.58, 0.32), clothMat, 0, 0.47, 0, castShadow);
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

  // Coat skirt flaps (open at front +Z so legs move cleanly)
  if (spec.coat !== undefined) {
    addMeshPart(hips, new THREE.BoxGeometry(0.58 * wMul, 0.42, 0.06), coatMat, 0, -0.04, -0.155, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.06, 0.42, 0.32), coatMat, -0.275 * wMul, -0.04, 0, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.06, 0.42, 0.32), coatMat, 0.275 * wMul, -0.04, 0, castShadow);
  }

  // Blocky Magic Knight Squad Half-Cloak / Shoulder Mantle
  if (spec.cloak !== undefined) {
    const cloakMat = mat(spec.cloak, 0.85, 0.04, true);
    const trimMat = mat(spec.cloakTrim ?? 0xd8bf6a, 0.38, 0.54, true);
    addMeshPart(hips, new THREE.BoxGeometry(0.68 * wMul, 0.2, 0.38), cloakMat, 0, 0.69, -0.02, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.6 * wMul, 0.54, 0.08), cloakMat, 0, 0.36, -0.19, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.6 * wMul, 0.055, 0.09), trimMat, 0, 0.09, -0.19, false);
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

  // Iconic Minecraft Cube Head with crisp pixel-art face
  const head = new THREE.Group();
  head.position.set(0, 1.13, 0);
  hips.add(head);

  const faceTex = createVoxelFaceTexture(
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

  // Optional cigarette (Yami)
  if (spec.cigarette) {
    const cig = addMeshPart(head, new THREE.BoxGeometry(0.026, 0.026, 0.15), mat(0xf4f1ea, 0.9, 0), 0.07, -0.14, 0.34, false);
    cig.rotation.x = 0.15;
    addMeshPart(cig, new THREE.BoxGeometry(0.03, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: 0xff6228 }), 0, 0, 0.08, false);
  }

  // Layered blocky voxel hair
  const hair = new THREE.Group();
  head.add(hair);
  buildVoxelHair(hair, spec.hairStyle, hairMat, castShadow, spec.spikyTufts);

  // Asta's blocky headband wrap + crimson 4-point star + trailing cloth ties
  if (spec.headband) {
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

    const tieL = addMeshPart(head, new THREE.BoxGeometry(0.06, 0.22, 0.03), hbMat, -0.08, 0.08, -0.31, false);
    tieL.rotation.set(0.32, 0, 0.22);
    const tieR = addMeshPart(head, new THREE.BoxGeometry(0.06, 0.22, 0.03), hbMat, 0.08, 0.08, -0.31, false);
    tieR.rotation.set(0.32, 0, -0.22);
  }

  // Iconic blocky headgear (masks, witch hat, nun veil, priest collar)
  if (spec.hat === 'mask') {
    const maskMat = mat(0xd8d8e2, 0.28, 0.78, true);
    const goldMat = mat(0xe6be54, 0.25, 0.84);
    addMeshPart(head, new THREE.BoxGeometry(0.58, 0.26, 0.58), maskMat, 0, 0.16, 0.005, castShadow);
    addMeshPart(head, new THREE.BoxGeometry(0.08, 0.28, 0.04), goldMat, 0, 0.16, 0.305, false);
    addMeshPart(head, new THREE.BoxGeometry(0.11, 0.06, 0.03), mat(0x10121e), -0.14, 0.1, 0.3, false);
    addMeshPart(head, new THREE.BoxGeometry(0.11, 0.06, 0.03), mat(0x10121e), 0.14, 0.1, 0.3, false);
    [-1, 1].forEach((s) => {
      const wing = addMeshPart(head, new THREE.BoxGeometry(0.14, 0.22, 0.06), goldMat, s * 0.33, 0.26, 0.06, false);
      wing.rotation.z = -s * 0.38;
    });
  } else if (spec.hat === 'witch') {
    const hatMat = mat(0x4a2468, 0.78, 0.06, true);
    const bandMatHat = mat(0xf092b4, 0.65, 0.1);
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.32, 0);
    hatGroup.rotation.z = -0.08;
    addMeshPart(hatGroup, new THREE.BoxGeometry(0.96, 0.06, 0.96), hatMat, 0, 0, 0, castShadow);
    addMeshPart(hatGroup, new THREE.BoxGeometry(0.6, 0.14, 0.6), bandMatHat, 0, 0.09, 0, false);
    addMeshPart(hatGroup, new THREE.BoxGeometry(0.46, 0.24, 0.46), hatMat, 0, 0.28, -0.02, castShadow);
    const tip = addMeshPart(hatGroup, new THREE.BoxGeometry(0.24, 0.28, 0.24), hatMat, 0, 0.5, -0.06, castShadow);
    tip.rotation.x = -0.22;
    head.add(hatGroup);
  } else if (spec.hat === 'veil') {
    const veilMat = mat(0x191a24, 0.85, 0.04, true);
    const wimpleMat = mat(0xf3f1eb, 0.85, 0.02, true);
    addMeshPart(head, new THREE.BoxGeometry(0.59, 0.14, 0.59), wimpleMat, 0, 0.24, 0, false);
    addMeshPart(head, new THREE.BoxGeometry(0.62, 0.64, 0.12), veilMat, 0, 0.02, -0.28, castShadow);
    addMeshPart(head, new THREE.BoxGeometry(0.08, 0.52, 0.36), veilMat, -0.3, 0.04, -0.06, castShadow);
    addMeshPart(head, new THREE.BoxGeometry(0.08, 0.52, 0.36), veilMat, 0.3, 0.04, -0.06, castShadow);
    addMeshPart(hips, new THREE.BoxGeometry(0.58, 0.22, 0.35), wimpleMat, 0, 0.67, 0.005, false);
  } else if (spec.hat === 'priest') {
    addMeshPart(hips, new THREE.BoxGeometry(0.26, 0.1, 0.24), mat(0xf4f4f6, 0.85), 0, 0.78, 0.04, false);
  }

  // Blocky Minecraft Arms (pivoted at shoulder)
  const makeArm = (s: number): [THREE.Group, THREE.Group] => {
    const upper = new THREE.Group();
    upper.position.set(s * (0.4 * wMul), 0.68, 0);
    hips.add(upper);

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

  // Blocky Minecraft Legs & Boots
  const makeLeg = (s: number): [THREE.Group, THREE.Group] => {
    const thigh = new THREE.Group();
    thigh.position.set(s * (0.145 * wMul), -0.02, 0);
    hips.add(thigh);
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

function buildVoxelHair(
  hair: THREE.Group,
  style: VoxelHairStyle,
  hairMat: THREE.Material,
  castShadow: boolean,
  spikyTufts = false,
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
    // Long blocky flowing back curtain + front framing locks (Charlotte, Nozel, Dorothy)
    addBlockLock(0.58, 0.62, 0.12, 0, -0.14, -0.28, 0.08, 0);
    addBlockLock(0.1, 0.42, 0.12, -0.26, -0.02, 0.14, 0, 0.05);
    addBlockLock(0.1, 0.42, 0.12, 0.26, -0.02, 0.14, 0, -0.05);
    addBlockLock(0.36, 0.12, 0.09, 0, 0.25, 0.28, 0.1, 0);
  } else if (style === 'pompadour') {
    // Sekke's tall blocky curved bronze pompadour crest
    const pomp = addBlockLock(0.22, 0.24, 0.44, 0, 0.41, 0.14, -0.18, 0);
    pomp.rotation.x = -0.18;
    addBlockLock(0.18, 0.18, 0.22, 0, 0.42, 0.34, -0.35, 0);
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
  hideTrimFrame?: boolean;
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

  const coverMat = new THREE.MeshStandardMaterial({
    map: opts.coverMap ?? null,
    color: opts.coverMap ? 0xffffff : opts.coverColor,
    roughness: opts.coverMap ? 0.72 : 0.56,
    metalness: opts.coverMap ? 0.08 : 0.16,
  });
  const spineMat = new THREE.MeshStandardMaterial({
    map: opts.coverMap ?? null,
    color: opts.coverMap ? 0x5c181d : new THREE.Color(opts.coverColor).multiplyScalar(0.55),
    roughness: 0.7,
    metalness: 0.1,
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
  const backC = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.28, 0.065), coverMat);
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

  const frontC = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.28, 0.06), coverMat);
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

  // Sculpted Clover emblems centered on both front & back covers
  const frontClover = buildSculptedCloverEmblem(opts.cloverLeaves, opts.emblemColor, opts.emblemRimColor);
  frontClover.scale.setScalar(opts.hideTrimFrame ? 0.78 : 0.68);
  frontClover.position.set(0.48, 0, 0.042);
  pv.add(frontClover);

  const backClover = buildSculptedCloverEmblem(opts.cloverLeaves, opts.emblemColor, opts.emblemRimColor);
  backClover.scale.setScalar(opts.hideTrimFrame ? 0.78 : 0.68);
  backClover.rotation.y = Math.PI;
  backClover.position.set(0, 0, -0.112);
  bk.add(backClover);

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
 * Builds the iconic Black Bulls Squad robe mantle awarded to Asta by Captain Yami.
 */
export function buildBlackBullsCloak(): THREE.Group {
  const cloak = new THREE.Group();
  const cloth = mat(0x171620, 0.84, 0.06, true);
  const gold = mat(0xe3bd52, 0.28, 0.8);
  const red = mat(0xc42838, 0.72, 0.12);

  addMeshPart(cloak, new THREE.BoxGeometry(0.68, 0.2, 0.38), cloth, 0, 0.69, -0.02, true);
  addMeshPart(cloak, new THREE.BoxGeometry(0.6, 0.56, 0.08), cloth, 0, 0.35, -0.19, true);
  addMeshPart(cloak, new THREE.BoxGeometry(0.6, 0.055, 0.09), gold, 0, 0.07, -0.19, false);

  // Red Black Bulls crest patch on cape back + gold clasp on chest
  addMeshPart(cloak, new THREE.BoxGeometry(0.15, 0.15, 0.03), red, 0, 0.44, -0.23, false);
  addMeshPart(cloak, new THREE.BoxGeometry(0.32, 0.032, 0.025), gold, 0, 0.68, 0.182, false);

  cloak.traverse((o) => {
    o.userData.keepVrmProp = true;
  });
  return cloak;
}
