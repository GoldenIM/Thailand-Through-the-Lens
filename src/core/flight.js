import * as THREE from 'three';
import { toLocal } from './atlas.js';
import { DISCOVERIES } from '../data/discoveries.js';

const TAU = Math.PI * 2, smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const wrap = (a) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;

// Landmarks worth a fly-over: every catalogued building with a scan volume in this scene.
export function flightSpots(world, loc) {
  const list = [];
  for (const d of DISCOVERIES) {
    if (d.loc !== loc || !d.types.includes('architecture')) continue;
    const m = world.scans.find((s) => s.userData.objectId === d.id); if (!m) continue;
    const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    list.push({ id: d.id, th: d.th, en: d.en, centre: c, size: s, top: new THREE.Vector3(c.x, box.max.y + 1.5, c.z) });
  }
  return list.slice(0, 9);
}

// Autopilot: a planned arc to the landmark that clears every roof, then a slow orbit around it.
export class Flight {
  constructor(bvh, world, spot, from) {
    this.bvh = bvh; this.world = world; this.B = world.bounds.fly; this.spot = spot; this.t = 0; this.free = false; this.phase = 'go'; this.held = 0; this.w = 0;
    this.ok = this.planOrbit(from) && this.planArc(from);
  }
  clear(p, r) { const s = this.sphere ||= new THREE.Sphere(); s.center.copy(p); s.radius = r; return !this.bvh.intersectsSphere(s) && (!this.world.envClear || this.world.envClear(p, r)); }
  inside(p) { const B = this.B; return p.x > B[0] && p.x < B[1] && p.z > B[2] && p.z < B[3] && p.y > 1 && p.y < B[4]; }
  at(a, out = new THREE.Vector3()) { return out.set(this.c.x + Math.cos(a) * this.R, this.y, this.c.z + Math.sin(a) * this.R); }
  planOrbit(from) {
    const { centre: c, size: s } = this.spot, wide = Math.max(s.x, s.z); this.c = c.clone();
    this.R = Math.max(14, wide * 0.62 + s.y * 0.72 + 5); this.aim = c.clone(); this.aim.y = c.y + s.y * 0.04;
    this.a = Math.atan2(from.z - c.z, from.x - c.x); const p = new THREE.Vector3();
    const N = 72; let best = null;
    for (this.y = c.y + Math.max(5, s.y * 0.28); this.y < this.B[4]; this.y += 3) {
      const ok = Array.from({ length: N }, (_, i) => { this.at(i / N * TAU, p); return this.inside(p) && this.clear(p, 2.2); });
      if (ok.every(Boolean)) { best = null; break; }
      for (let i = 0, n = 0; i < N * 2; i++) { n = ok[i % N] ? n + 1 : 0; if (n >= N * 0.42 && (!best || n > best.n)) best = { n, end: i, y: this.y }; } // widest open side
      if (best && this.y > best.y + 5) break;
    }
    if (!best) return this.y < this.B[4];
    this.y = best.y; const half = (best.n - 3) / N * Math.PI, mid = (best.end - (best.n - 1) / 2) / N * TAU; // sweep back and forth along that side
    const q = THREE.MathUtils.clamp(wrap(this.a - mid), -half * 0.9, half * 0.9); this.swing = { mid, half, ph: Math.asin(q / half) }; this.a = mid + q;
    return true;
  }
  planArc(from) {
    this.to = this.at(this.a); return this.planPath(from);
  }
  planPath(from) {
    this.from = from.clone(); const dist = this.from.distanceTo(this.to), p = new THREE.Vector3();
    this.dur = Math.max(3.2, dist < 170 ? dist / 17 : 10 + (dist - 170) / 38);
    for (const k of [1, 0.35]) for (let lift = Math.min(10, dist * 0.1); lift < 100; lift += 5) {
      this.k = k; this.lift = lift; let good = true;
      for (let i = 3; i <= 90 && good; i++) { this.arc(i / 90, p); good = p.y > 0.5 && p.y < 150 && this.clear(p, 1.3); }
      if (good) return true;
    }
    return false;
  }
  arc(t, out) { out.lerpVectors(this.from, this.to, t); out.y += this.lift * Math.pow(Math.max(0, Math.sin(Math.PI * t)), this.k); return out; }
  step(dt, pos) {
    this.t += dt;
    if (this.phase === 'go') { const u = Math.min(1, this.t / this.dur); this.arc(this.rolling ? 1 - Math.pow(1 - u, 2.6) : smooth(u), pos); if (this.t >= this.dur) { this.phase = 'orbit'; this.t = 0; } }
    else { this.held += dt; this.w += (Math.min(0.16, 5 / this.R) - this.w) * (1 - Math.exp(-0.9 * dt)); if (this.swing) { const S = this.swing; S.ph += this.w * dt * 1.2 / S.half; this.a = S.mid + S.half * Math.sin(S.ph); } else this.a += this.w * dt; this.at(this.a, pos); }
  }
  heading(pos) { const x = this.aim.x - pos.x, y = this.aim.y - pos.y, z = this.aim.z - pos.z; return [Math.atan2(-x, -z), Math.atan2(y, Math.hypot(x, z))]; }
}
// Leaving one temple for another: a climb-out toward the edge of the scene that ends at full speed.
export class Departure extends Flight {
  constructor(bvh, world, from, to) { super(bvh, world, null, from); this.leaving = true; this.to = to; this.ok = this.planPath(from); this.dur = Math.max(3.6, this.from.distanceTo(to) / 30); }
  planOrbit() { return false; }
  step(dt, pos) { this.t += dt; const u = Math.min(1, this.t / this.dur); this.arc(Math.pow(u, 1.8), pos); this.done = u >= 1; }
  heading() { const x = this.to.x - this.from.x, z = this.to.z - this.from.z; return [Math.atan2(-x, -z), -0.05]; }
}
// The river crossing itself: out over the Chao Phraya, low along the water, then up across the palace roofs. Map metres; reversed for the way back.
const ROUTE = [[82, 32, -92], [66, 17, -215], [10, 10, -390], [-62, 9, -540], [-58, 24, -640], [40, 58, -735], [170, 68, -800], [285, 62, -815]];
export const routeStart = (from) => { const p = ROUTE.at(from === 'arun' ? 0 : -1); return toLocal(from, new THREE.Vector3(...p)); };
export class Crossing {
  constructor(from, pos, vel) {
    const R = from === 'arun' ? ROUTE : [...ROUTE].reverse(); this.curve = new THREE.CatmullRomCurve3([pos.clone(), ...R.slice(1).map((p) => toLocal(from, new THREE.Vector3(...p)))], false, 'centripetal'); this.curve.arcLengthDivisions = 600;
    this.len = this.curve.getLength(); this.s = 0; this.v = Math.max(12, vel.length()); this.free = false; this.phase = 'go'; this.t = 0; this.crossing = true; this.h = new THREE.Vector3();
  }
  step(dt, pos) { this.t += dt; const left = this.len - this.s, want = Math.min(this.fast ? 62 : 36, 15 + left * 0.35); this.v += (want - this.v) * (1 - Math.exp(-0.9 * dt)); this.s = Math.min(this.len, this.s + this.v * dt); this.curve.getPointAt(this.s / this.len, pos); this.done = this.s > this.len - 2; }
  heading(pos) { const p = this.curve.getPointAt(Math.min(1, (this.s + 34) / this.len), this.h), x = p.x - pos.x, y = p.y - pos.y, z = p.z - pos.z, l = Math.hypot(x, z); return l < 3 ? [this.last || 0, 0] : [(this.last = Math.atan2(-x, -z)), Math.atan2(y - 3, l) * 0.8]; }
  rebase(M, da) { for (const p of this.curve.points) p.applyMatrix4(M); this.curve.updateArcLengths(); if (this.last !== undefined) this.last += da; }
}
export { wrap };
