import * as THREE from 'three';
// Where each temple stands on one shared map: metres east (x) and south (z) of the Wat Arun prang, and the turn of its axis.
// Positions come from OpenStreetMap building outlines (c OpenStreetMap contributors, ODbL).
export const FRAMES = { arun: { x: -8.1, z: 6.8, a: THREE.MathUtils.degToRad(18), reach: 135 }, kaew: { x: 386.9, z: -846, a: THREE.MathUtils.degToRad(3), reach: 105 } };
const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
for (const f of Object.values(FRAMES)) { f.m = new THREE.Matrix4().compose(new THREE.Vector3(f.x, 0, f.z), new THREE.Quaternion().setFromAxisAngle(UP, f.a), ONE); f.inv = f.m.clone().invert(); }
export const between = (from, to) => FRAMES[to].inv.clone().multiply(FRAMES[from].m); // coordinates of one temple expressed in the other's
export const toMap = (loc, p, out = new THREE.Vector3()) => out.copy(p).applyMatrix4(FRAMES[loc].m);
export const toLocal = (loc, p, out = new THREE.Vector3()) => out.copy(p).applyMatrix4(FRAMES[loc].inv);
export function nearest(p) { // map position -> [temple, distance]
  return Object.entries(FRAMES).map(([k, f]) => [k, Math.hypot(p.x - f.x, p.z - f.z)]).sort((a, b) => a[1] - b[1]);
}
