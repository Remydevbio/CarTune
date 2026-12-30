import * as THREE from 'three/webgpu';
import { clamp, smooth, wrapPi } from '../sim/rng.js';
const V = () => new THREE.Vector3(), A = V(), B = V(), C = V(), Y = new THREE.Vector3(0, 1, 0);
/** Views from outside: metres behind and above the car, and the point on the road (metres ahead, height) they look at. swing: how far the view goes to the side in a slide. */
export const VIEWS = [
  { id: 'near', name: 'Behind', back: 5.5, up: 2.55, ahead: 9, look: 0.25, fov: 62, swing: 1 }, { id: 'high', name: 'High', back: 7.4, up: 4.3, ahead: 11, look: -0.1, fov: 58, swing: 0.8 }, { id: 'drone', name: 'Drone', back: 10.5, up: 8, ahead: 10, look: -0.3, fov: 54, swing: 0.5 },
  { id: 'side', name: 'Drift', back: 6.1, up: 2.3, ahead: 6.5, look: 0.4, fov: 64, swing: 2.6 }, { id: 'low', name: 'Low and close', back: 4.55, up: 1.5, ahead: 7, look: 0.82, fov: 63, swing: 1 },
  { id: 'hood', name: 'Bonnet', on: true, fov: 70 }, { id: 'bumper', name: 'Bumper', on: true, fov: 76 },
];

/** The view while the mirror button is held: from in front of the car, looking back at its face and at whoever follows. */
const FRONT = { id: 'front', back: 5.1, up: 1.55, ahead: 4.5, look: 0.35, fov: 58, swing: 0 };

/** Chase camera that follows where the car is going more than where it points, so slides are seen from the side. */
export class Cam {
  constructor() { this.cam = new THREE.PerspectiveCamera(60, 1.8, 0.12, 9000); this.dir = V(); this.up = new THREE.Vector3(0, 1, 0); this.shake = 0; this.t = 0; this.first = true; this.mode = 0; this.fov = 60; this.roll = 0; this.side = 0; this.turn = 0; this.g = [0, 0]; this.fire = 0; }
  get view() { return VIEWS[this.mode]; }
  /** Takes the view with this name. */
  set(id) { this.mode = Math.max(0, VIEWS.findIndex((v) => v.id === id)); this.first = true; }
  next() { this.mode = (this.mode + 1) % VIEWS.length; this.first = true; return this.view; }
  kick(a) { this.shake = Math.min(1.3, this.shake + a); }
  /** c: car of the simulation; o: { p, q } of its model; yaw: looking around with the stick or a thumb (radians). */
  update(dt, c, o, { floor = null, calm = 1, yaw = 0, back = false } = {}) {
    if (back !== this.was) { this.was = back; this.first = true; } const v = back ? FRONT : this.view, spin = !!c.glide?.trick, cam = this.cam, e = (r) => (this.first ? 1 : 1 - Math.exp(-r * dt)), sp = c.speed, fast = clamp(sp / 44, 0, 1.3), hot = c.glide?.fire ?? 0; this.fire += (hot - this.fire) * e(hot > this.fire ? 7 : 2.6); this.t += dt; this.shake = Math.max(0, this.shake - dt * 2.6); const rough = c.onG ? (c.surf?.rough ?? 0) * 60 : 0, j = (this.shake ** 2 * 0.09 + rough * fast * 0.012 + fast ** 3 * 0.0055 + this.fire * 0.006) * calm;
    const b = wrapPi(c.beta), wide = cam.aspect < 1 ? 1.28 : cam.aspect > 1.9 ? 1 - Math.min(0.12, (cam.aspect - 1.9) * 0.34) : 1; this.g[0] += (c.g[0] - this.g[0]) * e(5); this.g[1] += (c.g[1] - this.g[1]) * e(5);
    if (v.on) {
      const s = c.p, hood = v.id === 'hood', m = o.m?.spec, y = hood ? Math.max(s.roof * 0.8, m ? m.over - m.lower + 0.12 : 0) : 0.52, z = hood ? 0.42 : s.zTip - 0.08; cam.position.set(0, y, z).applyQuaternion(o.q).add(o.p); B.set(0, y - 0.02, z + 10).applyQuaternion(o.q).add(o.p); this.turn += (-b * smooth(3, 12, sp) * 0.35 * (Math.abs(b) < 1.6 ? 1 : 0) - this.turn) * e(5); C.set(0, 1, 0).applyQuaternion(o.q); B.sub(cam.position).applyAxisAngle(C, yaw - this.turn).add(cam.position); cam.position.addScaledVector(C, Math.sin(this.t * 83) * j * 0.5); cam.up.copy(C).lerp(Y, 0.35).normalize(); cam.lookAt(B);
    } else {
      const go = smooth(2.5, 8, sp) * (c.vz > -1 || spin ? 1 : 0), way = B.set(c.v[0], c.v[1], c.v[2]).normalize(), share = spin ? go : go * (0.62 + 0.2 * smooth(0.25, 0.8, Math.abs(b))); /* in a trick the car turns, the view does not */ A.set(...c.Z).lerp(way, share); A.y *= c.onG ? 0.75 : 0.35; A.normalize(); this.dir.lerp(A, e(sp < 3 ? 3.5 : 7.5)).normalize();
      this.up.lerp(C.set(...c.Y).lerp(Y, 0.7), e(5)).normalize(); const swing = spin ? 0 : Math.sin(clamp(b, -1.5, 1.5)) * go; this.side += (swing * 0.75 - this.side) * e(3.2); this.roll += ((clamp(this.g[0], -1, 1) * 0.03 + swing * 0.03) * calm - this.roll) * e(4);
      const d = C.copy(this.dir), turn = yaw + (back ? Math.PI : 0); if (turn) d.applyAxisAngle(Y, turn); const long = (c.p.zTip - c.p.zTail - 4.2) * 0.5, right = B.crossVectors(d, this.up).normalize(), dist = v.back + long + this.fire * 0.55 * calm - fast * 0.25 - clamp(this.g[1], -1, 1) * 0.32 * calm, tall = Math.max(0, c.p.roof - 1.35); cam.position.copy(o.p).addScaledVector(d, -dist).addScaledVector(Y, v.up + tall * 0.7 - 0.14 * smooth(0.3, 1, fast)).addScaledVector(right, this.side * 0.9 * v.swing); if (floor) { const g = floor(cam.position.x, cam.position.z); if (cam.position.y < g + 0.55) cam.position.y = g + 0.55; }
      cam.position.y += (Math.sin(this.t * 83) + Math.sin(this.t * 131 + 2)) * j; cam.position.addScaledVector(right, Math.sin(this.t * 71 + 1) * j); cam.up.copy(this.up).addScaledVector(right, this.roll).normalize(); cam.lookAt(A.copy(o.p).addScaledVector(d, v.ahead).addScaledVector(Y, v.look + tall * 0.5).addScaledVector(right, -this.side * (v.swing > 2 ? 0.2 : 0.8)));
    }
    this.fov += (v.fov + (22 * smooth(0.12, 1.1, fast) + 13 * this.fire) * (0.5 + 0.5 * calm) - this.fov) * e(4.5); cam.fov = this.fov * wide; cam.updateProjectionMatrix(); this.first = false;
  }
  /** Slowly round the car, for the start and the finish. */
  orbit(t, o, { dist = 6.2, h = 1.6, look = 0.6, speed = 0.22, from = 0.6 } = {}, floor = null) { const a = from + t * speed, cam = this.cam; cam.position.set(o.p.x + Math.sin(a) * dist, o.p.y + h, o.p.z + Math.cos(a) * dist); if (floor) { const g = floor(cam.position.x, cam.position.z) + 0.5; if (cam.position.y < g) cam.position.y = g; } cam.up.set(0, 1, 0); cam.lookAt(o.p.x, o.p.y + look, o.p.z); cam.fov = cam.aspect < 1 ? 62 : 46; cam.updateProjectionMatrix(); this.first = true; }
}
