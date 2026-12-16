import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createVoxelFaceTexture } from './textures';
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

function mat(color: number, roughness = 0.78, metalness = 0.04, doubleSide = false): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
  });
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  material: THREE.Material | THREE.Material[],
  x = 0,
  y = 0,
  z = 0,
  castShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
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
 * Builds Asta's Demon-Slayer Sword as a multi-part composite group
 * with beveled dark-iron broadblade, fuller ridge, Anti-Magic aura edge, and bronze guard.
 */
export function buildDemonSlayerSword(castShadow = true): {
  sword: THREE.Group;
  antiAura: THREE.Mesh;
} {
  const sword = new THREE.Group();

  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.185, 0.28);
  bladeShape.lineTo(0.185, 1.72);
  bladeShape.lineTo(-0.185, 1.72);
  bladeShape.lineTo(-0.185, 0.28);
  bladeShape.closePath();

  const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.048,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  bladeGeo.translate(0, 0, -0.024);

  const ironMat = new THREE.MeshStandardMaterial({
    color: 0x181924,
    roughness: 0.34,
    metalness: 0.76,
  });
  const blade = new THREE.Mesh(bladeGeo, ironMat);
  blade.position.y = -1.78;
  blade.castShadow = castShadow;
  sword.add(blade);

  // Gleaming beveled cutting edge & fuller stripe
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0x3b3e50,
    roughness: 0.25,
    metalness: 0.86,
  });
  addBox(sword, 0.045, 1.56, 0.075, edgeMat, 0, -0.88, 0, false);

  // Anti-Magic crimson-black shimmer strip along the blade
  const auraMat = new THREE.MeshBasicMaterial({
    color: 0xff3b4e,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const antiAura = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 1.84), auraMat);
  antiAura.position.set(0, -0.92, 0.042);
  sword.add(antiAura);

  // Tarnished olive-bronze crossguard + winged tips
  const guardMat = new THREE.MeshStandardMaterial({
    color: 0x5d673d,
    roughness: 0.38,
    metalness: 0.68,
  });
  addBox(sword, 0.62, 0.1, 0.13, guardMat, 0, -0.06, 0, castShadow);
  [-0.31, 0.31].forEach((gx) => {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), guardMat);
    cap.position.set(gx, -0.06, 0);
    sword.add(cap);
  });

  // Wrapped leather grip + heavy pommel
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.044, 0.048, 0.42, 8),
    mat(0x3a2c1e, 0.86, 0.05),
  );
  grip.position.y = 0.18;
  sword.add(grip);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), guardMat);
  pommel.position.y = 0.42;
  sword.add(pommel);

  return { sword, antiAura };
}

/**
 * Builds a stylized Minecraft / Voxel-art articulated humanoid character
 * with expressive pixel-art eyes, layered hair, Magic Knight cloaks, and full limb hierarchy.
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
    new THREE.CircleGeometry(0.88, 20),
    new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }),
  );
  bs.rotation.x = -Math.PI / 2;
  bs.position.y = 0.025;
  bs.userData.blob = 1;
  root.add(bs);

  const skinMat = mat(spec.skin, 0.72, 0.02);
  const clothMat = mat(spec.cloth, 0.84, 0.04);
  const coatMat = mat(spec.coat ?? spec.cloth, 0.82, 0.05, true);
  const pantsMat = mat(spec.pants ?? 0x1f202c, 0.86, 0.03);
  const bootMat = mat(spec.boot ?? 0x14131a, 0.62, 0.12);
  const beltMat = mat(spec.belt ?? 0x523927, 0.56, 0.18);
  const metalMat = mat(0xd8bf6a, 0.28, 0.82);
  const hairMat = mat(spec.hair, 0.78, 0.04);
  const armMat = mat(spec.arm ?? spec.cloth, 0.82, 0.04);
  const bandMat = mat(spec.band ?? spec.cloth, 0.76, 0.08);
  const collarMat = mat(spec.collar ?? spec.cloth, 0.8, 0.04);

  const wMul = spec.broad ? 1.18 : 1.0;

  // Pelvis / Hips block
  addBox(hips, 0.48 * wMul, 0.22, 0.28, pantsMat, 0, 0.02, 0, castShadow);

  // Torso
  addBox(hips, 0.52 * wMul, 0.62, 0.29, clothMat, 0, 0.44, 0, castShadow);

  // Shirt V-collar detail on chest
  addBox(hips, 0.24 * wMul, 0.18, 0.305, collarMat, 0, 0.66, 0.005, false);

  // Yuno's iconic Four-Leaf Clover emerald necklace pendant
  if (spec.pendant !== undefined) {
    const cordMat = mat(0x523927, 0.7, 0.1);
    const goldMat = mat(0xe3bd52, 0.28, 0.8);
    const gemMat = new THREE.MeshStandardMaterial({
      color: spec.pendant,
      emissive: spec.pendant,
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.3,
    });
    addBox(hips, 0.18, 0.03, 0.31, cordMat, 0, 0.68, 0.008, false);
    addBox(hips, 0.09, 0.11, 0.03, goldMat, 0, 0.56, 0.155, false);
    addBox(hips, 0.055, 0.07, 0.04, gemMat, 0, 0.56, 0.16, false);
  }

  // Belt + gold buckle
  addBox(hips, 0.55 * wMul, 0.095, 0.32, beltMat, 0, 0.16, 0, castShadow);
  addBox(hips, 0.11, 0.1, 0.04, metalMat, 0, 0.16, 0.17, false);

  // Coat skirt flaps
  if (spec.coat !== undefined) {
    addBox(hips, 0.56 * wMul, 0.42, 0.06, coatMat, 0, -0.08, -0.14, castShadow);
    [-1, 1].forEach((s) => {
      addBox(hips, 0.12, 0.38, 0.28, coatMat, s * 0.24 * wMul, -0.06, 0, castShadow);
    });
  }

  // Magic Knight Squad Half-Cloak / Shoulder Mantle
  if (spec.cloak !== undefined) {
    const cloakMat = mat(spec.cloak, 0.86, 0.04, true);
    const trimMat = mat(spec.cloakTrim ?? 0xd8bf6a, 0.4, 0.5);
    addBox(hips, 0.58 * wMul, 0.16, 0.34, cloakMat, 0, 0.69, -0.02, castShadow);
    addBox(hips, 0.54 * wMul, 0.56, 0.07, cloakMat, 0, 0.39, -0.18, castShadow);
    addBox(hips, 0.55 * wMul, 0.05, 0.08, trimMat, 0, 0.12, -0.185, false);
    // Clasp cord across chest
    addBox(hips, 0.46 * wMul, 0.04, 0.04, trimMat, 0, 0.68, 0.16, false);
  }

  // Katana scabbard at hip (for Yami)
  if (spec.katana) {
    const scabbard = new THREE.Group();
    scabbard.position.set(-0.32 * wMul, 0.14, -0.02);
    scabbard.rotation.set(0.35, 0, 0.15);
    addBox(scabbard, 0.06, 0.07, 1.15, mat(0x161620, 0.4, 0.5), 0, 0, -0.25, castShadow);
    addBox(scabbard, 0.12, 0.12, 0.04, metalMat, 0, 0, 0.32, false);
    addBox(scabbard, 0.05, 0.055, 0.26, mat(0x4b1822, 0.8, 0.05), 0, 0, 0.46, false);
    hips.add(scabbard);
  }

  // Neck
  addBox(hips, 0.18, 0.14, 0.18, skinMat, 0, 0.8, 0, false);

  // Head with crisp Minecraft-style pixel-art face
  const head = new THREE.Group();
  head.position.set(0, 1.09, 0);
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
    roughness: 0.72,
    metalness: 0.02,
  });
  const headMats = [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat];
  addBox(head, 0.48, 0.48, 0.48, headMats, 0, 0, 0, castShadow);

  // Optional mustache (Kaiser)
  if (spec.mustache) {
    addBox(head, 0.26, 0.065, 0.06, hairMat, 0, -0.1, 0.25, false);
  }

  // Optional cigarette (Yami)
  if (spec.cigarette) {
    const cig = addBox(head, 0.035, 0.035, 0.16, mat(0xf4f1ea, 0.9, 0), 0.09, -0.13, 0.29, false);
    cig.rotation.x = 0.18;
    addBox(cig, 0.036, 0.036, 0.03, new THREE.MeshBasicMaterial({ color: 0xff6228 }), 0, 0, 0.08, false);
  }

  // Hair group (voxel layered locks)
  const hair = new THREE.Group();
  head.add(hair);
  buildVoxelHair(hair, spec.hairStyle, hairMat, castShadow, spec.spikyTufts);

  // Asta's iconic black headband with crimson 4-point star emblem & rear cloth ties
  if (spec.headband) {
    const hbMat = mat(spec.headband.color, 0.82, 0.06);
    const starMat = new THREE.MeshStandardMaterial({
      color: spec.headband.starColor,
      emissive: spec.headband.starColor,
      emissiveIntensity: 0.22,
      roughness: 0.45,
      metalness: 0.15,
    });
    addBox(head, 0.505, 0.095, 0.505, hbMat, 0, 0.14, 0, false);
    // Front crimson 4-point star
    addBox(head, 0.04, 0.11, 0.025, starMat, 0, 0.145, 0.258, false);
    addBox(head, 0.11, 0.04, 0.025, starMat, 0, 0.145, 0.258, false);
    // Dangling ties at the back (-Z)
    const tieL = addBox(head, 0.06, 0.22, 0.03, hbMat, -0.07, 0.02, -0.27, false);
    tieL.rotation.set(0.28, 0, 0.22);
    const tieR = addBox(head, 0.06, 0.22, 0.03, hbMat, 0.07, 0.02, -0.27, false);
    tieR.rotation.set(0.28, 0, -0.22);
  }

  // Iconic headgear (masks, witch hat, nun veil)
  if (spec.hat === 'mask') {
    // William Vangeance winged golden-silver mask
    const maskMat = mat(0xd8d8e2, 0.28, 0.78);
    const goldMat = mat(0xe6be54, 0.25, 0.84);
    addBox(head, 0.51, 0.28, 0.51, maskMat, 0, 0.11, 0.01, castShadow);
    addBox(head, 0.08, 0.3, 0.06, goldMat, 0, 0.11, 0.255, false);
    addBox(head, 0.14, 0.09, 0.04, mat(0x10121e), -0.12, 0.05, 0.26, false);
    addBox(head, 0.14, 0.09, 0.04, mat(0x10121e), 0.12, 0.05, 0.26, false);
    [-1, 1].forEach((s) => {
      const wing = addBox(head, 0.14, 0.22, 0.06, goldMat, s * 0.29, 0.18, 0.06, false);
      wing.rotation.z = -s * 0.35;
    });
  } else if (spec.hat === 'witch') {
    // Dorothy Unsworth wide-brim witch hat
    const hatMat = mat(0x4a2468, 0.8, 0.06);
    const bandMatHat = mat(0xf092b4, 0.65, 0.1);
    const hatGroup = new THREE.Group();
    hatGroup.position.set(0, 0.27, 0);
    hatGroup.rotation.z = -0.1;
    addBox(hatGroup, 0.86, 0.06, 0.86, hatMat, 0, 0, 0, castShadow);
    addBox(hatGroup, 0.44, 0.16, 0.44, bandMatHat, 0, 0.1, 0, false);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.52, 4), hatMat);
    cone.position.set(0, 0.42, 0);
    cone.rotation.y = Math.PI / 4;
    hatGroup.add(cone);
    head.add(hatGroup);
  } else if (spec.hat === 'veil') {
    // Sister Lily nun veil + white wimple
    const veilMat = mat(0x191a24, 0.85, 0.04, true);
    const wimpleMat = mat(0xf3f1eb, 0.85, 0.02);
    addBox(head, 0.54, 0.16, 0.54, wimpleMat, 0, 0.21, 0.01, false);
    addBox(head, 0.56, 0.56, 0.12, veilMat, 0, 0.02, -0.25, castShadow);
    addBox(head, 0.56, 0.12, 0.52, veilMat, 0, 0.26, -0.02, castShadow);
    addBox(hips, 0.48, 0.24, 0.31, wimpleMat, 0, 0.65, 0.01, false);
  } else if (spec.hat === 'priest') {
    // Father Orsi white priest collar
    addBox(hips, 0.22, 0.1, 0.32, mat(0xf4f4f6, 0.85), 0, 0.73, 0.01, false);
  }

  // Articulated Arms
  const makeArm = (s: number): [THREE.Group, THREE.Group] => {
    const upper = new THREE.Group();
    upper.position.set(s * (0.37 * wMul), 0.7, 0);
    hips.add(upper);
    addBox(upper, 0.2, 0.34, 0.2, armMat, 0, -0.15, 0, castShadow);
    if (spec.cloak !== undefined) {
      addBox(upper, 0.23, 0.14, 0.23, mat(spec.cloak, 0.82), 0, -0.03, 0, castShadow);
    }

    const fore = new THREE.Group();
    fore.position.set(0, -0.33, 0);
    upper.add(fore);
    addBox(fore, 0.18, 0.28, 0.18, armMat, 0, -0.14, 0, castShadow);
    addBox(fore, 0.195, 0.09, 0.195, bandMat, 0, -0.24, 0, false);
    addBox(fore, 0.16, 0.14, 0.15, skinMat, 0, -0.34, 0, castShadow);
    return [upper, fore];
  };

  // Articulated Legs
  const makeLeg = (s: number): [THREE.Group, THREE.Group] => {
    const thigh = new THREE.Group();
    thigh.position.set(s * (0.14 * wMul), -0.06, 0);
    hips.add(thigh);
    addBox(thigh, 0.22, 0.44, 0.22, pantsMat, 0, -0.22, 0, castShadow);

    const shin = new THREE.Group();
    shin.position.set(0, -0.44, 0);
    thigh.add(shin);
    addBox(shin, 0.2, 0.32, 0.2, pantsMat, 0, -0.16, 0, castShadow);
    addBox(shin, 0.22, 0.18, 0.22, bootMat, 0, -0.36, 0, castShadow);
    addBox(shin, 0.22, 0.11, 0.3, bootMat, 0, -0.42, 0.04, castShadow);
    return [thigh, shin];
  };

  const [armL, fL] = makeArm(-1);
  const [armR, fR] = makeArm(1);
  const [legL, sL] = makeLeg(-1);
  const [legR, sR] = makeLeg(1);

  const { sword } = buildDemonSlayerSword(castShadow);
  sword.position.set(0, -0.36, 0);
  sword.rotation.x = -1.0;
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
  // Base skull cap (top, back, sides)
  addBox(hair, 0.52, 0.16, 0.52, hairMat, 0, 0.21, -0.01, castShadow);
  addBox(hair, 0.52, 0.36, 0.12, hairMat, 0, 0.04, -0.22, castShadow);
  [-1, 1].forEach((s) => {
    addBox(hair, 0.09, 0.28, 0.38, hairMat, s * 0.24, 0.06, -0.06, castShadow);
  });

  if (style === 'spiky') {
    // Layered spiky voxel tufts (Asta's wild upward crown + jagged bangs)
    [-0.14, 0, 0.14].forEach((x, idx) => {
      const b = addBox(hair, 0.14, 0.18, 0.12, hairMat, x, 0.25 + (idx === 1 ? 0.05 : 0), 0.22, false);
      b.rotation.x = -0.35;
    });
    [-0.16, 0, 0.16].forEach((x, idx) => {
      const sp = addBox(hair, 0.14, 0.26 + (idx === 1 ? 0.08 : 0), 0.14, hairMat, x, 0.35, -0.02, castShadow);
      sp.rotation.z = -x * 1.45;
      sp.rotation.x = -0.22;
    });
    [-0.22, 0.22].forEach((x) => {
      const sideSpike = addBox(hair, 0.12, 0.16, 0.12, hairMat, x, 0.26, 0.08, false);
      sideSpike.rotation.z = -x * 2.2;
    });
  } else if (style === 'back') {
    // Swept-back bangs & wild mane (Revchi, Yami, Fuegoleon)
    [-0.16, 0, 0.16].forEach((x) => {
      const b = addBox(hair, 0.15, 0.14, 0.26, hairMat, x, 0.26, 0.06, false);
      b.rotation.x = -0.25;
    });
    addBox(hair, 0.5, 0.38, 0.14, hairMat, 0, -0.14, -0.24, castShadow);
    [-0.18, 0.18].forEach((x) => {
      const lock = addBox(hair, 0.14, 0.24, 0.14, hairMat, x, 0.25, -0.18, false);
      lock.rotation.x = -0.6;
    });
  } else if (style === 'side') {
    // Side-parted anime fringe
    addBox(hair, 0.28, 0.16, 0.1, hairMat, -0.1, 0.17, 0.24, false).rotation.z = 0.22;
    addBox(hair, 0.2, 0.14, 0.1, hairMat, 0.16, 0.18, 0.24, false).rotation.z = -0.25;
    if (spikyTufts) {
      // Yuno's messy dark wind-swept crown locks
      [-0.12, 0.04, 0.16].forEach((x, idx) => {
        const tuft = addBox(hair, 0.14, 0.2 + (idx === 1 ? 0.06 : 0), 0.14, hairMat, x, 0.32, -0.02 + (idx === 0 ? 0.08 : -0.04), castShadow);
        tuft.rotation.z = -x * 1.1;
        tuft.rotation.x = 0.2;
      });
    }
  } else if (style === 'long') {
    // Long flowing back slab + side framing locks
    addBox(hair, 0.52, 0.62, 0.12, hairMat, 0, -0.24, -0.23, castShadow);
    [-1, 1].forEach((s) => {
      addBox(hair, 0.1, 0.48, 0.12, hairMat, s * 0.23, -0.08, 0.12, false);
    });
    addBox(hair, 0.42, 0.12, 0.09, hairMat, 0, 0.18, 0.24, false);
  } else if (style === 'pompadour') {
    // Sekke's iconic bronze/olive swept crest
    addBox(hair, 0.24, 0.24, 0.42, hairMat, 0, 0.31, 0.08, castShadow).rotation.x = -0.22;
    addBox(hair, 0.16, 0.16, 0.16, hairMat, 0, 0.32, 0.26, false);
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
  // Wrist shackles behind back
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
    // Heavy floor stake + ring
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.38, 8), stakeMat);
    stake.name = 'captiveProp';
    stake.position.set(s * 1.48, 0.16, -0.62);
    stake.rotation.z = s * 0.22;
    stake.castShadow = true;
    anchorChains.add(stake);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 6, 12), chainMat);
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
 * Only Asta and Yuno use VRM; every other character uses the voxel human builder.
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
                roughness: 0.82,
                metalness: 0.02,
                emissive: new THREE.Color(0x282430),
                emissiveIntensity: 0.34,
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
          const hv = new THREE.Vector3();
          rig.head.getWorldPosition(hv);
          const targetH = hv.y - rig.root.position.y + 0.36;
          const k = targetH / h;
          sc0.position.y = -box.min.y;
          container.scale.setScalar(k);
          rig.root.updateMatrixWorld(true);

          const q = new THREE.Quaternion();
          const q2 = new THREE.Quaternion();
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
          const rigHipY = rig.hips.position.y;

          // Hide proxy voxel meshes on Asta/Yuno, preserving blob shadow, sword, and Yuno's chains
          rig.root.traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            const keep =
              Boolean(m.userData?.blob) ||
              isDescendantOf(m, container) ||
              isDescendantOf(m, rig.sw) ||
              m.geometry.type === 'TorusGeometry' ||
              m.name === 'captiveProp';
            if (!keep) m.visible = false;
          });

          // Mark Yuno's captivity chains/stakes so they never get hidden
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
            boneMap.forEach(([name, joint], idx) => {
              const targetBone = byName[`J_Bip_${name}`];
              if (!targetBone) return;
              joint.getWorldQuaternion(q);
              q2.copy(rwI).multiply(q).multiply(restOffsets[idx]);
              if (!smoothed[idx]) {
                smoothed[idx] = q2.clone();
              } else {
                smoothed[idx]!.slerp(q2, 0.55);
              }
              setWorldQuat(targetBone, new THREE.Quaternion().copy(rw).multiply(smoothed[idx]!));
            });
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
 * Builds a stylized voxel Anti-Bird (including Nero with signature red crest/tail)
 * for the Magic Knights Entrance Exam cutscene.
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

  addBox(group, 0.22, 0.2, 0.24, bodyMat, 0, 0, 0, false);
  addBox(group, 0.08, 0.06, 0.1, beakMat, 0, -0.02, 0.15, false);
  addBox(group, 0.04, 0.04, 0.03, eyeMat, -0.07, 0.03, 0.12, false);
  addBox(group, 0.04, 0.04, 0.03, eyeMat, 0.07, 0.03, 0.12, false);
  addBox(group, 0.12, 0.06, 0.16, tailMat, 0, 0.03, -0.17, false);

  if (isNero) {
    // Iconic dual red-black head feathers
    const c1 = addBox(group, 0.04, 0.12, 0.05, tailMat, -0.04, 0.14, -0.02, false);
    c1.rotation.z = 0.28;
    const c2 = addBox(group, 0.04, 0.12, 0.05, tailMat, 0.04, 0.14, -0.02, false);
    c2.rotation.z = -0.28;
  }

  const wingL = addBox(group, 0.18, 0.04, 0.14, wingMat, -0.18, 0.02, 0, false);
  const wingR = addBox(group, 0.18, 0.04, 0.14, wingMat, 0.18, 0.02, 0, false);
  return { group, wingL, wingR };
}

/**
 * Builds a glowing Grimoire prop for the Grimoire Acceptance Ceremony cutscene.
 */
export function buildCeremonyGrimoire(coverColor: number, cloverLeaves: number, emblemColor: number): THREE.Group {
  const g = new THREE.Group();
  const coverMat = mat(coverColor, 0.58, 0.16);
  const pageMat = mat(0xf0e4c4, 0.88, 0.02);
  const embMat = new THREE.MeshBasicMaterial({ color: emblemColor });

  addBox(g, 0.56, 0.74, 0.09, coverMat, 0, 0, 0, false);
  addBox(g, 0.5, 0.68, 0.11, pageMat, 0.02, 0, 0, false);
  const front = addBox(g, 0.56, 0.74, 0.04, coverMat, 0, 0, 0.075, false);
  for (let i = 0; i < cloverLeaves; i++) {
    const a = (i / cloverLeaves) * Math.PI * 2;
    const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.068, 10), embMat);
    leaf.position.set(Math.cos(a) * 0.085, Math.sin(a) * 0.085, 0.025);
    front.add(leaf);
  }
  return g;
}

/**
 * Builds the iconic Black Bulls Squad robe mantle awarded to Asta by Captain Yami.
 */
export function buildBlackBullsCloak(): THREE.Group {
  const cloak = new THREE.Group();
  const cloth = mat(0x171620, 0.85, 0.06, true);
  const gold = mat(0xe3bd52, 0.3, 0.78);
  const red = mat(0xc42838, 0.75, 0.1);

  // Shoulder mantle & hanging back cape (-Z is back on buildVoxelHuman)
  addBox(cloak, 0.64, 0.14, 0.36, cloth, 0, 0.72, -0.02, true);
  addBox(cloak, 0.58, 0.58, 0.07, cloth, 0, 0.42, -0.18, true);
  addBox(cloak, 0.6, 0.055, 0.08, gold, 0, 0.14, -0.185, false);
  addBox(cloak, 0.16, 0.16, 0.03, red, 0, 0.48, -0.22, false);
  // Gold clasp at the front chest (+Z)
  addBox(cloak, 0.18, 0.11, 0.045, gold, 0, 0.7, 0.165, false);
  return cloak;
}

