import * as THREE from 'three';
import { buddhaPrims, field, meshField, sculpt, tint, cap, ell, box, mirror } from './sculpt.js';
import { emeraldBody } from './figures.js';
import { materials, lathe } from './kit.js';

// The Emerald Buddha and its three seasonal attires, each a separate model (unit: lap width = 1).
export const SEASONS = ['hot', 'rain', 'cool'];
export function currentSeason(d = new Date()) { // approximates the lunar changeover (Mar / Jul-Aug / Nov)
  const m = d.getMonth(); return m >= 2 && m <= 6 ? 'hot' : m >= 7 && m <= 9 ? 'rain' : 'cool';
}
const cache = {};
const RUBY = '#a3152a', DIAMOND = '#f4f6f4', SAPPHIRE = '#173a94', GOLD = '#e8b548', PALE = '#f6d27a';

function gem() { return (cache.gem ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.7, normalMap: materials().goldFine.normalMap, normalScale: new THREE.Vector2(0.4, 0.4) })); }
function body() {
  return (cache.body ||= emeraldBody());
}
// Cloth: the body offset outward by `off`, kept only where region(x,y,z) < 0. Hem gets palette slot 1.
function drape(off, region, res, hem = 0.014) {
  const b = field(buddhaPrims('samadhi', { flame: false }));
  const f = (x, y, z) => Math.max(b(x, y, z) - off, region(x, y, z));
  f.min = b.min.map((v) => v - off); f.max = b.max.map((v) => v + off); f.max[1] = 0.76;
  f.part = (x, y, z) => (region(x, y, z) > -hem ? 1 : 0);
  return meshField(f, res);
}
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
const spot = (g, list, color) => { // small set stones
  const geo = new THREE.OctahedronGeometry(1), m = new THREE.MeshStandardMaterial({ color, roughness: 0.08, metalness: 0.35, emissive: color, emissiveIntensity: 0.12 });
  const i = new THREE.InstancedMesh(geo, m, list.length), M = new THREE.Matrix4();
  list.forEach(([x, y, z, s], k) => i.setMatrixAt(k, M.makeScale(s, s, s).setPosition(x, y, z))); g.add(i);
};
const ring = (r, y, n, s, z0 = -0.005) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283; return [Math.cos(a) * r, y, z0 + Math.sin(a) * r, s]; });

function hot() {
  const g = new THREE.Group(), M = materials();
  const jewels = sculpt([
    ell([0, 0.69, 0], [0.135, 0.02, 0.115], 0, 0.01), ell([0, 0.655, 0.045], [0.165, 0.028, 0.095], 0, 0.01), cap([0.15, 0.66, 0.075], [0.01, 0.52, 0.138], 0.024, 0.026, 0, 0.01), cap([0.01, 0.52, 0.138], [-0.13, 0.36, 0.1], 0.026, 0.022, 0, 0.01), ell([0, 0.62, 0.07], [0.15, 0.022, 0.08], 0, 0.01),
    ell([0, 0.55, 0.132], [0.045, 0.055, 0.016], 0, 0.01), ell([0, 0.55, 0.146], [0.022, 0.028, 0.01], 1, 0.003),
    ...mirror([
      cap([0.13, 0.67, 0.05], [0.02, 0.56, 0.135], 0.011, 0.011, 0, 0.01), cap([0.02, 0.55, 0.137], [0.14, 0.36, 0.09], 0.011, 0.011, 0, 0.01),
      cap([0.17, 0.69, 0], [0.31, 0.745, -0.02], 0.045, 0.006, 0, 0.03), ell([0.215, 0.665, 0], [0.075, 0.045, 0.075], 0, 0.03),
      ell([0.245, 0.52, 0], [0.068, 0.02, 0.068], 0, 0.01), cap([0.27, 0.53, 0.045], [0.28, 0.6, 0.06], 0.02, 0.004, 0, 0.01), ell([0.15, 0.285, 0.13], [0.05, 0.05, 0.05], 0, 0.01), ell([0.12, 0.262, 0.17], [0.045, 0.045, 0.03], 2, 0.006),
      cap([0.38, 0.15, 0.17], [0.4, 0.05, 0.22], 0.07, 0.06, 0, 0.03), cap([0.1, 0.095, 0.352], [0.3, 0.09, 0.262], 0.032, 0.036, 0, 0.02),
      cap([0.1, 0.93, 0.01], [0.155, 1.06, -0.02], 0.022, 0.004, 0, 0.015), cap([0.26, 0.54, 0.05], [0.36, 0.76, 0.04], 0.008, 0.007, 0, 0.005), ...[[0.4, 0.85], [0.46, 0.79], [0.33, 0.82], [0.42, 0.72]].map(([lx, ly]) => cap([0.36, 0.76, 0.04], [lx, ly, 0.04], 0.018, 0.005, 0, 0.012)), // gold sprigs on the arms, photo 18-01
      cap([0.105, 0.85, 0.0], [0.115, 0.76, 0.01], 0.014, 0.022, 0, 0.01),
    ]),
    ell([0, 0.325, 0.0], [0.17, 0.028, 0.155], 0, 0.01), ell([0, 0.325, 0.15], [0.05, 0.035, 0.018], 1, 0.004), box([0, 0.12, 0.35], [0.055, 0.1, 0.02], 0, 0.02, 0.015), ell([0, 0.12, 0.372], [0.025, 0.05, 0.01], 1, 0.003),
  ], 130);
  g.add(mesh(tint(jewels, [GOLD, RUBY, DIAMOND]), gem()));
  // tall royal crown in five tiers
  const p = [[0.108, 0.945], [0.122, 0.95], [0.122, 0.975], [0.112, 0.985]]; let y = 0.985;
  for (let i = 0; i < 5; i++) { const r = 0.108 - i * 0.018; p.push([r, y], [r * 1.05, y + 0.012], [r * 0.9, y + 0.03], [r * 0.84, y + 0.05]); y += 0.05; }
  p.push([0.024, y], [0.03, y + 0.02], [0.014, y + 0.04], [0.018, y + 0.06], [0.007, y + 0.09], [0.002, y + 0.24]);
  const c = mesh(lathe(p, 40), M.goldFine); c.position.z = -0.005; g.add(c);
  spot(g, [...ring(0.123, 0.963, 24, 0.008), ...ring(0.105, 1.012, 18, 0.006), ...ring(0.074, 1.112, 14, 0.005), [0, y + 0.24, -0.005, 0.014]], DIAMOND);
  spot(g, [...ring(0.09, 1.062, 16, 0.006), ...ring(0.058, 1.162, 10, 0.005), [0, 0.965, 0.122, 0.014]], RUBY);
  return g;
}

const robe = (x, y) => { // open side: right shoulder and arm bare
  const s = ((x + 0.2) * 0.34 - (y - 0.38) * 0.27) / 0.434;
  return Math.min(Math.max(y - 0.715, -s, -0.23 - x), Math.max(y - 0.185, 0.13 - Math.abs(x))); // the crossed shins stay bare, as in photo 19-01
};
function headdress(g, base, beads, color) {
  const M = materials(), p = [[0.108, 0.94], [0.116, 0.945], [0.116, 0.965], [0.112, 0.975], [0.108, 1.01], [0.088, 1.05], [0.064, 1.075], [0.066, 1.085], [0.054, 1.12], [0.036, 1.155], [0.026, 1.17], [0.028, 1.18], [0.014, 1.23], [0.002, 1.32]];
  const c = mesh(lathe(p, 40), base); c.position.z = -0.005; g.add(c);
  const curls = []; for (let k = 0; k < 7; k++) { const t = k / 7, r = 0.114 - Math.pow(t, 1.4) * 0.075; curls.push(...ring(r, 0.985 + t * 0.15, 22 - k * 2, 0.0095 - k * 0.0006)); }
  spot(g, curls, beads); spot(g, [...ring(0.118, 0.955, 26, 0.006), [0, 1.32, -0.005, 0.012]], color);
  const band = mesh(new THREE.TorusGeometry(0.113, 0.007, 8, 40), M.goldFine); band.rotation.x = Math.PI / 2; band.position.set(0, 0.945, -0.005); g.add(band);
}
function rain() {
  const g = new THREE.Group();
  g.add(mesh(tint(cache.robe ||= drape(0.014, robe, 120), [GOLD, PALE]), gem()));
  const sash = sculpt([box([0.1, 0.53, 0.128], [0.036, 0.2, 0.014], 0, 0.01, 0.01), box([0.1, 0.53, 0.14], [0.022, 0.185, 0.008], 1, 0.004, 0.006)], 60);
  g.add(mesh(tint(sash, [PALE, GOLD]), gem()));
  headdress(g, materials().goldFine, PALE, '#2f62d8');
  return g;
}
// Winter: an open-work gold shawl over both shoulders, flaring to the knees and meeting at the front (photos 20-01, 20-02).
const mix = (pts, y) => { for (let i = 1; i < pts.length; i++) if (y >= pts[i][0]) { const [y0, v0] = pts[i - 1], [y1, v1] = pts[i], k = (y - y1) / (y0 - y1); return v1 + (v0 - v1) * k * k * (3 - 2 * k); } return pts.at(-1)[1]; };
const HALF = [[0.76, 0.085], [0.72, 0.21], [0.66, 0.3], [0.55, 0.35], [0.4, 0.42], [0.2, 0.545], [-0.06, 0.6]], FRONT = [[0.76, 0.075], [0.72, 0.13], [0.66, 0.165], [0.56, 0.2], [0.38, 0.29], [0.24, 0.365], [0.1, 0.43], [-0.06, 0.45]], BACK = [[0.76, 0.075], [0.72, 0.105], [0.66, 0.135], [0.5, 0.19], [0.2, 0.23], [-0.06, 0.25]];
const shawlAt = (u, v) => { // u: -1..1 from one front edge round the back to the other, v: 0 neck..1 hem
  const hem = 0.045 - 0.075 * Math.exp(-Math.pow((Math.abs(u) - 0.68) / 0.13, 2)), y = 0.745 + (hem - 0.745) * v, gap = 0.012 + 0.16 * Math.pow(1 - v, 5);
  const a = Math.PI / 2 + gap + (u + 1) / 2 * (Math.PI * 2 - gap * 2), c = Math.cos(a), s = Math.sin(a), q = 1 / Math.pow(Math.pow(Math.abs(c), 2.7) + Math.pow(Math.abs(s), 2.7), 1 / 2.7), fold = 1 + 0.016 * v * Math.sin(a * 13);
  return [mix(HALF, y) * c * q * fold, y, (s > 0 ? mix(FRONT, y) : mix(BACK, y)) * s * q * fold];
};
function shawlGeo() {
  const nu = 200, nv = 64, pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(...shawlAt(i / nu * 2 - 1, j / nv)); uv.push(i / nu * 62, j / nv * 23); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; idx.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function netTexture() { // beaded gold lattice with darker openings, drawn from observation
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#a56a20'; x.fillRect(0, 0, 128, 128);
  x.strokeStyle = '#f3c45c'; x.lineWidth = 15; for (const s of [-128, 0, 128]) { x.beginPath(); x.moveTo(s, 0); x.lineTo(s + 128, 128); x.moveTo(s + 128, 0); x.lineTo(s, 128); x.stroke(); }
  x.fillStyle = '#ffe39a'; for (const [px, py] of [[0, 0], [128, 0], [0, 128], [128, 128], [64, 64]]) { x.beginPath(); x.arc(px, py, 17, 0, 7); x.fill(); }
  for (const [px, py, f] of [[64, 0, '#a3262c'], [64, 128, '#a3262c'], [0, 64, '#3f7a4a'], [128, 64, '#3f7a4a']]) { x.fillStyle = f; x.beginPath(); x.arc(px, py, 9, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function cool() {
  const g = new THREE.Group(), map = (cache.net ||= netTexture()), M = materials();
  g.add(mesh(cache.shawl ||= shawlGeo(), (cache.netM ||= new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.5, roughness: 0.36, metalness: 0.72, side: THREE.DoubleSide }))));
  const edge = (f, n, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: n + 1 }, (_, i) => { const [x, y, z] = f(i / n), l = Math.hypot(x, z) || 1; return new THREE.Vector3(x + x / l * 0.004, y, z + z / l * 0.004); })), n, r, 6);
  for (const [f, n, r] of [[(t) => shawlAt(t * 2 - 1, 1), 160, 0.011], [(t) => shawlAt(t * 2 - 1, 0.88), 160, 0.006], [(t) => shawlAt(-1, t), 40, 0.011], [(t) => shawlAt(1, t), 40, 0.011], [(t) => shawlAt(-0.955, t * 0.88), 40, 0.005], [(t) => shawlAt(0.955, t * 0.88), 40, 0.005], [(t) => shawlAt(t * 2 - 1, 0), 60, 0.01]]) g.add(mesh(edge(f, n, r), M.goldPlain));
  headdress(g, M.goldFine, PALE, RUBY);
  return g;
}

export function emeraldBuddha(season) {
  const g = new THREE.Group(), M = materials();
  g.add(mesh(body(), M.emerald));
  const seat = mesh(lathe([[0.5, -0.09], [0.53, -0.08], [0.47, -0.04], [0.52, 0], [0.49, 0.01], [0, 0.012]], 48), M.goldFine); seat.scale.z = 0.72; seat.position.z = 0.09; g.add(seat);
  if (season) { const c = { hot, rain, cool }[season](); c.name = 'costume'; g.add(c); }
  return g;
}
