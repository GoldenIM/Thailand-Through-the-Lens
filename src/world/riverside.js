import * as THREE from 'three';
import * as K from './kit.js';
import { T } from './painter.js';
import { MeshBVH } from 'three-mesh-bvh';
import { litAtNight } from '../core/night.js';
import { FRAMES } from '../core/atlas.js';
import DATA from '../data/riverside.json';

/* The real riverside between the two temples, in map metres: river banks, streets, parks and about 3,300 buildings.
 * Outlines: OpenStreetMap contributors (ODbL). Heights, colours and roofs are estimates. */
const pairs = (a, i = 0) => { const o = []; for (; i < a.length; i += 2) o.push([a[i] / 2, a[i + 1] / 2]); return o; };
export const WEST = pairs(DATA.west), EAST = pairs(DATA.east);
export const GROUND = -0.35, WATER = -1.75;
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

const inPoly = (x, z, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const FAR = 3600, LW = [[-190, -FAR], ...WEST, [FAR, 1500], [FAR, FAR], [-FAR, FAR], [-FAR, -FAR]], LE = [[420, -FAR], ...EAST, [FAR, 1000], [FAR, -FAR]];
export const onLand = (x, z) => inPoly(x, z, LW) || inPoly(x, z, LE);

let mats;
function materials() {
  if (mats) return mats; const M = K.materials();
  const tex = (t, u, v = u) => { for (const k of ['map', 'normalMap']) t[k]?.repeat.set(1 / u, 1 / v); return t; };
  const std = (t, o, kind) => litAtNight(new THREE.MeshStandardMaterial({ roughness: 0.9, ...t, ...o }), kind);
  mats = Object.assign(Object.create(M), {
    facade: std(tex(T.facade(), 14, 13.2), { vertexColors: true }, 'facade'), top: std(tex(T.concrete(), 9), { vertexColors: true }, 'far'), tiles: std(tex(T.roofTiles('#9a8a80'), 3.2), { vertexColors: true, roughness: 0.75 }, 'far'),
    street: std(tex(T.concrete('#9d978b', 5), 18), {}, 'far'), asphalt: std(tex(T.asphalt(), 12), {}, 'road'), lawn: std(tex(T.grass(), 9), {}, 'far'),
  });
  for (const [k, m] of Object.entries(mats)) m.name ||= k;
  return mats;
}

// Collects triangles per material and per 320 m map tile, so off-screen blocks are skipped.
class Tiles {
  constructor() { this.t = {}; }
  tri(m, x, z, P, U, C) {
    const k = `${m}|${Math.floor(x / 320)}|${Math.floor(z / 320)}`, e = (this.t[k] ||= { m, p: [], u: [], c: [] });
    for (let i = 0; i < 3; i++) { e.p.push(...P[i]); e.u.push(...U[i]); if (C) e.c.push(C.r, C.g, C.b); }
  }
  quad(m, x, z, a, b, c, d, w, h, C, u0 = 0, v0 = 0) { this.tri(m, x, z, [a, b, c], [[u0, v0], [u0 + w, v0], [u0 + w, v0 + h]], C); this.tri(m, x, z, [a, c, d], [[u0, v0], [u0 + w, v0 + h], [u0, v0 + h]], C); }
  build(group, M, solid) {
    for (const [k, e] of Object.entries(this.t)) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(e.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(e.u, 2)); if (e.c.length) g.setAttribute('color', new THREE.Float32BufferAttribute(e.c, 3));
      g.computeVertexNormals(); const m = new THREE.Mesh(g, M[e.m]); m.name = 'env ' + k; m.castShadow = !['asphalt', 'street'].includes(e.m); m.receiveShadow = true; group.add(m);
      if (solid && e.m !== 'asphalt') { const c = new THREE.BufferGeometry(); c.setAttribute('position', g.attributes.position); solid.push(c); }
    }
  }
}

const WALLS = ['#e9e1cf', '#d9cfb8', '#e6d3a8', '#cfd3cf', '#dcc4ac', '#c9bfae', '#efe9dc', '#b9c3bd', '#d8b996'], ROOFS = ['#a85a3c', '#8c4a34', '#9b6a4e', '#6f6a64', '#8b8880', '#a34f36', '#7a3f30', '#5f7466'];
const col = new THREE.Color(), pick = (a, h) => col.set(a[Math.floor(h * a.length) % a.length]).clone().multiplyScalar(0.82 + hash(h * 91, 3) * 0.26);

function house(t, P, area) { // P: corners, clockwise seen from above in map space
  const cx = P.reduce((s, p) => s + p[0], 0) / P.length, cz = P.reduce((s, p) => s + p[1], 0) / P.length, h1 = hash(cx, cz), h2 = hash(cz, cx), n = P.length;
  const H = GROUND + (area > 1500 ? 9 + h1 * 6 : area < 70 ? 3.6 + h1 * 4 : 6.6 + Math.floor(h1 * 2.6) * 3.3), wall = pick(WALLS, h2), v0 = Math.floor(h1 * 4) * 3.3, u0 = Math.floor(h2 * 4) * 3.5;
  let u = u0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], w = Math.hypot(b[0] - a[0], b[1] - a[1]); t.quad('facade', cx, cz, [b[0], GROUND - 0.2, b[1]], [a[0], GROUND - 0.2, a[1]], [a[0], H, a[1]], [b[0], H, b[1]], Math.max(3.5, Math.round(w / 3.5) * 3.5), H - GROUND, wall, u, v0); u += w; }
  const roof = pick(ROOFS, hash(h1 * 7, h2 * 5)), L = (i) => Math.hypot(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1]);
  if (n === 4 && Math.min(L(0), L(1)) < 17 && h2 < 0.8) { // pitched roof along the long side
    const s = L(0) >= L(1) ? 0 : 1, a = P[s], b = P[(s + 1) % 4], c = P[(s + 2) % 4], d = P[(s + 3) % 4], W = L((s + 1) % 4), rise = Math.min(4, W * 0.32), o = 0.35;
    const mid = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], hip = h1 > 0.55 ? Math.min(0.3, W * 0.4 / L(s)) : 0, r1 = mid(d, a, 0.5), r2 = mid(c, b, 0.5), e = mid(r1, r2, hip), f = mid(r2, r1, hip);
    const out = (p) => { const x = p[0] - cx, z = p[1] - cz, l = Math.hypot(x, z) || 1; return [p[0] + x / l * o, H - 0.12, p[1] + z / l * o]; }, A = out(a), B = out(b), C = out(c), D = out(d), E = [e[0], H + rise, e[1]], F = [f[0], H + rise, f[1]], sl = Math.hypot(W / 2, rise);
    t.quad('tiles', cx, cz, B, A, E, F, L(s), sl, roof); t.quad('tiles', cx, cz, D, C, F, E, L(s), sl, roof);
    const m = hip ? 'tiles' : 'facade', cc = hip ? roof : wall; t.tri(m, cx, cz, [A, D, E], [[0, 0], [W, 0], [W / 2, sl]], cc); t.tri(m, cx, cz, [C, B, F], [[0, 0], [W, 0], [W / 2, sl]], cc);
  } else { // flat concrete roof behind a parapet, with a stair hut or tanks
    const deck = col.set('#a9a498').clone().multiplyScalar(0.8 + h1 * 0.35), tris = THREE.ShapeUtils.triangulateShape(P.map((p) => new THREE.Vector2(p[0], p[1])), []);
    for (const q of tris) { const [a, b, c] = q.map((i) => P[i]), up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0, V = (up ? [a, b, c] : [a, c, b]).map((p) => [p[0], H - 0.6, p[1]]); t.tri('top', cx, cz, V, V.map((p) => [p[0], p[2]]), deck); }
    if (area > 90) for (let k = 0; k < 1 + (area > 600) * 2; k++) { const q = P[(k * 2) % n], x = cx + (q[0] - cx) * 0.45, z = cz + (q[1] - cz) * 0.45; crate(t, x, z, 2.6 + h2 * 1.6, H - 0.6, 2.4 + h1, 3, Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]), wall, deck); }
  }
}
function crate(t, x, z, w, y, h, d, a, wall, top) {
  const c = Math.cos(a), s = Math.sin(a), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + (i * w * c - j * d * s) / 2, z + (i * w * s + j * d * c) / 2]);
  for (let i = 0; i < 4; i++) { const p = q[i], r = q[(i + 1) % 4]; t.quad('top', x, z, [r[0], y, r[1]], [p[0], y, p[1]], [p[0], y + h, p[1]], [r[0], y + h, r[1]], w, h, wall); }
  t.quad('top', x, z, [q[3][0], y + h, q[3][1]], [q[2][0], y + h, q[2][1]], [q[1][0], y + h, q[1][1]], [q[0][0], y + h, q[0][1]], w, d, top);
}
function ribbon(t, m, P, w, y) { // flat strip with mitred joints
  let v = 0; const side = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l * w / 2, (b[0] - a[0]) / l * w / 2]; });
  for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], [p, q] = [side[i], side[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); t.quad(m, a[0], a[1], [a[0] + p[0], y, a[1] + p[1]], [b[0] + q[0], y, b[1] + q[1]], [b[0] - q[0], y, b[1] - q[1]], [a[0] - p[0], y, a[1] - p[1]], l, w, null, v, 0); v += l; }
}
const flat = (P, y) => { const g = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)))); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g; };

function thai(b, x, z, a, L, W) { // hall outline -> white walls under a two-tier glazed roof
  const along = L >= W, l = Math.max(L, W), w = Math.min(L, W), h = Math.min(9, 3.2 + w * 0.32), k = hash(x, z), small = l < 13;
  b.at(x, GROUND, z, a + (along ? Math.PI / 2 : 0), 1, () => {
    b.box(w - 1.6, h, l - 2, 'white', 0, 0, 0); b.box(w - 0.2, 0.6, l - 0.4, 'stone', 0, 0, 0, { collide: false });
    for (const s of [1, -1]) for (let i = 0, n = Math.max(2, Math.round(l / 4.2)); i < n; i++) b.box(0.1, h * 0.42, 1.1, 'wood', s * (w / 2 - 0.78), h * 0.24, (i + 0.5) / n * (l - 3) - (l - 3) / 2, { collide: false });
    const [f, r] = k < 0.62 ? ['roofOrange', 'roofGreen'] : k < 0.85 ? ['roofGreen', 'roofOrange'] : ['roofYellow', 'roofGreen'], H = w * 0.46;
    b.at(0, h, 0, 0, 1, () => K.thaiRoof(b, { parts: small ? [{ L: l, W: w / 2 + 0.5, H, y: 0 }] : [{ L: l * 0.62, W: w / 2 + 0.3, H, y: 0.9 }, { L: l, W: w / 2 + 0.5, H: H * 0.86, y: 0 }], layers: small ? 1 : 2, field: f, border: r, scale: Math.min(1, w / 14), teeth: false }));
  });
}
const R2 = K.redent(2, 0.11), R3 = K.redent(3, 0.08);
const merlon = new THREE.BoxGeometry(1.5, 1.2, 0.5).translate(0, 0.6, 0);
function landmarks(b) { // recognisable skylines on the way, modelled simply at their real positions
  const at = (x, z, deg, fn) => b.at(x, GROUND, z, THREE.MathUtils.degToRad(deg), 1, fn), roof = { field: 'roofOrange', border: 'roofGreen', scale: 0.9, teeth: false };
  at(165.6, -707.9, 7.7, () => { // Dusit Maha Prasat: cross-shaped throne hall with a seven-tier spire
    for (let k = 0; k < 2; k++) b.at(0, 0, 0, k * Math.PI / 2, 1, () => { b.box(11, 11, 35, 'white', 0, 0, 0); b.box(13, 1.6, 37, 'ivory', 0, 0, 0); b.at(0, 11, 0, 0, 1, () => K.thaiRoof(b, { ...roof, parts: [{ L: 20, W: 6.6, H: 7.4, y: 2.2 }, { L: 28, W: 6.8, H: 7, y: 1.1 }, { L: 37, W: 7, H: 6.6, y: 0 }] })); });
    K.tieredRoof(b, R3, 5.4, 30, 7, 'gold', 18);
  });
  at(249, -673, 3.4, () => { // Chakri Maha Prasat: European palace under three Thai spires
    b.box(104, 13, 17, 'cream', 0, 0, 0); for (const x of [-47, 0, 47]) { b.box(17, 15, 27, 'cream', x, 0, 0); for (const r of [0, Math.PI / 2]) b.at(x, 15, 0, r, 1, () => K.thaiRoof(b, { ...roof, parts: [{ L: 18, W: 6, H: 7, y: 1.4 }, { L: 25, W: 6.2, H: 6.4, y: 0 }] })); K.tieredRoof(b, R3, 4.6, x ? 26 : 31, 7, 'gold', 21); }
    for (const x of [-23.5, 23.5]) b.at(x, 13, 0, Math.PI / 2, 1, () => K.thaiRoof(b, { ...roof, parts: [{ L: 32, W: 8.8, H: 7, y: 0 }], ends: [] }));
    for (const f of [0, 1]) for (let i = 0; i < 25; i++) for (const s of [1, -1]) b.box(1.5, 3, 0.2, 'doorGreen', -48 + i * 4, 1.8 + f * 6, s * 8.55, { collide: false });
  });
  at(431, -734, 6, () => { for (const [x, z, l, w] of [[0, -4, 78, 20], [28, 14, 20, 40]]) { b.box(l, 12, w, 'cream', x, 0, z); b.prism(K.SQUARE, [[1, 12], [1.04, 12.4], [0.55, 17.5]], 'stone', { x, z, sx: l / 2, sz: w / 2 }); } }); // Boromphiman
  for (const [x, z, r] of [[364.3, -293.4, 'prang5'], [350.5, -267.8, 'roofBlue'], [370.9, -273.9, 'roofGreen'], [378, -254.3, 'roofYellow']]) at(x, z, 19, () => b.prism(R3, [...K.moulding(6.6, 0, 3, 0.5), ...K.moulding(5.6, 3, 2.6, 0.45), ...K.moulding(4.7, 5.6, 2.4, 0.4), [3.9, 8], [3.6, 10], [3, 14.5], [2.1, 17.5], [1.5, 18], [1.7, 18.4], [1.7, 19.6], [1.1, 20], ...Array.from({ length: 10 }, (_, i) => [[0.95 - i * 0.08, 20.4 + i * 1.1], [0.75 - i * 0.07, 21.2 + i * 1.1]]).flat(), [0.02, 40]], r)); // the four great chedis of Wat Pho
  // palace wall with its forts
  const W = [[56, -935], [266, -944], [476, -948], [500, -804], [518, -695], [548, -480], [541, -442], [381, -382], [206, -337], [146, -439], [112, -732]];
  W.forEach(([x, z], i) => {
    const [u, v] = W[(i + 1) % W.length], l = Math.hypot(u - x, v - z), a = Math.atan2(-(v - z), u - x);
    b.at((x + u) / 2, GROUND, (z + v) / 2, a, 1, () => { b.box(l, 4.6, 1.8, 'white', 0, 0, 0); b.box(l, 0.3, 2.2, 'white', 0, 4.2, 0, { collide: false }); const n = Math.floor(l / 2.4); for (let k = 0; k < n; k++) b.instance('merlon', merlon, 'white', { x: -l / 2 + (k + 0.5) * l / n, y: 4.6 }); });
    b.at(x, GROUND, z, a, 1, () => { b.prism(K.poly(8), [[5.4, 0], [4.9, 5.4], [5.3, 5.7], [5.3, 7]], 'white'); b.prism(K.poly(8), [[2.2, 7], [2.2, 9.4], [3, 9.5], [1.6, 11.4], [0.2, 13]], 'white', { collide: false }); });
  });
}

// Light stand-ins for a temple that is too far away to be worth drawing in full.
function distant(loc) {
  const b = new K.Builder(); b.plain = true; b.spawn = { pos: [0, 0, 0] };
  const roof = (x, y, z, ry, L, W, H, field, border) => b.at(x, y, z, ry, 1, () => K.thaiRoof(b, { parts: [{ L: L * 0.62, W: W * 0.94, H, y: 1.1 }, { L, W, H: H * 0.9, y: 0 }], layers: 2, field, border, teeth: false }));
  if (loc === 'arun') {
    b.prism(R3, [[18.3, 0.9], [17.4, 5.7], [12.9, 5.8], [12.3, 11], [9.7, 11.1], [9.2, 16.2], [8, 16.3], [6.9, 20.9], [6, 21], [5, 23], [4.6, 31], [5.5, 32.4], [4.5, 34]], 'porcelain'); b.prism(R3, K.prangProfile(4.4, 26, 7), 'porcelainDark', { y: 34 });
    for (const s of [1, -1]) for (const t of [1, -1]) { b.prism(R2, [[4.5, 0.9], [4.3, 3.6], [2.8, 6], [2.6, 8], [1.9, 9.5], [2.3, 13.5]], 'porcelain', { x: s * 25, z: t * 25 }); b.prism(R3, K.prangProfile(2.05, 12, 6), 'porcelainDark', { x: s * 25, z: t * 25, y: 13.8 }); }
    for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * Math.PI / 2, 1, () => { b.prism(R2, [[2.6, 0.9], [2.3, 9]], 'porcelain', { z: 28 }); b.prism(R2, K.mondopSpire(1.7, 7.5, 4), 'porcelainDark', { z: 28, y: 10 }); });
    b.box(66, 0.9, 66, 'marble', 0, 0, 0); for (const s of [-1, 1]) { b.box(14, 5, 7, 'white', 45, 0, s * 15); roof(45, 5, s * 15, Math.PI / 2, 15, 4.6, 4.6, 'roofOrange', 'roofBlue'); }
    b.box(27, 9.7, 14, 'white', -63, 0, -97); roof(-63, 9.7, -97, Math.PI / 2, 36, 10, 9.5, 'roofYellow', 'roofGreen'); for (const [x, z, r, L] of [[-63, -123, 1, 70], [-63, -71, 1, 70], [-96, -97, 0, 52], [-30, -97, 0, 52]]) { b.box(r ? L : 5, 4.6, r ? 5 : L, 'white', x, 0, z); roof(x, 4.6, z, r * Math.PI / 2, L, 3.4, 2.6, 'roofGreen', 'roofOrange'); }
    b.box(26, 7.4, 12, 'white', -63, 0, -36); roof(-63, 7.4, -36, Math.PI / 2, 33, 8, 7.5, 'roofOrange', 'roofGreen');
  } else {
    b.lathe(K.chediProfile(10.2, 39), 'goldTile', { x: -32, y: 3, z: -19.5, seg: 28 }); b.box(8.4, 11, 8.4, 'greenGlass', -6, 3, -20); b.prism(R3, K.mondopSpire(6.9, 27, 7), 'gold', { x: -6, y: 14.8, z: -20 });
    for (const r of [0, Math.PI / 2]) { b.at(20, 3, -19.5, r, 1, () => b.box(6.4, 9.6, 15.2, 'pantheonTile', 0, 0, 0)); roof(20, 12.6, -19.5, r, 19, 4.7, 6.2, 'roofRed', 'roofGreen'); } b.prism(R3, [[3.6, 15], [2.2, 22]], 'pantheonPrang', { x: 20, y: 3, z: -19.5 }); b.prism(R3, K.prangProfile(2.15, 14, 6), 'pantheonPrang', { x: 20, y: 22, z: -19.5 });
    b.box(88, 3, 35, 'white', -3, 0, -22.5); b.box(40, 12.2, 15.2, 'goldTile', 4, 0, 23); roof(4, 12.2, 23, Math.PI / 2, 48, 11.2, 11, 'roofBlue', 'roofOrange');
    [-50, -34, -33, 4, -4, 12, 28, 44].forEach((z, i) => { const x = i === 2 || i === 3 ? 52.5 : 74; b.prism(R3, [[3.4, 0], [3, 3.7], [2, 5], [1.8, 9.4], [2, 11.4]], 'prang' + i, { x, z }); b.prism(R3, K.prangProfile(1.85, 14, 6), 'prang' + i, { x, z, y: 11.4 }); });
    for (const [x, z, r, L] of [[0, -58.5, 1, 123], [0, 47.5, 1, 123], [-61.5, -5.5, 0, 106], [61.5, -5.5, 0, 106]]) { b.box(r ? L : 5, 4.6, r ? 5 : L, 'white', x, 0, z); roof(x, 4.6, z, r * Math.PI / 2, L, 3.4, 2.6, 'roofOrange', 'roofGreen'); }
  }
  b.finish(); b.group.matrixAutoUpdate = false; b.group.matrix.copy(FRAMES[loc].m); return b;
}

/* ---------- boats ---------- */
function boatModel(kind) {
  const b = new K.Builder(); b.spawn = { pos: [0, 0, 0] }; const m = b.m;
  const hull = (L, W, D, mat, sheer = 0.5, y = 0) => { // pointed bow at +x, transom stern
    const N = 16, S = [[0, -1], [0.55, -0.9], [0.86, -0.4], [1, 0.15], [1.04, 1]], pos = [], P = (i, j, s) => { const t = i / N, x = (t - 0.5) * L, w = W / 2 * Math.pow(1 - Math.pow(Math.max(0, (t - 0.35) / 0.65), 2.3), 0.8) * (0.82 + 0.18 * Math.min(1, t * 4)); return [x, y + D * 0.5 + S[j][1] * D * 0.5 + (S[j][1] > 0.5 ? 1 : 0.35) * sheer * Math.pow(Math.max(0, (t - 0.45) / 0.55), 2), s * w * S[j][0]]; };
    for (const s of [1, -1]) for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = P(i, j, s), c = P(i + 1, j, s), d = P(i + 1, j + 1, s), e = P(i, j + 1, s); pos.push(...(s > 0 ? [a, c, d, a, d, e] : [a, d, c, a, e, d]).flat()); }
    for (let j = 0; j < 4; j++) { const a = P(0, j, 1), c = P(0, j, -1), d = P(0, j + 1, -1), e = P(0, j + 1, 1); pos.push(...[a, d, c, a, e, d].flat()); }
    for (let i = 0; i < N; i++) { const q = (k, s) => { const v = P(k, 4, s); v[1] -= 0.18; return v; }, a = q(i, 1), c = q(i + 1, 1), d = q(i + 1, -1), e = q(i, -1); pos.push(...[a, c, d, a, d, e].flat()); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); b.add(g, mat);
  }, bx = (w, h, d, mt, x, y, z) => b.box(w, h, d, mt, x, y, z, { collide: false });
  if (kind === 'express') { // river bus with a long open cabin
    hull(24, 4.4, 1.7, 'white', 0.9, -0.5); bx(23, 0.22, 4.5, 'roofOrange', -0.4, 0.62, 0); bx(16.5, 0.14, 4.2, 'white', -2.2, 3.1, 0); bx(16.2, 0.55, 4, 'white', -2.2, 1.1, 0); for (let i = 0; i < 10; i++) for (const s of [1, -1]) bx(0.12, 1.6, 0.12, 'white', -9.8 + i * 1.75, 1.6, s * 1.95); bx(3, 2.1, 3, 'white', 7, 1, 0); bx(3.1, 0.7, 3.1, 'black', 7, 2.1, 0); bx(3.4, 0.14, 3.4, 'roofOrange', 7, 3.1, 0); for (let i = 0; i < 9; i++) for (const s of [1, -1]) bx(0.5, 0.7, 1.3, 'roofBlue', -9 + i * 1.7, 1.1, s * 0.95); bx(0.05, 1.2, 0.05, 'white', -11, 1.2, 0); bx(0.9, 0.55, 0.03, 'roofOrange', -11.45, 1.9, 0);
  } else if (kind === 'longtail') { // slim, brightly striped, high prow and a canopy
    hull(15, 1.7, 0.95, 'wood', 1.5, -0.3); bx(8, 0.08, 1.75, 'roofBlue', -1.2, 1.95, 0); for (let i = 0; i < 5; i++) for (const s of [1, -1]) bx(0.05, 1.4, 0.05, 'white', -4.6 + i * 1.75, 0.55, s * 0.75); for (const s of [1, -1]) bx(9, 0.12, 0.04, 'roofYellow', -1.5, 0.42, s * 0.86); bx(0.9, 0.5, 0.5, 'black', -6.7, 0.8, 0); b.add(new THREE.CylinderGeometry(0.04, 0.04, 4.6, 6), 'stone', { x: -9, y: 0.25, z: 0, rz: 1.3 });
  } else if (kind === 'barge') { // sand barge riding low under a tug's line
    hull(34, 8, 3.4, 'wood', 1.2, -1.2); b.prism(K.SQUARE, [[1, 2], [0.7, 3], [0.2, 3.5]], 'khmer', { sx: 11, sz: 2.9, collide: false }); bx(5, 2.4, 5, 'white', -13, 2, 0); bx(5.6, 0.2, 5.6, 'roofGreen', -13, 4.4, 0);
  } else { // cross-river ferry between Tha Tien and Wat Arun
    hull(14, 4.6, 1.5, 'white', 0.5, -0.4); bx(12.6, 0.16, 4.6, 'roofGreen', -0.4, 3, 0); bx(12.8, 0.3, 4.7, 'roofRed', -0.4, 0.5, 0); for (let i = 0; i < 6; i++) for (const s of [1, -1]) bx(0.12, 2.1, 0.12, 'white', -6 + i * 2.2, 0.9, s * 2); bx(1.6, 1.9, 1.6, 'white', 4.2, 1, 0); for (let i = 0; i < 4; i++) bx(0.4, 0.5, 3, 'wood', -5 + i * 2, 0.9, 0);
  }
  b.finish(); return b.group;
}
const wakeMat = () => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'); for (let i = 0; i < 900; i++) { const t = Math.random(), s = Math.random() < 0.5 ? -1 : 1, e = Math.random() < 0.6; x.fillStyle = `rgba(255,255,255,${(1 - t) * 0.35 * (e ? 1 : 0.7)})`; x.beginPath(); x.ellipse(64 + s * (e ? 6 + t * 50 : Math.random() * 12) + (Math.random() - 0.5) * 8, 4 + t * 250, 1 + Math.random() * 3, 2 + Math.random() * 6, 0, 0, 7); x.fill(); } const t = new THREE.CanvasTexture(c); return new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, color: '#d9d6c8', roughness: 0.8 }); };
function traffic(group, ticks) {
  const mid = new THREE.CatmullRomCurve3([[20, -1750], [-60, -1500], [-125, -1200], [-125, -960], [-110, -760], [-75, -560], [-10, -390], [58, -240], [165, -70], [265, 70], [400, 215], [600, 350], [850, 470], [1150, 590]].map(([x, z]) => new THREE.Vector3(x, WATER, z))), len = mid.getLength(), wm = wakeMat(), p = new THREE.Vector3(), d = new THREE.Vector3();
  const models = {}, make = (k) => (models[k] ||= boatModel(k)).clone();
  const list = [['express', 7.5], ['longtail', 10], ['barge', 2.2], ['longtail', 9], ['express', 6.8], ['longtail', 8], ['barge', 2], ['express', 7], ['longtail', 11], ['express', 6.5], ['longtail', 9.5]];
  list.forEach(([k, v], i) => {
    const g = make(k), dir = i % 2 ? 1 : -1, off = dir * (22 + (i * 17) % 38); let s = (i * 0.618 % 1) * len; group.add(g);
    const wl = v * (k === 'barge' ? 6 : 5), w = new THREE.Mesh(new THREE.PlaneGeometry(k === 'longtail' ? 9 : 16, wl).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).translate(-wl / 2 - 3, 0.1, 0), wm); w.renderOrder = 1; group.add(w);
    ticks.push((dt, t) => { s = (s + dir * v * dt + len) % len; mid.getPointAt(s / len, p); mid.getTangentAt(s / len, d); const a = Math.atan2(-d.z * dir, d.x * dir); g.position.set(p.x + d.z * off, WATER + 0.12 + Math.sin(t * 1.1 + i) * 0.07, p.z - d.x * off); g.rotation.set(Math.sin(t * 0.9 + i) * 0.025, a, k === 'longtail' ? 0.035 : 0, 'YXZ'); w.position.set(g.position.x, WATER, g.position.z); w.rotation.y = a; });
  });
  // the ferry shuttles between the two piers
  const f = make('ferry'), A = new THREE.Vector3(100, 0, -26), B = new THREE.Vector3(128, 0, -205); group.add(f); let q = 0;
  ticks.push((dt, t) => { q = (q + dt / 34) % 2; const u = q < 1 ? q : 2 - q, e = THREE.MathUtils.smootherstep(Math.min(1, u * 1.25), 0, 1); f.position.lerpVectors(A, B, e).setY(WATER + 0.1 + Math.sin(t * 1.4) * 0.05); f.rotation.y = q < 1 ? 1.4 : 1.4 + Math.PI; });
}

export function* buildRiverside(engine) { // a generator: it pauses between pieces, see paced()
  const M = materials(), b = new K.Builder(), t = new Tiles(), solid = []; b.plain = true; b.m = M; b.spawn = { pos: [0, 0, 0] };
  // land on both banks, embankment walls and the river between them
  const land = (P) => { const g = flat(P, GROUND), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < u.count; i++) u.setXY(i, p.getX(i), p.getZ(i)); const m = new THREE.Mesh(g, M.street); m.receiveShadow = true; m.name = 'land'; b.group.add(m); const c = new THREE.BufferGeometry(); c.setAttribute('position', g.toNonIndexed().attributes.position); solid.push(c); };
  land(LW); land(LE);
  for (const [P, s] of [[WEST, 1], [EAST, -1]]) for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], c = P[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > 400) continue; const g = Math.atan2(-(c[1] - a[1]), c[0] - a[0]);
    b.at((a[0] + c[0]) / 2, 0, (a[1] + c[1]) / 2, g, 1, () => { b.box(l + 0.7, 4.2, 0.9, 'stone', 0, -4.4, 0, { collide: false }); b.box(l + 0.8, 0.28, 1.2, 'ivory', 0, -0.32, 0, { collide: false }); });
  }
  b.group.add(engine.water(7200, 7200, 0, WATER, 0));
  yield; // streets, parks, buildings
  for (const r of DATA.roads) ribbon(t, 'asphalt', pairs(r, 1), r[0], GROUND + 0.05);
  const parks = DATA.parks.map((p) => pairs(p)); for (const P of parks) if (Math.hypot(P[0][0] + 8, P[0][1] - 7) > 150) { const g = flat(P, GROUND + 0.09).toNonIndexed(), q = g.attributes.position; for (let i = 0; i < q.count; i += 3) { const V = [0, 1, 2].map((k) => [q.getX(i + k), q.getY(i + k), q.getZ(i + k)]); t.tri('lawn', P[0][0], P[0][1], V, V.map((v) => [v[0], v[2]])); } }
  let halls = 0; for (const h of DATA.b) if (h[0]) { if (++halls % 12 === 0) yield; thai(b, h[1] / 2, h[2] / 2, THREE.MathUtils.degToRad(h[3] / 10), h[4] / 2, h[5] / 2); } else house(t, pairs(h, 2), h[1]);
  yield; landmarks(b); yield;
  // beyond the mapped area: more low roofs, then towers in the haze
  let s = 77; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    const a = r() * 6.283, d = 700 + Math.pow(r(), 0.7) * 1500, x = 200 + Math.cos(a) * d, z = -450 + Math.sin(a) * d, w = 8 + r() * 12, l = 9 + r() * 18; if (x > -560 && x < 1040 && z > -1370 && z < 480) continue;
    if (!onLand(x - 24, z - 24) || !onLand(x + 24, z + 24) || !onLand(x + 24, z - 24) || !onLand(x - 24, z + 24)) continue;
    const q = Math.round(r() * 3) * 0.4, c = Math.cos(q), n = Math.sin(q); house(t, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [x + (u * w * c - v * l * n) / 2, z + (u * w * n + v * l * c) / 2]), w * l);
  }
  yield; const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  for (let i = 0; i < 190; i++) { const a = i < 120 ? 0.1 + r() * 1.25 : r() * 6.283, d = 1500 + r() * 1500, x = 200 + Math.cos(a) * d, z = -450 + Math.sin(a) * d; if (!onLand(x, z)) continue; b.instance('tower' + i % 3, box, 'city', { x, y: GROUND, z, ry: r(), s: [16 + r() * 18, 28 + Math.pow(r(), 2.2) * (a < 1.4 ? 190 : 70), 16 + r() * 16], shadow: false }); }
  // trees: along the banks, the palace lawns, streets and parks
  const plant = (x, z, k = 1) => { if (onLand(x, z) && !b.taken?.(x, z)) K.tree(b, x, z, k * (1 + hash(x, z) * 0.5), 'tree', GROUND); };
  const boxes = new Set(); for (const h of DATA.b) { const P = h[0] ? null : pairs(h, 2), cx = P ? P.reduce((q, p) => q + p[0], 0) / P.length : h[1] / 2, cz = P ? P.reduce((q, p) => q + p[1], 0) / P.length : h[2] / 2, R = Math.sqrt(P ? h[1] : h[4] * h[5] / 4) * 0.62 + 2; for (let i = -R; i <= R; i += 6) for (let j = -R; j <= R; j += 6) boxes.add(Math.round((cx + i) / 6) + ',' + Math.round((cz + j) / 6)); }
  b.taken = (x, z) => boxes.has(Math.round(x / 6) + ',' + Math.round(z / 6)) || Object.values(FRAMES).some((f) => { const v = new THREE.Vector3(x, 0, z).applyMatrix4(f.inv); return f === FRAMES.arun ? v.x > -108 && v.x < 125 && v.z > -134 && v.z < 54 : v.x > -68 && v.x < 86 && v.z > -64 && v.z < 53; });
  for (const [P, side] of [[WEST, 1], [EAST, -1]]) for (let i = 0, carry = 0; i < P.length - 1; i++) { const a = P[i], c = P[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l > 400) continue; for (; carry < l; carry += 13 + hash(carry, i) * 16) { const k = carry / l, nx = -(c[1] - a[1]) / l, nz = (c[0] - a[0]) / l; plant(a[0] + (c[0] - a[0]) * k + nx * side * 6, a[1] + (c[1] - a[1]) * k + nz * side * 6, 1.1); } carry -= l; }
  for (const P of parks) for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length], l = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.floor(l / 12); for (let k = 0; k < n; k++) plant(a[0] + (c[0] - a[0]) * (k + 0.5) / n, a[1] + (c[1] - a[1]) * (k + 0.5) / n, 1.2); }
  for (const q of DATA.roads) if (q[0] >= 9) { const P = pairs(q, 1); for (let i = 0; i < P.length - 1; i++) { const a = P[i], c = P[i + 1], l = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.floor(l / 17); for (let k = 0; k < n; k++) for (const w of [1, -1]) plant(a[0] + (c[0] - a[0]) * k / n - (c[1] - a[1]) / l * w * (q[0] / 2 + 2.5), a[1] + (c[1] - a[1]) * k / n + (c[0] - a[0]) / l * w * (q[0] / 2 + 2.5), 0.9); } }
  for (let i = 0; i < 420; i++) plant(60 + r() * 470, -930 + r() * 560, 0.95); for (let i = 0; i < 420; i++) plant(-520 + r() * 460, -1250 + r() * 1650, 0.95);

  yield; t.build(b.group, M, solid); b.solid.push(...solid); yield* b.finishing();
  b.bvh = new MeshBVH(b.collider); yield; traffic(b.group, b.ticks); yield;
  b.far = { arun: distant('arun') }; yield; b.far.kaew = distant('kaew'); for (const f of Object.values(b.far)) b.group.add(f.group);
  b.group.matrixAutoUpdate = false; return b;
}
