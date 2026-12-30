import * as THREE from 'three';
import * as RAW from './textures.js';
import { crew } from './studio.js';

// Pictures are painted by the workers. The page gets an empty texture at once and fills it when the pixels arrive; painted() waits for the last one.
const NORMAL = ['porcelainBands', 'porcelainChains', 'porcelainLace', 'ogiveNet', 'pillarGlass', 'goldCourses', 'glassMosaic', 'goldRelief', 'paving', 'ribbedRoof', 'facade'], FLAT = ['plaster', 'grass', 'ceilingStars', 'windows', 'concrete', 'asphalt', 'roofTiles', 'redGold', 'ceilingBay', 'lacquer'], ONE = ['waterNormal', 'tileRelief', 'muralPanel', 'hallMural', 'heavenMural', 'maraMural'];
const remote = typeof OffscreenCanvas !== 'undefined' && !!OffscreenCanvas.prototype.getContext, fresh = [], waiting = new Set();

function blank({ color, repeat }) {
  const all = [], t = new THREE.DataTexture(null, 1, 1); if (color) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.flipY = true; t.anisotropy = 8; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.version = 0;
  const track = (x) => { all.push(x); x.clone = () => track(THREE.DataTexture.prototype.clone.call(x)); x.version = t.done ? 1 : 0; x.onUpdate = () => { t.image.data = null; }; return x; }; track(t); // the pixels live on the graphics card only; copies share them
  t.fill = ({ w, h, data }) => { t.image = { width: w, height: h, data }; t.done = true; t.needsUpdate = true; for (const x of all) { x.version = t.version; fresh.push(x); } };
  return t;
}
function order(name, args, slots) {
  const job = crew.ask({ paint: name, args }).then((r) => { r ||= RAW.paint(name, args); for (const k in slots) slots[k].fill(r[k]); waiting.delete(job); }); waiting.add(job);
}
const cache = {}, shape = { color: true, repeat: true }, bump = { color: false, repeat: true }, T = { rng: RAW.rng };
for (const n of [...NORMAL, ...FLAT, ...ONE]) T[n] = (...args) => {
  if (!remote) return RAW[n](...args);
  if (ONE.includes(n)) { const t = blank(/mural/i.test(n) ? { color: true } : bump); if (/Mural/.test(n)) t.wrapS = THREE.RepeatWrapping; order(n, args, { one: t }); return t; }
  const o = { map: blank(shape) }; if (NORMAL.includes(n)) o.normalMap = blank(bump); order(n, args, { ...o });
  if (n === 'roofTiles') o.normalMap = (cache.relief ||= T.tileRelief()).clone();
  return o;
};
export { T };
export const painted = async () => { while (waiting.size) await Promise.all(waiting); };
export function* upload(renderer) { while (fresh.length) { renderer.initTexture(fresh.pop()); yield; } } // one picture per pause
