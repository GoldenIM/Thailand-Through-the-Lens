import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const UP = new THREE.Vector3(0, 1, 0), EYE = 1.62, STEP = 0.55, RADIUS = 0.32;
const _t = new THREE.Vector3(), _c = new THREE.Vector3(), _seg = new THREE.Line3(), _box = new THREE.Box3(), _ray = new THREE.Ray(), _m = new THREE.Vector3();
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export class Player {
  constructor(camera) {
    this.camera = camera; this.keys = new Set(); this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3();
    this.yaw = this.pitch = this.roll = 0; this.fov = this.fovTarget = 65; this.mode = 'walk'; this.vy = 0; this.bob = 0; this.eyeY = 0; this.stride = 0;
  }
  setWorld(b) {
    this.world = b; this.bvh = new MeshBVH(b.collider);
    this.pos.set(...b.spawn.pos); this.yaw = b.spawn.yaw; this.pitch = b.spawn.pitch || 0; this.roll = 0; this.vel.set(0, 0, 0); this.vy = 0;
    this.mode = 'walk'; this.fov = this.fovTarget = 65; this.eyeY = this.pos.y + EYE; this.walkPos = null;
  }
  look(dx, dy) {
    const k = 0.0021 * Math.min(1, this.fov / 65);
    this.yaw -= dx * k; this.pitch = THREE.MathUtils.clamp(this.pitch - dy * k, -1.54, 1.54);
  }
  toggleDrone() {
    if (this.mode === 'walk') {
      if (this.interiorAt(this.pos)) return 'indoors';
      this.walkPos = this.pos.clone(); this.walkYaw = this.yaw; this.mode = 'drone';
      this.pos.y = this.eyeY; this.vel.set(0, 5, 0);
    } else { // recall: the photographer never left their spot
      this.mode = 'walk'; this.pos.copy(this.walkPos); this.yaw = this.walkYaw; this.pitch = 0; this.vy = 0; this.eyeY = this.pos.y + EYE; this.vel.set(0, 0, 0);
    }
    this.roll = 0;
    return this.mode;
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
    const f = (K('KeyW', 'ArrowUp') ? 1 : 0) - (K('KeyS', 'ArrowDown') ? 1 : 0), s = (K('KeyD', 'ArrowRight') ? 1 : 0) - (K('KeyA', 'ArrowLeft') ? 1 : 0);
    const fast = K('ShiftLeft', 'ShiftRight');
    const dir = _m.set(s, 0, -f); if (dir.lengthSq() > 1) dir.normalize(); dir.applyAxisAngle(UP, this.yaw);
    const wish = dir.clone(), slow = this.raised ? 0.45 : 1;
    this.fov = damp(this.fov, this.fovTarget, 10, dt);
    if (this.mode === 'walk') this.walk(dt, wish, (fast ? 6.2 : 3) * slow); else this.fly(dt, wish, (fast ? 24 : 10) * slow, (K('Space') ? 1 : 0) - (K('KeyC', 'ControlLeft') ? 1 : 0));
    const cam = this.camera, moving = Math.hypot(this.vel.x, this.vel.z);
    cam.position.set(this.pos.x, this.mode === 'walk' ? this.eyeY + (this.raised ? 0 : Math.sin(this.bob) * 0.025 * Math.min(1, moving / 3)) : this.pos.y, this.pos.z);
    cam.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ'); cam.fov = this.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  walk(dt, wish, speed) {
    this.vel.x = damp(this.vel.x, wish.x * speed, 11, dt); this.vel.z = damp(this.vel.z, wish.z * speed, 11, dt);
    const steps = Math.ceil(Math.hypot(this.vel.x, this.vel.z) * dt / 0.12) || 1, h = dt / steps, p = this.pos;
    for (let i = 0; i < steps; i++) {
      const old = p.clone(); p.x += this.vel.x * h; p.z += this.vel.z * h;
      for (let k = 0; k < 3; k++) {
        const d = this.resolve(new THREE.Vector3(p.x, p.y + STEP + RADIUS, p.z), new THREE.Vector3(p.x, p.y + 1.7, p.z), RADIUS, true);
        if (d.lengthSq() < 1e-8) break; p.x += d.x; p.z += d.z;
      }
      const B = this.world.bounds.walk; p.x = THREE.MathUtils.clamp(p.x, B[0], B[1]); p.z = THREE.MathUtils.clamp(p.z, B[2], B[3]);
      const g = this.ground(p.x, p.y + STEP + 0.1, p.z);
      if (g < p.y - 3.2) p.copy(old); // no walking off high ledges
      else if (g >= p.y - 0.45) { p.y = g; this.vy = 0; } else { this.vy -= 14 * h; p.y = Math.max(g, p.y + this.vy * h); }
    }
    this.eyeY = Math.abs(p.y + EYE - this.eyeY) > 2 ? p.y + EYE : damp(this.eyeY, p.y + EYE, 14, dt);
    const v = Math.hypot(this.vel.x, this.vel.z); this.bob += v * dt * 2.6; this.stride += v * dt;
    if (this.stride > 1.35) { this.stride = 0; this.onStep?.(); }
  }
  fly(dt, wish, speed, lift) {
    this.vel.x = damp(this.vel.x, wish.x * speed, 3.2, dt); this.vel.z = damp(this.vel.z, wish.z * speed, 3.2, dt); this.vel.y = damp(this.vel.y, lift * speed * 0.6, 3.6, dt);
    const steps = Math.ceil(this.vel.length() * dt / 0.3) || 1, p = this.pos, B = this.world.bounds.fly, R = 0.6;
    for (let i = 0; i < steps; i++) {
      p.addScaledVector(this.vel, dt / steps);
      for (let k = 0; k < 3; k++) { const d = this.resolve(p, p.clone().setY(p.y + 0.02), R, false); if (d.lengthSq() < 1e-8) break; p.add(d); }
      for (const b of this.world.noFly) if (b.containsPoint(p)) { // building interiors are closed to drones
        const o = [[p.x - b.min.x, 'x', b.min.x], [b.max.x - p.x, 'x', b.max.x], [p.z - b.min.z, 'z', b.min.z], [b.max.z - p.z, 'z', b.max.z]].sort((q, w) => q[0] - w[0])[0];
        p[o[1]] = o[2]; this.vel[o[1]] = 0; this.onBlocked?.();
      }
      p.x = THREE.MathUtils.clamp(p.x, B[0], B[1]); p.y = THREE.MathUtils.clamp(p.y, 0.8, B[4]); p.z = THREE.MathUtils.clamp(p.z, B[2], B[3]);
    }
  }
}
