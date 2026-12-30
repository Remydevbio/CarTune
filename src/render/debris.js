import * as THREE from 'three/webgpu';
const UP = new THREE.Vector3(), A = new THREE.Vector3(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((a) => new THREE.Vector3(...a));
/** Parts that cars have lost: they fly, bounce, slide and stay lying on their flattest side. Picture only. */
export class Debris {
  constructor(scene, most, land) { this.scene = scene; this.most = most; this.land = land; this.list = []; }
  /** part: { id, group, size } from Wreck; car: the model it comes from; c: the car in the simulation. */
  add({ id, group: g, size }, car, c) {
    const local = g.position.clone(); car.body.updateWorldMatrix(true, false); g.applyMatrix4(car.body.matrixWorld); g.scale.set(1, 1, 1); this.scene.add(g); const h = c.wheels.reduce((a, w) => a + w.hit.h, 0) / 4, n = c.wheels[0].hit.n, [x0, z0] = [c.pos[0], c.pos[2]], lid = id === 'hood' || id === 'boot' || id === 'roof', r = () => Math.random() - 0.5; A.set(local.x, 0, local.z * 0.5).normalize().applyQuaternion(car.root.quaternion);
    const it = { g, half: size.multiplyScalar(0.5), v: new THREE.Vector3(c.v[0] * (lid ? 0.55 : 0.8) + A.x * 2.2 + r() * 2, Math.max(0, c.v[1]) + (lid ? 4.2 : 1.7) + Math.random() * 1.6, c.v[2] * (lid ? 0.55 : 0.8) + A.z * 2.2 + r() * 2), ax: new THREE.Vector3(1 + r(), r() * 0.8, r()).normalize(), w: (lid ? -5 : 4) + r() * 6, live: true, n: n[1] > 0.4 ? new THREE.Vector3(...n) : new THREE.Vector3(0, 1, 0), floor: (x, z) => Math.max(this.land(x, z), n[1] > 0.4 ? h - ((x - x0) * n[0] + (z - z0) * n[2]) / n[1] : h) };
    this.list.push(it); if (this.list.length > this.most) this._free(this.list.shift());
  }
  _free(it) { it.g.traverse((o) => o.geometry?.dispose()); it.g.removeFromParent(); }
  update(dt) {
    for (const it of this.list) {
      if (!it.live) continue; const { g, v, half } = it; v.y -= 9.81 * dt; g.position.addScaledVector(v, dt); g.quaternion.premultiply(Q.setFromAxisAngle(it.ax, it.w * dt)); UP.set(0, 1, 0).applyQuaternion(Q.copy(g.quaternion).invert()); const r = Math.abs(UP.x) * half.x + Math.abs(UP.y) * half.y + Math.abs(UP.z) * half.z, low = it.floor(g.position.x, g.position.z) + r + 0.01; if (g.position.y > low) continue;
      g.position.y = low; if (v.y < 0) v.y *= -0.28; if (v.y < 0.6) v.y = 0; const k = Math.exp(-dt * 2.6); v.x *= k; v.z *= k; it.w *= Math.exp(-dt * 7);
      // it tips over onto its flat side
      const thin = half.x < half.y ? (half.x < half.z ? 0 : 2) : half.y < half.z ? 1 : 2; A.copy(AX[thin]).applyQuaternion(g.quaternion); V.copy(it.n); if (A.dot(V) < 0) V.negate(); g.quaternion.premultiply(Q.identity().slerp(new THREE.Quaternion().setFromUnitVectors(A, V), 1 - Math.exp(-dt * 6))); if (Math.hypot(v.x, v.z) < 0.15 && v.y === 0 && A.dot(V) > 0.995) it.live = false;
    }
  }
}
