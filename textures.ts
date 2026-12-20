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
  const S = 256;
  const k = document.createElement('canvas');
  k.width = 128;
  k.height = S;
  const x = k.getContext('2d')!;
  const g = x.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, '#ffe49e');
  g.addColorStop(0.35, '#8ee8ff');
  g.addColorStop(0.7, '#d89eff');
  g.addColorStop(1, '#ffd478');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, S);

  x.strokeStyle = '#1e1b26';
  x.lineWidth = 4;
  for (let y = 32; y < S; y += 32) {
    x.beginPath();
    x.moveTo(0, y);
    x.lineTo(128, y);
    x.stroke();
  }
  x.beginPath();
  x.moveTo(64, 0);
  x.lineTo(64, S);
  x.stroke();
  x.beginPath();
  x.arc(64, 72, 34, 0, Math.PI * 2);
  x.stroke();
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
