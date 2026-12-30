import * as THREE from 'three';
import * as K from './kit.js';
import * as P from './parts.js';
import { T as Paint } from './painter.js';
import { emeraldBuddha, currentSeason } from './emerald.js';

const R2 = K.redent(2, 0.11), R3 = K.redent(3, 0.08), OCT = K.poly(8);
const TY = 3; // terrace height

let _candle; const candle = () => (_candle ||= new THREE.CylinderGeometry(0.03, 0.035, 0.5, 8).translate(0, 0.25, 0));
function ubosot(b) {
  b.at(4, 0, 23, Math.PI / 2, 1, () => {
    const hw = 7.6, hl = 20, ph = 2.2, wh = 10;
    P.hall(b, { name: 'พระอุโบสถ', edu: true, hw, hl, ph, wh, porch: 3.6, aisle: 2.6, base: 'blueTile', wall: 'ogive', col: 'pillar', field: 'roofBlue', border: 'roofOrange', roofH: 11, windows: 8, door: [2, 4.6], figure: 'garuda', painted: true, porchCeiling: 'redGold' });
    // gilded garudas gripping nagas around the base of the walls
    for (const s of [1, -1]) {
      for (let i = 0; i < 26; i++) P.garuda(b, s * (hw + 0.24), ph + 0.2, -hl + 0.8 + i * (hl * 2 - 1.6) / 25, s * Math.PI / 2, 1.28);
      b.box(0.62, 0.2, hl * 2, 'redwall', s * (hw + 0.2), ph, 0, { collide: false }); b.box(0.06, 1.35, hl * 2, 'blueGlass', s * (hw + 0.03), ph + 0.2, 0, { collide: false });
      b.scan('wp_garuda', s * (hw + 0.4), ph + 0.7, 0, 0.8, 1.4, hl * 2 - 1, { max: 14 });
      for (const e of [1, -1]) for (const x of [2.15, 5.75]) P.bronzeLion(b, s * x, ph, e * (hl + 5.3), e > 0 ? 0 : Math.PI, 1.5);
      for (const e of [1, -1]) P.bronzeLion(b, s * 1.75, ph, e * (hl + 1.5), e > 0 ? 0 : Math.PI, 1.5); // third pair, by the middle door
    }
    for (const e of [1, -1]) b.scan('wp_lion', 0, ph + 0.8, e * (hl + 5.3), 13, 1.9, 1.4, { max: 22 });
    // interior: every wall is painted from the floor up (layout from the Silpakorn study, see docs/asset-evidence.md; colours from photos 17-01 and 17-02)
    const iw = hw - 0.7, il = hl - 0.7, top = 9.4, inX = iw - 0.012, inZ = il - 0.012, dx = hw * 0.52;
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const c = -15 + i * 10, end = Math.abs(c) > 10, w = end ? 9.3 : 10, z = end ? c - Math.sign(c) * 0.35 : c, off = (z - c) * s; P.wallPainting(b, 'hallMural', [i % 2 + (s > 0 ? 1 : 3), s < 0], s * inX, ph, z, -s * Math.PI / 2, w, top, [-2.5, 2.5].map((q) => [q - off, 1.3, 1.3, 2.5]), { W: 10, H: top, x0: -5 - off }); }
    P.wallPainting(b, 'heavenMural', [], 0, ph, -inZ, 0, iw * 2, top, []); P.wallPainting(b, 'maraMural', [], 0, ph, inZ, Math.PI, iw * 2, top, [-dx, dx].map((x) => [x, 0, 2, 4.6]));
    b.at(0, ph, inZ, Math.PI, 1, () => { for (const x of [-dx, 0, dx]) { const w = x ? 2 : 2.3, h = x ? 4.6 : 5.06; for (const q of [1, -1]) b.box(0.24, h + 0.2, 0.14, 'altarGold', x + q * (w / 2 + 0.12), 0, 0.03, { collide: false }); b.box(w + 0.7, 0.3, 0.2, 'altarGold', x, h, 0.04, { collide: false }); if (!x) for (const q of [1, -1]) b.box(w / 2 - 0.02, h, 0.08, 'lacquer', q * w / 4, 0, 0.02, { collide: false }); } });
    const bays = 14, bay = il * 2 / bays; { const g = new THREE.PlaneGeometry(iw * 2, il * 2); g.rotateX(Math.PI / 2); const U = g.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getX(i) * 3, U.getY(i) * bays); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: Paint.ceilingBay().map, roughness: 0.55, metalness: 0.1 })); b.mesh(m, 0, ph + top, 0); m.castShadow = false; }
    for (let i = 1; i < bays; i++) b.box(iw * 2, 0.42, 0.34, 'redGold', 0, ph + top - 0.42, -il + i * bay, { collide: false }); for (const s of [1, -1]) b.box(0.3, 0.3, il * 2, 'redGold', s * (iw - 0.15), ph + top - 0.3, 0, { collide: false });
    for (const s of [1, -1]) for (const [x, z, y] of [[2.6, -5.5, 5.4], [4.9, -7.5, 6.3], [2.6, 2.5, 5.6], [2.6, 10.5, 5.6]]) P.crystalLamp(b, s * x, ph + y - 0.6, z, ph + top);
    b.at(0, ph, -11.5, 0, 1, () => {
      // the tiered altar (benja), steep as in photo 17-01, with rows of small bearers near the top
      b.prism(R3, [...[[3, 0.6], [2.86, 0.5], [2.6, 0.45], [2.42, 0.42], [2.18, 0.4], [1.98, 0.38], [1.74, 0.36], [1.55, 0.34]].reduce(([a, y], [q, d]) => [[...a, ...K.moulding(q, y, d, 0.13)], y + d], [[], 0])[0], [1.2, 3.45], [1.2, 3.82], [1.38, 3.86], [1.38, 3.96], [1.05, 3.98], [1.05, 4.26], [1.2, 4.3], [1.2, 4.4]], 'altarGold'); b.prism(R2, K.moulding(0.62, 4.4, 0.42, 0.08), 'altarGold');
      for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * Math.PI / 2, 1, () => { b.box(5, 0.16, 0.06, 'redGlass', 0, 0.22, 3.05, { collide: false }); b.box(4.3, 0.12, 0.06, 'redGlass', 0, 1.27, 2.63, { collide: false }); b.box(3.3, 0.1, 0.06, 'redGlass', 0, 2.1, 2.2, { collide: false }); for (let i = -2; i <= 2; i++) { P.goldFigure(b, 'deva', i * 0.44, 3.45, 1.27, 0, 0.42); P.goldFigure(b, 'deva', i * 0.38, 3.98, 1.1, 0, 0.32); } });
      for (const s of [1, -1]) for (const t of [1, -1]) b.box(0.11, 1.98, 0.11, 'altarGold', s * 0.95, 4.4, t * 0.95, { collide: false });
      b.prism(R2, K.mondopSpire(1.25, 2.95, 7), 'altarGold', { y: 6.35, collide: false });
      const g = emeraldBuddha(currentSeason()); b.mesh(g, 0, 4.88, 0.05, 0, 0.92); g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      for (const s of [1, -1]) { // two great crowned standing images (about 3 m) in front, ten smaller ones on the corners of the tiers, each under its umbrella
        b.lathe([[0.62, 0], [0.66, 0.1], [0.56, 0.22], [0.6, 0.5], [0.68, 0.62], [0.6, 0.7], [0.55, 0.85], [0, 0.86]], 'altarGold', { x: s * 4.2, z: 4.4, seg: 28 }); P.standingBuddha(b, s * 4.2, 0.85, 4.4, 0, 3); b.scan('wp_standing', s * 4.2, 2.35, 4.4, 1.1, 3, 1, { max: 24, edu: true }); P.chatra(b, s * 4.2, 0.85, 3.8, 6.2, 9);
        for (const [x, z, y, h] of [[1.55, 1.75, 2.85, 1.45], [2.1, 2.55, 2.1, 1.5], [2.75, 3.3, 1.15, 1.6], [2.45, -2.4, 2.1, 1.5], [3.4, -0.6, 0.9, 1.7]]) { b.prism(R2, K.moulding(0.36, 0, y, 0.08), 'altarGold', { x: s * x, z }); P.standingBuddha(b, s * x, y, z, 0, h); P.chatra(b, s * x, y, z - 0.42, h * 2.05, 7); }
        for (const [x, z] of [[1.4, 4.3], [2.4, 4.9]]) { b.lathe([[0.22, 0], [0.1, 0.25], [0.07, 1.15], [0.24, 1.3], [0.02, 1.36]], 'goldPlain', { x: s * x, z, seg: 14, collide: false }); b.instance('candle', candle(), 'crystal', { x: s * x, y: 1.34, z }); }
      }
      b.prism(R2, [...K.moulding(0.95, 0, 1.15, 0.14)], 'altarGold', { z: 3.5 }); P.goldBuddha(b, 'dhyana', 0, 1.15, 3.5, 0, 0.62); // the image at the foot of the altar
      b.box(iw * 2 - 2.4, 0.12, 0.12, 'altarGold', 0, 0.74, 7, { collide: false }); for (let i = 0; i < 13; i++) b.lathe([[0.07, 0], [0.04, 0.1], [0.055, 0.4], [0.035, 0.75]], 'altarGold', { x: -5.7 + i * 0.95, z: 7, seg: 8, collide: false }); b.wall(iw * 2 - 2.4, 0.86, 0.12, 0, 0, 7); // visitors' rail
      b.light(0, 6.8, 5.5, '#ffefcf', 46, 20); b.light(0, 5.6, 1.9, '#fff0d8', 5, 5);
      b.scan('wp_emerald', 0, 5.5, 0.05, 1.5, 1.7, 1.3, { max: 24, edu: true });
    });
    b.light(0, 6.5, 4, '#ffe9c4', 40, 26); b.light(0, 6.5, 14, '#ffe9c4', 45, 20);
    b.scan('wp_ubosot', 0, 11.5, 0, 24, 23, 48, { max: 75 });
    // boundary wall with bai sema shrines
    for (const [x, z] of [[14.6, 27], [14.6, 9], [14.6, -9], [14.6, -27], [-14.6, 27], [-14.6, 9], [-14.6, -9], [-14.6, -27]]) { b.prism(R2, [...K.moulding(0.75, 0, 1.1, 0.12), [0.6, 1.1], [0.55, 2.3], [0.75, 2.5]], 'ivory', { x, z }); b.prism(R2, K.mondopSpire(0.78, 2.6, 5), 'goldFine', { x, z, y: 2.5 }); }
  });
  for (const x of [-20, -4, 12, 28]) { if (x !== -4 && x !== 12) P.sala(b, x, 40.5, Math.PI / 2, { L: 5, W: 1.9 }); P.sala(b, x, 5, Math.PI / 2, { L: 5, W: 1.9 }); }
  for (const z of [16, 30]) { P.sala(b, 39, z, 0, { L: 5, W: 1.9 }); P.sala(b, -38.5, z, 0, { L: 5, W: 1.9 }); }
  for (const x of [-6.5, 14.5]) P.sala(b, x, 40.5, Math.PI / 2, { L: 5, W: 1.9 });
  westHalls(b);
}

// Behind the ubosot: two small halls either side of a spired tower, with the hermit seated in front of it (plan 01-01, nos 2, 3, 4, 7)
function westHalls(b) {
  for (const z of [16, 30]) b.at(-29, 0, z, -Math.PI / 2, 1, () => { b.box(5.4, 0.5, 5, 'marble', 0, 0, 0); b.box(4.6, 3.6, 4, 'white', 0, 0.5, 0); K.portal(b, 0, 0.5, 2, 0, 1.2, 2.4, {}); b.at(0, 4.1, 0, 0, 1, () => K.thaiRoof(b, { parts: [{ L: 4, W: 3, H: 3, y: 0.4 }, { L: 5.8, W: 3, H: 2.5, y: 0 }], field: 'roofBlue', border: 'roofOrange', layers: 2, scale: 0.6 })); });
  b.at(-29, 0, 23, -Math.PI / 2, 1, () => {
    b.prism(R2, K.moulding(2.3, 0, 1.1, 0.2), 'marble'); for (const s of [1, -1]) for (const t of [1, -1]) b.prism(R2, [[0.5, 1.1], [0.4, 1.5], [0.38, 4.6], [0.52, 5]], 'porcelainFine', { x: s * 1.45, z: t * 1.45 });
    b.lathe(K.chediProfile(0.95, 3.8), 'goldTile', { y: 1.1, seg: 24, collide: false }); b.prism(R2, [[2.1, 5], [2.35, 5.2], [2.35, 5.5]], 'porcelainFine'); b.prism(R2, K.mondopSpire(2.2, 6.5, 5), 'porcelain', { y: 5.5 });
    b.prism(K.poly(16), [[1.05, 0], [1.05, 0.7], [0.95, 0.8]], 'stone', { z: 3.6 }); P.hermit(b, 0, 0.8, 3.6, 0, 1.6);
  });
}

// South-east corner: Ho Phra Gandhararat and the prang-topped mondop behind it (plan nos 23, 24; photos 16-03 to 16-05)
function gandhara(b, x, z) {
  b.at(x, 0, z, Math.PI, 1, () => {
    b.box(7.4, 0.9, 11.6, 'white', 0, 0, 0);
    K.stairs(b, 0, 0, 7, 0, 1.8, 0.9, 1.3, 'marble');
    b.at(0, 0.9, 3, 0, 1, () => {
      b.box(3, 3.8, 4, 'blueTile', 0, 0, 0); b.box(4.6, 3.4, 2, 'blueTile', 0, 0, 0); for (const s of [1, -1]) for (const t of [1, -1]) b.box(0.36, 3.9, 0.36, 'porcelainFine', s * 1.5, 0, t * 2, { collide: false });
      K.portal(b, 0, 0, 2, 0, 1.1, 2.4, { mat: 'porcelainFine', spire: false }); const roof = { field: 'roofBlue', border: 'porcelainFine', trim: 'porcelainFine', pediment: 'pantheonTile', layers: 2, scale: 0.42 };
      b.at(0, 3.8, 0, 0, 1, () => { K.thaiRoof(b, { ...roof, parts: [{ L: 3.4, W: 2, H: 2.7, y: 0.4 }, { L: 4.8, W: 2, H: 2.2, y: 0 }] }); b.at(0, 0, 0, Math.PI / 2, 1, () => K.thaiRoof(b, { ...roof, parts: [{ L: 5.2, W: 1.4, H: 1.9, y: 0 }] })); b.at(0, 2.5, 0, 0, 1, () => { b.prism(R2, K.moulding(0.85, 0, 0.8, 0.12), 'porcelainFine'); b.at(0, 0.8, 0, 0, 1, () => b.prism(R2, K.prangProfile(0.75, 3.6, 6), 'prang5')); K.trident(b, 0, 4.5, 0, 0.25); }); });
    });
    b.at(0, 0.9, -2.6, 0, 1, () => {
      b.prism(OCT, [...K.moulding(3, 0, 1.3, 0.2), ...K.moulding(2.6, 1.3, 1.2, 0.18), ...K.moulding(2.2, 2.5, 1.1, 0.16)], 'white');
      for (const s of [1, -1]) for (const t of [1, -1]) b.prism(R2, [[0.44, 3.6], [0.36, 3.9], [0.34, 7], [0.46, 7.4]], 'blueTile', { x: s * 1.05, z: t * 1.05 });
      b.lathe(K.chediProfile(0.7, 2.9), 'goldTile', { y: 3.6, seg: 20, collide: false }); b.prism(R2, [[1.6, 7.4], [1.8, 7.6], [1.8, 7.9], [1.3, 8.1]], 'porcelainFine'); b.at(0, 8, 0, 0, 1, () => b.prism(R2, K.prangProfile(1.2, 4, 6), 'prang5')); K.trident(b, 0, 12.1, 0, 0.3);
    });
  });
}

function chedi(b, x, z) {
  b.at(x, TY, z, 0, 1, () => {
    b.lathe(K.chediProfile(10.2, 39), 'goldTile', { seg: 56 });
    for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * Math.PI / 2, 1, () => {
      b.box(3.4, 5.4, 4, 'goldTile', 0, 0, 8.6); K.portal(b, 0, 0.4, 10.65, 0, 1.5, 3.3, { spire: false });
      for (const s of [1, -1]) K.column(b, s * 1.55, 11, 0, 5.2, 0.24, 'goldTile');
      b.at(0, 5.4, 8.9, 0, 1, () => { K.thaiRoof(b, { parts: [{ L: 5.4, W: 2.3, H: 2.2, y: 0 }], layers: 2, scale: 0.45, field: 'goldTile', border: 'goldTile', pediment: 'goldFine', ends: [1] }); b.lathe(K.chediProfile(0.95, 4.2), 'goldTile', { y: 1.9, seg: 20 }); });
    });
    b.scan('wp_chedi', 0, 19, 0, 17, 38, 17, { max: 110 });
  });
}

function mondop(b, x, z) {
  b.at(x, TY, z, 0, 1, () => {
    b.prism(R2, [...K.moulding(8.2, 0, 1.2, 0.3), ...K.moulding(7.2, 1.2, 1, 0.25), [6.7, 2.2]], 'ivory');
    for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * Math.PI / 2, 1, () => {
      K.stairs(b, 0, 0, 9.9, 0, 2, 2.2, 3.2, 'marble', 'goldFine'); for (const s of [1, -1]) P.goldFigure(b, 'deva', s * 1.75, 0.3, 9.9, 0, 1.7);
      for (let i = 0; i < 5; i++) K.column(b, -5.7 + i * 2.85, 5.7, 2.2, 9, 0.34, 'pillarGold');
      K.portal(b, 0, 2.2, 4.25, 0, 1.6, 3.7, {});
      for (const s of [1, -1]) for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) P.goldFigure(b, 'deva', s * (1.9 + i * 1.25), 4 + j * 2.1, 4.24, 0, 1.6);
    });
    b.box(8.4, 9.2, 8.4, 'greenGlass', 0, 2.2, 0);
    b.prism(R3, [[6.9, 11.2], [7, 11.4], [7, 11.8]], 'goldFine'); b.box(13.2, 0.16, 13.2, 'redwall', 0, 11.1, 0, { collide: false }); K.tieredRoof(b, R3, 6.9, 27, 7, 'gold', 11.8);
    b.scan('wp_mondop', 0, 18, 0, 14, 36, 14, { max: 90 });
  });
}

function pantheon(b, x, z) {
  b.at(x, TY, z, 0, 1, () => {
    b.prism(R2, [...K.moulding(9.6, 0, 1.3, 0.3), [9, 1.3]], 'ivory');
    const roof = { field: 'roofRed', border: 'roofGreen', layers: 3, scale: 0.8 };
    for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * Math.PI / 2, 1, () => {
      K.stairs(b, 0, 0, 11.4, 0, 2.6, 1.3, 2, 'marble', 'marble'); b.box(6.4, 8.4 + k * 0.03, 7.6, 'pantheonTile', 0, 1.3, 3.8); K.portal(b, 0, 1.3, 7.6, 0, 1.8, 4, {});
      for (const s of [1, -1]) { for (const zz of [8.9, 5.4]) K.column(b, s * 3.7, zz, 1.3, 8.2, 0.3, 'pillarGold'); K.portal(b, s * 3.2, 2.6, 5.4, s * Math.PI / 2, 1.1, 2.4, {}); }
      b.at(0, 9.8, 4.6, 0, 1, () => K.thaiRoof(b, { ...roof, parts: [{ L: 6.2, W: 4.7, H: 6.6, y: 0.9 }, { L: 9.6, W: 4.7, H: 5.6, y: 0.2 }], ends: [1], figure: ['garuda', 'crown', 'unalom', 'viman'][k] })); // south Rama II, east Rama IV, north Rama I, west Rama III
    });
    b.prism(R3, [...K.moulding(3.3, 14, 2, 0.35), ...K.moulding(2.8, 16, 1.6, 0.3), ...K.moulding(2.4, 17.6, 1.4, 0.25), [2.1, 19]], 'pantheonPrang');
    b.at(0, 19, 0, 0, 1, () => { b.prism(R3, K.prangProfile(2.15, 14, 7), 'pantheonPrang'); K.trident(b, 0, 14.4, 0, 0.75); });
    b.scan('wp_bidon', 0, 18, 0, 20, 36, 20, { max: 95 });
  });
}

function suwanChedi(b, x, z) {
  b.at(x, TY, z, 0, 1, () => {
    b.prism(OCT, [[3.2, 0], [3.2, 0.4], [2.9, 0.5], [2.9, 1.2], [3.1, 1.3], [3.1, 1.5]], 'ivory');
    b.prism(R3, [[2.25, 1.5], [2.25, 1.75], [1.75, 1.85], [1.75, 2.9], [2.3, 3], [2.3, 3.2], ...K.moulding(1.9, 3.2, 1, 0.2), ...K.moulding(1.6, 4.2, 0.9, 0.18), ...K.moulding(1.35, 5.1, 0.8, 0.15), [1.05, 5.9], [1.1, 6.6], [0.85, 7.8], [0.6, 8.3], [0.75, 8.4], [0.75, 8.7]], 'goldTile');
    P.bearers(b, 'yak', 2, 1.75, 1.2, 1.85, 0, 0.92);
    const p = []; for (let i = 0; i < 9; i++) { const q = 0.6 - i * 0.055, y = 8.7 + i * 0.42; p.push([q * 0.7, y], [q, y + 0.14], [q * 0.75, y + 0.38]); } p.push([0.1, 12.6], [0.14, 14], [0.01, 16]); b.prism(R2, p, 'goldFine');
    b.scan('wp_suwan', 0, 8, 0, 5.6, 16, 5.6, { max: 48 });
  });
}

function angkor(b, x, z) { // stone model of Angkor Wat, about 1:20
  b.at(x, TY, z, 0, 1, () => {
    b.box(11, 0.8, 8.4, 'marble', 0, 0, 0);
    const tow = (px, pz, y, s) => b.prism(K.redent(2, 0.14), [[0.4, 0], [0.4, 0.5], ...Array.from({ length: 7 }, (_, i) => { const q = 0.42 * (1 - Math.pow(i / 7, 1.8)); return [[q, 0.5 + i * 0.17], [q * 0.92, 0.62 + i * 0.17]]; }).flat(), [0.02, 1.85]], 'khmer', { x: px, z: pz, y, s, collide: false });
    const court = (w, d, y, h) => { for (const s of [1, -1]) { b.box(w, h, 0.32, 'khmer', 0, y, s * d / 2, { collide: false }); b.box(0.32, h, d, 'khmer', s * w / 2, y, 0, { collide: false }); b.prism(K.SQUARE, [[0.3, 0], [0.12, 0.2], [0, 0.24]], 'khmer', { y: y + h, z: s * d / 2, sx: w / 0.6, collide: false }); b.prism(K.SQUARE, [[0.3, 0], [0.12, 0.2], [0, 0.24]], 'khmer', { y: y + h, x: s * w / 2, sz: d / 0.6, collide: false }); } };
    b.box(10, 0.15, 7.6, 'khmer', 0, 0.8, 0, { collide: false }); court(9.4, 7, 0.95, 0.4);
    b.box(6.4, 0.4, 5, 'khmer', 0, 0.95, 0, { collide: false }); court(6, 4.6, 1.35, 0.42); for (const s of [1, -1]) for (const t of [1, -1]) { tow(s * 3, t * 2.3, 1.35, 0.7); tow(s * 1.45, t * 1.45, 2.3, 0.85); }
    b.prism(K.SQUARE, [[2.1, 1.35], [1.75, 2.3]], 'khmer', { collide: false }); court(2.9, 2.9, 2.3, 0.35); tow(0, 0, 2.3, 1.5);
    b.box(4.6, 0.12, 0.7, 'khmer', -3.4, 0.98, 0, { collide: false }); b.wall(9.8, 2.2, 7.4, 0, 0.8, 0);
    b.scan('wp_angkor', 0, 2.6, 0, 10, 4, 7.6, { max: 26 });
  });
}

function belfry(b, x, z) { // south of the ubosot on its cross axis (plan no. 25); shape from photos 11-01 to 11-05, size estimated
  b.at(x, 0, z, 0, 1, () => {
    b.prism(R3, [...K.moulding(2.9, 0, 1.2, 0.22), [2.55, 1.2], [2.45, 5], [2.75, 5.4], [2.75, 5.7], ...K.moulding(2.25, 5.7, 0.9, 0.16), ...K.moulding(1.95, 6.6, 0.8, 0.14), ...K.moulding(1.7, 7.4, 0.7, 0.12)], 'porcelainFine');
    for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * Math.PI / 2, 1, () => { K.portal(b, 0, 1.1, 2.54, 0, 0.9, 2.1, { spire: false, mat: 'porcelainFine' }); for (const s of [1, -1]) b.box(0.62, 3.2, 0.08, 'greenGlass', s * 1.35, 1.5, 2.52, { collide: false }); b.box(1.9, 0.3, 0.12, 'goldFine', 0, 10.6, 1.15, { collide: false }); });
    for (const s of [1, -1]) for (const t of [1, -1]) b.prism(R2, [[0.3, 8.1], [0.2, 8.4], [0.18, 10.4], [0.3, 10.9]], 'goldFine', { x: s * 1.15, z: t * 1.15 });
    b.box(2.4, 0.14, 0.18, 'wood', 0, 10.7, 0, { collide: false }); b.lathe([[0, 10.6], [0.18, 10.45], [0.3, 10.1], [0.34, 9.6], [0.44, 9.25], [0.38, 9.25], [0.3, 9.5]], 'goldPlain', { seg: 20, collide: false });
    b.prism(R2, [[1.5, 10.9], [2, 11.1], [2, 11.3]], 'goldFine'); K.tieredRoof(b, R2, 1.95, 8.4, 4, 'gold', 11.3);
    b.scan('wp_belfry', 0, 9.5, 0, 5.8, 19, 5.8, { max: 60 });
  });
}

let _arch; const arch = () => (_arch ||= (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.5, 0.6); s.quadraticCurveTo(0.42, 1, 0, 1.12); s.quadraticCurveTo(-0.42, 1, -0.5, 0.6); return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false, curveSegments: 4 }); })());
function prang8(b, x, z, mat) {
  b.at(x, 0, z, 0, 1, () => {
    b.prism(OCT, [[3.6, 0], [3.6, 0.8], ...K.moulding(3, 0.8, 1.6, 0.3), ...K.moulding(2.6, 2.4, 1.3, 0.25)], 'ivory');
    for (let k = 0; k < 8; k++) b.at(0, 0, 0, k * Math.PI / 4, 1, () => { for (const [r, y, h, dx] of [[2.98, 1.4, 0.62, 0.72], [2.58, 2.9, 0.5, 0.6]]) for (const i of [-1, 0, 1]) b.instance('prangArch', arch(), 'black', { x: i * dx, y, z: r, s: [h * 0.62, h, 1] }); });
    b.prism(R3, [...K.moulding(2.2, 3.7, 1.4, 0.25), [1.8, 5.1], [1.75, 9], [2.2, 9.4], [2.2, 9.9]], mat); P.bearers(b, 'yak', 2, 9.9, 0.9, 1.6, 0, 0.8);
    b.prism(R3, [[2.1, 10.8], [2.2, 11], [1.9, 11.4]], mat); b.at(0, 11.4, 0, 0, 1, () => { b.prism(R3, K.prangProfile(1.85, 14, 8), mat); K.trident(b, 0, 14.4, 0, 0.55); });
    for (let k = 0; k < 4; k++) b.at(0, 0, 0, k * Math.PI / 2, 1, () => { K.portal(b, 0, 5.2, 1.8, 0, 0.9, 2.2, { spire: false }); P.goldFigure(b, 'deva', 0.95, 5.1, 1.95, 0, 1.6); });
    b.scan('wp_atsada', 0, 14, 0, 6, 28, 6, { max: 80 });
  });
}

export function* buildWatPhraKaew(engine) {
  const b = new K.Builder(); b.loc = 'kaew';
  b.spawn = { pos: [50, 0, -1.5], yaw: Math.PI / 2 + 0.16, pitch: 0.16 };
  b.bounds = { walk: [-82, 83, -62, 60], fly: [-160, 160, -150, 140, 110] };
  b.shadowCenter = new THREE.Vector3(0, 0, -5); b.shadowRadius = 100;
  b.box(170, 1, 126, 'paving', 0, -1, -0.5);
  yield; ubosot(b);

  // Than Phaithi terrace: seven stairs, N2 S3 E1 W1
  const X0 = -47, X1 = 41, Z0 = -40, Z1 = -5, zc = -19.5, mx = (X0 + X1) / 2, mz = (Z0 + Z1) / 2, W = X1 - X0, D = Z1 - Z0;
  b.box(W, 0.4, D, 'marble', mx, 0, mz); b.box(W - 0.6, TY - 0.8, D - 0.6, 'white', mx, 0.4, mz); b.box(W, 0.3, D, 'marble', mx, TY - 0.3, mz);
  const st = [[-22, Z1, 0], [-6, Z1, 0], [9, Z1, 0], [-22, Z0, Math.PI], [9, Z0, Math.PI], [X1, zc, Math.PI / 2], [X0, zc, -Math.PI / 2]], run = 4.2;
  yield; for (const [x, z, r] of st) b.at(x, 0, z, r, 1, () => K.stairs(b, 0, 0, run, 0, 4, TY, run, 'marble', 'greenGlass'));
  const rail = (a, c, fix, alongX) => { const cuts = st.filter(([x, z]) => (alongX ? z === fix : x === fix)).map(([x, z]) => (alongX ? x : z)).sort((p, q) => p - q); let s = a; for (const q of [...cuts, null]) { const e = q === null ? c : q - 2.3; if (alongX) K.balustrade(b, s, fix + (fix === Z1 ? -0.3 : 0.3), e, fix + (fix === Z1 ? -0.3 : 0.3), TY, 'marble'); else K.balustrade(b, fix + (fix === X1 ? -0.3 : 0.3), s, fix + (fix === X1 ? -0.3 : 0.3), e, TY, 'marble'); s = q + 2.3; } };
  rail(X0, X1, Z1, true); rail(X0, X1, Z0, true); rail(Z0, Z1, X1, false); rail(Z0, Z1, X0, false);
  yield; chedi(b, -32, zc); yield; mondop(b, -6, zc - 0.5); yield; pantheon(b, 20, zc); yield; suwanChedi(b, 36.5, zc - 10); suwanChedi(b, 36.5, zc + 10); angkor(b, -6, -34.4);
  const kinds = ['kinnari', 'apsonsi', 'deva'];
  yield; [[34, zc - 4], [34, zc + 4], [12.5, -8], [28, -8], [12.5, -31], [28, -31], [5.5, zc - 5.5], [5.5, zc + 5.5], [-17, zc - 9], [-17, zc + 9]].forEach(([x, z], i) => {
    b.prism(R2, K.moulding(0.55, TY, 1.1, 0.1), 'ivory', { x, z }); P.goldFigure(b, kinds[i % 2], x, TY + 1.1, z, x > 20 ? Math.PI / 2 : z < zc ? Math.PI : 0, 2.1); b.scan('wp_himaphan', x, TY + 2.1, z, 1.5, 2.6, 1.5, { max: 18 });
  });
  yield; for (const [x, z] of [[-15, -9.5], [3, -9.5], [-16, -33], [4.5, -33]]) { b.prism(R2, K.moulding(1.1, TY, 1.6, 0.15), 'ivory', { x, z }); for (const s of [1, -1]) for (const t of [1, -1]) b.box(0.12, 1.7, 0.12, 'goldFine', x + s * 0.7, TY + 1.6, z + t * 0.7, { collide: false }); b.prism(R2, K.mondopSpire(1, 3.6, 5), 'goldFine', { x, z, y: TY + 3.3 }); b.box(0.7, 1.1, 0.7, 'goldPlain', x, TY + 1.6, z, { collide: false }); }

  yield; belfry(b, 4, 41); gandhara(b, 47.5, 38);
  // northern halls
  yield; b.at(-28, 0, -49.5, Math.PI / 2, 1, () => P.hall(b, { hw: 2.6, hl: 7, ph: 0.8, wh: 5, porch: 1.4, aisle: 0.6, colR: 0.25, roofH: 4.6, interior: false, sideDoors: false, windows: 4, door: [1.4, 2.8], field: 'roofGreen', border: 'roofOrange', layers: 2, winSpire: false, col: 'whiteGlass', spacing: 3 }));
  yield; b.at(30, 0, -49.5, -Math.PI / 2, 1, () => P.hall(b, { hw: 2.8, hl: 9, ph: 0.8, wh: 5.6, porch: 1.4, aisle: 0.6, colR: 0.25, roofH: 5, interior: false, sideDoors: false, windows: 5, door: [1.4, 2.8], field: 'roofYellow', border: 'roofOrange', layers: 2, winSpire: false, col: 'whiteGlass', spacing: 3 }));
  yield; b.at(0, 0, -49.5, 0, 1, () => { b.prism(R2, K.moulding(4.2, 0, 1.2, 0.2), 'ivory'); for (const ry of [0, Math.PI / 2]) b.at(0, 1.2, 0, ry, 1, () => { b.box(3.6, 5, 7.4, 'porcelainFine', 0, 0, 0); for (const e of [0, Math.PI]) b.at(0, 0, 0, e, 1, () => K.portal(b, 0, 0, 3.7, 0, 1.3, 3, {})); b.at(0, 5, 0, 0, 1, () => K.thaiRoof(b, { parts: [{ L: 5.6, W: 2.6, H: 3.4, y: 0.4 }, { L: 8.4, W: 2.6, H: 2.8, y: 0 }], layers: 2, scale: 0.55, field: 'porcelain', border: 'porcelainFine', trim: 'porcelainFine', pediment: 'porcelainFine' })); }); b.prism(R2, K.crownProfile(1.8, 9), 'porcelain', { y: 8.6 }); });

  // gallery with Ramakien murals, gates and guardians
  const G = { x0: -61.5, x1: 61.5, z0: -58.5, z1: 47.5 }, gx = 0, gz = (G.z0 + G.z1) / 2, LX = G.x1 - G.x0, LZ = G.z1 - G.z0, o = { murals: true, col: 'white' }, GW = [23, -2, -35], GS = -30; // west and south gates, spaced as on plan 01-01
  yield; P.gallery(b, G.x1, gz, 0, LZ, { ...o, hide: [zc - gz, 23 - gz], doors: [zc - gz, 23 - gz] }); P.gallery(b, G.x0, gz, Math.PI, LZ, { ...o, offset: 5, hide: GW.map((z) => gz - z), doors: GW.map((z) => gz - z) });
  yield; P.gallery(b, gx, G.z0, Math.PI / 2, LX, { ...o, offset: 2 }); P.gallery(b, gx, G.z1, -Math.PI / 2, LX, { ...o, offset: 7, hide: [-GS], doors: [-GS] });
  const seg = (x, z, w, d) => b.scan('wp_mural', x, 2.75, z, w, 2.7, d, { max: 13 });
  yield; for (let i = 0; i < 9; i++) { const x = -52 + i * 13; seg(x, G.z0 - 2.1, 12, 0.5); if (Math.abs(x - GS) > 8) seg(x, G.z1 + 2.1, 12, 0.5); }
  yield; for (let i = 0; i < 8; i++) { const z = -50 + i * 13; if (Math.min(Math.abs(z - zc), Math.abs(z - 23)) > 6) seg(G.x1 + 2.1, z, 0.5, 12); if (Math.min(...GW.map((g) => Math.abs(z - g))) > 6) seg(G.x0 - 2.1, z, 0.5, 12); }
  const gate = (x, z, ry, l, r) => b.at(x, 0, z, ry, 1, () => { // faces local +z, into the temple
    for (const m of [1, -1]) { b.box(1.3, 6.4, 6, 'white', m * 1.85, 0, 0); b.box(0.12, 4.1, 1.1, 'redwall', m * 1.12, 0.6, 1.2, { collide: false }); b.box(0.05, 3.7, 0.9, 'goldFine', m * 1.05, 0.8, 1.2, { collide: false }); } // leaves folded back against the passage
    b.box(2.4, 1.5, 6, 'white', 0, 4.9, 0); b.box(2.4, 0.55, 6, 'marble', 0, 0, 0); for (const m of [1, -1]) { b.box(3, 0.28, 0.6, 'marble', 0, 0, m * 3.3); K.portal(b, 0, 0.55, m * 3, m > 0 ? 0 : Math.PI, 2.4, 4.35, { leaf: null, spire: false }); }
    b.at(0, 6.4, 0, 0, 1, () => K.thaiRoof(b, { parts: [{ L: 6, W: 3.6, H: 4, y: 0.6 }, { L: 8, W: 3.6, H: 3.3, y: 0 }], layers: 2, scale: 0.7 }));
    P.yaksha(b, { x: 4.6, z: 5.4, ry: 0, tall: 6, id: 'wp_yak', ...l }); P.yaksha(b, { x: -4.6, z: 5.4, ry: 0, tall: 6, id: 'wp_yak', ...r });
  });
  const E = -Math.PI / 2, Wd = Math.PI / 2;
  yield; gate(G.x1, zc, E, { skin: '#b5352c', armour: '#2f6b52', crown: 'bamboo' }, { skin: '#2f8a52', armour: '#a83a34', crown: 'bamboo' }); // Suriyaphop / Intarachit
  yield; gate(G.x1, 23, E, { skin: '#7fb87a', armour: '#7c3f86', crown: 'naga' }, { skin: '#24346e', armour: '#b0803a', crown: 'naga' }); // Mangkonkan / Wirunhok
  yield; gate(GS, G.z1, Math.PI, { skin: '#7a4a2a', armour: '#2d5f7c', crown: 'bamboo', trunk: true }, { skin: '#1f5c38', armour: '#a34a30', crown: 'bamboo', trunk: true }); // Thotsakhirithon / Thotsakhiriwan
  yield; gate(G.x0, GW[0], Wd, { skin: '#efece2', armour: '#3c6f94', crown: 'cock', heads: 1 }, { skin: '#4f2a6b', armour: '#3d7c5b', heads: 1 }); // Chakkrawat / Atsakanmala
  yield; gate(G.x0, GW[1], Wd, { skin: '#2a7d4a', armour: '#a8332e', heads: 2 }, { skin: '#f0ede4', armour: '#4a7f68', heads: 3 }); // Thotsakan / Sahatsadecha
  yield; gate(G.x0, GW[2], Wd, { skin: '#b9a0cf', armour: '#8f3440', crown: 'cock' }, { skin: '#25402f', armour: '#aa7c37', crown: 'cock' }); // Maiyarap / Wirunchambang

  yield; [0, 1, 2, 3, 4, 5, 6, 7].map((i) => 'prang' + i).forEach((m, i) => prang8(b, i === 2 || i === 3 ? 52.5 : 74, [-50, -34, -33, 4, -4, 12, 28, 44][i], m));
  yield; for (const [x, z] of [[47, 10], [44, -44], [-50, 12], [-54, -46], [-50, 34], [-48, 42], [-18, 42.5], [-38, 2], [44, 1.5]]) K.tree(b, x, z, 1.05, 'topiary', 0.65);
  yield; for (let i = 0; i < 6; i++) { P.stoneMan(b, -42 + i * 15, 0, -2.2, 0, 1.7); }

  yield* b.finishing(); return b;
}
