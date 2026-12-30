import * as THREE from 'three';
import * as K from './kit.js';
import * as S from './sculpt.js';
import { muralPanel } from './textures.js';

const muralMats = [];
export function mural(b, i, x, y, z, ry, w, h) {
  i %= 12;
  muralMats[i] ||= new THREE.MeshStandardMaterial({ map: muralPanel(i + 1), roughness: 0.65 });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), muralMats[i]); b.mesh(m, x, y, z, ry); m.castShadow = false;
}

const tinted = {};
const T = (key, geo, pal) => (tinted[key] ||= S.tint(geo, pal));

const CROWN = {
  bamboo: [[0.3, 4.75], [0.26, 5.0], [0.13, 5.2], [0.02, 5.75]], naga: [[0.24, 4.75], [0.2, 4.95], [0.12, 5.15], [0.16, 5.35], [0.02, 5.6]],
  cock: [[0.26, 4.75], [0.16, 4.95], [0.1, 5.3], [0.12, 5.5], [0.02, 5.8]], royal: [[0.28, 4.7], [0.24, 4.85], [0.2, 4.95], [0.16, 5.05], [0.1, 5.2], [0.02, 5.8]],
};
// Ramakien guardian facing +z, about 5.8 m to the crown tip at s=1.
export function yaksha(b, { x, y = 0, z, ry, skin, armour, cloth = '#8c2b2f', crown = 'royal', heads = 0, trunk = false, tall, s = tall ? tall / (CROWN[crown].at(-1)[1] + 0.45 + (heads > 1 ? 0.55 : 0)) : 1, id }) { // tall = metres to the crown tip
  const m = new THREE.Mesh(S.tint(S.yakshaBody(), [skin, armour, '#e0aa3e', '#f7f2e4', '#1b1714', '#b3202a', cloth]), b.m.painted);
  b.at(x, y, z, ry, s, () => {
    b.mesh(m, 0, 0.55, 0);
    b.prism(K.redent(1, 0.12), K.moulding(1.15, 0, 0.56, 0.1), 'ivory');
    b.lathe([[0.44, 4.55], [0.47, 4.6], [0.47, 4.7], [0.4, 4.78], [0.36, 4.9], [0.38, 4.95], [0.32, 5.1], ...CROWN[crown].map(([r, h]) => [r, h + 0.45 + (heads > 1 ? 0.55 : 0)])], 'goldFine', { seg: 20, collide: false });
    const face = T('face' + skin, S.sculpt([S.ell([0, 0, 0], [0.17, 0.18, 0.17]), ...S.mirror([S.ell([0.06, 0.05, 0.145], [0.035, 0.03, 0.03], 1, 0.004), S.ell([0.06, 0.05, 0.17], [0.014, 0.014, 0.012], 2, 0.002)]), S.ell([0, -0.02, 0.17], [0.04, 0.035, 0.04]), S.ell([0, -0.085, 0.14], [0.07, 0.018, 0.03], 3, 0.004)], 18), [skin, '#fff', '#111', '#b3202a']);
    for (let t = 0; t < heads; t++) { const n = t === heads - 1 && heads > 1 ? 5 : 8, r = 0.44 - t * 0.12; for (let i = 0; i < n; i++) { const a = i / n * 6.283; b.instance('face' + skin, face, 'painted', { x: Math.sin(a) * r, y: 4.95 + t * 0.36, z: Math.cos(a) * r, ry: a, s: 1 - t * 0.15 }); } }
    if (trunk) b.add(T('trunk' + skin, S.sculpt([S.cap([0, 4.27, 0.5], [0, 3.95, 0.72], 0.11, 0.085), S.cap([0, 3.95, 0.72], [0, 3.72, 0.7], 0.085, 0.06), S.cap([0, 3.72, 0.7], [0, 3.62, 0.84], 0.06, 0.04)], 34), [skin]), 'painted');
    b.wall(1.9, 5.5, 1.7, 0, 0, 0.2);
    if (id) b.scan(id, 0, 3.1, 0.2, 2.6, 6, 2, { max: 26 });
  });
}

const PAL = {
  yak: [['#3f8a5a', '#9a3034', '#e0aa3e'], ['#cfc5b0', '#2f5d8a', '#e0aa3e'], ['#8c5a9c', '#2e7058', '#e0aa3e']],
  yakWhite: [['#ebe5d6', '#dfe3d2', '#b98a3a'], ['#e6dfcd', '#d8c9b0', '#4c8a68'], ['#f0eadc', '#cfd9cf', '#a8503a']],
  monkeyWhite: [['#ebe5d6', '#d5ddcf', '#a8503a'], ['#efe9da', '#e0d2b8', '#4c8a68'], ['#e4dcc9', '#cdd5d6', '#b98a3a']],
  monkey: [['#eee6d4', '#3b6ea1', '#e0aa3e'], ['#4e8f6a', '#a5442f', '#e0aa3e'], ['#c98f55', '#2d6a55', '#e0aa3e']],
};
// Row of bearers along the four faces of a square terrace.
export function bearers(b, kind, r, y, h, half, gap, spacing = 1.5, pal = kind) {
  for (let k = 0; k < 4; k++) b.at(0, y, 0, k * Math.PI / 2, 1, () => {
    const n = Math.floor((half - gap) / spacing);
    for (const s of [1, -1]) for (let i = 0; i < n; i++) {
      const c = (i + (s > 0 ? 0 : 1) + k) % 3;
      b.instance(`bear${pal}${c}`, T(`bear${pal}${c}`, S.bearer(kind), PAL[pal][c]), 'painted', { x: s * (gap + (i + 0.5) * spacing), z: r, s: h });
    }
  });
}
export function goldFigure(b, kind, x, y, z, ry, h) {
  b.instance('gold' + kind, T('gold' + kind, S.celestial(kind), ['#e9b84f', '#d79a35', '#f4cf73']), 'gilded', { x, y, z, ry, s: h });
}
export function paintedFigure(b, kind, x, y, z, ry, h) {
  b.instance('paint' + kind, T('paint' + kind, S.celestial(kind), ['#efe6d2', '#3c7d64', '#dfab44']), 'painted', { x, y, z, ry, s: h });
}
export function garuda(b, x, y, z, ry, h) { b.instance('garuda', T('garuda', S.garuda(), ['#edb845', '#c98a2c', '#f6d684']), 'gilded', { x, y, z, ry, s: h }); }
export function windRider(b, x, y, z, ry, h) { b.instance('rider', T('rider', S.windRider(), ['#f3efe4', '#d9ddcc', '#c9973c']), 'painted', { x, y, z, ry, s: h }); }
export function hermit(b, x, y, z, ry, h) { b.instance('hermit', T('hermit', S.hermit(), ['#3d4643']), 'painted', { x, y, z, ry, s: h }); b.wall(h * 0.8, h, h * 0.7, x, y, z); }
// The four life events shown in Wat Arun's mondops, simplified from the written descriptions. Floor at y=0, faces +z.
export function lifeScene(b, event) {
  const monk = (x, z, ry) => b.instance('disciple', T('disciple', S.disciple(), ['#e2b45a', '#b9762c']), 'gilded', { x, z, ry, s: 0.9 });
  if (event === 'parinirvana') { b.box(3, 0.7, 1.2, 'goldFine', 0, 0, 0); b.instance('reclining', T('reclining', S.reclining(), ['#e8b650', '#a8752a', '#f6d684']), 'gilded', { y: 0.7, s: 2.9 }); for (const x of [-0.8, 0, 0.8]) monk(x, 1.15, Math.PI); return; }
  if (event !== 'sermon') K.tree(b, -0.2, -0.9, 0.45);
  if (event === 'birth') { goldFigure(b, 'deva', -0.35, 0.35, 0.1, 0, 2.3); goldFigure(b, 'deva', 0.95, 0.35, -0.2, -0.4, 1.7); standingBuddha(b, 0.45, 0.35, 0.8, 0, 0.95); b.box(3, 0.35, 2.4, 'goldFine', 0, 0, 0); return; }
  b.box(1.9, 0.7, 1.3, 'goldFine', 0, 0, -0.2); goldBuddha(b, event === 'sermon' ? 'samadhi' : 'maravijaya', 0, 0.7, -0.2, 0, 1.6);
  if (event === 'sermon') for (const [x, z] of [[-1.3, 0.7], [-0.7, 1.15], [0, 1.25], [0.7, 1.15], [1.3, 0.7]]) monk(x, z, Math.atan2(-x, -z));
}
export function indra(b, x, y, z, ry, s) { b.instance('indra', T('indra', S.erawan(), ['#e6e1d3', '#a23a35', '#dfab44', '#3f9a74']), 'painted', { x, y, z, ry, s }); }
export function bronzeLion(b, x, y, z, ry, s) {
  b.instance('lion', T('lion', S.lion(), ['#8a7448', '#d0a850']), 'gilded', { x, y, z, ry, s }); b.at(x, y, z, ry, 1, () => { b.box(0.62 * s, 0.5, 0.8 * s, 'marble', 0, -0.5, 0.02); b.wall(0.5 * s, s, 0.7 * s, 0, 0, 0); });
}
export function stoneMan(b, x, y, z, ry, s) { b.instance('stoneman', T('stoneman', S.stoneOfficial(), ['#8b8e86']), 'painted', { x, y, z, ry, s }); b.wall(0.4 * s, s, 0.4 * s, x, y, z); }
export function goldBuddha(b, mudra, x, y, z, ry, s) {
  const key = 'buddha' + mudra; b.instance(key, T(key, S.buddha(mudra), ['#e8b650', '#a8752a', '#f6d684']), 'gilded', { x, y, z, ry, s });
}

export function standingBuddha(b, x, y, z, ry, h) { b.instance('standing', T('standing', S.standingBuddha(), ['#e8b650', '#d79a35', '#f6d684']), 'gilded', { x, y, z, ry, s: h }); }

/* Ordination/assembly hall. Local +z is the front; walls at ±hw, ±hl; floor at y=ph. */
export function hall(b, o) {
  const { hw, hl, ph, wh, porch = 5, aisle = 3, base = 'white', wall = 'white', col = 'white', capMat = 'goldPlain', colR = 0.42, roofH = 9, parts, figure, sideDoors = true, field, border, interior = true, windows = 6, stairMat = 'marble', door = [2, 4.3], layers = 3, pediment = 'gold', winSpire = true, trim = 'gold', spacing = 4 } = o;
  const px = hw + aisle + 1, pz = hl + porch + 1.4, th = 0.7, dx = hw * 0.52, [dw, dh] = door;
  b.box(px * 2 + 0.5, 0.35, pz * 2 + 0.5, 'marble', 0, 0, 0); b.box(px * 2, ph - 0.35, pz * 2, base, 0, 0.35, 0); b.box(px * 2 + 0.3, 0.16, pz * 2 + 0.3, 'marble', 0, ph - 0.16, 0);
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
  for (const s of [1, -1]) {
    b.box(th, wh, hl * 2, wall, s * (hw - th / 2), T0, 0);
    for (let i = 0; i < windows; i++) { const z = -hl + hl * 2 * (i + 0.5) / windows; K.portal(b, s * hw, T0 + 1.3, z, s * Math.PI / 2, 1.3, 2.5, { spire: winSpire }); if (interior) b.box(0.06, 2.6, 1.4, 'wood', s * (hw - th - 0.02), T0 + 1.3, z, { collide: false }); }
  }
  const cx = hw + aisle, cz = hl + porch;
  const nz = Math.round(cz * 2 / spacing), nx = Math.max(2, Math.round(cx * 2 / spacing));
  if (aisle > 1) for (let i = 0; i <= nz; i++) for (const s of [1, -1]) K.column(b, s * cx, -cz + cz * 2 * i / nz, T0, wh - 0.4, colR, col, { capMat });
  for (let i = aisle > 1 ? 1 : 0; i <= (aisle > 1 ? nx - 1 : nx); i++) for (const e of [1, -1]) { const x = -cx + cx * 2 * i / nx; if (Math.abs(x) > 0.2 || !sideDoors) K.column(b, x, e * cz, T0, wh - 0.4, colR, col, { capMat }); }
  b.box(cx * 2 + 0.8, 0.5, cz * 2 + 0.8, 'redwall', 0, T0 + wh - 0.45, 0);
  if (interior) {
    b.box(hw * 2 - th * 2, 0.04, hl * 2 - 0.1, 'marbleFloor', 0, T0, 0); b.box(hw * 2 - th * 2, 0.1, hl * 2 - th * 2, 'ceiling', 0, T0 + wh - 0.6, 0, { collide: false });
    b.interior(0, T0 - 0.5, 0, hw * 2, wh, hl * 2, { name: o.name, edu: o.edu }); b.nofly(0, 0, 0, hw * 2 + 0.6, T0 + wh, hl * 2 + 0.6);
  }
  b.at(0, T0 + wh, 0, 0, 1, () => K.thaiRoof(b, { parts: parts || [
    { L: cz * 2 * 0.62, W: cx + 1.4, H: roofH, y: 0.9 }, { L: cz * 2 * 0.84, W: cx + 1.4, H: roofH - 1.1, y: 0.4 }, { L: cz * 2 + 2.4, W: cx + 1.4, H: roofH - 2.2, y: -0.1 }], field, border, layers, pediment, trim, figure }));
}

// Straight run of covered gallery along local z; outer wall at +x, open to -x.
export function gallery(b, x, z, ry, len, { murals = false, buddhas = false, field = 'roofOrange', border = 'roofGreen', col = 'white', offset = 0, hide = [] } = {}) {
  b.at(x, 0, z, ry, 1, () => {
    b.box(5.4, 0.55, len, 'marble', 0, 0, 0); b.box(0.5, 5.2, len, 'white', 2.45, 0, 0);
    b.box(5.2, 0.2, len, 'redwall', 0, 4.5, 0, { collide: false });
    const n = Math.round(len / 3.6);
    for (let i = 0; i <= n; i++) K.column(b, -2.2, -len / 2 + len * i / n, 0.55, 4, 0.26, col);
    if (murals) for (let i = 0; i < n; i++) { const pz = -len / 2 + len * (i + 0.5) / n; if (!hide.some((h) => Math.abs(h - pz) < 3)) mural(b, i + offset, 2.18, 2.75, pz, -Math.PI / 2, len / n - 0.12, 2.6); b.box(0.12, 0.8, len / n - 0.1, 'marble', 2.17, 0.55, pz, { collide: false }); }
    if (buddhas) for (let i = 0; i < n; i++) { const pz = -len / 2 + len * (i + 0.5) / n; b.box(1.1, 0.75, 1.5, 'redwall', 1.6, 0.55, pz); goldBuddha(b, 'maravijaya', 1.55, 1.3, pz, -Math.PI / 2, 1.15); }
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
