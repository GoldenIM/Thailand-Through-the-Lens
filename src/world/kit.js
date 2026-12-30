import { litAtNight } from '../core/night.js';
import { Q } from '../core/quality.js';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { T } from './painter.js';
import { emblem, tint } from './sculpt.js';
import { figureMaterial, yakHead, celestial, garudaFigure } from './figures.js';

const V3 = THREE.Vector3;

/* ------------------------------ materials ------------------------------ */
let mats;
export function materials() {
  if (mats) return mats;
  // `tile` is how many metres one texture repeat covers; geometry UVs are in metres.
  const std = (tex, tile, o = {}) => {
    const m = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0, ...o });
    if (tex) {
      for (const k of ['map', 'normalMap']) if (tex[k]) { tex[k].repeat.set(1 / (tile[0] || tile), 1 / (tile[1] || tile)); m[k] = tex[k]; }
    }
    return m;
  };
  let relief, chains; const gold = () => (relief ||= T.goldRelief()), roof = (c) => std(T.roofTiles(c), 2.5, { roughness: 0.5, side: THREE.DoubleSide, envMapIntensity: 0.6 });
  const glass = (c) => std(T.glassMosaic(c), 1.6, { roughness: 0.25, metalness: 0.35 });
  const make = {
    porcelain: () => std(T.porcelainBands(1), [2.7, 5.2], { roughness: 0.5 }),
    porcelainFine: () => std((chains ||= T.porcelainChains(4)), 1.5, { roughness: 0.46 }),
    porcelainDark: () => std(T.porcelainLace(8), 2.1, { roughness: 0.52 }),
    white: () => std(T.plaster('#ddd8cc'), 4), ivory: () => std(T.plaster('#d6d1c4'), 4, { roughness: 0.45 }), cream: () => std(T.plaster('#ddd1b6'), 4), stone: () => std(T.plaster('#8d8b84'), 2), darkstone: () => std(T.plaster('#6d7468'), 2),
    greenGranite: () => std(T.plaster('#5f7466'), 2, { roughness: 0.6 }), redwall: () => std(T.plaster('#7d2119'), 4, { roughness: 0.6 }),
    marble: () => std(T.paving('#c4c0b5', '#8f8a7d', 8), 6, { roughness: 0.5 }), paving: () => std(T.paving('#a39a8a', '#6d6557', 8, 4), 6, { roughness: 0.88 }),
    marbleFloor: () => std(T.paving('#c9c2b4', '#5d564c', 4, 6), 4, { roughness: 0.18 }), grass: () => std(T.grass(), 5, { roughness: 1 }),
    gold: () => std(gold(), 1.7, { roughness: 0.36, metalness: 0.82 }), chatra: () => std({ map: gold().map.clone() }, [0.12, 0.5], { roughness: 0.4, metalness: 0.55, color: '#f0eebc' }), altarGold: () => std({ map: gold().map.clone(), normalMap: gold().normalMap.clone() }, 0.42, { roughness: 0.36, metalness: 0.5, color: '#fff6c4' }), goldFine: () => std({ map: gold().map.clone(), normalMap: gold().normalMap.clone() }, 0.9, { roughness: 0.34, metalness: 0.82 }),
    goldTile: () => std(T.goldCourses(), 1.9, { roughness: 0.34, metalness: 0.92 }), ogive: () => std(T.ogiveNet(), 2, { roughness: 0.34, metalness: 0.5 }), pillar: () => std(T.pillarGlass(), [0.76, 0.7], { roughness: 0.3, metalness: 0.55 }), pillarGold: () => std(T.pillarGlass('#d99a3c'), [0.6, 0.6], { roughness: 0.32, metalness: 0.65 }), goldPlain: () => std(null, 1, { color: '#d9a040', roughness: 0.32, metalness: 0.92 }),
    greenGlass: () => glass('#1f6d4c'), blueGlass: () => glass('#1d3f86'), redGlass: () => glass('#8d1f24'), whiteGlass: () => glass('#cfd8d2'), blueTile: () => std(T.glassMosaic('#6d95a6', '#cfcdbd', 12), 1.1, { roughness: 0.3 }),
    roofOrange: () => roof('#ad4a1c'), roofGreen: () => roof('#1f5c3f'), roofBlue: () => roof('#22375f'), roofYellow: () => roof('#d09a2c'), roofRed: () => roof('#96301e'),
    terracotta: () => std(T.plaster('#7d3527'), 1, { roughness: 0.6 }), doorGreen: () => std(null, 1, { color: '#1d4a36', roughness: 0.45 }), lattice: () => std(null, 1, { color: '#3f8f6c', roughness: 0.4 }), pantheonTile: () => std(T.glassMosaic('#4a4b72', '#a58f6c', 21), 1, { roughness: 0.3, metalness: 0.15 }),
    wood: () => std(null, 1, { color: '#54160f', roughness: 0.5 }), black: () => std(null, 1, { color: '#17130f', roughness: 0.35 }), ceiling: () => std(T.ceilingStars(), 3, { roughness: 0.6 }), redGold: () => std(T.redGold(), 1.6, { roughness: 0.5, metalness: 0.15 }), lacquer: () => std(T.lacquer(), 1.3, { roughness: 0.34, metalness: 0.2 }), crystal: () => std(null, 1, { color: '#fff2d6', roughness: 0.15, emissive: '#ffcf86', emissiveIntensity: 0.85 }),
    emerald: () => new THREE.MeshPhysicalMaterial({ color: '#38502c', roughness: 0.16, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.15, emissive: '#0c2413', emissiveIntensity: 0.6 }),
    painted: () => std(null, 1, { vertexColors: true, roughness: 0.42, metalness: 0.08 }), statue: () => std(null, 1, { vertexColors: true, roughness: 0.9 }), gilded: () => std(null, 1, { vertexColors: true, roughness: 0.3, metalness: 0.75 }),
    bark: () => std(null, 1, { color: '#5b4632', roughness: 1 }), khmer: () => std(T.plaster('#a39d8c'), 1.5, { roughness: 0.95 }),
    ribbed: () => std(T.ribbedRoof(), 2.4, { roughness: 0.75, side: THREE.DoubleSide }), leaf: leafMaterial, city: () => std(T.windows(), 1, { roughness: 0.9 }), land: () => std(null, 1, { color: '#7d8173', roughness: 1 }), figure: figureMaterial,
  };
  const dyed = (c) => () => { const m = make.porcelainFine(); m.color.set(c); return m; };
  ['#f4f1ea', '#7fa3cf', '#e3a6ad', '#86b592', '#a68bc0', '#b3d3e4', '#cf7466', '#e9c766'].forEach((c, i) => { make['prang' + i] = dyed(c); }); make.pantheonPrang = dyed('#bcc98e');
  // Each material is painted the first time something is built with it.
  const ground = ['paving', 'grass', 'marble', 'marbleFloor'], own = {}; mats = {};
  for (const k of Object.keys(make)) Object.defineProperty(mats, k, { enumerable: true, get() {
    if (own[k]) return own[k]; const m = (own[k] = make[k]()); if (k === 'figure') return m; m.name = k;
    litAtNight(m, k === 'city' || k === 'land' ? k : k === 'leaf' || k === 'bark' ? 'leaf' : ground.includes(k) ? 'ground' : k === 'painted' || k === 'gilded' ? k : m.metalness > 0.6 ? 'metal' : 'temple'); return m;
  } });
  return mats;
}

function leafMaterial() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d'), r = T.rng(77);
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 92;
    g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(r() * 6.28);
    g.fillStyle = `hsl(${92 + r() * 22},${36 + r() * 20}%,${58 + r() * 28}%)`;
    g.beginPath(); g.ellipse(0, 0, 25, 10, 0, 0, 7); g.fill(); g.restore();
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, vertexColors: true });
}

/* ------------------------------ profiles ------------------------------ */
// Redented ("ย่อมุม") square, unit half-width. n notches per corner of depth d.
export function redent(n, d) {
  const q = [];
  for (let i = 0; i <= n; i++) {
    q.push([1 - i * d, 1 - (n - i) * d]);
    if (i < n) q.push([1 - (i + 1) * d, 1 - (n - i) * d]);
  }
  const out = [];
  for (let k = 0; k < 4; k++) for (const [x, z] of q) out.push(k === 0 ? [x, z] : k === 1 ? [-z, x] : k === 2 ? [-x, -z] : [z, -x]);
  return out;
}
export const SQUARE = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
export const poly = (n) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * Math.PI * 2, R = 1 / Math.cos(Math.PI / n); return [Math.cos(a) * R, Math.sin(a) * R]; });

// Lotus/lion moulding between y and y+h: flared foot, waist, flared lip.
export function moulding(r, y, h, p = h * 0.22) {
  return [[r + p, y], [r + p, y + h * 0.13], [r + p * 0.75, y + h * 0.17], [r + p * 0.2, y + h * 0.36], [r, y + h * 0.4], [r, y + h * 0.6],
    [r + p * 0.2, y + h * 0.64], [r + p * 0.75, y + h * 0.83], [r + p, y + h * 0.87], [r + p, y + h]];
}

export function prism(section, profile, { cap = true, sx = 1, sz = 1 } = {}) {
  const pos = [], uv = [], n = section.length, at = ([x, z], [r, y]) => [x * r * sx, y, z * r * sz];
  let v = 0;
  for (let i = 0; i < profile.length - 1; i++) {
    const p = profile[i], q = profile[i + 1], len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 1e-5) continue;
    let u = 0;
    for (let k = 0; k < n; k++) {
      const s = section[k], t = section[(k + 1) % n], R = Math.max(p[0], q[0]);
      const w = Math.hypot((t[0] - s[0]) * sx, (t[1] - s[1]) * sz) * R;
      const a = at(s, p), b = at(t, p), c = at(t, q), d = at(s, q);
      pos.push(...a, ...c, ...b, ...a, ...d, ...c);
      uv.push(u, v, u + w, v + len, u + w, v, u, v, u, v + len, u + w, v + len);
      u += w;
    }
    v += len;
  }
  const last = profile[profile.length - 1];
  if (cap && last[0] > 0.01) for (let k = 0; k < n; k++) {
    const a = at(section[k], last), b = at(section[(k + 1) % n], last);
    pos.push(...a, 0, last[1], 0, ...b); uv.push(a[0], a[2], 0, 0, b[0], b[2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

export function lathe(profile, seg = 32) {
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), seg);
  const R = Math.max(...profile.map((p) => p[0])), uv = g.attributes.uv, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.round(uv.getX(i) * seg) / seg * Math.PI * 2 * R, p.getY(i));
  return g;
}

function boxGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, p.getX(i), p.getZ(i));
    else if (Math.abs(n.getX(i)) > 0.5) uv.setXY(i, p.getZ(i), p.getY(i));
    else uv.setXY(i, p.getX(i), p.getY(i));
  }
  return g;
}

/* ------------------------------ builder ------------------------------ */
export class Builder {
  constructor() {
    this.m = materials(); this.buckets = {}; this.inst = {}; this.solid = [];
    this.group = new THREE.Group(); this.stack = [new THREE.Matrix4()];
    this.lights = []; this.scans = []; this.interiors = []; this.noFly = []; this.ticks = [];
  }
  get top() { return this.stack[this.stack.length - 1]; }
  mat4(x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) {
    const sc = Array.isArray(s) ? new V3(...s) : new V3(s, s, s);
    return new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), sc);
  }
  at(x, y, z, ry, s, fn) { this.stack.push(this.top.clone().multiply(this.mat4(x, y, z, ry, s))); fn(); this.stack.pop(); }

  add(geo, mat, { x, y, z, ry, s, rx, rz, collide = false, only = false } = {}) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(this.top.clone().multiply(this.mat4(x, y, z, ry, s, rx, rz)));
    if (collide) { const c = new THREE.BufferGeometry(); c.setAttribute('position', g.attributes.position); this.solid.push(c); }
    if (only) return;
    if (!this.m[mat].vertexColors) g.deleteAttribute('color');
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    (this.buckets[mat] ||= []).push(g);
  }
  // Every box is swollen by its own few millimetres, so that two boxes ending on the same plane never fight for the same pixels.
  box(w, h, d, mat, x, y, z, o = {}) { const e = Math.min(0.0016 * (1 + (this.count = ((this.count || 0) + 3) % 8)), Math.min(w, h, d) * 0.04); this.add(boxGeo(w + e, h + e, d + e), mat, { x, y: y + h / 2, z, collide: true, ...o }); }
  // Invisible collision volume.
  wall(w, h, d, x, y, z, o = {}) { this.add(boxGeo(w, h, d), 'white', { x, y: y + h / 2, z, collide: true, only: true, ...o }); }
  prism(section, profile, mat, o = {}) { this.add(prism(section, profile, o), mat, { collide: true, ...o }); }
  lathe(profile, mat, o = {}) { this.add(lathe(profile, o.seg), mat, { collide: true, ...o }); }

  // Repeated detail, drawn as one InstancedMesh per key.
  instance(key, geo, mat, o = {}) {
    const e = (this.inst[key] ||= { geo, mat, list: [], shadow: o.shadow ?? true });
    e.list.push(this.top.clone().multiply(this.mat4(o.x, o.y, o.z, o.ry, o.s, o.rx, o.rz)));
  }
  // Object ID volume used by Smart Discovery Scan (axis-aligned in local space).
  scan(id, x, y, z, w, h, d, o = {}) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
    mesh.applyMatrix4(this.top.clone().multiply(this.mat4(x, y, z)));
    mesh.updateMatrixWorld(true);
    mesh.userData = { objectId: id, max: 60, volume: w * h * d, ...o };
    this.scans.push(mesh);
  }
  worldBox(x, y, z, w, h, d) {
    return new THREE.Box3(new V3(x - w / 2, y, z - d / 2), new V3(x + w / 2, y + h, z + d / 2)).applyMatrix4(this.top);
  }
  interior(x, y, z, w, h, d, o = {}) { this.interiors.push({ box: this.worldBox(x, y, z, w, h, d), ...o }); }
  nofly(x, y, z, w, h, d) { this.noFly.push(this.worldBox(x, y, z, w, h, d)); }
  light(x, y, z, color, power, range) {
    this.lights.push({ p: new V3(x, y, z).applyMatrix4(this.top), color, power, range }); // the engine owns the lamps
  }
  mesh(obj, x = 0, y = 0, z = 0, ry = 0, s = 1, shadow = true) {
    obj.applyMatrix4(this.top.clone().multiply(this.mat4(x, y, z, ry, s)));
    obj.castShadow = obj.receiveShadow = shadow; this.group.add(obj); return obj;
  }

  updateLods(cam) {
    for (const L of this.lods) { // each copy is drawn by the level that suits its distance; past the last one it is not drawn
      const use = L.items.map((i) => { const d = i.p.distanceTo(cam); let k = 0; while (k < i.d.length && d >= i.d[k]) k++; return k; }), sig = use.join(''); if (sig === L.sig) continue; L.sig = sig;
      const n = L.levels.map(() => 0); L.items.forEach((it, i) => { const m = L.levels[use[i]]; if (m) m.setMatrixAt(n[use[i]]++, it.x); });
      L.levels.forEach((m, k) => { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; });
    }
  }
  finish() { const w = this.finishing(); while (!w.next().done); return this; }
  * finishing() { // pauses between meshes, see paced()
    this.lods = [];
    for (const [k, list] of Object.entries(this.buckets)) { yield;
      const g = mergeGeometries(list);
      const m = new THREE.Mesh(g, this.m[k]);
      m.castShadow = m.receiveShadow = true; m.name = k; this.group.add(m);
    }
    for (const [k, e] of Object.entries(this.inst)) { yield;
      const m = new THREE.InstancedMesh(e.geo, this.m[e.mat], e.list.length);
      e.list.forEach((x, i) => m.setMatrixAt(i, x));
      m.castShadow = e.shadow; m.receiveShadow = true; m.name = k; m.computeBoundingSphere(); this.group.add(m);
      const count = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3, tris = count(e.geo), leaf = e.mat === 'leaf', small = Q.lite ? 0.6 : 1;
      const level = (geo, name) => { const q = new THREE.InstancedMesh(geo, this.m[e.mat], e.list.length); q.castShadow = e.shadow; q.receiveShadow = true; q.name = k + name; q.boundingSphere = m.boundingSphere.clone(); this.group.add(q); return q; };
      const items = (d) => e.list.map((x) => ({ x, p: new THREE.Vector3().setFromMatrixPosition(x), d: d(x) }));
      if (tris > 1500) { // detailed statues get a light version for the distance and a tiny one for farther still
        const far = e.geo.userData.far || (leaf ? (e.geo.userData.thin ||= thinLeaves(e.geo, 3, 1.62)) : e.mat.startsWith('face') ? yakHead(30) : coarse(e.geo, tris > 9000 ? 26 : 15)), levels = [m, level(far, 'Far')];
        if (leaf) levels.push(level((e.geo.userData.speck ||= thinLeaves(e.geo, 15, 2.9)), 'Speck')); else if (count(far) > 900) levels.push(level(coarse(far, e.mat.startsWith('face') ? 10 : 13), 'Speck'));
        e.geo.computeBoundingSphere(); const r = e.geo.boundingSphere.radius, v = new THREE.Vector3();
        this.lods.push({ levels, items: items((x) => { const R = r * v.setFromMatrixScale(x).x; return (leaf ? [70 * small, 170 * small] : [R * 13 * small, R * 46 * small]).slice(0, levels.length - 1); }), sig: '' });
      } else if (this.plain && (k.startsWith('chofa') || k === 'treeT')) this.lods.push({ levels: [m], items: items(() => [(k === 'treeT' ? 420 : 380) * small * small]), sig: '' }); // city roofs and trunks too small to see
    }
    this.updateLods(new THREE.Vector3(...this.spawn.pos)); yield;
    this.collider = this.solid.length ? mergeVertices(mergeGeometries(this.solid)) : null; yield;
    this.buckets = this.inst = this.solid = null;
    return this;
  }
}

// Distant trees keep some of the leaf cards, enlarged and pulled inward so that the crown keeps its outline.
function thinLeaves(geo, step, grow) {
  const P = geo.attributes.position, N = geo.attributes.normal, size = geo.userData.size, n = P.count / 6, out = new THREE.BufferGeometry(), keep = []; for (let i = 0; i < n; i += step) keep.push(i);
  for (const [k, a] of Object.entries(geo.attributes)) { const w = a.itemSize * 6, d = new Float32Array(keep.length * w); keep.forEach((q, j) => d.set(a.array.subarray(q * w, q * w + w), j * w)); out.setAttribute(k, new THREE.BufferAttribute(d, a.itemSize)); }
  const O = out.attributes.position.array; keep.forEach((q, j) => { for (let c = 0; c < 3; c++) { const o = j * 18 + c, m = (O[o] + O[o + 6]) / 2, m2 = m - (N.array[q * 18 + c] - (c === 1 ? 0.3 : 0)) * size * (grow - 1) * 0.62; for (let v = 0; v < 6; v++) O[o + v * 3] = m2 + (O[o + v * 3] - m) * grow; } });
  return out;
}

// Vertex-clustering decimation: snap to a grid, average each cell, drop collapsed triangles.
const coarseCache = new Map();
function coarse(geo, n) {
  if (coarseCache.has(geo)) return coarseCache.get(geo);
  geo.computeBoundingBox(); const box = geo.boundingBox, s = box.getSize(new THREE.Vector3()), q = Math.max(s.x, s.y, s.z) / n, P = geo.attributes.position, C = geo.attributes.color, U = geo.attributes.uv;
  const cells = new Map(), id = new Uint32Array(P.count), acc = [], first = [];
  for (let i = 0; i < P.count; i++) {
    const key = Math.floor((P.getX(i) - box.min.x) / q) + Math.floor((P.getY(i) - box.min.y) / q) * 512 + Math.floor((P.getZ(i) - box.min.z) / q) * 262144;
    let c = cells.get(key); if (c === undefined) { c = acc.length; cells.set(key, c); acc.push([0, 0, 0, 0, 0, 0, 0, 0, 0]); first.push(i); }
    const a = acc[c]; id[i] = c; a[0]++; a[1] += P.getX(i); a[2] += P.getY(i); a[3] += P.getZ(i); if (C) { a[4] += C.getX(i); a[5] += C.getY(i); a[6] += C.getZ(i); } if (U) { a[7] += U.getX(i); a[8] += U.getY(i); }
  }
  const idx = [], T = geo.index ? geo.index.count : P.count, at = (i) => id[geo.index ? geo.index.getX(i) : i], seen = new Set();
  for (let i = 0; i < T; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2); if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); idx.push(a, b, c); }
  const g = new THREE.BufferGeometry(), put = (name, o, w) => g.setAttribute(name, new THREE.Float32BufferAttribute(acc.flatMap((a) => Array.from({ length: w }, (_, j) => a[o + j] / a[0])), w));
  put('position', 1, 3); if (C) put('color', 4, 3); if (U) put('uv', 7, 2);
  for (const [k, A] of Object.entries(geo.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) { const w = A.itemSize, d = new Float32Array(first.length * w); first.forEach((v, i) => { for (let c = 0; c < w; c++) d[i * w + c] = k === 'lay' && c !== 1 ? 0 : A.getComponent(v, c); }); g.setAttribute(k, new THREE.BufferAttribute(d, w)); }
  g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) < 0.5) N.setXYZ(i, 0, 1, 0); // thin shells can cancel out
  coarseCache.set(geo, g); return g;
}

/* ------------------------------ roof parts ------------------------------ */
function ribbon(pts, z0, z1) { // surface swept along z between two z planes
  const pos = [], uv = []; let v = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], l = Math.hypot(bx - ax, by - ay);
    pos.push(ax, ay, z0, ax, ay, z1, bx, by, z1, ax, ay, z0, bx, by, z1, bx, by, z0);
    uv.push(z0, -v, z1, -v, z1, -v - l, z0, -v, z1, -v - l, z0, -v - l); v += l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
const mirrorX = (g) => {
  const m = g.clone(), p = m.attributes.position, uv = m.attributes.uv;
  for (let i = 0; i < p.count; i++) p.setX(i, -p.getX(i));
  for (let i = 0; i < p.count; i += 3) for (const a of [p, uv]) {
    const x = a.getX(i + 1), y = a.getY(i + 1), z = a.itemSize > 2 ? a.getZ(i + 1) : 0;
    a.setXY(i + 1, a.getX(i + 2), a.getY(i + 2)); if (a.itemSize > 2) a.setZ(i + 1, a.getZ(i + 2));
    a.setXY(i + 2, x, y); if (a.itemSize > 2) a.setZ(i + 2, z);
  }
  m.computeVertexNormals();
  return m;
};

const chofaGeo = (() => { const g = {}; return (lite) => g[lite ? 1 : 0] ||= (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.16, 0); s.quadraticCurveTo(-0.3, 0.5, 0.02, 0.85); s.quadraticCurveTo(0.42, 1.25, 0.1, 2.0);
  s.quadraticCurveTo(0.68, 1.35, 0.36, 0.95); s.lineTo(0.62, 0.86); s.lineTo(0.3, 0.68); s.quadraticCurveTo(0.14, 0.4, 0.22, 0);
  const e = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: !lite, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1, curveSegments: lite ? 2 : 6 });
  e.translate(0, 0, -0.06); return e;
})(); })();

/* Thai gabled roof with telescoped sections. Ridge runs along local z; y=0 is the eave of the lowest layer.
 * parts: [{ L, W, H, y }] central (highest) first; W is half-width. */
export function thaiRoof(b, { parts, field = 'roofOrange', border = 'roofGreen', layers = 3, trim = 'gold', pediment = 'gold', scale = 1, ends = [1, -1], figure = 'kinnari', teeth = true }) {
  const N = b.plain ? 2 : 5, cuts = layers === 3 ? [[0, 0.44], [0.41, 0.74], [0.71, 1]] : layers === 2 ? [[0, 0.6], [0.56, 1]] : [[0, 1]];
  for (const { L, W, H, y } of parts) {
    const curve = (t, k) => [W * t, y + H * Math.pow(1 - t, 1.28) - k * 0.32 * scale];
    cuts.forEach(([t0, t1], k) => {
      const seg = (a, c) => Array.from({ length: N + 1 }, (_, i) => curve(a + (c - a) * i / N, k));
      const tb = t1 - (t1 - t0) * 0.17, bw = Math.min(1.1 * scale, L * 0.1), z = L / 2 - k * 0.0;
      const put = (g, m) => { b.add(g, m, { collide: true }); b.add(mirrorX(g), m, { collide: true }); };
      put(ribbon(seg(t0, tb), -z + bw, z - bw), field);
      put(ribbon(seg(t0, tb), -z, -z + bw), border); put(ribbon(seg(t0, tb), z - bw, z), border);
      put(ribbon(seg(tb, t1), -z, z), border);
      const [ex, ey] = curve(t1, k);
      for (const sx of [1, -1]) b.box(0.14 * scale, 0.22 * scale, L, 'white', sx * ex, ey - 0.22 * scale, 0, { collide: false });
      // bargeboards with bai raka teeth
      const pts = seg(t0, t1);
      for (const e of ends) for (const sx of [1, -1]) {
        for (let i = 0; i < N; i++) {
          const [ax, ay] = pts[i], [bx, by] = pts[i + 1], l = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax);
          b.add(boxGeo(l + 0.06, 0.34 * scale, 0.2 * scale), trim, { x: sx * (ax + bx) / 2, y: (ay + by) / 2, z: e * z, rz: sx * a });
          const m = Math.max(1, Math.round(l / (0.42 * scale)));
          if (teeth) for (let j = 0; j < m; j++) {
            const f = (j + 0.5) / m;
            b.instance('teeth', teethGeo(), 'goldPlain', { x: sx * (ax + (bx - ax) * f + 0.12 * scale), y: ay + (by - ay) * f + 0.3 * scale, z: e * z, rz: sx * (a - 0.35), s: scale });
          }
        }
        b.instance('chofa', chofaGeo(b.plain), 'goldPlain', { x: sx * (ex - 0.1 * scale), y: ey, z: e * z, ry: sx > 0 ? 0 : Math.PI, s: 0.6 * scale });
      }
    });
    b.box(0.3 * scale, 0.26 * scale, L, 'white', 0, y + H - 0.1 * scale, 0, { collide: false });
    for (const e of ends) {
      b.instance('chofa', chofaGeo(b.plain), 'goldPlain', { x: 0, y: y + H, z: e * L / 2, ry: -e * Math.PI / 2, s: 1.15 * scale });
      if (pediment) {
        const tp = layers === 1 ? 0.92 : 0.8, s = new THREE.Shape(), hw = curve(tp, 0);
        s.moveTo(-hw[0], hw[1]); s.lineTo(hw[0], hw[1]);
        for (let i = 8; i >= 0; i--) { const [x, yy] = curve(tp * i / 8, 0); s.lineTo(x, yy - 0.12); }
        for (let i = 1; i <= 8; i++) { const [x, yy] = curve(tp * i / 8, 0); s.lineTo(-x, yy - 0.12); }
        const g = new THREE.ShapeGeometry(s);
        b.add(g, pediment, { z: e * (L / 2 - 0.5 * scale), ry: e > 0 ? 0 : Math.PI, collide: true });
        b.box(hw[0] * 2, 0.35 * scale, 0.5 * scale, trim, 0, hw[1] - 0.3 * scale, e * (L / 2 - 0.55 * scale), { collide: false });
        if (!b.plain) b.instance('ped' + figure, pedFig(figure), figure === 'garuda' || figure === 'kinnari' || figure === 'deva' ? 'figure' : 'gilded', { x: 0, y: hw[1] + H * 0.06, z: e * (L / 2 - 0.42 * scale), ry: e > 0 ? 0 : Math.PI, s: H * 0.44 });
      }
    }
  }
}
let _teeth; const _ped = {};
// Gable centrepiece: kinnari | deva | garuda | unalom | viman | crown
const pedFig = (k) => (_ped[k] ||= k === 'kinnari' || k === 'deva' ? celestial(k) : k === 'garuda' ? garudaFigure() : tint(emblem(k), ['#f0c050', '#dc9a34', '#f8d880']));
const teethGeo = () => (_teeth ||= new THREE.ConeGeometry(0.11, 0.5, 4, 1).toNonIndexed());

// Square column with redented corners, lotus capital.
const colCache = {};
export function column(b, x, z, y, h, r, mat, { capMat = 'goldPlain', collide = true } = {}) {
  const at = new THREE.Vector3(x, y, z).applyMatrix4(b.top).toArray().map((v) => v.toFixed(1)).join(); if ((b.columns ||= new Set()).has(at)) return; b.columns.add(at); // corners shared by two rows get one column
  const key = `col${mat}${h.toFixed(2)}${r}`;
  colCache[key] ||= [prism(redent(1, 0.22), [[r * 1.5, 0], [r * 1.5, 0.18], [r * 1.2, 0.4], [r, 0.5], [r * 0.9, h - 1]], { cap: false }),
    prism(redent(1, 0.22), [[r * 0.9, h - 1], [r * 1.05, h - 0.95], [r * 0.95, h - 0.85], [r * 1.28, h - 0.2], [r * 1.3, h]])];
  b.instance(key, colCache[key][0], mat, { x, y, z }); b.instance(key + 'c', colCache[key][1], capMat, { x, y, z });
  if (collide) b.wall(r * 2, h, r * 2, x, y, z);
}

// Door or window set in a gilded frame with a crown-spire top. Faces +z.
export function portal(b, x, y, z, ry, w, h, { mat = 'goldFine', leaf = 'black', open = false, spire = true } = {}) {
  b.at(x, y, z, ry, 1, () => {
    for (const s of [1, -1]) { b.box(w * 0.16, h, 0.34, mat, s * w * 0.55, 0, 0.1, { collide: false }); b.box(w * 0.1, h * 1.06, 0.2, mat, s * w * 0.68, 0, 0.05, { collide: false }); }
    b.box(w * 1.55, h * 0.07, 0.5, mat, 0, h, 0.1, { collide: false }); if (leaf) b.box(w * 1.5, h * 0.06, 0.45, mat, 0, -h * 0.05, 0.1, { collide: false });
    if (!leaf); else if (open) for (const s of [1, -1]) b.box(0.08, h, w * 0.48, leaf, s * w * 0.46, 0, -w * 0.26, { collide: false });
    else { b.box(w, h, 0.1, leaf, 0, 0, 0.02, { collide: false }); for (const s of [1, -1]) b.box(w * 0.36, h * 0.86, 0.06, 'goldFine', s * w * 0.24, h * 0.06, 0.06, { collide: false }); }
    if (spire) b.prism(redent(2, 0.16), crownProfile(w * 0.7, h * 0.85), mat, { y: h * 1.07, z: 0.06, sz: 0.32, collide: false });
  });
}

// Mongkut (crown) spire: stepped tiers, bell, rings, needle.
export function crownProfile(r, h) {
  const p = [];
  let y = 0;
  for (let i = 0; i < 4; i++) { const q = r * (1 - i * 0.18), d = h * 0.085; p.push([q, y], [q, y + d * 0.35], [q * 0.84, y + d * 0.55], [q * 0.8, y + d]); y += d; }
  p.push([r * 0.42, y], [r * 0.4, y + h * 0.05], [r * 0.27, y + h * 0.15]); y += h * 0.15;
  for (let i = 0; i < 5; i++) { const q = r * (0.27 - i * 0.04); p.push([q, y], [q * 0.8, y + h * 0.03]); y += h * 0.035; }
  p.push([r * 0.07, y], [r * 0.015, h]);
  return p;
}

// Rattanakosin prang body: r half-width at the base of the tower, H total height above y=0.
export function prangProfile(r, H, tiers = 7) {
  const p = [[r, 0]];
  for (let i = 0; i < tiers; i++) {
    const f = (t) => r * (0.98 - 0.12 * t - 0.62 * Math.pow(t, 3.2)), y0 = H * i / tiers, y1 = H * (i + 1) / tiers, t = i / tiers, t1 = (i + 1) / tiers;
    p.push([f(t) * 1.05, y0 + (y1 - y0) * 0.02], [f(t) * 1.05, y0 + (y1 - y0) * 0.12], [f(t) * 0.94, y0 + (y1 - y0) * 0.2], [f(t1) * 0.96, y0 + (y1 - y0) * 0.86], [f(t1) * 1.04, y0 + (y1 - y0) * 0.94], [f(t1) * 1.04, y1]);
  }
  p.push([r * 0.12, H * 1.03], [0.01, H * 1.06]);
  return p;
}

// Trident finial (นภศูล)
export function trident(b, x, y, z, s, mat = 'goldPlain') {
  b.at(x, y, z, 0, s, () => {
    b.lathe([[0.16, 0], [0.1, 0.4], [0.22, 0.5], [0.08, 0.62], [0.06, 2.6], [0.01, 3.6]], mat, { seg: 8, collide: false });
    for (let k = 0; k < 4; k++) for (const [r, h] of [[0.75, 0.7], [0.55, 1.5]]) b.at(0, h, 0, k * Math.PI / 2, 1, () => {
      const c = new THREE.QuadraticBezierCurve3(new V3(0, 0, 0), new V3(r * 1.3, 0.1, 0), new V3(r * 0.8, 1.0, 0));
      b.add(new THREE.TubeGeometry(c, 8, 0.05, 5), mat);
    });
  });
}

// Mondop-style stepped pyramid spire.
export function mondopSpire(r, H, tiers = 6) {
  const p = [[0.01, 0]]; let y = 0; // closed underneath: open pavilions show the soffit
  for (let i = 0; i < tiers; i++) {
    const q = r * Math.pow(1 - i / (tiers + 1.6), 1.15), d = H * 0.5 / tiers * (1.25 - i * 0.07);
    p.push([q * 1.08, y], [q * 1.08, y + d * 0.12], [q * 0.92, y + d * 0.42], [q * 0.8, y + d * 0.5], [q * 0.8, y + d]); y += d;
  }
  const q = p[p.length - 1][0];
  p.push([q * 0.8, y], [q * 0.72, y + H * 0.05], [q * 0.4, y + H * 0.1]); y += H * 0.1;
  for (let i = 0; i < 6; i++) { const w = q * (0.4 - i * 0.05); p.push([w, y], [w * 0.8, y + H * 0.02]); y += H * 0.023; }
  p.push([q * 0.1, y], [0.01, H]);
  return p;
}

// Mondop spire with a row of small gables standing on the edge of every tier.
let _bai;
export function tieredRoof(b, section, r, H, tiers, mat, y = 0) {
  b.prism(section, mondopSpire(r, H, tiers), mat, { y });
  _bai ||= (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.quadraticCurveTo(-0.36, 0.45, 0, 1.25); s.quadraticCurveTo(0.36, 0.45, 0.5, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: false, curveSegments: 3 }); })();
  for (let i = 0, h = 0; i < tiers; i++) {
    const q = r * Math.pow(1 - i / (tiers + 1.6), 1.15) * 1.08, d = H * 0.5 / tiers * (1.25 - i * 0.07), w = q * 0.72, n = Math.max(3, 2 * Math.round(w / (d * 0.5)) + 1);
    for (let k = 0; k < 4; k++) b.at(0, y + h + d * 0.1, 0, k * Math.PI / 2, 1, () => { for (let j = 0; j < n; j++) { const big = j === (n - 1) / 2 ? 1.3 : 0.85; b.instance('bai', _bai, 'goldPlain', { x: -w + 2 * w * j / (n - 1), z: q - 0.12, s: d * 0.48 * big }); } });
    h += d;
  }
}

// Bell-shaped Ayutthaya chedi; unit radius at the base, returns profile scaled by r.
export function chediProfile(r, h) {
  const p = []; let y = 0;
  const step = (q, d) => { p.push([q * r, y * h]); y += d; p.push([q * r, y * h]); };
  step(1, 0.03); step(0.95, 0.03); step(0.9, 0.035);
  for (const q of [0.84, 0.78, 0.72]) { p.push([q * r * 0.96, y * h], [q * r, (y + 0.012) * h], [q * r, (y + 0.026) * h], [q * r * 0.95, (y + 0.038) * h]); y += 0.042; }
  for (let i = 0; i <= 12; i++) { const t = i / 12; p.push([r * (0.61 - 0.13 * t - 0.14 * Math.pow(t, 7) + 0.07 * Math.pow(1 - t, 6)), (y + 0.26 * t) * h]); }
  y += 0.26; step(0.29, 0.045); step(0.2, 0.04);
  for (let i = 0; i < 16; i++) { const q = 0.215 * (1 - i / 21); p.push([r * q * 0.8, y * h], [r * q, (y + 0.006) * h], [r * q * 0.8, (y + 0.015) * h]); y += 0.0165; }
  p.push([r * 0.045, y * h], [r * 0.03, 0.96 * h], [r * 0.035, 0.97 * h], [0.001, h]);
  return p;
}

/* ------------------------------ planting & boats ------------------------------ */
const treeGeos = {};
function treeGeo(kind) {
  if (treeGeos[kind]) return treeGeos[kind];
  const r = T.rng(kind.length * 31 + 7), pos = [], nor = [], uv = [], col = [], c = new THREE.Color();
  const blobs = kind === 'topiary' ? [[0, 1.1, 0, 0.42], [0.62, 1.7, 0.1, 0.36], [-0.55, 1.9, -0.1, 0.34], [0.05, 2.5, 0.05, 0.46]]
    : Array.from({ length: 13 }, (_, i) => { const a = i * 2.4, d = 1.9 * Math.sqrt(i / 13); return [Math.cos(a) * d, 4.6 + (1 - d / 2.2) * 1.7 + r() * 0.5, Math.sin(a) * d, 1.1 + r() * 0.35]; });
  for (const [bx, by, bz, R] of blobs) {
    const n = kind === 'topiary' ? 420 : 120, size = kind === 'topiary' ? 0.12 : 0.62;
    for (let i = 0; i < n; i++) {
      const u = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - u * u), N = new V3(q * Math.cos(a), u, q * Math.sin(a));
      const C = N.clone().multiplyScalar(R * (0.72 + r() * 0.34)).add(new V3(bx, by, bz));
      const X = new V3(r() - 0.5, r() - 0.5, r() - 0.5).cross(N).normalize(), Y = N.clone().cross(X).addScaledVector(N, (r() - 0.5) * 1.2).normalize();
      const P = (sx, sy) => C.clone().addScaledVector(X, sx * size).addScaledVector(Y, sy * size).toArray();
      pos.push(...P(-1, -1), ...P(1, -1), ...P(1, 1), ...P(-1, -1), ...P(1, 1), ...P(-1, 1)); uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
      const shade = 0.42 + 0.4 * (u * 0.5 + 0.5) + r() * 0.18; c.setHSL(0.245 + r() * 0.05, 0.3, (kind === 'topiary' ? 0.2 : 0.27) * shade + 0.03);
      const M = N.clone().add(new V3(0, 0.35, 0)).normalize();
      for (let k = 0; k < 6; k++) { nor.push(M.x, M.y, M.z); col.push(c.r, c.g, c.b); }
    }
  }
  const leaf = new THREE.BufferGeometry(); leaf.userData.size = kind === 'topiary' ? 0.12 : 0.62;
  leaf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); leaf.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  leaf.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); leaf.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const limbs = kind === 'topiary' ? [[[0, 0, 0], [0.1, 0.8, 0], 0.09], [[0.1, 0.8, 0], [0, 2.4, 0], 0.06], [[0.1, 0.9, 0], [0.6, 1.6, 0.1], 0.045], [[0.07, 1.2, 0], [-0.55, 1.8, -0.1], 0.045]]
    : [[[0, 0, 0], [0.1, 2.6, 0.1], 0.3], [[0.1, 2.6, 0.1], [1.2, 4.8, 0.4], 0.16], [[0.1, 2.6, 0.1], [-1.1, 4.7, 0.5], 0.16], [[0.1, 2.6, 0.1], [0, 5.4, -1], 0.17]];
  const trunk = mergeGeometries(limbs.map(([a, d, w]) => new THREE.TubeGeometry(new THREE.LineCurve3(new V3(...a), new V3(...d)), 1, w, 7)));
  return (treeGeos[kind] = { leaf, trunk });
}
export function tree(b, x, z, s = 1, kind = 'tree', y = 0, ry = x * 3.1 + z) {
  const g = treeGeo(kind);
  b.instance(`${kind}L`, g.leaf, 'leaf', { x, y, z, ry, s }); b.instance(`${kind}T`, g.trunk, 'bark', { x, y, z, ry, s });
  if (kind === 'topiary') {
    b.prism(poly(8), [[0.42, -0.65], [0.6, -0.5], [0.66, 0], [0.55, 0.02]], 'porcelainFine', { x, y: y + 0, z, s, collide: false });
    b.wall(1.1 * s, 2 * s, 1.1 * s, x, y - 0.6, z);
  } else b.wall(0.6 * s, 3 * s, 0.6 * s, x, y, z);
}

// Straight stair as visible steps plus a smooth collision ramp. Climbs toward -z from z=0.
export function stairs(b, x, y, z, ry, w, rise, run, mat = 'white', rail = null) {
  b.at(x, y, z, ry, 1, () => {
    const n = Math.max(2, Math.round(rise / 0.24));
    for (let i = 0; i < n; i++) b.box(w, rise * (i + 1) / n - (i === n - 1 ? 0.02 : 0), run / n + 0.01, mat, 0, 0, -run * (i + 0.5) / n, { collide: false });
    const g = new THREE.BufferGeometry(), h = w / 2, P = [[-h, 0, 0.1], [h, 0, 0.1], [h, rise, -run], [-h, rise, -run], [-h, rise, -run - 0.3], [h, rise, -run - 0.3]];
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3, 3, 2, 5, 3, 5, 4].flatMap((i) => P[i]), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(36), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(24), 2));
    b.add(g, 'white', { collide: true, only: true });
    if (rail) for (const s of [1, -1]) {
      const l = Math.hypot(rise, run), a = Math.atan2(rise, run);
      b.add(boxGeo(0.35, 0.8, l), rail, { x: s * (h + 0.17), y: rise / 2 + 0.25, z: -run / 2, rx: a, collide: true });
    }
  });
}

let _jar; const jarGeo = () => (_jar ||= lathe([[0.18, 0], [0.3, 0.1], [0.36, 0.24], [0.33, 0.36], [0.17, 0.44], [0.25, 0.5], [0.22, 0.58], [0.12, 0.64], [0.15, 0.7], [0.02, 0.92]], 10));
// Low balustrade between two points.
export function balustrade(b, x0, z0, x1, z1, y, mat = 'white', h = 0.95) {
  const l = Math.hypot(x1 - x0, z1 - z0), ry = -Math.atan2(z1 - z0, x1 - x0);
  b.at((x0 + x1) / 2, y, (z0 + z1) / 2, ry, 1, () => {
    b.box(l, 0.22, 0.4, mat, 0, 0, 0); b.box(l, h - 0.42, 0.22, 'greenGranite', 0, 0.22, 0); b.box(l, 0.2, 0.42, mat, 0, h - 0.2, 0);
    const n = Math.max(1, Math.round(l / 3));
    const jar = mat === 'porcelainFine'; // Wat Arun's parapet posts carry red clay jars
    for (let i = 0; i <= n; i++) {
      const x = -l / 2 + l * i / n; b.prism(SQUARE, jar ? [[0.26, 0], [0.26, h + 0.1], [0.32, h + 0.16], [0.3, h + 0.2]] : [[0.26, 0], [0.26, h + 0.1], [0.32, h + 0.16], [0.2, h + 0.3], [0.02, h + 0.62]], mat, { x, collide: false });
      if (jar) b.instance('jar', jarGeo(), 'terracotta', { x, y: h + 0.2 });
    }
  });
}
