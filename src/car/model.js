import { THREE, carMaterial, glassMaterial, carUniforms, setLook, geometry } from './paint.js';
import { assemble } from './build.js';

/** A car in the scene. `root` sits on the road between the wheels; the body moves on its springs inside it. */
export class CarModel {
  constructor(look, { q = 1, coat = true, still = true } = {}) { this.u = carUniforms(); this.mat = carMaterial(this.u, { coat, still }); this.glass = glassMaterial(this.u); this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.wheels = []; this.q = q; this.set(look); }
  /** Changes colours at once; builds a new shape only when something other than colour is different. */
  set(look) {
    const key = JSON.stringify({ ...look, paint: 0, second: 0, finish: 0, livery: 0, rimColor: 0, rimFinish: 0, caliper: 0, wall: 0, neonColor: 0, glass: 0, tune: 0, name: 0, lampColor: 0 }); if (key !== this.key) { this.key = key; this._build(look); } this.look = look; setLook(this.u, look, this.spec); if (look.lampColor) { const c = new THREE.Color(look.lampColor); this.u.lampC.value.set(c.r, c.g, c.b); }
  }
  _build(look) {
    this.clear(); const a = assemble(look, this.q), s = (this.spec = a.spec), mesh = (g, mat, parent) => { const m = new THREE.Mesh(geometry(g), mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    mesh(a.body, this.mat, this.body); const gl = mesh(a.glass, this.glass, this.body); gl.castShadow = false; gl.renderOrder = 3; this.tris = a.body.index.length / 3; this.body.position.y = -s.lower;
    const gF = geometry(a.wheelF), gR = a.wheelR ? geometry(a.wheelR) : gF, bF = a.brakeF && geometry(a.brakeF), bR = a.brakeR && geometry(a.brakeR);
    for (const [x, z, r, g, b, front] of [[s.xF, s.zF, s.rF, gF, bF, 1], [-s.xF, s.zF, s.rF, gF, bF, 1], [s.xR, s.zR, s.rR, gR, bR, 0], [-s.xR, s.zR, s.rR, gR, bR, 0]]) { const hub = new THREE.Group(), spin = new THREE.Group(), side = Math.sign(x); hub.position.set(x, r, z); hub.rotation.order = 'YZX'; const w = new THREE.Mesh(g, this.mat); w.castShadow = w.receiveShadow = true; if (side < 0) w.rotation.y = Math.PI; spin.add(w); hub.add(spin); if (b) { const d = new THREE.Mesh(b, this.mat); if (side < 0) d.rotation.y = Math.PI; hub.add(d); } this.root.add(hub); this.wheels.push({ hub, spin, side, front, r, x, z }); }
  }
  /** Puts the wheels in place without physics, for the garage. */
  pose({ steer = 0, camber = this.look?.camber ?? 0, roll = 0 } = {}) { for (const w of this.wheels) { w.hub.position.y = w.r; w.hub.rotation.set(0, w.front ? steer : 0, w.side * camber); w.spin.rotation.x = roll; } }
  clear() { this.root.traverse((o) => o.isMesh && o.geometry.dispose()); this.body.clear(); for (const w of this.wheels) this.root.remove(w.hub); this.wheels = []; }
  dispose() { this.clear(); this.mat.dispose(); this.glass.dispose(); this.root.removeFromParent(); }
}
