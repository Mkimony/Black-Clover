import fs from 'node:fs';
import path from 'node:path';
import { installNodeCanvasShims } from './node-canvas-shim';

// Install Canvas 2D + PNG + FileReader shims BEFORE importing Three/game modules
installNodeCanvasShims();

async function main() {
  const THREE = await import('three');
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
  const { mergeGeometries } = await import('three/examples/jsm/utils/BufferGeometryUtils.js');
  const { createBlobShadowTexture } = await import('../src/game/textures');
  const { buildWorld } = await import('../src/game/world');
  const {
    buildVoxelHuman,
    buildDemonSlayerSword,
    buildDemonDwellerSword,
    buildBlackBullsCloak,
    buildAntiBird,
    buildAnimeGrimoire,
  } = await import('../src/game/characters');

  const outRoot = path.resolve('godot/assets/models');
  const dirs = {
    characters: path.join(outRoot, 'characters'),
    arenas: path.join(outRoot, 'arenas'),
    buildings: path.join(outRoot, 'buildings'),
    props: path.join(outRoot, 'props'),
  };
  for (const d of Object.values(dirs)) {
    fs.mkdirSync(d, { recursive: true });
  }

  const blobTex = createBlobShadowTexture();
  const maxAniso = 4;

  // Bake THREE.InstancedMesh into a single regular THREE.Mesh so Godot 4 imports 100% of trees/crowds/foliage
  function bakeInstancedMeshes(root: import('three').Object3D) {
    const instanced: Array<{ obj: import('three').InstancedMesh; parent: import('three').Object3D }> = [];
    root.traverse((obj) => {
      if ((obj as import('three').InstancedMesh).isInstancedMesh) {
        const im = obj as import('three').InstancedMesh;
        if (im.parent) instanced.push({ obj: im, parent: im.parent });
      }
    });
    const m4 = new THREE.Matrix4();
    const tmpColor = new THREE.Color();
    for (const { obj: im, parent } of instanced) {
      const count = im.count;
      if (count <= 0) {
        parent.remove(im);
        continue;
      }
      // Keep exported .glb files compact for Godot & fast workspace sync
      if (count > 300) {
        parent.remove(im);
        continue;
      }
      const maxInstances = count > 80 ? 48 : count;
      const step = count > maxInstances ? count / maxInstances : 1;
      const hasColor = Boolean(im.instanceColor);
      const parts: import('three').BufferGeometry[] = [];
      const baseSrc = im.geometry;

      for (let i = 0; i < maxInstances; i++) {
        const idx = Math.min(count - 1, Math.floor(i * step));
        im.getMatrixAt(idx, m4);
        const g = baseSrc.index ? baseSrc.toNonIndexed() : baseSrc.clone();
        g.applyMatrix4(m4);
        if (!g.attributes.normal) g.computeVertexNormals();
        if (hasColor) {
          im.getColorAt(idx, tmpColor);
          const vCount = g.attributes.position.count;
          const colors = new Float32Array(vCount * 3);
          for (let v = 0; v < vCount; v++) {
            colors[v * 3] = tmpColor.r;
            colors[v * 3 + 1] = tmpColor.g;
            colors[v * 3 + 2] = tmpColor.b;
          }
          g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        }
        // Keep only attributes common across parts
        parts.push(g);
      }

      try {
        const merged = mergeGeometries(parts, false);
        parts.forEach((g) => g.dispose());
        if (!merged) {
          parent.remove(im);
          continue;
        }
        const mat = Array.isArray(im.material) ? im.material[0].clone() : im.material.clone();
        if (hasColor && 'vertexColors' in mat) {
          (mat as import('three').MeshStandardMaterial).vertexColors = true;
        }
        const baked = new THREE.Mesh(merged, mat);
        baked.name = `${im.name || 'instanced'}_baked`;
        baked.position.copy(im.position);
        baked.quaternion.copy(im.quaternion);
        baked.scale.copy(im.scale);
        parent.add(baked);
        parent.remove(im);
      } catch {
        parts.forEach((g) => g.dispose());
        parent.remove(im);
      }
    }
  }

  function stripNonMeshHelpers(root: import('three').Object3D, skipNames: Set<string> = new Set()) {
    const toRemove: import('three').Object3D[] = [];
    root.traverse((obj) => {
      if (skipNames.has(obj.name)) {
        toRemove.push(obj);
        return;
      }
      if (
        (obj as import('three').Sprite).isSprite ||
        (obj as import('three').Light).isLight ||
        (obj as import('three').Points).isPoints ||
        (obj as import('three').Line).isLine
      ) {
        toRemove.push(obj);
      }
    });
    for (const obj of toRemove) {
      obj.parent?.remove(obj);
    }
  }

  function countStats(root: import('three').Object3D) {
    let meshes = 0;
    let triangles = 0;
    root.traverse((obj) => {
      if ((obj as import('three').Mesh).isMesh) {
        const m = obj as import('three').Mesh;
        meshes++;
        const geo = m.geometry;
        if (geo.index) triangles += geo.index.count / 3;
        else if (geo.attributes.position) triangles += geo.attributes.position.count / 3;
      }
    });
    return { meshes, triangles: Math.round(triangles) };
  }

  // Ensure every material texture reference is valid & clean for Godot PBR import
  function sanitizeForGlb(root: import('three').Object3D) {
    root.traverse((obj) => {
      obj.visible = true;
      if ((obj as import('three').Mesh).isMesh) {
        const mesh = obj as import('three').Mesh;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          if (!mat) continue;
          const std = mat as import('three').MeshStandardMaterial;
          if (std.alphaMap) {
            std.alphaMap = null;
          }
          // Skip flat additive/unlit blob shadow disks from confusing Godot PBR shadows
          if (std.blending === THREE.AdditiveBlending && std.transparent && std.opacity < 0.08) {
            mesh.visible = false;
          }
        }
      }
    });
  }

  const exporter = new GLTFExporter();

  interface ManifestEntry {
    id: string;
    category: 'characters' | 'arenas' | 'buildings' | 'props';
    file: string;
    bytes: number;
    meshes: number;
    triangles: number;
    size: [number, number, number];
  }
  const manifest: ManifestEntry[] = [];

  async function exportObject(
    id: string,
    category: ManifestEntry['category'],
    source: import('three').Object3D,
    opts: {
      centerAndGround?: boolean;
      resetTransform?: boolean;
      skipObjects?: Set<import('three').Object3D>;
    } = {},
  ) {
    // Mark objects we want excluded via temporary name
    const skipNames = new Set<string>();
    const restoredNames: Array<{ obj: import('three').Object3D; prev: string }> = [];
    if (opts.skipObjects) {
      let si = 0;
      for (const s of opts.skipObjects) {
        const tag = `__export_skip_${si++}`;
        restoredNames.push({ obj: s, prev: s.name });
        s.name = tag;
        skipNames.add(tag);
      }
    }

    const clone = source.clone(true);

    // Restore source names immediately
    for (const r of restoredNames) r.obj.name = r.prev;

    clone.visible = true;
    clone.name = id;
    if (opts.resetTransform !== false) {
      clone.position.set(0, 0, 0);
      clone.rotation.set(0, 0, 0);
      clone.scale.setScalar(1);
    }

    stripNonMeshHelpers(clone, skipNames);
    bakeInstancedMeshes(clone);
    sanitizeForGlb(clone);

    // Remove hidden meshes cleanly (e.g. invisible aura rings or unequipped swords)
    const hiddenMeshes: import('three').Object3D[] = [];
    clone.traverse((obj) => {
      if (!obj.visible && obj !== clone) hiddenMeshes.push(obj);
    });
    for (const h of hiddenMeshes) h.parent?.remove(h);

    clone.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(clone);
    const sizeVec = new THREE.Vector3();
    const centerVec = new THREE.Vector3();
    if (!box.isEmpty()) {
      box.getSize(sizeVec);
      box.getCenter(centerVec);
      if (opts.centerAndGround) {
        const wrapper = new THREE.Group();
        wrapper.name = id;
        clone.position.set(-centerVec.x, -box.min.y, -centerVec.z);
        wrapper.add(clone);
        wrapper.updateMatrixWorld(true);
        return writeGlb(id, category, wrapper, sizeVec);
      }
    }

    return writeGlb(id, category, clone, sizeVec);
  }

  async function writeGlb(
    id: string,
    category: ManifestEntry['category'],
    obj: import('three').Object3D,
    sizeVec: import('three').Vector3,
  ) {
    const stats = countStats(obj);
    const buffer = await new Promise<ArrayBuffer>((resolve, reject) => {
      exporter.parse(
        obj,
        (result) => {
          if (result instanceof ArrayBuffer) resolve(result);
          else reject(new Error(`Expected binary ArrayBuffer for ${id}`));
        },
        (err) => reject(err),
        { binary: true, onlyVisible: true, embedImages: true },
      );
    });

    const outPath = path.join(dirs[category], `${id}.glb`);
    const buf = Buffer.from(buffer);
    fs.writeFileSync(outPath, buf);
    const entry: ManifestEntry = {
      id,
      category,
      file: `res://assets/models/${category}/${id}.glb`,
      bytes: buf.byteLength,
      meshes: stats.meshes,
      triangles: stats.triangles,
      size: [
        Number(sizeVec.x.toFixed(2)),
        Number(sizeVec.y.toFixed(2)),
        Number(sizeVec.z.toFixed(2)),
      ],
    };
    manifest.push(entry);
    console.log(
      `  ✓ ${category}/${id}.glb  (${(buf.byteLength / 1024).toFixed(1)} KB, ${stats.meshes} meshes, ${stats.triangles} tris)`,
    );
  }

  // ==================== 1. CHARACTERS ====================
  console.log('\n[1/4] Exporting Characters...');

  const charSpecs: Array<{
    id: string;
    spec: Parameters<typeof buildVoxelHuman>[0];
    extras?: (rig: ReturnType<typeof buildVoxelHuman>) => void;
  }> = [
    {
      id: 'asta',
      spec: {
        skin: 0xf0c9a5, hair: 0xd4c9a8, cloth: 0xece6d8, collar: 0xe6dfd0,
        belt: 0x7a4d32, arm: 0xf0c9a5, band: 0x22303c, pants: 0x263642,
        boot: 0x4b3628, eye: '#34b566', brow: '#a89a78', hairStyle: 'spiky',
        headband: { color: 0x262326, starColor: 0xc82b32 }, variant: 'asta',
      },
      extras: (rig) => {
        const { sword } = buildDemonSlayerSword(true);
        rig.fR.remove(rig.sw);
        sword.position.set(0, -0.33, 0.21);
        sword.rotation.set(-Math.PI / 2, Math.PI / 2, 0);
        rig.fR.add(sword);
        const cloak = buildBlackBullsCloak(maxAniso, rig.root);
        rig.hips.add(cloak);
      },
    },
    {
      id: 'yuno',
      spec: {
        skin: 0xf1cba8, hair: 0x1f251f, cloth: 0x23262c, collar: 0x1e2128,
        belt: 0x74482c, arm: 0x23262c, band: 0xcfb056, pants: 0x282c34,
        boot: 0x5c402c, eye: '#d49028', brow: '#262c26', hairStyle: 'side', variant: 'yuno',
      },
    },
    {
      id: 'revchi',
      spec: {
        skin: 0xd9bb8c, hair: 0x9aa2b4, cloth: 0x3b204d, coat: 0x2b1a3b,
        belt: 0x6f677a, collar: 0x5c3673, arm: 0x2b1a3b, band: 0x867e92,
        pants: 0x1a1a24, boot: 0x111116, eye: '#c43a5a', brow: '#5f6475',
        hairStyle: 'back', scar: true, smirk: true,
      },
    },
    {
      id: 'sekke',
      spec: {
        skin: 0xeec6a4, hair: 0xb9a46d, cloth: 0x272d27, belt: 0x6e482c,
        collar: 0x7b9562, arm: 0x272d27, band: 0xcfb056, pants: 0x272d27,
        boot: 0x5c402c, eye: '#6a5634', brow: '#7e6a42', hairStyle: 'pompadour', variant: 'sekke',
      },
    },
    {
      id: 'salim',
      spec: {
        skin: 0xe8cc9d, hair: 0x7152a8, cloth: 0x4d1d70, coat: 0x3d1a59,
        belt: 0xd8c89c, collar: 0xe8d080, arm: 0x4d1d70, band: 0xd8c89c,
        eye: '#4b689a', hairStyle: 'side', smirk: true,
      },
    },
    {
      id: 'yami',
      spec: {
        skin: 0xc99a6a, hair: 0x18161e, cloth: 0xebe8e0, coat: 0x1a1922,
        cloak: 0x15151d, cloakTrim: 0xd8b44c, belt: 0x781d22, collar: 0x1a1922,
        arm: 0x1a1922, band: 0x781d22, eye: '#26242a', hairStyle: 'back',
        stubble: true, cigarette: true, katana: true, broad: true,
      },
    },
    {
      id: 'magna',
      spec: {
        skin: 0xeac2a0, hair: 0x6e2c91, cloth: 0x232329, belt: 0x6c462e,
        collar: 0x942c30, arm: 0x232329, band: 0x942c30, pants: 0x28282f,
        boot: 0x423832, eye: '#6a5e44', brow: '#2d1c38', hairStyle: 'pompadour', variant: 'magna',
      },
    },
    {
      id: 'noelle',
      spec: {
        skin: 0xf4dac0, hair: 0xe0e6f2, cloth: 0x422d72, coat: 0x2c1d4e,
        cloak: 0x15151d, cloakTrim: 0xd8b44c, belt: 0xe6c468, collar: 0xf6f6fa,
        arm: 0x422d72, band: 0xe6c468, pants: 0x281e46, boot: 0x1d172e,
        eye: '#7c64d8', hairStyle: 'twintails', bust: true, blush: true,
      },
    },
    {
      id: 'luck',
      spec: {
        skin: 0xedd2a8, hair: 0xf5cf54, cloth: 0x1c6896, coat: 0x144d70,
        cloak: 0x15151d, cloakTrim: 0xd8b44c, belt: 0x30261e, collar: 0x62e2ff,
        arm: 0x1c6896, band: 0x62e2ff, pants: 0x1a1e2e, boot: 0x141824,
        eye: '#3cb4e8', hairStyle: 'spiky', spikyTufts: true, smirk: true, scale: 0.92,
      },
    },
    {
      id: 'vanessa',
      spec: {
        skin: 0xf0d2b8, hair: 0xea8fb4, cloth: 0x741c48, coat: 0x4c1230,
        cloak: 0x15151d, cloakTrim: 0xd8b44c, belt: 0xd8b44c, collar: 0x9e2d66,
        arm: 0xf0d2b8, band: 0xd8b44c, pants: 0x241626, boot: 0x1a111d,
        eye: '#a84488', hairStyle: 'long', bust: true, hat: 'witch', smirk: true,
      },
    },
    {
      id: 'finral',
      spec: {
        skin: 0xeccca0, hair: 0x6a4730, cloth: 0x31664c, coat: 0x254d39,
        cloak: 0x15151d, cloakTrim: 0xd8b44c, belt: 0x523926, collar: 0xe8dec2,
        arm: 0x254d39, band: 0xe8dec2, pants: 0x1e2228, boot: 0x15171d,
        eye: '#568048', hairStyle: 'side', smirk: true,
      },
    },
    {
      id: 'heath',
      spec: {
        skin: 0xdfe8f0, hair: 0x8cbcd6, cloth: 0x1f3652, coat: 0x182b44,
        cloak: 0xe8f4fc, cloakTrim: 0x56c8f2, belt: 0x56c8f2, collar: 0xe8f4fc,
        arm: 0x182b44, band: 0x56c8f2, pants: 0x162236, boot: 0x101824,
        eye: '#64d2ff', hairStyle: 'back', smirk: true, broad: true,
      },
    },
    {
      id: 'lotus',
      spec: {
        skin: 0xdcc29a, hair: 0x8e959c, cloth: 0x36423d, coat: 0x262e2a,
        cloak: 0x3c4d42, cloakTrim: 0x6ba88a, belt: 0x4d3a2c, collar: 0x5c7365,
        arm: 0x262e2a, band: 0x5c7365, pants: 0x1d2320, boot: 0x121514,
        eye: '#72b898', hairStyle: 'back', smirk: true, mustache: true,
      },
    },
    {
      id: 'mars',
      spec: {
        skin: 0xe3e8ee, hair: 0x99d2ff, cloth: 0xedeef2, coat: 0x8f1d30,
        cloak: 0xd9dbe3, cloakTrim: 0xff3b5c, belt: 0x5c1020, collar: 0xff3b5c,
        arm: 0xedeef2, band: 0x70e4ff, pants: 0x1e222e, boot: 0x151822,
        eye: '#ff385c', hairStyle: 'spiky', spikyTufts: true, broad: true,
      },
    },
    {
      id: 'klaus',
      spec: {
        skin: 0xe8ccaa, hair: 0x1c2c52, cloth: 0x24345c, coat: 0x1a2644,
        cloak: 0xf4efe0, cloakTrim: 0xdcb45c, belt: 0xdcb45c, collar: 0xdcb45c,
        arm: 0x1a2644, band: 0xdcb45c, pants: 0x1a2030, boot: 0x111520,
        eye: '#4d7ac2', hairStyle: 'back', glasses: 0xdde5ef,
      },
    },
    {
      id: 'mimosa',
      spec: {
        skin: 0xf0d6bc, hair: 0xe88b3a, cloth: 0x568259, coat: 0x456b48,
        cloak: 0xf4efe0, cloakTrim: 0xdcb45c, belt: 0xdcb45c, collar: 0xe8e0c8,
        arm: 0x568259, band: 0xdcb45c, pants: 0x456b48, boot: 0x4a3524,
        eye: '#59a86c', hairStyle: 'long', bust: true,
      },
    },
    {
      id: 'orsi',
      spec: {
        skin: 0xeec7a4, hair: 0xc4c4bc, cloth: 0x22262e, belt: 0x4a3b30,
        collar: 0xf2efe8, arm: 0x22262e, band: 0xf0ede6, pants: 0x22252b,
        boot: 0x4f3828, eye: '#5c4130', brow: '#a4a59f', hairStyle: 'back', variant: 'orsi',
      },
    },
    {
      id: 'nash',
      spec: {
        skin: 0xe8cc9d, hair: 0x734b2a, cloth: 0x5e764e, coat: 0x4c623e,
        belt: 0x6a4a30, collar: 0xd8c89c, arm: 0x5e764e, band: 0xd8c89c,
        eye: '#5a4a3a', hairStyle: 'spiky', scale: 0.76,
      },
    },
    {
      id: 'lily',
      spec: {
        skin: 0xf4d4bc, hair: 0x222a36, cloth: 0x1f2633, belt: 0x584030,
        collar: 0xf2ede2, arm: 0x1f2633, band: 0xf2ede2, eye: '#4c94e8',
        hairStyle: 'none', bust: true, hat: 'veil', blush: true, variant: 'lily',
      },
    },
    {
      id: 'tower_master',
      spec: {
        skin: 0xdec096, hair: 0xcbd0d8, cloth: 0x3b2c4e, coat: 0x2d203d,
        cloak: 0x261a34, cloakTrim: 0xe0be58, belt: 0xdcb452, collar: 0xe6c86e,
        arm: 0x3b2c4e, band: 0xe0be58, eye: '#4b5a78', hairStyle: 'back',
      },
    },
  ];

  for (const ch of charSpecs) {
    const rig = buildVoxelHuman(ch.spec, maxAniso, blobTex, true);
    if (ch.extras) ch.extras(rig);
    // Remove ground blob shadow sprite/mesh under feet if present so Godot shadows handle it natively
    rig.root.traverse((o) => {
      if ((o as import('three').Mesh).isMesh) {
        const mat = (o as import('three').Mesh).material as import('three').MeshBasicMaterial;
        if (mat && mat.map === blobTex) o.visible = false;
      }
    });
    await exportObject(ch.id, 'characters', rig.root, { centerAndGround: true });
  }

  // ==================== 2. PROPS ====================
  console.log('\n[2/4] Exporting Props & Weapons...');
  {
    const { sword: slayer } = buildDemonSlayerSword(true);
    await exportObject('demon_slayer_sword', 'props', slayer, { centerAndGround: true });
    const { sword: dweller } = buildDemonDwellerSword(true);
    await exportObject('demon_dweller_sword', 'props', dweller, { centerAndGround: true });
    const nero = buildAntiBird(true).group;
    await exportObject('nero_bird', 'props', nero, { centerAndGround: true });
    const fiveLeaf = buildAnimeGrimoire({
      coverColor: 0x1a1518, cloverLeaves: 5, emblemColor: 0x201820,
      emblemRimColor: 0xc42840, metalColor: 0x8f8892, sigilVariant: 'antimagic',
      sigilStroke: '#ff3d5a', sigilInner: '#ffd166', scale: 1.0,
    }).group;
    await exportObject('five_leaf_grimoire', 'props', fiveLeaf, { centerAndGround: true });
    const fourLeaf = buildAnimeGrimoire({
      coverColor: 0x1f5f4e, cloverLeaves: 4, emblemColor: 0xffe066,
      emblemRimColor: 0xa6f28a, metalColor: 0xe6c14a, sigilVariant: 'wind',
      sigilStroke: '#8ef5a8', sigilInner: '#ffe066', scale: 1.0,
    }).group;
    await exportObject('four_leaf_grimoire', 'props', fourLeaf, { centerAndGround: true });
  }

  // ==================== 3. BUILD WORLD ====================
  console.log('\nBuilding 3D World (all arenas & standalone buildings)...');
  const scene = new THREE.Scene();
  const world = buildWorld(scene, maxAniso, false);

  // Export dynamic spell environment props
  await exportObject('sea_dragon_dome', 'props', world.seaDragonDome, { centerAndGround: false });
  await exportObject('heath_ice_spires', 'props', world.heathIceSpireGroup, { centerAndGround: false });

  // ==================== 4. STANDALONE BUILDINGS ====================
  console.log('\n[3/4] Exporting Standalone Buildings & Landmarks...');
  const buildingEntries = Object.entries(world.buildings);
  for (const [bId, bGroup] of buildingEntries) {
    await exportObject(bId, 'buildings', bGroup, { centerAndGround: true });
  }

  // ==================== 5. COMPLETE ARENAS ====================
  console.log('\n[4/4] Exporting Complete Arenas...');
  // Combine Hage Village + Grimoire Tower for a complete village scene
  const hageCombined = new THREE.Group();
  hageCombined.add(world.hageGroup.clone(true));
  hageCombined.add(world.towerGroup.clone(true));
  await exportObject('hage_village', 'arenas', hageCombined, { resetTransform: true });

  // Saussy Village (exclude transient combat dome/spires/mist planes so base village is clean)
  const saussySkip = new Set<import('three').Object3D>([
    world.seaDragonDome,
    world.heathIceSpireGroup,
    world.saussyMistGroup,
  ]);
  await exportObject('saussy_village', 'arenas', world.saussyGroup, { skipObjects: saussySkip });

  // Colosseum (exclude transient World Tree)
  const coloSkip = new Set<import('three').Object3D>([world.worldTreeGroup]);
  await exportObject('colosseum', 'arenas', world.coloGroup, { skipObjects: coloSkip });

  await exportObject('hage_church_sendoff', 'arenas', world.sendOffGroup);
  await exportObject('hage_church_interior', 'arenas', world.churchInteriorGroup);
  await exportObject('grimoire_tower_interior', 'arenas', world.towerInteriorGroup);
  await exportObject('wilderness', 'arenas', world.wildGroup);
  await exportObject('royal_capital', 'arenas', world.capitalGroup);
  await exportObject('bulls_exterior', 'arenas', world.bullsExtGroup);
  await exportObject('bulls_great_hall', 'arenas', world.bullsGroup);
  await exportObject('dungeon', 'arenas', world.dungeonGroup, {
    skipObjects: new Set([world.marsCrystalSpikes]),
  });

  // Save manifest
  const manifestPath = path.join(outRoot, 'manifest.json');
  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        totalFiles: manifest.length,
        totalBytes: manifest.reduce((s, e) => s + e.bytes, 0),
        counts: {
          characters: manifest.filter((m) => m.category === 'characters').length,
          arenas: manifest.filter((m) => m.category === 'arenas').length,
          buildings: manifest.filter((m) => m.category === 'buildings').length,
          props: manifest.filter((m) => m.category === 'props').length,
        },
        assets: manifest,
      },
      null,
      2,
    ),
  );

  const totalMb = (manifest.reduce((s, e) => s + e.bytes, 0) / (1024 * 1024)).toFixed(2);
  console.log(`\nDONE! Exported ${manifest.length} binary .glb files (${totalMb} MB total) to godot/assets/models/`);
  console.log(`Manifest written to godot/assets/models/manifest.json`);
}

main().catch((err) => {
  console.error('Export failed:', err);
  process.exit(1);
});
