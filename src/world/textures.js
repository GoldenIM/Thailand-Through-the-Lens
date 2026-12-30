import * as THREE from 'three';
import { Q } from '../core/quality.js';

// Every texture in the game is painted here at load time; there are no image files.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let raw = false; // true while painting for painter.js: plain pixels instead of textures
export function paint(name, args) { raw = true; try { const r = PAINT[name](...args); return r.data ? { one: r } : r; } finally { raw = false; } }
function canvas(w, h = w) {
  const c = raw ? new OffscreenCanvas(w, h) : document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d', raw ? { willReadFrequently: true } : undefined)];
}

// Phones get every picture at half size.
export const shrink = (c) => { if (!Q.lite || c.width < 512) return c; const [o, g] = canvas(c.width / 2, c.height / 2); g.drawImage(c, 0, 0, o.width, o.height); return o; };

function toTexture(c, { color = true, repeat = true, done = false } = {}) {
  if (raw) { const o = shrink(c), { width: w, height: h } = o; return { w, h, data: new Uint8Array(o.getContext('2d').getImageData(0, 0, w, h).data.buffer) }; }
  const t = new THREE.CanvasTexture(done ? c : shrink(c));
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// Height (canvas brightness) -> tangent-space normal map.
function normalFrom(c, strength = 2) {
  const small = shrink(c); if (small !== c) { c = small; strength /= 2; }
  const { width: w, height: h } = c, src = c.getContext('2d').getImageData(0, 0, w, h).data, H = new Float32Array(w * h);
  for (let i = 0; i < H.length; i++) H[i] = src[i * 4] / 255 * strength;
  const [out, g] = raw ? [] : canvas(w, h), img = g?.createImageData(w, h), px = new Uint32Array(raw ? w * h : img.data.buffer);
  for (let y = 0; y < h; y++) {
    const r = y * w, up = (y ? y - 1 : h - 1) * w, dn = (y < h - 1 ? y + 1 : 0) * w;
    for (let x = 0; x < w; x++) {
      const dx = H[r + (x ? x - 1 : w - 1)] - H[r + (x < w - 1 ? x + 1 : 0)], dy = H[dn + x] - H[up + x], l = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
      px[r + x] = (dx * l + 127.5 + 0.5) | ((dy * l + 127.5 + 0.5) << 8) | ((l + 127.5 + 0.5) << 16) | 0xff000000;
    }
  }
  if (raw) return { w, h, data: new Uint8Array(px.buffer) };
  g.putImageData(img, 0, 0);
  const t = toTexture(out, { color: false, done: true }); return t;
}

function speckle(g, w, h, r, n, alpha, light = true) {
  for (let i = 0; i < n; i++) {
    const v = r() < 0.5 || !light ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${r() * alpha})`;
    const s = 1 + r() * 3;
    g.fillRect(r() * w, r() * h, s, s);
  }
}

function flower(g, b, x, y, rad, petals, petal, heart, rot = 0) {
  for (let i = 0; i < petals; i++) {
    const a = rot + (i / petals) * Math.PI * 2;
    const px = x + Math.cos(a) * rad * 0.58, py = y + Math.sin(a) * rad * 0.58;
    for (const [ctx, fill] of [[g, petal], [b, '#ddd']]) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(px, py, rad * 0.44, rad * 0.25, a, 0, 7);
      ctx.fill();
    }
  }
  for (const [ctx, fill] of [[g, heart], [b, '#fff']]) {
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(x, y, rad * 0.27, 0, 7); ctx.fill();
  }
}

function wrapped(size, x, y, rad, fn) {
  for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
    if (x + ox > -rad && x + ox < size + rad && y + oy > -rad && y + oy < size + rad) fn(x + ox, y + oy);
  }
}

// ---- Wat Arun: broken Chinese porcelain pressed into lime plaster, laid in horizontal friezes (photos 05-01, 08-02, 09-01) ----
const GLAZE = { green: ['#2f6a4b', '#3f7d5c', '#27573f', '#5d8f74'], navy: ['#2c3c66', '#3a4d7c', '#253154'], ochre: ['#cf9633', '#d8a94e', '#b9812c'], rust: ['#9c4f2c', '#a96039', '#7f3f26'], rose: ['#b5777a', '#c79793', '#9b5a58'], shell: ['#dcd6c8', '#cfc6b3', '#beb5a2'] };
const glaze = (r, k) => GLAZE[k][Math.floor(r() * GLAZE[k].length)];
// one raised, slightly shaded chip in colour (g) and height (b)
function chip(g, b, path, fill, h = '#e6e6e6') {
  g.save(); g.shadowColor = 'rgba(38,30,20,.6)'; g.shadowBlur = 5; g.shadowOffsetX = 1; g.shadowOffsetY = 3; g.fillStyle = fill; g.beginPath(); path(g); g.fill(); g.restore();
  g.save(); g.beginPath(); path(g); g.clip(); g.fillStyle = 'rgba(255,255,255,.16)'; g.translate(-2, -3); g.beginPath(); path(g); g.fill(); g.restore();
  b.fillStyle = h; b.beginPath(); path(b); b.fill();
}
const leafAt = (x, y, l, w, a) => (c) => { const p = Math.cos(a), q = Math.sin(a), P = (u, v) => [x + u * p - v * q, y + u * q + v * p]; c.moveTo(...P(0, 0)); c.quadraticCurveTo(...P(l * 0.45, -w), ...P(l, 0)); c.quadraticCurveTo(...P(l * 0.45, w), ...P(0, 0)); };
const disc = (x, y, R) => (c) => c.arc(x, y, R, 0, 7);
const rect = (x, y, w, h) => (c) => c.rect(x, y, w, h);
function bloom(g, b, r, x, y, R, kind, n = 6, rot = 0) { for (let i = 0; i < n; i++) chip(g, b, leafAt(x, y, R, R * 0.42, rot + i / n * 6.283), glaze(r, kind), '#d4d4d4'); chip(g, b, disc(x, y, R * 0.3), glaze(r, kind === 'ochre' ? 'rust' : 'ochre'), '#fff'); }
function plasterBase(S, H, r, base, low = '#565656') {
  const [c, g] = canvas(S, H), [bc, b] = canvas(S, H); g.fillStyle = base; g.fillRect(0, 0, S, H); b.fillStyle = low; b.fillRect(0, 0, S, H);
  for (let i = 0; i < 160; i++) { const x = r() * S, y = r() * H, R = 20 + r() * 80, l = g.createRadialGradient(x, y, 0, x, y, R); l.addColorStop(0, `rgba(88,76,56,${r() * 0.1})`); l.addColorStop(1, 'rgba(88,76,56,0)'); g.fillStyle = l; g.fillRect(x - R, y - R, R * 2, R * 2); }
  speckle(g, S, H, r, 9000, 0.07); return [c, g, bc, b];
}
const strip = (g, b, r, S, y, h, kind, w = 60) => { g.fillStyle = 'rgba(40,32,24,.5)'; g.fillRect(0, y + h, S, 6); const n = Math.round(S / w); for (let i = 0; i < n; i++) chip(g, b, rect(i * S / n + 1.5, y, S / n - 3, h), glaze(r, kind), '#f4f4f4'); };
export function porcelainBands(seed = 1, base = '#cfc9bb') {
  const S = 1024, H = 2048, r = rng(seed), [c, g, bc, b] = plasterBase(S, H, r, base);
  const scroll = (y, h, k) => { const n = 4, q = S / n; for (let i = 0; i < n; i++) { const x = (i + 0.5) * q, m = y + h / 2; for (const s of [1, -1]) { const main = (i + k) % 2 ? 'green' : 'navy'; for (let j = 0; j < 5; j++) { const a = j / 5 * 2.6; chip(g, b, leafAt(x + s * (h * 0.32 + j * h * 0.16), m - Math.sin(a) * h * 0.2 * (i % 2 ? 1 : -1), h * 0.26, h * 0.085, s > 0 ? -Math.cos(a) * 0.9 : Math.PI + Math.cos(a) * 0.9), glaze(r, main), '#c4c4c4'); } chip(g, b, leafAt(x + s * h * 0.62, m + (i % 2 ? h * 0.22 : -h * 0.22), h * 0.26, h * 0.1, s > 0 ? 0.6 : 2.5), glaze(r, 'green'), '#c4c4c4'); } bloom(g, b, r, x, m, h * 0.3, ['ochre', 'rose', 'rust', 'shell'][(i + k) % 4], 7, i); bloom(g, b, r, i * q + 2, m, h * 0.17, 'ochre', 5, i); if (i === 0) bloom(g, b, r, S + 2, m, h * 0.17, 'ochre', 5, 0); } };
  const arches = (y, h, k) => { const n = 7, q = S / n; for (let i = 0; i < n; i++) { const x = (i + 0.5) * q; for (const s of [1, -1]) for (let j = 0; j < 4; j++) chip(g, b, leafAt(x + s * q * (0.44 - j * 0.115), y + h * (0.86 - Math.sin(j / 3 * 1.45) * 0.66), h * 0.24, h * 0.07, s > 0 ? -2.1 + j * 0.1 : -1.04 - j * 0.1), glaze(r, k), '#d0d0d0'); bloom(g, b, r, x, y + h * 0.62, h * 0.19, 'ochre', 5, 0.3); chip(g, b, leafAt(x, y + h * 0.95, h * 0.2, h * 0.07, -Math.PI / 2), glaze(r, 'rust'), '#d0d0d0'); } };
  const blocks = (y, h) => { const n = 20, q = S / n; for (let i = 0; i < n; i++) chip(g, b, rect(i * q + 5, y + 4, q - 10, h - 8), glaze(r, ['green', 'ochre', 'navy', 'rust'][i % 4]), '#cfcfcf'); };
  const beads = (y, h) => { g.fillStyle = 'rgba(96,52,30,.5)'; g.fillRect(0, y, S, h); const n = 16; for (let i = 0; i < n; i++) chip(g, b, disc((i + 0.5) * S / n, y + h / 2, h * 0.36), glaze(r, ['rust', 'green', 'shell'][i % 3]), '#f0f0f0'); };
  const petals = (y, h) => { const n = 13, q = S / n; for (let i = 0; i < n; i++) { const x = (i + 0.5) * q; chip(g, b, (z) => { z.moveTo(x - q * 0.44, y); z.quadraticCurveTo(x - q * 0.5, y + h * 0.7, x, y + h); z.quadraticCurveTo(x + q * 0.5, y + h * 0.7, x + q * 0.44, y); }, glaze(r, 'shell'), '#c0c0c0'); chip(g, b, leafAt(x, y + 4, h * 0.6, q * 0.16, Math.PI / 2), glaze(r, i % 2 ? 'green' : 'rust'), '#eee'); } };
  let y = 0; const gap = 14, put = (h, fn, ...a) => { fn(y, h, ...a); y += h + gap; }, line = (h, k) => { strip(g, b, r, S, y, h, k); y += h + gap; };
  line(26, 'green'); put(190, scroll, 0); line(20, 'rust'); put(74, blocks); line(24, 'green'); put(170, arches, 'green'); line(18, 'navy'); put(64, beads); put(120, petals);
  line(26, 'green'); put(170, arches, 'navy'); line(22, 'rust'); put(200, scroll, 1); line(24, 'green'); put(70, blocks); put(110, petals); line(18, 'green'); put(62, beads); 
  put(Math.max(60, H - y - gap), scroll, 2); return { map: toTexture(c), normalMap: normalFrom(bc, 3.4) };
}
// White pilasters with chains of small flowers between green glazed fillets (photo 06-04).
export function porcelainChains(seed = 4, base = '#d9d4c7') {
  const S = 1024, r = rng(seed), [c, g, bc, b] = plasterBase(S, S, r, base, '#666'), n = 4, q = S / n;
  for (let i = 0; i < n; i++) { const x = (i + 0.5) * q, big = i % 2 === 0; for (const s of [1, -1]) for (let j = 0; j < 14; j++) chip(g, b, rect(x + s * q * 0.44 - 5, j * S / 14 + 2, 11, S / 14 - 5), glaze(r, 'green'), '#e8e8e8');
    const m = big ? 5 : 8; for (let j = 0; j < m; j++) { const y = (j + 0.5) * S / m, R = big ? 44 : 27; bloom(g, b, r, x, y, R, ['ochre', 'rust', 'ochre', 'rose'][j % 4], big ? 8 : 5, 0.3); for (const s of [1, -1]) { const ly = y + S / m / 2; chip(g, b, leafAt(x + s * 6, ly, big ? 62 : 34, big ? 17 : 9, s > 0 ? -0.8 : Math.PI + 0.8), glaze(r, big ? 'navy' : 'green'), '#cacaca'); chip(g, b, leafAt(x + s * 6, ly, big ? 62 : 34, big ? 17 : 9, s > 0 ? 0.8 : Math.PI - 0.8), glaze(r, 'green'), '#cacaca'); } } }
  return { map: toTexture(c), normalMap: normalFrom(bc, 3) };
}
// Tower ribs: tight rows of chips that read as grey-white lace from below (photos 05-02, 05-04).
export function porcelainLace(seed = 8, base = '#aeaa9e') {
  const S = 1024, r = rng(seed), [c, g, bc, b] = plasterBase(S, S, r, base, '#3c3c3c'), n = 8, q = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = (i + 0.5) * q, y = (j + 0.5) * q; if (i % 2) { chip(g, b, rect(x - q * 0.4, y - q * 0.42, q * 0.8, q * 0.84), glaze(r, 'shell'), '#bbb'); bloom(g, b, r, x, y, q * 0.33, ['navy', 'green', 'ochre', 'rust'][(j + (i >> 1)) % 4], 6, 0); } else { g.fillStyle = 'rgba(52,56,54,.45)'; g.fillRect(x - q * 0.5, y - q * 0.5, q, q); for (const s of [-0.28, 0, 0.28]) chip(g, b, leafAt(x + s * q, y + q * 0.42, q * 0.84, q * 0.12, -Math.PI / 2), glaze(r, s ? 'shell' : 'green'), '#ddd'); } }
  return { map: toTexture(c), normalMap: normalFrom(bc, 3) };
}

// Phra Ubosot walls: gilt ogival net over dark mirror glass (photo 03-03).
export function ogiveNet() {
  const S = 1024, r = rng(23), [c, g] = canvas(S), [bc, b] = canvas(S), n = 4, q = S / n; g.fillStyle = '#2a2340'; g.fillRect(0, 0, S, S); b.fillStyle = '#444'; b.fillRect(0, 0, S, S);
  for (let i = 0; i < 2600; i++) { const x = r() * S, y = r() * S; g.fillStyle = ['#3a3566', '#27406b', '#54304a', '#1d2c3c', '#6b5a3a'][Math.floor(r() * 5)]; g.fillRect(x, y, 12 + r() * 10, 12 + r() * 10); }
  const ogive = (x, y, k) => (z) => { z.moveTo(x, y - q * k); z.bezierCurveTo(x + q * 0.1 * k, y - q * 0.6 * k, x + q * 0.52 * k, y - q * 0.4 * k, x + q * 0.5 * k, y); z.bezierCurveTo(x + q * 0.46 * k, y + q * 0.45 * k, x + q * 0.1 * k, y + q * 0.6 * k, x, y + q * k); z.bezierCurveTo(x - q * 0.1 * k, y + q * 0.6 * k, x - q * 0.46 * k, y + q * 0.45 * k, x - q * 0.5 * k, y); z.bezierCurveTo(x - q * 0.52 * k, y - q * 0.4 * k, x - q * 0.1 * k, y - q * 0.6 * k, x, y - q * k); };
  for (let j = -1; j <= n + 1; j++) for (let i = -1; i <= n; i++) { const x = (i + (j % 2 ? 1 : 0.5)) * q, y = j * q; for (const [z, a, w] of [[g, '#7a5220', 24], [g, '#d9a94c', 15], [b, '#e8e8e8', 17]]) { z.strokeStyle = a; z.lineWidth = w; z.beginPath(); ogive(x, y, 0.93)(z); z.stroke(); } for (const [z, a] of [[g, '#c08f3a'], [b, '#ccc']]) { z.fillStyle = a; z.beginPath(); ogive(x, y, 0.42)(z); z.fill(); } g.fillStyle = '#1d3a5c'; g.beginPath(); ogive(x, y, 0.2)(g); g.fill(); }
  return { map: toTexture(c), normalMap: normalFrom(bc, 2.4) };
}
// Square pillar face: gilt edges and a blue mirror-glass panel of lozenges.
export function pillarGlass(panel = '#4f86a8') {
  const S = 512, r = rng(29), [c, g] = canvas(S), [bc, b] = canvas(S); g.fillStyle = '#d6a348'; g.fillRect(0, 0, S, S); b.fillStyle = '#aaa'; b.fillRect(0, 0, S, S); const col = new THREE.Color();
  for (let j = 0; j < 8; j++) for (const x of [30, 80, 402, 452]) { g.fillStyle = '#8f6122'; g.fillRect(x, j * 64, 4, 64); chip(g, b, leafAt(x + 16, j * 64 + 60, 54, 13, -Math.PI / 2), '#ecc265', '#fff'); }
  g.fillStyle = '#e9e4cf'; g.fillRect(140, 0, 232, S); b.fillStyle = '#555'; b.fillRect(140, 0, 232, S);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const x = 140 + (i + 0.5) * 58, y = (j + 0.5) * 64; col.set(panel).offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.16); g.fillStyle = col.getStyle(); b.fillStyle = `hsl(0,0%,${45 + r() * 25}%)`; for (const z of [g, b]) { z.beginPath(); z.moveTo(x, y - 30); z.lineTo(x + 27, y); z.lineTo(x, y + 30); z.lineTo(x - 27, y); z.fill(); } }
  return { map: toTexture(c), normalMap: normalFrom(bc, 1.8) };
}
// The great chedi: small gold mosaic tiles, satin, each course slightly different.
export function goldCourses() {
  const S = 512, r = rng(37), [c, g] = canvas(S), [bc, b] = canvas(S), col = new THREE.Color(), n = 16, q = S / n; g.fillStyle = '#8a6124'; g.fillRect(0, 0, S, S); b.fillStyle = '#888'; b.fillRect(0, 0, S, S);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { col.set('#d9a545').offsetHSL((r() - 0.5) * 0.02, (r() - 0.5) * 0.1, (r() - 0.5) * 0.09); g.fillStyle = col.getStyle(); g.fillRect(i * q + 1, j * q + 1, q - 2, q - 2); const k = 170 + Math.floor(r() * 30); b.fillStyle = `rgb(${k},${k},${k})`; b.fillRect(i * q + 1, j * q + 1, q - 2, q - 2); }
  return { map: toTexture(c), normalMap: normalFrom(bc, 0.7) };
}

// Mirror-glass mosaic framed by gilded lattice.
export function glassMosaic(glass, gold = '#e2b04a', seed = 3) {
  const S = 512, N = 8, r = rng(seed), q = S / N;
  const [c, g] = canvas(S), [bc, b] = canvas(S);
  g.fillStyle = gold; g.fillRect(0, 0, S, S);
  b.fillStyle = '#bbb'; b.fillRect(0, 0, S, S);
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = (i + 0.5) * q, y = (j + 0.5) * q;
    col.set(glass).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.12);
    for (const [ctx, f] of [[g, col.getStyle()], [b, `hsl(0,0%,${20 + r() * 25}%)`]]) {
      ctx.fillStyle = f;
      ctx.beginPath();
      ctx.moveTo(x, y - q * 0.47); ctx.lineTo(x + q * 0.47, y); ctx.lineTo(x, y + q * 0.47); ctx.lineTo(x - q * 0.47, y);
      ctx.fill();
    }
    flower(g, b, x, y, q * 0.2, 4, '#f6d98a', '#fff3cf');
  }
  return { map: toTexture(c), normalMap: normalFrom(bc, 1.8) };
}

// Carved and gilded scrollwork with dark, deep-cut ground between the leaves.
export function goldRelief(seed = 5) {
  const S = 1024, r = rng(seed), [c, g] = canvas(S), [bc, b] = canvas(S), n = 4, q = S / n; g.fillStyle = '#a06c28'; g.fillRect(0, 0, S, S); b.fillStyle = '#333'; b.fillRect(0, 0, S, S); speckle(g, S, S, r, 6000, 0.16);
  const tone = () => ['#ecb856', '#e2a945', '#f3c86c', '#d59a3a'][Math.floor(r() * 4)];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) wrapped(S, (i + 0.5) * q, (j + 0.5) * q, q, (x, y) => {
    const o = (i + j) % 2 ? 1 : -1; for (let k = 0; k < 4; k++) for (let m = 0; m < 6; m++) { const a = k * Math.PI / 2 + o * m * 0.33 + 0.3, R = q * (0.12 + m * 0.085); chip(g, b, leafAt(x + Math.cos(a) * R, y + Math.sin(a) * R, q * 0.23, q * 0.055, a + o * 1.1), tone(), '#d8d8d8'); chip(g, b, leafAt(x + Math.cos(a) * R, y + Math.sin(a) * R, q * 0.14, q * 0.04, a - o * 0.7), tone(), '#bcbcbc'); }
    for (let k = 0; k < 8; k++) chip(g, b, leafAt(x, y, q * 0.15, q * 0.045, k * Math.PI / 4), tone(), '#f2f2f2'); chip(g, b, disc(x, y, q * 0.045), '#f3cc78', '#fff');
  });
  return { map: toTexture(c), normalMap: normalFrom(bc, 2.6) };
}

const tileRelief = {};
export function roofTiles(color, seed = 7, want = null) {
  const S = 1024, N = 12, q = S / N, r = rng(seed);
  const [c, g] = canvas(S), [bc, b] = canvas(S);
  const col = new THREE.Color();
  for (let j = 0; j <= N + 1; j++) for (let i = -1; i <= N; i++) {
    const x = i * q + (j % 2 ? q / 2 : 0), y = j * q;
    const k = ((i + N) % N) * 31 + (j % N) * 17;
    { const v = rng(k * 7 + seed), a = v(), z = v(); col.set(color).offsetHSL((z - 0.5) * 0.025, (a - 0.5) * 0.12, (a - 0.5) * 0.13 - (z > 0.93 ? 0.08 : 0)); }
    const path = (ctx) => {
      ctx.beginPath(); ctx.moveTo(x, y - q); ctx.lineTo(x + q, y - q); ctx.lineTo(x + q, y - q * 0.2);
      ctx.quadraticCurveTo(x + q * 0.95, y + q * 0.28, x + q / 2, y + q * 0.45);
      ctx.quadraticCurveTo(x + q * 0.05, y + q * 0.28, x, y - q * 0.2); ctx.fill();
    };
    // painted bottom row last so upper tiles overlap lower ones
    g.globalCompositeOperation = b.globalCompositeOperation = 'destination-over';
    g.fillStyle = col.getStyle(); path(g);
    const lg = b.createLinearGradient(0, y - q, 0, y + q * 0.45);
    lg.addColorStop(0, '#222'); lg.addColorStop(1, '#eee');
    b.fillStyle = lg; path(b);
  }
  g.globalCompositeOperation = 'source-over';
  for (let j = 0; j < N; j++) { const l = g.createLinearGradient(0, j * q - q * 0.1, 0, j * q + q * 0.45); l.addColorStop(0, 'rgba(20,14,10,.34)'); l.addColorStop(1, 'rgba(20,14,10,0)'); g.fillStyle = l; g.fillRect(0, j * q - q * 0.1, S, q * 0.55); }
  speckle(g, S, S, r, 9000, 0.14);
  if (want) return want === 'relief' ? normalFrom(bc, 2.8) : { map: toTexture(c) };
  return { map: toTexture(c), normalMap: (tileRelief[seed] ||= normalFrom(bc, 2.8)).clone() };
}

export function paving(base, joint, cells = 4, seed = 9) { // staggered slabs, each cut from slightly different stone
  const S = 1024, rows = cells, r = rng(seed), [c, g] = canvas(S), [bc, b] = canvas(S), h = S / rows, w = S / Math.max(2, Math.round(cells * 0.66)), col = new THREE.Color();
  g.fillStyle = joint; g.fillRect(0, 0, S, S); b.fillStyle = '#6a6a6a'; b.fillRect(0, 0, S, S);
  for (let j = 0; j < rows; j++) for (let i = -1; i < S / w; i++) { const x = i * w + (j % 2 ? w / 2 : 0), v = rng((((i + S / w) % (S / w)) * 53 + j * 17 + seed) | 0), a = v(), z = v(); col.set(base).offsetHSL((z - 0.5) * 0.03, (z - 0.5) * 0.05, (a - 0.5) * 0.1); g.fillStyle = col.getStyle(); g.fillRect(x + 1.5, j * h + 1.5, w - 3, h - 3); const k = 158 + Math.floor(a * 22); b.fillStyle = `rgb(${k},${k},${k})`; b.fillRect(x + 1.5, j * h + 1.5, w - 3, h - 3); }
  for (let i = 0; i < 70; i++) { const x = r() * S, y = r() * S, R = 30 + r() * 130, d = r() * 0.1; wrapped(S, x, y, R, (a, q) => { const l = g.createRadialGradient(a, q, 0, a, q, R); l.addColorStop(0, `rgba(58,50,40,${d})`); l.addColorStop(1, 'rgba(58,50,40,0)'); g.fillStyle = l; g.fillRect(a - R, q - R, R * 2, R * 2); }); }
  speckle(g, S, S, r, 26000, 0.09); return { map: toTexture(c), normalMap: normalFrom(bc, 1.1) };
}

// White mortar ribs over red-brown tiles, running down the slope (photo 03-02)
export function ribbedRoof() {
  const S = 512, r = rng(19), [c, g] = canvas(S), [bc, b] = canvas(S), n = 8, q = S / n; g.fillStyle = '#7c4538'; g.fillRect(0, 0, S, S); b.fillStyle = '#333'; b.fillRect(0, 0, S, S);
  for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { g.fillStyle = `rgba(${40 + r() * 60},${20 + r() * 20},16,${r() * 0.3})`; g.fillRect(i * q, j * S / 8, q, S / 8 - 3); }
  for (let i = 0; i < n; i++) { const x = (i + 0.5) * q, l = b.createLinearGradient(x - q * 0.27, 0, x + q * 0.27, 0); l.addColorStop(0, '#444'); l.addColorStop(0.5, '#fff'); l.addColorStop(1, '#444'); b.fillStyle = l; b.fillRect(x - q * 0.27, 0, q * 0.54, S); g.fillStyle = '#ddd8cc'; g.fillRect(x - q * 0.27, 0, q * 0.54, S); }
  speckle(g, S, S, r, 5000, 0.08); return { map: toTexture(c), normalMap: normalFrom(bc, 3) };
}

export function plaster(base, seed = 11) {
  const S = 512, r = rng(seed);
  const [c, g] = canvas(S);
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) {
    const x = r() * S, y = r() * S, R = 30 + r() * 90;
    wrapped(S, x, y, R, (a, d) => {
      const lg = g.createRadialGradient(a, d, 0, a, d, R);
      lg.addColorStop(0, `rgba(90,75,50,${r() * 0.05})`); lg.addColorStop(1, 'rgba(90,75,50,0)');
      g.fillStyle = lg; g.fillRect(a - R, d - R, R * 2, R * 2);
    });
  }
  speckle(g, S, S, r, 4000, 0.05);
  return { map: toTexture(c) };
}

export function grass() {
  const S = 512, r = rng(13);
  const [c, g] = canvas(S);
  g.fillStyle = '#54773a'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 16000; i++) {
    g.strokeStyle = `hsla(${85 + r() * 30},${35 + r() * 25}%,${20 + r() * 26}%,.5)`;
    const x = r() * S, y = r() * S;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 6, y - 3 - r() * 7); g.stroke();
  }
  return { map: toTexture(c) };
}

export function waterNormal() {
  const S = 512, [c, g] = canvas(S);
  const img = g.createImageData(S, S), r = rng(21), W = [];
  for (let i = 0; i < 26; i++) W.push([Math.round((r() - 0.5) * 18), Math.round((r() - 0.5) * 18), r() * 6.28, 0.4 + r()]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0;
    for (const [a, b, p, k] of W) v += Math.sin((a * x + b * y) / S * 6.2832 + p) * k;
    const i = (y * S + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 128 + v * 7; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return normalFrom(c, 3);
}

export function ceilingStars() {
  const S = 512, [c, g] = canvas(S), [, b] = canvas(S);
  g.fillStyle = '#7d1d17'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const x = (i + 0.5) * 256, y = (j + 0.5) * 256;
    flower(g, b, x, y, 84, 8, '#e8b94f', '#fff0be');
    flower(g, b, x, y, 44, 8, '#f8dc8c', '#c9502f', 0.4);
  }
  return { map: toTexture(c) };
}

// ---------- mural painting (original compositions in the manner of Thai epic murals) ----------
function paintPalace(g, x, y, s, r) {
  const roof = ['#b5452c', '#2f6b4d', '#2b5786'][Math.floor(r() * 3)];
  g.fillStyle = '#f1e6cc'; g.fillRect(x - 40 * s, y - 44 * s, 80 * s, 44 * s);
  g.fillStyle = '#7a2a1c';
  for (let i = -1; i <= 1; i++) g.fillRect(x + i * 24 * s - 6 * s, y - 34 * s, 12 * s, 34 * s);
  for (let t = 0; t < 3; t++) {
    const w = (58 - t * 14) * s, yy = y - (44 + t * 17) * s;
    g.fillStyle = roof;
    g.beginPath(); g.moveTo(x - w, yy); g.quadraticCurveTo(x - w * 0.4, yy - 6 * s, x, yy - 34 * s);
    g.quadraticCurveTo(x + w * 0.4, yy - 6 * s, x + w, yy); g.fill();
    g.strokeStyle = '#e8b84a'; g.lineWidth = 3 * s; g.stroke();
  }
  g.fillStyle = '#e8b84a';
  g.beginPath(); g.moveTo(x - 8 * s, y - 108 * s); g.lineTo(x, y - 175 * s); g.lineTo(x + 8 * s, y - 108 * s); g.fill();
}

function paintFigure(g, x, y, s, skin, cloth, dir, weapon) {
  g.save(); g.translate(x, y); g.scale(s * dir, s);
  g.lineCap = g.lineJoin = 'round';
  const limb = (pts, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke(); };
  limb([[0, -26], [-13, -14], [-17, 0]], 6, cloth); limb([[0, -26], [14, -16], [12, 0]], 6, cloth); // archer's stance
  limb([[0, -46], [-14, -40], [-20, -50]], 4, skin); limb([[0, -46], [15, -47], [24, -52]], 4, skin);
  g.fillStyle = skin; g.beginPath(); g.ellipse(0, -39, 7, 12, 0, 0, 7); g.fill();
  g.fillStyle = cloth; g.beginPath(); g.moveTo(-9, -30); g.lineTo(9, -30); g.lineTo(13, -18); g.lineTo(-13, -18); g.fill();
  g.fillStyle = '#ecc05a'; g.fillRect(-8, -32, 16, 4); g.fillRect(-8, -49, 16, 3);
  g.fillStyle = skin; g.beginPath(); g.arc(1, -56, 6, 0, 7); g.fill();
  g.fillStyle = '#ecc05a'; g.beginPath(); g.moveTo(-7, -59); g.lineTo(0, -80); g.lineTo(8, -59); g.fill();
  if (weapon === 'bow') { g.strokeStyle = '#ecc05a'; g.lineWidth = 2; g.beginPath(); g.arc(18, -50, 20, -1.2, 1.2); g.stroke(); }
  else if (weapon) limb([[24, -52], [30, -78]], 2.5, '#ddd');
  g.restore();
}

export function muralPanel(seed, w = 1024, h = 512) {
  const r = rng(seed * 977 + 5), [c, g] = canvas(w, h);
  const sky = g.createLinearGradient(0, 0, 0, h);
  const tones = [['#1f3a4a', '#c79a5a'], ['#3b2a26', '#c46f3c'], ['#23483f', '#d6b56e'], ['#2c3357', '#d2a273']][seed % 4];
  sky.addColorStop(0, tones[0]); sky.addColorStop(0.6, tones[1]); sky.addColorStop(1, '#8b6a3c');
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) { // scrolling clouds
    const x = r() * w, y = r() * h * 0.28, s = 14 + r() * 22;
    g.strokeStyle = 'rgba(250,228,180,.55)'; g.lineWidth = 3;
    for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + k * s * 0.9, y, s * (0.8 - k * 0.15), Math.PI, 0); g.stroke(); }
  }
  for (let l = 0; l < 3; l++) { // layered hills
    const y0 = h * (0.42 + l * 0.13);
    g.fillStyle = ['#4f6b5b', '#5f6f3f', '#7b6335'][l];
    g.beginPath(); g.moveTo(0, h);
    for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 - Math.abs(Math.sin(x * 0.011 * (l + 1) + seed + l)) * 52 - r() * 6);
    g.lineTo(w, h); g.fill();
  }
  paintPalace(g, w * (0.12 + r() * 0.36), h * (0.6 + r() * 0.08), 1 + r() * 0.5, r);
  if (seed % 3) paintPalace(g, w * (0.62 + r() * 0.28), h * 0.62, 0.7 + r() * 0.5, r);
  for (let i = 0; i < 12; i++) { // trees
    const x = r() * w, y = h * (0.55 + r() * 0.2), s = 12 + r() * 14;
    g.strokeStyle = '#3c2717'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4, y - s * 2); g.stroke();
    for (let k = 0; k < 16; k++) {
      g.fillStyle = `hsl(${95 + r() * 40},35%,${18 + r() * 20}%)`;
      g.beginPath(); g.arc(x + (r() - 0.5) * s * 2.4, y - s * 2 - r() * s, s * 0.34, 0, 7); g.fill();
    }
  }
  if (seed % 4 === 1) { // river with stylised waves
    g.fillStyle = '#28566b'; g.fillRect(0, h * 0.84, w, h * 0.16);
    g.strokeStyle = '#a9c9c4'; g.lineWidth = 2;
    for (let i = 0; i < 90; i++) { const x = r() * w, y = h * 0.86 + r() * h * 0.13; g.beginPath(); g.arc(x, y, 9, Math.PI, 0); g.stroke(); }
  }
  const skins = ['#2f8f5b', '#f0ead8', '#c79a62', '#3a5fa0', '#a63d32', '#d8b27a'], cloths = ['#a12e25', '#245f8c', '#6e3b84', '#c6803a', '#1f6d55'];
  for (let i = 0; i < 26; i++) { // two armies meeting
    const left = i % 2 === 0, row = Math.floor(i / 9);
    const x = left ? w * (0.05 + r() * 0.42) : w * (0.54 + r() * 0.42);
    paintFigure(g, x, h * (0.72 + row * 0.09) + r() * 12, 0.8 + row * 0.16, skins[Math.floor(r() * skins.length)], cloths[Math.floor(r() * cloths.length)], left ? 1 : -1, ['bow', 'sword', null][i % 3]);
  }
  paintFigure(g, w * 0.4, h * 0.86, 1.9, '#2f8f5b', '#a12e25', 1, 'bow');
  paintFigure(g, w * 0.62, h * 0.87, 2.1, seed % 2 ? '#3a5fa0' : '#f0ead8', '#6e3b84', -1, 'sword');
  g.strokeStyle = '#d5a03c'; g.lineWidth = 14; g.strokeRect(0, 0, w, h);
  g.strokeStyle = '#6d1f18'; g.lineWidth = 4; g.strokeRect(12, 12, w - 24, h - 24);
  speckle(g, w, h, r, 7000, 0.08);
  return toTexture(c, { repeat: false });
}

// ---------- inside the ordination hall: full-height painted walls and the red ceiling. Layout and colours follow photos 17-01, 17-02 and 03-07; every scene is our own drawing. ----------
function waves(g, x0, y0, w, h, s, back = '#77746a', line = '#d0c7ac') { // overlapping fish-scale waves with a curl in each
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); g.fillStyle = back; g.fillRect(x0, y0, w, h); g.lineWidth = s * 0.07;
  for (let j = 0; j * s * 0.5 < h + s; j++) for (let i = -1; i * s * 1.6 < w + s * 2; i++) { const x = x0 + i * s * 1.6 + (j % 2) * s * 0.8, y = y0 + j * s * 0.5; g.fillStyle = back; g.strokeStyle = line; for (const q of [1, 0.74, 0.48]) { g.beginPath(); g.ellipse(x, y + s * 0.35, s * 0.86 * q, s * 0.62 * q, 0, Math.PI, 0); if (q === 1) g.fill(); g.stroke(); } g.beginPath(); g.arc(x, y + s * 0.24, s * 0.12, 1, 6); g.stroke(); }
  g.restore();
}
function bush(g, x, y, s, r) {
  for (let i = 0; i < 12; i++) { g.fillStyle = `hsl(${120 + r() * 40},${18 + r() * 14}%,${7 + r() * 7}%)`; g.beginPath(); g.arc(x + (r() - 0.5) * s * 2, y - r() * s * 1.2, s * (0.3 + r() * 0.25), 0, 7); g.fill(); }
  for (let i = 0; i < 46; i++) { const a = r() * 6.3, q = Math.sqrt(r()) * s; g.fillStyle = `hsla(${85 + r() * 50},${22 + r() * 18}%,${20 + r() * 20}%,.75)`; g.beginPath(); g.ellipse(x + Math.cos(a) * q * 1.1, y - s * 0.6 + Math.sin(a) * q * 0.75, s * 0.075, s * 0.04, r() * 3, 0, 7); g.fill(); }
}
function rock(g, x, y, w, h, r) { // craggy pillar standing on y
  g.fillStyle = '#17150f'; g.beginPath(); g.moveTo(x - w * 0.75, y - h); for (let i = 1; i <= 8; i++) g.lineTo(x - w * (0.34 + 0.4 * Math.pow(1 - i / 8, 3) + r() * 0.1), y - h + h * i / 8); for (let i = 8; i >= 0; i--) g.lineTo(x + w * (0.34 + 0.4 * Math.pow(1 - i / 8, 3) + r() * 0.1), y - h + h * i / 8); g.closePath(); g.fill();
  for (let i = 0; i < 26; i++) { const px = x + (r() - 0.5) * w * 0.7, py = y - h * (0.05 + r() * 0.85); g.strokeStyle = `rgba(${120 + r() * 60},${96 + r() * 40},${66 + r() * 30},${0.18 + r() * 0.3})`; g.lineWidth = 1 + r() * 3; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + (r() - 0.5) * 14, py + h * 0.05, px + (r() - 0.5) * 10, py + h * 0.12); g.stroke(); }
}
function goldSeated(g, x, y, s, skin = '#e6bd5c') { // small seated figure with a pointed crown
  g.fillStyle = skin; g.beginPath(); g.ellipse(x, y - s * 0.12, s * 0.42, s * 0.13, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - s * 0.2, y - s * 0.6); g.lineTo(x + s * 0.2, y - s * 0.6); g.lineTo(x + s * 0.12, y - s * 0.12); g.lineTo(x - s * 0.12, y - s * 0.12); g.fill();
  g.beginPath(); g.arc(x, y - s * 0.74, s * 0.11, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - s * 0.1, y - s * 0.8); g.lineTo(x, y - s * 1.12); g.lineTo(x + s * 0.1, y - s * 0.8); g.fill(); g.strokeStyle = '#6b3a16'; g.lineWidth = Math.max(1, s * 0.03); g.beginPath(); g.moveTo(x - s * 0.2, y - s * 0.55); g.lineTo(x - s * 0.3, y - s * 0.28); g.lineTo(x, y - s * 0.24); g.stroke();
}
function shrine(g, x, y, s, inner = '#a32c1c') { // gilded pavilion, open front, three spired gables
  const G = '#cf9d3f', D = '#7a5320'; g.fillStyle = G; for (const [w, h, o] of [[1.25, 0.12, 0], [1.1, 0.12, 0.12], [0.98, 0.1, 0.24]]) g.fillRect(x - s * w / 2, y - s * (o + h), s * w, s * h); g.strokeStyle = D; g.lineWidth = Math.max(1, s * 0.018); for (const o of [0.12, 0.24]) { g.beginPath(); g.moveTo(x - s * 0.6, y - s * o); g.lineTo(x + s * 0.6, y - s * o); g.stroke(); }
  g.fillStyle = inner; g.fillRect(x - s * 0.44, y - s * 1.25, s * 0.88, s * 0.92); goldSeated(g, x, y - s * 0.36, s * 0.5, '#efe2c0');
  g.fillStyle = G; for (const q of [-0.44, -0.2, 0.2, 0.44]) g.fillRect(x + s * q - s * 0.025, y - s * 1.25, s * 0.05, s * 0.92);
  for (const [q, h, w] of [[-0.32, 0.62, 0.42], [0.32, 0.62, 0.42], [0, 1.0, 0.56]]) for (const [k, c] of [[1, G], [0.72, '#2c5a46'], [0.46, G]]) { g.fillStyle = c; g.beginPath(); g.moveTo(x + s * (q - w * k / 2), y - s * 1.22); g.quadraticCurveTo(x + s * (q - w * k * 0.12), y - s * (1.22 + h * k * 0.35), x + s * q, y - s * (1.22 + h * k)); g.quadraticCurveTo(x + s * (q + w * k * 0.12), y - s * (1.22 + h * k * 0.35), x + s * (q + w * k / 2), y - s * 1.22); g.fill(); }
}
function elephant(g, x, y, s, d) {
  g.save(); g.translate(x, y); g.scale(s * d, s); g.fillStyle = '#8f8a80'; for (const q of [-26, -14, 10, 22]) g.fillRect(q, -30, 9, 30); g.beginPath(); g.ellipse(0, -42, 34, 21, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(36, -52, 14, 15, 0, 0, 7); g.fill(); g.strokeStyle = '#8f8a80'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(47, -48); g.quadraticCurveTo(56, -26, 50, -10); g.stroke(); g.strokeStyle = '#efe6cf'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(46, -42); g.quadraticCurveTo(58, -40, 62, -47); g.stroke(); g.fillStyle = '#767067'; g.beginPath(); g.ellipse(29, -52, 8, 12, 0.3, 0, 7); g.fill();
  g.fillStyle = '#a12e25'; g.fillRect(-20, -62, 40, 20); g.fillStyle = '#e0b04a'; g.fillRect(-20, -46, 40, 3); g.fillRect(-12, -72, 24, 10); g.fillRect(-12, -98, 2, 28); g.fillRect(10, -98, 2, 28); g.beginPath(); g.moveTo(-17, -96); g.lineTo(0, -120); g.lineTo(17, -96); g.fill(); g.restore(); goldSeated(g, x, y - 70 * s, 26 * s, '#efe2c0');
}
function barge(g, x, y, s, d, r) {
  g.save(); g.translate(x, y); g.scale(s * d, s); g.fillStyle = ['#7d241a', '#1f4c40', '#2b2620'][Math.floor(r() * 3)]; g.beginPath(); g.moveTo(-150, -26); g.quadraticCurveTo(-130, 4, -90, 6); g.lineTo(90, 6); g.quadraticCurveTo(140, 2, 158, -62); g.quadraticCurveTo(136, -14, 88, -10); g.lineTo(-96, -10); g.quadraticCurveTo(-130, -12, -150, -26); g.fill(); g.strokeStyle = '#e0b04a'; g.lineWidth = 3; g.stroke();
  g.fillStyle = '#d9a640'; g.beginPath(); g.arc(158, -66, 8, 0, 7); g.fill(); g.fillStyle = '#8c2a1e'; g.fillRect(-20, -44, 40, 34); g.fillStyle = '#e0b04a'; g.beginPath(); g.moveTo(-28, -42); g.quadraticCurveTo(-6, -50, 0, -84); g.quadraticCurveTo(6, -50, 28, -42); g.fill();
  for (let i = -8; i <= 8; i++) { if (Math.abs(i) < 3) continue; const q = i * 11; g.fillStyle = '#a8322a'; g.fillRect(q - 3, -24, 7, 14); g.fillStyle = '#d8b27a'; g.beginPath(); g.arc(q, -28, 4, 0, 7); g.fill(); g.strokeStyle = '#d9a640'; g.lineWidth = 2; g.beginPath(); g.moveTo(q, -18); g.lineTo(q + 12, 14); g.stroke(); } g.restore();
}
function land(g, x0, y0, w, h, r, n = 30) { // dark wooded hills, ridge behind ridge, with crags, scrub and clearings
  const q = g.createLinearGradient(0, y0, 0, y0 + h); q.addColorStop(0, '#2b3d38'); q.addColorStop(0.5, '#1f2a20'); q.addColorStop(1, '#4a3a24'); g.fillStyle = q; g.fillRect(x0, y0, w, h);
  g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
  for (let l = 0; l < 6; l++) { const y = y0 + h * (0.14 + l * 0.145), a = r() * 9, Y = (x) => y - Math.abs(Math.sin(x * 0.007 * (1 + l * 0.13) + a)) * h * 0.12 - Math.sin(x * 0.034 + a) * h * 0.016;
    const c = g.createLinearGradient(0, y - h * 0.13, 0, y + h * 0.12), T = [['#5b7562', '#22332a'], ['#4c6248', '#1c281e'], ['#5a6238', '#23281a'], ['#75643a', '#2c2617'], ['#5d6b3c', '#262b1b'], ['#80683f', '#3c2f1c']][l]; c.addColorStop(0, T[0]); c.addColorStop(1, T[1]); g.fillStyle = c; g.beginPath(); g.moveTo(x0, y0 + h); for (let x = 0; x <= w; x += 12) g.lineTo(x0 + x, Y(x)); g.lineTo(x0 + w, y0 + h); g.fill();
    for (let i = 0; i < n * 0.55; i++) { const x = r() * w; bush(g, x0 + x, Y(x) + 6 + r() * h * 0.05, 11 + r() * 15 + l * 3, r); }
    for (let i = 0; i < 3; i++) if (r() < 0.6) { const x = r() * w; rock(g, x0 + x, Y(x) + h * 0.05, 34 + r() * 46, h * (0.07 + r() * 0.08), r); }
    for (let i = 0; i < n * 2; i++) { const x = r() * w, v = Y(x) + r() * h * 0.12; g.strokeStyle = `rgba(${170 + r() * 40},${150 + r() * 40},${95},${0.1 + r() * 0.2})`; g.lineWidth = 1 + r() * 1.5; g.beginPath(); g.moveTo(x0 + x, v); g.quadraticCurveTo(x0 + x + 8, v - 9, x0 + x + 20, v - 2); g.stroke(); }
  } g.restore();
}
function river(g, x, y, w, h, s, back, line) { g.save(); g.beginPath(); g.moveTo(x, y + h * 0.5); g.bezierCurveTo(x + w * 0.2, y - h * 0.1, x + w * 0.35, y + h * 0.35, x + w * 0.55, y + h * 0.1); g.bezierCurveTo(x + w * 0.75, y - h * 0.1, x + w * 0.9, y + h * 0.2, x + w, y + h * 0.45); g.bezierCurveTo(x + w * 0.85, y + h * 0.7, x + w * 0.7, y + h * 0.75, x + w * 0.5, y + h * 0.85); g.bezierCurveTo(x + w * 0.3, y + h * 1.1, x + w * 0.15, y + h * 0.95, x, y + h * 0.5); g.clip(); waves(g, x, y - h * 0.1, w, h * 1.2, s, back, line); g.restore(); }
function person(g, x, y, s, skin, cloth, d, pose) { // standing, kneeling or bearing a standard
  g.save(); g.translate(x, y); g.scale(s * d, s); g.lineCap = g.lineJoin = 'round'; const k = pose === 1 ? 15 : 0; const limb = (P, w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1] + k)); g.stroke(); };
  if (k) limb([[0, -28], [9, -20], [-7, -16]], 8, cloth); else { limb([[-1, -27], [-4, -13], [-4, 0]], 5, cloth); limb([[1, -27], [4, -14], [6, 0]], 5, cloth); } limb([[0, -47], [0, -28]], 9, pose === 2 ? '#e9dfc2' : skin); limb([[-1, -29], [1, -25]], 11, cloth);
  if (pose === 2) { limb([[2, -45], [12, -40]], 3, skin); limb([[12, 0], [12, -88]], 1.6, '#c99a3e'); g.fillStyle = '#c23a2a'; g.beginPath(); g.moveTo(12, -88); g.lineTo(30, -80); g.lineTo(12, -70); g.fill(); } else { limb([[2, -45], [9, -38], [6, -47]], 3, skin); limb([[-2, -45], [-7, -36], [2, -34]], 3, skin); }
  g.fillStyle = skin; g.beginPath(); g.arc(1, -54 + k, 5, 0, 7); g.fill(); g.fillStyle = d > 0 ? '#1a1410' : '#ddb14e'; g.beginPath(); g.moveTo(-5, -55 + k); g.quadraticCurveTo(-4, -61 + k, 1, d > 0 ? -61 + k : -72 + k); g.quadraticCurveTo(6, -61 + k, 6, -56 + k); g.fill(); g.strokeStyle = '#ddb14e'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-4, -45 + k); g.lineTo(5, -45 + k); g.stroke(); g.restore();
}
function rampart(g, x, y, w, s) { g.fillStyle = '#d9cfb2'; g.fillRect(x, y - s, w, s); g.fillStyle = '#a89b7c'; g.fillRect(x, y - s * 0.24, w, s * 0.24); g.fillStyle = '#d9cfb2'; for (let i = 0; i < w; i += s * 0.5) { g.beginPath(); g.moveTo(x + i, y - s); g.lineTo(x + i + s * 0.17, y - s * 1.35); g.lineTo(x + i + s * 0.34, y - s); g.fill(); } g.strokeStyle = '#7b6d50'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - s * 0.86); g.lineTo(x + w, y - s * 0.86); g.stroke(); }
const SKIN = ['#d8b27a', '#e9d8b4', '#c79a62', '#efe6d2'], CLOTH = ['#a12e25', '#2f5f7c', '#6e3b84', '#c6803a', '#1f6d55', '#d8c9a0'];
const crowd = (g, x0, x1, y0, y1, n, s, r) => { const P = Array.from({ length: n }, () => [x0 + r() * (x1 - x0), y0 + r() * (y1 - y0)]).sort((a, b) => a[1] - b[1]); for (const [x, y] of P) person(g, x, y, s * (0.85 + r() * 0.25), SKIN[Math.floor(r() * 4)], CLOTH[Math.floor(r() * 6)], r() < 0.5 ? 1 : -1, r() < 0.45 ? 1 : 0); };
// Small groups sitting or standing together, as in the old paintings, instead of an even scatter.
const groups = (g, x0, x1, y0, y1, n, s, r) => { for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), k = 3 + Math.floor(r() * 5); crowd(g, x - k * 13 * s, x + k * 13 * s, y - 10, y + 10, k, s, r); } };
const march = (g, x0, x1, y, step, s, r) => { for (let x = x0; x < x1; x += step * (0.9 + r() * 0.2)) person(g, x, y + r() * 4, s, SKIN[Math.floor(r() * 3)], ['#a12e25', '#2f5f7c', '#1f6d55'][Math.floor(x / 420) % 3], 1, r() < 0.3 ? 2 : 0); };
const border = (g, x, y, w, h) => { g.fillStyle = '#7a1f16'; g.fillRect(x, y, w, h); g.fillStyle = '#d3a044'; g.fillRect(x, y, w, h * 0.12); g.fillRect(x, y + h * 0.88, w, h * 0.12); const n = Math.round(w / h * 1.3), q = w / n; for (let i = 0; i < n; i++) { const cx = x + (i + 0.5) * q, cy = y + h / 2; g.beginPath(); g.moveTo(cx - q * 0.36, cy); g.lineTo(cx, cy - h * 0.3); g.lineTo(cx + q * 0.36, cy); g.lineTo(cx, cy + h * 0.3); g.fill(); } };
const aged = (g, w, h, r) => { for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h, q = 60 + r() * 240, a = g.createRadialGradient(x, y, 0, x, y, q); a.addColorStop(0, `rgba(12,9,6,${0.05 + r() * 0.13})`); a.addColorStop(1, 'rgba(12,9,6,0)'); g.fillStyle = a; g.fillRect(x - q, y - q, q * 2, q * 2); } speckle(g, w, h, r, 9000, 0.07); };

// One 10 m bay of a long wall (9.4 m high, two windows): processions below the sills, birth stories between the windows, framed pictures over them and the life of the Buddha above.
export function hallMural(seed, water) {
  const w = 2048, h = 1920, r = rng(seed * 733 + 11), rnd = r, [c, g] = canvas(w, h), Y = (m) => h - m * 204.25;
  g.fillStyle = '#8c2417'; g.fillRect(0, 0, w, h); // the red upper sky
  for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * Y(8.1), s = 16 + r() * 20; g.strokeStyle = 'rgba(222,170,90,.5)'; g.lineWidth = 3; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + k * s * 0.9, y, s * (0.8 - k * 0.15), Math.PI, 0); g.stroke(); } }
  for (let i = 0; i < 7; i++) { const x = (i + 0.5) * w / 7, y = Y(8.42); goldSeated(g, x, y, 96); g.strokeStyle = '#d9a640'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 58, y); g.quadraticCurveTo(x - 66, y - 90, x, y - 138); g.quadraticCurveTo(x + 66, y - 90, x + 58, y); g.stroke(); }
  border(g, 0, Y(8.3), w, 34);
  land(g, 0, Y(8.13), w, Y(4.95) - Y(8.13), r, 46); river(g, w * (0.02 + r() * 0.5), Y(5.95), w * 0.46, 170, 30);
  for (let i = 0; i < 4; i++) { const x = w * (0.12 + i * 0.26 + (r() - 0.5) * 0.06), y = Y(5.62 + (i % 2) * 0.75), k = 1.45 + r() * 0.35; paintPalace(g, x - 70 * k, y - 4, k * 0.62, r); paintPalace(g, x + 70 * k, y - 4, k * 0.62, r); paintPalace(g, x, y, k, r); rampart(g, x - 118 * k, y + 14, 236 * k, 26); }
  { const x = w * (0.3 + r() * 0.34), y = Y(5.55); bush(g, x, y - 170, 90, r); g.fillStyle = '#b98a35'; g.fillRect(x - 70, y, 140, 30); g.strokeStyle = '#e8c067'; g.lineWidth = 6; g.beginPath(); g.ellipse(x, y - 78, 78, 104, 0, 0, 7); g.fillStyle = '#5c1710'; g.fill(); g.stroke(); goldSeated(g, x, y, 162); groups(g, x - 260, x + 260, y + 26, y + 60, 7, 0.86, r); }
  for (let i = 0; i < 4; i++) shrine(g, w * (0.05 + i * 0.3 + r() * 0.06), Y(7.05 + r() * 0.35), 80 + r() * 20); groups(g, 60, w - 60, Y(6.5), Y(5.08), 26, 0.82, r);
  border(g, 0, Y(4.98), w, 40); land(g, 0, Y(4.78), w, Y(1.32) - Y(4.78), r, 44); river(g, w / 2 - 330, Y(2.05), 660, 120, 24);
  for (const x of [w / 2, 0, w]) { const mid = x === w / 2, r = mid ? rnd : rng(31); if (!mid) for (const [m, k] of [[5.1, 26], [1.4, 22]]) for (let i = 0; i < k; i++) bush(g, x + (r() - 0.5) * 90, Y(m + 0.1 + r() * 2.85), 26 + r() * 26, r); // the edges are the same in every bay, so that neighbours join
    const X = x + (mid ? (r() - 0.5) * 60 : 0), y = Y(2.75 + r() * 0.3); paintPalace(g, X - 100, y - 4, 1, r); paintPalace(g, X + 100, y - 4, 1, r); paintPalace(g, X, y, 1.55, r); rampart(g, X - 190, y + 14, 380, 26); shrine(g, x + (r() < 0.5 ? -1 : 1) * 150, Y(4.02), 84); groups(g, x - 270, x + 270, y + 40, Y(1.42), 13, 0.84, r); }
  for (const x of [w / 4, w * 3 / 4]) for (let k = -1; k <= 1; k++) { const X = x + k * 112, y = Y(4.72); g.fillStyle = '#c99a3e'; g.fillRect(X - 50, y, 100, 138); g.fillStyle = '#e9c878'; g.fillRect(X - 43, y + 7, 86, 124); g.fillStyle = ['#27465a', '#3c5a3a', '#5a2a22'][k + 1]; g.fillRect(X - 36, y + 14, 72, 110); g.fillStyle = 'rgba(240,220,170,.25)'; g.beginPath(); g.arc(X, y + 58, 26, 0, 7); g.fill(); goldSeated(g, X, y + 116, 66); }
  border(g, 0, Y(1.32), w, 36); const y0 = Y(1.14), y1 = Y(0.2);
  if (water) { waves(g, 0, y0, w, y1 - y0, 30, '#26454c', '#8fb0a8'); for (let i = 0; i < 6; i++) barge(g, w * (i + 0.5) / 6 + (i % 2) * 40 - 20, y0 + (i % 2 ? 150 : 92), 0.92, 1, r); } else {
    const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, '#5b5130'); q.addColorStop(1, '#8a6a3a'); g.fillStyle = q; g.fillRect(0, y0, w, y1 - y0); for (let i = 0; i < 9; i++) bush(g, r() * w, y0 + 44, 26, r); march(g, 0, w, y0 + 84, 34, 0.8, r); for (let i = 0; i < 4; i++) elephant(g, w * (i + 0.5) / 4, y1 - 34, 1.05, 1); march(g, 10, w, y1 - 8, 30, 0.9, r);
  }
  g.fillStyle = '#3a120d'; g.fillRect(0, Y(0.2), w, h); g.fillStyle = '#c99a3e'; g.fillRect(0, Y(0.2), w, 6); aged(g, w, h, r); return toTexture(c);
}
// Wall behind the altar: the three worlds. Red heaven, gilded palaces on rock pillars in rising rows, the ocean and the dark Himavanta forest (photos 17-01, 17-02).
export function heavenMural() {
  const w = 2048, h = 1400, r = rng(4242), [c, g] = canvas(w, h); g.fillStyle = '#9c2b1a'; g.fillRect(0, 0, w, h);
  { const q = g.createRadialGradient(w / 2, h * 0.2, 0, w / 2, h * 0.2, w * 0.3); q.addColorStop(0, 'rgba(214,92,40,.8)'); q.addColorStop(1, 'rgba(214,92,40,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h * 0.5); }
  g.save(); g.beginPath(); g.moveTo(0, h * 0.42); g.quadraticCurveTo(w * 0.28, h * 0.36, w / 2, h * 0.17); g.quadraticCurveTo(w * 0.72, h * 0.36, w, h * 0.42); g.lineTo(w, h * 0.8); g.lineTo(0, h * 0.8); g.clip(); waves(g, 0, h * 0.12, w, h * 0.7, 40, '#6d6a60', '#cfc6ab'); g.restore();
  for (let i = -9; i <= 9; i++) { const x = w / 2 + i * w * 0.054, t = Math.abs(i) / 9, y = h * (0.15 + 0.17 * t), H = h * (0.17 - 0.03 * t); rock(g, x, y + H, 62, H, r); shrine(g, x, y + 8, 78 - t * 14, '#2b0f0b'); }
  for (let i = 0; i < 18; i++) { const x = r() * w, y = h * (0.03 + r() * 0.06); g.strokeStyle = 'rgba(226,170,92,.45)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 18, Math.PI, 0); g.arc(x + 22, y, 12, Math.PI, 0); g.stroke(); }
  g.save(); g.beginPath(); g.moveTo(0, h * 0.6); for (let x = 0; x <= w; x += 32) g.lineTo(x, h * (0.56 - 0.13 * Math.exp(-(((x - w / 2) / (w * 0.27)) ** 2)) + 0.025 * Math.sin(x * 0.013) + r() * 0.012)); g.lineTo(w, h); g.lineTo(0, h); g.clip(); land(g, 0, h * 0.4, w, h * 0.6, r, 110); g.restore();
  for (const [x, y, H] of [[0.1, 0.78, 0.2], [0.24, 0.7, 0.18], [0.8, 0.72, 0.2], [0.93, 0.8, 0.22]]) rock(g, w * x, h * y, 120, h * H, r);
  waves(g, 0, h * 0.74, w * 0.2, h * 0.09, 34, '#4b4f48', '#a9a48e'); waves(g, w * 0.72, h * 0.64, w * 0.28, h * 0.1, 34, '#4b4f48', '#a9a48e'); for (let i = 0; i < 50; i++) bush(g, r() * w, h * (0.6 + r() * 0.4), 24 + r() * 26, r);
  for (const [x, y] of [[0.3, 0.62], [0.39, 0.57], [0.61, 0.57], [0.7, 0.62], [0.36, 0.75], [0.64, 0.75], [0.16, 0.86], [0.23, 0.79], [0.77, 0.8], [0.86, 0.88], [0.08, 0.68], [0.92, 0.67]]) shrine(g, w * x, h * y, 84); groups(g, 0, w, h * 0.66, h * 0.97, 24, 0.6, r);
  aged(g, w, h, r); return toTexture(c);
}
// Wall above the entrance: the defeat of Mara, with the Earth Goddess wringing the flood from her hair.
export function maraMural() {
  const w = 2048, h = 1400, r = rng(911), [c, g] = canvas(w, h), X = w / 2; g.fillStyle = '#7f2116'; g.fillRect(0, 0, w, h); land(g, 0, h * 0.1, w, h * 0.9, r, 40);
  g.fillStyle = '#8c2417'; g.fillRect(0, 0, w, h * 0.12); border(g, 0, h * 0.12, w, 30); waves(g, X + 120, h * 0.3, w / 2 - 120, h * 0.36, 40, '#2c4b50', '#a9c2b4');
  const foe = ['#2f8f5b', '#3a5fa0', '#a63d32', '#6e4f8c', '#c79a62']; for (const [a, b, n] of [[30, X - 200, 52], [X + 220, w - 30, 40]]) { const P = Array.from({ length: n }, () => [a + r() * (b - a), h * (0.27 + r() * 0.38)]).sort((p, q) => p[1] - q[1]); for (const [x, y] of P) paintFigure(g, x, y, 1.3 + r() * 0.4, foe[Math.floor(r() * 5)], CLOTH[Math.floor(r() * 6)], x < X ? 1 : -1, ['bow', 'sword', null][Math.floor(r() * 3)]); }
  elephant(g, X - 430, h * 0.56, 3, 1); elephant(g, X + 520, h * 0.6, 2.4, 1);
  g.fillStyle = '#b98a35'; for (const [q, a] of [[250, 0], [210, 30], [170, 60]]) g.fillRect(X - q / 2, h * 0.44 - a, q, 34); bush(g, X, h * 0.24, 150, r); g.fillStyle = '#5c1710'; g.strokeStyle = '#e8c067'; g.lineWidth = 10; g.beginPath(); g.ellipse(X, h * 0.44 - 190, 128, 170, 0, 0, 7); g.fill(); g.stroke(); goldSeated(g, X, h * 0.44 - 58, 260);
  paintFigure(g, X, h * 0.62, 2.7, '#efe2c0', '#1f6d55', 1, null); g.strokeStyle = '#1a1512'; g.lineWidth = 12; g.beginPath(); g.moveTo(X + 4, h * 0.62 - 160); g.quadraticCurveTo(X + 90, h * 0.62 - 150, X + 150, h * 0.62 - 40); g.stroke();
  groups(g, 0, w, h * 0.74, h * 0.97, 26, 0.95, r); aged(g, w, h, r); return toTexture(c);
}
// Red ground covered with a fine gold lattice of flowers: beams, porch ceiling.
const lattice = (g, w, h, q) => { g.fillStyle = '#7a1a16'; g.fillRect(0, 0, w, h); for (let j = 0; j <= h / q; j++) for (let i = 0; i <= w / q; i++) { const x = i * q, y = j * q; g.fillStyle = '#d2a04a'; if ((i + j) % 2) { for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g.beginPath(); g.ellipse(x + Math.cos(a) * q * 0.2, y + Math.sin(a) * q * 0.2, q * 0.17, q * 0.09, a, 0, 7); g.fill(); } } else { g.beginPath(); g.arc(x, y, q * 0.1, 0, 7); g.fill(); g.strokeStyle = 'rgba(210,160,74,.75)'; g.lineWidth = q * 0.06; g.beginPath(); g.moveTo(x - q * 0.42, y); g.lineTo(x, y - q * 0.42); g.lineTo(x + q * 0.42, y); g.lineTo(x, y + q * 0.42); g.closePath(); g.stroke(); } } };
export function redGold() { const S = 512, [c, g] = canvas(S); lattice(g, S, S, 32); return { map: toTexture(c) }; }
// Ceiling bay: stepped gold frame around a large lotus star and a ring of smaller ones (photo 03-07).
export function ceilingBay() {
  const w = 1024, h = 640, [c, g] = canvas(w, h), [, b] = canvas(w, h); lattice(g, w, h, 20);
  const step = (o) => { const a = 58 + o, d = 58; g.beginPath(); const P = [[a + 2 * d, a - 10], [w - a - 2 * d, a - 10], [w - a - 2 * d, a + d - 10], [w - a - d, a + d - 10], [w - a - d, a + 2 * d - 10], [w - a, a + 2 * d - 10], [w - a, h - a - 2 * d + 10], [w - a - d, h - a - 2 * d + 10], [w - a - d, h - a - d + 10], [w - a - 2 * d, h - a - d + 10], [w - a - 2 * d, h - a + 10], [a + 2 * d, h - a + 10], [a + 2 * d, h - a - d + 10], [a + d, h - a - d + 10], [a + d, h - a - 2 * d + 10], [a, h - a - 2 * d + 10], [a, a + 2 * d - 10], [a + d, a + 2 * d - 10], [a + d, a + d - 10], [a + 2 * d, a + d - 10]]; P.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.closePath(); g.stroke(); };
  g.strokeStyle = '#5a3a14'; g.lineWidth = 24; step(0); g.strokeStyle = '#dcae52'; g.lineWidth = 15; step(0); g.strokeStyle = '#fff0b8'; g.lineWidth = 3; step(-4);
  const star = (x, y, q) => { g.fillStyle = 'rgba(20,4,2,.45)'; g.beginPath(); g.arc(x + 4, y + 6, q, 0, 7); g.fill(); flower(g, b, x, y, q, 16, '#c8923a', '#f6dc92'); flower(g, b, x, y, q * 0.6, 12, '#f0c868', '#a86c22', 0.2); };
  star(w / 2, h / 2, 74); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; star(w / 2 + Math.cos(a) * 270, h / 2 + Math.sin(a) * 168, 31); } for (const [x, y] of [[40, 40], [w - 40, 40], [40, h - 40], [w - 40, h - 40]]) star(x, y, 24);
  return { map: toTexture(c) };
}
// Black lacquer with gold leaf: the inner faces of doors and shutters.
export function lacquer() { const S = 512, r = rng(77), [c, g] = canvas(S); g.fillStyle = '#17100c'; g.fillRect(0, 0, S, S); g.strokeStyle = '#c4933d'; g.fillStyle = '#d2a24a'; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) { const x = (i + 0.5) * S / 6, y = (j + 0.5) * S / 6; for (let k = 0; k < 6; k++) { const a = k * 1.047 + (i + j) % 2 * 0.5; g.beginPath(); g.ellipse(x + Math.cos(a) * 17, y + Math.sin(a) * 17, 13, 5, a, 0, 7); g.fill(); } g.lineWidth = 3; g.beginPath(); g.moveTo(x - S / 12, y - S / 12); g.bezierCurveTo(x - 10, y - 46, x + 10, y + 46, x + S / 12, y + S / 12); g.stroke(); } speckle(g, S, S, r, 2500, 0.1); return { map: toTexture(c) }; }

export function windows() {
  const S = 128, [c, g] = canvas(S), r = rng(31);
  g.fillStyle = '#c3c7ca'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(208,14%,${52 + r() * 16}%)`; g.fillRect(x * 16 + 3, y * 8 + 2, 10, 4); }
  return { map: toTexture(c) };
}

// Shophouse front, 4 bays by 4 floors: stained render, shutters, awnings, air-conditioners.
export function facade() {
  const S = 1024, [c, g] = canvas(S), [bc, b] = canvas(S), r = rng(63); g.fillStyle = '#e6e2d8'; g.fillRect(0, 0, S, S); b.fillStyle = '#999'; b.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) { const x = r() * S, w = 6 + r() * 30, y = r() * S, h = 60 + r() * 260, l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, `rgba(70,62,50,${r() * 0.16})`); l.addColorStop(1, 'rgba(70,62,50,0)'); g.fillStyle = l; g.fillRect(x, y, w, h); }
  const Q = S / 4;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * Q, y = j * Q; g.fillStyle = 'rgba(80,72,60,.45)'; g.fillRect(x, y, Q, 7); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x, y + 7, Q, 5); g.fillStyle = 'rgba(90,82,70,.22)'; g.fillRect(x, y, 7, Q); b.fillStyle = '#ddd'; b.fillRect(x, y, Q, 12); b.fillRect(x, y, 9, Q);
    const n = r() < 0.55 ? 2 : r() < 0.6 ? 3 : 1, w = n === 1 ? 150 : n === 2 ? 74 : 54, tone = ['#3f4a4c', '#51463a', '#39413c', '#5a5f60', '#48382c'][Math.floor(r() * 5)];
    for (let k = 0; k < n; k++) { const wx = x + 12 + (Q - 12) * (k + 0.5) / n - w / 2, wy = y + 62, h = 128; g.fillStyle = '#efece4'; g.fillRect(wx - 6, wy - 6, w + 12, h + 12); g.fillStyle = tone; g.fillRect(wx, wy, w, h); b.fillStyle = '#333'; b.fillRect(wx, wy, w, h); const l = g.createLinearGradient(0, wy, 0, wy + h); l.addColorStop(0, 'rgba(0,0,0,.5)'); l.addColorStop(0.5, 'rgba(170,190,200,.18)'); l.addColorStop(1, 'rgba(0,0,0,.15)'); g.fillStyle = l; g.fillRect(wx, wy, w, h); g.strokeStyle = 'rgba(225,220,208,.7)'; g.lineWidth = 3; g.strokeRect(wx, wy, w / 2, h); if (r() < 0.4) for (let q = 0; q < h; q += 7) { g.fillStyle = 'rgba(210,200,180,.25)'; g.fillRect(wx, wy + q, w / 2, 3); } }
    if (r() < 0.35) { g.fillStyle = '#cfcdc6'; g.fillRect(x + 20 + r() * 150, y + 202, 46, 28); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x + 60 + r() * 100, y + 216, 9, 0, 7); g.fill(); }
    if (r() < 0.25) { g.fillStyle = ['#6d8a74', '#a0684a', '#7b8a99', '#b89a5c'][Math.floor(r() * 4)]; g.fillRect(x + 10, y + 40, Q - 14, 20); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x + 10, y + 60, Q - 14, 12); }
  }
  speckle(g, S, S, r, 9000, 0.06); return { map: toTexture(c), normalMap: normalFrom(bc, 1.2) };
}
export function concrete(base = '#cfcbc2', seed = 41) {
  const S = 512, [c, g] = canvas(S), r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 130; i++) { const x = r() * S, y = r() * S, R = 14 + r() * 90, d = r() < 0.6; wrapped(S, x, y, R, (a, q) => { const l = g.createRadialGradient(a, q, 0, a, q, R); l.addColorStop(0, d ? `rgba(60,52,42,${0.05 + r() * 0.1})` : `rgba(255,250,240,${r() * 0.12})`); l.addColorStop(1, 'rgba(120,110,95,0)'); g.fillStyle = l; g.fillRect(a - R, q - R, R * 2, R * 2); }); }
  g.strokeStyle = 'rgba(60,54,46,.25)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.strokeRect(0, i * 128, S, 128); g.strokeRect(i * 128, 0, 128, S); } speckle(g, S, S, r, 9000, 0.08); return { map: toTexture(c) };
}
export function asphalt() { // u runs along the road, v across it
  const S = 512, [c, g] = canvas(S), r = rng(17); g.fillStyle = '#58575a'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '30,30,32' : '130,126,120'},${r() * 0.14})`; g.fillRect(r() * S, r() * S, 40 + r() * 200, 10 + r() * 60); } speckle(g, S, S, r, 20000, 0.12); return { map: toTexture(c) };
}
const PAINT = { porcelainBands, porcelainChains, porcelainLace, ogiveNet, pillarGlass, goldCourses, glassMosaic, goldRelief, paving, ribbedRoof, plaster, grass, waterNormal, ceilingStars, muralPanel, hallMural, heavenMural, maraMural, redGold, ceilingBay, lacquer, windows, facade, concrete, asphalt, roofTiles: (c, seed) => roofTiles(c, seed, 'map'), tileRelief: () => roofTiles('#888888', 7, 'relief') };
