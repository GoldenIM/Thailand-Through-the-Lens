import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { litAtNight } from '../core/night.js';
import { Q } from '../core/quality.js';
import { shrink } from './textures.js';
import { cap, ell, mirror, meshField, sculpt, buddhaPrims, field, tint, cut } from './sculpt.js';

/* Dressed statues. Limbs and garments are lofted surfaces with real UVs, so the ornament (glazed flowers, beaded borders,
 * scales, flame scrolls) follows the body the way it does on the originals; heads are sculpted, painted faces are drawn.
 * One material serves every figure: a texture array holds the ornament as masks, and each part brings its own colours. */
export const L = { plain: 0, flowers: 1, band: 2, scales: 3, flame: 4, petals: 5, feather: 6, chips: 7, net: 8, club: 9, folds: 10, wave: 11 };
const S = 512, GOLD = '#ff00ff', BASE = '#0000ff', ACC = '#00ffff', DARK = '#000060', MID = '#0000a8'; // red = gold leaf, green = accent colour, blue = shade

function ornament() {
  const N = Object.keys(L).length, data = new Uint8Array(S * S * 4 * N);
  const pair = () => [0, 1].map(() => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true }); });
  const make = (layer, draw) => {
    const [g, h] = pair(); g.fillStyle = BASE; g.fillRect(0, 0, S, S); h.fillStyle = '#808080'; h.fillRect(0, 0, S, S); draw(g, h);
    const a = g.getImageData(0, 0, S, S).data, b = h.getImageData(0, 0, S, S).data, o = layer * S * S * 4;
    for (let i = 0; i < S * S; i++) { data[o + i * 4] = a[i * 4]; data[o + i * 4 + 1] = a[i * 4 + 1]; data[o + i * 4 + 2] = a[i * 4 + 2]; data[o + i * 4 + 3] = b[i * 4]; }
  };
  const wrap = (x, y, r, f) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) if (x + dx > -r && x + dx < S + r && y + dy > -r && y + dy < S + r) f(x + dx, y + dy); };
  const dot = (g, h, x, y, r, c, top = 235, foot = 110) => wrap(x, y, r, (X, Y) => { g.fillStyle = c; g.beginPath(); g.arc(X, Y, r, 0, 7); g.fill(); const q = h.createRadialGradient(X, Y, 0, X, Y, r); q.addColorStop(0, `rgb(${top},0,0)`); q.addColorStop(0.65, `rgb(${top - 20},0,0)`); q.addColorStop(1, `rgb(${foot},0,0)`); h.fillStyle = q; h.beginPath(); h.arc(X, Y, r, 0, 7); h.fill(); });
  const flower = (g, h, x, y, r, n, petal, heart, rot = 0) => { for (let i = 0; i < n; i++) { const a = rot + i / n * 6.283; wrap(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r, (X, Y) => { for (const [c, k, col] of [[g, 1, DARK], [g, 0.84, petal], [h, 1, 'rgb(100,0,0)'], [h, 0.84, 'rgb(190,0,0)'], [h, 0.5, 'rgb(225,0,0)']]) { c.fillStyle = col; c.beginPath(); c.ellipse(X, Y, r * 0.42 * k, r * 0.27 * k, a, 0, 7); c.fill(); } }); } dot(g, h, x, y, r * 0.24, heart); };
  const rope = (g, h, y, w) => { g.fillStyle = GOLD; g.fillRect(0, y - w / 2, S, w); h.fillStyle = 'rgb(150,0,0)'; h.fillRect(0, y - w / 2, S, w); const n = Math.round(S / (w * 0.75)); for (let i = 0; i < n; i++) dot(g, h, (i + 0.5) * S / n, y, w * 0.42, GOLD, 245, 120); g.fillStyle = 'rgba(0,0,60,.5)'; g.fillRect(0, y - w / 2 - 2, S, 3); g.fillRect(0, y + w / 2 - 1, S, 3); };
  const line = (g, h, pts, w, c, top = 215) => { for (const [k, col, wd] of [[g, DARK, w + 5], [g, c, w], [h, 'rgb(95,0,0)', w + 5], [h, `rgb(${top - 40},0,0)`, w], [h, `rgb(${top},0,0)`, w * 0.45]]) { k.strokeStyle = col; k.lineWidth = wd; k.lineCap = k.lineJoin = 'round'; for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { k.beginPath(); pts(k, dx, dy); k.stroke(); } } };

  make(L.plain, () => {});
  make(L.flowers, (g, h) => { // glazed flowers in a gold lattice
    const n = 4, q = S / n; for (const m of [1, -1]) for (let i = -n; i < n * 2; i++) line(g, h, (k) => { k.moveTo((i + 0.75) * q, 0); k.lineTo((i + 0.75) * q + m * S / 2, S); }, 7, GOLD, 190); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + (j % 2) / 2 + 0.25) * q, y = (j + 0.5) * q; flower(g, h, x, y, q * 0.42, 4, (i + j) % 3 ? GOLD : ACC, (i + j) % 3 ? ACC : GOLD, Math.PI / 4 * ((j % 2) + 1)); dot(g, h, x + q / 2, y, q * 0.075, ACC); dot(g, h, x, y + q / 2, q * 0.05, GOLD); } });
  make(L.band, (g, h) => { // border: beads, a row of gems in petals, beads. v runs across it
    g.fillStyle = MID; g.fillRect(0, 0, S, S); rope(g, h, 42, 62); rope(g, h, S - 42, 62); for (let i = 0; i < 4; i++) { const x = (i + 0.5) * S / 4; flower(g, h, x, S / 2, 78, 8, GOLD, ACC); dot(g, h, i * S / 4, S / 2 - 70, 17, ACC); dot(g, h, i * S / 4, S / 2 + 70, 17, ACC); dot(g, h, i * S / 4, S / 2, 24, GOLD); } });
  make(L.scales, (g, h) => { const n = 8, q = S / n; for (let j = n; j >= -1; j--) for (let i = -1; i <= n; i++) { const x = (i + (((j % 2) + 2) % 2) / 2 + 0.5) * q, y = j * q; for (const [r, c, t] of [[0.62, DARK, 60], [0.57, GOLD, 215], [0.44, BASE, 175], [0.2, ACC, 200]]) { g.fillStyle = c; h.fillStyle = `rgb(${t},0,0)`; for (const k of [g, h]) { k.beginPath(); k.ellipse(x, y, q * r, q * r * 1.75, 0, 0, Math.PI); k.fill(); } } } });
  const curl = (g, h, x, y, s, m, c) => line(g, h, (k, dx, dy) => { const X = (u) => x + dx + u * s * m, Y = (v) => y + dy + v * s; k.moveTo(X(0), Y(1)); k.bezierCurveTo(X(0.75), Y(0.6), X(0.7), Y(-0.35), X(0.15), Y(-0.3)); k.bezierCurveTo(X(-0.2), Y(-0.25), X(-0.12), Y(0.22), X(0.2), Y(0.12)); }, s * 0.17, c);
  make(L.flame, (g, h) => { g.fillStyle = MID; g.fillRect(0, 0, S, S); h.fillStyle = 'rgb(70,0,0)'; h.fillRect(0, 0, S, S); const q = S / 3; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const x = (i + (j % 2) * 0.5) * q, y = (j + 0.45) * q; curl(g, h, x + 8, y, q * 0.52, 1, GOLD); curl(g, h, x - 8, y, q * 0.52, -1, GOLD); dot(g, h, x, y - q * 0.42, q * 0.1, ACC); dot(g, h, x + q / 2, y + q * 0.35, q * 0.09, ACC); } });
  make(L.petals, (g, h) => { g.fillStyle = MID; g.fillRect(0, 0, S, S); h.fillStyle = 'rgb(60,0,0)'; h.fillRect(0, 0, S, S); for (const [o, k] of [[0.5, 0.8], [0, 1]]) for (let i = 0; i < 5; i++) for (const [r, c, t] of [[1, DARK, 70], [0.92, GOLD, 200], [0.66, o ? ACC : BASE, 150], [0.36, GOLD, 220]]) wrap((i + o) * S / 5, S / 2, S, (X) => { const w = S / 10 * r, y0 = S * 0.02, y1 = S * (0.98 * k) * (0.35 + 0.65 * r); for (const [p, col] of [[g, c], [h, `rgb(${t},0,0)`]]) { p.fillStyle = col; p.beginPath(); p.moveTo(X - w * 0.8, y0); p.bezierCurveTo(X - w * 1.25, y1 * 0.6, X - w * 0.5, y1 * 0.8, X, y1); p.bezierCurveTo(X + w * 0.5, y1 * 0.8, X + w * 1.25, y1 * 0.6, X + w * 0.8, y0); p.fill(); } }); });
  make(L.feather, (g, h) => { const n = 5, m = 4; for (let j = m; j >= -1; j--) for (let i = -1; i <= n; i++) { const x = (i + (((j % 2) + 2) % 2) / 2 + 0.5) * S / n, y = j * S / m, w = S / n * 0.56, l = S / m * 1.9; for (const [r, c, t] of [[1, DARK, 55], [0.9, GOLD, 170], [0.62, BASE, 200]]) { g.fillStyle = c; h.fillStyle = `rgb(${t},0,0)`; for (const k of [g, h]) { k.beginPath(); k.ellipse(x, y, w * r, l * r, 0, 0, Math.PI); k.fill(); } } line(g, h, (k) => { k.moveTo(x, y); k.lineTo(x, y + l * 0.8); }, 5, GOLD, 240); } });
  make(L.chips, (g, h) => { // white stucco set with rows of broken porcelain
    for (let j = 0; j < 2; j++) { const y = (j + 0.5) * S / 2; for (let i = 0; i < 9; i++) for (const s of [1, -1]) wrap((i + 0.5) * S / 9, y + s * 30, 60, (X, Y) => { for (const [k, c] of [[g, i % 3 ? ACC : GOLD], [h, 'rgb(200,0,0)']]) { k.fillStyle = c; k.beginPath(); k.ellipse(X, Y, 23, 13, s * 0.75, 0, 7); k.fill(); } }); for (let i = 0; i < 3; i++) flower(g, h, (i + 0.5 + j * 0.5) * S / 3, y + S / 4, 34, 6, ACC, GOLD); } });
  make(L.net, (g, h) => { const n = 5, q = S / n; for (const m of [1, -1]) for (let i = -n; i < n * 2; i++) line(g, h, (k) => { k.moveTo(i * q, 0); k.lineTo(i * q + m * S, S); }, 11, GOLD); for (let j = 0; j < n * 2; j++) for (let i = 0; i < n; i++) flower(g, h, (i + (j % 2 ? 0 : 0.5)) * q, j * q / 2, q * 0.2, 4, ACC, GOLD, 0.78); });
  make(L.club, (g, h) => { for (const m of [1, -1]) for (let i = -2; i < 6; i++) line(g, h, (k) => { k.moveTo(i * S / 3, 0); k.lineTo(i * S / 3 + m * S * 2 / 3, S); }, 26, GOLD); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) flower(g, h, (i + (j % 2 ? 0 : 0.5)) * S / 3, j * S / 4, 34, 6, ACC, GOLD); });
  make(L.folds, (g, h) => { for (let x = 0; x < S; x++) { const t = 0.5 + 0.5 * Math.cos(x / S * Math.PI * 16), v = Math.pow(t, 0.7); g.fillStyle = `rgb(0,0,${150 + v * 105 | 0})`; g.fillRect(x, 0, 1, S); h.fillStyle = `rgb(${50 + v * 190 | 0},0,0)`; h.fillRect(x, 0, 1, S); } });
  make(L.wave, (g, h) => { const n = 4; for (let j = 0; j < n; j++) { const y = (j + 0.5) * S / n; if (j % 2) rope(g, h, y, 38); else for (let i = 0; i < 4; i++) { dot(g, h, (i + 0.5) * S / 4, y, 30, ACC); dot(g, h, i * S / 4, y, 17, GOLD); } g.fillStyle = GOLD; g.fillRect(0, y - S / n / 2 - 4, S, 8); } });
  const t = new THREE.DataArrayTexture(data, S, S, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

let mat;
export function figureMaterial() {
  if (mat) return mat; const tex = { value: ornament() };
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }); mat.name = 'figure'; litAtNight(mat, 'figure'); const night = mat.onBeforeCompile;
  mat.onBeforeCompile = (s) => {
    night(s); s.uniforms.figT = tex;
    s.vertexShader = 'attribute vec3 acc, lay; varying vec3 vAcc, vLay; varying vec2 vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vAcc = acc; vLay = lay; vF = uv;');
    s.fragmentShader = 'uniform highp sampler2DArray figT; varying vec3 vAcc, vLay; varying vec2 vF; vec4 fT; float fY, gN;\n' + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        gN = nz(vPos * 9.); fY = floor(vLay.x + .5); fT = texture(figT, vec3(vF, fY)); float mono = step(vLay.y, -.5); fT.rg *= 1. - mono; diffuseColor.rgb = mix(diffuseColor.rgb, vAcc, fT.g); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.66, .38, .09), fT.r) * mix(.3, 1.06, fT.b) * mix(1., .55 + .75 * fT.a, mono);`)
      .replace('#include <roughnessmap_fragment>', `{ float metal = max(step(.3, vLay.y), fT.r), worn = nz(vPos * 3.1) * .6 + gN * .4; diffuseColor.rgb *= mix(vec3(1.), mix(vec3(1.06, 1.04, 1.), vec3(.62, .5, .36), smoothstep(.45, .85, worn)), metal * .8); }\n float flake = 0.; if (vLay.y > .3 && fT.r < .5) { float n1 = nz(vPos * 5.5), n2 = nz(vPos * 27.) * .6 + nz(vPos * 71.) * .4; flake = smoothstep(.02, .05, n1 * .62 + n2 * .38 - (vLay.y > .89 ? .665 : .765)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.035, .022, .014), flake * .93); } // leaf worn through to the black lacquer
 float roughnessFactor = .45 * flake + .2 * gN + mix(vLay.y > .5 ? .37 : vLay.y < -.5 ? .92 : .5, .36, fT.r);`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(max(vLay.y, 0.), .72, fT.r) * (1. - flake);')
      .replace('#include <normal_fragment_maps>', `if (fY > .5) { vec2 ux = dFdx(vF), uy = dFdy(vF); vec2 dh = vec2(texture(figT, vec3(vF + ux, fY)).a, texture(figT, vec3(vF + uy, fY)).a) - fT.a; dh *= vLay.z;
        vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float dt = dot(px, r1) * faceDirection; normal = normalize(abs(dt) * normal - sign(dt) * (dh.x * r1 + dh.y * r2)); }
        { vec3 q = vPos * 38.; float e0 = nz(q); normal = normalize(normal + (viewMatrix * vec4(vec3(nz(q + vec3(.6, 0., 0.)), nz(q + vec3(0., .6, 0.)), nz(q + vec3(0., 0., .6))) - e0, 0.)).xyz * .1); } // hand-beaten surface`);
  };
  mat.customProgramCacheKey = () => 'figure4'; return mat;
}

/* ---- modelling kit ---- */
const V = (a) => new THREE.Vector3(...a), C = (c) => new THREE.Color(c);
// Look of a part: c colour, a accent, l ornament layer, m metalness, h relief height in metres
const paint = (geo, { c = '#ffffff', a = '#2f6b52', l = 'plain', m = 0, h = 0.012 } = {}) => {
  const g = geo.clone(); if (!g.index) g.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i), 1)); const n = g.attributes.position.count, k = C(c), q = C(a), tone = geo.userData.tone, col = g.attributes.color && !tone ? null : new Float32Array(n * 3), acc = new Float32Array(n * 3), lay = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { if (col) { k.toArray(col, i * 3); if (tone) { const o = g.attributes.color.array; for (let j = 0; j < 3; j++) col[i * 3 + j] *= o[i * 3 + j]; } } q.toArray(acc, i * 3); lay.set([L[l], m, h], i * 3); }
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('acc', new THREE.BufferAttribute(acc, 3)); g.setAttribute('lay', new THREE.BufferAttribute(lay, 3)); return g;
};
class Fig {
  constructor(q = 1) { this.g = []; this.q = q; this.k = q < 1 ? q : Q.lite ? 0.6 : 1; } // q: 1 near, lower for the distance version
  put(geo, look, M) { const g = paint(geo, look); if (M) g.applyMatrix4(M); this.g.push(g); return this; }
  // Surface through rings [x, y, z, rx, rz] along a path. side: fixed sideways axis. uw/vl: metres per ornament repeat, or v01 for borders
  loft(rings, look, { seg = 20, side = [1, 0, 0], smooth = 0, uw = 0.5, vl = 0.5, v01 = false, twin = false, fn, cap = true } = {}) {
    if (this.k < 1) { seg = Math.max(6, Math.round(seg * this.k)); smooth = smooth ? Math.max(rings.length, Math.round(smooth * this.k)) : 0; }
    if (smooth) { const P = new THREE.CatmullRomCurve3(rings.map((r) => V(r))), out = []; for (let i = 0; i <= smooth; i++) { const t = i / smooth, f = t * (rings.length - 1), k = Math.min(rings.length - 2, Math.floor(f)), u = f - k, w = u * u * (3 - 2 * u), p = P.getPoint(t); out.push([p.x, p.y, p.z, rings[k][3] + (rings[k + 1][3] - rings[k][3]) * w, rings[k][4] + (rings[k + 1][4] - rings[k][4]) * w]); } rings = out; }
    if (cap) { const e = (r) => [r[0], r[1], r[2], 1e-5, 1e-5], a = rings[0], b = rings.at(-1); rings = [...(a[3] > 0.006 && !v01 ? [e(a), a.slice()] : []), ...rings, ...(b[3] > 0.006 && !v01 ? [b.slice(), e(b)] : [])]; }
    const n = rings.length, pos = [], uv = [], idx = [], c = rings.map((r) => V(r)), T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), sd = V(side); let v = 0;
    const R = Math.max(...rings.map((r) => (r[3] + r[4]) / 2)), rep = Math.max(1, Math.round(R * 6.283 / uw));
    for (let i = 0; i < n; i++) {
      T.copy(c[Math.min(n - 1, i + 2)]).sub(c[Math.max(0, i - 2)]); if (T.lengthSq() < 1e-9) T.set(0, 1, 0); T.normalize(); A.copy(sd).addScaledVector(T, -sd.dot(T)).normalize(); B.crossVectors(A, T);
      if (i) v += Math.hypot(c[i].distanceTo(c[i - 1]), rings[i][3] - rings[i - 1][3]);
      for (let j = 0; j <= seg; j++) { const a = j / seg * 6.28319, [k, dy] = fn ? fn(a, i / (n - 1)) : [1, 0], x = Math.sin(a) * rings[i][3] * k, z = Math.cos(a) * rings[i][4] * k; pos.push(c[i].x + A.x * x + B.x * z, c[i].y + A.y * x + B.y * z + (dy || 0), c[i].z + A.z * x + B.z * z); uv.push(j / seg * rep, v01 ? i / (n - 1) : v / vl); }
    }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const N = g.attributes.normal; for (let i = 0; i < n; i++) { const a = i * (seg + 1), b = a + seg, q = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, q.x, q.y, q.z); N.setXYZ(b, q.x, q.y, q.z); }
    if (twin) { this.put(g, look); this.put(g.clone(), look, mirrorX); } else this.put(g, look);
    return this;
  }
  // Raised border around a limb given by its rings, centred at fraction t
  cuff(rings, t, w, look, { over = 1.12, twin, side, seg = 20, smooth = 40 } = {}) {
    const P = new THREE.CatmullRomCurve3(rings.map((r) => V(r))), at = (u) => { u = Math.min(1, Math.max(0, u)); const f = u * (rings.length - 1), k = Math.min(rings.length - 2, Math.floor(f)), e = f - k, s = e * e * (3 - 2 * e), p = P.getPoint(u); return [p.x, p.y, p.z, rings[k][3] + (rings[k + 1][3] - rings[k][3]) * s, rings[k][4] + (rings[k + 1][4] - rings[k][4]) * s]; };
    const d = w / P.getLength() / 2, out = []; for (const [u, k] of [[-1, 0.98], [-0.96, over], [-0.5, over + 0.03], [0.5, over + 0.03], [0.96, over], [1, 0.98]]) { const r = at(t + u * d); r[3] *= k; r[4] *= k; out.push(r); }
    return this.loft(out, look, { twin, side, seg, uw: 0.62 * Math.max(0.05, w * 1.6), v01: true });
  }
  // Flame-shaped plate (kanok): base at the origin, growing along +y, curling to +x
  flame(w, h, look, M, { twin = false, depth = 0.05 } = {}) {
    const s = new THREE.Shape(), W = w, H = h; s.moveTo(-W * 0.42, 0); s.bezierCurveTo(-W * 0.75, H * 0.25, -W * 0.55, H * 0.5, -W * 0.28, H * 0.66); s.bezierCurveTo(-W * 0.02, H * 0.8, W * 0.05, H * 0.92, W * 0.3, H); s.bezierCurveTo(W * 0.32, H * 0.86, W * 0.3, H * 0.76, W * 0.2, H * 0.66); s.quadraticCurveTo(W * 0.42, H * 0.66, W * 0.62, H * 0.74); s.bezierCurveTo(W * 0.58, H * 0.58, W * 0.46, H * 0.48, W * 0.34, H * 0.44); s.quadraticCurveTo(W * 0.52, H * 0.4, W * 0.72, H * 0.44); s.bezierCurveTo(W * 0.68, H * 0.22, W * 0.56, H * 0.1, W * 0.42, 0); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: this.q > 0.6, bevelSize: depth * 0.35, bevelThickness: depth * 0.35, bevelSegments: 1, curveSegments: this.q > 0.6 ? 6 : 2 }); g.translate(0, 0, -depth / 2);
    const u = g.attributes.uv, k = 1 / Math.max(w, 0.05) * 0.9; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * k + 0.5, u.getY(i) * k);
    if (twin) { this.put(g.clone(), look, M); return this.put(g, look, mirrorX.clone().multiply(M)); } return this.put(g, look, M);
  }
  ball(p, r, look, seg = 12) { const g = new THREE.SphereGeometry(1, Math.max(6, seg * this.k | 0), Math.max(4, seg * 0.7 * this.k | 0)); return this.put(g, look, at(p, [0, 0, 0], Array.isArray(r) ? r : [r, r, r])); }
  // Fist closed around an upright shaft of radius R at p, coming from the +x side (dir 1) or -x (dir -1)
  fist(p, R, k, look, turn = 0, dir = 1) { const s = Math.max(R * 1.08, k * 1.75); return this.put(fistGeo(this.q < 1 ? 16 : 54).clone(), look, at(p, [0, turn, 0], [s * dir, s, s])); }
  done() { const g = mergeGeometries(this.g.map((q) => { for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color', 'acc', 'lay'].includes(k)) q.deleteAttribute(k); if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q; })); this.g = null; return g; }
}
const fistGeo = (res) => once('fist' + res, () => { const y = (i) => 0.93 - i * 0.62 - (i === 3 ? -0.05 : 0), g = meshField(field([
  ell([1.42, 0.02, -0.12], [0.5, 1.22, 0.85], 0, 0.3), cap([1.55, -0.05, -0.35], [2.3, -0.2, -1.0], 0.72, 0.66, 0, 0.35),
  ...[0, 1, 2, 3].flatMap((i) => { const r = i === 3 ? 0.27 : 0.315; return [cap([1.62, y(i), 0.35], [1.12, y(i), 1.28], r, r * 1.04, 0, 0.16), cap([1.12, y(i), 1.28], [-0.05, y(i) - 0.02, 1.5], r * 1.02, r * 0.95, 0, 0.05), cap([-0.05, y(i) - 0.02, 1.5], [-0.95, y(i) - 0.03, 1.0], r * 0.94, r * 0.8, 0, 0.05), ell([1.28, y(i), 1.24], [0.3, 0.27, 0.3], 0, 0.1)]; }),
  cap([1.35, 1.0, -0.1], [1.05, 1.42, 0.75], 0.4, 0.34, 0, 0.25), cap([1.05, 1.42, 0.75], [0.25, 1.5, 1.35], 0.32, 0.27, 0, 0.08), cap([0.25, 1.5, 1.35], [-0.35, 1.38, 1.38], 0.26, 0.2, 0, 0.05),
]), res); const q = tint(g, ['#ffffff']); q.userData.tone = true; return q; });
const mirrorX = new THREE.Matrix4().makeScale(-1, 1, 1);
const at = (p, r = [0, 0, 0], s = [1, 1, 1]) => new THREE.Matrix4().compose(V(p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), V(s));
const applied = Fig.prototype.put; // mirrored parts need their triangles turned round
Fig.prototype.put = function (geo, look, M) { applied.call(this, geo, look, M); if (M && M.determinant() < 0) { const a = this.g.at(-1).index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } } return this; };

const cache = new Map(), once = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
// Build a figure at two levels of detail
const twoLevels = (key, build, far = 0.4) => once(key, () => { const g = build(new Fig(1)).done(); g.userData.far = build(new Fig(far)).done(); return g; });

/* ---- giant guardians ---- */
// Head, centred between the eyes; 0.8 m wide. Relief only: the painted lines are drawn by yakFace.
const yakHead = (res) => once('yakhead' + res, () => {
  const g = meshField(field([
    ell([0, 0.06, -0.03], [0.39, 0.4, 0.36], 0, 0.05), ell([0, -0.17, 0.05], [0.37, 0.21, 0.31], 0, 0.1),
    ...mirror([ell([0.25, -0.13, 0.16], [0.15, 0.13, 0.15], 0, 0.06), ell([0.165, 0.075, 0.285], [0.098, 0.088, 0.085], 0, 0.02),
      cap([0.045, 0.125, 0.37], [0.17, 0.205, 0.345], 0.034, 0.036, 0, 0.03), cap([0.17, 0.205, 0.345], [0.34, 0.245, 0.17], 0.036, 0.016, 0, 0.03),
      ell([0.085, -0.055, 0.39], [0.062, 0.05, 0.05], 0, 0.02), cap([0.1, -0.1, 0.38], [0.27, -0.165, 0.29], 0.026, 0.022, 0, 0.025), cap([0.27, -0.165, 0.29], [0.3, -0.235, 0.24], 0.022, 0.016, 0, 0.02),
      cap([0, -0.29, 0.34], [0.2, -0.262, 0.29], 0.03, 0.024, 0, 0.03), cap([0.165, -0.245, 0.33], [0.195, -0.1, 0.395], 0.026, 0.005, 1, 0.006)]),
    ell([0, -0.02, 0.4], [0.07, 0.07, 0.075], 0, 0.03), cap([0, 0.12, 0.36], [0, 0.02, 0.4], 0.035, 0.05, 0, 0.04), ell([0, -0.37, 0.22], [0.13, 0.07, 0.12], 0, 0.06),
    ell([0, -0.2, 0.3], [0.2, 0.055, 0.08], 0, 0.02),
  ]), res), p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) + 0.5; uv[i * 2 + 1] = p.getY(i) + 0.5; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
});
const faces = {};
function yakFace(skin) {
  if (faces[skin]) return faces[skin];
  const W = 1024, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'), k = C(skin), hsl = {}; k.getHSL(hsl); g.fillStyle = skin; g.fillRect(0, 0, W, W);
  const light = hsl.l > 0.7, ink = light ? '#1d4a37' : '#10130f', rim = light ? '#2c7a58' : hsl.h > 0.2 && hsl.h < 0.5 ? '#0f3d25' : '#1d2a5c', cream = '#f2e6c9', gold = '#d9a03a', red = '#a81f22';
  const X = (x) => (x + 0.5) * W, Y = (y) => (0.5 - y) * W;
  g.lineCap = g.lineJoin = 'round';
  const both = (f) => { for (const m of [1, -1]) f(m); };
  const curve = (pts, list) => both((m) => { for (const [w, col] of list) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(X(pts[0][0] * m), Y(pts[0][1])); for (let i = 1; i + 1 < pts.length; i += 2) g.quadraticCurveTo(X(pts[i][0] * m), Y(pts[i][1]), X(pts[i + 1][0] * m), Y(pts[i + 1][1])); g.stroke(); } });
  const TRI = [[30, ink], [21, gold], [11, rim], [4, cream]], DUO = [[17, ink], [9, gold]], FINE = [[7, light ? rim : cream]];
  // brows, cheek whorls, jaw line
  curve([[0.03, 0.12], [0.1, 0.235], [0.2, 0.225], [0.3, 0.22], [0.37, 0.3]], [[52, ink], [42, gold], [30, rim], [10, cream]]);
  curve([[0.05, 0.19], [0.13, 0.3], [0.24, 0.29], [0.32, 0.28], [0.37, 0.36]], DUO); curve([[0.02, 0.23], [0.06, 0.33], [0, 0.35]], DUO);
  curve([[0.11, -0.095], [0.2, -0.06], [0.3, -0.1], [0.4, -0.16], [0.36, -0.27], [0.3, -0.36], [0.16, -0.355]], TRI);
  curve([[0.32, 0.02], [0.42, 0.0], [0.41, -0.12], [0.41, -0.28], [0.27, -0.38], [0.14, -0.43], [0, -0.41]], TRI);
  curve([[0.3, -0.15], [0.34, -0.22], [0.27, -0.29]], DUO); curve([[0.27, -0.055], [0.33, -0.02], [0.35, -0.08]], DUO); curve([[0.36, 0.1], [0.42, 0.14], [0.4, 0.22]], DUO); curve([[0.34, 0.08], [0.39, 0.06], [0.4, 0.01]], FINE);
  curve([[0.02, -0.345], [0.08, -0.31], [0.1, -0.355], [0.1, -0.39], [0.06, -0.38]], DUO); curve([[0.04, 0.06], [0.07, 0.02], [0.05, -0.02]], FINE);
  // nose
  both((m) => { g.strokeStyle = ink; g.lineWidth = 10; g.beginPath(); g.arc(X(0.09 * m), Y(-0.055), 36, 0, 7); g.stroke(); g.strokeStyle = gold; g.lineWidth = 5; g.beginPath(); g.arc(X(0.09 * m), Y(-0.055), 26, 0, 5); g.stroke(); g.fillStyle = '#240c0a'; g.beginPath(); g.ellipse(X(0.075 * m), Y(-0.088), 17, 9, 0, 0, 7); g.fill(); });
  // open mouth with teeth
  const mouth = (s) => { g.beginPath(); g.moveTo(X(-0.285), Y(-0.175)); g.quadraticCurveTo(X(-0.17), Y(-0.105 + s), X(0), Y(-0.125 + s)); g.quadraticCurveTo(X(0.17), Y(-0.105 + s), X(0.285), Y(-0.175)); g.quadraticCurveTo(X(0.22), Y(-0.285 - s), X(0), Y(-0.262 - s)); g.quadraticCurveTo(X(-0.22), Y(-0.285 - s), X(-0.285), Y(-0.175)); g.closePath(); };
  mouth(0.03); g.fillStyle = ink; g.fill(); mouth(0.022); g.fillStyle = gold; g.fill(); mouth(0.014); g.fillStyle = red; g.fill(); mouth(-0.016); g.fillStyle = '#4a0f12'; g.fill();
  for (let i = -4; i <= 4; i++) { const x = i * 0.04, big = Math.abs(i) === 3; g.fillStyle = '#f6f0de'; g.strokeStyle = '#6b5a40'; g.lineWidth = 3; g.beginPath(); g.roundRect(X(x - 0.0185), Y(-0.148 + Math.abs(i) * 0.0035), 0.037 * W, (big ? 0.062 : 0.04) * W, 9); g.fill(); g.stroke(); if (Math.abs(i) < 4) { g.beginPath(); g.roundRect(X(x - 0.017), Y(-0.212), 0.034 * W, 0.03 * W, 8); g.fill(); g.stroke(); } }
  // glaring eyes
  both((m) => { const x = X(0.165 * m), y = Y(0.073); const eye = (s) => { g.beginPath(); g.moveTo(x - m * -0.115 * W * s, y - 0.03 * W * s); g.quadraticCurveTo(x, y - 0.115 * W * s, x + m * -0.1 * W * s, y + 0.035 * W * s); g.quadraticCurveTo(x, y + 0.095 * W * s, x - m * -0.115 * W * s, y - 0.03 * W * s); }; eye(1.12); g.fillStyle = ink; g.fill(); eye(1); g.fillStyle = gold; g.fill(); eye(0.88); g.fillStyle = '#fbf8ef'; g.fill(); eye(0.88); g.save(); g.clip(); g.fillStyle = light ? '#1e46a8' : '#7c3a16'; g.beginPath(); g.arc(x, y + 4, 38, 0, 7); g.fill(); g.fillStyle = '#080808'; g.beginPath(); g.arc(x, y + 4, 24, 0, 7); g.fill(); g.restore(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 10, y - 9, 7, 0, 7); g.fill(); });
  g.fillStyle = gold; g.beginPath(); g.moveTo(X(0), Y(0.2)); g.lineTo(X(0.028), Y(0.15)); g.lineTo(X(0), Y(0.1)); g.lineTo(X(-0.028), Y(0.15)); g.fill(); g.fillStyle = red; g.beginPath(); g.arc(X(0), Y(0.15), 11, 0, 7); g.fill();
  // the tusks are modelled, keep the paint off them
  const t = new THREE.CanvasTexture(shrink(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }); m.name = 'yakface'; litAtNight(m, 'figure'); return (faces[skin] = m);
}
const small = (skin) => once('small' + skin, () => { const g = yakHead(26).clone(); return g; });

// Guardian facing +z, 6.25 m to the crown tip. crown: bamboo | naga | cock | royal | tower (extra heads in the crown)
export function yaksha({ skin, armour: tone, cloth, accent = '#cdb67c', second = '#264a68', armour = '#' + C(tone).multiplyScalar(0.62).getHexString(), crown = 'bamboo', trunk = false, heads = 0 }) {
  const gold = { c: '#a8691c', l: 'flame', a: accent, m: 0.35, h: 0.012 }, band = { c: second, a: accent, l: 'band', h: 0.014 }, band2 = { c: cloth, a: armour, l: 'band', h: 0.014 }, body = { c: armour, a: accent, l: 'flowers', h: 0.014 }, flesh = { c: skin }, net = { c: second, a: accent, l: 'net', h: 0.012 }, wave = { c: armour, a: accent, l: 'wave', h: 0.012 }, pet = { c: second, a: armour, l: 'petals', h: 0.02 }, lining = { c: '#8e1f1f' };
  const key = `yak${skin}${armour}${crown}${heads}${trunk}`;
  const build = (f) => {
    const hem = (a, n, d) => [1 + d * Math.abs(Math.sin(a * n)), 0];
    // trunk of the body
    f.loft([[0, 2.55, 0, 0.6, 0.45], [0, 2.8, 0, 0.55, 0.42], [0, 3.1, 0.01, 0.6, 0.43], [0, 3.5, 0.02, 0.74, 0.48], [0, 3.8, 0, 0.8, 0.46], [0, 4.0, -0.01, 0.66, 0.38], [0, 4.14, 0, 0.32, 0.28]], body, { seg: 32, smooth: 16, uw: 0.6, vl: 0.6 });
    f.loft([[0, 4.02, 0, 0.3, 0.27], [0, 4.2, 0.01, 0.265, 0.25], [0, 4.45, 0.04, 0.28, 0.26]], flesh, { seg: 22 });
    // breast plate lines and midriff
    for (const [d, r, look] of [[0, 0.05, gold], [0.085, 0.028, band]]) f.loft([[0.62, 3.9 - d, 0.24, r, r * 0.7], [0.55, 3.6 - d, 0.35, r, r * 0.7], [0.34, 3.4 - d, 0.42, r, r * 0.7], [0, 3.3 - d, 0.46, r, r * 0.7]], look, { twin: true, seg: 8, smooth: 14, uw: 0.2, vl: 0.3 });
    f.loft([[0, 2.98, 0.01, 0.6, 0.45], [0, 3.02, 0.01, 0.635, 0.475], [0, 3.17, 0.015, 0.665, 0.49], [0, 3.21, 0.015, 0.63, 0.46]], band2, { seg: 36, uw: 0.3, v01: true });
    // layered collar with pointed edge
    f.loft([[0, 4.17, 0, 0.3, 0.28], [0, 4.13, 0, 0.44, 0.38], [0, 3.99, 0.02, 0.72, 0.5], [0, 3.8, 0.05, 0.8, 0.56]], pet, { seg: 40, uw: 0.9, v01: true, fn: (a, t) => [1 + 0.03 * t, -0.17 * t * t * Math.pow(Math.max(0, Math.cos(a)), 6) - 0.05 * t * t * Math.abs(Math.sin(a * 5))] });
    f.loft([[0, 4.2, 0, 0.29, 0.27], [0, 4.21, 0, 0.35, 0.32], [0, 4.12, 0, 0.5, 0.42], [0, 4.07, 0, 0.5, 0.42]], band, { seg: 32, uw: 0.3, v01: true });
    // epaulettes: flames standing on the shoulders
    f.flame(0.5, 0.62, gold, at([0.72, 3.8, 0], [0.12, 0.25, -0.75]), { twin: true, depth: 0.09 }).flame(0.36, 0.42, { ...gold, c: '#8e1f1f' }, at([0.74, 3.8, -0.1], [0.1, 0.2, -0.7]), { twin: true, depth: 0.05 });
    // arms: elbows out, both fists on the club
    const arm = [[0.76, 3.84, -0.02, 0.27, 0.27], [0.98, 3.6, -0.02, 0.29, 0.28], [1.1, 3.22, 0.04, 0.255, 0.25], [1.02, 2.98, 0.22, 0.225, 0.22], [0.74, 2.99, 0.48, 0.2, 0.195], [0.46, 3.0, 0.68, 0.16, 0.155]];
    f.loft(arm, wave, { twin: true, seg: 22, smooth: 22, side: [0, 0, 1], uw: 0.5, vl: 0.62 }); f.ball([0.8, 3.82, 0], [0.3, 0.27, 0.29], body, 18).ball([-0.8, 3.82, 0], [0.3, 0.27, 0.29], body, 18);
    for (const [t, w, look, o] of [[0.27, 0.17, band, 1.13], [0.4, 0.08, gold, 1.12], [0.57, 0.13, band2, 1.1], [0.86, 0.16, band, 1.22], [0.96, 0.08, gold, 1.25]]) f.cuff(arm, t, w, look, { over: o, twin: true, side: [0, 0, 1], seg: 22 });
    f.fist([0, 3.2, 0.9], 0.13, 0.082, flesh, 0.25, 1).fist([0, 2.76, 0.9], 0.13, 0.082, flesh, -0.25, -1);
    f.loft([[0.62, 3.02, 0.56, 0.12, 0.12], [0.42, 3.08, 0.68, 0.11, 0.11], [0.2, 3.17, 0.78, 0.1, 0.1]], flesh, { side: [0, 0, 1], seg: 14, smooth: 6 }).loft([[-0.62, 2.98, 0.56, 0.12, 0.12], [-0.42, 2.88, 0.68, 0.11, 0.11], [-0.2, 2.77, 0.78, 0.1, 0.1]], flesh, { side: [0, 0, 1], seg: 14, smooth: 6 });
    // tusks
    f.loft([[0.17, 4.42, 0.37, 0.028, 0.028], [0.2, 4.5, 0.42, 0.024, 0.024], [0.19, 4.6, 0.44, 0.004, 0.004]], { c: '#f3ecd8' }, { twin: true, seg: 8, smooth: 8 });
    // belt and three tiers of skirt
    f.loft([[0, 2.66, 0, 0.62, 0.48], [0, 2.69, 0, 0.67, 0.53], [0, 2.87, 0, 0.64, 0.5], [0, 2.9, 0, 0.58, 0.45]], band, { seg: 40, uw: 0.32, v01: true }); f.ball([0, 2.78, 0.54], [0.17, 0.15, 0.08], gold, 14).ball([0, 2.78, 0.61], [0.07, 0.07, 0.04], lining, 10);
    const tier = (y0, y1, a, b, look) => { const [r0, z0] = a, [r1, z1] = b; f.loft([[0, y0, 0, r0, z0], [0, y0 * 0.6 + y1 * 0.4, 0, (r0 + r1) / 2, (z0 + z1) / 2], [0, y1, 0, r1, z1]], look, { seg: 44, smooth: 6, uw: 0.55, vl: 0.55, fn: (q, t) => hem(q, 5, 0.035 * t) }).loft([[0, y1 + 0.13, 0, r1 * 0.985, z1 * 0.985], [0, y1 + 0.11, 0, r1 * 1.035, z1 * 1.035], [0, y1 - 0.02, 0, r1 * 1.09, z1 * 1.09], [0, y1 - 0.03, 0, r1 * 0.9, z1 * 0.88]], band, { seg: 44, uw: 0.3, v01: true, fn: (q) => hem(q, 5, 0.035) }); };
    tier(2.42, 1.86, [0.74, 0.56], [0.97, 0.7], net); tier(2.7, 2.24, [0.62, 0.48], [0.88, 0.66], body);
    for (const [y, x, r] of [[2.26, 0.84, 0.3], [1.9, 0.94, 0.36]]) f.flame(r, r * 1.35, gold, at([x, y - 0.03, -0.02], [0, 0.2, -1.05]), { twin: true, depth: 0.07 });
    // breeches gathered at the knee
    const leg = [[0.4, 2.2, 0, 0.44, 0.44], [0.47, 1.8, 0.05, 0.46, 0.46], [0.52, 1.4, 0.06, 0.42, 0.42], [0.54, 1.18, 0.04, 0.3, 0.3]];
    f.loft(leg, body, { twin: true, seg: 26, smooth: 14, uw: 0.55, vl: 0.55 }); f.cuff(leg, 0.52, 0.12, band2, { over: 1.06, twin: true, seg: 28 });
    f.loft([[0.52, 1.52, 0.06, 0.43, 0.43], [0.53, 1.45, 0.06, 0.49, 0.49], [0.54, 1.3, 0.05, 0.53, 0.52], [0.54, 1.24, 0.05, 0.3, 0.3]], pet, { twin: true, seg: 28, uw: 0.8, v01: true, fn: (a, t) => [1 + 0.04 * Math.abs(Math.sin(a * 4)) * t, 0] });
    // flame tails sweeping out from the knees
    f.flame(0.62, 1.12, gold, at([0.72, 1.5, -0.12], [0, 0.35, -1.52]), { twin: true, depth: 0.1 }).flame(0.44, 0.8, { ...gold, c: armour, l: 'net' }, at([0.74, 1.5, -0.04], [0, 0.35, -1.46]), { twin: true, depth: 0.09 });
    // long front panels
    for (const [x, z, w, y1, look, tw] of [[0.24, 0.6, 0.17, 1.05, band2, true], [0, 0.66, 0.2, 0.9, band, false]]) f.loft([[x * 0.5, 2.66, z - 0.12, w * 0.7, 0.035], [x, 2.1, z + 0.06, w, 0.045], [x * 1.25, 1.5, z + 0.07, w * 1.12, 0.045], [x * 1.3, y1 + 0.2, z + 0.03, w * 1.2, 0.045], [x * 1.3, y1, z + 0.02, 0.02, 0.02]], look, { twin: tw, seg: 12, smooth: 14, uw: 0.7, vl: 0.42 });
    // shins, anklets, shoes with curled toes
    const shin = [[0.54, 1.3, 0.04, 0.22, 0.23], [0.55, 1.0, 0.0, 0.225, 0.235], [0.56, 0.62, 0, 0.175, 0.18], [0.56, 0.3, 0, 0.17, 0.19]];
    f.loft(shin, flesh, { twin: true, seg: 20, smooth: 10 }); f.cuff(shin, 0.17, 0.12, band, { over: 1.13, twin: true }); f.cuff(shin, 0.86, 0.14, band, { over: 1.2, twin: true }); f.cuff(shin, 0.73, 0.06, gold, { over: 1.14, twin: true });
    f.loft([[0.56, 0.15, -0.28, 0.02, 0.03], [0.56, 0.17, -0.24, 0.13, 0.16], [0.57, 0.19, 0, 0.18, 0.19], [0.59, 0.15, 0.3, 0.185, 0.15], [0.6, 0.12, 0.52, 0.14, 0.11], [0.605, 0.2, 0.7, 0.07, 0.06], [0.605, 0.36, 0.76, 0.012, 0.015]], gold, { twin: true, seg: 20, smooth: 18, uw: 0.4, vl: 0.4 });
    // club
    f.loft([[0, 0.02, 0.9, 0.2, 0.2], [0, 0.12, 0.9, 0.23, 0.23], [0, 0.26, 0.9, 0.19, 0.19], [0, 0.34, 0.9, 0.165, 0.165], [0, 1.6, 0.9, 0.15, 0.15], [0, 2.55, 0.9, 0.125, 0.125]], { c: second, a: accent, l: 'club', h: 0.012 }, { seg: 20, uw: 0.9, vl: 0.7 });
    for (const y of [0.32, 0.95, 1.6, 2.25, 2.6]) f.loft([[0, y - 0.06, 0.9, 0.15, 0.15], [0, y - 0.05, 0.9, 0.195, 0.195], [0, y + 0.05, 0.9, 0.195, 0.195], [0, y + 0.06, 0.9, 0.14, 0.14]], band2, { seg: 22, uw: 0.2, v01: true });
    f.loft([[0, 2.6, 0.9, 0.115, 0.115], [0, 3.42, 0.9, 0.115, 0.115], [0, 3.46, 0.9, 0.17, 0.17], [0, 3.55, 0.9, 0.18, 0.18], [0, 3.62, 0.9, 0.12, 0.12], [0, 3.72, 0.9, 0.13, 0.13], [0, 3.82, 0.9, 0.05, 0.05], [0, 3.95, 0.9, 0.004, 0.004]], { c: armour, a: accent, l: 'petals', h: 0.01 }, { seg: 20, uw: 0.7, vl: 0.3 });
    // helmet: jewelled brim, domed rows, then the emblem of each giant
    const cr = (rows, look, o = {}) => f.loft(rows.map(([y, r]) => [0, y, 0.0, r, r]), look, { seg: 30, uw: 0.5, ...o });
    cr([[4.9, 0.4], [4.92, 0.47], [5.05, 0.5], [5.08, 0.44]], { ...band, c: cloth }, { uw: 0.22, v01: true }); cr([[5.06, 0.47], [5.16, 0.45], [5.17, 0.4], [5.28, 0.37], [5.29, 0.31], [5.39, 0.27], [5.4, 0.21], [5.5, 0.17]], { c: '#b8772a', a: cloth, l: 'petals', m: 0.4, h: 0.02 }, { uw: 0.8, vl: 0.11 });
    f.flame(0.4, 0.72, gold, at([0.4, 4.56, -0.06], [0, -0.55, -0.24]), { twin: true, depth: 0.06 }); f.loft([[0.39, 4.85, 0.02, 0.05, 0.06], [0.41, 4.65, 0.03, 0.045, 0.06], [0.38, 4.42, 0.06, 0.03, 0.04]], gold, { twin: true, seg: 8 });
    const top = 5.5 + (heads > 1 ? 0.62 : heads ? 0.36 : 0);
    if (heads) { cr([[5.48, 0.17], [5.52, 0.13], [5.62, 0.13]], flesh); cr([[5.76, 0.17], [5.79, 0.22], [5.85, 0.22], [5.88, 0.12]], band, { uw: 0.2, v01: true }); if (heads > 1) cr([[5.86, 0.12], [5.95, 0.09]], flesh), cr([[6.08, 0.11], [6.1, 0.15], [6.14, 0.15], [6.17, 0.09]], band, { uw: 0.16, v01: true }); }
    const q = top - 5.5, tip = { c: '#b8772a', a: cloth, l: 'petals', m: 0.4, h: 0.012 };
    if (crown === 'bamboo') { const R = []; for (let i = 0; i < 5; i++) { const y = 5.48 + i * 0.135, r = 0.15 - i * 0.02; R.push([y, r], [y + 0.11, r * 0.8], [y + 0.125, r * 1.05]); } R.push([6.18, 0.05], [6.3, 0.004]); cr(R, tip, { uw: 0.4, vl: 0.135 }); }
    else if (crown === 'naga' || crown === 'cock') { cr([[5.48, 0.16], [5.6, 0.1], [5.72, 0.12], [5.8, 0.08]].map(([y, r]) => [y + q, r]), tip, { vl: 0.1 }); const n = crown === 'naga' ? [-0.16, 0, 0.16] : [0]; for (const x of n) f.loft([[x * 0.3, 5.74 + q, -0.02, 0.07, 0.07], [x, 5.95 + q, -0.07, 0.06, 0.07], [x * 1.1, 6.12 + q - Math.abs(x) * 0.6, 0.02, 0.075, 0.075], [x, 6.1 + q - Math.abs(x) * 0.6, 0.16, 0.03, 0.035]], { c: armour, a: accent, l: 'scales', h: 0.006 }, { seg: 12, smooth: 12, uw: 0.2, vl: 0.2 }).flame(0.13, 0.26, gold, at([x, 6.12 + q - Math.abs(x) * 0.6, 0], [0, -1.57, 0]), { depth: 0.04 }); }
    else cr([[5.48, 0.17], [5.56, 0.12], [5.6, 0.15], [5.68, 0.09], [5.72, 0.115], [5.8, 0.065], [5.84, 0.085], [5.92, 0.045], [6.3, 0.004]].map(([y, r]) => [y + q, r * (heads > 1 ? 0.75 : 1)]), tip, { uw: 0.4, vl: 0.12 });
    if (trunk) f.loft([[0, 4.7, 0.36, 0.1, 0.1], [0, 4.55, 0.52, 0.09, 0.09], [0, 4.3, 0.56, 0.075, 0.075], [0, 4.1, 0.6, 0.06, 0.06], [0, 4.06, 0.72, 0.045, 0.045]], flesh, { seg: 14, smooth: 16 });
    return f;
  };
  const geo = twoLevels(key, build, 0.45), kids = [{ p: [0, 4.68, 0.04], s: 1, r: 0 }];
  if (heads) { for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; kids.push({ p: [Math.sin(a) * 0.085, 5.67, Math.cos(a) * 0.085], s: 0.27, r: a }); } if (heads > 1) for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; kids.push({ p: [Math.sin(a) * 0.055, 6.0, Math.cos(a) * 0.055], s: 0.19, r: a }); } }
  return { geo, key, height: 6.3 + (heads > 1 ? 0.62 : heads ? 0.36 : 0), face: yakFace(skin), kids };
}

/* ---- human figures ---- */
// Serene Rattanakosin face. Chin y=0, top of skull y=1, about 0.7 wide, looking to +z. parts 0 skin 1 lips 2 eye 3 line 4 hair
export const facePrims = (s = 1, o = [0, 0, 0], hair = true, slot = [0, 1, 2, 3, 4], soft = false) => {
  const p = ([x, y, z]) => [x * s + o[0], y * s + o[1], z * s + o[2]], c = (a, b, r, r2, q, k) => cap(p(a), p(b), r * s, r2 * s, slot[q], k * s), e = (a, r, q, k) => ell(p(a), r.map((v) => v * s), slot[q], k * s);
  const path = (m, pts, r, q, k, carve) => pts.slice(1).map((b, i) => { const a = pts[i], g = c([a[0] * m, a[1], a[2]], [b[0] * m, b[1], b[2]], r[i], r[i + 1], q, k); return carve ? cut(g) : g; }), two = (f) => [1, -1].flatMap(f);
  return [e([0, 0.64, -0.06], [0.335, 0.365, 0.385], 0, 0.02), e([0, 0.47, 0.035], [0.305, 0.4, 0.3], 0, 0.1), e([0, 0.21, 0.09], [0.2, 0.17, 0.2], 0, 0.14), e([0, 0.09, 0.2], [0.075, 0.055, 0.065], 0, 0.09),
    ...two((m) => [e([0.16 * m, 0.35, 0.17], [0.13, 0.15, 0.125], 0, 0.12)]),
    ...two((m) => [cut(e([0.142 * m, 0.535, 0.405], [0.1, 0.05, 0.085], 0, 0.06))]),
    c([0, 0.6, 0.325], [0, 0.41, 0.405], 0.02, 0.03, 0, 0.05), e([0, 0.378, 0.415], [0.04, 0.034, 0.038], 0, 0.03),
    ...two((m) => [e([0.043 * m, 0.368, 0.378], [0.026, 0.023, 0.032], 0, 0.018), cut(e([0.024 * m, 0.346, 0.41], [0.012, 0.008, 0.012], 0, 0.006)),
      ...path(m, [[0.036, 0.575, 0.345], [0.062, 0.622, 0.342], [0.13, 0.662, 0.32], [0.21, 0.652, 0.268], [0.295, 0.575, 0.175]], [0.007, 0.0085, 0.009, 0.0075, 0.004], 0, 0.03),
      e([0.142 * m, 0.53, 0.278], [0.088, 0.052, 0.062], 0, 0.014), ...path(m, [[0.062, 0.548, 0.346], [0.14, 0.576, 0.34], [0.225, 0.55, 0.274]], [0.005, 0.0075, 0.005], 0, soft ? 0.026 : 0.012, true),
      ...(soft ? path(m, [[0.05, 0.512, 0.36], [0.095, 0.499, 0.358], [0.15, 0.498, 0.35], [0.2, 0.51, 0.318], [0.245, 0.528, 0.275]], [0.006, 0.0095, 0.0105, 0.0095, 0.005], 0, 0.022, true) : [e([0.142 * m, 0.508, 0.297], [0.07, 0.012, 0.043], 2, 0.004), ...path(m, [[0.058, 0.518, 0.345], [0.1, 0.514, 0.352], [0.15, 0.515, 0.345], [0.235, 0.532, 0.27]], [0.004, 0.0075, 0.0075, 0.004], 3, 0.006), ...path(m, [[0.062, 0.506, 0.345], [0.14, 0.488, 0.342], [0.225, 0.512, 0.275]], [0.004, 0.006, 0.004], 0, 0.012)]),
      ...path(m, [[0, 0.262, 0.376], [0.032, 0.272, 0.374], [0.07, 0.264, 0.35], [0.098, 0.266, 0.326]], [0.013, 0.0155, 0.011, 0.004], 1, 0.01), ...path(m, [[0, 0.226, 0.366], [0.045, 0.23, 0.356], [0.088, 0.25, 0.33]], [0.021, 0.017, 0.006], 1, 0.012),
      ...path(m, [[0, 0.246, 0.396], [0.05, 0.25, 0.378], [0.08, 0.257, 0.352], [0.104, 0.268, 0.324]], soft ? [0.0065, 0.0075, 0.0065, 0.004] : [0.003, 0.004, 0.0035, 0.002], 3, soft ? 0.016 : 0.006, true), cut(e([0.12 * m, 0.27, 0.33], [0.01, 0.012, 0.012], 0, 0.04)),
      ...path(m, [[0.325, 0.56, 0.01], [0.345, 0.655, -0.03], [0.365, 0.64, -0.085], [0.362, 0.5, -0.09], [0.345, 0.38, -0.03]], [0.014, 0.017, 0.018, 0.017, 0.014], 0, 0.012), c([0.32 * m, 0.6, -0.05], [0.325 * m, 0.4, -0.04], 0.034, 0.028, 0, 0.012), c([0.335 * m, 0.39, -0.02], [0.345 * m, 0.17, 0.0], 0.026, 0.032, 0, 0.02), cut(c([0.375 * m, 0.33, -0.0], [0.38 * m, 0.2, 0.01], 0.006, 0.009, 0, 0.01))]),
    ...(hair ? [e([0, 0.67, -0.075], [0.352, 0.375, 0.4], 4, 0.008)] : [])];
};
const FLESH = { gold: ['#d8ad5c', '#c49a4c', '#dcbc78', '#a3793a', '#9c7434'], bronze: ['#4a4a40', '#40403a', '#55554a', '#2c2c28', '#3c3c36'], white: ['#f1ece0', '#dccabb', '#fbf8f0', '#57483c', '#e4dccb'], painted: ['#efe2cc', '#a8322c', '#fbf8f0', '#2a1a12', '#1c1512'], green: ['#3a8f62', '#a8322c', '#fbf8f0', '#132018', '#1c1512'], stone: ['#8f958f', '#8a908a', '#9a9f98', '#5f645f', '#858a84'] };
const headGeo = (res, pal, hair = true) => once(`head${res}${pal}${hair}`, () => tint(once(`hd${res}${hair}${pal === 'gold' || pal === 'bronze'}`, () => meshField(field(facePrims(1, [0, 0, 0], hair, undefined, pal === 'gold' || pal === 'bronze')), res)), FLESH[pal]));
Fig.prototype.head = function (p, s, pal, { res = 84, hair = true, look = {}, r = [0, 0, 0] } = {}) { return this.put(headGeo(this.q < 1 ? 20 : res, pal, hair), look, at(p, r, [s, s, s])); };
// Open hand: wrist at p, fingers along dir, palm facing face
Fig.prototype.hand = function (p, dir, face, s, look, { side = 1, bend = 0.25 } = {}) {
  const D = V(dir).normalize(), N = V(face).addScaledVector(D, -V(face).dot(D)).normalize(), X = new THREE.Vector3().crossVectors(D, N).multiplyScalar(side), O = V(p), w = (x, y, z) => { const q = O.clone().addScaledVector(X, x * s).addScaledVector(D, y * s).addScaledVector(N, z * s); return [q.x, q.y, q.z]; }, sd = X.toArray();
  this.loft([[...w(0, -0.05, 0), 0.17 * s, 0.13 * s], [...w(0, 0.18, 0), 0.24 * s, 0.11 * s], [...w(0, 0.45, 0.01), 0.27 * s, 0.09 * s], [...w(0, 0.56, 0.02), 0.2 * s, 0.05 * s]], look, { side: sd, seg: 10, smooth: 6 });
  if (this.q < 1) return this.loft([[...w(0, 0.5, 0), 0.24 * s, 0.07 * s], [...w(0, 1.05, bend * 0.3), 0.14 * s, 0.04 * s]], look, { side: sd, seg: 6 });
  [[-0.2, 0.42], [-0.07, 0.52], [0.065, 0.5], [0.195, 0.4]].forEach(([x, l]) => this.loft([[...w(x, 0.45, 0.01), 0.066 * s, 0.066 * s], [...w(x * 1.05, 0.5 + l * 0.5, 0.02 + bend * 0.1), 0.06 * s, 0.058 * s], [...w(x * 1.05, 0.5 + l, bend * 0.4), 0.04 * s, 0.035 * s], [...w(x * 1.05, 0.52 + l, bend * 0.42), 0.003, 0.003]], look, { side: sd, seg: 7 }));
  return this.loft([[...w(-0.18, 0.12, 0.03), 0.085 * s, 0.085 * s], [...w(-0.34, 0.36, 0.12), 0.07 * s, 0.065 * s], [...w(-0.36, 0.6, 0.15), 0.045 * s, 0.045 * s], [...w(-0.36, 0.64, 0.15), 0.003, 0.003]], look, { side: sd, seg: 7 });
};
Fig.prototype.foot = function (p, turn, s, look) { const c = Math.cos(turn), n = Math.sin(turn), w = (x, y, z) => [p[0] + (x * c + z * n) * s, p[1] + y * s, p[2] + (z * c - x * n) * s]; return this.loft([[...w(0, 0.12, -0.3), 0.02 * s, 0.03 * s], [...w(0, 0.16, -0.26), 0.13 * s, 0.13 * s], [...w(0, 0.22, 0), 0.16 * s, 0.2 * s], [...w(0, 0.13, 0.35), 0.19 * s, 0.12 * s], [...w(0, 0.08, 0.6), 0.17 * s, 0.075 * s], [...w(0, 0.06, 0.72), 0.03 * s, 0.02 * s]], look, { seg: 12, smooth: 10, side: [c, 0, -n] }); };
// Rings [x,y,z,rx,rz] of a limb through its joints
const limb = (pts, r) => pts.map((p, i) => [...p, r[i], r[i]]);
const J = { c: '#c98a2c', a: '#a3272b', l: 'band', m: 0.75, h: 0.004 }; // jewelled gold trim
Fig.prototype.crown = function ([x, y, z], s, look = J, tall = 1) {
  const R = (rows, l, o) => this.loft(rows.map(([a, r]) => [x, y + a * s * (a > 0.3 ? tall : 1), z, r * s, r * s]), { ...look, ...l }, { seg: 22, ...o });
  R([[-0.06, 0.38], [-0.05, 0.43], [0.07, 0.45], [0.09, 0.38]], {}, { uw: 0.3 * s, v01: true }); R([[0.08, 0.41], [0.18, 0.38], [0.19, 0.32], [0.3, 0.27], [0.31, 0.22]], { l: 'petals' }, { uw: 0.7 * s, vl: 0.12 * s });
  const S1 = []; for (let i = 0; i < 6; i++) { const a = 0.31 + i * 0.1, r = 0.2 - i * 0.028; S1.push([a, r * 0.8], [a + 0.03, r * 1.12], [a + 0.05, r * 1.08], [a + 0.09, r * 0.72]); } S1.push([0.95, 0.035], [1.0, 0.045], [1.5, 0.004]); R(S1, { l: 'wave' }, { uw: 0.3 * s, vl: 0.2 * s, seg: 14 });
  return this.flame(0.2 * s, 0.6 * s, { ...look, l: 'flame' }, at([x + 0.35 * s, y - 0.42 * s, z], [0, -0.5, -0.2]), { twin: x === 0, depth: 0.05 * s });
};
// Bare torso with necklace, sashes and belt. All positions for a figure 1 unit tall.
Fig.prototype.torso = function (skin, { trim = J, waist = 0.45, dy = 0, w = 1, chest = true } = {}) {
  const Y = (y) => y + dy; this.loft([[0, Y(waist - 0.03), 0, 0.074 * w, 0.056], [0, Y(0.5), 0.002, 0.06 * w, 0.047], [0, Y(0.545), 0.005, 0.066 * w, 0.049], [0, Y(0.6), 0.006, 0.087 * w, 0.054], [0, Y(0.64), 0, 0.094 * w, 0.048], [0, Y(0.668), -0.002, 0.07 * w, 0.036], [0, Y(0.688), 0, 0.028, 0.027], [0, Y(0.72), 0, 0.0235, 0.024], [0, Y(0.765), -0.004, 0.023, 0.025]], skin, { seg: 24, smooth: 18 });
  for (const m of [1, -1]) this.ball([0.036 * m * w, Y(0.612), 0.03], [0.046 * w, 0.03, 0.022], skin, 12);
  if (!chest) return this;
  this.loft([[0, Y(0.698), 0, 0.03, 0.028], [0, Y(0.692), 0, 0.046, 0.042], [0, Y(0.668), 0.002, 0.075 * w, 0.052], [0, Y(0.635), 0.006, 0.092 * w, 0.064]], { ...trim, l: 'petals' }, { seg: 28, uw: 0.12, v01: true, fn: (a, t) => [1, -0.035 * t * t * Math.pow(Math.max(0, Math.cos(a)), 4) + 0.012 * t * Math.pow(Math.sin(a), 2)] });
  this.loft([[0.085 * w, Y(0.645), 0.02, 0.008, 0.005], [0.06 * w, Y(0.585), 0.054, 0.008, 0.005], [0, Y(0.54), 0.058, 0.009, 0.005]], { ...trim, l: 'wave' }, { twin: true, seg: 6, smooth: 8, uw: 0.05, vl: 0.05 }).ball([0, Y(0.54), 0.06], [0.018, 0.02, 0.008], trim, 8);
  return this.loft([[0, Y(waist - 0.012), 0, 0.076 * w, 0.058], [0, Y(waist - 0.01), 0, 0.083 * w, 0.065], [0, Y(waist + 0.018), 0, 0.08 * w, 0.062], [0, Y(waist + 0.02), 0, 0.07 * w, 0.052]], trim, { seg: 26, uw: 0.07, v01: true });
};
Fig.prototype.arm = function (pts, skin, { trim = J, r = [0.03, 0.026, 0.023, 0.016], twin = false, bands = [0.24, 0.92], sleeve } = {}) {
  const side = [0, 0, 1], q = [pts[0], pts[0].map((v, i) => v * 0.45 + pts[1][i] * 0.55), pts[1], pts[2]], R = limb(q, r); this.loft(R, sleeve || skin, { twin, seg: 14, smooth: 16, side, uw: 0.09, vl: 0.09 }); this.ball(pts[0], r[0] * 1.06, sleeve || skin, 12); if (twin) this.ball([-pts[0][0], pts[0][1], pts[0][2]], r[0] * 1.06, sleeve || skin, 12);
  for (const t of bands) this.cuff(R, t, 0.024, trim, { over: 1.16, twin, side, seg: 14 }); return this;
};
const PAIR = (f) => { f(1); f(-1); };

/* ---- Buddha images ---- */
const curls = (f, look, o, s) => { if (f.q < 1) return; const g = new THREE.ConeGeometry(1, 1.5, Q.lite ? 5 : 7, Q.lite ? 1 : 2); { const q = g.attributes.position; for (let i = 0; i < q.count; i++) if (Math.abs(q.getY(i)) < 0.1) q.setXYZ(i, q.getX(i) * 1.55, 0.05, q.getZ(i) * 1.55); g.translate(0, 0.35, 0); g.computeVertexNormals(); } const up = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), tw = new THREE.Quaternion(), put = (c, r, k) => f.put(g.clone(), look, new THREE.Matrix4().compose(new THREE.Vector3(o[0] + c[0] + D.x * r[0] * s, o[1] + c[1] + D.y * r[1] * s, o[2] + c[2] + D.z * r[2] * s), tw.setFromUnitVectors(up, D), new THREE.Vector3(k, k, k).multiplyScalar(s)));
  const n = 760; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996, r = Math.sqrt(1 - y * y); D.set(Math.cos(a) * r, y, Math.sin(a) * r); if (y < (D.z > 0 ? 0.36 + D.z * 0.2 - Math.abs(D.x) * 0.42 : -0.6 - D.z * 0.1) || (Math.abs(D.x) > 0.9 && y < 0.05)) continue; put([0, 0.67 * s, -0.075 * s], [0.35, 0.373, 0.398], 0.0235); }
  for (let i = 0; i < 120; i++) { const y = 1 - (i + 0.5) / 120, a = i * 2.39996, r = Math.sqrt(1 - y * y); D.set(Math.cos(a) * r, y, Math.sin(a) * r); put([0, 1.0 * s, -0.09 * s], [0.175, 0.16, 0.175], 0.022); } };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
// Seated image, lap 1 wide. The robe is its own layer: bare right shoulder, hem along the chest, folded sash, folds from the shoulder.
const seatBody = (mudra, dressed) => {
  const down = mudra !== 'samadhi', c = cap, e = ell;
  const torso = [e([0, 0.17, -0.02], [0.2, 0.13, 0.155], 0, 0.07), c([0, 0.24, -0.01], [0, 0.45, 0], 0.125, 0.13, 0, 0.09), e([0, 0.59, 0], [0.205, 0.15, 0.118], 0, 0.1), c([-0.2, 0.69, -0.015], [0.2, 0.69, -0.015], 0.06, 0.06, 0, 0.09), ...mirror([e([0.09, 0.61, 0.075], [0.085, 0.06, 0.045], 0, 0.06)])];
  const legs = [...mirror([c([0.13, 0.13, -0.02], [0.4, 0.1, 0.12], 0.118, 0.094, 1, 0.07)]), c([0.4, 0.095, 0.13], [-0.16, 0.072, 0.285], 0.08, 0.05, 1, 0.04), c([-0.4, 0.1, 0.13], [0.13, 0.146, 0.262], 0.08, 0.05, 1, 0.022)];
  const armL = [c([0.225, 0.675, -0.015], [0.292, 0.42, -0.035], 0.06, 0.05, 1, 0.07), c([0.292, 0.42, -0.035], [0.11, 0.245, 0.19], 0.049, 0.034, 1, 0.035)], tip = (i) => Math.abs(i - 1.3) * 0.012;
  const skinF = field([...torso, c([0, 0.7, -0.005], [0, 0.84, 0.0], 0.069, 0.062, 0, 0.05),
    ...mirror([c([0.02, 0.7, 0.075], [0.15, 0.72, 0.04], 0.012, 0.01, 0, 0.05)]), c([0, 0.68, 0.112], [0, 0.45, 0.13], 0.001, 0.001, 0, 0.001),
    c([0.12, 0.15, 0.262], [0.24, 0.155, 0.268], 0.04, 0.036, 0, 0.03), c([0.24, 0.158, 0.268], [0.325, 0.172, 0.25], 0.034, 0.02, 0, 0.03), ...[0, 1, 2, 3, 4].map((i) => c([0.315, 0.158 + i * 0.012, 0.264 - i * 0.008], [0.35 + (i === 4 ? 0.012 : 0), 0.16 + i * 0.013, 0.258 - i * 0.008], 0.011, 0.0085, 0, 0.004)), c([-0.2, 0.065, 0.29], [-0.3, 0.055, 0.262], 0.036, 0.022, 0, 0.03),
    c([0.13, 0.25, 0.18], [0.05, 0.23, 0.228], 0.032, 0.023, 0, 0.03), e([0.015, 0.222, 0.238], [0.062, 0.02, 0.045], 0, 0.02), ...[0, 1, 2, 3].flatMap((i) => [c([-0.025, 0.224, 0.208 + i * 0.021], [-0.075 + tip(i), 0.224, 0.214 + i * 0.022], 0.0118, 0.0105, 0, 0.004), c([-0.075 + tip(i), 0.224, 0.214 + i * 0.022], [-0.118 + tip(i), 0.214, 0.218 + i * 0.022], 0.0105, 0.007, 0, 0.004)]), c([0.03, 0.236, 0.2], [-0.03, 0.252, 0.2], 0.013, 0.008, 0, 0.012),
    ...(down ? [c([-0.225, 0.675, -0.015], [-0.312, 0.42, 0.0], 0.06, 0.047, 0, 0.08), c([-0.312, 0.42, 0.0], [-0.352, 0.265, 0.17], 0.046, 0.03, 0, 0.035), c([-0.352, 0.265, 0.17], [-0.36, 0.215, 0.232], 0.031, 0.026, 0, 0.03), e([-0.361, 0.2, 0.243], [0.042, 0.045, 0.023], 0, 0.04), ...[0, 1, 2, 3].flatMap((i) => { const x = -0.33 - i * 0.0205, z = 0.268 - i * 0.012; return [c([x, 0.19, z - 0.01], [x - 0.001, 0.125, z + 0.018], 0.0122, 0.011, 0, 0.004), c([x - 0.001, 0.125, z + 0.018], [x - 0.001, 0.062 + tip(i), z + 0.02], 0.011, 0.0068, 0, 0.004)]; }), c([-0.322, 0.225, 0.225], [-0.297, 0.15, 0.268], 0.0145, 0.0085, 0, 0.012)]
      : [c([-0.225, 0.675, -0.015], [-0.292, 0.42, -0.035], 0.06, 0.05, 0, 0.08), c([-0.292, 0.42, -0.035], [-0.09, 0.262, 0.195], 0.047, 0.031, 0, 0.035), e([-0.015, 0.25, 0.238], [0.062, 0.018, 0.045], 0, 0.014), ...[0, 1, 2, 3].map((i) => c([0.025, 0.25, 0.208 + i * 0.021], [0.115 - tip(i), 0.248, 0.216 + i * 0.022], 0.0115, 0.0075, 0, 0.004))])]);
  const wrapF = field([...torso, ...armL]), lowerF = field(legs), sy = 0.72, sx = 0.17;
  const make = (skin, wrap, lower) => { const robe = (x, y, z) => {
    const edge = (y - 0.52 - (x + 0.02) * 0.92 - (z > 0 ? 0 : 0.05 * Math.min(1, -z * 10))) * 0.736, r = Math.hypot(x - sx, y - sy), a = Math.atan2(y - sy, x - sx), pull = Math.max(0, 1 - Math.abs(r - 0.28) / 0.3), fold = pull * (dressed ? 0.0052 * Math.sin(a * 23) + 0.003 * Math.sin(a * 41 + r * 9) : 0.0011 * Math.sin(a * 23));
    let d = wrap(x, y, z) - (dressed ? 0.012 : 0.008) - fold; const cuff = 0.3 - ((x - 0.11) * 0.63 + (y - 0.245) * 0.6 - (z - 0.19) * 0.5) - 0.3; d = smax(d, edge, 0.01); if (x > 0.05 && z > 0.05 && y < 0.34) d = Math.max(d, cuff * 0.9);
    const rim = Math.abs(edge + 0.012); if (rim < 0.012) d = Math.min(d, smax(wrap(x, y, z) - (dressed ? 0.016 : 0.012), Math.abs(edge + 0.007) - 0.006, 0.008));
    if (z > 0) { const u = Math.abs(x - 0.105 - (y - 0.55) * 0.16) - 0.036, v = Math.max(0.36 - y, y - 0.74), w = wrap(x, y, z); d = Math.min(d, smax(w - 0.017 - (dressed ? 0.003 * Math.sin((x + y * 0.1) * 260) : 0), Math.max(u, v), 0.009)); }
    return d;
  };
  const cloth = (x, y, z) => { let d = lower(x, y, z) - 0.004; const k = Math.sin((y - z * 0.6 + Math.abs(x) * 0.35) * 95) * (dressed ? 0.0028 : 0.0007); d -= k * Math.min(1, Math.max(0, (z - 0.02) * 8)); return Math.min(d, robe(x, y, z)); };
  const f = (x, y, z) => smin(skin(x, y, z), cloth(x, y, z), 0.007); f.part = (x, y, z) => (cloth(x, y, z) < skin(x, y, z) ? 1 : 0); return f; };
  const f = make(skinF, wrapF, lowerF), all = [skinF, wrapF, lowerF]; f.key = 'seat' + mudra + dressed; f.near = (x, y, z, r) => make(...all.map((q) => q.near(x, y, z, r + 0.03))); f.min = [0, 1, 2].map((i) => Math.min(...all.map((q) => q.min[i])) - 0.02); f.max = [0, 1, 2].map((i) => Math.max(...all.map((q) => q.max[i])) + 0.02); return f;
};
const seatShape = (mudra, dressed, lo) => once('sb' + mudra + lo + dressed, () => meshField(seatBody(mudra, dressed), lo ? 32 : 136));
export const seated = (mudra, dressed = false) => twoLevels('seated' + mudra + dressed, (f) => {
  const lo = f.q < 1, gold = { m: 0.85 }, geo = tint(seatShape(mudra, dressed, lo), ['#d8ad5c', dressed ? '#d06a18' : '#d0a452']); f.put(geo, gold);
  if (dressed) { const l = f.g.at(-1).attributes.lay, part = geo.userData.parts2; for (let i = 0; i < l.count; i++) if (part[i] === 1) l.setXYZ(i, 0, 0.04, 0); } // cloth, not metal
  const s = 0.285, o = [0, 0.812, 0.006], hair = { c: '#ac8340', m: 0.85 }; f.head(o, s, 'gold', { res: 116, look: gold }); curls(f, hair, o, s); f.ball([0, o[1] + 1.0 * s, o[2] - 0.09 * s], [0.172 * s, 0.158 * s, 0.172 * s], hair, 14);
  const y = o[1] + 1.145 * s, z = o[2] - 0.09 * s; return f.loft([[0, y, z, 0.026, 0.026], [0, y + 0.012, z, 0.035, 0.035], [0, y + 0.024, z, 0.03, 0.03], [0, y + 0.03, z, 0.037, 0.037], [0, y + 0.05, z, 0.03, 0.03], [0, y + 0.1, z, 0.016, 0.018], [0, y + 0.23, z, 0.0012, 0.0012]], { ...gold, c: '#e0b866' }, { seg: 18, smooth: 26 });
}, 0.4);
// Crowned standing Buddha in royal attire, palms raised
export const standing = () => twoLevels('standing', (f) => {
  const skin = { c: '#d8ad5c', m: 0.85 }, orn = { c: '#c98a2c', a: '#8b5a18', m: 0.8, l: 'flame', h: 0.01 }, trim = { ...J, a: '#7a5116', h: 0.008 };
  PAIR((m) => { f.foot([0.04 * m, 0.02, 0], 0.12 * m, 0.1, skin); f.loft([[0.04 * m, 0.03, 0, 0.022, 0.022], [0.04 * m, 0.14, 0, 0.03, 0.03]], skin, { seg: 12 }); f.cuff([[0.04 * m, 0.03, 0, 0.022, 0.022], [0.04 * m, 0.14, 0, 0.028, 0.028]], 0.35, 0.02, trim, { over: 1.2, seg: 14 }); });
  f.loft([[0, 0.46, 0, 0.078, 0.062], [0, 0.4, 0, 0.09, 0.07], [0, 0.28, 0, 0.082, 0.066], [0, 0.16, 0, 0.076, 0.062], [0, 0.1, 0, 0.082, 0.066], [0, 0.098, 0, 0.05, 0.04]], orn, { seg: 30, smooth: 14, uw: 0.13, vl: 0.13 });
  for (let i = 0; i < 6; i++) f.flame(0.05, 0.085, orn, at([0.07 + i * 0.0015, 0.36 - i * 0.048, 0.01], [0, 0.25, -0.95 + i * 0.02]), { twin: true, depth: 0.012 }); f.flame(0.075, 0.13, orn, at([0.07, 0.1, 0.0], [0, 0.2, -0.75]), { twin: true, depth: 0.014 });
  f.loft([[0, 0.45, 0.066, 0.026, 0.006], [0, 0.3, 0.079, 0.03, 0.007], [0, 0.12, 0.076, 0.036, 0.007], [0, 0.085, 0.074, 0.003, 0.003]], trim, { seg: 10, smooth: 10, uw: 0.09, vl: 0.06 }); f.loft([[0.042, 0.44, 0.058, 0.014, 0.005], [0.05, 0.3, 0.07, 0.018, 0.005], [0.055, 0.17, 0.066, 0.022, 0.005], [0.055, 0.15, 0.065, 0.002, 0.002]], orn, { twin: true, seg: 8, smooth: 8, uw: 0.06, vl: 0.06 });
  f.torso({ ...orn, l: 'net', c: '#d79a38' }, { trim }); PAIR((m) => { f.arm([[0.098 * m, 0.643, 0], [0.128 * m, 0.53, -0.005], [0.105 * m, 0.6, 0.095]], skin, { trim, bands: [0.2, 0.93] }); f.hand([0.105 * m, 0.605, 0.098], [0, 1, 0.12], [0, 0, 1], 0.062, skin, { side: -m, bend: -0.05 }); f.flame(0.045, 0.075, orn, at([0.095 * m, 0.652, 0], [0, m > 0 ? 0 : Math.PI, m > 0 ? -0.7 : -0.7]), { depth: 0.012 }); f.loft([[0.128 * m, 0.53, 0.0, 0.007, 0.007], [0.13 * m, 0.49, 0, 0.004, 0.004], [0.13 * m, 0.47, 0, 0.012, 0.012], [0.13 * m, 0.42, 0, 0.009, 0.009]], trim, { seg: 8, uw: 0.03, vl: 0.03 }); });
  f.head([0, 0.722, 0.004], 0.108, 'gold', { hair: false, look: { m: 0.85 } }); return f.crown([0, 0.803, -0.002], 0.108, trim, 1.12);
}, 0.4);

/* ---- creatures and attendants, 1 unit tall, facing +z ---- */
const plume = (f, base, n, L0, w, look, { spread = 1.2, tilt = 0.4, twin = true, yaw = 0 } = {}) => { for (let i = 0; i < n; i++) { const t = i / (n - 1), l = L0 * (0.62 + 0.38 * Math.sin((0.25 + t * 0.6) * 3.14)); const g = new THREE.SphereGeometry(1, 8, 6); g.translate(0, 1, 0); const u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) * 0.4, u.getY(k) * 0.5); f.put(g, look, at([base[0], base[1] + t * 0.012, base[2] - t * 0.004], [-tilt, yaw, -spread * t - 0.25], [w, l / 2, w * 0.22])); if (twin) f.put(g.clone(), look, mirrorX.clone().multiply(at([base[0], base[1] + t * 0.012, base[2] - t * 0.004], [-tilt, yaw, -spread * t - 0.25], [w, l / 2, w * 0.22]))); } };
// kinnari | apsonsi | deva. pal: gold (gilded) or painted
export const celestial = (kind, pal = 'gold') => twoLevels('cel' + kind + pal, (f) => {
  const g = pal === 'gold', m = g ? 0.85 : 0, skin = { c: FLESH[pal][0], m: g ? 0.93 : 0 }, trim = { ...J, a: g ? '#9c2a24' : '#2f7a5c' }, cloth = { c: g ? '#cf9130' : '#3c7d64', a: g ? '#8e5c1a' : '#e7d9b0', l: 'net', m, h: 0.005 }, feather = { c: g ? '#dca038' : '#58987c', a: '#8e5c1a', l: 'feather', m, h: 0.006 }, scale = { ...feather, l: 'scales' }, fl = { ...trim, l: 'flame' };
  if (kind === 'deva') {
    PAIR((s) => f.foot([0.036 * s, 0, 0.01], 0.15 * s, 0.1, skin)); f.loft([[0, 0.46, 0, 0.078, 0.06], [0, 0.4, 0, 0.096, 0.072], [0, 0.25, 0, 0.078, 0.066], [0, 0.09, 0, 0.082, 0.068], [0, 0.045, 0, 0.094, 0.076], [0, 0.04, 0, 0.06, 0.05]], cloth, { seg: 28, smooth: 14, uw: 0.13, vl: 0.13, fn: (a, t) => [1 + 0.035 * t * Math.cos(a * 9), 0] }).loft([[0, 0.085, 0, 0.083, 0.069], [0, 0.082, 0, 0.09, 0.075], [0, 0.05, 0, 0.1, 0.082], [0, 0.046, 0, 0.08, 0.06]], trim, { seg: 28, uw: 0.08, v01: true });
    f.loft([[0, 0.45, 0.062, 0.024, 0.006], [0, 0.3, 0.076, 0.028, 0.007], [0, 0.12, 0.078, 0.034, 0.007], [0, 0.07, 0.078, 0.003, 0.003]], trim, { seg: 10, smooth: 10, uw: 0.08, vl: 0.06 }); for (const y of [0.4, 0.3, 0.2]) f.flame(0.05, 0.095, fl, at([0.076, y, -0.01], [0, 0.3, -0.85]), { twin: true, depth: 0.01 });
  } else {
    const bird = kind === 'kinnari', leg = [[0.046, 0.42, 0.01, 0.062, 0.066], [0.06, 0.3, 0.04, 0.055, 0.058], [0.066, 0.2, 0.03, 0.034, 0.036], [0.066, 0.1, -0.012, 0.021, 0.022], [0.066, 0.03, 0, 0.02, 0.022]];
    f.loft(leg, bird ? scale : skin, { twin: true, seg: 16, smooth: 18, uw: 0.09, vl: 0.09 }); f.cuff(leg, 0.52, 0.028, trim, { twin: true, over: 1.2 }); f.cuff(leg, 0.9, 0.018, trim, { twin: true, over: 1.3 }); f.flame(0.035, 0.06, fl, at([0.066, 0.2, -0.02], [0, Math.PI / 2, 0.2]), { twin: true, depth: 0.01 });
    PAIR((s) => { f.foot([0.066 * s, 0, 0.0], 0.1 * s, bird ? 0.12 : 0.13, skin); if (bird && f.q === 1) for (const d of [-0.35, 0, 0.35]) f.loft([[0.066 * s + d * 0.03, 0.014, 0.05, 0.011, 0.01], [0.066 * s + d * 0.09, 0.012, 0.1, 0.007, 0.007], [0.066 * s + d * 0.1, 0.002, 0.115, 0.001, 0.001]], skin, { seg: 6 }); });
    f.loft([[0, 0.47, 0, 0.074, 0.056], [0, 0.42, -0.012, 0.096, 0.082], [0, 0.36, -0.03, 0.086, 0.09], [0, 0.32, -0.04, 0.03, 0.05]], cloth, { seg: 26, smooth: 12, uw: 0.13, vl: 0.13 });
    f.loft([[0, 0.45, 0.056, 0.022, 0.006], [0, 0.36, 0.078, 0.028, 0.007], [0, 0.26, 0.07, 0.03, 0.007], [0, 0.23, 0.066, 0.002, 0.002]], trim, { seg: 10, smooth: 8, uw: 0.08, vl: 0.06 }); f.loft([[0, 0.4, 0, 0.099, 0.09], [0, 0.398, 0, 0.106, 0.098], [0, 0.375, -0.01, 0.108, 0.105], [0, 0.372, -0.01, 0.09, 0.085]], trim, { seg: 28, uw: 0.08, v01: true, fn: (a) => [1, -0.03 * Math.cos(a) ** 2] });
    if (bird) { plume(f, [0.085, 0.39, -0.03], 8, 0.2, 0.021, feather, { spread: 1.25, tilt: 1.2, yaw: 0.25 }); plume(f, [0.088, 0.395, -0.02], 6, 0.12, 0.018, feather, { spread: 1.1, tilt: 1.15, yaw: 0.25 }); }
    f.loft([[0, 0.38, -0.09, 0.04, 0.045], [0, 0.4, -0.17, 0.036, 0.04], [0, 0.5, -0.225, 0.036, 0.042], [0, 0.62, -0.2, 0.028, 0.036], [0, 0.72, -0.21, 0.012, 0.016], [0, 0.8, -0.25, 0.001, 0.001]], bird ? scale : skin, { seg: 14, smooth: 22, uw: 0.08, vl: 0.08 }); for (const [y, z, r, k] of [[0.46, -0.22, 0.55, 0.1], [0.56, -0.235, 0.35, 0.1], [0.65, -0.215, 0.25, 0.1], [0.72, -0.21, 0.1, 0.09]]) f.flame(0.045, k, fl, at([0, y, z], [0, Math.PI / 2, -r]), { depth: 0.012 });
  }
  f.torso(skin, { trim });
  if (kind === 'kinnari') { f.arm([[-0.098, 0.643, 0], [-0.13, 0.54, 0.03], [-0.055, 0.6, 0.11]], skin, { trim }).hand([-0.055, 0.6, 0.11], [0.05, 1, 0.05], [0.7, 0, 0.7], 0.06, skin, { side: 1 }); f.arm([[0.098, 0.643, 0], [0.165, 0.55, -0.02], [0.092, 0.468, 0.035]], skin, { trim }).hand([0.09, 0.468, 0.035], [-0.6, -0.5, 0.5], [-0.5, 0, -0.6], 0.055, skin, { side: -1 }); }
  else PAIR((s) => f.arm([[0.098 * s, 0.643, 0], [0.135 * s, 0.545, 0.03], [0.012 * s, 0.58, 0.105]], skin, { trim }).hand([0.01 * s, 0.582, 0.107], [-0.12 * s, 1, 0.1], [-s, 0, 0], 0.062, skin, { side: s }));
  f.flame(0.045, 0.075, fl, at([0.09, 0.655, 0], [0, 0, -0.75]), { twin: true, depth: 0.01 });
  f.head([0, 0.722, 0.006], 0.108, pal, { hair: false, look: { m } }); return f.crown([0, 0.803, 0], 0.108, trim, 1.12);
}, 0.38);

// Garuda's face: heavy brows, round staring eyes and a hooked beak over an open grin (photo 05-03)
const garudaHead = (res) => once('gh' + res, () => meshField(field([
  ell([0, 0.05, -0.03], [0.37, 0.39, 0.36], 0, 0.05), ell([0, -0.16, 0.05], [0.33, 0.2, 0.28], 0, 0.1), ...mirror([ell([0.21, -0.1, 0.18], [0.14, 0.12, 0.13], 0, 0.06), cut(ell([0.17, 0.09, 0.39], [0.12, 0.09, 0.09], 0, 0.05))]),
  ...mirror([ell([0.17, 0.085, 0.265], [0.092, 0.08, 0.075], 0, 0.012), cap([0.05, 0.12, 0.38], [0.15, 0.215, 0.36], 0.034, 0.036, 0, 0.03), cap([0.15, 0.215, 0.36], [0.28, 0.22, 0.25], 0.036, 0.028, 0, 0.03), cap([0.28, 0.22, 0.25], [0.37, 0.3, 0.12], 0.028, 0.01, 0, 0.03), cut(cap([0.08, 0.055, 0.335], [0.26, 0.05, 0.26], 0.008, 0.008, 0, 0.012)),
    ell([0.085, -0.03, 0.36], [0.055, 0.045, 0.06], 0, 0.025), cut(ell([0.095, -0.045, 0.415], [0.02, 0.014, 0.02], 0, 0.01)), cap([0.08, -0.13, 0.33], [0.24, -0.15, 0.26], 0.026, 0.024, 0, 0.02), cap([0.24, -0.15, 0.26], [0.29, -0.08, 0.2], 0.024, 0.01, 0, 0.02), cap([0, -0.285, 0.3], [0.17, -0.25, 0.255], 0.032, 0.022, 0, 0.03), cut(cap([0, -0.2, 0.36], [0.23, -0.195, 0.27], 0.026, 0.014, 0, 0.014)), cap([0.13, -0.165, 0.32], [0.14, -0.235, 0.32], 0.016, 0.004, 1, 0.004)]),
  cap([0, 0.13, 0.34], [0, 0.01, 0.4], 0.04, 0.07, 0, 0.06), ell([0, -0.03, 0.395], [0.095, 0.075, 0.085], 0, 0.05), cap([0, -0.05, 0.42], [0, -0.13, 0.455], 0.068, 0.045, 0, 0.05), cap([0, -0.13, 0.455], [0, -0.205, 0.425], 0.043, 0.008, 0, 0.03), ell([0, -0.35, 0.18], [0.13, 0.07, 0.11], 0, 0.07),
]), res));

// Garuda with a naga in each hand, wings behind, wide stance
export const garudaFigure = () => twoLevels('garuda', (f) => {
  const skin = { c: '#d8ad5c', m: 0.85 }, trim = { ...J, a: '#7a5116' }, fea = { c: '#d59a35', a: '#8e5c1a', l: 'feather', m: 0.85, h: 0.006 }, sc = { ...fea, l: 'scales' }, fl = { ...trim, l: 'flame' };
  const leg = [[0.05, 0.4, 0, 0.062, 0.062], [0.13, 0.3, 0.06, 0.056, 0.056], [0.165, 0.24, 0.075, 0.042, 0.044], [0.135, 0.13, 0.02, 0.026, 0.028], [0.13, 0.04, 0.01, 0.022, 0.024]]; f.loft(leg, sc, { twin: true, seg: 16, smooth: 18, side: [0, 0, 1], uw: 0.09, vl: 0.09 }); f.cuff(leg, 0.56, 0.03, trim, { twin: true, side: [0, 0, 1], over: 1.18 }); f.cuff(leg, 0.93, 0.02, trim, { twin: true, side: [0, 0, 1], over: 1.3 });
  PAIR((s) => { for (const d of [-0.5, 0, 0.5]) f.loft([[0.13 * s, 0.02, 0.02, 0.02, 0.018], [(0.13 + d * 0.06) * s, 0.02, 0.07, 0.012, 0.012], [(0.13 + d * 0.09) * s, 0.003, 0.1, 0.002, 0.002]], skin, { seg: 7 }); });
  f.torso(skin, { trim, w: 1.12 }); f.loft([[0, 0.46, 0, 0.088, 0.066], [0, 0.4, 0, 0.115, 0.085], [0, 0.33, 0.01, 0.1, 0.08], [0, 0.3, 0.01, 0.04, 0.03]], sc, { seg: 26, smooth: 10, uw: 0.11, vl: 0.11 }); f.loft([[0, 0.44, 0.07, 0.03, 0.007], [0, 0.3, 0.1, 0.035, 0.008], [0, 0.2, 0.09, 0.03, 0.007], [0, 0.13, 0.08, 0.002, 0.002]], fl, { seg: 10, smooth: 10, uw: 0.08, vl: 0.08 });
  plume(f, [0.1, 0.4, -0.02], 7, 0.24, 0.026, fea, { spread: 1.0, tilt: 0.35 }); plume(f, [0.1, 0.4, -0.005], 5, 0.14, 0.022, fea, { spread: 0.95, tilt: 0.25 });
  const arm = [[0.1, 0.645, 0], [0.22, 0.675, 0.035], [0.325, 0.775, 0.05]]; f.arm(arm, skin, { trim, twin: true, bands: [0.35, 0.95], r: [0.034, 0.031, 0.027, 0.02] }); plume(f, [0.2, 0.66, 0], 5, 0.09, 0.012, fea, { spread: 0.9, tilt: 0.2, yaw: 0 });
  const naga = [[0.31, 0.95, 0.07, 0.006, 0.006], [0.335, 0.88, 0.05, 0.02, 0.02], [0.335, 0.79, 0.055, 0.02, 0.02], [0.375, 0.6, 0.04, 0.024, 0.024], [0.365, 0.35, 0.04, 0.024, 0.024], [0.3, 0.12, 0.05, 0.021, 0.021], [0.2, 0.03, 0.08, 0.012, 0.012], [0.14, 0.035, 0.12, 0.002, 0.002]]; f.loft(naga, sc, { twin: true, seg: 12, smooth: 34, side: [0, 0, 1], uw: 0.05, vl: 0.05 }).flame(0.05, 0.09, fl, at([0.335, 0.88, 0.05], [0, 1.2, 0.1]), { twin: true, depth: 0.01 });
  PAIR((s) => f.fist([0.335 * s, 0.79, 0.055], 0.02, 0.012, skin, -0.4 * s, -s)); f.flame(0.05, 0.08, fl, at([0.1, 0.66, 0], [0, 0, -0.6]), { twin: true, depth: 0.012 });
  f.put(tint(garudaHead(f.q < 1 ? 18 : 64), ['#d8ad5c', '#f2ead2']), { m: 0.85 }, at([0, 0.79, 0.012], [0, 0, 0], [0.165, 0.165, 0.165])); PAIR((s) => f.ball([0.028 * s, 0.8045, 0.0645], [0.0095, 0.0085, 0.006], { c: '#c98f35', m: 0.85 }, 10).ball([0.0275 * s, 0.804, 0.0698], [0.0036, 0.0036, 0.002], { c: '#3a2208' }, 8));
  return f.crown([0, 0.845, 0.0], 0.135, trim, 0.78);
}, 0.38);

// Demon or monkey carrying the terrace on raised arms, lunging. pal: [skin, cloth, accent]; white = Wat Arun stucco and porcelain
export const bearer = (kind, pal, white) => twoLevels('bearer' + kind + pal, (f) => {
  const [sk, cl, ac] = pal, skin = { c: sk }, body = white ? { c: sk, a: ac, l: 'chips', h: 0.012 } : { c: cl, a: ac, l: 'flowers', h: 0.006 }, trim = { c: white ? ac : '#b8772a', a: white ? '#a83a34' : ac, l: 'band', h: 0.008, m: white ? 0 : 0.4 }, fl = { ...trim, l: 'flame' }, side = [0, 0, 1];
  const leg = [[0.07, 0.35, 0, 0.085, 0.085], [0.2, 0.3, 0.06, 0.08, 0.078], [0.28, 0.24, 0.08, 0.06, 0.06], [0.265, 0.12, 0.04, 0.043, 0.043], [0.265, 0.03, 0.03, 0.036, 0.038]];
  f.loft(leg.slice(0, 3), body, { twin: true, seg: 14, smooth: 10, side, uw: 0.17, vl: 0.17 }); f.loft(leg.slice(2), skin, { twin: true, seg: 12, smooth: 8, side }); f.cuff(leg, 0.52, 0.045, trim, { twin: true, side, seg: 14, over: 1.14 }); f.cuff(leg, 0.9, 0.035, trim, { twin: true, side, seg: 14, over: 1.2 }); PAIR((s) => f.foot([0.265 * s, 0, 0.03], 0.8 * s, 0.17, white ? skin : trim)); f.flame(0.08, 0.15, fl, at([0.27, 0.25, 0.02], [0, 0.4, -1.4]), { twin: true, depth: 0.02 });
  f.loft([[0, 0.29, 0.01, 0.06, 0.05], [0, 0.34, 0.01, 0.135, 0.105], [0, 0.41, 0, 0.118, 0.09], [0, 0.45, 0, 0.1, 0.075]], body, { seg: 20, smooth: 8, uw: 0.17, vl: 0.17 }); f.loft([[0, 0.42, 0.1, 0.045, 0.012], [0, 0.28, 0.13, 0.05, 0.012], [0, 0.14, 0.12, 0.04, 0.01], [0, 0.09, 0.11, 0.003, 0.003]], trim, { seg: 8, smooth: 8, uw: 0.14, vl: 0.1 });
  f.loft([[0, 0.43, 0, 0.1, 0.075], [0, 0.48, 0.005, 0.098, 0.078], [0, 0.55, 0.008, 0.115, 0.08], [0, 0.61, 0, 0.13, 0.076], [0, 0.65, -0.004, 0.09, 0.056], [0, 0.68, 0.01, 0.05, 0.048], [0, 0.72, 0.02, 0.046, 0.046]], white ? skin : body, { seg: 20, smooth: 14, uw: 0.17, vl: 0.17 });
  f.loft([[0, 0.425, 0, 0.1, 0.08], [0, 0.428, 0, 0.122, 0.098], [0, 0.46, 0, 0.116, 0.092], [0, 0.463, 0, 0.09, 0.07]], trim, { seg: 22, uw: 0.1, v01: true }); f.loft([[0, 0.69, 0.005, 0.05, 0.048], [0, 0.675, 0, 0.085, 0.066], [0, 0.64, 0.002, 0.118, 0.08], [0, 0.625, 0.004, 0.12, 0.084]], { ...trim, l: 'petals' }, { seg: 24, uw: 0.2, v01: true, fn: (a, t) => [1, -0.03 * t * Math.pow(Math.max(0, Math.cos(a)), 4)] });
  f.loft([[0.1, 0.62, 0.05, 0.011, 0.007], [0.07, 0.55, 0.08, 0.011, 0.007], [0, 0.5, 0.086, 0.012, 0.007]], trim, { twin: true, seg: 6, smooth: 8, uw: 0.07, vl: 0.07 }).ball([0, 0.505, 0.088], [0.026, 0.026, 0.01], trim, 8);
  const arm = [[0.13, 0.615, 0], [0.285, 0.68, 0.03], [0.265, 0.9, 0.0]]; f.arm(arm, skin, { trim, twin: true, bands: [0.26, 0.86], r: [0.047, 0.044, 0.041, 0.03], sleeve: white ? null : body }); PAIR((s) => f.hand([0.265 * s, 0.9, 0], [0.7 * s, 0.35, 0.35], [0, 1, 0], 0.085, skin, { side: s, bend: 0.1 }));
  const yak = kind !== 'monkey'; if (kind === 'deva') f.head([0, 0.695, 0.015], 0.17, 'white', { res: 46 }).ball([0, 0.52, 0.09], [0.034, 0.034, 0.012], { c: '#a83a34' }, 8); f.loft((yak ? [[0.845, 0.08], [0.85, 0.095], [0.87, 0.1], [0.875, 0.085], [0.9, 0.075], [0.905, 0.055], [0.925, 0.05], [0.93, 0.034], [0.955, 0.03], [0.96, 0.02], [1.05, 0.002]] : [[0.84, 0.082], [0.845, 0.096], [0.865, 0.1], [0.88, 0.09], [0.9, 0.07], [0.912, 0.04], [0.918, 0.002]]).map(([y, r]) => [0, y, 0.012, r, r]), { ...trim, l: 'petals' }, { seg: 16, uw: 0.2, vl: 0.06 }); f.flame(0.05, 0.115, fl, at([0.078, 0.735, 0], [0, -0.5, -0.3]), { twin: true, depth: 0.012 });
  return f;
}, 0.42);
// Hermit doctor resting an arm on a raised knee, dark bronze (photo 15-10)
const oldHead = (res) => once('old' + res, () => { // an old, smiling face: broad jaw, full cheeks, corners of the mouth turned up
  const g = tint(once(`hd${res}falsetrue`, () => meshField(field(facePrims(1, [0, 0, 0], false, undefined, true)), res)), ['#768186', '#6d777c', '#7c878c', '#5a6469', '#768186']).clone(), p = g.attributes.position, G = (v, w) => Math.exp(-v * v / (w * w));
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const ax = Math.abs(x), front = Math.min(1, Math.max(0, (z - 0.12) * 6)), low = 1 - Math.min(1, Math.max(0, (y - 0.3) / 0.35));
    y += front * (0.055 * Math.min(1, ax / 0.11) ** 1.6 * G(y - 0.262, 0.06) * G(ax - 0.09, 0.09) - 0.02 * G(y - 0.53, 0.05) * Math.min(1, ax / 0.24) ** 2); if (front && ax < 0.13) x *= 1 + 0.42 * G(y - 0.255, 0.05);
    x *= 1 + 0.13 * low; z += front * (0.03 * G(ax - 0.15, 0.06) * G(y - 0.37, 0.07) - 0.014 * G(ax - 0.17 - (0.33 - y) * 0.25, 0.014) * G(y - 0.3, 0.09) - 0.006 * (0.5 + 0.5 * Math.cos(y * 150)) * G(y - 0.74, 0.07) * G(x, 0.22)); p.setXYZ(i, x, y, z); }
  const m = g.index ? g : g; m.computeVertexNormals(); return m; });
const hermitBody = (lo) => once('hermb' + lo, () => tint(meshField(field([
    cap([0.09, 0.1, 0], [0.36, 0.085, 0.12], 0.092, 0.062, 0, 0.06), cap([0.36, 0.085, 0.12], [0.06, 0.05, 0.27], 0.058, 0.036, 0, 0.02), cap([-0.09, 0.11, 0.02], [-0.215, 0.45, 0.17], 0.092, 0.06, 0, 0.06), cap([-0.215, 0.45, 0.17], [-0.2, 0.06, 0.21], 0.056, 0.033, 0, 0.02), ell([-0.206, 0.29, 0.165], [0.05, 0.1, 0.05], 0, 0.04),
    ell([0, 0.12, -0.01], [0.175, 0.12, 0.145], 0, 0.06), cap([0, 0.24, 0.0], [0, 0.44, -0.005], 0.13, 0.125, 0, 0.09), ell([0, 0.255, 0.07], [0.145, 0.105, 0.115], 0, 0.045), cut(ell([0, 0.25, 0.192], [0.009, 0.012, 0.018], 0, 0.014)), cut(cap([-0.1, 0.362, 0.125], [0.1, 0.362, 0.125], 0.004, 0.004, 0, 0.022)),
    cap([-0.145, 0.53, -0.01], [0.145, 0.53, -0.01], 0.056, 0.056, 0, 0.07), ...mirror([ell([0.068, 0.45, 0.09], [0.066, 0.05, 0.034], 0, 0.04), ell([0.07, 0.432, 0.128], [0.008, 0.008, 0.007], 0, 0.004), cap([0.015, 0.545, 0.05], [0.13, 0.565, 0.015], 0.011, 0.01, 0, 0.03)]), cap([0, 0.54, -0.005], [0, 0.64, 0.02], 0.054, 0.048, 0, 0.05),
    cap([-0.17, 0.53, -0.01], [-0.245, 0.505, 0.15], 0.05, 0.04, 0, 0.05), cap([-0.245, 0.505, 0.15], [-0.045, 0.475, 0.235], 0.04, 0.026, 0, 0.025), cap([0.17, 0.53, -0.01], [0.225, 0.32, -0.03], 0.05, 0.039, 0, 0.05), cap([0.225, 0.32, -0.03], [0.29, 0.165, 0.09], 0.039, 0.026, 0, 0.03),
  ]), lo ? 24 : 96), ['#768186']));
export const hermitFigure = () => twoLevels('hermit', (f) => {
  const col = '#768186', sk = { c: col, m: 0.12 }, dk = { c: '#6c767a', m: 0.12, l: 'folds', h: 0.005 }; f.put(hermitBody(f.q < 1), { m: 0.12 });
  f.hand([-0.045, 0.475, 0.235], [0.35, -0.93, 0.12], [0, 0.1, -1], 0.075, sk, { side: -1 }).hand([0.29, 0.165, 0.09], [0.3, -0.5, 0.8], [0, -1, -0.4], 0.075, sk, { side: 1 });
  f.foot([-0.2, 0, 0.22], -0.1, 0.15, sk).foot([0.02, 0.03, 0.285], -1.5, 0.14, sk); f.put(oldHead(f.q < 1 ? 20 : 84), { m: 0.12 }, at([0, 0.6, 0.035], [0, 0, 0], [0.188, 0.188, 0.188]));
  // waist cloth with a hanging fold, and cuffs below the knees
  f.loft([[0, 0.135, 0.02, 0.185, 0.168], [0, 0.155, 0.02, 0.183, 0.172], [0, 0.17, 0.02, 0.17, 0.158]], dk, { seg: 30, uw: 0.16, vl: 0.1 }).loft([[0.0, 0.165, 0.185, 0.034, 0.01], [0.0, 0.1, 0.2, 0.042, 0.012], [0.0, 0.03, 0.21, 0.05, 0.01]], dk, { seg: 12, smooth: 8, uw: 0.07, vl: 0.2 });
  f.loft([[-0.2065, 0.325, 0.168, 0.053, 0.053], [-0.206, 0.305, 0.17, 0.055, 0.055]], sk, { seg: 16 });
  // hat: a flared brim, a band, then a wide crown pinched into a twisted tip
  return f.loft([[0, 0.738, 0.022, 0.066, 0.075], [0, 0.744, 0.022, 0.084, 0.092], [0, 0.785, 0.02, 0.105, 0.112], [0, 0.79, 0.02, 0.098, 0.104], [0, 0.782, 0.02, 0.07, 0.076]], sk, { seg: 28, smooth: 14 }).loft([[0, 0.77, 0.02, 0.066, 0.072], [0, 0.82, 0.016, 0.058, 0.064], [0, 0.852, 0.012, 0.07, 0.076], [0, 0.885, 0.006, 0.084, 0.088], [0.004, 0.9, 0.0, 0.066, 0.072], [0.01, 0.935, -0.008, 0.032, 0.046], [0.018, 0.972, -0.016, 0.004, 0.012]], sk, { seg: 40, smooth: 30, fn: (a, t) => [1 + 0.06 * Math.max(0, t - 0.25) * Math.sin(a * 6 + t * 9), 0] });
}, 0.4);

// Bronze guardian lion, seated upright with bared teeth
const lionBody = (lo) => once('lionb' + lo, () => tint(meshField(field([
    ...mirror([cap([0.12, 0.5, 0.12], [0.135, 0.26, 0.16], 0.078, 0.056, 0, 0.05), cap([0.135, 0.26, 0.16], [0.135, 0.06, 0.17], 0.052, 0.048, 0, 0.03), ell([0.14, 0.035, 0.21], [0.062, 0.036, 0.085], 0, 0.03), ell([0.15, 0.2, -0.15], [0.09, 0.16, 0.165], 0, 0.05), ell([0.175, 0.035, 0.02], [0.05, 0.036, 0.12], 0, 0.04), ...[-1, 0, 1].map((i) => ell([0.14 + i * 0.034, 0.035, 0.285], [0.02, 0.024, 0.026], 0, 0.006)),
      ell([0.075, 0.845, 0.225], [0.04, 0.036, 0.03], 1, 0.01), cap([0.02, 0.88, 0.25], [0.12, 0.9, 0.2], 0.018, 0.022, 0, 0.02), cap([0.12, 0.9, 0.2], [0.17, 0.96, 0.12], 0.022, 0.006, 0, 0.02), ell([0.05, 0.775, 0.305], [0.05, 0.042, 0.045], 0, 0.02), ell([0.115, 0.77, 0.15], [0.045, 0.05, 0.07], 0, 0.05), cut(ell([0.075, 0.845, 0.262], [0.022, 0.016, 0.012], 0, 0.008)), cap([0.13, 0.92, 0.03], [0.17, 0.965, 0.0], 0.034, 0.01, 0, 0.02), cap([0.05, 0.75, 0.32], [0.1, 0.745, 0.25], 0.018, 0.014, 0, 0.012), cap([0.1, 0.745, 0.25], [0.13, 0.79, 0.2], 0.014, 0.006, 0, 0.012)]),
    cap([0, 0.22, -0.13], [0, 0.52, 0.03], 0.16, 0.165, 0, 0.08), ell([0, 0.5, 0.1], [0.15, 0.17, 0.12], 0, 0.06), ell([0, 0.81, 0.08], [0.16, 0.15, 0.15], 0, 0.06), ell([0, 0.8, 0.24], [0.09, 0.05, 0.08], 0, 0.03), ell([0, 0.815, 0.33], [0.035, 0.026, 0.025], 1, 0.01), cap([-0.06, 0.685, 0.24], [0.06, 0.685, 0.24], 0.03, 0.03, 0, 0.02), ell([0, 0.675, 0.27], [0.06, 0.026, 0.045], 0, 0.02), ell([0, 0.725, 0.24], [0.085, 0.03, 0.07], 2, 0.006),
  ]), lo ? 26 : 88), ['#8a7040', '#4a3a1c', '#5c231a']));
export const lionFigure = () => twoLevels('lion', (f) => {
  const b = { c: '#8a7040', m: 0.7 }, orn = { c: '#a5803c', a: '#4e3a18', m: 0.7, h: 0.008 };
  f.put(lionBody(f.q < 1), { m: 0.7 });
  for (const x of [-0.062, -0.022, 0.022, 0.062]) { const big = Math.abs(x) > 0.05; f.loft([[x, 0.752, 0.3 - Math.abs(x) * 0.3, 0.011, 0.01], [x, big ? 0.7 : 0.725, 0.305 - Math.abs(x) * 0.3, 0.003, 0.003]], { c: '#d9c48e', m: 0.3 }, { seg: 6 }); }
  for (const [y, z, r, n, h] of [[0.94, -0.0, 0.13, 7, 0.13], [0.8, -0.05, 0.17, 9, 0.14], [0.67, -0.03, 0.18, 9, 0.13]]) for (let i = 0; i < n; i++) { const a = Math.PI * (0.32 + 1.36 * i / (n - 1)); f.flame(0.07, h, { ...orn, l: 'flame' }, at([Math.sin(a) * r, y - 0.05, z + Math.cos(a) * r * 0.8 + 0.05], [-0.5, a, 0]), { depth: 0.014 }); }
  f.loft([[0, 0.6, 0.05, 0.17, 0.16], [0, 0.6, 0.06, 0.182, 0.175], [0, 0.55, 0.075, 0.186, 0.185], [0, 0.55, 0.07, 0.17, 0.165]], { ...orn, l: 'band' }, { seg: 26, uw: 0.13, v01: true }).ball([0, 0.52, 0.26], [0.034, 0.045, 0.022], orn, 10);
  return f.loft([[0, 0.12, -0.28, 0.04, 0.035], [0, 0.35, -0.31, 0.034, 0.03], [0, 0.55, -0.25, 0.034, 0.03], [0, 0.7, -0.26, 0.004, 0.004]], b, { seg: 10, smooth: 14 }).flame(0.09, 0.22, { ...orn, l: 'flame' }, at([0, 0.55, -0.25], [0, Math.PI / 2, 0.2]), { depth: 0.02 });
}, 0.4);

// Chinese ballast-stone general with his glaive (photos 15-01, 15-02)
export const stoneGeneral = () => twoLevels('stone', (f) => {
  const st = (l, c = '#7f8a88') => ({ c, l, m: -1, h: 0.012 }), s = st('plain'), robe = st('folds', '#7a8583'), arm = st('scales', '#7d8886');
  PAIR((m) => { f.foot([0.085 * m, 0.04, 0.02], 0.35 * m, 0.19, s); f.loft([[0.085 * m, 0.06, 0, 0.05, 0.055], [0.08 * m, 0.2, 0, 0.062, 0.066]], s, { seg: 12 }); }); f.put(new THREE.BoxGeometry(0.44, 0.05, 0.34).translate(0, 0.025, 0.02), s);
  f.loft([[0, 0.5, 0, 0.11, 0.085], [0, 0.42, 0, 0.14, 0.11], [0, 0.28, 0, 0.165, 0.125], [0, 0.15, 0, 0.19, 0.14], [0, 0.145, 0, 0.12, 0.09]], robe, { seg: 32, smooth: 14, uw: 0.5, vl: 0.5, fn: (a, t) => [1 + 0.07 * t * Math.cos(a * 7), 0.04 * t * Math.cos(a) ** 2] }); f.loft([[0, 0.5, 0.075, 0.06, 0.02], [0, 0.4, 0.105, 0.075, 0.022], [0, 0.26, 0.13, 0.075, 0.02], [0, 0.18, 0.135, 0.01, 0.006]], st('flame'), { seg: 16, smooth: 12, uw: 0.16, vl: 0.16 }); for (const m of [1, -1]) f.loft([[0.1 * m, 0.49, 0.02, 0.05, 0.075], [0.145 * m, 0.38, 0.02, 0.05, 0.09], [0.17 * m, 0.27, 0.02, 0.04, 0.09], [0.172 * m, 0.262, 0.02, 0.01, 0.05]], arm, { seg: 16, smooth: 10, uw: 0.12, vl: 0.12 });
  f.loft([[0, 0.47, 0, 0.115, 0.09], [0, 0.56, 0.01, 0.115, 0.095], [0, 0.65, 0.008, 0.13, 0.095], [0, 0.71, 0, 0.125, 0.08], [0, 0.745, 0, 0.07, 0.058], [0, 0.78, 0.008, 0.045, 0.045]], arm, { seg: 24, smooth: 16, uw: 0.12, vl: 0.12 }); f.loft([[0, 0.49, 0, 0.12, 0.095], [0, 0.492, 0, 0.132, 0.107], [0, 0.525, 0, 0.13, 0.106], [0, 0.528, 0, 0.11, 0.09]], st('band'), { seg: 26, uw: 0.13, v01: true }); f.loft([[0.11, 0.7, 0.05, 0.012, 0.008], [0.06, 0.6, 0.1, 0.012, 0.008], [0, 0.555, 0.108, 0.013, 0.008]], st('band'), { twin: true, seg: 8, smooth: 10, uw: 0.05, vl: 0.06 }); f.ball([0, 0.51, 0.108], [0.035, 0.035, 0.016], st('flame'), 12);
  const L1 = limb([[0.13, 0.7, 0], [0.2, 0.6, 0.03], [0.2, 0.56, 0.09], [0.215, 0.6, 0.165]], [0.056, 0.052, 0.042, 0.03]), R1 = limb([[-0.13, 0.7, 0], [-0.22, 0.61, -0.02], [-0.225, 0.54, 0.0], [-0.13, 0.49, 0.07]], [0.056, 0.052, 0.042, 0.03]); for (const q of [L1, R1]) { f.loft(q, arm, { seg: 14, smooth: 16, side: [0, 0, 1], uw: 0.12, vl: 0.12 }); f.cuff(q, 0.85, 0.04, st('band'), { over: 1.25, side: [0, 0, 1], seg: 14 }); f.ball([q[0][0], 0.715, 0], [0.07, 0.05, 0.065], st('flame'), 12); }
  f.fist([0.225, 0.615, 0.185], 0.016, 0.017, s, -0.3, 1).fist([-0.125, 0.49, 0.085], 0.012, 0.017, s, 0.3, -1); f.loft([[0.225, 0.05, 0.185, 0.014, 0.014], [0.225, 0.86, 0.185, 0.014, 0.014], [0.225, 0.88, 0.185, 0.026, 0.026], [0.225, 0.91, 0.185, 0.016, 0.02], [0.225, 0.94, 0.19, 0.01, 0.045], [0.225, 1.06, 0.18, 0.008, 0.04], [0.225, 1.15, 0.14, 0.002, 0.01]], s, { seg: 10 });
  f.head([0, 0.775, 0.012], 0.15, 'stone', { hair: false, look: { m: -1 } }); f.loft([[0, 0.795, 0.06, 0.032, 0.016], [0, 0.74, 0.085, 0.036, 0.018], [0, 0.66, 0.11, 0.024, 0.014], [0, 0.61, 0.115, 0.004, 0.004]], robe, { seg: 14, smooth: 12, uw: 0.09, vl: 0.3 }); PAIR((m) => f.loft([[0.006 * m, 0.822, 0.075, 0.006, 0.005], [0.03 * m, 0.808, 0.068, 0.006, 0.005], [0.035 * m, 0.74, 0.08, 0.003, 0.003]], s, { seg: 6, smooth: 8 }).loft([[0.006 * m, 0.866, 0.068, 0.006, 0.005], [0.03 * m, 0.884, 0.058, 0.007, 0.006], [0.044 * m, 0.88, 0.045, 0.002, 0.002]], s, { seg: 6 }));
  f.loft([[0, 0.885, 0.0, 0.058, 0.066], [0, 0.888, 0.0, 0.067, 0.074], [0, 0.925, 0.0, 0.068, 0.074], [0, 0.93, 0, 0.055, 0.06], [0, 0.96, -0.01, 0.052, 0.054], [0, 0.985, -0.012, 0.02, 0.02], [0, 1.0, -0.012, 0.016, 0.016], [0, 1.01, -0.012, 0.002, 0.002]], st('band'), { seg: 22, uw: 0.09, vl: 0.06 }); return f.flame(0.09, 0.2, robe, at([0.1, 0.74, -0.07], [0, 0, -0.35]), { twin: true, depth: 0.02 });
}, 0.4);

// Indra on the three-headed Erawan; elephant about 1 unit tall
const elephant = (lo) => once('erab' + lo, () => tint(meshField(field([
    ...mirror([cap([0.18, 0.48, 0.24], [0.18, 0.08, 0.27], 0.125, 0.088, 0, 0.06), cap([0.18, 0.48, -0.32], [0.18, 0.08, -0.34], 0.13, 0.088, 0, 0.06), cap([0.18, 0.05, 0.28], [0.18, 0.03, 0.28], 0.098, 0.1, 0, 0.02), cap([0.18, 0.05, -0.33], [0.18, 0.03, -0.33], 0.098, 0.1, 0, 0.02)]),
    ell([0, 0.64, -0.06], [0.29, 0.28, 0.47], 0, 0.09), ...[[-0.72, -0.27, 0.5], [0, 0, 0.6], [0.72, 0.27, 0.5]].flatMap(([a, x, z]) => { const c = Math.cos(a), n = Math.sin(a), w = (u, y, v) => [x + u * c + v * n, y, z + v * c - u * n]; return [ell(w(0, 0.83, 0), [0.155, 0.18, 0.16], 0, 0.09), ...[1, -1].map((m) => ell(w(0.06 * m, 0.95, 0.04), [0.075, 0.07, 0.085], 0, 0.05)), cap(w(0, 0.77, 0.13), w(0, 0.55, 0.22), 0.085, 0.06, 0, 0.05), cap(w(0, 0.55, 0.22), w(0, 0.28, 0.24), 0.06, 0.042, 0, 0.03), cap(w(0, 0.28, 0.24), w(0, 0.2, 0.34), 0.042, 0.026, 0, 0.03), ...[1, -1].map((m) => cap(w(0.075 * m, 0.68, 0.16), w(0.09 * m, 0.6, 0.38), 0.026, 0.005, 1, 0.01)), ...[1, -1].map((m) => ell(w(0.085 * m, 0.815, 0.135), [0.018, 0.015, 0.014], 2, 0.004))]; }),
    ...mirror([ell([0.5, 0.78, 0.38], [0.045, 0.17, 0.12], 0, 0.03), ell([0.165, 0.82, 0.52], [0.05, 0.15, 0.035], 0, 0.03)]), cap([0, 0.72, -0.5], [0, 0.36, -0.58], 0.026, 0.014, 0, 0.03),
  ]), lo ? 26 : 96), ['#ddd8ca', '#f1ead6', '#1b1512']));
export const erawanFigure = () => twoLevels('era', (f) => {
  const hide = { c: '#ddd8ca' }, trim = { c: '#b8772a', a: '#a23a35', l: 'band', m: 0.4, h: 0.012 }, net = { c: '#a23a35', a: '#e6d8a8', l: 'net', h: 0.01 };
  f.put(elephant(f.q < 1), hide);
  for (const [a, x, z] of [[-0.72, -0.27, 0.5], [0, 0, 0.6], [0.72, 0.27, 0.5]]) { const M = (o) => new THREE.Matrix4().multiplyMatrices(at([x, 0, z], [0, a, 0]), o); f.flame(0.13, 0.2, { ...trim, l: 'flame' }, M(at([-0.01, 0.98, 0.06], [-0.25, 0, 0])), { depth: 0.03 }); const g = new THREE.SphereGeometry(1, 14, 8); f.put(g, { ...net, l: 'petals' }, M(at([0, 0.9, 0.11], [-0.35, 0, 0], [0.075, 0.09, 0.05]))); }
  f.loft([[0, 0.95, -0.08, 0.16, 0.2], [0, 0.93, -0.08, 0.24, 0.24], [0, 0.75, -0.08, 0.315, 0.27], [0, 0.5, -0.08, 0.325, 0.27]], net, { seg: 30, smooth: 10, uw: 0.25, vl: 0.25 }).loft([[0, 0.52, -0.08, 0.32, 0.265], [0, 0.52, -0.08, 0.335, 0.28], [0, 0.44, -0.08, 0.335, 0.28], [0, 0.44, -0.08, 0.3, 0.25]], trim, { seg: 30, uw: 0.2, v01: true });
  PAIR((s) => PAIR((e) => f.loft([[0.18 * s, 0.13, e > 0 ? 0.265 : -0.335, 0.09, 0.09], [0.18 * s, 0.13, e > 0 ? 0.265 : -0.335, 0.112, 0.112], [0.18 * s, 0.19, e > 0 ? 0.262 : -0.333, 0.112, 0.112], [0.18 * s, 0.19, e > 0 ? 0.262 : -0.333, 0.09, 0.09]], trim, { seg: 16, uw: 0.15, v01: true })));
  const r = new Fig(f.q), sk = { c: FLESH.green[0] }, tr = { ...J, m: 0.5, a: '#a3272b' }, cl = { c: '#a23a35', a: '#e6d8a8', l: 'flowers', h: 0.006 }; r.torso(cl, { trim: tr }); PAIR((s) => { r.loft([[0.05 * s, 0.43, 0, 0.06, 0.06], [0.16 * s, 0.4, 0.09, 0.05, 0.05], [0.185 * s, 0.35, 0.11, 0.038, 0.038], [0.17 * s, 0.2, 0.05, 0.026, 0.028]], cl, { seg: 12, smooth: 14, side: [0, 0, 1], uw: 0.12, vl: 0.12 }); r.foot([0.17 * s, 0.16, 0.05], 0.3 * s, 0.11, tr); });
  r.arm([[0.098, 0.643, 0], [0.16, 0.56, 0.05], [0.16, 0.64, 0.13]], sk, { trim: tr }).arm([[-0.098, 0.643, 0], [-0.15, 0.54, 0.03], [-0.08, 0.5, 0.1]], sk, { trim: tr }); r.hand([-0.08, 0.5, 0.1], [0.5, 0.1, 0.8], [0, -1, 0], 0.055, sk).fist([0.165, 0.66, 0.145], 0.008, 0.011, sk, 0, 1).loft([[0.165, 0.56, 0.145, 0.007, 0.007], [0.165, 0.76, 0.145, 0.007, 0.007], [0.165, 0.79, 0.145, 0.02, 0.012], [0.165, 0.84, 0.145, 0.002, 0.002]], tr, { seg: 8 });
  r.head([0, 0.722, 0.006], 0.108, 'green', { hair: false }).crown([0, 0.803, 0], 0.108, tr, 1.12); r.loft([[0, 0.4, 0, 0.12, 0.12], [0, 0.43, 0, 0.13, 0.12], [0, 0.45, 0, 0.07, 0.055]], cl, { seg: 20, uw: 0.12, vl: 0.12 }); const g = r.done(); g.applyMatrix4(at([0, 0.45, -0.06], [0, 0, 0], [1.4, 1.4, 1.4])); f.g.push(g); return f;
}, 0.42);

const mface = {};
function monkeyFace(skin) { // round eyes, muzzle and a wide grin
  if (mface[skin]) return mface[skin]; const W = 512, c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d'); g.fillStyle = skin; g.fillRect(0, 0, W, W); const X = (x) => (x + 0.5) * W, Y = (y) => (0.5 - y) * W; g.lineCap = g.lineJoin = 'round';
  const arc = (x, y, r, a, b, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(X(x), Y(y), r * W, a, b); g.stroke(); };
  for (const m of [1, -1]) { for (const [w, col] of [[15, '#1d4a37'], [8, '#c79a3a']]) { arc(0.165 * m, 0.07, 0.135, Math.PI * 1.02, Math.PI * 1.98, w, col); arc(0.25 * m, -0.17, 0.12, m > 0 ? -1.2 : Math.PI - 1.9, m > 0 ? 1.9 : Math.PI + 1.2, w, col); } g.fillStyle = '#17201b'; g.beginPath(); g.arc(X(0.165 * m), Y(0.07), 45, 0, 7); g.fill(); g.fillStyle = '#fbf6e6'; g.beginPath(); g.arc(X(0.165 * m), Y(0.07), 37, 0, 7); g.fill(); g.fillStyle = '#8e2320'; g.beginPath(); g.arc(X(0.165 * m), Y(0.07), 20, 0, 7); g.fill(); g.fillStyle = '#0c0c0c'; g.beginPath(); g.arc(X(0.165 * m), Y(0.07), 10, 0, 7); g.fill(); g.beginPath(); g.ellipse(X(0.05 * m), Y(-0.05), 11, 8, 0, 0, 7); g.fill(); }
  g.fillStyle = '#17201b'; g.beginPath(); g.ellipse(X(0), Y(-0.2), 122, 38, 0, 0, 7); g.fill(); g.fillStyle = '#a8322c'; g.beginPath(); g.ellipse(X(0), Y(-0.2), 114, 31, 0, 0, 7); g.fill(); g.fillStyle = '#f6f0de'; g.fillRect(X(-0.17), Y(-0.17), 0.34 * W, 16); g.fillRect(X(-0.14), Y(-0.215), 0.28 * W, 12); g.fillStyle = '#5b4a35'; for (let i = -4; i <= 4; i++) g.fillRect(X(i * 0.038), Y(-0.17), 2, 30);
  const t = new THREE.CanvasTexture(shrink(c)); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }); m.name = 'monkeyface'; litAtNight(m, 'figure'); return (mface[skin] = m);
}
export { yakHead, yakFace, monkeyFace, Fig, at, once, twoLevels };

export const emeraldBody = () => sculpt([...buddhaPrims('samadhi', { head: false }), ...facePrims(0.262, [0, 0.772, 0.002], true, undefined, true)], 160);
// The slow shapes of each temple, one per job so that several workers can share them. Largest first.
export const JOBS = {
  arun: [() => seatShape('maravijaya', true, false), () => seatShape('maravijaya', false, false), () => headGeo(116, 'gold'), () => yakHead(92), () => elephant(false), () => headGeo(84, 'green', false), () => headGeo(84, 'gold', false),
    () => { fistGeo(54); fistGeo(16); headGeo(46, 'white'); }, () => { yakHead(30); yakHead(34); yakHead(26); elephant(true); }, () => { seatShape('maravijaya', true, true); seatShape('maravijaya', false, true); headGeo(20, 'gold'); headGeo(20, 'green', false); headGeo(20, 'gold', false); headGeo(20, 'white'); }],
  kaew: [emeraldBody, () => yakHead(92), () => headGeo(84, 'gold', false), () => headGeo(84, 'green', false), () => lionBody(false), () => hermitBody(false), () => garudaHead(64), () => { fistGeo(54); fistGeo(16); },
    () => { yakHead(30); yakHead(26); lionBody(true); hermitBody(true); garudaHead(18); headGeo(20, 'gold', false); headGeo(20, 'green', false); }],
};
