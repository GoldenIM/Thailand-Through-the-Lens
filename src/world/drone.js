import * as THREE from 'three';
// The player's quadcopter, seen from behind while flying.
export function droneModel() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const grey = new THREE.MeshStandardMaterial({ color: '#39444a', roughness: 0.4, emissive: '#1d2529', emissiveIntensity: 0.8 }), dark = new THREE.MeshStandardMaterial({ color: '#22282a', roughness: 0.45, emissive: '#101416' });
  const add = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; body.add(o); return o; };
  const hull = add(new THREE.CapsuleGeometry(0.1, 0.26, 6, 14), grey, 0, 0, 0); hull.rotation.x = Math.PI / 2; hull.scale.set(1.15, 1, 0.72);
  add(new THREE.BoxGeometry(0.11, 0.035, 0.24), new THREE.MeshStandardMaterial({ color: '#e0662a', roughness: 0.5, emissive: '#7a2c0c', emissiveIntensity: 0.6 }), 0, 0.075, 0.03);
  add(new THREE.SphereGeometry(0.055, 14, 10), dark, 0, -0.05, -0.24);
  const disc = new THREE.MeshBasicMaterial({ color: '#56636a', transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
  const rotors = [], led = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const x = sx * 0.3, z = sz * 0.27, arm = add(new THREE.BoxGeometry(0.4, 0.028, 0.045), grey, x / 2, 0.02, z / 2, -Math.atan2(z, x)); arm.scale.x = 0.95;
    add(new THREE.CylinderGeometry(0.03, 0.034, 0.08, 12), dark, x, 0.045, z);
    const r = new THREE.Group(); r.position.set(x, 0.095, z); body.add(r); rotors.push([r, sx * sz]);
    r.add(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.006, 0.026), dark)); const d = new THREE.Mesh(new THREE.CircleGeometry(0.19, 28), disc); d.rotation.x = -Math.PI / 2; r.add(d);
    add(new THREE.SphereGeometry(0.016, 8, 6), led(sz > 0 ? '#ff4632' : '#58ff9a'), x, 0.005, z);
  }
  g.visible = false;
  g.userData.spin = (dt) => { for (const [r, s] of rotors) r.rotation.y += s * 34 * dt; };
  g.userData.body = body; return g;
}
