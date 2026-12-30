import * as THREE from 'three';
import * as K from './kit.js';
import * as S from './sculpt.js';
import * as F from './figures.js';
import { T as Paint } from './painter.js';

const muralMats = [];
export function mural(b, i, x, y, z, ry, w, h) {
  i %= 12;
  muralMats[i] ||= new THREE.MeshStandardMaterial({ map: Paint.muralPanel(i + 1), roughness: 0.65 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), muralMats[i]); b.mesh(m, x, y, z, ry); m.castShadow = false;
}

// Painted wall lining, w x h metres with holes [x, y, w, h] left for doors and windows; one picture covers W x H from the lower left corner x0.
const wallMats = {};
export function wallPainting(b, name, args, x, y, z, ry, w, h, holes, { W = w, H = h, x0 = -W / 2 } = {}) {
  const s = new THREE.Shape([[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]].map((p) => new THREE.Vector2(...p))); for (const [cx, hy, hw, hh] of holes) s.holes.push(new THREE.Path([[-1, 0], [-1, 1], [1, 1], [1, 0]].map(([p, q]) => new THREE.Vector2(cx + p * hw / 2, hy + q * hh))));
  const g = new THREE.ShapeGeometry(s), U = g.attributes.uv, P = g.attributes.position; for (let i = 0; i < U.count; i++) U.setXY(i, (P.getX(i) - x0) / W, P.getY(i) / H);
  const m = new THREE.Mesh(g, wallMats[name + args] ||= new THREE.MeshStandardMaterial({ map: Paint[name](...args), roughness: 0.8 })); b.mesh(m, x, y, z, ry); m.castShadow = false;
}
// Royal tiered umbrella on a pole: n drums narrowing upwards, unit height.
const umbrellas = {};
export function chatra(b, x, y, z, h, n = 7) {
  const g = umbrellas[n] ||= (() => { const p = [[0.012, 0], [0.012, 0.42]]; let v = 0.42; for (let i = 0; i < n; i++) { const r = 0.088 * (1 - i / n * 0.82), d = 0.46 / n; p.push([r * 1.04, v], [r, v + 0.008], [r * 0.95, v + d * 0.6], [r * 0.6, v + d * 0.72], [0.014, v + d * 0.8]); v += d; } p.push([0.018, v + 0.01], [0.004, 1]); return K.lathe(p, 16); })();
  b.instance('chatra' + n, g, 'chatra', { x, y, z, s: h });
}
// Crystal lamp on a gilded chain from the ceiling.
let _lamp, _chain, _ring;
export function crystalLamp(b, x, y, z, top) {
  _lamp ||= K.lathe([[0.02, 0], [0.13, 0.03], [0.19, 0.12], [0.2, 0.2], [0.15, 0.3], [0.09, 0.48], [0.05, 0.66], [0.06, 0.7], [0.01, 0.76]], 14); _chain ||= K.lathe([[0.012, 0], [0.012, 0.2], [0.045, 0.26], [0.012, 0.34], [0.012, 0.62], [0.045, 0.68], [0.012, 0.76], [0.012, 1]], 6);
  b.instance('lamp', _lamp, 'crystal', { x, y: y + 0.19, z, s: 0.75 }); b.instance('lampring', _ring ||= K.lathe([[0.15, 0.27], [0.165, 0.29], [0.165, 0.33], [0.15, 0.35]], 20), 'goldPlain', { x, y, z }); b.instance('chain', _chain, 'goldPlain', { x, y: y + 0.74, z, s: [1, top - y - 0.74, 1] });
}

const tinted = {};
const T = (key, geo, pal) => (tinted[key] ||= S.tint(geo, pal));

// Ramakien guardian facing +z on its pedestal. tall = metres from the ground to the crown tip.
export function yaksha(b, { x, y = 0, z, ry, tall = 6.6, id, ...look }) {
  const Y = F.yaksha({ cloth: '#8c2b2f', ...look }), s = tall / (Y.height + 0.55);
  b.at(x, y, z, ry, s, () => {
    b.prism(K.redent(1, 0.12), K.moulding(1.15, 0, 0.56, 0.1), 'ivory');
    b.instance(Y.key, Y.geo, 'figure', { y: 0.55 });
    b.m['face' + look.skin] ||= Y.face; for (const [i, k] of Y.kids.entries()) b.instance((i ? 'yakheads' : 'yakhead') + look.skin, F.yakHead(i ? 26 : 92), 'face' + look.skin, { x: k.p[0], y: k.p[1] + 0.55, z: k.p[2], ry: k.r, s: k.s });
    b.wall(1.9, 5.5, 1.7, 0, 0, 0.2);
    if (id) b.scan(id, 0, 3.4, 0.2, 2.6, 6.6, 2, { max: 26 });
  });
}

const PAL = {
  yak: [['#3f8a5a', '#9a3034', '#e0aa3e'], ['#cfc5b0', '#2f5d8a', '#e0aa3e'], ['#8c5a9c', '#2e7058', '#e0aa3e']],
  yakWhite: [['#ebe5d6', '#dfe3d2', '#b98a3a'], ['#e6dfcd', '#d8c9b0', '#4c8a68'], ['#f0eadc', '#cfd9cf', '#a8503a']],
  devaWhite: [['#f1ece0', '#dfe3d2', '#a8503a'], ['#ece6d8', '#d8c9b0', '#4c8a68'], ['#f3eee3', '#cfd9cf', '#a8503a']],
  monkeyWhite: [['#ebe5d6', '#d5ddcf', '#a8503a'], ['#efe9da', '#e0d2b8', '#4c8a68'], ['#e4dcc9', '#cdd5d6', '#b98a3a']],
  monkey: [['#eee6d4', '#3b6ea1', '#e0aa3e'], ['#4e8f6a', '#a5442f', '#e0aa3e'], ['#c98f55', '#2d6a55', '#e0aa3e']],
};
// Row of bearers along the four faces of a square terrace.
export function bearers(b, kind, r, y, h, half, gap, spacing = 1.5, pal = kind) {
  for (let k = 0; k < 4; k++) b.at(0, y, 0, k * Math.PI / 2, 1, () => {
    const n = Math.floor((half - gap) / spacing);
    for (const s of [1, -1]) for (let i = 0; i < n; i++) {
      const c = (i + (s > 0 ? 0 : 1) + k) % 3;
      const [skin] = PAL[pal][c], X = s * (gap + (i + 0.5) * spacing), white = pal.endsWith('White'), face = (kind === 'yak' ? 'yf' : 'mf') + skin;
      if (kind === 'deva') { b.instance(`bear${pal}${c}`, F.bearer(kind, PAL[pal][c], white), 'figure', { x: X, z: r, s: h }); continue; }
      b.m['face' + face] ||= kind === 'yak' ? F.yakFace(skin) : F.monkeyFace(skin);
      b.instance(`bear${pal}${c}`, F.bearer(kind, PAL[pal][c], white), 'figure', { x: X, z: r, s: h }); b.instance('bearface' + face, F.yakHead(34), 'face' + face, { x: X, y: 0.785 * h, z: r + 0.022 * h, s: 0.215 * h });
    }
  });
}
export function goldFigure(b, kind, x, y, z, ry, h) {
  b.instance('gold' + kind, F.celestial(kind), 'figure', { x, y, z, ry, s: h });
}
export function paintedFigure(b, kind, x, y, z, ry, h) {
  b.instance('paint' + kind, F.celestial(kind, 'painted'), 'figure', { x, y, z, ry, s: h });
}
export function garuda(b, x, y, z, ry, h) { b.instance('garuda', F.garudaFigure(), 'figure', { x, y, z, ry, s: h }); }
export function windRider(b, x, y, z, ry, h) { b.instance('rider', T('rider', S.windRider(), ['#f3efe4', '#d9ddcc', '#c9973c']), 'painted', { x, y, z, ry, s: h }); }
export function hermit(b, x, y, z, ry, h) { b.instance('hermit', F.hermitFigure(), 'figure', { x, y, z, ry, s: h }); b.wall(h * 0.8, h, h * 0.7, x, y, z); }
export function indra(b, x, y, z, ry, s) { b.instance('indra', F.erawanFigure(), 'figure', { x, y, z, ry, s }); }
export function bronzeLion(b, x, y, z, ry, s) {
  b.instance('lion', F.lionFigure(), 'figure', { x, y, z, ry, s }); b.at(x, y, z, ry, 1, () => { b.box(0.62 * s, 0.5, 0.8 * s, 'marble', 0, -0.5, 0.02); b.wall(0.5 * s, s, 0.7 * s, 0, 0, 0); });
}
export function stoneMan(b, x, y, z, ry, s) { b.instance('stoneman', F.stoneGeneral(), 'figure', { x, y, z, ry, s }); b.wall(0.4 * s, s, 0.4 * s, x, y, z); }
export function goldBuddha(b, mudra, x, y, z, ry, s, dressed = false) {
  const key = 'buddha' + mudra + dressed; b.instance(key, F.seated(mudra, dressed), 'figure', { x, y, z, ry, s });
}

export function standingBuddha(b, x, y, z, ry, h) { b.instance('standing', F.standing(), 'figure', { x, y, z, ry, s: h }); }

/* Ordination/assembly hall. Local +z is the front; walls at ±hw, ±hl; floor at y=ph. */
export function hall(b, o) {
  const { hw, hl, ph, wh, porch = 5, aisle = 3, base = 'white', wall = 'white', col = 'white', capMat = 'goldPlain', colR = 0.42, roofH = 9, parts, figure, sideDoors = true, field, border, interior = true, windows = 6, stairMat = 'marble', door = [2, 4.3], layers = 3, pediment = 'gold', winSpire = true, trim = 'gold', spacing = 4 } = o;
  const px = hw + aisle + 1, pz = hl + porch + 1.4, th = 0.7, dx = hw * 0.52, [dw, dh] = door;
  b.box(px * 2 + 0.5, 0.35, pz * 2 + 0.5, 'marble', 0, 0, 0); b.box(px * 2, ph - 0.45, pz * 2, base, 0, 0.35, 0); b.box(px * 2 + 0.3, 0.16, pz * 2 + 0.3, 'marble', 0, ph - 0.16, 0);
  const T0 = ph;
  const doors = sideDoors ? [-dx, dx] : [0];
  for (const e of [1, -1]) {
    for (const x of doors) stairs2(x, e);
    const z = e * (hl - th / 2), open = interior && e > 0;
    if (!open) b.box(hw * 2, wh, th, wall, 0, T0, z);
    else {
      const xs = [-hw, ...doors.flatMap((d) => [d - dw / 2, d + dw / 2]), hw];
      for (let i = 0; i < xs.length; i += 2) b.box(xs[i + 1] - xs[i], wh, th, wall, (xs[i] + xs[i + 1]) / 2, T0, z);
      for (const d of doors) b.box(dw, wh - dh, th, wall, d, T0 + dh, z);
    }
    for (const x of doors) K.portal(b, x, T0, e * hl, e > 0 ? 0 : Math.PI, dw, dh, { open });
    if (sideDoors && o.centre !== false) K.portal(b, 0, T0, e * hl, e > 0 ? 0 : Math.PI, dw * 1.15, dh * 1.1, {});
  }
  function stairs2(x, e) { b.at(x, 0, e * pz, e > 0 ? 0 : Math.PI, 1, () => K.stairs(b, 0, 0, ph * 1.35, 0, dw + 0.6, ph, ph * 1.35, stairMat, 'marble')); }
  const WW = 1.3, WH = 2.5, SILL = 1.3;
  for (const s of [1, -1]) {
    const X = s * (hw - th / 2), at = (i) => -hl + hl * 2 * (i + 0.5) / windows;
    if (!interior) b.box(th, wh, hl * 2, wall, X, T0, 0); else { // the wall is built around its windows, which stand open: shutters folded back against the reveal
      b.box(th, SILL, hl * 2, wall, X, T0, 0); b.box(th, wh - SILL - WH, hl * 2, wall, X, T0 + SILL + WH, 0);
      for (let i = 0; i <= windows; i++) { const a = i ? at(i - 1) + WW / 2 : -hl, c = i < windows ? at(i) - WW / 2 : hl; b.box(th, WH, c - a, wall, X, T0 + SILL, (a + c) / 2, { collide: false }); }
      b.wall(th, WH, hl * 2, X, T0 + SILL, 0); // open to light, closed to walkers
    }
    for (let i = 0; i < windows; i++) { const z = at(i); K.portal(b, s * hw, T0 + SILL, z, s * Math.PI / 2, WW, WH, { spire: winSpire, leaf: interior ? null : 'black' }); if (!interior) continue;
      for (const q of [1, -1]) { b.box(0.62, WH - 0.04, 0.06, 'lacquer', X, T0 + SILL, z + q * (WW / 2 - 0.045), { collide: false }); b.box(0.1, WH + 0.3, 0.17, 'altarGold', s * (hw - th - 0.03), T0 + SILL - 0.12, z + q * (WW / 2 + 0.07), { collide: false }); } for (const y of [-0.17, WH]) b.box(0.13, 0.18, WW + 0.42, 'altarGold', s * (hw - th - 0.035), T0 + SILL + y, z, { collide: false });
    }
  }
  const cx = hw + aisle, cz = hl + porch;
  const nz = Math.round(cz * 2 / spacing), nx = Math.max(2, Math.round(cx * 2 / spacing));
  if (aisle > 1) for (let i = 0; i <= nz; i++) for (const s of [1, -1]) K.column(b, s * cx, -cz + cz * 2 * i / nz, T0, wh - 0.4, colR, col, { capMat });
  for (let i = aisle > 1 ? 1 : 0; i <= (aisle > 1 ? nx - 1 : nx); i++) for (const e of [1, -1]) { const x = -cx + cx * 2 * i / nx; if (Math.abs(x) > 0.2 || !sideDoors) K.column(b, x, e * cz, T0, wh - 0.4, colR, col, { capMat }); }
  b.box(cx * 2 + 0.8, 0.5, cz * 2 + 0.8, o.porchCeiling || 'redwall', 0, T0 + wh - 0.45, 0);
  if (interior) {
    b.box(hw * 2 - th * 2, 0.04, hl * 2 - 0.1, 'marbleFloor', 0, T0, 0); if (!o.painted) b.box(hw * 2 - th * 2, 0.1, hl * 2 - th * 2, 'ceiling', 0, T0 + wh - 0.6, 0, { collide: false });
    b.interior(0, T0 - 0.5, 0, hw * 2, wh, hl * 2, { name: o.name, edu: o.edu }); b.nofly(0, 0, 0, hw * 2 + 0.6, T0 + wh, hl * 2 + 0.6);
  }
  b.at(0, T0 + wh, 0, 0, 1, () => K.thaiRoof(b, { parts: parts || [
    { L: cz * 2 * 0.62, W: cx + 1.4, H: roofH, y: 0.9 }, { L: cz * 2 * 0.84, W: cx + 1.4, H: roofH - 1.1, y: 0.4 }, { L: cz * 2 + 2.4, W: cx + 1.4, H: roofH - 2.2, y: -0.1 }], field, border, layers, pediment, trim, figure }));
}

// Straight run of covered gallery along local z; outer wall at +x, open to -x.
export function gallery(b, x, z, ry, len, { murals = false, buddhas = false, field = 'roofOrange', border = 'roofGreen', col = 'white', offset = 0, hide = [], doors = [] } = {}) {
  b.at(x, 0, z, ry, 1, () => {
    b.box(5.32, 0.55, len, 'marble', 0, 0, 0); { let a = -len / 2; for (const q of [...doors].sort((u, v) => u - v).concat(len / 2 + 1.2)) { const l = q - 1.2 - a; b.box(0.5, 5.2, l, 'white', 2.45, 0, a + l / 2); a = q + 1.2; } }
    b.box(5.2, 0.2, len, 'redwall', 0, 4.5, 0, { collide: false });
    const n = Math.round(len / 3.6);
    for (let i = 0; i <= n; i++) { const pz = -len / 2 + len * i / n; if (!doors.some((h) => Math.abs(h - pz) < 2.6)) K.column(b, -2.2, pz, 0.55, 4, 0.26, col); }
    if (murals) for (let i = 0; i < n; i++) { const pz = -len / 2 + len * (i + 0.5) / n; if (!hide.some((h) => Math.abs(h - pz) < 3)) mural(b, i + offset, 2.18, 2.75, pz, -Math.PI / 2, len / n - 0.12, 2.6); if (!doors.some((h) => Math.abs(h - pz) < 3)) b.box(0.12, 0.8, len / n - 0.1, 'marble', 2.17, 0.55, pz, { collide: false }); }
    if (buddhas) for (let i = 0; i < n; i++) { const pz = -len / 2 + len * (i + 0.5) / n; b.box(1.1, 0.75, 1.5, 'redwall', 1.6, 0.55, pz); goldBuddha(b, 'maravijaya', 1.55, 1.3, pz, -Math.PI / 2, 1.15, true); }
    b.at(0, 4.8, 0, 0, 1, () => K.thaiRoof(b, { parts: [{ L: len, W: 3.5, H: 2.7, y: 0 }], field, border, layers: 2, scale: 0.7, pediment: null }));
  });
}

export function sala(b, x, z, ry, { field = 'roofBlue', border = 'roofOrange', L = 6, W = 2.4, col = 'white', id } = {}) {
  b.at(x, 0, z, ry, 1, () => {
    b.box(W * 2 + 0.6, 0.5, L + 0.6, 'marble', 0, 0, 0);
    for (const s of [1, -1]) for (let i = 0; i < 3; i++) K.column(b, s * (W - 0.3), -L / 2 + 0.4 + (L - 0.8) * i / 2, 0.5, 3.4, 0.2, col);
    b.box(W * 2, 0.2, L, 'redwall', 0, 3.8, 0, { collide: false });
    b.at(0, 4, 0, 0, 1, () => K.thaiRoof(b, { parts: [{ L: L * 0.7, W: W + 0.6, H: 2.7, y: 0.35 }, { L: L + 1.2, W: W + 0.6, H: 2.2, y: 0 }], field, border, layers: 2, scale: 0.6 }));
  });
}

export function city(b, spots, seed = 5) {
  lowRise(b, spots, seed);
  let s = seed; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), shades = 3;
  for (const [x0, x1, z0, z1, n, h0, h1] of spots) for (let i = 0; i < n; i++) { const h = h0 + Math.pow(r(), 3) * (h1 - h0); const w = 8 + r() * 14, k = i % shades; b.instance('city' + k, g, 'city', { x: x0 + r() * (x1 - x0), z: z0 + r() * (z1 - z0), y: -1, s: [w, h, 8 + r() * 14], shadow: false }); }
}

// Streets of shophouses between the towers, sitting on one big ground plane whose roads light up after dark.
function lowRise(b, spots, seed) {
  let s = seed + 40; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647), g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  for (const [x0, x1, z0, z1] of spots) {
    b.box(x1 - x0 + 60, 0.4, z1 - z0 + 60, 'land', (x0 + x1) / 2, -1.45, (z0 + z1) / 2, { collide: false });
    const n = Math.min(620, (x1 - x0) * (z1 - z0) / 330);
    for (let i = 0; i < n; i++) { const x = Math.round((x0 + r() * (x1 - x0)) / 24) * 24 + 12 + (r() - 0.5) * 7, z = z0 + r() * (z1 - z0); if (Math.abs(((z % 72) + 72) % 72 - 36) > 30) continue; b.instance('house', g, 'city', { x, z, y: -1.1, s: [9 + r() * 5, 5 + r() * 9, 8 + r() * 12], shadow: false }); }
  }
}
