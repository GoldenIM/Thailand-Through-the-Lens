import * as THREE from 'three';

const ray = new THREE.Raycaster(), v = new THREE.Vector3(), c2 = new THREE.Vector2();
// Object-ID raycasting: probe the frame centre, check distance, line of sight and framing.
const PROBES = [[0, 0], [0.14, 0], [-0.14, 0], [0, 0.16], [0, -0.16], [0, 0.36], [0, -0.36], [0.33, 0], [-0.33, 0], [0.28, 0.3], [-0.28, 0.3], [0.28, -0.3], [-0.28, -0.3]];

export function screenRect(box, cam) {
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9, front = 0; const p = box.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(box.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
    if (v.z > -0.05) continue; front++;
    v.applyMatrix4(cam.projectionMatrix); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
  }
  return { x0, x1, y0, y1, front: front / p.count };
}
function visible(hit, bvh, vol) {
  const o = bvh.raycastFirst(ray.ray, THREE.DoubleSide);
  if (!o || o.distance >= hit.distance - 0.15) return true;
  return new THREE.Box3().setFromObject(vol).expandByScalar(0.1).containsPoint(o.point);
}

/* Returns { id, state, mesh, distance } — state: 'ready' | 'far' | 'frame' */
export function findTarget(cam, world, bvh, frame) {
  let best = null;
  for (const [px, py] of PROBES) {
    c2.set(px * frame.w, py * frame.h); ray.setFromCamera(c2, cam);
    for (const m of world.scans) {
      const inside = new THREE.Box3().setFromObject(m).containsPoint(cam.position);
      const h = ray.intersectObject(m, false)[0];
      if (!h || inside) continue;
      if (h.distance > m.userData.max * 1.8 || !visible(h, bvh, m)) continue;
      const near = h.distance <= m.userData.max;
      const score = (near ? 0 : 1e9) + m.userData.volume + Math.hypot(px, py) * 1e6;
      if (!best || score < best.score) best = { id: m.userData.objectId, mesh: m, distance: h.distance, near, score, edu: m.userData.edu };
    }
  }
  if (!best) return null;
  const r = screenRect(best.mesh, cam), w = Math.min(r.x1, frame.w) - Math.max(r.x0, -frame.w), h = Math.min(r.y1, frame.h) - Math.max(r.y0, -frame.h);
  const cover = Math.max(0, w) * Math.max(0, h) / (4 * frame.w * frame.h), full = Math.max(0.0001, (r.x1 - r.x0) * (r.y1 - r.y0));
  const shown = Math.max(0, w) * Math.max(0, h) / full;
  best.state = !best.near ? 'far' : cover < 0.012 ? 'frame' : shown < 0.12 && cover < 0.5 ? 'frame' : 'ready';
  best.rect = r;
  return best;
}

// Every catalogued object that is really in the picture (used to categorise photographs).
export function subjectsInFrame(cam, world, bvh, frame) {
  const out = new Set();
  for (const m of world.scans) {
    const r = screenRect(m, cam); if (!r.front) continue;
    const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    if (Math.abs(cx) > frame.w || Math.abs(cy) > frame.h) continue;
    const cover = (Math.min(r.x1, frame.w) - Math.max(r.x0, -frame.w)) * (Math.min(r.y1, frame.h) - Math.max(r.y0, -frame.h)) / (4 * frame.w * frame.h);
    if (cover < 0.02) continue;
    c2.set(cx, cy); ray.setFromCamera(c2, cam);
    const h = ray.intersectObject(m, false)[0];
    if (h && h.distance < m.userData.max * 2.5 && visible(h, bvh, m)) out.add(m.userData.objectId);
  }
  return [...out];
}
