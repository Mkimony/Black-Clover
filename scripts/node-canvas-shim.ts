import zlib from 'node:zlib';

// Precomputed CRC32 table for pure-JS PNG encoding
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Buffer {
  const typeBytes = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, crcInput, crcBuf]);
}

export function encodePng(width: number, height: number, rgba: Uint8Array): Buffer {
  const w = Math.max(1, width | 0);
  const h = Math.max(1, height | 0);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = w * 4;
  const raw = Buffer.alloc(h * (1 + stride));
  for (let y = 0; y < h; y++) {
    const rowOff = y * (1 + stride);
    raw[rowOff] = 0; // filter: None
    const srcOff = y * stride;
    raw.set(rgba.subarray(srcOff, srcOff + stride), rowOff + 1);
  }
  const compressed = zlib.deflateSync(raw, { level: 6 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', new Uint8Array(0)),
  ]);
}

type RGBA = [number, number, number, number];

const NAMED_COLORS: Record<string, RGBA> = {
  black: [0, 0, 0, 255],
  white: [255, 255, 255, 255],
  red: [255, 0, 0, 255],
  green: [0, 128, 0, 255],
  blue: [0, 0, 255, 255],
  yellow: [255, 255, 0, 255],
  gold: [255, 215, 0, 255],
  gray: [128, 128, 128, 255],
  grey: [128, 128, 128, 255],
  transparent: [0, 0, 0, 0],
};

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 360) + 360) % 360;
  s = Math.max(0, Math.min(1, s));
  l = Math.max(0, Math.min(1, l));
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; }
  else if (h < 120) { r = x; g = c; }
  else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; }
  else if (h < 300) { r = x; b = c; }
  else { r = c; b = x; }
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function parseColor(input: string): RGBA {
  if (!input || typeof input !== 'string') return [0, 0, 0, 255];
  const s = input.trim().toLowerCase();
  if (NAMED_COLORS[s]) return NAMED_COLORS[s];
  if (s.startsWith('#')) {
    const hex = s.slice(1);
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
        255,
      ];
    }
    if (hex.length === 4) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16),
        parseInt(hex[3] + hex[3], 16),
      ];
    }
    if (hex.length === 6) {
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
        255,
      ];
    }
    if (hex.length === 8) {
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16),
        parseInt(hex.slice(6, 8), 16),
      ];
    }
  }
  const rgbaMatch = s.match(/^rgba?\(([^)]+)\)$/);
  if (rgbaMatch) {
    const p = rgbaMatch[1].split(',').map((v) => parseFloat(v.trim()));
    return [
      Math.max(0, Math.min(255, p[0] || 0)),
      Math.max(0, Math.min(255, p[1] || 0)),
      Math.max(0, Math.min(255, p[2] || 0)),
      p.length >= 4 ? Math.max(0, Math.min(255, Math.round(p[3] * 255))) : 255,
    ];
  }
  const hslMatch = s.match(/^hsla?\(([^)]+)\)$/);
  if (hslMatch) {
    const p = hslMatch[1].split(',').map((v) => parseFloat(v.trim()));
    const [r, g, b] = hslToRgb(p[0] || 0, (p[1] || 0) / 100, (p[2] || 0) / 100);
    return [r, g, b, p.length >= 4 ? Math.max(0, Math.min(255, Math.round(p[3] * 255))) : 255];
  }
  return [180, 180, 180, 255];
}

interface ColorStop {
  offset: number;
  color: RGBA;
}

class FakeGradient {
  stops: ColorStop[] = [];
  constructor(
    public kind: 'linear' | 'radial',
    public p: number[],
  ) {}
  addColorStop(offset: number, color: string) {
    this.stops.push({ offset: Math.max(0, Math.min(1, offset)), color: parseColor(color) });
    this.stops.sort((a, b) => a.offset - b.offset);
  }
  sample(x: number, y: number): RGBA {
    if (this.stops.length === 0) return [0, 0, 0, 0];
    if (this.stops.length === 1) return this.stops[0].color;
    let t = 0;
    if (this.kind === 'linear') {
      const [x0, y0, x1, y1] = this.p;
      const dx = x1 - x0;
      const dy = y1 - y0;
      const lenSq = dx * dx + dy * dy;
      t = lenSq > 1e-6 ? ((x - x0) * dx + (y - y0) * dy) / lenSq : 0;
    } else {
      const [x0, y0, r0, x1, y1, r1] = this.p;
      const dr = r1 - r0;
      const dx = x - x0;
      const dy = y - y0;
      if (Math.abs(x1 - x0) < 1e-3 && Math.abs(y1 - y0) < 1e-3 && Math.abs(dr) > 1e-6) {
        t = (Math.hypot(dx, dy) - r0) / dr;
      } else {
        const dist = Math.hypot(x - x1, y - y1);
        t = Math.abs(dr) > 1e-6 ? (dist - r0) / dr : dist / Math.max(1e-3, r1);
      }
    }
    t = Math.max(0, Math.min(1, t));
    if (t <= this.stops[0].offset) return this.stops[0].color;
    const last = this.stops[this.stops.length - 1];
    if (t >= last.offset) return last.color;
    for (let i = 0; i < this.stops.length - 1; i++) {
      const a = this.stops[i];
      const b = this.stops[i + 1];
      if (t >= a.offset && t <= b.offset) {
        const span = b.offset - a.offset;
        const k = span > 1e-6 ? (t - a.offset) / span : 0;
        return [
          a.color[0] + (b.color[0] - a.color[0]) * k,
          a.color[1] + (b.color[1] - a.color[1]) * k,
          a.color[2] + (b.color[2] - a.color[2]) * k,
          a.color[3] + (b.color[3] - a.color[3]) * k,
        ];
      }
    }
    return last.color;
  }
}

type Mat2D = [number, number, number, number, number, number];
type Point = [number, number];

interface CtxState {
  mat: Mat2D;
  fillStyle: string | FakeGradient;
  strokeStyle: string | FakeGradient;
  lineWidth: number;
  lineCap: string;
  lineJoin: string;
  globalAlpha: number;
  clipMask: Uint8Array | null;
}

function mulMat(a: Mat2D, b: Mat2D): Mat2D {
  return [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
  ];
}

function applyMat(m: Mat2D, x: number, y: number): Point {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

class FakeContext2D {
  data: Uint8Array;
  fillStyle: string | FakeGradient = '#000000';
  strokeStyle: string | FakeGradient = '#000000';
  lineWidth = 1;
  lineCap = 'butt';
  lineJoin = 'miter';
  globalAlpha = 1;
  shadowColor = 'transparent';
  shadowBlur = 0;
  imageSmoothingEnabled = true;

  private mat: Mat2D = [1, 0, 0, 1, 0, 0];
  private clipMask: Uint8Array | null = null;
  private stack: CtxState[] = [];
  private subpaths: Array<{ pts: Point[]; closed: boolean }> = [];
  private cur: { pts: Point[]; closed: boolean } | null = null;
  private invMat: Mat2D | null = null;

  constructor(public canvas: FakeCanvas) {
    this.data = canvas.pixels;
  }

  private refreshData() {
    this.data = this.canvas.pixels;
  }

  private getInvMat(): Mat2D {
    const [a, b, c, d, e, f] = this.mat;
    const det = a * d - b * c;
    if (Math.abs(det) < 1e-8) return [1, 0, 0, 1, 0, 0];
    return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
  }

  save() {
    this.stack.push({
      mat: [...this.mat] as Mat2D,
      fillStyle: this.fillStyle,
      strokeStyle: this.strokeStyle,
      lineWidth: this.lineWidth,
      lineCap: this.lineCap,
      lineJoin: this.lineJoin,
      globalAlpha: this.globalAlpha,
      clipMask: this.clipMask ? new Uint8Array(this.clipMask) : null,
    });
  }

  restore() {
    const s = this.stack.pop();
    if (!s) return;
    this.mat = s.mat;
    this.fillStyle = s.fillStyle;
    this.strokeStyle = s.strokeStyle;
    this.lineWidth = s.lineWidth;
    this.lineCap = s.lineCap;
    this.lineJoin = s.lineJoin;
    this.globalAlpha = s.globalAlpha;
    this.clipMask = s.clipMask;
    this.invMat = null;
  }

  translate(x: number, y: number) {
    this.mat = mulMat(this.mat, [1, 0, 0, 1, x, y]);
    this.invMat = null;
  }
  rotate(ang: number) {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    this.mat = mulMat(this.mat, [c, s, -s, c, 0, 0]);
    this.invMat = null;
  }
  scale(sx: number, sy: number) {
    this.mat = mulMat(this.mat, [sx, 0, 0, sy, 0, 0]);
    this.invMat = null;
  }
  transform(a: number, b: number, c: number, d: number, e: number, f: number) {
    this.mat = mulMat(this.mat, [a, b, c, d, e, f]);
    this.invMat = null;
  }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number) {
    this.mat = [a, b, c, d, e, f];
    this.invMat = null;
  }

  createLinearGradient(x0: number, y0: number, x1: number, y1: number) {
    return new FakeGradient('linear', [x0, y0, x1, y1]);
  }
  createRadialGradient(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number) {
    return new FakeGradient('radial', [x0, y0, r0, x1, y1, r1]);
  }

  beginPath() {
    this.subpaths = [];
    this.cur = null;
  }
  moveTo(x: number, y: number) {
    this.cur = { pts: [applyMat(this.mat, x, y)], closed: false };
    this.subpaths.push(this.cur);
  }
  lineTo(x: number, y: number) {
    const p = applyMat(this.mat, x, y);
    if (!this.cur) {
      this.cur = { pts: [p], closed: false };
      this.subpaths.push(this.cur);
    } else {
      this.cur.pts.push(p);
    }
  }
  closePath() {
    if (this.cur) this.cur.closed = true;
  }
  quadraticCurveTo(cpx: number, cpy: number, x: number, y: number) {
    const cp = applyMat(this.mat, cpx, cpy);
    const end = applyMat(this.mat, x, y);
    if (!this.cur || this.cur.pts.length === 0) {
      this.moveTo(x, y);
      return;
    }
    const start = this.cur.pts[this.cur.pts.length - 1];
    const segs = Math.max(6, Math.min(20, Math.ceil((Math.hypot(cp[0] - start[0], cp[1] - start[1]) + Math.hypot(end[0] - cp[0], end[1] - cp[1])) / 4)));
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const mt = 1 - t;
      this.cur.pts.push([
        mt * mt * start[0] + 2 * mt * t * cp[0] + t * t * end[0],
        mt * mt * start[1] + 2 * mt * t * cp[1] + t * t * end[1],
      ]);
    }
  }
  bezierCurveTo(cp1x: number, cp1y: number, cp2x: number, cp2y: number, x: number, y: number) {
    const c1 = applyMat(this.mat, cp1x, cp1y);
    const c2 = applyMat(this.mat, cp2x, cp2y);
    const end = applyMat(this.mat, x, y);
    if (!this.cur || this.cur.pts.length === 0) {
      this.moveTo(x, y);
      return;
    }
    const start = this.cur.pts[this.cur.pts.length - 1];
    const segs = 14;
    for (let i = 1; i <= segs; i++) {
      const t = i / segs;
      const mt = 1 - t;
      this.cur.pts.push([
        mt * mt * mt * start[0] + 3 * mt * mt * t * c1[0] + 3 * mt * t * t * c2[0] + t * t * t * end[0],
        mt * mt * mt * start[1] + 3 * mt * mt * t * c1[1] + 3 * mt * t * t * c2[1] + t * t * t * end[1],
      ]);
    }
  }
  arc(x: number, y: number, r: number, startAngle: number, endAngle: number, ccw = false) {
    this.ellipse(x, y, r, r, 0, startAngle, endAngle, ccw);
  }
  ellipse(x: number, y: number, rx: number, ry: number, rot: number, startAngle: number, endAngle: number, ccw = false) {
    let delta = endAngle - startAngle;
    if (ccw) {
      if (delta > 0) delta = delta % (Math.PI * 2) - Math.PI * 2;
    } else if (delta < 0) {
      delta = (delta % (Math.PI * 2)) + Math.PI * 2;
    }
    if (Math.abs(delta) > Math.PI * 2) delta = Math.sign(delta) * Math.PI * 2;
    const approxR = Math.max(Math.abs(rx), Math.abs(ry)) * Math.max(Math.hypot(this.mat[0], this.mat[1]), Math.hypot(this.mat[2], this.mat[3]));
    const steps = Math.max(12, Math.min(64, Math.ceil((Math.abs(delta) * approxR) / 3)));
    const cr = Math.cos(rot);
    const sr = Math.sin(rot);
    for (let i = 0; i <= steps; i++) {
      const a = startAngle + (delta * i) / steps;
      const lx = Math.cos(a) * rx;
      const ly = Math.sin(a) * ry;
      const wx = x + lx * cr - ly * sr;
      const wy = y + lx * sr + ly * cr;
      if (i === 0 && !this.cur) this.moveTo(wx, wy);
      else this.lineTo(wx, wy);
    }
  }
  rect(x: number, y: number, w: number, h: number) {
    this.moveTo(x, y);
    this.lineTo(x + w, y);
    this.lineTo(x + w, y + h);
    this.lineTo(x, y + h);
    this.closePath();
  }
  roundRect(x: number, y: number, w: number, h: number, radii: number | number[] = 0) {
    const r = Array.isArray(radii) ? radii[0] || 0 : radii || 0;
    const cr = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    if (cr <= 0) {
      this.rect(x, y, w, h);
      return;
    }
    this.moveTo(x + cr, y);
    this.lineTo(x + w - cr, y);
    this.quadraticCurveTo(x + w, y, x + w, y + cr);
    this.lineTo(x + w, y + h - cr);
    this.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
    this.lineTo(x + cr, y + h);
    this.quadraticCurveTo(x, y + h, x, y + h - cr);
    this.lineTo(x, y + cr);
    this.quadraticCurveTo(x, y, x + cr, y);
    this.closePath();
  }

  private sampleStyle(style: string | FakeGradient, px: number, py: number): RGBA {
    if (style instanceof FakeGradient) {
      if (!this.invMat) this.invMat = this.getInvMat();
      const [lx, ly] = applyMat(this.invMat, px + 0.5, py + 0.5);
      return style.sample(lx, ly);
    }
    return parseColor(style);
  }

  private blendPixel(x: number, y: number, col: RGBA, coverage = 1) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const idx = y * w + x;
    const clip = this.clipMask ? this.clipMask[idx] / 255 : 1;
    if (clip <= 0) return;
    const sa = (col[3] / 255) * this.globalAlpha * coverage * clip;
    if (sa <= 0.002) return;
    const o = idx * 4;
    const da = this.data[o + 3] / 255;
    const outA = sa + da * (1 - sa);
    if (outA <= 0.001) return;
    const inv = 1 / outA;
    this.data[o] = Math.min(255, Math.max(0, (col[0] * sa + this.data[o] * da * (1 - sa)) * inv));
    this.data[o + 1] = Math.min(255, Math.max(0, (col[1] * sa + this.data[o + 1] * da * (1 - sa)) * inv));
    this.data[o + 2] = Math.min(255, Math.max(0, (col[2] * sa + this.data[o + 2] * da * (1 - sa)) * inv));
    this.data[o + 3] = Math.min(255, Math.max(0, outA * 255));
  }

  private fillSubpaths(onPixel: (x: number, y: number) => void, rule: 'nonzero' | 'evenodd' = 'nonzero') {
    const w = this.canvas.width;
    const h = this.canvas.height;
    let minY = h, maxY = 0;
    const edges: Array<[number, number, number, number]> = [];
    for (const sp of this.subpaths) {
      const pts = sp.pts;
      if (pts.length < 3) continue;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        if (Math.abs(a[1] - b[1]) < 1e-6) continue;
        edges.push([a[0], a[1], b[0], b[1]]);
        if (a[1] < minY) minY = a[1];
        if (b[1] < minY) minY = b[1];
        if (a[1] > maxY) maxY = a[1];
        if (b[1] > maxY) maxY = b[1];
      }
    }
    if (edges.length === 0) return;
    const y0 = Math.max(0, Math.floor(minY));
    const y1 = Math.min(h - 1, Math.ceil(maxY));
    const hits: Array<{ x: number; dir: number }> = [];
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5;
      hits.length = 0;
      for (let i = 0; i < edges.length; i++) {
        const [ax, ay, bx, by] = edges[i];
        if ((ay <= py && by > py) || (by <= py && ay > py)) {
          const t = (py - ay) / (by - ay);
          hits.push({ x: ax + (bx - ax) * t, dir: by > ay ? 1 : -1 });
        }
      }
      if (hits.length === 0) continue;
      hits.sort((a, b) => a.x - b.x);
      if (rule === 'evenodd') {
        for (let i = 0; i + 1 < hits.length; i += 2) {
          const xs = Math.max(0, Math.floor(hits[i].x));
          const xe = Math.min(w - 1, Math.floor(hits[i + 1].x));
          for (let x = xs; x <= xe; x++) onPixel(x, y);
        }
      } else {
        let wind = 0;
        let spanStart = 0;
        for (let i = 0; i < hits.length; i++) {
          const prev = wind;
          wind += hits[i].dir;
          if (prev === 0 && wind !== 0) {
            spanStart = hits[i].x;
          } else if (prev !== 0 && wind === 0) {
            const xs = Math.max(0, Math.floor(spanStart));
            const xe = Math.min(w - 1, Math.floor(hits[i].x));
            for (let x = xs; x <= xe; x++) onPixel(x, y);
          }
        }
      }
    }
  }

  fill(rule: 'nonzero' | 'evenodd' = 'nonzero') {
    this.refreshData();
    const style = this.fillStyle;
    const solid = style instanceof FakeGradient ? null : parseColor(style);
    if (solid && solid[3] === 0) return;
    this.fillSubpaths((x, y) => {
      const col = solid ?? this.sampleStyle(style, x, y);
      this.blendPixel(x, y, col, 1);
    }, rule);
  }

  clip(rule: 'nonzero' | 'evenodd' = 'nonzero') {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const next = new Uint8Array(w * h);
    this.fillSubpaths((x, y) => {
      next[y * w + x] = 255;
    }, rule);
    if (this.clipMask) {
      for (let i = 0; i < next.length; i++) {
        next[i] = Math.min(next[i], this.clipMask[i]);
      }
    }
    this.clipMask = next;
  }

  stroke() {
    this.refreshData();
    const style = this.strokeStyle;
    const solid = style instanceof FakeGradient ? null : parseColor(style);
    if (solid && solid[3] === 0) return;
    const scaleEst = Math.sqrt(Math.abs(this.mat[0] * this.mat[3] - this.mat[1] * this.mat[2])) || 1;
    const halfW = Math.max(0.5, (this.lineWidth * scaleEst) / 2);
    const halfWSq = halfW * halfW;
    const stamped = new Set<number>();
    const w = this.canvas.width;
    const h = this.canvas.height;

    const stampSeg = (ax: number, ay: number, bx: number, by: number) => {
      const dx = bx - ax;
      const dy = by - ay;
      const lenSq = dx * dx + dy * dy;
      const minX = Math.max(0, Math.floor(Math.min(ax, bx) - halfW - 1));
      const maxX = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + halfW + 1));
      const minY = Math.max(0, Math.floor(Math.min(ay, by) - halfW - 1));
      const maxY = Math.min(h - 1, Math.ceil(Math.max(ay, by) + halfW + 1));
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          const idx = y * w + x;
          if (stamped.has(idx)) continue;
          const px = x + 0.5;
          const py = y + 0.5;
          let t = 0;
          if (lenSq > 1e-6) {
            t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
          }
          const cx = ax + dx * t;
          const cy = ay + dy * t;
          const distSq = (px - cx) * (px - cx) + (py - cy) * (py - cy);
          if (distSq <= halfWSq + halfW * 0.35) {
            stamped.add(idx);
            const cov = distSq <= halfWSq ? 1 : Math.max(0, 1 - (Math.sqrt(distSq) - halfW) / 0.8);
            const col = solid ?? this.sampleStyle(style, x, y);
            this.blendPixel(x, y, col, cov);
          }
        }
      }
    };

    for (const sp of this.subpaths) {
      const pts = sp.pts;
      if (pts.length === 0) continue;
      if (pts.length === 1) {
        stampSeg(pts[0][0], pts[0][1], pts[0][0], pts[0][1]);
        continue;
      }
      for (let i = 0; i < pts.length - 1; i++) {
        stampSeg(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      }
      if (sp.closed && pts.length > 2) {
        stampSeg(pts[pts.length - 1][0], pts[pts.length - 1][1], pts[0][0], pts[0][1]);
      }
    }
  }

  fillRect(x: number, y: number, w: number, h: number) {
    this.refreshData();
    const isIdentity = this.mat[1] === 0 && this.mat[2] === 0 && this.mat[0] === 1 && this.mat[3] === 1;
    if (isIdentity && !(this.fillStyle instanceof FakeGradient)) {
      const col = parseColor(this.fillStyle);
      if (col[3] === 0) return;
      const x0 = Math.max(0, Math.floor(x + this.mat[4]));
      const y0 = Math.max(0, Math.floor(y + this.mat[5]));
      const x1 = Math.min(this.canvas.width - 1, Math.ceil(x + w + this.mat[4]) - 1);
      const y1 = Math.min(this.canvas.height - 1, Math.ceil(y + h + this.mat[5]) - 1);
      for (let py = y0; py <= y1; py++) {
        for (let px = x0; px <= x1; px++) {
          this.blendPixel(px, py, col, 1);
        }
      }
      return;
    }
    const prev = this.subpaths;
    const prevCur = this.cur;
    this.beginPath();
    this.rect(x, y, w, h);
    this.fill();
    this.subpaths = prev;
    this.cur = prevCur;
  }

  strokeRect(x: number, y: number, w: number, h: number) {
    const prev = this.subpaths;
    const prevCur = this.cur;
    this.beginPath();
    this.rect(x, y, w, h);
    this.stroke();
    this.subpaths = prev;
    this.cur = prevCur;
  }

  clearRect(x: number, y: number, w: number, h: number) {
    this.refreshData();
    const p0 = applyMat(this.mat, x, y);
    const p1 = applyMat(this.mat, x + w, y + h);
    const x0 = Math.max(0, Math.floor(Math.min(p0[0], p1[0])));
    const y0 = Math.max(0, Math.floor(Math.min(p0[1], p1[1])));
    const x1 = Math.min(this.canvas.width - 1, Math.ceil(Math.max(p0[0], p1[0])) - 1);
    const y1 = Math.min(this.canvas.height - 1, Math.ceil(Math.max(p0[1], p1[1])) - 1);
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const o = (py * this.canvas.width + px) * 4;
        this.data[o] = 0;
        this.data[o + 1] = 0;
        this.data[o + 2] = 0;
        this.data[o + 3] = 0;
      }
    }
  }

  drawImage(img: FakeCanvas, dx: number, dy: number, dw?: number, dh?: number) {
    if (!img || !img.pixels) return;
    this.refreshData();
    const tw = Math.max(1, Math.round(dw ?? img.width));
    const th = Math.max(1, Math.round(dh ?? img.height));
    for (let y = 0; y < th; y++) {
      const sy = Math.min(img.height - 1, Math.floor((y / th) * img.height));
      for (let x = 0; x < tw; x++) {
        const sx = Math.min(img.width - 1, Math.floor((x / tw) * img.width));
        const so = (sy * img.width + sx) * 4;
        const [wx, wy] = applyMat(this.mat, dx + x, dy + y);
        this.blendPixel(Math.floor(wx), Math.floor(wy), [img.pixels[so], img.pixels[so + 1], img.pixels[so + 2], img.pixels[so + 3]], 1);
      }
    }
  }

  createImageData(w: number, h: number) {
    return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  }
  getImageData(x: number, y: number, w: number, h: number) {
    this.refreshData();
    const out = new Uint8ClampedArray(w * h * 4);
    for (let row = 0; row < h; row++) {
      const sy = y + row;
      if (sy < 0 || sy >= this.canvas.height) continue;
      for (let col = 0; col < w; col++) {
        const sx = x + col;
        if (sx < 0 || sx >= this.canvas.width) continue;
        const so = (sy * this.canvas.width + sx) * 4;
        const doff = (row * w + col) * 4;
        out[doff] = this.data[so];
        out[doff + 1] = this.data[so + 1];
        out[doff + 2] = this.data[so + 2];
        out[doff + 3] = this.data[so + 3];
      }
    }
    return { width: w, height: h, data: out };
  }
  putImageData(img: { width: number; height: number; data: Uint8ClampedArray }, dx: number, dy: number) {
    this.refreshData();
    for (let row = 0; row < img.height; row++) {
      const ty = dy + row;
      if (ty < 0 || ty >= this.canvas.height) continue;
      for (let col = 0; col < img.width; col++) {
        const tx = dx + col;
        if (tx < 0 || tx >= this.canvas.width) continue;
        const so = (row * img.width + col) * 4;
        const doff = (ty * this.canvas.width + tx) * 4;
        this.data[doff] = img.data[so];
        this.data[doff + 1] = img.data[so + 1];
        this.data[doff + 2] = img.data[so + 2];
        this.data[doff + 3] = img.data[so + 3];
      }
    }
  }
  fillText() {}
  strokeText() {}
  measureText(t: string) { return { width: t.length * 8 }; }
}

export class FakeCanvas {
  private _w = 300;
  private _h = 150;
  pixels: Uint8Array;
  private _ctx: FakeContext2D | null = null;
  style: Record<string, string> = {};

  constructor(w = 300, h = 150) {
    this._w = Math.max(1, w | 0);
    this._h = Math.max(1, h | 0);
    this.pixels = new Uint8Array(this._w * this._h * 4);
  }
  get width() { return this._w; }
  set width(v: number) {
    this._w = Math.max(1, v | 0);
    this.pixels = new Uint8Array(this._w * this._h * 4);
  }
  get height() { return this._h; }
  set height(v: number) {
    this._h = Math.max(1, v | 0);
    this.pixels = new Uint8Array(this._w * this._h * 4);
  }
  getContext(type: string) {
    if (type !== '2d') return null;
    if (!this._ctx) this._ctx = new FakeContext2D(this);
    return this._ctx;
  }
  toPngBuffer(): Buffer {
    return encodePng(this._w, this._h, this.pixels);
  }
  toDataURL(mime = 'image/png'): string {
    const png = this.toPngBuffer();
    return `data:${mime || 'image/png'};base64,${png.toString('base64')}`;
  }
  toBlob(cb: (blob: Blob | null) => void, mime = 'image/png') {
    const png = this.toPngBuffer();
    cb(new Blob([new Uint8Array(png)], { type: mime || 'image/png' }));
  }
  async convertToBlob(opts?: { type?: string }) {
    const png = this.toPngBuffer();
    return new Blob([new Uint8Array(png)], { type: opts?.type || 'image/png' });
  }
}

class FakeFileReader {
  result: string | ArrayBuffer | null = null;
  onloadend: (() => void) | null = null;
  onload: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;

  readAsArrayBuffer(blob: Blob) {
    blob
      .arrayBuffer()
      .then((buf) => {
        this.result = buf;
        this.onload?.();
        this.onloadend?.();
      })
      .catch((e) => {
        this.onerror?.(e);
        this.onloadend?.();
      });
  }
  readAsDataURL(blob: Blob) {
    blob
      .arrayBuffer()
      .then((buf) => {
        const mime = blob.type || 'application/octet-stream';
        this.result = `data:${mime};base64,${Buffer.from(buf).toString('base64')}`;
        this.onload?.();
        this.onloadend?.();
      })
      .catch((e) => {
        this.onerror?.(e);
        this.onloadend?.();
      });
  }
}

export function installNodeCanvasShims() {
  const g = globalThis as Record<string, unknown>;
  g.HTMLCanvasElement = FakeCanvas;
  g.OffscreenCanvas = FakeCanvas;
  g.HTMLImageElement = class FakeImage {};
  g.Image = class FakeImage {};
  g.ImageBitmap = class FakeImageBitmap {};
  g.FileReader = FakeFileReader;
  g.document = {
    createElement: (tag: string) => {
      if (tag === 'canvas') return new FakeCanvas();
      return { style: {}, appendChild() {}, removeChild() {}, click() {} };
    },
    createElementNS: (_ns: string, tag: string) => {
      if (tag === 'canvas') return new FakeCanvas();
      return { style: {} };
    },
    body: { appendChild() {}, removeChild() {} },
  };
  if (!g.window) {
    g.window = g;
  }
}
