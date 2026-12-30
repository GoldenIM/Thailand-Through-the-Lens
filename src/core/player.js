import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { Flight, wrap } from './flight.js';
import { FRAMES, between, toMap, toLocal } from './atlas.js';

const UP = new THREE.Vector3(0, 1, 0), EYE = 1.62, STEP = 0.55, RADIUS = 0.32, JUMP = 4.9, LEAP = 5.7, FALL = 12, CLIMB = 0.45; // a hop of about 1 m, 1.35 m at a run, about 0.9 s in the air
const _t = new THREE.Vector3(), _c = new THREE.Vector3(), _seg = new THREE.Line3(), _box = new THREE.Box3(), _ray = new THREE.Ray(), _m = new THREE.Vector3(), _w = new THREE.Vector3();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export class Player {
  constructor(camera) {
    this.camera = camera; this.keys = new Set(); this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = this.pitch = this.roll = 0; this.fov = this.fovTarget = 65; this.mode = 'walk'; this.vy = 0; this.bob = 0; this.eyeY = 0; this.stride = 0;
    this.sy = this.sp = this.bank = this.lean = this.kick = this.chase = 0; this.auto = null; this.fpv = false; this.stick = { x: 0, y: 0 }; this.sprint = this.holding = false; this.idle = 0; // fpv: look through the drone's own lens; smoothed drone view, banking and chase distance
  }
  // Crossing to the other temple's half of the map: same place, same motion, measured from the new temple.
  cross(b) {
    const M = between(this.world.loc, b.loc), da = FRAMES[this.world.loc].a - FRAMES[b.loc].a; this.pos.applyMatrix4(M); const sp = this.vel.length(); this.vel.transformDirection(M).multiplyScalar(sp);
    this.yaw += da; this.sy += da; this.auto?.rebase?.(M, da); this.world = b; const cam = this.camera; cam.position.applyMatrix4(M); cam.quaternion.premultiply(new THREE.Quaternion().setFromRotationMatrix(M)); cam.updateMatrixWorld(); // or this frame would be drawn from the wrong place
    this.bvh = b.bvh; this.walkPos = new THREE.Vector3(...b.spawn.pos); this.walkYaw = b.spawn.yaw;
  }
  // Keep the drone out of the city around the temples.
  avoid(p, R) {
    const v = toMap(this.world.loc, p, this._e ||= new THREE.Vector3()), h = this.river?.bvh.closestPointToPoint(v, this._h ||= {}, 0, R); if (!h || h.distance >= R || h.distance < 1e-5) return false;
    v.addScaledVector(_c.copy(v).sub(h.point).divideScalar(h.distance), R - h.distance); toLocal(this.world.loc, v, p); return true;
  }
  setWorld(b) {
    this.world = b; this.bvh = b.bvh ||= new MeshBVH(b.collider);
    this.pos.set(...b.spawn.pos); this.yaw = b.spawn.yaw; this.pitch = b.spawn.pitch || 0; this.roll = 0; this.vel.set(0, 0, 0); this.vy = 0;
    this.mode = 'walk'; this.fov = this.fovTarget = 65; this.eyeY = this.pos.y + EYE; this.walkPos = null; this.auto = null; this.sprint = this.latch = false; this.settle();
  }
  get running() { return this.sprint || !!this.latch; }
  settle() { this.hop = this.hopV = this.want = 0; this.sy = this.yaw; this.sp = this.pitch; this.bank = this.lean = this.kick = this.chase = 0; }
  // Key presses arrive here directly, so a tap shorter than a frame still counts.
  // Q, and E while running, jump like Space: keyboards that cannot send Space together with W and Shift usually can send these.
  jumpKey(code) { return code === 'Space' || (this.mode === 'walk' && !this.raised && (code === 'KeyQ' || (code === 'KeyE' && Math.hypot(this.vel.x, this.vel.z) > 3.4))); }
  press(code) {
    if (this.mode !== 'walk') return;
    if (this.jumpKey(code)) this.want = 0.25; // remembered briefly: pressing just before landing jumps again
    if (code === 'KeyW') { const t = performance.now(); this.dash = t - (this.tapW || 0) < 320; this.tapW = t; } // double tap runs until W is released
  }
  // A short tap on Shift switches running on or off: many keyboards cannot send Shift, W and Space together.
  tapShift(down) {
    const t = performance.now(); if (down) { this.shiftAt = t; this.ran = this.sprint || this.latch; return false; }
    if (this.mode !== 'walk' || t - (this.shiftAt ?? -1e9) > 260) return false; this.sprint = !this.ran; this.latch = false; return true;
  }
  look(dx, dy) {
    if (this.auto && (this.holding || Math.abs(dx) + Math.abs(dy) > 3)) { this.auto.free = true; this.idle = 0; } // keep gliding, let the player look around
    const k = 0.0021 * Math.min(1, this.fov / 65);
    this.yaw -= dx * k; this.pitch = THREE.MathUtils.clamp(this.pitch - dy * k, -1.54, 1.54);
  }
  toggleDrone() {
    if (this.mode === 'walk') {
      if (this.interiorAt(this.pos)) return 'indoors';
      this.walkPos = this.pos.clone(); this.walkYaw = this.yaw; this.mode = 'drone';
      this.pos.y = this.eyeY; this.vel.set(0, 6, 0); this.settle();
    } else { // recall: the photographer never left their spot
      this.mode = 'walk'; this.pos.copy(this.walkPos); this.yaw = this.walkYaw; this.pitch = 0; this.vy = 0; this.eyeY = this.pos.y + EYE; this.vel.set(0, 0, 0); this.auto = null; this.settle();
    }
    this.roll = 0;
    return this.mode;
  }
  flyTo(spot) { const f = new Flight(this.bvh, this.world, spot, this.pos); if (f.ok) this.auto = f; return f.ok; }
  // Appear in the air at the edge of a new scene, already heading for its first landmark.
  arrive(at, spot) {
    this.walkPos = this.pos.clone(); this.walkYaw = this.yaw; this.mode = 'drone'; this.pos.copy(at);
    if (!this.flyTo(spot)) return false;
    this.auto.rolling = true; [this.yaw, this.pitch] = this.auto.heading(at); this.settle(); return true;
  }
  interiorAt(p) { return this.world.interiors.find((i) => i.box.containsPoint(p)); }
  ground(x, y, z) {
    _ray.origin.set(x, y, z); _ray.direction.set(0, -1, 0);
    const h = this.bvh.raycastFirst(_ray, THREE.DoubleSide);
    return h ? h.point.y : -Infinity;
  }
  // Push a capsule out of the scenery; returns accumulated correction.
  resolve(a, b, r, flat) {
    _seg.start.copy(a); _seg.end.copy(b);
    _box.makeEmpty().expandByPoint(a).expandByPoint(b).expandByScalar(r);
    this.bvh.shapecast({
      intersectsBounds: (bx) => bx.intersectsBox(_box),
      intersectsTriangle: (tri) => {
        const d = tri.closestPointToSegment(_seg, _t, _c);
        if (d < r) {
          _m.copy(_c).sub(_t); if (flat) _m.y = 0;
          const l = _m.length(); if (l < 1e-6) return;
          _m.multiplyScalar((r - d) / l); _seg.start.add(_m); _seg.end.add(_m);
        }
      },
    });
    return _seg.start.clone().sub(a);
  }
  update(dt, active) {
    dt = Math.min(dt, 0.05);
    const K = (...c) => active && c.some((x) => this.keys.has(x));
    const st = this.stick, f = (K('KeyW', 'ArrowUp') ? 1 : 0) - (K('KeyS', 'ArrowDown') ? 1 : 0) + (active ? st.y : 0), s = (K('KeyD', 'ArrowRight') ? 1 : 0) - (K('KeyA', 'ArrowLeft') ? 1 : 0) + (active ? st.x : 0);
    const fast = K('ShiftLeft', 'ShiftRight');
    const dir = _m.set(s, 0, -f); if (dir.lengthSq() > 1) dir.normalize(); dir.applyAxisAngle(UP, this.mode === 'drone' ? this.sy : this.yaw);
    const wish = dir.clone(), slow = this.raised ? 0.45 : 1;
    this.fov = damp(this.fov, this.fovTarget, 10, dt);
    if (!this.keys.has('KeyW')) this.dash = false;
    // Running stays on after Shift is let go, until the walker stops: many keyboards never send Space while W and Shift are both down, so W and Space alone must be enough.
    if (fast && f) { this.press3 = (this.press3 || 0) + dt; if (this.press3 > 0.26) this.latch = true; } else this.press3 = 0; if (!f && !s && !fast) this.latch = false;
    const run = f >= 0 && (fast || this.dash || this.sprint || this.latch || (active && st.run)); if (this.mode === 'walk') this.jump(dt, active, run && f);
    if (this.mode === 'walk') this.walk(dt, wish, (run ? 6.2 : 3) * slow * (this.hop ? (run ? 1.3 : 1.55) : 1)); else {
      const lift = (K('Space') ? 1 : 0) - (K('KeyC') ? 1 : 0);
      if (this.auto && !this.auto.locked && (f || s || lift)) this.auto = null; // any stick input takes over with the current momentum
      if (this.auto) { if (active) this.glide(dt); } else {
        if (!this.raised && f) { wish.x *= Math.cos(this.sp); wish.z *= Math.cos(this.sp); wish.y = f * Math.sin(this.sp); } // fly where you look, swoop and climb
        this.fly(dt, wish, (fast ? 32 : 13) * slow, lift);
      }
      return this.droneView(dt, s);
    }
    const cam = this.camera, moving = Math.hypot(this.vel.x, this.vel.z); this.rush = damp(this.rush || 0, this.raised ? 0 : THREE.MathUtils.clamp((moving - 3.4) / 2.8, 0, 1), 5, dt); // running widens the view a little and rocks it more
    cam.position.set(this.pos.x, this.mode === 'walk' ? this.eyeY + this.hop + (this.raised || this.hop ? 0 : Math.sin(this.bob) * (0.025 + this.rush * 0.02) * Math.min(1, moving / 3)) : this.pos.y, this.pos.z);
    cam.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ'); cam.fov = this.fov + this.rush * 5; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  glide(dt) {
    const old = this.pos.clone(), A = this.auto; A.step(dt, this.pos); if (dt > 0) this.vel.copy(this.pos).sub(old).divideScalar(dt);
    if (A.free && !this.holding && (A.leaving || A.crossing) && (this.idle += dt) > 4) { A.free = false; this.back = 0; } // after a look around, ease back to the way ahead
    if (!A.free) { this.back = Math.min(9, (this.back ?? 9) + dt); const [y, p] = A.heading(this.pos), k = 1 - Math.exp(-Math.min(2.6, (A.phase === 'go' ? A.t : 9) * 1.1, 0.4 + this.back) * dt); this.yaw += wrap(y - this.yaw) * k; this.pitch += (p - this.pitch) * k; }
  }
  // Weighty camera: smoothed heading, banking into turns, a trailing view of the drone, wider lens at speed.
  droneView(dt, side) {
    const cam = this.camera, k = this.raised ? 16 : this.auto ? 9 : 5, old = this.sy; this.sy += wrap(this.yaw - this.sy) * (1 - Math.exp(-k * dt)); this.sp = damp(this.sp, this.pitch, k, dt);
    const turn = dt > 0 ? wrap(this.sy - old) / dt : 0, v = this.vel.length(), ahead = -this.vel.x * Math.sin(this.sy) - this.vel.z * Math.cos(this.sy);
    const lim = THREE.MathUtils.clamp, want = lim(turn * (0.12 + Math.min(1, v / 20) * 0.5) - side * Math.min(1, v / 10) * 0.42, -0.75, 0.75);
    this.bank = damp(this.bank, want, 3.2, dt); this.lean = damp(this.lean, lim(ahead / 32, -1, 1) * -0.42, 3, dt);
    this.kick = damp(this.kick, this.raised || this.auto ? 0 : Math.max(0, v - 12) * 0.55, 2.5, dt); this.chase = damp(this.chase, this.raised || this.fpv ? 0 : 1, this.raised ? 9 : 4, dt);
    const roll = this.raised ? this.roll : this.bank * 0.55; cam.rotation.set(this.sp, this.sy, roll, 'YXZ');
    cam.position.copy(this.pos); this.trail = 0;
    if (this.chase > 0.01) { // stay behind the drone, but never inside a wall
      const d = _t.set(0, this.auto ? 1.5 : 1.05, 4.6).multiplyScalar(this.chase).applyEuler(cam.rotation), l = d.length(); d.divideScalar(l);
      _ray.origin.copy(this.pos); _ray.direction.copy(d); const h = this.bvh.raycastFirst(_ray, THREE.DoubleSide), m = h ? Math.min(l, Math.max(0, h.distance - 0.3)) : l; cam.position.addScaledVector(d, m); this.trail = m;
      cam.position.y = Math.max(-1.2, cam.position.y);
    }
    cam.fov = this.fov + this.kick; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  // The hop lifts the view only; feet keep following the ground, so walls, rails and altars stay out of reach.
  jump(dt, active, run) {
    if (!active) this.want = 0; else if (this.keys.has('Space') || this.keys.has('KeyQ')) this.want = Math.max(this.want, 0.05); // hold Space to keep jumping
    if (this.want > 0 && !this.hop && !this.hopV) { this.hopV = run ? LEAP : JUMP; this.want = 0; this.onStep?.(); }
    this.want = Math.max(0, this.want - dt);
    if (!this.hop && !this.hopV) return;
    this.hopV -= FALL * dt; this.hop += this.hopV * dt;
    _ray.origin.set(this.pos.x, this.eyeY, this.pos.z); _ray.direction.copy(UP); const roof = this.bvh.raycastFirst(_ray, THREE.DoubleSide);
    if (roof && this.hop > roof.distance - 0.25) { this.hop = Math.max(0, roof.distance - 0.25); this.hopV = Math.min(0, this.hopV); }
    if (this.hop <= 0 && this.hopV <= 0) { this.hop = this.hopV = 0; this.eyeY -= 0.09; this.stride = 0; this.onStep?.(); } // land with a small knee bend
  }
  walk(dt, wish, speed) {
    const up = STEP + (this.interiorAt(this.pos) ? 0 : Math.min(CLIMB, this.hop)); // in the air the feet clear a higher edge; altars and rails stay out of reach
    const grip = this.hop ? (wish.lengthSq() ? 5 : 1.2) : 11; // in the air the walker keeps the momentum of the take-off
    this.vel.x = damp(this.vel.x, wish.x * speed, grip, dt); this.vel.z = damp(this.vel.z, wish.z * speed, grip, dt);
    const steps = Math.ceil(Math.hypot(this.vel.x, this.vel.z) * dt / 0.12) || 1, h = dt / steps, p = this.pos;
    for (let i = 0; i < steps; i++) {
      const old = p.clone(); p.x += this.vel.x * h; p.z += this.vel.z * h;
      for (let k = 0; k < 3; k++) {
        const d = this.resolve(new THREE.Vector3(p.x, p.y + up + RADIUS, p.z), new THREE.Vector3(p.x, p.y + 1.7, p.z), RADIUS, true);
        if (d.lengthSq() < 1e-8) break; p.x += d.x; p.z += d.z;
      }
      if (!this.interiorAt(p) && this.avoid(_w.set(p.x, p.y + 1, p.z), RADIUS)) { p.x = _w.x; p.z = _w.z; } // trees and houses of the city just outside the temple
      const B = this.world.bounds.walk; p.x = THREE.MathUtils.clamp(p.x, B[0], B[1]); p.z = THREE.MathUtils.clamp(p.z, B[2], B[3]);
      const g = this.ground(p.x, p.y + up + 0.1, p.z), rise = g - p.y;
      if (g < p.y - 3.2) p.copy(old); // no walking off high ledges
      else if (g >= p.y - 0.45) { p.y = g; this.vy = 0; if (this.hop && rise > 0.05) { this.eyeY += Math.min(rise, this.hop); this.hop = Math.max(1e-4, this.hop - rise); } } else { this.vy -= 14 * h; p.y = Math.max(g, p.y + this.vy * h); }
    }
    this.eyeY = Math.abs(p.y + EYE - this.eyeY) > 2 ? p.y + EYE : damp(this.eyeY, p.y + EYE, 14, dt);
    const v = Math.hypot(this.vel.x, this.vel.z); this.bob += v * dt * 2.6; this.stride += v * dt;
    if (this.stride > 1.35 + (this.rush || 0) * 0.65 && !this.hop) { this.stride = 0; this.onStep?.(); }
  }
  fly(dt, wish, speed, lift) {
    const g = this.raised ? 3.2 : wish.lengthSq() ? 1.7 : 1.15; // long, soft coast when the stick is released
    this.vel.x = damp(this.vel.x, wish.x * speed, g, dt); this.vel.z = damp(this.vel.z, wish.z * speed, g, dt); this.vel.y = damp(this.vel.y, (lift * 0.6 + wish.y) * speed, g + 0.6, dt);
    const steps = Math.ceil(this.vel.length() * dt / 0.3) || 1, p = this.pos, R = 0.6;
    for (let i = 0; i < steps; i++) {
      p.addScaledVector(this.vel, dt / steps);
      for (let k = 0; k < 3; k++) { const d = this.resolve(p, p.clone().setY(p.y + 0.02), R, false); if (d.lengthSq() < 1e-8) break; p.add(d); }
      for (let k = 0; k < 2 && this.avoid(p, R); k++);
      for (const b of this.world.noFly) if (b.containsPoint(p)) { // building interiors are closed to drones
        const o = [[p.x - b.min.x, 'x', b.min.x], [b.max.x - p.x, 'x', b.max.x], [p.z - b.min.z, 'z', b.min.z], [b.max.z - p.z, 'z', b.max.z]].sort((q, w) => q[0] - w[0])[0];
        p[o[1]] = o[2]; this.vel[o[1]] = 0; this.onBlocked?.();
      }
      const g = toMap(this.world.loc, p, _t), x = g.x, z = g.z; g.x = THREE.MathUtils.clamp(x, -900, 1300); g.z = THREE.MathUtils.clamp(z, -1700, 700); if (g.x !== x || g.z !== z) toLocal(this.world.loc, g, p); p.y = THREE.MathUtils.clamp(p.y, -0.9, 150);
    }
  }
}
