import * as THREE from 'three';
import * as K from './kit.js';
import * as P from './parts.js';
import { FRAMES } from '../core/atlas.js';
import { WEST } from './riverside.js';

const R3 = K.redent(3, 0.075), R2 = K.redent(2, 0.11), OCT = K.poly(8);

// Terrace with a recessed band where bearers hold up the lip.
function terrace(b, r, y0, y1, kind, gap) {
  const h = y1 - y0;
  b.prism(R3, [...K.moulding(r, y0, h * 0.46, 0.35), [r - 0.6, y0 + h * 0.46], [r - 0.6, y0 + h * 0.86], [r + 0.15, y0 + h * 0.89], [r + 0.3, y0 + h * 0.95], [r + 0.3, y1]], 'porcelain');
  P.bearers(b, kind, r - 0.18, y0 + h * 0.46, h * 0.415, r * 0.77, gap, 1.45, kind + 'White');
}
function parapet(b, r, y, gap) {
  const f = r * 0.78;
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * Math.PI / 2, 1, () => {
    for (const s of [1, -1]) K.balustrade(b, s * gap, r, s * f, r, y, 'porcelainFine');
    for (const s of [1, -1]) K.balustrade(b, s * f, r, s * r * 0.93, r * 0.93, y, 'porcelainFine');
    for (const s of [1, -1]) if (s > 0) K.balustrade(b, r * 0.93, r * 0.93, r, f, y, 'porcelainFine');
    K.balustrade(b, -r * 0.93, r * 0.93, -r, f, y, 'porcelainFine');
  });
}
function niche(b, w, h, dep, fill) { // porch facing +z with gable
  for (const s of [1, -1]) { b.box(0.6, h, dep, 'porcelainFine', s * (w / 2 - 0.3), 0, dep / 2); b.prism(K.redent(1, 0.2), [[0.42, 0], [0.32, 0.3], [0.32, h - 0.4], [0.46, h]], 'porcelainFine', { x: s * (w / 2), z: dep, collide: false }); }
  b.box(w - 1.2, h, 0.1, 'redwall', 0, 0, 0.05, { collide: false }); b.box(w + 0.6, 0.5, dep + 0.5, 'porcelainFine', 0, h, dep / 2);
  for (let i = 0; i < 3; i++) { const q = w * (0.58 - i * 0.15), t = new THREE.Shape(); t.moveTo(-q, 0); t.quadraticCurveTo(-q * 0.5, q * 0.3, 0, q * 1.15); t.quadraticCurveTo(q * 0.5, q * 0.3, q, 0); b.add(new THREE.ExtrudeGeometry(t, { depth: 0.5, bevelEnabled: false }), i % 2 ? 'porcelainDark' : 'porcelainFine', { y: h + 0.5 + i * 0.7, z: dep - 0.35 - i * 0.55, collide: i === 0 }); }
  fill();
}
function tower(b, r, H, tiers) { // prang body with jackfruit-leaf antefixes on each tier
  b.prism(R3, K.prangProfile(r, H, tiers), 'porcelainDark');
  const leaf = tower.leaf ||= (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.quadraticCurveTo(-0.55, 0.9, 0, 1.5); s.quadraticCurveTo(0.55, 0.9, 0.5, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false }); })();
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers, q = r * (0.98 - 0.12 * t - 0.62 * Math.pow(t, 3.2)), h = H / tiers;
    for (let k = 0; k < 4; k++) b.at(0, H * t + h * 0.12, 0, k * Math.PI / 2, 1, () => {
      for (const [x, z, s] of [[0, q, 0.95], [-q * 0.42, q, 0.7], [q * 0.42, q, 0.7], [q * 0.83, q * 0.83, 0.6]]) b.instance('leafp', leaf, 'porcelainFine', { x, z: z - 0.05, ry: x > q * 0.8 ? Math.PI / 4 : 0, s: [s * h * 0.42, s * h * 0.52, h * 0.5] });
    });
  }
}

function centralPrang(b) {
  b.box(66, 0.9, 66, 'marble', 0, 0, 0);
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * Math.PI / 2, 1, () => {
    K.stairs(b, 0, 0, 34.6, 0, 5, 0.9, 1.6, 'marble');
    for (const s of [1, -1]) K.balustrade(b, s * 2.8, 32.7, s * 32.7, 32.7, 0.9, 'white');
    K.stairs(b, 0, 0.9, 22.6, 0, 2.6, 4.8, 4.5, 'porcelainFine', 'porcelainFine');
    K.stairs(b, 0, 5.7, 16.6, 0, 2.2, 5.3, 3.7, 'porcelainFine', 'porcelainFine');
    b.box(1.9, 5.2, 1.4, 'porcelainFine', 0, 11, 9.9); // closed upper stair
    for (const s of [1, -1]) { P.stoneMan(b, s * 4.4, 0.9, 20.6, 0, 1.7); P.stoneMan(b, s * 4.8, 0.9, 30, 0, 1.6); }
  });
  terrace(b, 18, 0.9, 5.7, 'yak', 2); parapet(b, 17.7, 5.7, 1.7);
  terrace(b, 12.6, 5.7, 11, 'yak', 1.8); parapet(b, 12.3, 11, 1.5);
  terrace(b, 9.6, 11, 16.2, 'monkey', 1.5);
  b.prism(R3, [...K.moulding(7.9, 16.2, 2.4, 0.4), ...K.moulding(6.9, 18.6, 2.3, 0.36), ...K.moulding(6, 20.9, 2.1, 0.32), [5, 23], [4.6, 31], [5, 31.6], [5.5, 32.4], [5.5, 33], [4.8, 33.6], [4.5, 34]], 'porcelain');
  P.bearers(b, 'monkey', 5.6, 23, 1.2, 4.3, 2.6, 0.85, 'monkeyWhite');
  for (let k = 0; k < 4; k++) b.at(0, 23, 0, k * Math.PI / 2, 1, () => {
    b.at(0, 0, 4.4, 0, 1, () => {
      b.box(5, 1.2, 3, 'porcelainFine', 0, 0, 1.4);
      b.at(0, 1.2, 0, 0, 1, () => niche(b, 4.6, 4.8, 2.4, () => { P.indra(b, 0, 0, 1.5, 0, 2.3); b.scan('wa_indra', 0, 2.3, 1.6, 4.4, 5, 2.6, { max: 75 }); }));
      b.at(0, 8.4, 0.4, 0, 1, () => { b.prism(R2, K.moulding(1.1, 0, 1.2, 0.2), 'porcelainFine'); b.at(0, 1.2, 0, 0, 1, () => b.prism(R2, K.prangProfile(0.95, 4.2, 5), 'porcelainDark')); K.trident(b, 0, 5.6, 0, 0.35); });
    });
  });
  b.at(0, 34, 0, 0, 1, () => { tower(b, 4.4, 26, 7); K.trident(b, 0, 26.6, 0, 1.2); b.lathe(K.crownProfile(0.5, 1.6), 'goldPlain', { y: 31, seg: 12, collide: false }); });
  b.scan('wa_prang', 0, 34, 0, 17, 66, 17, { max: 170 });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * Math.PI / 2, 1, () => { for (const s of [1, -1]) {
    b.scan('wa_bearers', s * 6, 9.2, 12.6, 8, 2.8, 1.2, { max: 22 }); b.scan('wa_bearers', s * 8.4, 4.1, 18, 11, 2.4, 1.2, { max: 22 });
    b.scan('wa_tiles', s * 8.4, 1.95, 18.3, 11, 2.0, 0.6, { max: 13 }); b.scan('wa_tiles', s * 6, 6.9, 12.9, 8, 2.2, 0.6, { max: 13 });
  } });
}

function satellite(b, x, z) {
  b.at(x, 0.9, z, 0, 1, () => {
    b.prism(OCT, [[4.6, 0], [4.6, 0.7], [4.2, 0.8], [4.2, 2.4], [4.5, 2.6], [4.5, 2.9]], 'porcelain');
    b.prism(R2, [...K.moulding(3.4, 2.9, 1.7, 0.3), [2.8, 4.6], [2.8, 5.6], [3.1, 5.8], ...K.moulding(2.7, 5.8, 1.5, 0.28), ...K.moulding(2.3, 7.3, 1.3, 0.25), [1.95, 8.6], [1.9, 12], [2.3, 12.5], [2.3, 12.9]], 'porcelain');
    P.bearers(b, 'yak', 2.95, 4.6, 1.05, 2.2, 0.1, 0.95, 'yakWhite');
    for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * Math.PI / 2, 1, () => {
      b.box(1.2, 1.35, 0.12, 'redwall', 0, 0.9, 4.18, { collide: false }); P.paintedFigure(b, 'kinnari', 0, 0.85, 4.32, 0, 1.4);
      b.at(0, 8.6, 1.7, 0, 1, () => niche(b, 1.9, 2.4, 0.9, () => P.windRider(b, 0, 0, 0.62, 0, 2.05)));
    });
    b.at(0, 12.9, 0, 0, 1, () => { tower(b, 2.05, 12, 7); K.trident(b, 0, 12.4, 0, 0.6); });
    b.scan('wa_minor', 0, 14, 0, 7.5, 28, 7.5, { max: 75 });
  });
}
function mondop(b, k) {
  b.at(0, 0, 0, k * Math.PI / 2, 1, () => b.at(0, 0.9, 28, 0, 1, () => {
    b.prism(R2, [...K.moulding(2.5, 0, 1.5, 0.25), [2.1, 1.5], [2.1, 2.6], [2.5, 2.8], [2.5, 3.1]], 'porcelain');
    // demons carry the north and south mondops, white-faced celestials the east and west ones
    if (k % 2) P.bearers(b, 'deva', 2.25, 1.5, 1.15, 1.9, 0, 0.95, 'devaWhite'); else P.bearers(b, 'yak', 2.25, 1.5, 1.15, 1.9, 0, 0.95, 'yakWhite');
    // closed chamber: a stepped tiled body with a tall green lattice window on every porch (photos 07-01 to 07-04). The images inside are not open to view.
    b.prism(R2, [[1.95, 3.1], [1.8, 3.35], [1.74, 3.7], [1.74, 7.3], [1.86, 7.6], [2.0, 7.9]], 'porcelainFine');
    for (let i = 0; i < 4; i++) { const out = i % 2 ? 2.3 : 2.08; b.at(0, 0, 0, i * Math.PI / 2, 1, () => {
      b.box(1.7, 4.8, out, 'porcelainFine', 0, 3.1, out / 2); b.box(1.95, 0.3, out + 0.12, 'porcelain', 0, 3.1, (out + 0.12) / 2); b.box(1.95, 0.34, out + 0.12, 'porcelain', 0, 7.56, (out + 0.12) / 2);
      for (const s of [1, -1]) b.box(0.3, 4.2, 0.16, 'porcelain', s * 0.72, 3.38, out + 0.05, { collide: false });
      b.box(0.86, 3.5, 0.06, 'doorGreen', 0, 3.75, out + 0.02, { collide: false }); for (const s of [1, -1]) b.box(0.07, 3.6, 0.12, 'white', s * 0.46, 3.7, out + 0.04, { collide: false }); for (const y of [3.66, 7.24]) b.box(1, 0.08, 0.12, 'white', 0, y, out + 0.04, { collide: false });
      for (let j = 0; j < 13; j++) b.box(0.86, 0.035, 0.05, 'lattice', 0, 3.86 + j * 0.27, out + 0.06, { collide: false }); for (let j = -1; j <= 1; j++) b.box(0.035, 3.5, 0.05, 'lattice', j * 0.22, 3.75, out + 0.06, { collide: false });
    }); }
    b.prism(R2, [[2.3, 7.9], [2.6, 8.1], [2.6, 8.5]], 'porcelainFine');
    b.at(0, 8.5, 0, 0, 1, () => { for (const ry of [0, Math.PI / 2]) b.at(0, 0, 0, ry, 1, () => K.thaiRoof(b, { parts: [{ L: 5.8, W: 1.7, H: 1.8, y: 0 }], field: 'roofYellow', border: 'roofGreen', layers: 1, scale: 0.45, trim: 'porcelainFine', pediment: 'porcelainFine' })); });
    b.prism(R2, K.mondopSpire(1.7, 7.5, 5), 'porcelainDark', { y: 9.3 });
    b.scan('wa_mondop', 0, 8, 0, 5.6, 16.6, 5.6, { max: 45 });
  }));
}

function gate(b, x, z) { // crown-spired gate, passage along world x
  b.at(x, 0, z, Math.PI / 2, 1, () => {
    b.box(9, 0.4, 8, 'marble', 0, 0, 0);
    for (const s of [1, -1]) for (const t of [1, -1]) { b.prism(R2, [...K.moulding(1.15, 0.4, 1.2, 0.2), [1, 1.6], [0.95, 5.4], [1.25, 5.9], [1.25, 6.2]], 'white', { x: s * 2.7, z: t * 2.4 }); }
    b.box(8, 0.6, 7.4, 'white', 0, 6.1, 0);
    for (const s of [1, -1]) { b.box(2.2, 5.8, 5.4, 'white', s * 2.75, 0.4, 0); for (const t of [1, -1]) { b.box(0.3, 4.6, 0.3, 'doorGreen', s * 1.6, 0.4, t * 2.75, { collide: false }); b.box(0.5, 1.9, 0.1, 'doorGreen', s * 2.75, 2, t * 3.42, { collide: false }); } }
    for (const t of [1, -1]) b.box(3.5, 1.2, 0.3, 'doorGreen', 0, 4.9, t * 2.75, { collide: false }); b.box(3.4, 1.2, 5.2, 'white', 0, 5, 0);
    b.at(0, 6.7, 0, 0, 1, () => {
      const r = { field: 'roofOrange', border: 'roofOrange', layers: 2, scale: 0.6, trim: 'porcelainFine', pediment: 'porcelain' };
      K.thaiRoof(b, { ...r, parts: [{ L: 6.4, W: 3.1, H: 3.6, y: 0.5 }, { L: 8.6, W: 3.1, H: 3, y: 0 }] });
      b.at(0, 0, 0, Math.PI / 2, 1, () => K.thaiRoof(b, { ...r, parts: [{ L: 7, W: 2.8, H: 3.4, y: 0.5 }, { L: 9.4, W: 2.8, H: 2.8, y: 0 }] }));
      b.prism(R2, K.moulding(1.7, 2.6, 1.4, 0.25), 'porcelainFine'); b.prism(R2, K.crownProfile(1.7, 9.5), 'porcelain', { y: 4 });
    });
    b.scan('wa_gate', 0, 10.5, 0, 9, 20, 8, { max: 60 });
  });
}

// One hipped roof: concave slopes, corners turned up, a closed underside and a red board under the eave. Half sizes at the eave (w, l) and at the top (tw, tl).
function hipped(b, w, l, y, tw, tl, h) {
  const NU = 10, NV = 5, lift = (s, t) => 0.3 * Math.abs(s) ** 5 * (1 - t) ** 2, at = (k, s, t, drop = 0) => { // side k, s -1..1 along it, t 0 eave..1 top
    const X = w + (tw - w) * t, Z = l + (tl - l) * t, q = k % 2 ? [X, -s * Z] : [s * X, Z], m = k > 1 ? -1 : 1; return [q[0] * m, y + h * t ** 1.3 + lift(s, t) - drop, q[1] * m]; };
  const skin = (f, mat, o) => { const pos = [], uv = []; f((a, c, d, e, ua, uc, ud, ue) => { pos.push(...a, ...c, ...d, ...a, ...d, ...e); uv.push(...ua, ...uc, ...ud, ...ua, ...ud, ...ue); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); b.add(g, mat, o); };
  const S = (i) => i / NU * 2 - 1;
  skin((q) => { for (let k = 0; k < 4; k++) { const W = k % 2 ? l : w, T = k % 2 ? tl : tw, u = (s, t) => [s * (W + (T - W) * t), t * Math.hypot(h, w - tw)]; for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const [s0, s1, t0, t1] = [S(i), S(i + 1), j / NV, (j + 1) / NV]; q(at(k, s0, t0), at(k, s1, t0), at(k, s1, t1), at(k, s0, t1), u(s0, t0), u(s1, t0), u(s1, t1), u(s0, t1)); } } }, 'ribbed', { collide: true });
  for (const [d0, d1, mat] of [[0, 0.16, 'white'], [0.16, 0.34, 'redwall']]) skin((q) => { for (let k = 0; k < 4; k++) for (let i = 0; i < NU; i++) q(at(k, S(i), 0, d1), at(k, S(i + 1), 0, d1), at(k, S(i + 1), 0, d0), at(k, S(i), 0, d0), [0, 0], [1, 0], [1, 1], [0, 1]); }, mat, {});
  skin((q) => { for (let i = 0; i < NU; i++) q(at(0, S(i), 0, 0.34), at(2, -S(i), 0, 0.34), at(2, -S(i + 1), 0, 0.34), at(0, S(i + 1), 0, 0.34), [i, 0], [i, 4], [i + 1, 4], [i + 1, 0]); }, 'redwall', { collide: true }); // underside
  for (let k = 0; k < 4; k++) { // white hip ridges ending in a small curl
    const P = [0, 0.25, 0.5, 0.75, 1].map((t) => { const p = at(k, 1, t); return new THREE.Vector3(p[0], p[1] + 0.05, p[2]); }), e = P[0].clone().sub(P[1]).setY(0).normalize(); P.unshift(P[0].clone().addScaledVector(e, 0.12).add(new THREE.Vector3(0, 0.28, 0)));
    b.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 14, 0.11, 6), 'white'); b.add(new THREE.SphereGeometry(0.15, 8, 6), 'white', { x: P[0].x, y: P[0].y, z: P[0].z });
  }
}
// Riverside landing pavilion: white piers under three stepped roofs of ribbed tile, the ridge set with a porcelain crest (photos 03-02, 03-03). Sizes are read off the photos.
function chineseSala(b, x, z) {
  b.at(x, 0, z, 0, 1, () => {
    b.box(6.4, 0.3, 7.6, 'greenGranite', 0, 0, 0);
    for (const s of [1, -1]) for (const t of [-1.5, -0.5, 0.5, 1.5]) { b.prism(K.SQUARE, [[0.27, 0.3], [0.27, 0.5], [0.23, 0.55], [0.2, 3.05], [0.26, 3.1], [0.26, 3.25]], 'white', { x: s * 2.7, z: t * 2.2 }); }
    for (const t of [1, -1]) b.prism(K.SQUARE, [[0.27, 0.3], [0.27, 0.5], [0.23, 0.55], [0.2, 3.05], [0.26, 3.1], [0.26, 3.25]], 'white', { x: 0, z: t * 3.3 });
    b.box(5.9, 0.32, 7.1, 'white', 0, 3.2, 0, { collide: false });
    hipped(b, 4, 4.7, 3.5, 2.7, 3.4, 0.85); b.box(5.2, 0.5, 6.6, 'white', 0, 4.1, 0, { collide: false });
    hipped(b, 3.2, 3.9, 4.75, 1.45, 2.1, 1.05); b.box(2.7, 0.75, 4, 'white', 0, 5.5, 0, { collide: false });
    hipped(b, 1.9, 2.6, 6.4, 0.16, 0.95, 1.25);
    const s = new THREE.Shape(); s.moveTo(-1.25, 0); for (const [cx, cy, X, Y] of [[-1.35, 0.4, -1.0, 0.42], [-0.95, 0.75, -0.6, 0.62], [-0.55, 0.95, -0.22, 0.9], [-0.2, 1.15, 0, 1.3], [0.2, 1.15, 0.22, 0.9], [0.55, 0.95, 0.6, 0.62], [0.95, 0.75, 1.0, 0.42], [1.35, 0.4, 1.25, 0]]) s.quadraticCurveTo(cx, cy, X, Y);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.24, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1, curveSegments: 3 }); g.translate(0, 0, -0.12); b.add(g, 'porcelainFine', { y: 7.5, ry: Math.PI / 2 }); b.lathe([[0.1, 0], [0.16, 0.12], [0.1, 0.26], [0.02, 0.5]], 'white', { y: 8.78, seg: 8, collide: false });
  });
}

export function* buildWatArun(engine) {
  const b = new K.Builder();
  b.loc = 'arun'; b.spawn = { pos: [82, 0, 0], yaw: Math.PI / 2, pitch: 0.22 };
  b.bounds = { walk: [-101, 122, -127, 48], fly: [-160, 150, -180, 110, 118] };
  b.shadowCenter = new THREE.Vector3(-4, 0, -38); b.shadowRadius = 122;
  // ground up to the real river bank, with a balustrade and a pier
  const bank = WEST.map(([x, z]) => new THREE.Vector3(x, 0, z).applyMatrix4(FRAMES.arun.inv)).filter((p) => p.z > -190 && p.z < 120 && p.x > 0).map((p) => [p.x, p.z]), edge = (z) => { for (let i = 0; i < bank.length - 1; i++) if (bank[i][1] <= z && bank[i + 1][1] > z) return bank[i][0] + (bank[i + 1][0] - bank[i][0]) * (z - bank[i][1]) / (bank[i + 1][1] - bank[i][1]); return bank.at(-1)[0]; };
  const line = [[edge(-130), -130], ...bank.filter((p) => p[1] > -130 && p[1] < 51), [edge(51), 51]], ground = (P, y, mat, solid) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: 1, bevelEnabled: false }); g.rotateX(-Math.PI / 2); b.add(g, mat, { y: y - 1, collide: solid }); };
  ground([[-105, -130], ...line, [-105, 51]], 0, 'paving', true);
  yield; for (const [x0, x1, z0, z1] of [[-10, 40, -116, -78], [-10, 38, -70, -45], [36, 66, -44, -30], [-100, -40, 6, 46], [-30, 34, 39, 48], [44, 70, 24, 46]]) { b.box(x1 - x0, 0.16, z1 - z0, 'grass', (x0 + x1) / 2, 0, (z0 + z1) / 2); b.box(x1 - x0 + 0.5, 0.12, z1 - z0 + 0.5, 'ivory', (x0 + x1) / 2, 0, (z0 + z1) / 2, { collide: false }); }
  const PX = edge(0), SALA = [-92, -66, -40, -16, 18, 38], open = [[-4, 4], ...SALA.map((z) => [z - 1.6, z + 1.6])].sort((p, q) => p[0] - q[0]);
  yield; for (let i = 0; i < line.length - 1; i++) { // the bank is railed except where a landing leads out
    const [ax, az] = line[i], [bx, bz] = line[i + 1], X = (z) => ax + (bx - ax) * (z - az) / (bz - az) - 0.8; let z = az; const run = (z0, z1) => { if (z1 - z0 < 0.4) return; const n = Math.max(1, Math.round((z1 - z0) / 9)); for (let k = 0; k < n; k++) { const p = z0 + (z1 - z0) * k / n, q = z0 + (z1 - z0) * (k + 1) / n; K.balustrade(b, X(p), p, X(q), q, 0, 'white'); } b.at((X(z0) + X(z1)) / 2 + 0.2, 0, (z0 + z1) / 2, Math.atan2(-(z1 - z0), X(z1) - X(z0)), 1, () => b.wall(Math.hypot(z1 - z0, X(z1) - X(z0)), 1.5, 0.6, 0, 0, 0)); };
    for (const [p, q] of open) if (q > az && p < bz) { run(z, Math.min(bz, Math.max(z, p))); z = Math.max(z, q); } run(Math.min(z, bz), bz);
  }
  // main pier: a gangway to a roofed pontoon where the cross-river ferry calls
  const rail = (x0, z0, x1, z1, y) => { K.balustrade(b, x0, z0, x1, z1, y, 'white'); const l = Math.hypot(x1 - x0, z1 - z0); b.wall(Math.abs(x1 - x0) > 0.1 ? l : 0.4, 1.6, Math.abs(x1 - x0) > 0.1 ? 0.4 : l, (x0 + x1) / 2, y, (z0 + z1) / 2); };
  yield; b.box(10, 0.5, 8, 'wood', PX + 3, -0.46, 0); b.box(7, 0.9, 18, 'wood', PX + 10.5, -1.1, 0); b.box(7.3, 0.35, 18.3, 'stone', PX + 10.5, -1.5, 0, { collide: false });
  for (const s of [1, -1]) { rail(PX - 0.4, s * 3.8, PX + 7, s * 3.8, 0); rail(PX + 7.2, s * 3.9, PX + 7.2, s * 8.8, -0.2); rail(PX + 7.2, s * 8.8, PX + 13.8, s * 8.8, -0.2); rail(PX + 13.8, s * 2.4, PX + 13.8, s * 8.8, -0.2); for (const x of [1, 6]) b.lathe([[0.22, -4], [0.22, 2.6], [0, 2.9]], 'redwall', { x: PX + x, z: s * 4.4, seg: 8, collide: false }); for (const x of [7.6, 13.4]) for (const z of [8.3, 3.4]) b.lathe([[0.16, -0.2], [0.16, 3.1]], 'white', { x: PX + x, z: s * z, seg: 10, collide: true }); b.box(0.5, 0.45, 5, 'wood', PX + 8.2, -0.2, s * 6.2); }
  b.wall(0.4, 1.6, 5, PX + 13.8, -0.2, 0); b.box(7, 0.18, 18.6, 'ivory', PX + 10.5, 2.9, 0, { collide: false }); b.at(PX + 10.5, 3.08, 0, 0, 1, () => K.thaiRoof(b, { parts: [{ L: 19, W: 4, H: 1.7, y: 0 }], field: 'roofGreen', border: 'roofGreen', layers: 1, scale: 0.35, pediment: 'white' }));
  // each riverside pavilion opens onto its own stone landing with steps to the water
  for (const z of SALA) { yield; const x = edge(z) - 1.4; b.box(5.4, 0.4, 3.2, 'greenGranite', x + 2.7, -0.37, z); for (let i = 0; i < 4; i++) b.box(0.4, 0.5, 3.2, 'greenGranite', x + 5.6 + i * 0.4, -0.75 - i * 0.25, z); b.box(2.2, 0.35, 3.2, 'greenGranite', x + 8.1, -1.6, z); for (const q of [1.2, 4.6, 8.4]) for (const s of [1, -1]) b.box(0.4, 4, 0.4, 'stone', x + q, -4.4 - (q > 8 ? 1 : 0), z + s * 1.2, { collide: false }); for (const s of [1, -1]) { rail(x + 0.6, z + s * 1.7, x + 5.4, z + s * 1.7, 0); b.wall(4, 3.2, 0.3, x + 7.3, -1.6, z + s * 1.6); } b.wall(0.3, 3.2, 3.2, x + 9.2, -1.6, z); }

  yield; centralPrang(b);
  for (const s of [1, -1]) for (const t of [1, -1]) { yield; satellite(b, s * 25, t * 25); }
  for (let k = 0; k < 4; k++) { yield; mondop(b, k); }

  // the small ubosot and vihara of the Ayutthaya-period temple, facing the river
  yield; for (const s of [-1, 1]) b.at(45, 0, s * 15, Math.PI / 2, 1, () => {
    P.hall(b, { hw: 3.2, hl: 5, ph: 0.8, wh: 4.2, porch: 2.2, aisle: 0.6, colR: 0.28, roofH: 4.6, sideDoors: false, interior: false, windows: 3, door: [1.5, 2.7], field: 'roofOrange', border: 'roofBlue', layers: 2, winSpire: false, spacing: 3, col: 'white' });
    b.scan(s < 0 ? 'wa_botnoi' : 'wa_vihara', 0, 5, 0, 9, 10, 16, { max: 42 });
  });
  yield; for (const z of SALA) chineseSala(b, edge(z) - 6, z);

  // ubosot inside its cloister
  const cx = -63, cz = -97; // offset from the prang as on the map
  yield; b.at(cx, 0, cz, Math.PI / 2, 1, () => {
    P.hall(b, { name: 'พระอุโบสถ', hw: 7, hl: 13.5, ph: 1.5, wh: 8.2, porch: 3.4, aisle: 2.6, wall: 'porcelainFine', col: 'porcelainFine', roofH: 9.5, field: 'roofYellow', border: 'roofGreen', figure: 'deva', centre: false, windows: 6 });
    b.at(0, 1.5, 13.6, 0, 1, () => { // bussabok shrine between the front doors
      b.prism(R2, K.moulding(1.25, 0, 1.7, 0.2), 'porcelain'); for (const s of [1, -1]) for (const t of [0, 1]) b.box(0.18, 2.9, 0.18, 'goldFine', s * 0.95, 1.7, t * 1.7 - 0.75, { collide: false });
      b.prism(R2, K.mondopSpire(1.25, 4.2, 4), 'goldFine', { y: 4.6 }); P.goldFigure(b, 'deva', 0, 1.7, 0.1, 0, 2.7);
    });
    // principal image
    b.at(0, 1.5, -8.4, 0, 1, () => {
      b.prism(R2, [...K.moulding(3, 0, 1.2, 0.3), ...K.moulding(2.4, 1.2, 0.9, 0.25), ...K.moulding(1.9, 2.1, 0.7, 0.2)], 'gold'); P.goldBuddha(b, 'maravijaya', 0, 2.8, 0, 0, 2.7);
      for (const s of [1, -1]) { P.goldFigure(b, 'deva', s * 2.12, 2.1, 2.1, 0, 1.3); b.box(1.2, 0.8, 0.8, 'redwall', s * 4.4, 0, 1.6); b.lathe([[0.2, 0.8], [0.32, 1.1], [0.14, 1.5], [0.02, 2.2]], 'goldPlain', { x: s * 4.4, z: 1.6, seg: 12, collide: false }); }
      b.box(2.6, 0.7, 0.8, 'redwall', 0, 0, 3.7);
      b.scan('wa_buddha', 0, 4.4, 0, 3, 3.4, 2.4, { max: 24 });
      b.light(0, 5.2, 5.5, '#ffd9a0', 60, 22);
    });
    b.light(0, 6.5, 4.5, '#ffdcae', 55, 24);
    // painted walls as in the other ordination hall; which scene hangs where is our estimate
    const top = 7.6, win = [-2.25, 2.25]; for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const c = (i - 1) * 9, w = i === 1 ? 9 : 8.3, z = i === 1 ? c : c - (i - 1) * 0.35, off = (z - c) * s; P.wallPainting(b, 'hallMural', [i === 1 ? 2 : 1, false], s * 6.288, 1.5, z, -s * Math.PI / 2, w, top, win.map((q) => [q - off, 1.3, 1.3, 2.5]), { W: 9, H: top, x0: -4.5 - off }); }
    P.wallPainting(b, 'hallMural', [2, false], 0, 1.5, -12.788, 0, 12.6, top, [], { W: 9, H: top, x0: -4.5 }); P.wallPainting(b, 'hallMural', [2, false], 0, 1.5, 12.788, Math.PI, 12.6, top, [-3.64, 3.64].map((x) => [x, 0, 2, 4.3]), { W: 9, H: top, x0: -4.5 });
    b.scan('wa_ubosot', 0, 10, 0, 21, 20, 35, { max: 75 });
  });
  const X0 = cx - 33, X1 = cx + 33, Z0 = cz - 26, Z1 = cz + 26, run = (x, z, ry, len) => P.gallery(b, x, z, ry, len, { buddhas: true, field: 'roofGreen', border: 'roofOrange' });
  yield; run(X0, cz, Math.PI, Z1 - Z0); run((X0 + X1) / 2, Z0, Math.PI / 2, X1 - X0 + 5); run((X0 + X1) / 2, Z1, -Math.PI / 2, X1 - X0 + 5);
  const half = (Z1 - Z0) / 2 - 4.5; run(X1, Z0 + half / 2, 0, half); run(X1, Z1 - half / 2, 0, half);
  yield; gate(b, X1 + 1.5, cz);
  yield; P.yaksha(b, { x: X1 + 9, z: cz - 5.4, ry: Math.PI / 2, skin: '#f2efe6', armour: '#cdbf9f', cloth: '#5c7fa3', crown: 'royal', heads: 3, id: 'wa_yak' }); // Sahatsadecha
  yield; P.yaksha(b, { x: X1 + 9, z: cz + 5.4, ry: Math.PI / 2, skin: '#2c7a4c', armour: '#4b8a63', cloth: '#a03d2e', crown: 'royal', heads: 2, id: 'wa_yak' }); // Thotsakan, on the south side
  yield; for (const [x, z] of [[X0 + 7, Z0 + 7], [X0 + 7, Z1 - 7], [X1 - 7, Z0 + 7], [X1 - 7, Z1 - 7]]) { b.prism(OCT, [[1.3, 0], [1.3, 0.8], [1, 1]], 'stone', { x, z }); for (let i = 0; i < 6; i++) b.prism(OCT, [[0.85 - i * 0.08, 0], [0.8 - i * 0.08, 0.8], [1.15 - i * 0.09, 0.9], [0.7 - i * 0.08, 1.15]], 'stone', { x, z, y: 1 + i * 1.12 }); }
  yield; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, x = cx + Math.cos(a) * 25, z = cz + Math.sin(a) * 16.4; b.prism(R2, [...K.moulding(0.8, 0, 1, 0.12), [0.65, 1], [0.6, 2], [0.8, 2.2]], 'ivory', { x, z }); b.prism(R2, K.mondopSpire(0.8, 2.4, 4), 'porcelain', { x, z, y: 2.2 }); }
  yield; for (let i = 0; i < 9; i++) for (const s of [1, -1]) { P.stoneMan(b, cx - 26 + i * 6.5, 0, cz + s * 19.2, s > 0 ? Math.PI : 0, 1.6); b.scan('wa_stone', cx - 26 + i * 6.5, 0.85, cz + s * 19.2, 1.2, 1.9, 1.2, { max: 16 }); }
  yield; for (const [x, z, w, d] of [[X0 + 1.5, cz, 1.4, 40], [cx, Z0 + 1.5, 52, 1.4], [cx, Z1 - 1.5, 52, 1.4]]) b.scan('wa_cloister', x, 2.1, z, w, 1.9, d, { max: 16, edu: true });

  // west of the prang: the great vihara, the mondop of the Buddha's footprint and four tiled chedis, placed from the map
  yield; b.at(cx, 0, -36, Math.PI / 2, 1, () => P.hall(b, { hw: 5.2, hl: 12.6, ph: 1.2, wh: 7.2, porch: 2.2, aisle: 1.2, colR: 0.34, wall: 'white', col: 'white', roofH: 7.6, field: 'roofOrange', border: 'roofGreen', sideDoors: false, interior: false, windows: 6, layers: 3, figure: 'crown' }));
  yield; b.at(cx + 1, 0, -58, 0, 1, () => { b.prism(R2, K.moulding(5, 0, 1.4, 0.3), 'white'); b.prism(R2, [[3.7, 1.4], [3.7, 6.6], [4.1, 7], [4.1, 7.4]], 'porcelainFine'); for (let k = 0; k < 4; k++) b.at(0, 1.4, 0, k * Math.PI / 2, 1, () => { K.portal(b, 0, 0, 3.7, 0, 1.4, 3, { mat: 'porcelainFine' }); }); b.prism(R2, K.mondopSpire(3.9, 11, 5), 'porcelain', { y: 7.4 }); });
  yield; for (const x of [-91, -76, -49, -34]) b.at(x, 0, -65.5, 0, 1, () => { b.prism(R2, [...K.moulding(2.6, 0, 1.5, 0.3), ...K.moulding(2.1, 1.5, 1.2, 0.24), ...K.moulding(1.7, 2.7, 1, 0.2)], 'porcelain'); b.lathe(K.chediProfile(1.75, 8.6), 'porcelainFine', { y: 3.6, seg: 24 }); });
  // planting
  yield; for (const [x, z] of [[-4, -112], [6, -108], [26, -112], [34, -90], [14, -84], [-6, -82], [-4, -64], [4, -52], [24, -60], [32, -50], [42, -37], [56, -38], [-92, 14], [-78, 38], [-60, 16], [-48, 36], [-22, 44], [6, 43], [28, 44], [50, 40], [62, 30], [-96, -20], [-96, -48]]) K.tree(b, x, z, 0.95 + ((x * z) % 5 + 5) % 5 * 0.08);
  yield; for (const [x, z] of [[62, 6.5], [62, -6.5], [38, 6], [38, -6], [36, 9], [36, -9], [X1 + 6, cz + 12], [X1 + 6, cz - 12], [72, 10], [72, -10]]) K.tree(b, x, z, 1, 'topiary', 0.65);
  // perimeter walls
  b.box(0.5, 2.6, 181, 'white', -104.5, 0, -39.5); b.box(104.5 + line.at(-1)[0] - 1, 2.6, 0.5, 'white', (line.at(-1)[0] - 105) / 2, 0, 50.6); b.box(104.5 + line[0][0] - 1, 2.6, 0.5, 'white', (line[0][0] - 105) / 2, 0, -129.6);
  yield* b.finishing(); return b;
}
