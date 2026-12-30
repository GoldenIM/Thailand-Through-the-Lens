import * as THREE from 'three';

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

export function field(prims) {
  const f = (x, y, z) => {
    let d = 1e9;
    for (const q of prims) {
      const e = dist(q, x, y, z), k = q.k;
      if (e > d + k) continue;
      const h = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.min(d, e) - h * h * k * 0.25;
    }
    return d;
  };
  f.part = (x, y, z) => {
    let d = 1e9, p = 0;
    for (const q of prims) { const e = dist(q, x, y, z); if (e < d) { d = e; p = q.p; } }
    return p;
  };
  const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
  for (const q of prims) for (let i = 0; i < 3; i++) {
    const pts = q.t === 'c' ? [[q.a[i], q.r], [q.b[i], q.r2]] : [[q.a[i], q.r[i]]];
    for (const [c, r] of pts) { min[i] = Math.min(min[i], c - r); max[i] = Math.max(max[i], c + r); }
  }
  f.min = min; f.max = max;
  return f;
}

export function meshField(f, res = 70) {
  const span = Math.max(...f.max.map((v, i) => v - f.min[i])), s = span / res;
  const o = f.min.map((v) => v - 2.5 * s), n = f.max.map((v, i) => Math.ceil((v - f.min[i]) / s) + 6);
  const [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  const B = 6; // skip blocks that cannot contain the surface
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = f(o[0] + (i + B / 2) * s, o[1] + (j + B / 2) * s, o[2] + (k + B / 2) * s);
    const far = Math.abs(c) > B * s * 1.9;
    for (let kk = k; kk < Math.min(k + B, nz); kk++) for (let jj = j; jj < Math.min(j + B, ny); jj++) for (let ii = i; ii < Math.min(i + B, nx); ii++)
      D[id(ii, jj, kk)] = far ? c : f(o[0] + ii * s, o[1] + jj * s, o[2] + kk * s);
  }
  const vid = new Int32Array(D.length).fill(-1), pos = [], nor = [], parts = [], idx = [];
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
    const px = o[0] + (i + x / m) * s, py = o[1] + (j + y / m) * s, pz = o[2] + (k + z / m) * s, e = s * 0.6;
    const gx = f(px + e, py, pz) - f(px - e, py, pz), gy = f(px, py + e, pz) - f(px, py - e, pz), gz = f(px, py, pz + e) - f(px, py, pz - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    vid[id(i, j, k)] = pos.length / 3;
    pos.push(px, py, pz); nor.push(gx / l, gy / l, gz / l); parts.push(f.part ? f.part(px, py, pz) : 0);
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
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const uv = new Float32Array(pos.length / 3 * 2);
  for (let i = 0; i < uv.length / 2; i++) { uv[i * 2] = pos[i * 3] + pos[i * 3 + 2]; uv[i * 2 + 1] = pos[i * 3 + 1]; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.userData.parts = parts;
  return g;
}

export const sculpt = (prims, res) => meshField(field(prims), res);

// Share the sculpted mesh, give it its own colours.
export function tint(geo, palette) {
  const g = new THREE.BufferGeometry(), cols = palette.map((c) => new THREE.Color(c));
  for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(geo.index);
  const parts = geo.userData.parts, col = new Float32Array(parts.length * 3);
  parts.forEach((p, i) => (cols[p] || cols[0]).toArray(col, i * 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

const cache = new Map();
const once = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

// Seated Buddha: lap width 1, seat at y=0, facing +z. mudra: 'samadhi' | 'maravijaya'
export function buddhaPrims(mudra, { flame = true } = {}) {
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
    ell([0, 0.9, 0.012], [0.098, 0.128, 0.105], 0, 0.03), ell([0, 0.845, 0.05], [0.062, 0.055, 0.05], 0, 0.04),
    cap([0, 0.93, 0.108], [0, 0.885, 0.128], 0.009, 0.015, 0, 0.02),
    ell([0, 0.855, 0.105], [0.03, 0.007, 0.012], 0, 0.006),
    ...mirror([cap([0.02, 0.935, 0.108], [0.07, 0.94, 0.085], 0.006, 0.004, 0, 0.012), ell([0.042, 0.912, 0.1], [0.022, 0.008, 0.012], 0, 0.01),
      cap([0.098, 0.95, 0], [0.105, 0.79, 0.005], 0.014, 0.018, 0, 0.012)]),
    ell([0, 0.965, -0.005], [0.106, 0.085, 0.108], 1, 0.012),
    ell([0, 1.045, -0.012], [0.056, 0.05, 0.056], 1, 0.02),
    ...(flame ? [cap([0, 1.08, -0.012], [0, 1.22, -0.012], 0.03, 0.005, 2, 0.02)] : []),
    ...arms,
    // robe edge from left shoulder to right waist, and the folded sash
    cap([0.13, 0.7, 0.05], [0.02, 0.56, 0.135], 0.012, 0.012, 0, 0.018), cap([0.02, 0.56, 0.135], [-0.17, 0.4, 0.07], 0.012, 0.012, 0, 0.018),
    box([0.095, 0.55, 0.112], [0.028, 0.17, 0.012], 0, 0.02, 0.01),
  ];
}
export const buddha = (mudra, res = 110) => once(`b${mudra}${res}`, () => sculpt(buddhaPrims(mudra), res));

// Standing guardian ~4.2 m to the brow (crown added separately).
// parts: 0 skin 1 armour 2 gold 3 white 4 dark 5 red 6 cloth
export const yakshaBody = () => once('yak', () => sculpt([
  ...mirror([
    cap([0.33, 2.0, 0], [0.52, 1.15, 0.1], 0.35, 0.27, 6, 0.08), cap([0.52, 1.15, 0.1], [0.54, 0.3, 0], 0.26, 0.18, 1, 0.06),
    ell([0.56, 0.14, 0.2], [0.2, 0.15, 0.4], 4, 0.05), cap([0.56, 0.2, 0.52], [0.56, 0.36, 0.66], 0.08, 0.02, 2, 0.05),
    ell([0.53, 0.42, 0.01], [0.27, 0.07, 0.27], 2), ell([0.53, 1.08, 0.1], [0.33, 0.07, 0.32], 2), ell([0.52, 0.75, 0.05], [0.26, 0.035, 0.26], 2, 0.02),
    cap([0.5, 2.05, 0], [0.98, 1.6, -0.05], 0.13, 0.02, 2, 0.06), cap([0.42, 2.0, 0.15], [0.72, 1.35, 0.3], 0.1, 0.02, 5, 0.05),
    cap([0.62, 3.25, 0], [1.02, 3.62, -0.05], 0.17, 0.02, 2, 0.06),
    cap([0.7, 3.12, 0], [1.02, 2.5, 0.12], 0.25, 0.19, 1, 0.08), cap([1.02, 2.5, 0.12], [0.2, 2.42, 0.78], 0.19, 0.12, 1, 0.06),
    ell([0.88, 2.78, 0.06], [0.27, 0.07, 0.27], 2), ell([0.36, 2.43, 0.65], [0.13, 0.17, 0.13], 2, 0.02), ell([0.13, 2.45, 0.85], [0.16, 0.14, 0.15], 0, 0.03),
    ell([0.15, 3.84, 0.4], [0.105, 0.09, 0.07], 3, 0.015), ell([0.15, 3.84, 0.465], [0.045, 0.045, 0.03], 4, 0.004),
    cap([0.06, 3.93, 0.43], [0.32, 4.02, 0.3], 0.035, 0.02, 4, 0.01),
    cap([0.14, 3.47, 0.44], [0.19, 3.64, 0.48], 0.035, 0.008, 3, 0.006), ell([0.27, 3.66, 0.27], [0.12, 0.12, 0.13], 0, 0.05),
    cap([0.4, 3.62, 0], [0.56, 4.12, -0.08], 0.09, 0.015, 2, 0.03),
  ]),
  ell([0, 1.95, 0], [0.6, 0.4, 0.46], 6, 0.08), box([0, 1.45, 0.42], [0.17, 0.62, 0.06], 5, 0.04, 0.05), box([0, 1.45, 0.475], [0.09, 0.55, 0.03], 2, 0.01, 0.02),
  ell([0, 2.2, 0], [0.58, 0.12, 0.46], 2, 0.03), cap([0, 2.25, 0], [0, 2.7, 0], 0.44, 0.48, 1, 0.1), ell([0, 2.95, 0], [0.7, 0.45, 0.45], 1, 0.1),
  ell([0, 2.62, 0], [0.52, 0.05, 0.5], 2, 0.02), ell([0, 2.98, 0.42], [0.17, 0.2, 0.09], 2, 0.02), ell([0, 2.98, 0.5], [0.07, 0.09, 0.05], 5, 0.005),
  ell([0, 3.32, 0], [0.5, 0.1, 0.4], 2, 0.03), cap([0, 3.3, 0], [0, 3.6, 0.02], 0.24, 0.24, 0, 0.06),
  ell([0, 3.74, 0.05], [0.4, 0.4, 0.38], 0, 0.05), ell([0, 3.52, 0.16], [0.34, 0.19, 0.3], 0, 0.06),
  ell([0, 3.7, 0.47], [0.12, 0.09, 0.1], 0, 0.05), ell([0, 3.5, 0.44], [0.2, 0.055, 0.06], 5, 0.01), ell([0, 3.525, 0.475], [0.13, 0.02, 0.04], 3, 0.004),
  cap([0, 3.05, 0.88], [0, 0.35, 0.88], 0.09, 0.14, 2, 0.02), ell([0, 3.08, 0.88], [0.15, 0.13, 0.15], 2, 0.02),
  ell([0, 1.7, 0.88], [0.16, 0.05, 0.16], 5, 0.01), ell([0, 1.1, 0.88], [0.18, 0.05, 0.18], 5, 0.01), ell([0, 0.28, 0.88], [0.2, 0.24, 0.2], 2, 0.03),
], 112));

// Crouching bearer with raised arms, 1 unit tall. parts 0 skin 1 cloth 2 gold
export const bearer = (kind) => once(`bear${kind}`, () => sculpt([
  ...mirror([
    cap([0.1, 0.36, 0], [0.27, 0.27, 0.1], 0.085, 0.07, 1), cap([0.27, 0.27, 0.1], [0.22, 0.05, 0.03], 0.065, 0.05, 0), ell([0.23, 0.03, 0.08], [0.05, 0.035, 0.09], 2),
    cap([0.15, 0.64, 0], [0.32, 0.72, 0.04], 0.06, 0.05, 0), cap([0.32, 0.72, 0.04], [0.27, 0.95, 0.0], 0.048, 0.04, 0), ell([0.27, 0.97, 0], [0.07, 0.03, 0.06], 0),
    ell([0.3, 0.8, 0.03], [0.06, 0.02, 0.06], 2, 0.01),
  ]),
  ell([0, 0.36, 0], [0.16, 0.1, 0.12], 1), ell([0, 0.44, 0], [0.15, 0.025, 0.12], 2, 0.01), cap([0, 0.42, 0], [0, 0.62, 0], 0.12, 0.14, 0, 0.06), ell([0, 0.67, 0], [0.15, 0.02, 0.12], 2, 0.01),
  ell([0, 0.79, 0.04], [0.1, 0.1, 0.1], 0),
  ...(kind === 'monkey' ? [ell([0, 0.755, 0.12], [0.06, 0.045, 0.06], 0, 0.03)] : [ell([0, 0.76, 0.11], [0.075, 0.05, 0.05], 0, 0.03)]),
  ell([0, 0.86, 0.02], [0.105, 0.025, 0.105], 2, 0.01), cap([0, 0.87, 0.01], [0, 1.0, 0.01], 0.07, 0.02, 2, 0.02),
], 26));

// Standing celestial, 1 unit tall. kind: deva | kinnari (bird) | apsonsi (lion)
export const celestial = (kind, res = 44) => once(`cel${kind}${res}`, () => {
  const lower = {
    deva: [...mirror([cap([0.05, 0.42, 0], [0.055, 0.04, 0], 0.055, 0.035, 1)]), ell([0, 0.4, 0], [0.1, 0.09, 0.075], 1), cap([0, 0.4, 0.06], [0, 0.12, 0.08], 0.03, 0.02, 2)],
    kinnari: [...mirror([cap([0.05, 0.36, 0], [0.07, 0.2, 0.05], 0.06, 0.035, 1), cap([0.07, 0.2, 0.05], [0.07, 0.02, 0], 0.025, 0.02, 2), cap([0.07, 0.015, 0], [0.09, 0.012, 0.09], 0.018, 0.008, 2)]),
      ell([0, 0.38, -0.05], [0.1, 0.09, 0.14], 1), cap([0, 0.38, -0.15], [0, 0.62, -0.3], 0.06, 0.02, 1), cap([0, 0.55, -0.27], [0, 0.78, -0.24], 0.04, 0.005, 2),
      ...mirror([cap([0.08, 0.42, -0.05], [0.13, 0.36, -0.26], 0.04, 0.01, 2)])],
    apsonsi: [...mirror([cap([0.05, 0.38, 0], [0.07, 0.22, 0.06], 0.065, 0.045, 1), cap([0.07, 0.22, 0.06], [0.07, 0.04, 0], 0.045, 0.032, 1), ell([0.07, 0.025, 0.04], [0.04, 0.025, 0.06], 1)]),
      ell([0, 0.38, -0.04], [0.1, 0.09, 0.12], 1), cap([0, 0.36, -0.13], [0, 0.55, -0.27], 0.025, 0.02, 1), cap([0, 0.55, -0.27], [0, 0.7, -0.2], 0.03, 0.005, 2)],
  }[kind];
  return sculpt([...lower,
    ell([0, 0.455, 0], [0.085, 0.018, 0.065], 2, 0.01), cap([0, 0.45, 0], [0, 0.58, 0], 0.055, 0.07, 0, 0.04), ell([0, 0.62, 0], [0.085, 0.06, 0.055], 0, 0.04),
    ...mirror([cap([0.095, 0.65, 0], [0.15, 0.53, 0.02], 0.028, 0.023, 0, 0.03), cap([0.15, 0.53, 0.02], [0.03, 0.59, 0.12], 0.022, 0.016, 0, 0.02),
      cap([0.1, 0.675, 0], [0.16, 0.73, -0.01], 0.022, 0.004, 2, 0.02), cap([0.052, 0.77, 0], [0.07, 0.83, -0.01], 0.012, 0.003, 2)]),
    ell([0, 0.68, 0], [0.07, 0.014, 0.05], 2, 0.01), cap([0, 0.67, 0], [0, 0.74, 0], 0.025, 0.025, 0, 0.02), ell([0, 0.785, 0.005], [0.043, 0.055, 0.046], 0, 0.02),
    ell([0, 0.822, 0], [0.05, 0.014, 0.05], 2, 0.01), cap([0, 0.825, 0], [0, 0.9, 0], 0.04, 0.018, 2, 0.02), cap([0, 0.9, 0], [0, 1.0, 0], 0.014, 0.003, 2, 0.01),
  ], res);
});

// Indra on Erawan, elephant height ~1. parts 0 elephant 1 cloth 2 gold 3 skin
export const erawan = () => once('era', () => sculpt([
  ...mirror([cap([0.2, 0.5, 0.26], [0.2, 0.06, 0.28], 0.13, 0.11, 0), cap([0.2, 0.5, -0.3], [0.2, 0.06, -0.3], 0.13, 0.11, 0),
    ell([0.27, 0.78, 0.52], [0.17, 0.2, 0.2], 0, 0.08), cap([0.28, 0.72, 0.68], [0.34, 0.3, 0.76], 0.075, 0.035, 0), cap([0.34, 0.3, 0.76], [0.36, 0.22, 0.88], 0.035, 0.025, 0),
    cap([0.23, 0.64, 0.68], [0.24, 0.56, 0.88], 0.026, 0.008, 2, 0.01), cap([0.37, 0.64, 0.66], [0.41, 0.56, 0.84], 0.026, 0.008, 2, 0.01),
    ell([0.45, 0.76, 0.44], [0.05, 0.17, 0.13], 0, 0.03), ell([0.27, 0.97, 0.54], [0.09, 0.03, 0.1], 2, 0.02)]),
  ell([0, 0.62, -0.02], [0.32, 0.29, 0.48], 0, 0.08), ell([0, 0.86, 0.56], [0.18, 0.21, 0.2], 0, 0.08), cap([0, 0.8, 0.74], [0, 0.34, 0.86], 0.08, 0.04, 0), cap([0, 0.34, 0.86], [0, 0.26, 0.99], 0.04, 0.026, 0),
  ...mirror([cap([0.07, 0.72, 0.74], [0.08, 0.62, 0.96], 0.028, 0.008, 2, 0.01)]),
  ell([0, 1.07, 0.58], [0.1, 0.035, 0.1], 2, 0.02), box([0, 0.78, -0.06], [0.33, 0.16, 0.22], 1, 0.03, 0.1), box([0, 0.93, -0.06], [0.2, 0.05, 0.18], 2, 0.02, 0.03),
  ...mirror([cap([0.08, 1.02, -0.06], [0.26, 0.96, 0.08], 0.07, 0.05, 1), cap([0.26, 0.96, 0.08], [0.27, 0.74, 0.06], 0.045, 0.035, 3), cap([0.12, 1.34, -0.06], [0.24, 1.2, 0.04], 0.04, 0.034, 3), cap([0.24, 1.2, 0.04], [0.16, 1.24, 0.2], 0.032, 0.025, 3)]),
  cap([0, 1.02, -0.06], [0, 1.3, -0.06], 0.09, 0.115, 1, 0.05), ell([0, 1.36, -0.06], [0.13, 0.025, 0.09], 2, 0.01), ell([0, 1.5, -0.05], [0.075, 0.095, 0.08], 3, 0.03),
  ell([0, 1.57, -0.06], [0.09, 0.025, 0.09], 2, 0.01), cap([0, 1.58, -0.06], [0, 1.88, -0.06], 0.07, 0.006, 2, 0.02),
], 72));

// Khmer-style seated lion, 1 unit tall.
export const lion = () => once('lion', () => sculpt([
  ...mirror([cap([0.13, 0.52, 0.14], [0.14, 0.05, 0.2], 0.075, 0.055), ell([0.14, 0.035, 0.25], [0.07, 0.04, 0.1]), ell([0.16, 0.2, -0.16], [0.09, 0.17, 0.17]), ell([0.18, 0.035, 0.0], [0.06, 0.04, 0.13]),
    ell([0.11, 0.94, 0.08], [0.03, 0.05, 0.02]), ell([0.065, 0.81, 0.27], [0.03, 0.028, 0.02], 0, 0.01)]),
  cap([0, 0.24, -0.14], [0, 0.56, 0.06], 0.17, 0.18, 0, 0.08), ell([0, 0.6, 0.12], [0.17, 0.16, 0.13], 0, 0.06), ell([0, 0.8, 0.1], [0.17, 0.17, 0.16], 0, 0.05), ell([0, 0.75, 0.25], [0.11, 0.08, 0.09], 0, 0.04),
  ell([0, 0.715, 0.31], [0.08, 0.015, 0.04], 1, 0.005), cap([0, 0.2, -0.3], [0, 0.62, -0.3], 0.035, 0.03, 0, 0.03),
  ...[0, 1, 2, 3].map((i) => ell([0, 0.52 + i * 0.09, 0.02], [0.2 - i * 0.012, 0.022, 0.19], 0, 0.02)),
], 40));

// Chinese ballast-stone attendant, 1 unit tall.
export const stoneOfficial = () => once('stone', () => sculpt([
  cap([0, 0.08, 0], [0, 0.62, 0], 0.17, 0.12, 0, 0.05), ell([0, 0.04, 0], [0.2, 0.05, 0.16]), ell([0, 0.66, 0], [0.16, 0.08, 0.1]), ell([0, 0.84, 0.01], [0.075, 0.095, 0.08], 0, 0.03),
  box([0, 0.94, 0], [0.085, 0.045, 0.075], 0, 0.02), cap([-0.17, 0.94, -0.02], [0.17, 0.94, -0.02], 0.012, 0.012, 0, 0.01), cap([0, 0.77, 0.08], [0, 0.6, 0.12], 0.035, 0.008, 0, 0.02),
  ...mirror([cap([0.14, 0.66, 0], [0.19, 0.5, 0.05], 0.055, 0.06), cap([0.19, 0.5, 0.05], [0.03, 0.52, 0.16], 0.06, 0.05)]), box([0, 0.6, 0.19], [0.02, 0.13, 0.01], 0, 0.01, 0.01),
], 36));
