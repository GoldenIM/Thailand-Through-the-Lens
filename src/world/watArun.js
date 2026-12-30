import * as THREE from 'three';
import * as K from './kit.js';
import * as P from './parts.js';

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
    P.bearers(b, 'yak', 2.25, 1.5, 1.15, 1.9, 0, 0.95, 'yakWhite');
    for (const s of [1, -1]) { // tall closed chamber with green lattice windows (photos 07-01 to 07-04), open to the outside here so the story inside can be seen
      for (const t of [1, -1]) b.prism(R2, [[0.5, 3.1], [0.42, 3.5], [0.4, 7.5], [0.55, 7.9]], 'porcelainFine', { x: s * 1.75, z: t * 1.6 });
      b.box(0.24, 4.7, 3, 'porcelainFine', s * 2, 3.1, 0); b.box(0.12, 3.3, 1.1, 'doorGreen', s * 2.13, 3.8, 0, { collide: false }); for (let i = 1; i < 8; i++) b.box(0.05, 0.05, 1.1, 'greenGlass', s * 2.2, 3.8 + i * 0.41, 0, { collide: false });
    }
    b.box(3.4, 4.7, 0.24, 'redwall', 0, 3.1, -1.7); b.box(1.3, 3.3, 0.12, 'doorGreen', 0, 3.8, -1.86, { collide: false });
    b.at(0, 3.1, -0.1, 0, 0.88, () => P.lifeScene(b, ['sermon', 'enlightenment', 'birth', 'parinirvana'][k])); // k: south, east, north, west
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

function chineseSala(b, x, z) {
  b.at(x, 0, z, 0, 1, () => {
    b.box(5.4, 0.5, 6.4, 'greenGranite', 0, 0, 0);
    for (const s of [1, -1]) for (const t of [-1, 0, 1]) { b.lathe([[0.3, 0.5], [0.2, 0.7], [0.18, 3.3], [0.28, 3.5]], 'greenGranite', { x: s * 2.1, z: t * 2.6, seg: 10, collide: false }); b.wall(0.4, 3, 0.4, s * 2.1, 0.5, t * 2.6); }
    b.box(5, 0.3, 6, 'greenGranite', 0, 3.5, 0);
    for (let i = 0; i < 2; i++) { const g = K.prism(K.SQUARE, [[3.5 - i * 1.6, 3.8 + i * 1.05], [2.4 - i * 1.4, 4.3 + i * 1.1], [1.6 - i * 1.3, 4.9 + i * 1.2]], { sz: 1.15 }); const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const e = Math.min(Math.abs(p.getX(k)) / 3.5, 1) * Math.min(Math.abs(p.getZ(k)) / 4, 1); if (p.getY(k) < 3.9) p.setY(k, p.getY(k) + e * 0.55); } g.computeVertexNormals(); b.add(g, 'greenGranite', { collide: true }); }
  });
}

function boat(b, kind) {
  const g = new THREE.Group(), M = b.m, add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  const s = new THREE.Shape(), L = kind ? 9 : 7, w = kind ? 2.1 : 0.85; s.moveTo(-L, -w * 0.5); s.quadraticCurveTo(0, -w * 1.2, L, -0.08); s.lineTo(L, 0.08); s.quadraticCurveTo(0, w * 1.2, -L, w * 0.5);
  const hull = add(new THREE.ExtrudeGeometry(s, { depth: kind ? 1.3 : 0.7, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: kind ? '#e8e2d2' : '#7b3f22', roughness: 0.5 }), 0, -0.3, 0); hull.rotation.x = -Math.PI / 2;
  add(new THREE.BoxGeometry(L * 1.15, 0.12, w * 1.9), new THREE.MeshStandardMaterial({ color: kind ? '#c76a2a' : '#2f6f9a', roughness: 0.6 }), -1, kind ? 3.2 : 2.1, 0);
  for (const sx of [-0.62, -0.2, 0.2, 0.44]) for (const sz of [1, -1]) add(new THREE.BoxGeometry(0.08, kind ? 2.4 : 1.8, 0.08), M.white, sx * L - 0.4, kind ? 2 : 1.2, sz * w * 0.85);
  return g;
}

export function buildWatArun(engine) {
  const b = new K.Builder();
  b.spawn = { pos: [58.5, 0, 0], yaw: Math.PI / 2, pitch: 0.2 };
  b.bounds = { walk: [-50, 71, -123, 47], fly: [-130, 210, -190, 130, 110] };
  b.shadowCenter = new THREE.Vector3(4, 0, -34); b.shadowRadius = 112;
  // ground & river
  b.box(220, 1, 330, 'grass', -49, -1.02, -30); b.box(116, 1, 178, 'paving', 3.5, -1, -38);
  b.box(1.2, 1.1, 178, 'greenGranite', 62, 0, -38, { collide: false }); b.wall(1.2, 1.4, 86, 62, 0, -84 + 0.0); b.wall(1.2, 1.4, 46, 62, 0, 28);
  b.box(3, 4, 330, 'stone', 62, -4.2, -30); b.box(1.25, 1.12, 9, 'marble', 62, -1.08, 0);
  b.box(14, 0.6, 8, 'wood', 68, -0.6, 0); for (const s of [1, -1]) { K.balustrade(b, 62.6, s * 3.8, 74, s * 3.8, 0); b.lathe([[0.25, -4], [0.25, 3], [0, 3.3]], 'wood', { x: 74, z: s * 4.4, seg: 8, collide: false }); }
  b.group.add(engine.water(220, 900, 171, -1.7, -30));

  centralPrang(b);
  for (const s of [1, -1]) for (const t of [1, -1]) satellite(b, s * 25, t * 25);
  for (let k = 0; k < 4; k++) mondop(b, k);

  // the small ubosot and vihara of the Ayutthaya-period temple, facing the river
  for (const s of [-1, 1]) b.at(45, 0, s * 15, Math.PI / 2, 1, () => {
    P.hall(b, { hw: 3.2, hl: 5, ph: 0.8, wh: 4.2, porch: 2.2, aisle: 0.6, colR: 0.28, roofH: 4.6, sideDoors: false, interior: false, windows: 3, door: [1.5, 2.7], field: 'roofOrange', border: 'roofBlue', layers: 2, winSpire: false, spacing: 3, col: 'white' });
    b.scan(s < 0 ? 'wa_botnoi' : 'wa_vihara', 0, 5, 0, 9, 10, 16, { max: 42 });
  });
  for (const z of [-58, -40, -24, 24, 34, 44]) chineseSala(b, 56, z);

  // ubosot inside its cloister
  const cx = -14, cz = -88;
  b.at(cx, 0, cz, Math.PI / 2, 1, () => {
    P.hall(b, { name: 'พระอุโบสถ', hw: 7, hl: 13.5, ph: 1.5, wh: 8.2, porch: 3.4, aisle: 2.6, wall: 'porcelainFine', col: 'porcelainFine', roofH: 9.5, field: 'roofYellow', border: 'roofGreen', figure: 'deva', centre: false, windows: 6 });
    b.at(0, 1.5, 13.6, 0, 1, () => { // bussabok shrine between the front doors
      b.prism(R2, K.moulding(1.25, 0, 1.7, 0.2), 'porcelain'); for (const s of [1, -1]) for (const t of [0, 1]) b.box(0.18, 2.9, 0.18, 'goldFine', s * 0.95, 1.7, t * 1.7 - 0.75, { collide: false });
      b.prism(R2, K.mondopSpire(1.25, 4.2, 4), 'goldFine', { y: 4.6 }); P.goldFigure(b, 'deva', 0, 1.7, 0.1, 0, 2.7);
    });
    // principal image
    b.at(0, 1.5, -8.4, 0, 1, () => {
      b.prism(R2, [...K.moulding(3, 0, 1.2, 0.3), ...K.moulding(2.4, 1.2, 0.9, 0.25), ...K.moulding(1.9, 2.1, 0.7, 0.2)], 'gold'); P.goldBuddha(b, 'maravijaya', 0, 2.8, 0, 0, 2.7);
      for (const s of [1, -1]) { P.goldFigure(b, 'deva', s * 2.3, 1.2, 1.7, 0, 1.6); b.box(1.2, 0.8, 0.8, 'redwall', s * 4.4, 0, 1.6); b.lathe([[0.2, 0.8], [0.32, 1.1], [0.14, 1.5], [0.02, 2.2]], 'goldPlain', { x: s * 4.4, z: 1.6, seg: 12, collide: false }); }
      b.box(2.6, 0.7, 0.8, 'redwall', 0, 0, 3.7);
      b.scan('wa_buddha', 0, 4.4, 0, 3, 3.4, 2.4, { max: 24 });
      b.light(0, 5.2, 5.5, '#ffd9a0', 60, 22);
    });
    b.light(0, 6.5, 4.5, '#ffdcae', 55, 24);
    for (let i = 0; i < 4; i++) for (const s of [1, -1]) P.mural(b, i * 2 + (s > 0 ? 1 : 0), s * 6.26, 7, -10 + i * 6.6, -s * Math.PI / 2, 6.3, 2.9);
    b.scan('wa_ubosot', 0, 10, 0, 21, 20, 35, { max: 75 });
  });
  const X0 = -47, X1 = 19, Z0 = -114, Z1 = -62, run = (x, z, ry, len) => P.gallery(b, x, z, ry, len, { buddhas: true, field: 'roofGreen', border: 'roofOrange' });
  run(X0, cz, Math.PI, Z1 - Z0); run((X0 + X1) / 2, Z0, Math.PI / 2, X1 - X0 + 5); run((X0 + X1) / 2, Z1, -Math.PI / 2, X1 - X0 + 5);
  const half = (Z1 - Z0) / 2 - 4.5; run(X1, Z0 + half / 2, 0, half); run(X1, Z1 - half / 2, 0, half);
  gate(b, 20.5, cz);
  P.yaksha(b, { x: 28, z: cz - 5.4, ry: Math.PI / 2, skin: '#f2efe6', armour: '#cdbf9f', cloth: '#5c7fa3', crown: 'royal', heads: 3, id: 'wa_yak' }); // Sahatsadecha
  P.yaksha(b, { x: 28, z: cz + 5.4, ry: Math.PI / 2, skin: '#2c7a4c', armour: '#4b8a63', cloth: '#a03d2e', crown: 'royal', heads: 2, id: 'wa_yak' }); // Thotsakan, on the south side
  for (const [x, z] of [[X0 + 7, Z0 + 7], [X0 + 7, Z1 - 7], [X1 - 7, Z0 + 7], [X1 - 7, Z1 - 7]]) { b.prism(OCT, [[1.3, 0], [1.3, 0.8], [1, 1]], 'stone', { x, z }); for (let i = 0; i < 6; i++) b.prism(OCT, [[0.85 - i * 0.08, 0], [0.8 - i * 0.08, 0.8], [1.15 - i * 0.09, 0.9], [0.7 - i * 0.08, 1.15]], 'stone', { x, z, y: 1 + i * 1.12 }); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283, x = cx + Math.cos(a) * 25, z = cz + Math.sin(a) * 16.4; b.prism(R2, [...K.moulding(0.8, 0, 1, 0.12), [0.65, 1], [0.6, 2], [0.8, 2.2]], 'ivory', { x, z }); b.prism(R2, K.mondopSpire(0.8, 2.4, 4), 'porcelain', { x, z, y: 2.2 }); }
  for (let i = 0; i < 9; i++) for (const s of [1, -1]) { P.stoneMan(b, cx - 26 + i * 6.5, 0, cz + s * 19.2, s > 0 ? Math.PI : 0, 1.6); b.scan('wa_stone', cx - 26 + i * 6.5, 0.85, cz + s * 19.2, 1.2, 1.9, 1.2, { max: 16 }); }
  for (const [x, z, w, d] of [[X0 + 1.5, cz, 1.4, 40], [cx, Z0 + 1.5, 52, 1.4], [cx, Z1 - 1.5, 52, 1.4]]) b.scan('wa_cloister', x, 2.1, z, w, 1.9, d, { max: 16, edu: true });

  // planting
  for (const z of [-54, -50, 40, 45]) for (const x of [38, 28, 14, -4, -22]) K.tree(b, x + (z % 7), z, 0.9 + ((x * z) % 5 + 5) % 5 * 0.07);
  for (const [x, z] of [[50, 6.5], [50, -6.5], [38, 6], [38, -6], [36, 9], [36, -9], [24, cz + 12], [24, cz - 12], [-4, -67], [-24, -67], [-4, -109], [-24, -109]]) K.tree(b, x, z, 1, 'topiary', 0.65);
  for (const z of [-118, -100, -80, -66]) K.tree(b, 48, z, 1.15); for (let i = 0; i < 22; i++) K.tree(b, -56 - (i % 3) * 7, -130 + i * 9, 1.2 + (i % 4) * 0.12);
  for (let i = 0; i < 9; i++) { K.tree(b, 50 - i * 12, 56 + (i % 2) * 5, 1.2); K.tree(b, 50 - i * 12, -133 - (i % 2) * 5, 1.2); }
  // perimeter walls and neighbouring roofs
  b.box(0.5, 2.6, 178, 'white', -53, 0, -38); b.box(114, 2.6, 0.5, 'white', 4, 0, 50); b.box(114, 2.6, 0.5, 'white', 4, 0, -126);
  for (let i = 0; i < 7; i++) b.at(-86, 0, -122 + i * 28, 0, 1, () => { b.box(9, 6, 17, 'white', 0, 0, 0); b.at(0, 6, 0, 0, 1, () => K.thaiRoof(b, { parts: [{ L: 19, W: 6, H: 4, y: 0 }], layers: 2, field: 'roofRed', border: 'roofRed', scale: 0.7, trim: 'white', pediment: 'white' })); });
  P.city(b, [[-420, -120, -380, 260, 110, 8, 46], [300, 620, -480, 380, 150, 9, 90], [-100, 50, 150, 420, 40, 8, 30], [-100, 50, -430, -210, 40, 8, 30]]);
  // the far bank: embankment, trees and the Grand Palace skyline
  b.box(300, 3, 900, 'stone', 432, -3, -30, { collide: false });
  for (let i = 0; i < 46; i++) K.tree(b, 288 + (i % 4) * 5, -390 + i * 17, 1.5 + (i % 5) * 0.15);
  b.at(330, 0, -120, 0, 1, () => { b.lathe(K.chediProfile(13, 40), 'goldTile', { collide: false }); b.prism(R2, K.mondopSpire(9, 34, 6), 'gold', { z: 30, y: 9, collide: false }); b.box(16, 9, 16, 'greenGlass', 0, 0, 30, { collide: false }); });
  for (const z of [-190, -150, -60, -20]) b.at(322, 8, z, 0, 1, () => K.thaiRoof(b, { parts: [{ L: 30, W: 9, H: 10, y: 0 }], layers: 2, field: 'roofOrange', border: 'roofGreen' }));

  for (let i = 0; i < 7; i++) {
    const g = boat(b, i % 3 === 0), dir = i % 2 ? 1 : -1, x = 92 + i * 17, v = 3.2 + (i * 1.7) % 4; let z = -280 + i * 83; g.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2; b.group.add(g);
    b.ticks.push((dt, t) => { z += dir * v * dt; if (Math.abs(z + 30) > 330) z = -30 - dir * 329; g.position.set(x, -1.2 + Math.sin(t * 1.3 + i) * 0.08, z); g.rotation.x = Math.sin(t * 0.9 + i) * 0.03; });
  }
  return b.finish();
}
