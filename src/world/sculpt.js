import * as THREE from 'three';
import { grain } from '../core/quality.js';

/* Signed-distance sculpting: statues are described as blended primitives and
 * meshed with surface nets, giving organic forms without any model files.
 *   c: capsule a->b with radii r->r2    e: ellipsoid centre a, radii r[3]    b: rounded box
 * `p` is a palette slot, `k` the blend radius. */
export const cap = (a, b, r, r2 = r, p = 0, k = 0.05) => ({ t: 'c', a, b, r, r2, p, k });
export const ell = (a, r, p = 0, k = 0.05) => ({ t: 'e', a, r, p, k });
export const box = (a, r, p = 0, k = 0.03, round = 0.03) => ({ t: 'b', a, r, p, k, round });
export const mirror = (list) => {
  const f = ([x, y, z]) => [-x, y, z];
  return list.flatMap((q) => [q, { ...q, a: f(q.a), ...(q.b ? { b: f(q.b) } : {}) }]);
};

function dist(q, x, y, z) {
  if (q.t === 'c') {
    const bx = q.b[0] - q.a[0], by = q.b[1] - q.a[1], bz = q.b[2] - q.a[2];
    const px = x - q.a[0], py = y - q.a[1], pz = z - q.a[2];
    const h = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1)));
    return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (q.r + (q.r2 - q.r) * h);
  }
  const px = x - q.a[0], py = y - q.a[1], pz = z - q.a[2], r = q.r;
  if (q.t === 'e') {
    const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
    const k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
    return k1 < 1e-6 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
  }
  const dx = Math.abs(px) - r[0] + q.round, dy = Math.abs(py) - r[1] + q.round, dz = Math.abs(pz) - r[2] + q.round;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0) - q.round;
}

// carve a groove or hollow out of everything listed before it
export const cut = (q) => ({ ...q, sub: true });
export function field(prims) {
  const f = (x, y, z) => {
    let d = 1e9;
    for (const q of prims) {
      const e = dist(q, x, y, z), k = q.k;
      if (q.sub) { if (-e > d - k) { const h = Math.max(k - Math.abs(d + e), 0) / k; d = Math.max(d, -e) + h * h * k * 0.25; } continue; }
      if (e > d + k) continue;
      const h = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.min(d, e) - h * h * k * 0.25;
    }
    return d;
  };
  f.part = (x, y, z) => {
    let d = 1e9, p = 0;
    for (const q of prims) { const e = dist(q, x, y, z); if (q.sub) { if (q.p && e < Math.min(q.r?.[0] ?? q.r, 0.02) * 0.45) { p = q.p; d = -1; } continue; } if (e < d) { d = e; p = q.p; } }
    return p;
  };
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (const q of prims) if (!q.sub) for (let i = 0; i < 3; i++) {
    const pts = q.t === 'c' ? [[q.a[i], q.r], [q.b[i], q.r2]] : [[q.a[i], q.r[i]]];
    for (const [c, r] of pts) { min[i] = Math.min(min[i], c - r); max[i] = Math.max(max[i], c + r); }
  }
  f.min = min; f.max = max; f.prims = prims;
  // the same shape near one spot only, with everything out of reach left out
  f.near = (x, y, z, r) => { const l = prims.filter((q) => dist(q, x, y, z) < r * 1.25 + q.k); if (l.length === prims.length) return f; const g = field(l.length ? l : [prims[0]]); return g; };
  return f;
}

// Finished meshes by shape. Workers fill this before the temples are built; anything missing is made on the spot.
const baked = new Map();
export const bakery = { log: null, put: (list) => { for (const [k, a] of list) baked.set(k, a); } };
export function meshField(f, res = 70) {
  res = grain(res);
  const key = f.key ? f.key + res : f.prims ? res + JSON.stringify(f.prims) : null, a = (key && baked.get(key)) || meshArrays(f, res); if (key && bakery.log) bakery.log.push([key, a]); baked.delete(key);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(a.nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(a.uv, 2)); g.setIndex(new THREE.BufferAttribute(a.idx, 1));
  g.userData.parts = a.parts; g.userData.ao = a.ao; return g;
}
function meshArrays(f, res) {
  const f0 = f;
  const span = Math.max(...f.max.map((v, i) => v - f.min[i])), s = span / res;
  const o = f.min.map((v) => v - 2.5 * s), n = f.max.map((v, i) => Math.ceil((v - f.min[i]) / s) + 6);
  const [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  const local = new Map(), B = 6; // skip blocks that cannot contain the surface
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(o[0] + (i + B / 2) * s, o[1] + (j + B / 2) * s, o[2] + (k + B / 2) * s);
    const far = Math.abs(c) > B * s * 1.9, F = far || !f.near ? f : f.near(o[0] + (i + B / 2) * s, o[1] + (j + B / 2) * s, o[2] + (k + B / 2) * s, B * s * 1.9); if (!far) local.set(i / B + 1000 * (j / B + 1000 * k / B), F);
    for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) for (let ii = i; ii < Math.min(i + B, nx); ii++)
      D[id(ii, jj, kk)] = far ? c : F(o[0] + ii * s, o[1] + jj * s, o[2] + kk * s);
  }
  const vid = new Int32Array(D.length).fill(-1), pos = [], nor = [], parts = [], ao = [], idx = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0;
    for (let c = 0; c < 8; c++) { v[c] = D[id(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (v[c] < 0) neg++; }
    if (!neg || neg === 8) continue;
    let x = 0, y = 0, z = 0, m = 0;
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) {
      const t = v[a] / (v[a] - v[b]);
      x += (a & 1) + ((b & 1) - (a & 1)) * t;
      y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
      z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++;
    }
    const f = local.get(Math.floor(i / B) + 1000 * (Math.floor(j / B) + 1000 * Math.floor(k / B))) || f0;
    const px = o[0] + (i + x / m) * s, py = o[1] + (j + y / m) * s, pz = o[2] + (k + z / m) * s, e = s * 0.6;
    const t0 = f(px + e, py - e, pz - e), t1 = f(px - e, py - e, pz + e), t2 = f(px - e, py + e, pz - e), t3 = f(px + e, py + e, pz + e), gx = t0 - t1 - t2 + t3, gy = t2 + t3 - t0 - t1, gz = t1 + t3 - t0 - t2;
    const l = Math.hypot(gx, gy, gz) || 1;
    vid[id(i, j, k)] = pos.length / 3;
    pos.push(px, py, pz); nor.push(gx / l, gy / l, gz / l); parts.push(f.part ? f.part(px, py, pz) : 0);
    let o1 = 0; for (const [m, w] of [[2.8, 0.5], [8, 0.5]]) { const q = m * s; o1 += w * Math.min(1, Math.max(0, f(px + gx / l * q, py + gy / l * q, pz + gz / l * q) / q)); } ao.push(o1); // open or tucked away: dirt gathers in the folds
  }
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = D[id(i, j, k)] < 0;
    if (a !== D[id(i + 1, j, k)] < 0) quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], !a);
    if (a !== D[id(i, j + 1, k)] < 0) quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], !a);
    if (a !== D[id(i, j, k + 1)] < 0) quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], !a);
  }
  const uv = new Float32Array(pos.length / 3 * 2);
  for (let i = 0; i < uv.length / 2; i++) { uv[i * 2] = pos[i * 3] + pos[i * 3 + 2]; uv[i * 2 + 1] = pos[i * 3 + 1]; }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv, idx: new Uint32Array(idx), parts: new Uint8Array(parts), ao: new Float32Array(ao) };
}

export const sculpt = (prims, res) => meshField(field(prims), res);

// Share the sculpted mesh, give it its own colours.
export function tint(geo, palette) {
  const g = new THREE.BufferGeometry(), cols = palette.map((c) => new THREE.Color(c));
  for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(geo.index);
  const parts = geo.userData.parts, col = new Float32Array(parts.length * 3);
  parts.forEach((p, i) => (cols[p] || cols[0]).toArray(col, i * 3)); const ao = geo.userData.ao; if (ao) for (let i = 0; i < ao.length; i++) { const v = Math.min(1, ao[i] * 1.12); col[i * 3] *= 0.3 + 0.7 * v ** 1.1; col[i * 3 + 1] *= 0.22 + 0.78 * v ** 1.5; col[i * 3 + 2] *= 0.18 + 0.82 * v ** 1.8; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.userData.parts2 = parts;
  return g;
}

const cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

// Seated Buddha: lap width 1, seat at y=0, facing +z. mudra: 'samadhi' | 'maravijaya'
export function buddhaPrims(mudra, { flame = true, head = true } = {}) {
  const arms = mudra === 'samadhi'
    ? mirror([cap([0.2, 0.63, 0], [0.285, 0.38, 0.0], 0.062, 0.05, 0, 0.05), cap([0.285, 0.38, 0.0], [0.07, 0.225, 0.22], 0.048, 0.032, 0, 0.03)])
      .concat([ell([0, 0.215, 0.235], [0.115, 0.022, 0.055], 0, 0.02), ell([0, 0.245, 0.24], [0.1, 0.018, 0.045], 0, 0.012)])
    : [cap([0.2, 0.63, 0], [0.285, 0.38, 0.0], 0.062, 0.05, 0, 0.05), cap([0.285, 0.38, 0.0], [0.05, 0.225, 0.22], 0.048, 0.032, 0, 0.03),
      ell([0, 0.225, 0.235], [0.11, 0.024, 0.055], 0, 0.02),
      cap([-0.2, 0.63, 0], [-0.31, 0.4, 0.04], 0.062, 0.05, 0, 0.05), cap([-0.31, 0.4, 0.04], [-0.36, 0.235, 0.2], 0.048, 0.034, 0, 0.03),
      cap([-0.36, 0.235, 0.2], [-0.365, 0.1, 0.285], 0.034, 0.018, 0, 0.02)];
  return [
    ...mirror([cap([0.14, 0.12, -0.02], [0.4, 0.1, 0.16], 0.125, 0.09, 0, 0.06)]),
    cap([0.4, 0.09, 0.17], [-0.16, 0.075, 0.3], 0.08, 0.055, 0, 0.03),
    cap([-0.4, 0.1, 0.17], [0.16, 0.15, 0.29], 0.08, 0.05, 0, 0.02),
    ell([0.22, 0.165, 0.275], [0.1, 0.03, 0.045], 0, 0.02),
    ell([0, 0.17, 0], [0.21, 0.13, 0.16], 0, 0.06),
    cap([0, 0.26, 0], [0, 0.46, 0], 0.13, 0.14, 0, 0.08),
    ell([0, 0.57, 0], [0.205, 0.15, 0.125], 0, 0.08),
    cap([-0.17, 0.655, -0.005], [0.17, 0.655, -0.005], 0.068, 0.068, 0, 0.06),
    cap([0, 0.68, 0], [0, 0.81, 0], 0.062, 0.055, 0, 0.05),
    ...(head ? [ell([0, 0.9, 0.012], [0.098, 0.128, 0.105], 0, 0.03), ell([0, 0.845, 0.05], [0.062, 0.055, 0.05], 0, 0.04),
    cap([0, 0.93, 0.108], [0, 0.885, 0.128], 0.009, 0.015, 0, 0.02),
    ell([0, 0.855, 0.105], [0.03, 0.007, 0.012], 0, 0.006),
    ...mirror([cap([0.02, 0.935, 0.108], [0.07, 0.94, 0.085], 0.006, 0.004, 0, 0.012), ell([0.042, 0.912, 0.1], [0.022, 0.008, 0.012], 0, 0.01),
      cap([0.098, 0.95, 0], [0.105, 0.79, 0.005], 0.014, 0.018, 0, 0.012)]),
    ell([0, 0.965, -0.005], [0.106, 0.085, 0.108], 1, 0.012)] : []),
    ell([0, 1.045, -0.012], [0.056, 0.05, 0.056], 1, 0.02),
    ...(flame ? [cap([0, 1.08, -0.012], [0, 1.22, -0.012], 0.03, 0.005, 2, 0.02)] : []),
    ...arms,
    // robe edge from left shoulder to right waist, and the folded sash
    cap([0.13, 0.7, 0.05], [0.02, 0.56, 0.135], 0.012, 0.012, 0, 0.018), cap([0.02, 0.56, 0.135], [-0.17, 0.4, 0.07], 0.012, 0.012, 0, 0.018),
    box([0.095, 0.55, 0.112], [0.028, 0.17, 0.012], 0, 0.02, 0.01),
  ];
}

// Royal emblems for the Pantheon gables, 1 unit tall: unalom (north) | viman (west) | crown (east)
export const emblem = (kind) => once('emb' + kind, () => sculpt({
  unalom: [ell([0, 0.3, 0], [0.13, 0.13, 0.05], 0, 0.02), ell([0, 0.3, 0.05], [0.06, 0.06, 0.03], 2, 0.01), cap([-0.02, 0.44, 0], [0.09, 0.54, 0], 0.045, 0.04, 0, 0.03), cap([0.09, 0.54, 0], [-0.05, 0.64, 0], 0.04, 0.034, 0, 0.03), cap([-0.05, 0.64, 0], [0.03, 0.74, 0], 0.034, 0.026, 0, 0.03), cap([0.03, 0.74, 0], [0, 1.0, 0], 0.024, 0.004, 0, 0.02),
    ...mirror([cap([0.2, 0.12, 0], [0.33, 0.42, 0], 0.04, 0.03, 1), cap([0.33, 0.42, 0], [0.24, 0.72, 0], 0.03, 0.005, 1)]), cap([-0.2, 0.12, 0], [0.2, 0.12, 0], 0.035, 0.035, 1)],
  viman: [0, 1, 2].flatMap((i) => (i ? [1, -1] : [0]).map((s) => [s * 0.25, i ? 0.72 : 1])).flatMap(([x, s]) => [box([x, 0.25 * s, 0], [0.1 * s, 0.2 * s, 0.05], 0, 0.01, 0.01), box([x, 0.24 * s, 0.05], [0.045 * s, 0.14 * s, 0.02], 2, 0.005, 0.01), box([x, 0.47 * s, 0], [0.14 * s, 0.03 * s, 0.06], 1, 0.01, 0.01), box([x, 0.55 * s, 0], [0.1 * s, 0.03 * s, 0.05], 1, 0.01, 0.01), cap([x, 0.6 * s, 0], [x, 0.98 * s, 0], 0.06 * s, 0.004, 0, 0.01)]).concat([box([0, 0.03, 0], [0.42, 0.03, 0.06], 1)]),
  crown: [ell([0, 0.3, 0], [0.19, 0.05, 0.07], 2, 0.01), ell([0, 0.38, 0], [0.16, 0.05, 0.065], 0, 0.01), ell([0, 0.47, 0], [0.13, 0.05, 0.06], 1, 0.01), ell([0, 0.56, 0], [0.09, 0.05, 0.05], 0, 0.01), cap([0, 0.58, 0], [0, 0.95, 0], 0.055, 0.004, 0, 0.02), box([0, 0.2, 0], [0.22, 0.04, 0.07], 1), box([0, 0.12, 0], [0.28, 0.03, 0.08], 0),
    ...mirror([cap([0.36, 0.06, 0], [0.36, 0.85, 0], 0.014, 0.008, 2, 0.005), ...[0, 1, 2].map((i) => ell([0.36, 0.5 + i * 0.12, 0], [0.09 - i * 0.022, 0.035, 0.05], 1, 0.005)), cap([0.17, 0.32, 0], [0.24, 0.5, 0], 0.025, 0.005, 2, 0.01)])],
}[kind], 44));

// Phra Phai on his white horse, seen head-on in a tall niche, 1 unit tall. parts 0 horse 1 cloth 2 gold
export const windRider = () => once('rider', () => sculpt([
  ...mirror([cap([0.055, 0.42, 0.06], [0.06, 0.05, 0.08], 0.05, 0.03, 0, 0.03), ell([0.06, 0.03, 0.09], [0.035, 0.028, 0.045], 2, 0.01), cap([0.07, 0.42, -0.2], [0.075, 0.05, -0.2], 0.055, 0.03, 0, 0.03), cap([0.03, 0.72, 0.13], [0.045, 0.79, 0.11], 0.016, 0.005, 0, 0.01),
    cap([0.09, 0.56, -0.02], [0.17, 0.42, 0.04], 0.045, 0.035, 1), cap([0.17, 0.42, 0.04], [0.16, 0.26, 0.02], 0.03, 0.022, 1), cap([0.1, 0.75, -0.02], [0.16, 0.65, 0.03], 0.03, 0.026, 0), cap([0.16, 0.65, 0.03], [0.05, 0.63, 0.13], 0.024, 0.018, 0), ell([0.13, 0.71, 0], [0.035, 0.012, 0.035], 2, 0.005)]),
  ell([0, 0.45, -0.06], [0.115, 0.105, 0.22], 0, 0.05), ell([0, 0.46, 0.1], [0.1, 0.12, 0.07], 0, 0.04), cap([0, 0.52, 0.1], [0, 0.68, 0.15], 0.075, 0.055, 0, 0.04), cap([0, 0.7, 0.14], [0, 0.55, 0.25], 0.05, 0.03, 0, 0.03), ell([0, 0.5, 0.165], [0.05, 0.018, 0.02], 2, 0.008), ell([0, 0.42, 0.172], [0.025, 0.03, 0.02], 2, 0.008),
  cap([0, 0.55, -0.04], [0, 0.72, -0.04], 0.07, 0.085, 1, 0.04), ell([0, 0.765, -0.03], [0.085, 0.016, 0.06], 2, 0.01), ell([0, 0.835, -0.02], [0.046, 0.055, 0.048], 0, 0.02), ell([0, 0.87, -0.02], [0.054, 0.014, 0.054], 2, 0.008), cap([0, 0.875, -0.02], [0, 1.0, -0.02], 0.04, 0.003, 2, 0.01),
], 60));

