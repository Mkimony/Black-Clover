import * as THREE from 'three';

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createRadialGlowTexture(innerColor: string, outerColor = 'rgba(255,190,120,0)'): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = k.height = 128;
  const x = k.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, innerColor);
  g.addColorStop(1, outerColor);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyGradientTexture(): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = 4;
  k.height = 256;
  const x = k.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#2764b8');
  g.addColorStop(0.45, '#68aee6');
  g.addColorStop(0.78, '#c5e4f7');
  g.addColorStop(1, '#f4e4c1');
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNightSkyTexture(): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = 4;
  k.height = 256;
  const x = k.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#0a1026');
  g.addColorStop(0.55, '#1b284d');
  g.addColorStop(1, '#3b3c5e');
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSunRayTexture(): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = 32;
  k.height = 128;
  const x = k.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255, 224, 165, 0.55)');
  g.addColorStop(1, 'rgba(255, 224, 165, 0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 128);
  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBlobShadowTexture(): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = k.height = 64;
  const x = k.getContext('2d')!;
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(10, 12, 24, 0.52)');
  g.addColorStop(1, 'rgba(10, 12, 24, 0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(k);
}

export function createMagicCircleTexture(strokeHex = '#d06cff', innerHex = '#ff4d6d'): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = k.height = 256;
  const x = k.getContext('2d')!;
  x.clearRect(0, 0, 256, 256);

  x.strokeStyle = strokeHex;
  x.shadowColor = strokeHex;
  x.shadowBlur = 10;
  x.lineWidth = 5;
  [118, 98, 64].forEach((r) => {
    x.beginPath();
    x.arc(128, 128, r, 0, Math.PI * 2);
    x.stroke();
  });

  x.strokeStyle = innerHex;
  x.lineWidth = 3.5;
  [0, 1].forEach((o) => {
    x.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = ((i * 2 + o) / 6) * Math.PI * 2 - Math.PI / 2;
      const px = 128 + Math.cos(a) * 98;
      const py = 128 + Math.sin(a) * 98;
      if (i === 0) x.moveTo(px, py);
      else x.lineTo(px, py);
    }
    x.closePath();
    x.stroke();
  });

  x.strokeStyle = strokeHex;
  x.lineWidth = 2.5;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    x.beginPath();
    x.moveTo(128 + Math.cos(a) * 98, 128 + Math.sin(a) * 98);
    x.lineTo(128 + Math.cos(a) * 118, 128 + Math.sin(a) * 118);
    x.stroke();
  }

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGrassTexture(anisotropy: number): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = k.height = 256;
  const x = k.getContext('2d')!;
  x.fillStyle = '#4e8a3a';
  x.fillRect(0, 0, 256, 256);

  const greens = ['#3f782e', '#5ca042', '#6ab04c', '#457e33'];
  for (let i = 0; i < 4800; i++) {
    x.fillStyle = greens[i % greens.length];
    x.globalAlpha = 0.25 + Math.random() * 0.35;
    x.fillRect(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 2.5, 3 + Math.random() * 6);
  }
  x.globalAlpha = 0.28;
  x.fillStyle = '#8b7a4f';
  for (let i = 0; i < 120; i++) {
    x.beginPath();
    x.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;
  return finalizeColorTex(k, anisotropy, 22, 20);
}

export function createStoneCourtyardTexture(anisotropy: number, baseHex = '#cfc09c', mortarHex = '#8d7d60', repeat = 6): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = k.height = 256;
  const x = k.getContext('2d')!;
  x.fillStyle = mortarHex;
  x.fillRect(0, 0, 256, 256);

  const rows = 4;
  const cols = 4;
  const w = 256 / cols;
  const h = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (w * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = ((r * 7 + c * 13) & 3) * 6 - 9;
      x.fillStyle = baseHex;
      x.fillRect(c * w + off + 3, r * h + 3, w - 6, h - 6);
      if (shade !== 0) {
        x.fillStyle = shade > 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
        x.fillRect(c * w + off + 3, r * h + 3, w - 6, h - 6);
      }
    }
  }
  for (let i = 0; i < 900; i++) {
    x.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(20,16,12,0.07)';
    x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  return finalizeColorTex(k, anisotropy, repeat, repeat);
}

export function createBrickWallTexture(anisotropy: number, baseHex = '#a66248', repeatX = 3, repeatY = 2): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = k.height = 256;
  const x = k.getContext('2d')!;
  x.fillStyle = '#5f4b3e';
  x.fillRect(0, 0, 256, 256);
  const rows = 8;
  const cols = 4;
  const w = 256 / cols;
  const h = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (w * 0.5);
    for (let c = -1; c <= cols; c++) {
      x.fillStyle = baseHex;
      x.fillRect(c * w + off + 2, r * h + 2, w - 4, h - 4);
      x.fillStyle = (r + c) % 3 === 0 ? 'rgba(0,0,0,0.1)' : 'rgba(255,220,180,0.08)';
      x.fillRect(c * w + off + 2, r * h + 2, w - 4, h - 4);
    }
  }
  return finalizeColorTex(k, anisotropy, repeatX, repeatY);
}

export function createArenaSandTexture(anisotropy: number, repeat = 10): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = k.height = 256;
  const x = k.getContext('2d')!;
  x.fillStyle = '#c8aa79';
  x.fillRect(0, 0, 256, 256);

  const sands = ['#b89867', '#d4b888', '#bfa171', '#cbb082'];
  for (let i = 0; i < 3600; i++) {
    x.fillStyle = sands[i % sands.length];
    x.globalAlpha = 0.25 + Math.random() * 0.35;
    x.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 5, 1.5 + Math.random() * 2.5);
  }
  // Subtle compacted earth scuffs & small pebbles
  x.globalAlpha = 0.22;
  for (let i = 0; i < 160; i++) {
    x.fillStyle = i % 3 === 0 ? '#8c724d' : '#dec69b';
    x.beginPath();
    x.arc(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 4.5, 0, Math.PI * 2);
    x.fill();
  }
  x.globalAlpha = 1;
  return finalizeColorTex(k, anisotropy, repeat, repeat);
}

export function createTravertineStoneTexture(anisotropy: number, repeatX = 8, repeatY = 3): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = k.height = 256;
  const x = k.getContext('2d')!;
  x.fillStyle = '#9a8c74';
  x.fillRect(0, 0, 256, 256);

  const rows = 6;
  const cols = 4;
  const w = 256 / cols;
  const h = 256 / rows;
  const shades = ['#d7cab0', '#cbbda0', '#dfd3bc', '#c4b496'];
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (w * 0.5);
    for (let c = -1; c <= cols; c++) {
      x.fillStyle = shades[(r * 3 + c + 4) % shades.length];
      x.fillRect(c * w + off + 2, r * h + 2, w - 4, h - 4);
      x.fillStyle = 'rgba(255, 245, 225, 0.14)';
      x.fillRect(c * w + off + 2, r * h + 2, w - 4, 3);
    }
  }
  for (let i = 0; i < 800; i++) {
    x.fillStyle = i % 2 ? 'rgba(255,248,230,0.08)' : 'rgba(50,40,28,0.08)';
    x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  return finalizeColorTex(k, anisotropy, repeatX, repeatY);
}

export function createWoodPlankTexture(anisotropy: number, baseHex = '#7c5334'): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = k.height = 128;
  const x = k.getContext('2d')!;
  x.fillStyle = baseHex;
  x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 4; i++) {
    x.fillStyle = 'rgba(0,0,0,0.22)';
    x.fillRect(0, i * 32, 128, 2);
  }
  for (let i = 0; i < 160; i++) {
    x.fillStyle = i % 2 ? 'rgba(255,210,160,0.08)' : 'rgba(20,10,5,0.09)';
    x.fillRect(Math.random() * 128, Math.random() * 128, 18 + Math.random() * 24, 1.5);
  }
  return finalizeColorTex(k, anisotropy, 2, 2);
}

export interface VoxelFaceOptions {
  skinHex: string;
  eyeHex: string;
  browHex: string;
  scar?: boolean;
  stubble?: boolean;
  smirk?: boolean;
  blush?: boolean;
}

/**
 * Generates an expressive Minecraft/blocky-anime face texture on a crisp 64x64 pixel grid
 * so blocky characters look genuinely human and recognizable rather than blank boxes.
 */
export function createVoxelFaceTexture(opts: VoxelFaceOptions, anisotropy: number): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = 64;
  k.height = 64;
  const x = k.getContext('2d')!;

  // Base skin with subtle cheek/forehead shading
  x.fillStyle = opts.skinHex;
  x.fillRect(0, 0, 64, 64);

  // Subtle nose bridge shadow & chin shading
  x.fillStyle = 'rgba(90, 45, 25, 0.14)';
  x.fillRect(29, 34, 6, 8);
  x.fillRect(10, 56, 44, 8);

  if (opts.blush) {
    x.fillStyle = 'rgba(235, 110, 120, 0.35)';
    x.fillRect(8, 38, 10, 5);
    x.fillRect(46, 38, 10, 5);
  }

  if (opts.stubble) {
    x.fillStyle = 'rgba(25, 22, 28, 0.25)';
    x.fillRect(6, 44, 52, 20);
    for (let i = 0; i < 45; i++) {
      x.fillStyle = 'rgba(15, 15, 20, 0.32)';
      x.fillRect(8 + ((i * 11) % 48), 46 + ((i * 7) % 16), 2, 2);
    }
  }

  // Eyes (left & right)
  const drawEye = (ex: number) => {
    // Upper lash
    x.fillStyle = '#14101a';
    x.fillRect(ex - 1, 24, 13, 3);
    // Sclera
    x.fillStyle = '#f8f5ee';
    x.fillRect(ex, 27, 11, 9);
    // Iris
    x.fillStyle = opts.eyeHex;
    x.fillRect(ex + 3, 27, 6, 8);
    // Pupil
    x.fillStyle = '#0c0a14';
    x.fillRect(ex + 4, 29, 4, 4);
    // Specular highlight
    x.fillStyle = '#ffffff';
    x.fillRect(ex + 6, 28, 2, 2);
  };
  drawEye(10);
  drawEye(43);

  // Expressive eyebrows
  x.fillStyle = opts.browHex;
  x.fillRect(9, 19, 13, 3);
  x.fillRect(42, 19, 13, 3);

  // Nose dot & mouth
  x.fillStyle = 'rgba(110, 55, 40, 0.38)';
  x.fillRect(30, 39, 4, 3);

  x.fillStyle = '#6f3b3b';
  if (opts.smirk) {
    x.fillRect(24, 48, 14, 2);
    x.fillRect(37, 46, 5, 2);
  } else {
    x.fillRect(25, 48, 14, 2.5);
  }

  // Facial scar (e.g. Revchi)
  if (opts.scar) {
    x.strokeStyle = '#992233';
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(41, 16);
    x.lineTo(52, 46);
    x.stroke();
  }

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}
