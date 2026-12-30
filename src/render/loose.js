import * as THREE from 'three/webgpu';
/** Light things that jump away when a car touches them: cones, bales, signs. Picture only, they do not slow the car. */
export class Loose {
  constructor(group, sets) {
    this.sets = sets.map((s) => { const m = new THREE.InstancedMesh(s.geo, s.mat, s.list.length), items = s.list.map((p) => ({ ...p, home: p, live: false })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); const o = { ...s, mesh: m, items, grid: new Map() }; items.forEach((it, i) => { this._put(o, i, it); const k = `${Math.floor(it.x / 10)},${Math.floor(it.z / 10)}`; (o.grid.get(k) ?? o.grid.set(k, []).get(k)).push(i); }); return o; }); this.live = [];
  }
  /** An item is { x, y, z, yaw }, or has q0 (how it stands) and k (its size along x, y, z). */
  _put(o, i, it) { M.compose(P.set(it.x, it.y, it.z), it.q ?? it.q0 ?? Q.setFromAxisAngle(UP, it.yaw), it.k ?? S); o.mesh.setMatrixAt(i, M); o.mesh.instanceMatrix.needsUpdate = true; }
  reset() { for (const o of this.sets) o.items.forEach((it, i) => { if (!it.moved) return; Object.assign(it, it.home, { live: false, moved: false, q: null }); this._put(o, i, it); }); this.live.length = 0; }
  /** cars: [{ x, y, z, X, Z, v, half, front, back }] in the plane. Returns things hit: { kind, x, y, z, v }. */
  update(dt, cars) {
    const hits = []; for (const o of this.sets) for (const c of cars) { if (c.speed < 0.5) continue; const a = Math.floor(c.x / 10), b = Math.floor(c.z / 10); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const k of o.grid.get(`${a + i},${b + j}`) ?? []) { const it = o.items[k]; if (it.moved && !it.live) continue; const dx = it.x - c.x, dz = it.z - c.z, u = dx * c.X[0] + dz * c.X[2], w = dx * c.Z[0] + dz * c.Z[2]; if (Math.abs(u) > c.half + o.r || w > c.front + o.r || w < c.back - o.r || Math.abs(it.y - c.y) > 1.6 || it.vy > 1) continue; const n = Math.sign(u) || 1, s = Math.hypot(c.v[0], c.v[2]); Object.assign(it, { vx: c.v[0] * 1.15 + c.X[0] * n * s * 0.22, vz: c.v[2] * 1.15 + c.X[2] * n * s * 0.22, vy: 1.5 + s * 0.16 * (0.6 + Math.random() * 0.8), ax: new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5).normalize(), w: 4 + s * 0.5, floor: it.y, q: it.q ?? it.q0?.clone() ?? new THREE.Quaternion().setFromAxisAngle(UP, it.yaw) }); if (!it.live) { it.live = it.moved = true; this.live.push([o, k]); } hits.push({ kind: o.kind, x: it.x, y: it.y, z: it.z, v: s }); } }
    this.live = this.live.filter(([o, i]) => { const it = o.items[i]; it.vy -= 9.81 * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt; if (it.y < it.floor + 0.12 && it.vy < 0) { it.y = it.floor + 0.12; it.vy *= -0.35; it.vx *= 0.72; it.vz *= 0.72; it.w *= 0.7; if (Math.abs(it.vy) < 0.5) it.vy = 0; } Q.setFromAxisAngle(it.ax, it.w * dt); it.q.premultiply(Q); this._put(o, i, it); if (Math.hypot(it.vx, it.vz) < 0.25 && it.vy === 0) { it.live = false; return false; } return true; }); return hits;
  }
}
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
