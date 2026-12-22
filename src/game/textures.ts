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
  g.addColorStop(0, '#090e24');
  g.addColorStop(0.5, '#172348');
  g.addColorStop(0.82, '#2d3257');
  g.addColorStop(1, '#4d3b4d');
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoyalSkyTexture(): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = 4;
  k.height = 256;
  const x = k.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#1f5bb4');
  g.addColorStop(0.45, '#59a6e8');
  g.addColorStop(0.8, '#cde7f9');
  g.addColorStop(1, '#f7ebd2');
  x.fillStyle = g;
  x.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWaterTexture(anisotropy = 4): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = k.height = 128;
  const x = k.getContext('2d')!;
  const g = x.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, '#8fe5ff');
  g.addColorStop(0.6, '#4cbbe8');
  g.addColorStop(1, '#2d82b8');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  x.strokeStyle = 'rgba(255,255,255,0.34)';
  x.lineWidth = 2;
  [18, 34, 50].forEach((r) => {
    x.beginPath();
    x.arc(64, 64, r, 0, Math.PI * 2);
    x.stroke();
  });
  return finalizeColorTex(k, anisotropy);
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

export type MagicSigilVariant = 'chain' | 'wind' | 'bronze' | 'dark' | 'antimagic';

function drawArcaneGlyph(x: CanvasRenderingContext2D, idx: number, size: number) {
  const s = size;
  x.beginPath();
  switch (idx % 6) {
    case 0:
      x.moveTo(0, -s);
      x.lineTo(s * 0.7, s * 0.4);
      x.lineTo(-s * 0.7, s * 0.4);
      x.closePath();
      x.moveTo(0, -s * 0.4);
      x.lineTo(0, s);
      break;
    case 1:
      x.moveTo(-s * 0.65, -s * 0.8);
      x.lineTo(s * 0.65, 0);
      x.lineTo(-s * 0.65, s * 0.8);
      x.moveTo(s * 0.25, -s * 0.7);
      x.lineTo(s * 0.25, s * 0.7);
      break;
    case 2:
      x.arc(0, 0, s * 0.55, 0, Math.PI * 2);
      x.moveTo(0, -s);
      x.lineTo(0, s);
      x.moveTo(-s * 0.8, 0);
      x.lineTo(s * 0.8, 0);
      break;
    case 3:
      x.moveTo(-s * 0.6, -s * 0.85);
      x.lineTo(s * 0.6, -s * 0.85);
      x.lineTo(-s * 0.5, s * 0.85);
      x.lineTo(s * 0.65, s * 0.85);
      break;
    case 4:
      x.moveTo(0, -s * 0.9);
      x.lineTo(s * 0.6, 0);
      x.lineTo(0, s * 0.9);
      x.lineTo(-s * 0.6, 0);
      x.closePath();
      break;
    default:
      x.moveTo(-s * 0.6, -s * 0.8);
      x.lineTo(0, s * 0.2);
      x.lineTo(s * 0.6, -s * 0.8);
      x.moveTo(0, s * 0.2);
      x.lineTo(0, s * 0.9);
      x.moveTo(-s * 0.5, s * 0.55);
      x.lineTo(s * 0.5, s * 0.55);
      break;
  }
  x.stroke();
}

export function createMagicCircleTexture(
  strokeHex = '#d06cff',
  innerHex = '#ff4d6d',
  variant: MagicSigilVariant = 'chain',
  anisotropy = 4,
): THREE.CanvasTexture {
  const S = 512;
  const C = S / 2;
  const k = document.createElement('canvas');
  k.width = k.height = S;
  const x = k.getContext('2d')!;
  x.clearRect(0, 0, S, S);

  // Soft arcane core aura
  const coreGrad = x.createRadialGradient(C, C, 12, C, C, 240);
  coreGrad.addColorStop(0, innerHex + '38');
  coreGrad.addColorStop(0.55, strokeHex + '18');
  coreGrad.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = coreGrad;
  x.fillRect(0, 0, S, S);

  x.lineCap = 'round';
  x.lineJoin = 'round';

  // Concentric double & inner containment rings
  x.strokeStyle = strokeHex;
  x.shadowColor = strokeHex;
  x.shadowBlur = 14;
  [
    [240, 5.5],
    [226, 2.5],
    [176, 4.0],
    [164, 2.0],
    [104, 3.0],
    [52, 2.5],
  ].forEach(([r, lw]) => {
    x.lineWidth = lw;
    x.beginPath();
    x.arc(C, C, r, 0, Math.PI * 2);
    x.stroke();
  });

  // Outer cardinal & ordinal star ticks + diamond nodes
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const major = i % 3 === 0;
    x.lineWidth = major ? 3.5 : 1.6;
    x.beginPath();
    x.moveTo(C + Math.cos(a) * (major ? 226 : 230), C + Math.sin(a) * (major ? 226 : 230));
    x.lineTo(C + Math.cos(a) * 240, C + Math.sin(a) * 240);
    x.stroke();

    if (i % 6 === 0) {
      x.save();
      x.translate(C + Math.cos(a) * 242, C + Math.sin(a) * 242);
      x.rotate(a);
      x.fillStyle = innerHex;
      x.beginPath();
      x.moveTo(8, 0);
      x.lineTo(0, 5);
      x.lineTo(-8, 0);
      x.lineTo(0, -5);
      x.closePath();
      x.fill();
      x.restore();
    }
  }

  // Arcane rune inscription band between r = 176 and r = 226
  x.strokeStyle = innerHex;
  x.shadowColor = innerHex;
  x.shadowBlur = 8;
  x.lineWidth = 2.4;
  const runeCount = 18;
  for (let i = 0; i < runeCount; i++) {
    const a = (i / runeCount) * Math.PI * 2;
    x.save();
    x.translate(C + Math.cos(a) * 201, C + Math.sin(a) * 201);
    x.rotate(a + Math.PI / 2);
    drawArcaneGlyph(x, i, 10.5);
    x.restore();
  }

  // Interlocking elemental star array inside r = 164
  x.strokeStyle = innerHex;
  x.shadowColor = innerHex;
  x.shadowBlur = 12;
  const drawPoly = (sides: number, radius: number, rot: number, lw: number) => {
    x.lineWidth = lw;
    x.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2 + rot;
      const px = C + Math.cos(a) * radius;
      const py = C + Math.sin(a) * radius;
      if (i === 0) x.moveTo(px, py);
      else x.lineTo(px, py);
    }
    x.closePath();
    x.stroke();
  };

  if (variant === 'antimagic') {
    // Sharp 5-pointed Five-Leaf Demon star
    x.lineWidth = 4.2;
    x.beginPath();
    for (let i = 0; i <= 5; i++) {
      const a = ((i * 2) / 5) * Math.PI * 2 - Math.PI / 2;
      const px = C + Math.cos(a) * 162;
      const py = C + Math.sin(a) * 162;
      if (i === 0) x.moveTo(px, py);
      else x.lineTo(px, py);
    }
    x.stroke();
    drawPoly(5, 104, -Math.PI / 2 + Math.PI / 5, 2.5);
  } else if (variant === 'wind') {
    // 4-Leaf Wind Spirit star + sweeping gale arcs
    drawPoly(4, 162, 0, 3.6);
    drawPoly(4, 162, Math.PI / 4, 3.6);
    x.strokeStyle = strokeHex;
    x.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      x.beginPath();
      x.arc(C + Math.cos(a) * 62, C + Math.sin(a) * 62, 58, a - 0.5, a + 1.5);
      x.stroke();
    }
  } else if (variant === 'bronze') {
    // Armored dual-square bastion & hex core
    drawPoly(4, 162, 0, 4.2);
    drawPoly(4, 162, Math.PI / 4, 4.2);
    drawPoly(6, 104, 0, 3.2);
  } else if (variant === 'dark') {
    // Abyssal 8-point eclipse array
    drawPoly(4, 162, 0, 4.0);
    drawPoly(4, 162, Math.PI / 4, 4.0);
    drawPoly(8, 134, Math.PI / 8, 2.6);
  } else {
    // Chain Magic hexagram + hooked diagonal barbs
    drawPoly(3, 162, -Math.PI / 2, 4.0);
    drawPoly(3, 162, Math.PI / 2, 4.0);
    drawPoly(6, 104, 0, 2.6);
  }

  // Central Clover Crest
  const leaves = variant === 'antimagic' ? 5 : variant === 'wind' ? 4 : 3;
  x.strokeStyle = strokeHex;
  x.lineWidth = 2.8;
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * Math.PI * 2 - Math.PI / 2;
    x.save();
    x.translate(C, C);
    x.rotate(a);
    x.beginPath();
    x.moveTo(0, -6);
    x.bezierCurveTo(-18, -22, -20, -44, 0, -42);
    x.bezierCurveTo(20, -44, 18, -22, 0, -6);
    x.stroke();
    x.restore();
  }

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createGrimoirePageTexture(anisotropy = 4, accentHex = '#7c4c28'): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = k.height = 256;
  const x = k.getContext('2d')!;
  x.fillStyle = '#efe1be';
  x.fillRect(0, 0, 256, 256);

  // Subtle parchment aging gradient
  const g = x.createRadialGradient(128, 128, 20, 128, 128, 160);
  g.addColorStop(0, 'rgba(255, 248, 226, 0.25)');
  g.addColorStop(1, 'rgba(155, 118, 72, 0.32)');
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);

  // Fine border frame
  x.strokeStyle = accentHex;
  x.globalAlpha = 0.55;
  x.lineWidth = 3;
  x.strokeRect(16, 16, 224, 224);
  x.lineWidth = 1.2;
  x.strokeRect(22, 22, 212, 212);

  // Ancient spell script lines
  x.fillStyle = '#5f492e';
  x.globalAlpha = 0.65;
  for (let row = 0; row < 11; row++) {
    const y = 38 + row * 17;
    if (row >= 4 && row <= 6) continue; // space for central arcane seal
    const w = 150 + ((row * 37) % 34);
    x.fillRect(36, y, w, 3);
  }

  // Central glowing spell circle motif on the parchment
  x.globalAlpha = 0.82;
  x.strokeStyle = accentHex;
  x.lineWidth = 2.5;
  x.beginPath();
  x.arc(128, 126, 28, 0, Math.PI * 2);
  x.stroke();
  x.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    x.moveTo(128 + Math.cos(a) * 28, 126 + Math.sin(a) * 28);
    x.lineTo(128 + Math.cos(a + Math.PI / 2) * 28, 126 + Math.sin(a + Math.PI / 2) * 28);
  }
  x.stroke();

  x.globalAlpha = 1;
  return finalizeColorTex(k, anisotropy);
}

export function createFiveLeafCoverTexture(anisotropy = 4): THREE.CanvasTexture {
  const S = 512;
  const k = document.createElement('canvas');
  k.width = k.height = S;
  const x = k.getContext('2d')!;

  // Deep charred-black leather outer ground
  x.fillStyle = '#070305';
  x.fillRect(0, 0, S, S);

  // Smoldering dark crimson-blood aura radiating behind the center clover
  const cx = S * 0.5;
  const cy = S * 0.5;
  const glow = x.createRadialGradient(cx, cy, 18, cx, cy, 245);
  glow.addColorStop(0, '#961620');
  glow.addColorStop(0.28, '#6e0e16');
  glow.addColorStop(0.58, '#36070c');
  glow.addColorStop(0.84, '#140407');
  glow.addColorStop(1, '#060204');
  x.fillStyle = glow;
  x.fillRect(0, 0, S, S);

  // Mottled crimson-burgundy leather distress clouds
  const crimsons = [
    'rgba(162, 26, 36, 0.24)',
    'rgba(116, 16, 24, 0.26)',
    'rgba(78, 10, 16, 0.30)',
    'rgba(184, 34, 42, 0.16)',
  ];
  for (let i = 0; i < 190; i++) {
    const angle = ((i * 73) % 360) * (Math.PI / 180);
    const dist = ((i * 47) % 210);
    const px = cx + Math.cos(angle) * dist * 0.92;
    const py = cy + Math.sin(angle) * dist * 1.15;
    const r = 14 + ((i * 29) % 42);
    const cg = x.createRadialGradient(px, py, 2, px, py, r);
    cg.addColorStop(0, crimsons[i % crimsons.length]);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = cg;
    x.beginPath();
    x.arc(px, py, r, 0, Math.PI * 2);
    x.fill();
  }

  // Charred soot & dark weathered scratches across the leather
  for (let i = 0; i < 240; i++) {
    const px = ((i * 197) % S);
    const py = ((i * 313) % S);
    const r = 8 + ((i * 19) % 28);
    const sg = x.createRadialGradient(px, py, 1, px, py, r);
    sg.addColorStop(0, i % 3 === 0 ? 'rgba(4, 2, 4, 0.68)' : 'rgba(12, 4, 7, 0.48)');
    sg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    x.fillStyle = sg;
    x.beginPath();
    x.arc(px, py, r, 0, Math.PI * 2);
    x.fill();
  }

  // Fine parchment/leather grain & edge darkening
  for (let i = 0; i < 3200; i++) {
    const px = (i * 151) % S;
    const py = (i * 257) % S;
    x.fillStyle = i % 4 === 0 ? 'rgba(185, 36, 44, 0.08)' : 'rgba(3, 1, 2, 0.25)';
    x.fillRect(px, py, 2 + (i % 4), 2 + ((i * 3) % 5));
  }

  const edgeVig = x.createRadialGradient(cx, cy, 110, cx, cy, 340);
  edgeVig.addColorStop(0, 'rgba(0,0,0,0)');
  edgeVig.addColorStop(0.68, 'rgba(6,2,4,0.38)');
  edgeVig.addColorStop(1, 'rgba(4,2,3,0.88)');
  x.fillStyle = edgeVig;
  x.fillRect(0, 0, S, S);

  return finalizeColorTex(k, anisotropy);
}

export function createDemonBladeTexture(anisotropy = 4): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = 256;
  k.height = 512;
  const x = k.getContext('2d')!;

  // Matte weathered blackened-steel base with subtle dark slate bevel edges (matches Demon-Slayer reference)
  const bg = x.createLinearGradient(0, 0, 256, 0);
  bg.addColorStop(0, '#2a2e38');
  bg.addColorStop(0.11, '#1a1c24');
  bg.addColorStop(0.46, '#101218');
  bg.addColorStop(0.5, '#0b0c11');
  bg.addColorStop(0.54, '#101218');
  bg.addColorStop(0.89, '#1a1c24');
  bg.addColorStop(1, '#2b2f39');
  x.fillStyle = bg;
  x.fillRect(0, 0, 256, 512);

  // Irregular organic mottled charcoal & pale soot patina patches across the slab
  for (let i = 0; i < 140; i++) {
    const px = (i * 89) % 256;
    const py = (i * 137) % 512;
    const rx = 10 + ((i * 23) % 34);
    const ry = 14 + ((i * 31) % 48);
    const blotch = x.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    const isLightSoot = i % 3 === 0;
    blotch.addColorStop(0, isLightSoot ? 'rgba(54, 60, 74, 0.34)' : 'rgba(5, 6, 9, 0.56)');
    blotch.addColorStop(1, 'rgba(0, 0, 0, 0)');
    x.fillStyle = blotch;
    x.beginPath();
    x.ellipse(px, py, rx, ry, ((i * 17) % 10) * 0.2, 0, Math.PI * 2);
    x.fill();
  }

  // Subtle vertical forged striations
  for (let i = 0; i < 650; i++) {
    x.fillStyle = i % 4 === 0 ? 'rgba(92,102,124,0.08)' : 'rgba(4,5,8,0.22)';
    x.fillRect((i * 43) % 256, (i * 71) % 512, 1.5, 14 + (i % 38));
  }

  // Crisp subtle center seam line
  x.fillStyle = 'rgba(4, 5, 8, 0.65)';
  x.fillRect(126, 0, 4, 512);

  return finalizeColorTex(k, anisotropy);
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
  const S = 512;
  const k = document.createElement('canvas');
  k.width = k.height = S;
  const x = k.getContext('2d')!;
  x.fillStyle = mortarHex;
  x.fillRect(0, 0, S, S);

  const rows = 8;
  const cols = 8;
  const w = S / cols;
  const h = S / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (w * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * w + off + 3;
      const by = r * h + 3;
      const bw = w - 6;
      const bh = h - 6;
      x.fillStyle = baseHex;
      x.fillRect(bx, by, bw, bh);

      const tone = ((r * 7 + c * 13) & 3) - 1.5;
      x.fillStyle = tone > 0 ? 'rgba(255,250,235,0.09)' : 'rgba(20,14,10,0.09)';
      x.fillRect(bx, by, bw, bh);

      // Chiseled top/left bevel highlight & bottom/right shadow
      x.fillStyle = 'rgba(255,250,238,0.22)';
      x.fillRect(bx, by, bw, 3);
      x.fillRect(bx, by, 3, bh);
      x.fillStyle = 'rgba(20,16,10,0.24)';
      x.fillRect(bx, by + bh - 3, bw, 3);
      x.fillRect(bx + bw - 3, by, 3, bh);
    }
  }
  for (let i = 0; i < 2400; i++) {
    x.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(20,16,12,0.07)';
    x.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 3, 2);
  }
  return finalizeColorTex(k, anisotropy, repeat, repeat);
}

export function createBrickWallTexture(anisotropy: number, baseHex = '#a66248', repeatX = 3, repeatY = 2): THREE.CanvasTexture {
  const S = 512;
  const k = document.createElement('canvas');
  k.width = k.height = S;
  const x = k.getContext('2d')!;
  x.fillStyle = '#4e4238';
  x.fillRect(0, 0, S, S);
  const rows = 12;
  const cols = 6;
  const w = S / cols;
  const h = S / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (w * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * w + off + 2.5;
      const by = r * h + 2.5;
      const bw = w - 5;
      const bh = h - 5;
      x.fillStyle = baseHex;
      x.fillRect(bx, by, bw, bh);
      x.fillStyle = (r * 5 + c * 3) % 4 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,228,196,0.09)';
      x.fillRect(bx, by, bw, bh);
      // Ashlar highlight & mortar recess
      x.fillStyle = 'rgba(255,244,225,0.18)';
      x.fillRect(bx, by, bw, 3);
      x.fillStyle = 'rgba(0,0,0,0.22)';
      x.fillRect(bx, by + bh - 3, bw, 3);
    }
  }
  for (let i = 0; i < 2000; i++) {
    x.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(18,14,10,0.08)';
    x.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 4, 2);
  }
  return finalizeColorTex(k, anisotropy, repeatX, repeatY);
}

export function createTimberFrameTexture(
  anisotropy: number,
  plasterHex = '#ede2ca',
  woodHex = '#4a301e',
  repeatX = 1,
  repeatY = 1,
  paintWindows = true,
): THREE.CanvasTexture {
  const S = 512;
  const k = document.createElement('canvas');
  k.width = k.height = S;
  const x = k.getContext('2d')!;
  x.fillStyle = plasterHex;
  x.fillRect(0, 0, S, S);

  // Warm plaster grain & weathering
  for (let i = 0; i < 2200; i++) {
    x.fillStyle = i % 2 ? 'rgba(255,255,255,0.07)' : 'rgba(110,85,55,0.07)';
    x.fillRect(Math.random() * S, Math.random() * S, 3, 3);
  }
  const grad = x.createLinearGradient(0, 0, 0, S);
  grad.addColorStop(0, 'rgba(0,0,0,0.12)');
  grad.addColorStop(0.2, 'rgba(0,0,0,0)');
  grad.addColorStop(0.85, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(40,25,10,0.18)');
  x.fillStyle = grad;
  x.fillRect(0, 0, S, S);

  // Dark oak half-timber frame & diagonal cross-bracing
  const beamW = 28;
  x.fillStyle = woodHex;
  x.fillRect(0, 0, S, beamW);
  x.fillRect(0, S / 2 - beamW / 2, S, beamW);
  x.fillRect(0, S - beamW, S, beamW);
  x.fillRect(0, 0, beamW, S);
  x.fillRect(S / 2 - beamW / 2, 0, beamW, S);
  x.fillRect(S - beamW, 0, beamW, S);

  x.strokeStyle = woodHex;
  x.lineWidth = 22;
  x.beginPath();
  x.moveTo(beamW * 0.5, S / 2);
  x.lineTo(S / 2, beamW * 0.5);
  x.moveTo(S - beamW * 0.5, S / 2);
  x.lineTo(S / 2, beamW * 0.5);
  x.stroke();

  // Warm medieval window panes set into upper bays
  const drawWin = (wx: number, wy: number) => {
    x.fillStyle = '#2e1d12';
    x.fillRect(wx - 6, wy - 6, 92, 108);
    x.fillStyle = '#ffe59c';
    x.fillRect(wx, wy, 80, 96);
    x.fillStyle = '#3d2819';
    x.fillRect(wx + 37, wy, 6, 96);
    x.fillRect(wx, wy + 45, 80, 6);
  };
  if (paintWindows) {
    drawWin(84, 72);
    drawWin(348, 72);
  }

  return finalizeColorTex(k, anisotropy, repeatX, repeatY);
}

export function createRoofTileTexture(
  anisotropy: number,
  tileHex = '#9e3e34',
  repeatX = 3,
  repeatY = 3,
): THREE.CanvasTexture {
  const S = 512;
  const k = document.createElement('canvas');
  k.width = k.height = S;
  const x = k.getContext('2d')!;
  x.fillStyle = tileHex;
  x.fillRect(0, 0, S, S);

  const rows = 10;
  const cols = 8;
  const w = S / cols;
  const h = S / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (w * 0.5);
    for (let c = -1; c <= cols; c++) {
      const tx = c * w + off;
      const ty = r * h;
      x.fillStyle = (r + c) % 3 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,255,255,0.06)';
      x.fillRect(tx + 2, ty + 2, w - 4, h - 4);
      x.fillStyle = 'rgba(0,0,0,0.34)';
      x.fillRect(tx, ty + h - 5, w, 5);
      x.fillStyle = 'rgba(255,245,220,0.16)';
      x.fillRect(tx + 2, ty + 2, w - 4, 3);
    }
  }
  return finalizeColorTex(k, anisotropy, repeatX, repeatY);
}

export function createCobbleRoadTexture(anisotropy: number, repeatX = 2, repeatY = 8): THREE.CanvasTexture {
  const S = 512;
  const k = document.createElement('canvas');
  k.width = k.height = S;
  const x = k.getContext('2d')!;
  x.fillStyle = '#5c544a';
  x.fillRect(0, 0, S, S);

  // Raised stone curbs along left & right edges
  x.fillStyle = '#c8bca6';
  x.fillRect(0, 0, 32, S);
  x.fillRect(S - 32, 0, 32, S);
  x.fillStyle = 'rgba(0,0,0,0.22)';
  x.fillRect(30, 0, 5, S);
  x.fillRect(S - 35, 0, 5, S);

  const tones = ['#9d9487', '#aca293', '#8c8478', '#b8ae9e'];
  const rows = 14;
  const cols = 10;
  const w = (S - 72) / cols;
  const h = S / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (w * 0.45);
    for (let c = 0; c < cols; c++) {
      const sx = 36 + c * w + (c > 0 && c < cols - 1 ? off * 0.4 : 0);
      const sy = r * h + 2.5;
      x.fillStyle = tones[(r * 7 + c * 3) % tones.length];
      x.fillRect(sx + 2, sy, w - 5, h - 5);
      x.fillStyle = 'rgba(255,250,240,0.16)';
      x.fillRect(sx + 2, sy, w - 5, 3);
    }
  }
  // Center royal gilded stone runner line
  x.fillStyle = 'rgba(220,196,136,0.34)';
  x.fillRect(S / 2 - 14, 0, 28, S);

  return finalizeColorTex(k, anisotropy, repeatX, repeatY);
}

export function createDirtRoadTexture(anisotropy: number, repeatX = 1, repeatY = 10): THREE.CanvasTexture {
  const S = 512;
  const k = document.createElement('canvas');
  k.width = k.height = S;
  const x = k.getContext('2d')!;
  x.fillStyle = '#b99664';
  x.fillRect(0, 0, S, S);

  // Soft grassy shoulders + darker worn wagon tracks
  const edgeL = x.createLinearGradient(0, 0, 72, 0);
  edgeL.addColorStop(0, '#5a8e3c');
  edgeL.addColorStop(1, 'rgba(90,142,60,0)');
  x.fillStyle = edgeL;
  x.fillRect(0, 0, 72, S);

  const edgeR = x.createLinearGradient(S - 72, 0, S, 0);
  edgeR.addColorStop(0, 'rgba(90,142,60,0)');
  edgeR.addColorStop(1, '#5a8e3c');
  x.fillStyle = edgeR;
  x.fillRect(S - 72, 0, 72, S);

  x.fillStyle = 'rgba(116,84,48,0.28)';
  x.fillRect(140, 0, 44, S);
  x.fillRect(S - 184, 0, 44, S);

  for (let i = 0; i < 1800; i++) {
    x.fillStyle = i % 3 === 0 ? '#8e6c42' : '#d5b786';
    x.globalAlpha = 0.28;
    x.fillRect(52 + Math.random() * (S - 104), Math.random() * S, 3 + Math.random() * 5, 3 + Math.random() * 4);
  }
  x.globalAlpha = 1;
  return finalizeColorTex(k, anisotropy, repeatX, repeatY);
}

export function createBookshelfTexture(anisotropy: number): THREE.CanvasTexture {
  const S = 512;
  const k = document.createElement('canvas');
  k.width = k.height = S;
  const x = k.getContext('2d')!;
  x.fillStyle = '#2d1c12';
  x.fillRect(0, 0, S, S);

  const spines = ['#8f2d38', '#2b5ea8', '#3c7d48', '#6e4290', '#b57b2e', '#1e4e58', '#7a3b2e'];
  const shelves = 5;
  const sh = S / shelves;
  for (let s = 0; s < shelves; s++) {
    const sy = s * sh;
    x.fillStyle = '#1d110a';
    x.fillRect(12, sy + 12, S - 24, sh - 22);
    let bx = 18;
    let idx = s * 11;
    while (bx < S - 36) {
      const bw = 16 + ((idx * 7) % 14);
      const bh = sh - 28 - ((idx * 5) % 14);
      x.fillStyle = spines[idx % spines.length];
      x.fillRect(bx, sy + sh - 10 - bh, bw - 2, bh);
      x.fillStyle = '#e6c14a';
      x.fillRect(bx + 2, sy + sh - 10 - bh + 8, bw - 6, 3);
      x.fillRect(bx + 2, sy + sh - 22, bw - 6, 3);
      bx += bw;
      idx++;
    }
    x.fillStyle = '#5c3a22';
    x.fillRect(0, sy + sh - 12, S, 12);
    x.fillStyle = '#784e30';
    x.fillRect(0, sy + sh - 12, S, 3);
  }
  return finalizeColorTex(k, anisotropy, 2, 2);
}

export function createStainedGlassTexture(anisotropy: number): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const k = document.createElement('canvas');
  k.width = W;
  k.height = H;
  const x = k.getContext('2d')!;

  // Rich cathedral jewel-tone background gradient
  const bg = x.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#ffd97a');
  bg.addColorStop(0.22, '#f07442');
  bg.addColorStop(0.45, '#2b67c4');
  bg.addColorStop(0.72, '#1f4f96');
  bg.addColorStop(1, '#3b245e');
  x.fillStyle = bg;
  x.fillRect(0, 0, W, H);

  // Subtle vertical translucent glass panes
  const cols = [
    '#346bc0', '#d64545', '#e8aa3c', '#2e9c7f',
    '#2a5ab0', '#f0c45c', '#9c3d8e', '#3278c8',
  ];
  // Diamond quarry leaded glass lattice across the main body
  const dw = 32;
  const dh = 40;
  for (let row = -1; row <= Math.ceil(H / dh) + 1; row++) {
    for (let col = -1; col <= Math.ceil(W / dw) + 1; col++) {
      const cx = col * dw + (row % 2 === 0 ? 0 : dw / 2);
      const cy = row * dh;
      const inBorder = cx < 34 || cx > W - 34;
      const idx = Math.abs(row * 5 + col * 3) % cols.length;
      x.beginPath();
      x.moveTo(cx, cy - dh / 2);
      x.lineTo(cx + dw / 2, cy);
      x.lineTo(cx, cy + dh / 2);
      x.lineTo(cx - dw / 2, cy);
      x.closePath();
      if (inBorder) {
        x.fillStyle = row % 2 === 0 ? '#b82e3f' : '#e6a83a';
      } else {
        x.fillStyle = cols[idx];
      }
      x.globalAlpha = inBorder ? 0.85 : 0.72;
      x.fill();
      x.globalAlpha = 1;
      x.strokeStyle = '#15131c';
      x.lineWidth = 3;
      x.stroke();
    }
  }

  // Luminous border band framing the lancet
  x.strokeStyle = '#14121a';
  x.lineWidth = 10;
  x.strokeRect(5, 5, W - 10, H - 10);
  x.strokeStyle = '#f2c35a';
  x.lineWidth = 5;
  x.strokeRect(20, 20, W - 40, H - 40);
  x.strokeStyle = '#14121a';
  x.lineWidth = 3;
  x.strokeRect(23, 23, W - 46, H - 46);

  // Upper arch trefoil / rose medallion
  const my = 128;
  const radGrad = x.createRadialGradient(W / 2, my, 8, W / 2, my, 68);
  radGrad.addColorStop(0, '#fff7d1');
  radGrad.addColorStop(0.38, '#f4b542');
  radGrad.addColorStop(0.7, '#cf384d');
  radGrad.addColorStop(1, '#264d9e');
  x.beginPath();
  x.arc(W / 2, my, 66, 0, Math.PI * 2);
  x.fillStyle = radGrad;
  x.fill();
  x.lineWidth = 6;
  x.strokeStyle = '#14121a';
  x.stroke();

  // 8 jewel petals inside the upper medallion
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const px = W / 2 + Math.cos(a) * 38;
    const py = my + Math.sin(a) * 38;
    x.beginPath();
    x.arc(px, py, 16, 0, Math.PI * 2);
    x.fillStyle = i % 2 === 0 ? '#79e0ff' : '#ffd86b';
    x.fill();
    x.lineWidth = 3.5;
    x.strokeStyle = '#14121a';
    x.stroke();
  }
  // Golden clover cross inside medallion center
  x.beginPath();
  x.arc(W / 2, my, 18, 0, Math.PI * 2);
  x.fillStyle = '#fff3be';
  x.fill();
  x.lineWidth = 4;
  x.strokeStyle = '#14121a';
  x.stroke();

  // Lower radiant golden cross motif
  const cy = 328;
  x.fillStyle = '#ffe18c';
  x.fillRect(W / 2 - 14, cy - 84, 28, 168);
  x.fillRect(W / 2 - 58, cy - 28, 116, 28);
  x.strokeStyle = '#14121a';
  x.lineWidth = 5;
  x.strokeRect(W / 2 - 14, cy - 84, 28, 168);
  x.strokeRect(W / 2 - 58, cy - 28, 116, 28);

  // Subtle ruby accent jewel at cross intersection
  x.beginPath();
  x.arc(W / 2, cy - 14, 14, 0, Math.PI * 2);
  x.fillStyle = '#e03a4e';
  x.fill();
  x.stroke();

  // Horizontal iron saddle bars
  x.strokeStyle = '#121018';
  x.lineWidth = 6;
  for (let y = 84; y < H; y += 84) {
    x.beginPath();
    x.moveTo(0, y);
    x.lineTo(W, y);
    x.stroke();
  }

  // Soft interior highlight glow sheen
  const sheen = x.createRadialGradient(W / 2, H * 0.42, 18, W / 2, H * 0.42, H * 0.56);
  sheen.addColorStop(0, 'rgba(255,246,200,0.22)');
  sheen.addColorStop(1, 'rgba(10,12,24,0.24)');
  x.fillStyle = sheen;
  x.fillRect(0, 0, W, H);

  return finalizeColorTex(k, anisotropy);
}

export function createRoseWindowTexture(anisotropy: number): THREE.CanvasTexture {
  const S = 512;
  const cx = S / 2;
  const cy = S / 2;
  const k = document.createElement('canvas');
  k.width = S;
  k.height = S;
  const x = k.getContext('2d')!;

  // Deep obsidian lead backing
  x.fillStyle = '#14121c';
  x.fillRect(0, 0, S, S);

  // Rich radial glow field
  const bg = x.createRadialGradient(cx, cy, 12, cx, cy, 246);
  bg.addColorStop(0, '#fff7cf');
  bg.addColorStop(0.28, '#f5ba42');
  bg.addColorStop(0.55, '#d1384f');
  bg.addColorStop(0.8, '#2856a8');
  bg.addColorStop(1, '#1b1d36');
  x.beginPath();
  x.arc(cx, cy, 246, 0, Math.PI * 2);
  x.fillStyle = bg;
  x.fill();

  const petals = 12;
  const palette = ['#e6424f', '#2e72d4', '#f2b843', '#2ca68a', '#9644b0', '#e87838'];

  // Outer ring of 12 glowing lancet petals
  for (let i = 0; i < petals; i++) {
    const a0 = (i / petals) * Math.PI * 2;
    const a1 = ((i + 1) / petals) * Math.PI * 2;
    const am = (a0 + a1) / 2;

    x.beginPath();
    x.moveTo(cx + Math.cos(a0) * 92, cy + Math.sin(a0) * 92);
    x.lineTo(cx + Math.cos(a0) * 204, cy + Math.sin(a0) * 204);
    x.arc(cx, cy, 204, a0, a1);
    x.lineTo(cx + Math.cos(a1) * 92, cy + Math.sin(a1) * 92);
    x.arc(cx, cy, 92, a1, a0, true);
    x.closePath();
    x.fillStyle = palette[i % palette.length];
    x.fill();
    x.strokeStyle = '#14121a';
    x.lineWidth = 7;
    x.stroke();

    // Inner bright teardrop highlight
    const tx = cx + Math.cos(am) * 148;
    const ty = cy + Math.sin(am) * 148;
    x.beginPath();
    x.arc(tx, ty, 19, 0, Math.PI * 2);
    x.fillStyle = i % 2 === 0 ? '#ffe896' : '#8ae8ff';
    x.fill();
    x.lineWidth = 4;
    x.strokeStyle = '#14121a';
    x.stroke();

    // Outer scalloped eyelet circle
    const ex = cx + Math.cos(am) * 222;
    const ey = cy + Math.sin(am) * 222;
    x.beginPath();
    x.arc(ex, ey, 16, 0, Math.PI * 2);
    x.fillStyle = i % 2 === 0 ? '#ffd86b' : '#ff6b78';
    x.fill();
    x.lineWidth = 4;
    x.strokeStyle = '#14121a';
    x.stroke();
  }

  // Concentric iron lead rings
  [92, 198, 240].forEach((r, idx) => {
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.strokeStyle = '#121018';
    x.lineWidth = idx === 2 ? 12 : 8;
    x.stroke();
  });

  // Inner luminous quatrefoil / clover rosette
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    x.beginPath();
    x.arc(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44, 34, 0, Math.PI * 2);
    x.fillStyle = i % 2 === 0 ? '#ffe79e' : '#ff9f4a';
    x.fill();
    x.lineWidth = 6;
    x.strokeStyle = '#14121a';
    x.stroke();
  }

  // Central white-gold cross medallion
  x.beginPath();
  x.arc(cx, cy, 34, 0, Math.PI * 2);
  x.fillStyle = '#fff9de';
  x.fill();
  x.lineWidth = 6;
  x.strokeStyle = '#14121a';
  x.stroke();

  x.fillStyle = '#d63e4a';
  x.fillRect(cx - 8, cy - 22, 16, 44);
  x.fillRect(cx - 22, cy - 8, 44, 16);
  x.strokeStyle = '#14121a';
  x.lineWidth = 3;
  x.strokeRect(cx - 8, cy - 22, 16, 44);
  x.strokeRect(cx - 22, cy - 8, 44, 16);

  return finalizeColorTex(k, anisotropy);
}

/**
 * Generates a warm candlelit diamond-quarry leaded casement window texture
 * with interior glow gradient, beveled dark lead cames, subtle mullion shadows, and iron saddle bars.
 */
export function createLeadedWindowTexture(anisotropy = 4, glowHex = '#ffda78'): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = 256;
  k.height = 384;
  const x = k.getContext('2d')!;

  // Warm interior candlelight backdrop fading cooler/darker near the recessed jambs
  const bg = x.createRadialGradient(128, 178, 18, 128, 192, 215);
  bg.addColorStop(0, '#fff7d4');
  bg.addColorStop(0.32, glowHex);
  bg.addColorStop(0.7, '#d48e32');
  bg.addColorStop(1, '#5d3418');
  x.fillStyle = bg;
  x.fillRect(0, 0, k.width, k.height);

  // Subtle hand-blown crown glass tint variation across panes
  const step = 42;
  for (let row = -1; row < 12; row++) {
    for (let col = -1; col < 8; col++) {
      const cx = col * step + (row % 2 ? step / 2 : 0);
      const cy = row * (step * 0.72);
      const shade = ((row * 7 + col * 13) & 3) * 0.04;
      x.fillStyle = shade > 0.06 ? 'rgba(255,248,215,0.22)' : 'rgba(120,62,18,0.12)';
      x.beginPath();
      x.moveTo(cx, cy - step * 0.36);
      x.lineTo(cx + step * 0.5, cy);
      x.lineTo(cx, cy + step * 0.36);
      x.lineTo(cx - step * 0.5, cy);
      x.closePath();
      x.fill();
    }
  }

  // Dark beveled lead cames forming classic medieval diamond quarries
  x.strokeStyle = '#1c1714';
  x.lineWidth = 4;
  for (let i = -10; i < 14; i++) {
    x.beginPath();
    x.moveTo(i * 42, 0);
    x.lineTo(i * 42 + 270, 384);
    x.stroke();

    x.beginPath();
    x.moveTo(i * 42 + 270, 0);
    x.lineTo(i * 42, 384);
    x.stroke();
  }

  // Faint inner specular highlights along lead diamonds
  x.strokeStyle = 'rgba(255,246,210,0.25)';
  x.lineWidth = 1.5;
  for (let i = -10; i < 14; i++) {
    x.beginPath();
    x.moveTo(i * 42 + 3, 0);
    x.lineTo(i * 42 + 273, 384);
    x.stroke();
  }

  // Horizontal iron saddle bars for authentic medieval glazing depth
  [96, 192, 288].forEach((by) => {
    x.fillStyle = 'rgba(18,15,14,0.82)';
    x.fillRect(0, by - 3, 256, 6);
  });

  // Soft interior edge vignette mimicking recessed stone/timber reveal shadows
  const vig = x.createLinearGradient(0, 0, 0, 384);
  vig.addColorStop(0, 'rgba(22,14,10,0.48)');
  vig.addColorStop(0.14, 'rgba(22,14,10,0)');
  vig.addColorStop(0.86, 'rgba(22,14,10,0)');
  vig.addColorStop(1, 'rgba(22,14,10,0.45)');
  x.fillStyle = vig;
  x.fillRect(0, 0, 256, 384);

  const sideVig = x.createLinearGradient(0, 0, 256, 0);
  sideVig.addColorStop(0, 'rgba(22,14,10,0.46)');
  sideVig.addColorStop(0.14, 'rgba(22,14,10,0)');
  sideVig.addColorStop(0.86, 'rgba(22,14,10,0)');
  sideVig.addColorStop(1, 'rgba(22,14,10,0.46)');
  x.fillStyle = sideVig;
  x.fillRect(0, 0, 256, 384);

  return finalizeColorTex(k, anisotropy);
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
 * Generates a crisp 32x32 Minecraft-style pixel-art face texture with NearestFilter:
 * blocky pixel sclera, colored irises, dark pupils, eye highlights, brows, and facial details.
 */
export function createVoxelFaceTexture(opts: VoxelFaceOptions, anisotropy: number): THREE.CanvasTexture {
  const S = 32;
  const k = document.createElement('canvas');
  k.width = S;
  k.height = S;
  const x = k.getContext('2d')!;
  x.imageSmoothingEnabled = false;

  // Base pixel skin + subtle chin/cheek shade
  x.fillStyle = opts.skinHex;
  x.fillRect(0, 0, S, S);
  x.fillStyle = 'rgba(0, 0, 0, 0.08)';
  x.fillRect(0, 28, S, 4);
  x.fillStyle = 'rgba(255, 255, 255, 0.06)';
  x.fillRect(4, 6, 24, 6);

  if (opts.blush) {
    x.fillStyle = 'rgba(235, 96, 120, 0.42)';
    x.fillRect(3, 19, 5, 2);
    x.fillRect(24, 19, 5, 2);
  }

  if (opts.stubble) {
    x.fillStyle = 'rgba(20, 18, 24, 0.25)';
    x.fillRect(4, 22, 24, 10);
    for (let px = 5; px < 27; px += 3) {
      x.fillRect(px, 24 + (px % 2), 1, 1);
      x.fillRect(px + 1, 27 + (px % 2), 1, 1);
    }
  }

  // Pixel eyebrows
  x.fillStyle = opts.browHex;
  x.fillRect(4, 10, 7, 2);
  x.fillRect(21, 10, 7, 2);

  // Crisp blocky Minecraft-style eyes (left x=5..11, right x=21..27, y=13..18)
  const drawPixelEye = (ex: number, innerSide: number) => {
    // Upper lash border
    x.fillStyle = '#181420';
    x.fillRect(ex, 12, 6, 1);
    // White sclera
    x.fillStyle = '#f8f6f0';
    x.fillRect(ex, 13, 6, 5);
    // Colored iris block shifted slightly toward center
    const ix = ex + (innerSide > 0 ? 2 : 0);
    x.fillStyle = opts.eyeHex;
    x.fillRect(ix, 13, 4, 5);
    // Dark pupil core
    x.fillStyle = '#0e0c14';
    x.fillRect(ix + 1, 14, 2, 3);
    // Crisp 1px eye sparkle
    x.fillStyle = '#ffffff';
    x.fillRect(ix, 13, 1, 1);
  };
  drawPixelEye(5, 1);
  drawPixelEye(21, -1);

  // Subtle pixel nose shadow & mouth
  x.fillStyle = 'rgba(110, 62, 42, 0.35)';
  x.fillRect(15, 19, 2, 2);

  x.fillStyle = '#743c3c';
  if (opts.smirk) {
    x.fillRect(13, 24, 5, 2);
    x.fillRect(18, 23, 2, 2);
  } else {
    x.fillRect(13, 24, 6, 2);
  }

  // Facial scar (e.g. Revchi)
  if (opts.scar) {
    x.fillStyle = '#a01e32';
    for (let i = 0; i < 12; i++) {
      x.fillRect(21 + Math.floor(i * 0.45), 9 + i, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createDungeonWallTexture(anisotropy: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = k.height = 256;
  const x = k.getContext('2d')!;
  x.fillStyle = '#26232e';
  x.fillRect(0, 0, 256, 256);
  const rows = 4;
  const h = 256 / rows;
  const w = 128;
  const shades = ['#4a4654', '#403c4a', '#524d5e', '#3a3643', '#464253'];
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (w * 0.5);
    for (let c = -1; c <= 2; c++) {
      x.fillStyle = shades[(r * 2 + c + 6) % shades.length];
      x.fillRect(c * w + off + 3, r * h + 3, w - 6, h - 6);
      x.fillStyle = 'rgba(200,190,225,0.13)';
      x.fillRect(c * w + off + 3, r * h + 3, w - 6, 3);
      x.fillStyle = 'rgba(0,0,0,0.22)';
      x.fillRect(c * w + off + 3, r * h + h - 7, w - 6, 4);
    }
  }
  // Damp moss patches, speckle & hairline cracks
  for (let i = 0; i < 14; i++) {
    x.fillStyle = 'rgba(70,120,100,0.16)';
    x.beginPath();
    x.arc(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 14, 0, Math.PI * 2);
    x.fill();
  }
  for (let i = 0; i < 900; i++) {
    x.fillStyle = i % 2 ? 'rgba(210,200,235,0.07)' : 'rgba(0,0,0,0.12)';
    x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  x.strokeStyle = 'rgba(10,8,14,0.55)';
  x.lineWidth = 1.2;
  for (let i = 0; i < 6; i++) {
    let cx = Math.random() * 256;
    let cy = Math.random() * 256;
    x.beginPath();
    x.moveTo(cx, cy);
    for (let s = 0; s < 4; s++) {
      cx += (Math.random() - 0.5) * 22;
      cy += 8 + Math.random() * 14;
      x.lineTo(cx, cy);
    }
    x.stroke();
  }
  return finalizeColorTex(k, anisotropy, repeatX, repeatY);
}

export function createDungeonFloorTexture(anisotropy: number, repeatX = 6, repeatY = 6): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = k.height = 256;
  const x = k.getContext('2d')!;
  x.fillStyle = '#1c1a22';
  x.fillRect(0, 0, 256, 256);
  const n = 4;
  const t = 256 / n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      x.fillStyle = (r + c) % 2 ? '#3d3a48' : '#34313f';
      x.fillRect(c * t + 2, r * t + 2, t - 4, t - 4);
      x.fillStyle = 'rgba(190,180,225,0.12)';
      x.fillRect(c * t + 2, r * t + 2, t - 4, 3);
      x.fillRect(c * t + 2, r * t + 2, 3, t - 4);
      x.fillStyle = 'rgba(0,0,0,0.25)';
      x.fillRect(c * t + 2, r * t + t - 6, t - 4, 4);
    }
  }
  for (let i = 0; i < 700; i++) {
    x.fillStyle = i % 2 ? 'rgba(210,200,240,0.06)' : 'rgba(0,0,0,0.12)';
    x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Faint glowing mana veins running through the joints
  x.strokeStyle = 'rgba(108,232,255,0.22)';
  x.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const p = (Math.floor(Math.random() * n) * t) | 0;
    x.beginPath();
    if (i % 2) {
      x.moveTo(p, Math.random() * 256);
      x.lineTo(p, Math.random() * 256);
    } else {
      x.moveTo(Math.random() * 256, p);
      x.lineTo(Math.random() * 256, p);
    }
    x.stroke();
  }
  x.strokeStyle = 'rgba(8,6,12,0.6)';
  x.lineWidth = 1.1;
  for (let i = 0; i < 5; i++) {
    let cx = Math.random() * 256;
    let cy = Math.random() * 256;
    x.beginPath();
    x.moveTo(cx, cy);
    for (let s = 0; s < 4; s++) {
      cx += (Math.random() - 0.5) * 26;
      cy += (Math.random() - 0.5) * 26;
      x.lineTo(cx, cy);
    }
    x.stroke();
  }
  return finalizeColorTex(k, anisotropy, repeatX, repeatY);
}

/**
 * Generates a crisp gold Black Bulls squad crest (bull skull + curved horns + jaw)
 * on a transparent background for cloaks and Asta's headband.
 */
export function createBlackBullsCrestTexture(anisotropy = 4): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = 256;
  k.height = 256;
  const x = k.getContext('2d')!;
  x.clearRect(0, 0, 256, 256);

  const gold = '#d8b45c';
  const goldLight = '#f0d788';
  const goldDark = '#9e7c34';
  const dark = '#1b1715';

  // Helper to stroke the bull skull emblem symmetrically
  const drawHalf = (sign: number) => {
    x.save();
    x.translate(128, 128);
    x.scale(sign, 1);

    // Sweeping outer curved horn
    x.beginPath();
    x.moveTo(22, -52);
    x.bezierCurveTo(58, -74, 88, -62, 92, -30);
    x.bezierCurveTo(96, -8, 86, 12, 70, 22);
    x.bezierCurveTo(76, 4, 72, -16, 62, -26);
    x.bezierCurveTo(48, -36, 32, -36, 24, -22);
    x.closePath();
    x.fillStyle = gold;
    x.fill();
    x.lineWidth = 5;
    x.strokeStyle = dark;
    x.stroke();

    // Inner horn highlight curve
    x.beginPath();
    x.moveTo(30, -48);
    x.quadraticCurveTo(66, -58, 78, -30);
    x.lineWidth = 4;
    x.strokeStyle = goldLight;
    x.stroke();

    // Lower ear/cheek horn flange
    x.beginPath();
    x.moveTo(46, -12);
    x.quadraticCurveTo(78, -4, 74, 24);
    x.quadraticCurveTo(58, 30, 44, 18);
    x.closePath();
    x.fillStyle = goldDark;
    x.fill();
    x.lineWidth = 4;
    x.strokeStyle = dark;
    x.stroke();

    // Cranium & cheekbone skull contour
    x.beginPath();
    x.moveTo(0, -64);
    x.quadraticCurveTo(38, -60, 46, -24);
    x.quadraticCurveTo(54, 14, 38, 42);
    x.quadraticCurveTo(30, 74, 18, 86);
    x.lineTo(0, 82);
    x.closePath();
    x.fillStyle = gold;
    x.fill();
    x.lineWidth = 4;
    x.strokeStyle = dark;
    x.stroke();

    // Recessed inner dark skull mask so it matches the iconic hollow stencil look
    x.beginPath();
    x.moveTo(0, -48);
    x.quadraticCurveTo(28, -44, 34, -18);
    x.quadraticCurveTo(40, 12, 26, 34);
    x.quadraticCurveTo(18, 56, 12, 68);
    x.lineTo(0, 66);
    x.closePath();
    x.fillStyle = dark;
    x.fill();

    // Forehead brow filigree plate
    x.beginPath();
    x.moveTo(0, -46);
    x.quadraticCurveTo(22, -40, 26, -24);
    x.quadraticCurveTo(14, -18, 4, -30);
    x.lineTo(0, -24);
    x.closePath();
    x.fillStyle = goldLight;
    x.fill();

    // Angular eye socket rim + nasal bridge line
    x.beginPath();
    x.moveTo(10, -8);
    x.lineTo(28, -14);
    x.lineTo(26, 6);
    x.lineTo(12, 8);
    x.closePath();
    x.fillStyle = gold;
    x.fill();

    // Cheek/snout ridge
    x.beginPath();
    x.moveTo(6, 20);
    x.lineTo(20, 14);
    x.lineTo(18, 44);
    x.lineTo(6, 48);
    x.closePath();
    x.fillStyle = gold;
    x.fill();

    // Lower jaw & tusk notches
    x.beginPath();
    x.moveTo(2, 56);
    x.lineTo(16, 52);
    x.lineTo(14, 72);
    x.lineTo(6, 66);
    x.lineTo(2, 74);
    x.closePath();
    x.fillStyle = gold;
    x.fill();

    // Outer ornate bottom scroll curl
    x.beginPath();
    x.moveTo(22, 64);
    x.quadraticCurveTo(40, 74, 34, 92);
    x.quadraticCurveTo(20, 98, 12, 86);
    x.lineWidth = 6;
    x.strokeStyle = gold;
    x.stroke();

    x.restore();
  };

  drawHalf(1);
  drawHalf(-1);

  // Center diamond crown mark
  x.fillStyle = dark;
  x.beginPath();
  x.moveTo(128, 72);
  x.lineTo(138, 86);
  x.lineTo(128, 98);
  x.lineTo(118, 86);
  x.closePath();
  x.fill();
  x.fillStyle = goldLight;
  x.beginPath();
  x.moveTo(128, 78);
  x.lineTo(133, 86);
  x.lineTo(128, 92);
  x.lineTo(123, 86);
  x.closePath();
  x.fill();

  // Snout bottom septum
  x.fillStyle = dark;
  x.fillRect(123, 182, 10, 14);

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates the front face of Asta's charcoal headband with the crimson jagged 4-point star
 * on viewer-left and the gold Black Bulls bull-skull emblem on viewer-right.
 */
export function createAstaHeadbandTexture(anisotropy = 4): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = 512;
  k.height = 96;
  const x = k.getContext('2d')!;

  // Rich matte dark charcoal cloth wrap with subtle weave bands
  x.fillStyle = '#262326';
  x.fillRect(0, 0, k.width, k.height);
  x.fillStyle = 'rgba(255,255,255,0.06)';
  x.fillRect(0, 0, k.width, 10);
  x.fillStyle = 'rgba(0,0,0,0.28)';
  x.fillRect(0, k.height - 12, k.width, 12);
  x.strokeStyle = 'rgba(255,255,255,0.04)';
  x.lineWidth = 2;
  for (let py = 18; py < k.height - 16; py += 16) {
    x.beginPath();
    x.moveTo(0, py);
    x.lineTo(k.width, py);
    x.stroke();
  }

  // Crimson 4-point star + jagged brushstroke streaks on viewer-left (character right)
  x.save();
  x.translate(122, 48);
  x.rotate(-0.14);
  x.fillStyle = '#c82b32';
  x.beginPath();
  x.moveTo(-76, -2);
  x.lineTo(-28, -10);
  x.lineTo(-14, -22);
  x.lineTo(0, -34);
  x.lineTo(14, -14);
  x.lineTo(34, -10);
  x.lineTo(82, -2);
  x.lineTo(34, 8);
  x.lineTo(18, 22);
  x.lineTo(0, 34);
  x.lineTo(-16, 14);
  x.lineTo(-34, 10);
  x.closePath();
  x.fill();
  // Dark ink edge accent
  x.lineWidth = 2.5;
  x.strokeStyle = '#621116';
  x.stroke();
  x.restore();

  // Gold Black Bulls emblem stamped on viewer-right (character left)
  const crestTex = createBlackBullsCrestTexture(anisotropy);
  const crestCanvas = crestTex.image as HTMLCanvasElement;
  x.drawImage(crestCanvas, 356, 10, 76, 76);
  crestTex.dispose();

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp anime-voxel face texture for Asta matching the turnaround sheet:
 * bright emerald-green eyes with highlights, fierce angled brows, warm skin shading,
 * and wide confident open grin.
 */
export function createAstaFaceTexture(anisotropy = 4): THREE.CanvasTexture {
  const S = 256;
  const k = document.createElement('canvas');
  k.width = S;
  k.height = S;
  const x = k.getContext('2d')!;

  // Warm peach skin base
  x.fillStyle = '#f0c9a5';
  x.fillRect(0, 0, S, S);

  // Forehead shadow cast by headband & subtle chin shade
  const topShade = x.createLinearGradient(0, 0, 0, 96);
  topShade.addColorStop(0, 'rgba(130, 74, 48, 0.24)');
  topShade.addColorStop(1, 'rgba(130, 74, 48, 0)');
  x.fillStyle = topShade;
  x.fillRect(0, 0, S, 96);

  const sideShade = x.createLinearGradient(0, 0, S, 0);
  sideShade.addColorStop(0, 'rgba(160, 88, 60, 0.14)');
  sideShade.addColorStop(0.12, 'rgba(160, 88, 60, 0)');
  sideShade.addColorStop(0.88, 'rgba(160, 88, 60, 0)');
  sideShade.addColorStop(1, 'rgba(160, 88, 60, 0.14)');
  x.fillStyle = sideShade;
  x.fillRect(0, 0, S, S);

  x.fillStyle = 'rgba(175, 92, 66, 0.16)';
  x.fillRect(0, 232, S, 24);

  // Expressive anime eyes (mirrored left & right)
  const drawEye = (cx: number, sign: number) => {
    x.save();
    x.translate(cx, 128);
    x.scale(sign, 1);

    // White sclera shape
    x.beginPath();
    x.moveTo(-34, -8);
    x.quadraticCurveTo(-8, -28, 30, -14);
    x.lineTo(32, 16);
    x.quadraticCurveTo(2, 24, -30, 14);
    x.closePath();
    x.fillStyle = '#fcfaf6';
    x.fill();

    // Soft eyelid shadow
    x.beginPath();
    x.moveTo(-34, -8);
    x.quadraticCurveTo(-8, -28, 30, -14);
    x.lineTo(30, -4);
    x.quadraticCurveTo(-6, -16, -32, -2);
    x.closePath();
    x.fillStyle = 'rgba(120, 130, 145, 0.25)';
    x.fill();

    // Bright emerald-green iris clipped inside sclera
    x.save();
    x.beginPath();
    x.moveTo(-34, -8);
    x.quadraticCurveTo(-8, -28, 30, -14);
    x.lineTo(32, 16);
    x.quadraticCurveTo(2, 24, -30, 14);
    x.closePath();
    x.clip();

    const irisX = 6;
    const irisY = 2;
    const ig = x.createLinearGradient(irisX, irisY - 18, irisX, irisY + 18);
    ig.addColorStop(0, '#1e6e42');
    ig.addColorStop(0.55, '#34b566');
    ig.addColorStop(1, '#68e88c');
    x.fillStyle = ig;
    x.beginPath();
    x.ellipse(irisX, irisY, 18, 22, 0, 0, Math.PI * 2);
    x.fill();
    x.lineWidth = 3;
    x.strokeStyle = '#183a26';
    x.stroke();

    // Dark pupil
    x.fillStyle = '#102418';
    x.beginPath();
    x.ellipse(irisX, irisY + 2, 7.5, 10, 0, 0, Math.PI * 2);
    x.fill();

    // Crisp anime sparkles
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(irisX - 7, irisY - 8, 5.2, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.arc(irisX + 7, irisY + 8, 2.8, 0, Math.PI * 2);
    x.fill();
    x.restore();

    // Thick dark upper & outer lash outline
    x.strokeStyle = '#1a1518';
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.lineWidth = 8;
    x.beginPath();
    x.moveTo(-36, -6);
    x.quadraticCurveTo(-8, -30, 32, -13);
    x.stroke();
    x.lineWidth = 3.5;
    x.beginPath();
    x.moveTo(-30, 14);
    x.quadraticCurveTo(2, 23, 30, 16);
    x.stroke();

    // Determined angled ash-blonde eyebrow
    x.beginPath();
    x.moveTo(-38, -28);
    x.lineTo(36, -12);
    x.lineTo(34, -22);
    x.lineTo(-34, -40);
    x.closePath();
    x.fillStyle = '#a89a78';
    x.fill();
    x.lineWidth = 3.2;
    x.strokeStyle = '#2e261e';
    x.stroke();

    x.restore();
  };

  drawEye(68, 1);
  drawEye(188, -1);

  // Subtle nose bridge mark
  x.fillStyle = '#c48668';
  x.beginPath();
  x.moveTo(124, 152);
  x.lineTo(132, 152);
  x.lineTo(128, 162);
  x.closePath();
  x.fill();

  // Wide confident open grin matching the turnaround
  x.save();
  x.beginPath();
  x.moveTo(74, 178);
  x.quadraticCurveTo(128, 184, 182, 178);
  x.quadraticCurveTo(176, 224, 128, 226);
  x.quadraticCurveTo(80, 224, 74, 178);
  x.closePath();
  x.fillStyle = '#8b2f38';
  x.fill();

  x.save();
  x.clip();
  // Upper teeth bar
  x.fillStyle = '#fffdf8';
  x.beginPath();
  x.moveTo(70, 176);
  x.quadraticCurveTo(128, 184, 186, 176);
  x.lineTo(186, 198);
  x.quadraticCurveTo(128, 204, 70, 198);
  x.closePath();
  x.fill();

  // Warm pink tongue
  x.fillStyle = '#e06e72';
  x.beginPath();
  x.ellipse(128, 224, 42, 20, 0, 0, Math.PI * 2);
  x.fill();
  x.restore();

  // Crisp mouth outline + smile cheek dimples
  x.strokeStyle = '#2e161a';
  x.lineWidth = 5;
  x.lineJoin = 'round';
  x.beginPath();
  x.moveTo(74, 178);
  x.quadraticCurveTo(128, 184, 182, 178);
  x.quadraticCurveTo(176, 224, 128, 226);
  x.quadraticCurveTo(80, 224, 74, 178);
  x.closePath();
  x.stroke();
  x.restore();

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates an ornate gold Golden Dawn heraldic shield crest (rising sunburst rays,
 * dawn horizon clouds, framed shield border) on a transparent background.
 */
export function createGoldenDawnCrestTexture(anisotropy = 4): THREE.CanvasTexture {
  const k = document.createElement('canvas');
  k.width = 256;
  k.height = 256;
  const x = k.getContext('2d')!;
  x.clearRect(0, 0, 256, 256);

  const gold = '#c7a656';
  const goldLight = '#ead288';
  const goldDark = '#8d7032';
  const line = '#634d1e';

  // Shield path helper
  const traceShield = (inset: number) => {
    const cx = 128;
    const topY = 26 + inset;
    const midY = 128;
    const botY = 232 - inset;
    const halfW = 92 - inset;
    x.beginPath();
    x.moveTo(cx, topY - 10 + inset * 0.4);
    x.quadraticCurveTo(cx + halfW * 0.55, topY + 6, cx + halfW, topY + 12);
    x.lineTo(cx + halfW * 0.92, midY + 16);
    x.quadraticCurveTo(cx + halfW * 0.72, botY - 38, cx, botY);
    x.quadraticCurveTo(cx - halfW * 0.72, botY - 38, cx - halfW * 0.92, midY + 16);
    x.lineTo(cx - halfW, topY + 12);
    x.quadraticCurveTo(cx - halfW * 0.55, topY + 6, cx, topY - 10 + inset * 0.4);
    x.closePath();
  };

  // Outer engraved crest silhouette
  traceShield(0);
  x.fillStyle = gold;
  x.fill();
  x.lineWidth = 6;
  x.strokeStyle = line;
  x.stroke();

  // Inner recessed shield frame
  traceShield(16);
  x.fillStyle = '#d4b86a';
  x.fill();
  x.lineWidth = 4;
  x.strokeStyle = line;
  x.stroke();

  // Clip interior for sunburst rays & dawn clouds
  x.save();
  traceShield(20);
  x.clip();

  // Subtle vertical antique gold gradient
  const bg = x.createLinearGradient(0, 32, 0, 224);
  bg.addColorStop(0, '#c8a958');
  bg.addColorStop(0.58, '#e3ca7f');
  bg.addColorStop(1, '#aa8a40');
  x.fillStyle = bg;
  x.fillRect(0, 0, 256, 256);

  // Radiating Golden Dawn sunbeams
  const sunX = 128;
  const sunY = 148;
  x.fillStyle = goldLight;
  x.strokeStyle = line;
  x.lineWidth = 2.4;
  for (let i = -5; i <= 5; i++) {
    const a1 = -Math.PI / 2 + i * 0.25 - 0.065;
    const a2 = -Math.PI / 2 + i * 0.25 + 0.065;
    x.beginPath();
    x.moveTo(sunX, sunY);
    x.lineTo(sunX + Math.cos(a1) * 140, sunY + Math.sin(a1) * 140);
    x.lineTo(sunX + Math.cos(a2) * 140, sunY + Math.sin(a2) * 140);
    x.closePath();
    x.fill();
    x.stroke();
  }

  // Rising sun disc
  x.beginPath();
  x.arc(sunX, sunY, 34, Math.PI, 0, false);
  x.closePath();
  x.fillStyle = goldLight;
  x.fill();
  x.lineWidth = 4;
  x.strokeStyle = line;
  x.stroke();

  // Dawn horizon cloud tiers & heraldic waves
  x.fillStyle = goldDark;
  x.fillRect(20, 148, 216, 10);
  x.lineWidth = 3;
  x.strokeStyle = line;
  x.strokeRect(20, 148, 216, 10);

  x.fillStyle = goldLight;
  [
    [82, 160, 28, 12],
    [128, 158, 36, 14],
    [174, 160, 28, 12],
    [104, 174, 30, 11],
    [152, 174, 30, 11],
  ].forEach(([cx, cy, rx, ry]) => {
    x.beginPath();
    x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    x.fill();
    x.stroke();
  });

  // Bottom chevron finial
  x.fillStyle = goldDark;
  x.beginPath();
  x.moveTo(128, 184);
  x.lineTo(156, 206);
  x.lineTo(128, 224);
  x.lineTo(100, 206);
  x.closePath();
  x.fill();
  x.stroke();

  x.restore();

  // Crisp inner highlight outline
  traceShield(16);
  x.lineWidth = 2.5;
  x.strokeStyle = goldLight;
  x.stroke();

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp anime-voxel face texture for Yuno matching the turnaround sheet:
 * calm composed expression, amber-gold eyes with sharp brows, subtle shading, flat mouth.
 */
export function createYunoFaceTexture(anisotropy = 4): THREE.CanvasTexture {
  const S = 256;
  const k = document.createElement('canvas');
  k.width = S;
  k.height = S;
  const x = k.getContext('2d')!;

  // Warm peach skin base
  x.fillStyle = '#f1cba8';
  x.fillRect(0, 0, S, S);

  // Forehead hair shadow & subtle cheek/chin contours
  const topShade = x.createLinearGradient(0, 0, 0, 98);
  topShade.addColorStop(0, 'rgba(110, 68, 46, 0.28)');
  topShade.addColorStop(1, 'rgba(110, 68, 46, 0)');
  x.fillStyle = topShade;
  x.fillRect(0, 0, S, 98);

  const sideShade = x.createLinearGradient(0, 0, S, 0);
  sideShade.addColorStop(0, 'rgba(155, 86, 62, 0.14)');
  sideShade.addColorStop(0.12, 'rgba(155, 86, 62, 0)');
  sideShade.addColorStop(0.88, 'rgba(155, 86, 62, 0)');
  sideShade.addColorStop(1, 'rgba(155, 86, 62, 0.14)');
  x.fillStyle = sideShade;
  x.fillRect(0, 0, S, S);

  x.fillStyle = 'rgba(170, 96, 70, 0.15)';
  x.fillRect(0, 232, S, 24);

  // Composed sharp amber-gold eyes (slightly narrower & cooler than Asta's)
  const drawEye = (cx: number, sign: number) => {
    x.save();
    x.translate(cx, 130);
    x.scale(sign, 1);

    // White sclera shape
    x.beginPath();
    x.moveTo(-36, -6);
    x.quadraticCurveTo(-6, -18, 32, -8);
    x.lineTo(30, 12);
    x.quadraticCurveTo(0, 19, -30, 11);
    x.closePath();
    x.fillStyle = '#fbf9f4';
    x.fill();

    // Soft upper eyelid shadow
    x.beginPath();
    x.moveTo(-36, -6);
    x.quadraticCurveTo(-6, -18, 32, -8);
    x.lineTo(31, 0);
    x.quadraticCurveTo(-6, -9, -34, 2);
    x.closePath();
    x.fillStyle = 'rgba(120, 120, 132, 0.25)';
    x.fill();

    // Amber-gold iris clipped inside sclera
    x.save();
    x.beginPath();
    x.moveTo(-36, -6);
    x.quadraticCurveTo(-6, -18, 32, -8);
    x.lineTo(30, 12);
    x.quadraticCurveTo(0, 19, -30, 11);
    x.closePath();
    x.clip();

    const irisX = 4;
    const irisY = 2;
    const ig = x.createLinearGradient(irisX, irisY - 14, irisX, irisY + 14);
    ig.addColorStop(0, '#7c4b14');
    ig.addColorStop(0.5, '#d49028');
    ig.addColorStop(1, '#f4ca58');
    x.fillStyle = ig;
    x.beginPath();
    x.ellipse(irisX, irisY, 17, 17, 0, 0, Math.PI * 2);
    x.fill();
    x.lineWidth = 2.8;
    x.strokeStyle = '#3a220a';
    x.stroke();

    // Dark pupil
    x.fillStyle = '#1f1206';
    x.beginPath();
    x.ellipse(irisX, irisY + 1, 7, 8, 0, 0, Math.PI * 2);
    x.fill();

    // Crisp highlights
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(irisX - 7, irisY - 6, 4.4, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.arc(irisX + 6, irisY + 6, 2.2, 0, Math.PI * 2);
    x.fill();
    x.restore();

    // Sleek dark lash border
    x.strokeStyle = '#181c18';
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.lineWidth = 7;
    x.beginPath();
    x.moveTo(-37, -5);
    x.quadraticCurveTo(-6, -19, 34, -8);
    x.stroke();
    x.lineWidth = 3;
    x.beginPath();
    x.moveTo(-30, 12);
    x.quadraticCurveTo(0, 18, 30, 12);
    x.stroke();

    // Calm straight stern eyebrow
    x.beginPath();
    x.moveTo(-38, -24);
    x.lineTo(36, -15);
    x.lineTo(34, -24);
    x.lineTo(-34, -33);
    x.closePath();
    x.fillStyle = '#262c26';
    x.fill();

    x.restore();
  };

  drawEye(68, 1);
  drawEye(188, -1);

  // Subtle nose bridge dot
  x.fillStyle = '#c4886c';
  x.beginPath();
  x.moveTo(125, 158);
  x.lineTo(131, 158);
  x.lineTo(128, 166);
  x.closePath();
  x.fill();

  // Calm composed closed mouth
  x.strokeStyle = '#623a34';
  x.lineWidth = 4.2;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(108, 198);
  x.lineTo(148, 198);
  x.stroke();

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp anime-voxel face texture for Sister Lily matching the turnaround sheet:
 * gentle sapphire-blue eyes with outer lash flick, soft arched brows, subtle blush,
 * signature beauty mark beneath her left eye, and a warm closed smile.
 */
export function createLilyFaceTexture(anisotropy = 4): THREE.CanvasTexture {
  const S = 256;
  const k = document.createElement('canvas');
  k.width = S;
  k.height = S;
  const x = k.getContext('2d')!;

  // Warm fair-peach skin base
  x.fillStyle = '#f4d4bc';
  x.fillRect(0, 0, S, S);

  // Soft bang shadow & gentle face framing shade
  const topShade = x.createLinearGradient(0, 0, 0, 92);
  topShade.addColorStop(0, 'rgba(115, 76, 62, 0.22)');
  topShade.addColorStop(1, 'rgba(115, 76, 62, 0)');
  x.fillStyle = topShade;
  x.fillRect(0, 0, S, 92);

  const sideShade = x.createLinearGradient(0, 0, S, 0);
  sideShade.addColorStop(0, 'rgba(165, 96, 78, 0.12)');
  sideShade.addColorStop(0.12, 'rgba(165, 96, 78, 0)');
  sideShade.addColorStop(0.88, 'rgba(165, 96, 78, 0)');
  sideShade.addColorStop(1, 'rgba(165, 96, 78, 0.12)');
  x.fillStyle = sideShade;
  x.fillRect(0, 0, S, S);

  // Soft rosy cheek blush
  [54, 202].forEach((bx) => {
    const bg = x.createRadialGradient(bx, 174, 4, bx, 174, 28);
    bg.addColorStop(0, 'rgba(235, 118, 130, 0.34)');
    bg.addColorStop(1, 'rgba(235, 118, 130, 0)');
    x.fillStyle = bg;
    x.beginPath();
    x.ellipse(bx, 174, 28, 16, 0, 0, Math.PI * 2);
    x.fill();
  });

  // Gentle bright sapphire-blue anime eyes
  const drawEye = (cx: number, sign: number) => {
    x.save();
    x.translate(cx, 132);
    x.scale(sign, 1);

    // White sclera
    x.beginPath();
    x.moveTo(-34, -4);
    x.quadraticCurveTo(-4, -26, 30, -10);
    x.lineTo(28, 16);
    x.quadraticCurveTo(0, 24, -28, 14);
    x.closePath();
    x.fillStyle = '#fdfcfa';
    x.fill();

    // Soft eyelid tint
    x.beginPath();
    x.moveTo(-34, -4);
    x.quadraticCurveTo(-4, -26, 30, -10);
    x.lineTo(29, -2);
    x.quadraticCurveTo(-4, -14, -32, 4);
    x.closePath();
    x.fillStyle = 'rgba(115, 128, 152, 0.22)';
    x.fill();

    // Luminous sapphire iris clipped inside sclera
    x.save();
    x.beginPath();
    x.moveTo(-34, -4);
    x.quadraticCurveTo(-4, -26, 30, -10);
    x.lineTo(28, 16);
    x.quadraticCurveTo(0, 24, -28, 14);
    x.closePath();
    x.clip();

    const irisX = 2;
    const irisY = 2;
    const ig = x.createLinearGradient(irisX, irisY - 19, irisX, irisY + 19);
    ig.addColorStop(0, '#1e4ea0');
    ig.addColorStop(0.5, '#4c94e8');
    ig.addColorStop(1, '#92d2ff');
    x.fillStyle = ig;
    x.beginPath();
    x.ellipse(irisX, irisY, 18, 21, 0, 0, Math.PI * 2);
    x.fill();
    x.lineWidth = 2.6;
    x.strokeStyle = '#15346a';
    x.stroke();

    // Pupil
    x.fillStyle = '#0e2240';
    x.beginPath();
    x.ellipse(irisX, irisY + 1, 7.5, 9.5, 0, 0, Math.PI * 2);
    x.fill();

    // Twin eye sparkles
    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(irisX - 7, irisY - 8, 5.2, 0, Math.PI * 2);
    x.fill();
    x.beginPath();
    x.arc(irisX + 6, irisY + 8, 2.8, 0, Math.PI * 2);
    x.fill();
    x.restore();

    // Soft dark navy upper lash with feminine outer wing flick
    x.strokeStyle = '#1d222e';
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.lineWidth = 7.5;
    x.beginPath();
    x.moveTo(-38, -7);
    x.quadraticCurveTo(-5, -27, 31, -9);
    x.stroke();
    x.lineWidth = 4.2;
    x.beginPath();
    x.moveTo(-36, -6);
    x.lineTo(-42, -11);
    x.stroke();

    x.lineWidth = 2.6;
    x.beginPath();
    x.moveTo(-26, 15);
    x.quadraticCurveTo(0, 22, 26, 16);
    x.stroke();

    // Gentle arched dark eyebrow
    x.strokeStyle = '#2a3242';
    x.lineWidth = 6.2;
    x.beginPath();
    x.moveTo(-30, -30);
    x.quadraticCurveTo(-2, -40, 26, -28);
    x.stroke();

    x.restore();
  };

  drawEye(68, 1);
  drawEye(188, -1);

  // Signature beauty mark (mole) beneath her left eye (viewer-right)
  x.fillStyle = '#2c2224';
  x.beginPath();
  x.arc(204, 162, 3.2, 0, Math.PI * 2);
  x.fill();

  // Subtle soft nose dot
  x.fillStyle = '#cc8e78';
  x.beginPath();
  x.arc(128, 160, 2.4, 0, Math.PI * 2);
  x.fill();

  // Warm gentle closed smile
  x.strokeStyle = '#76423d';
  x.lineWidth = 4.2;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(106, 194);
  x.quadraticCurveTo(128, 206, 150, 194);
  x.stroke();

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a crisp anime-voxel face texture for Father Orsi matching the turnaround sheet:
 * kind dark brown eyes, thick grey-silver eyebrows, subtle forehead/eye wrinkles,
 * warm closed smile, and trimmed grey-silver goatee.
 */
export function createOrsiFaceTexture(anisotropy = 4): THREE.CanvasTexture {
  const S = 256;
  const k = document.createElement('canvas');
  k.width = S;
  k.height = S;
  const x = k.getContext('2d')!;

  // Warm mature peach skin base
  x.fillStyle = '#eec7a4';
  x.fillRect(0, 0, S, S);

  // Subtle hair shadow & face contour shade
  const topShade = x.createLinearGradient(0, 0, 0, 72);
  topShade.addColorStop(0, 'rgba(110, 68, 48, 0.2)');
  topShade.addColorStop(1, 'rgba(110, 68, 48, 0)');
  x.fillStyle = topShade;
  x.fillRect(0, 0, S, 72);

  const sideShade = x.createLinearGradient(0, 0, S, 0);
  sideShade.addColorStop(0, 'rgba(150, 86, 62, 0.14)');
  sideShade.addColorStop(0.12, 'rgba(150, 86, 62, 0)');
  sideShade.addColorStop(0.88, 'rgba(150, 86, 62, 0)');
  sideShade.addColorStop(1, 'rgba(150, 86, 62, 0.14)');
  x.fillStyle = sideShade;
  x.fillRect(0, 0, S, S);

  // Forehead expression wrinkles
  x.strokeStyle = 'rgba(130, 78, 56, 0.42)';
  x.lineWidth = 2.6;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(80, 66);
  x.quadraticCurveTo(128, 72, 176, 66);
  x.stroke();
  x.beginPath();
  x.moveTo(96, 80);
  x.quadraticCurveTo(128, 84, 160, 80);
  x.stroke();

  // Warm kind dark-brown eyes
  const drawEye = (cx: number, sign: number) => {
    x.save();
    x.translate(cx, 128);
    x.scale(sign, 1);

    // White sclera
    x.beginPath();
    x.moveTo(-30, -4);
    x.quadraticCurveTo(-2, -20, 26, -8);
    x.lineTo(24, 12);
    x.quadraticCurveTo(0, 18, -26, 11);
    x.closePath();
    x.fillStyle = '#fcfaf6';
    x.fill();

    // Brown iris
    x.save();
    x.beginPath();
    x.moveTo(-30, -4);
    x.quadraticCurveTo(-2, -20, 26, -8);
    x.lineTo(24, 12);
    x.quadraticCurveTo(0, 18, -26, 11);
    x.closePath();
    x.clip();

    const ig = x.createLinearGradient(0, -14, 0, 14);
    ig.addColorStop(0, '#2c1e16');
    ig.addColorStop(0.6, '#5c4130');
    ig.addColorStop(1, '#7a5942');
    x.fillStyle = ig;
    x.beginPath();
    x.ellipse(2, 2, 14.5, 16, 0, 0, Math.PI * 2);
    x.fill();

    x.fillStyle = '#18100c';
    x.beginPath();
    x.ellipse(2, 2, 6.5, 7.5, 0, 0, Math.PI * 2);
    x.fill();

    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(-4, -5, 3.8, 0, Math.PI * 2);
    x.fill();
    x.restore();

    // Soft dark upper lash + outer crow's feet creases
    x.strokeStyle = '#2b201b';
    x.lineWidth = 6;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(-32, -4);
    x.quadraticCurveTo(-2, -21, 27, -7);
    x.stroke();

    x.strokeStyle = 'rgba(130, 78, 56, 0.5)';
    x.lineWidth = 2.2;
    x.beginPath();
    x.moveTo(-34, 4);
    x.lineTo(-42, 0);
    x.moveTo(-34, 9);
    x.lineTo(-41, 10);
    x.stroke();

    // Thick grey-silver eyebrow
    x.beginPath();
    x.moveTo(-34, -22);
    x.lineTo(28, -26);
    x.lineTo(28, -14);
    x.lineTo(-32, -12);
    x.closePath();
    x.fillStyle = '#a4a59f';
    x.fill();
    x.lineWidth = 2.6;
    x.strokeStyle = '#504e48';
    x.stroke();

    x.restore();
  };

  drawEye(70, 1);
  drawEye(186, -1);

  // Subtle nose bridge + tip shadow
  x.strokeStyle = 'rgba(130, 78, 56, 0.45)';
  x.lineWidth = 2.8;
  x.beginPath();
  x.moveTo(118, 152);
  x.quadraticCurveTo(128, 160, 138, 152);
  x.stroke();

  // Smile cheek lines
  x.strokeStyle = 'rgba(135, 80, 58, 0.4)';
  x.lineWidth = 2.4;
  x.beginPath();
  x.moveTo(86, 174);
  x.quadraticCurveTo(78, 194, 82, 210);
  x.moveTo(170, 174);
  x.quadraticCurveTo(178, 194, 174, 210);
  x.stroke();

  // Warm gentle closed smile
  x.strokeStyle = '#6c3e34';
  x.lineWidth = 4.2;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(100, 186);
  x.quadraticCurveTo(128, 198, 156, 186);
  x.stroke();

  // Trimmed grey-silver goatee beard texture on lower chin
  x.beginPath();
  x.moveTo(86, 208);
  x.quadraticCurveTo(128, 218, 170, 208);
  x.lineTo(164, 254);
  x.lineTo(92, 254);
  x.closePath();
  x.fillStyle = '#c4c4bc';
  x.fill();
  x.lineWidth = 3;
  x.strokeStyle = '#64645e';
  x.stroke();
  // Vertical beard grain lines
  x.strokeStyle = 'rgba(90, 90, 84, 0.45)';
  x.lineWidth = 2;
  for (let bx = 102; bx <= 154; bx += 10) {
    x.beginPath();
    x.moveTo(bx, 218);
    x.lineTo(bx + (bx < 128 ? -2 : 2), 250);
    x.stroke();
  }

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-resolution anime-styled voxel face texture for Magna Swing matching the turnaround:
 * warm tanned-peach skin, sharp determined olive-hazel eyes, bold angled brows, and a wide cocky grin.
 */
export function createMagnaFaceTexture(anisotropy = 4): THREE.CanvasTexture {
  const S = 256;
  const k = document.createElement('canvas');
  k.width = S;
  k.height = S;
  const x = k.getContext('2d')!;

  // Warm tanned-peach skin base
  x.fillStyle = '#eac2a0';
  x.fillRect(0, 0, S, S);

  // Subtle forehead hair/goggles shadow
  const topShade = x.createLinearGradient(0, 0, 0, 82);
  topShade.addColorStop(0, 'rgba(90, 52, 42, 0.24)');
  topShade.addColorStop(1, 'rgba(90, 52, 42, 0)');
  x.fillStyle = topShade;
  x.fillRect(0, 0, S, 82);

  // Soft cheek contour shade
  const sideShade = x.createLinearGradient(0, 0, S, 0);
  sideShade.addColorStop(0, 'rgba(140, 80, 60, 0.14)');
  sideShade.addColorStop(0.12, 'rgba(140, 80, 60, 0)');
  sideShade.addColorStop(0.88, 'rgba(140, 80, 60, 0)');
  sideShade.addColorStop(1, 'rgba(140, 80, 60, 0.14)');
  x.fillStyle = sideShade;
  x.fillRect(0, 0, S, S);

  const drawEye = (cx: number, sign: number) => {
    x.save();
    x.translate(cx, 128);
    x.scale(sign, 1);

    // Sharp anime sclera
    x.beginPath();
    x.moveTo(-34, -8);
    x.lineTo(-4, -22);
    x.lineTo(30, -10);
    x.lineTo(26, 14);
    x.lineTo(-26, 16);
    x.closePath();
    x.fillStyle = '#fcfaf6';
    x.fill();

    // Olive-hazel iris with upper shadow
    x.save();
    x.beginPath();
    x.moveTo(-34, -8);
    x.lineTo(-4, -22);
    x.lineTo(30, -10);
    x.lineTo(26, 14);
    x.lineTo(-26, 16);
    x.closePath();
    x.clip();

    const ig = x.createLinearGradient(0, -18, 0, 14);
    ig.addColorStop(0, '#3a3428');
    ig.addColorStop(0.55, '#6a5e44');
    ig.addColorStop(1, '#948664');
    x.fillStyle = ig;
    x.beginPath();
    x.ellipse(2, 1, 14.5, 16, 0, 0, Math.PI * 2);
    x.fill();

    x.fillStyle = '#181410';
    x.beginPath();
    x.ellipse(2, 1, 6.2, 7.2, 0, 0, Math.PI * 2);
    x.fill();

    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(-4.5, -5.5, 3.8, 0, Math.PI * 2);
    x.fill();
    x.restore();

    // Crisp lower rim & bold dark upper lash
    x.strokeStyle = '#3a2c24';
    x.lineWidth = 2.6;
    x.beginPath();
    x.moveTo(-26, 16);
    x.lineTo(26, 14);
    x.stroke();

    x.strokeStyle = '#1b161b';
    x.lineWidth = 7.2;
    x.lineJoin = 'round';
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(-36, -6);
    x.lineTo(-4, -23);
    x.lineTo(32, -9);
    x.stroke();

    // Fierce angled dark brow
    x.beginPath();
    x.moveTo(-36, -30);
    x.lineTo(32, -16);
    x.lineTo(30, -6);
    x.lineTo(-34, -18);
    x.closePath();
    x.fillStyle = '#2d1c38';
    x.fill();

    x.restore();
  };

  drawEye(72, 1);
  drawEye(184, -1);

  // Subtle nose bridge mark
  x.strokeStyle = 'rgba(130, 76, 54, 0.55)';
  x.lineWidth = 2.8;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(123, 152);
  x.quadraticCurveTo(128, 158, 134, 152);
  x.stroke();

  // Wide cocky delinquent toothy grin
  x.save();
  x.beginPath();
  x.moveTo(84, 184);
  x.quadraticCurveTo(128, 178, 174, 176);
  x.quadraticCurveTo(164, 212, 128, 214);
  x.quadraticCurveTo(92, 212, 84, 184);
  x.closePath();
  x.fillStyle = '#fcfcf8';
  x.fill();
  x.strokeStyle = '#3d2222';
  x.lineWidth = 4.6;
  x.lineJoin = 'round';
  x.stroke();

  // Faint tooth crease lines
  x.strokeStyle = 'rgba(120, 96, 92, 0.35)';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(88, 196);
  x.quadraticCurveTo(128, 196, 170, 190);
  x.stroke();
  x.restore();

  // Subtle chin shadow dash
  x.strokeStyle = 'rgba(135, 80, 56, 0.35)';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(116, 224);
  x.lineTo(140, 224);
  x.stroke();

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crisp Green Mantis Magic Knight Squad shield crest (gold-outlined sage shield with praying mantis emblem).
 */
export function createGreenMantisCrestTexture(anisotropy = 4): THREE.CanvasTexture {
  const S = 256;
  const k = document.createElement('canvas');
  k.width = S;
  k.height = S;
  const x = k.getContext('2d')!;
  x.clearRect(0, 0, S, S);

  // Classic pointed shield silhouette
  x.save();
  x.beginPath();
  x.moveTo(46, 36);
  x.quadraticCurveTo(128, 22, 210, 36);
  x.lineTo(206, 134);
  x.quadraticCurveTo(192, 198, 128, 234);
  x.quadraticCurveTo(64, 198, 50, 134);
  x.closePath();
  x.fillStyle = '#7e9b64';
  x.fill();
  x.lineWidth = 10;
  x.strokeStyle = '#c8aa54';
  x.stroke();
  x.lineWidth = 3;
  x.strokeStyle = '#4e633b';
  x.stroke();

  // Inner subtle highlight border
  x.beginPath();
  x.moveTo(58, 48);
  x.quadraticCurveTo(128, 36, 198, 48);
  x.lineTo(194, 130);
  x.quadraticCurveTo(182, 186, 128, 218);
  x.quadraticCurveTo(74, 186, 62, 130);
  x.closePath();
  x.lineWidth = 2.5;
  x.strokeStyle = 'rgba(235, 220, 150, 0.55)';
  x.stroke();

  // Praying Mantis emblem
  x.strokeStyle = '#2d4726';
  x.fillStyle = '#436938';
  x.lineWidth = 7;
  x.lineCap = 'round';
  x.lineJoin = 'round';

  // Antennae
  x.lineWidth = 4.5;
  x.beginPath();
  x.moveTo(118, 66);
  x.quadraticCurveTo(96, 48, 80, 56);
  x.moveTo(138, 66);
  x.quadraticCurveTo(160, 48, 176, 56);
  x.stroke();

  // Thorax & abdomen
  x.lineWidth = 6;
  x.beginPath();
  x.ellipse(128, 166, 20, 32, 0, 0, Math.PI * 2);
  x.fill();
  x.stroke();
  x.beginPath();
  x.roundRect(118, 92, 20, 50, 8);
  x.fill();
  x.stroke();

  // Raised scythe-like raptorial forelegs
  x.beginPath();
  x.moveTo(118, 102);
  x.lineTo(86, 80);
  x.lineTo(74, 114);
  x.moveTo(138, 102);
  x.lineTo(170, 80);
  x.lineTo(182, 114);
  x.stroke();

  // Mid & hind splayed legs
  x.lineWidth = 5.5;
  x.beginPath();
  x.moveTo(112, 142);
  x.lineTo(78, 134);
  x.lineTo(66, 156);
  x.moveTo(144, 142);
  x.lineTo(178, 134);
  x.lineTo(190, 156);
  x.moveTo(112, 168);
  x.lineTo(82, 178);
  x.lineTo(76, 204);
  x.moveTo(144, 168);
  x.lineTo(174, 178);
  x.lineTo(180, 204);
  x.stroke();

  // Triangular head
  x.beginPath();
  x.moveTo(108, 70);
  x.lineTo(148, 70);
  x.lineTo(128, 96);
  x.closePath();
  x.fillStyle = '#527e42';
  x.fill();
  x.lineWidth = 5;
  x.strokeStyle = '#2d4726';
  x.stroke();

  x.restore();

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-resolution anime-styled voxel face texture for Sekke Bronzazza matching the turnaround:
 * warm peach skin, smug narrowed olive-amber eyes, confident angled brows, and a cocky smirk-grin.
 */
export function createSekkeFaceTexture(anisotropy = 4): THREE.CanvasTexture {
  const S = 256;
  const k = document.createElement('canvas');
  k.width = S;
  k.height = S;
  const x = k.getContext('2d')!;

  // Warm peach skin base
  x.fillStyle = '#eec6a4';
  x.fillRect(0, 0, S, S);

  // Subtle hair shadow across forehead
  const topShade = x.createLinearGradient(0, 0, 0, 72);
  topShade.addColorStop(0, 'rgba(110, 68, 48, 0.2)');
  topShade.addColorStop(1, 'rgba(110, 68, 48, 0)');
  x.fillStyle = topShade;
  x.fillRect(0, 0, S, 72);

  // Soft side cheek contour
  const sideShade = x.createLinearGradient(0, 0, S, 0);
  sideShade.addColorStop(0, 'rgba(150, 86, 62, 0.14)');
  sideShade.addColorStop(0.12, 'rgba(150, 86, 62, 0)');
  sideShade.addColorStop(0.88, 'rgba(150, 86, 62, 0)');
  sideShade.addColorStop(1, 'rgba(150, 86, 62, 0.14)');
  x.fillStyle = sideShade;
  x.fillRect(0, 0, S, S);

  const drawEye = (cx: number, sign: number) => {
    x.save();
    x.translate(cx, 128);
    x.scale(sign, 1);

    // Narrowed smug anime eye shape
    x.beginPath();
    x.moveTo(-34, -4);
    x.lineTo(-4, -14);
    x.lineTo(30, -6);
    x.lineTo(26, 12);
    x.lineTo(-26, 14);
    x.closePath();
    x.fillStyle = '#fcfaf6';
    x.fill();

    // Olive-amber iris
    x.save();
    x.beginPath();
    x.moveTo(-34, -4);
    x.lineTo(-4, -14);
    x.lineTo(30, -6);
    x.lineTo(26, 12);
    x.lineTo(-26, 14);
    x.closePath();
    x.clip();

    const ig = x.createLinearGradient(0, -12, 0, 12);
    ig.addColorStop(0, '#3e301c');
    ig.addColorStop(0.55, '#6a5634');
    ig.addColorStop(1, '#947c50');
    x.fillStyle = ig;
    x.beginPath();
    x.ellipse(2, 1, 13.5, 14.5, 0, 0, Math.PI * 2);
    x.fill();

    x.fillStyle = '#18120c';
    x.beginPath();
    x.ellipse(2, 1, 5.8, 6.5, 0, 0, Math.PI * 2);
    x.fill();

    x.fillStyle = '#ffffff';
    x.beginPath();
    x.arc(-4, -4.5, 3.2, 0, Math.PI * 2);
    x.fill();
    x.restore();

    // Crisp lower edge & smug upper lash
    x.strokeStyle = '#402c22';
    x.lineWidth = 2.6;
    x.beginPath();
    x.moveTo(-26, 14);
    x.lineTo(26, 12);
    x.stroke();

    x.strokeStyle = '#201815';
    x.lineWidth = 6.5;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(-35, -3);
    x.lineTo(-4, -15);
    x.lineTo(31, -5);
    x.stroke();

    // Smug angled blonde-brown eyebrow
    x.beginPath();
    x.moveTo(-34, -26);
    x.lineTo(32, -14);
    x.lineTo(30, -5);
    x.lineTo(-32, -16);
    x.closePath();
    x.fillStyle = '#7e6a42';
    x.fill();
    x.lineWidth = 2.2;
    x.strokeStyle = '#3f321c';
    x.stroke();

    x.restore();
  };

  drawEye(74, 1);
  drawEye(182, -1);

  // Subtle nose bridge mark
  x.strokeStyle = 'rgba(130, 76, 54, 0.5)';
  x.lineWidth = 2.8;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(122, 152);
  x.quadraticCurveTo(128, 158, 134, 152);
  x.stroke();

  // Iconic sly crooked "Bah-ha!" toothy smirk-grin
  x.save();
  x.beginPath();
  x.moveTo(86, 192);
  x.quadraticCurveTo(128, 186, 172, 174);
  x.quadraticCurveTo(164, 206, 128, 210);
  x.quadraticCurveTo(96, 210, 86, 192);
  x.closePath();
  x.fillStyle = '#fcfcf8';
  x.fill();
  x.strokeStyle = '#402420';
  x.lineWidth = 4.4;
  x.lineJoin = 'round';
  x.stroke();

  x.strokeStyle = 'rgba(120, 96, 92, 0.32)';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(92, 199);
  x.quadraticCurveTo(128, 197, 166, 188);
  x.stroke();
  x.restore();

  // Subtle chin shadow line
  x.strokeStyle = 'rgba(135, 80, 56, 0.32)';
  x.lineWidth = 2.6;
  x.beginPath();
  x.moveTo(116, 222);
  x.lineTo(138, 222);
  x.stroke();

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Grand radial 1024x1024 inlaid stone Colosseum arena floor texture (zero tiling seams):
 * concentric travertine flagstones, 4 cardinal marble causeways, royal emerald-slate duel borders,
 * engraved compass rose & arcane duel rings, and a central inlaid 4-leaf Clover Kingdom medallion.
 */
export function createColosseumFloorTexture(anisotropy = 4): THREE.CanvasTexture {
  const S = 1024;
  const cx = S / 2;
  const cy = S / 2;
  const k = document.createElement('canvas');
  k.width = S;
  k.height = S;
  const x = k.getContext('2d')!;

  // Base warm limestone mortar bed
  x.fillStyle = '#9a8463';
  x.fillRect(0, 0, S, S);

  // Subtle concentric radial travertine stone rings
  const stonePal = ['#dfd0b0', '#d5c199', '#e5d8bc', '#ccb68d', '#d9c6a2'];
  const ringRadii = [
    { r0: 158, r1: 212, segs: 24 },
    { r0: 214, r1: 268, segs: 32 },
    { r0: 270, r1: 328, segs: 40 },
    { r0: 330, r1: 388, segs: 48 },
    { r0: 390, r1: 446, segs: 56 },
  ];
  ringRadii.forEach(({ r0, r1, segs }, ri) => {
    const step = (Math.PI * 2) / segs;
    const off = (ri % 2) * (step * 0.5);
    for (let i = 0; i < segs; i++) {
      const a0 = i * step + off + 0.008;
      const a1 = (i + 1) * step + off - 0.008;
      x.beginPath();
      x.arc(cx, cy, r1 - 1.5, a0, a1);
      x.arc(cx, cy, r0 + 1.5, a1, a0, true);
      x.closePath();
      x.fillStyle = stonePal[(i * 7 + ri * 3) % stonePal.length];
      x.fill();
      x.lineWidth = 1.6;
      x.strokeStyle = 'rgba(110, 92, 65, 0.36)';
      x.stroke();
    }
  });

  // Natural compacted arena dust & mineral grain across stone courses
  for (let i = 0; i < 4200; i++) {
    const rr = Math.sqrt(Math.random()) * 448;
    const aa = Math.random() * Math.PI * 2;
    const px = cx + Math.cos(aa) * rr;
    const py = cy + Math.sin(aa) * rr;
    x.fillStyle = i % 3 === 0 ? 'rgba(130, 106, 72, 0.14)' : 'rgba(255, 248, 228, 0.16)';
    x.fillRect(px, py, 2 + Math.random() * 4, 2 + Math.random() * 3);
  }

  // Outer Royal Emerald-Slate Marble Duel Ring (r = 446..506) with gold chevrons
  x.beginPath();
  x.arc(cx, cy, 506, 0, Math.PI * 2);
  x.arc(cx, cy, 446, 0, Math.PI * 2, true);
  x.fillStyle = '#25383e';
  x.fill();

  x.beginPath();
  x.arc(cx, cy, 496, 0, Math.PI * 2);
  x.arc(cx, cy, 456, 0, Math.PI * 2, true);
  x.fillStyle = '#1f2e36';
  x.fill();

  // Gold outer/inner border trim lines
  [446, 456, 496, 506].forEach((r, idx) => {
    x.beginPath();
    x.arc(cx, cy, r, 0, Math.PI * 2);
    x.lineWidth = idx === 0 || idx === 3 ? 4.5 : 2.2;
    x.strokeStyle = '#d4af50';
    x.stroke();
  });

  // Gold diamond inlays circling outer royal marble border
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const dx = cx + Math.cos(a) * 476;
    const dy = cy + Math.sin(a) * 476;
    x.save();
    x.translate(dx, dy);
    x.rotate(a);
    x.beginPath();
    x.moveTo(0, -10);
    x.lineTo(14, 0);
    x.lineTo(0, 10);
    x.lineTo(-14, 0);
    x.closePath();
    x.fillStyle = i % 2 === 0 ? '#d8b454' : '#3a6650';
    x.fill();
    x.lineWidth = 1.6;
    x.strokeStyle = '#f0d788';
    x.stroke();
    x.restore();
  }

  // Four cardinal ivory marble causeways from outer border to central medallion
  for (let d = 0; d < 4; d++) {
    x.save();
    x.translate(cx, cy);
    x.rotate((d * Math.PI) / 2);
    x.fillStyle = '#e7dcc5';
    x.fillRect(-34, 152, 68, 296);
    x.fillStyle = '#2c423b';
    x.fillRect(-38, 152, 7, 296);
    x.fillRect(31, 152, 7, 296);
    x.fillStyle = '#d2ad4c';
    x.fillRect(-26, 152, 3.5, 296);
    x.fillRect(22.5, 152, 3.5, 296);
    // Stone slab cross-joints along causeway
    x.fillStyle = 'rgba(110, 92, 65, 0.35)';
    for (let sy = 178; sy < 440; sy += 34) {
      x.fillRect(-23, sy, 46, 2);
    }
    x.restore();
  }

  // Engraved mid duel circle (r = 329) with delicate gold rune notches
  x.beginPath();
  x.arc(cx, cy, 336, 0, Math.PI * 2);
  x.arc(cx, cy, 322, 0, Math.PI * 2, true);
  x.fillStyle = '#2a3d3b';
  x.fill();
  x.beginPath();
  x.arc(cx, cy, 336, 0, Math.PI * 2);
  x.lineWidth = 3;
  x.strokeStyle = '#d4af50';
  x.stroke();
  x.beginPath();
  x.arc(cx, cy, 322, 0, Math.PI * 2);
  x.lineWidth = 3;
  x.strokeStyle = '#d4af50';
  x.stroke();
  // Diagonal arcane compass rays between inner and mid rings
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    x.save();
    x.translate(cx, cy);
    x.rotate(a);
    if (i % 2 === 1) {
      x.beginPath();
      x.moveTo(-4, 160);
      x.lineTo(4, 160);
      x.lineTo(2, 322);
      x.lineTo(-2, 322);
      x.closePath();
      x.fillStyle = 'rgba(208, 172, 82, 0.65)';
      x.fill();
    }
    x.restore();
  }

  // Grand Central Royal Clover Kingdom Medallion (r = 0..162)
  x.beginPath();
  x.arc(cx, cy, 164, 0, Math.PI * 2);
  x.fillStyle = '#223532';
  x.fill();
  x.lineWidth = 5;
  x.strokeStyle = '#dab556';
  x.stroke();

  x.beginPath();
  x.arc(cx, cy, 146, 0, Math.PI * 2);
  x.fillStyle = '#ebe1cb';
  x.fill();
  x.lineWidth = 3;
  x.strokeStyle = '#c8a246';
  x.stroke();

  // 8-point cardinal compass star inlaid behind the clover
  x.save();
  x.translate(cx, cy);
  for (let i = 0; i < 8; i++) {
    x.rotate(Math.PI / 4);
    x.beginPath();
    x.moveTo(0, i % 2 === 0 ? -140 : -112);
    x.lineTo(i % 2 === 0 ? 22 : 16, -24);
    x.lineTo(0, 0);
    x.lineTo(i % 2 === 0 ? -22 : -16, -24);
    x.closePath();
    x.fillStyle = i % 2 === 0 ? '#d8b456' : '#8b7346';
    x.fill();
  }
  x.restore();

  // Inner pale disc framing the iconic 4-leaf clover emblem
  x.beginPath();
  x.arc(cx, cy, 88, 0, Math.PI * 2);
  x.fillStyle = '#f2ead6';
  x.fill();
  x.lineWidth = 4;
  x.strokeStyle = '#254a36';
  x.stroke();

  // Crisp inlaid Emerald & Gold 4-leaf Clover Kingdom emblem
  x.save();
  x.translate(cx, cy);
  const drawLeaf = (angle: number) => {
    x.save();
    x.rotate(angle);
    x.beginPath();
    x.moveTo(0, -6);
    x.bezierCurveTo(-30, -34, -36, -68, 0, -68);
    x.bezierCurveTo(36, -68, 30, -34, 0, -6);
    x.closePath();
    x.fillStyle = '#2f7a4e';
    x.fill();
    x.lineWidth = 4.5;
    x.strokeStyle = '#d4af4e';
    x.stroke();
    // Inner leaf highlight
    x.beginPath();
    x.moveTo(0, -18);
    x.bezierCurveTo(-12, -32, -14, -50, 0, -52);
    x.bezierCurveTo(14, -50, 12, -32, 0, -18);
    x.fillStyle = '#439c64';
    x.fill();
    x.restore();
  };
  drawLeaf(Math.PI * 0.25);
  drawLeaf(Math.PI * 0.75);
  drawLeaf(Math.PI * 1.25);
  drawLeaf(Math.PI * 1.75);
  // Subtle clover stem pointing South (+Z)
  x.strokeStyle = '#245d3c';
  x.lineWidth = 6;
  x.lineCap = 'round';
  x.beginPath();
  x.moveTo(0, 6);
  x.quadraticCurveTo(8, 36, -4, 62);
  x.stroke();
  x.fillStyle = '#f0cf6c';
  x.beginPath();
  x.arc(0, 0, 10, 0, Math.PI * 2);
  x.fill();
  x.restore();

  // Subtle natural battle wear & scuff marks painted softly into the stone
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + 0.4;
    const d = 175 + ((i * 73) % 245);
    const rx = cx + Math.cos(a) * d;
    const ry = cy + Math.sin(a) * d;
    const g = x.createRadialGradient(rx, ry, 2, rx, ry, 28 + (i % 4) * 10);
    g.addColorStop(0, 'rgba(62, 50, 36, 0.2)');
    g.addColorStop(1, 'rgba(62, 50, 36, 0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(rx, ry, 36 + (i % 4) * 10, 0, Math.PI * 2);
    x.fill();
  }

  // Soft outer rim shadow vignette for grounded architectural depth
  const ao = x.createRadialGradient(cx, cy, 415, cx, cy, 512);
  ao.addColorStop(0, 'rgba(20, 16, 12, 0)');
  ao.addColorStop(1, 'rgba(20, 16, 12, 0.34)');
  x.fillStyle = ao;
  x.fillRect(0, 0, S, S);

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-resolution 1024x1024 radial CanvasTexture for Saussy Village's town square:
 * concentric frost-rimmed slate cobblestones, compacted snow walkways along the four
 * cardinal village roads, a rustic carved stone compass star at the hearth center,
 * subtle frost patches, and an outer snow-drift AO rim vignette.
 */
export function createSaussySquareTexture(anisotropy = 4): THREE.CanvasTexture {
  const S = 1024;
  const cx = S / 2;
  const cy = S / 2;
  const k = document.createElement('canvas');
  k.width = S;
  k.height = S;
  const x = k.getContext('2d')!;

  // Base weathered alpine slate stone
  const bg = x.createRadialGradient(cx, cy, 40, cx, cy, 512);
  bg.addColorStop(0, '#8d96a2');
  bg.addColorStop(0.55, '#76808e');
  bg.addColorStop(0.86, '#646e7d');
  bg.addColorStop(1, '#bccde0');
  x.fillStyle = bg;
  x.fillRect(0, 0, S, S);

  // Subtle deterministic noise speckling across slate
  for (let i = 0; i < 3200; i++) {
    const px = (i * 197 + (i % 13) * 41) % S;
    const py = (i * 353 + (i % 17) * 29) % S;
    const r = 1 + (i % 3);
    x.fillStyle = i % 2 === 0 ? 'rgba(225,236,248,0.09)' : 'rgba(32,38,48,0.1)';
    x.fillRect(px, py, r, r);
  }

  // Concentric cobblestone masonry rings
  const ringRadii = [78, 128, 180, 232, 286, 342, 398, 452];
  for (let rIdx = 0; rIdx < ringRadii.length; rIdx++) {
    const rOuter = ringRadii[rIdx];
    const rInner = rIdx === 0 ? 34 : ringRadii[rIdx - 1] + 4;
    const stones = Math.max(12, Math.floor((rOuter * 2 * Math.PI) / 42));
    for (let s = 0; s < stones; s++) {
      const a0 = (s / stones) * Math.PI * 2 + (rIdx % 2) * (Math.PI / stones);
      const a1 = ((s + 1) / stones) * Math.PI * 2 + (rIdx % 2) * (Math.PI / stones) - 0.018;
      const tone = ((rIdx * 17 + s * 31) % 28) - 14;
      const frost = ((rIdx * 11 + s * 7) % 10 === 0) ? 16 : 0;
      const rv = Math.min(240, Math.max(60, 122 + tone + frost));
      const gv = Math.min(245, Math.max(68, 130 + tone + frost));
      const bv = Math.min(252, Math.max(76, 142 + tone + frost + (frost > 0 ? 8 : 0)));
      x.beginPath();
      x.arc(cx, cy, rOuter - 2, a0, a1);
      x.arc(cx, cy, rInner, a1, a0, true);
      x.closePath();
      x.fillStyle = `rgb(${rv},${gv},${bv})`;
      x.fill();
      x.lineWidth = 2.4;
      x.strokeStyle = 'rgba(42,48,58,0.52)';
      x.stroke();
    }
  }

  // Four cardinal stone flagstone causeways leading out to the cottages & forest trails
  for (let d = 0; d < 4; d++) {
    x.save();
    x.translate(cx, cy);
    x.rotate(d * (Math.PI / 2));
    x.fillStyle = 'rgba(182, 194, 208, 0.34)';
    x.fillRect(-44, 150, 88, 362);
    for (let row = 0; row < 7; row++) {
      const y = 162 + row * 48;
      x.fillStyle = row % 2 === 0 ? '#a8b2be' : '#9ca7b5';
      x.fillRect(-38, y, 76, 38);
      x.strokeStyle = 'rgba(45, 52, 62, 0.46)';
      x.lineWidth = 2.5;
      x.strokeRect(-38, y, 76, 38);
    }
    x.restore();
  }

  // Rustic stone-inlaid hearth compass medallion at the center of the village square
  x.save();
  x.translate(cx, cy);
  x.beginPath();
  x.arc(0, 0, 128, 0, Math.PI * 2);
  x.fillStyle = '#5e6672';
  x.fill();
  x.lineWidth = 8;
  x.strokeStyle = '#c8d6e6';
  x.stroke();

  x.beginPath();
  x.arc(0, 0, 96, 0, Math.PI * 2);
  x.fillStyle = '#737d8a';
  x.fill();
  x.lineWidth = 4;
  x.strokeStyle = '#b4945c';
  x.stroke();

  // 8-point rustic alpine star
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    x.save();
    x.rotate(a);
    x.beginPath();
    x.moveTo(0, -(i % 2 === 0 ? 88 : 60));
    x.lineTo(14, -12);
    x.lineTo(0, 0);
    x.closePath();
    x.fillStyle = i % 2 === 0 ? '#e4ecf4' : '#c6a564';
    x.fill();
    x.beginPath();
    x.moveTo(0, -(i % 2 === 0 ? 88 : 60));
    x.lineTo(-14, -12);
    x.lineTo(0, 0);
    x.closePath();
    x.fillStyle = i % 2 === 0 ? '#9eb0c4' : '#8a6c3c';
    x.fill();
    x.restore();
  }
  x.beginPath();
  x.arc(0, 0, 16, 0, Math.PI * 2);
  x.fillStyle = '#3b4a5e';
  x.fill();
  x.lineWidth = 3;
  x.strokeStyle = '#d4b46c';
  x.stroke();
  x.restore();

  // Soft blown snow drifts accumulating along cracks and outer rim
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + 0.17;
    const rad = 250 + ((i * 67) % 210);
    const sx = cx + Math.cos(a) * rad;
    const sy = cy + Math.sin(a) * rad;
    const sr = 36 + (i % 5) * 14;
    const sg = x.createRadialGradient(sx, sy, 2, sx, sy, sr);
    sg.addColorStop(0, 'rgba(236, 245, 255, 0.72)');
    sg.addColorStop(0.55, 'rgba(222, 236, 250, 0.34)');
    sg.addColorStop(1, 'rgba(222, 236, 250, 0)');
    x.fillStyle = sg;
    x.beginPath();
    x.arc(sx, sy, sr, 0, Math.PI * 2);
    x.fill();
  }

  // Soft outer rim frost-bank blend so the square transitions smoothly into deep snow
  const edge = x.createRadialGradient(cx, cy, 430, cx, cy, 512);
  edge.addColorStop(0, 'rgba(220, 234, 246, 0)');
  edge.addColorStop(1, 'rgba(220, 234, 246, 0.88)');
  x.fillStyle = edge;
  x.fillRect(0, 0, S, S);

  const tex = new THREE.CanvasTexture(k);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}
