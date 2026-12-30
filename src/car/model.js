import { THREE, carMaterial, glassMaterial, carUniforms, setLook, geometry } from './paint.js';
import { assemble } from './build.js';
import { CAR } from '../data/cars.js';
import { printOf } from './print.js';
import { refine } from './refine.js';
import { Decals } from './decals.js';
import { uses } from './patterns.js';
import { SKIN } from '../data/custom.js';
/** What has to be built again for a change: everything in a look but colours and pictures. */
export const shapeKey = (look) => JSON.stringify({ ...look, ...Object.fromEntries(SKIN.map((k) => [k, 0])) });

/** A car in the scene. `root` sits on the road between the wheels; the body moves on its springs inside it. */
export class CarModel {
  constructor(look, { q = 1, coat = true, still = true, worn = false, use = null } = {}) { this.u = carUniforms(); this.decals = new Decals(this.u); this.how = { coat, still, worn }; this.use = use; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.wheels = []; this.q = q; this.set(look); }
  /** Changes colours at once; builds a new shape only when something other than colour is different. */
  set(look) {
    const use = this.use ?? uses([look]); if (use.id !== this.how.use?.id) this._coat({ use }); const key = shapeKey(look); if (key !== this.key) { this.key = key; this._build(look); } this.look = look; setLook(this.u, look, this.spec); this.decals.set(look, this.spec); this._print(look); if (look.lampColor) { const c = new THREE.Color(look.lampColor); this.u.lampC.value.set(c.r, c.g, c.b); }
  }
  /** The paint for what this look needs. A new one takes the place of the old one. */
  _coat(more) { const { mat, glass } = this, clear = this.how.use?.stick === (more.use ?? this.how.use).stick; Object.assign(this.how, more); this.mat = carMaterial(this.u, this.how); if (!clear || !glass) this.glass = glassMaterial(this.u, this.how); this.root.traverse((o) => { if (o.isMesh && o.material === mat) o.material = this.mat; else if (o.isMesh && o.material === glass) o.material = this.glass; }); mat?.dispose(); if (glass !== this.glass) glass?.dispose(); }
  /** A redrawn toy brings its own pattern: the material is made again as soon as that is there. `ready` waits for it. */
  _print(look) { const id = look.livery === 'toy' && look.front === look.body && look.body === look.rear && CAR[look.body].toy ? look.body : null; if (!id) this.u.print.value = 0; if (!id || id === this.printed) return; this.printed = id; this.ready = printOf(id).then((print) => { if (!print || this.gone || this.printed !== id) return; this._coat({ print }); }); }
  _build(look) {
    this.clear(); const a = assemble(look, this.q), s = (this.spec = a.spec), mesh = (g, mat, parent) => { const m = new THREE.Mesh(geometry(g), mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const bend = (g) => (this.how.worn ? refine(g, this.q > 0.5 ? 0.24 : 0.3) : g); mesh(bend(a.body), this.mat, this.body); const gl = mesh(bend(a.glass), this.glass, this.body); gl.castShadow = false; gl.renderOrder = 3; this.tris = a.body.index.length / 3; this.body.position.y = -s.lower;
    const gF = geometry(a.wheelF), gR = a.wheelR ? geometry(a.wheelR) : gF, bF = a.brakeF && geometry(a.brakeF), bR = a.brakeR && geometry(a.brakeR);
    for (const [x, z, r, g, b, front] of [[s.xF, s.zF, s.rF, gF, bF, 1], [-s.xF, s.zF, s.rF, gF, bF, 1], [s.xR, s.zR, s.rR, gR, bR, 0], [-s.xR, s.zR, s.rR, gR, bR, 0]]) { const hub = new THREE.Group(), spin = new THREE.Group(), side = Math.sign(x); hub.position.set(x, r, z); hub.rotation.order = 'YZX'; const w = new THREE.Mesh(g, this.mat); w.castShadow = w.receiveShadow = true; if (side < 0) w.rotation.y = Math.PI; spin.add(w); hub.add(spin); if (b) { const d = new THREE.Mesh(b, this.mat); if (side < 0) d.rotation.y = Math.PI; hub.add(d); } this.root.add(hub); this.wheels.push({ hub, spin, side, front, r, x, z }); }
  }
  /** Puts the wheels in place without physics, for the garage. */
  pose({ steer = 0, camber = this.look?.camber ?? 0, roll = 0 } = {}) { for (const w of this.wheels) { w.hub.position.y = w.r; w.hub.rotation.set(0, w.front ? steer : 0, w.side * camber); w.spin.rotation.x = roll; } }
  clear() { this.root.traverse((o) => o.isMesh && o.geometry.dispose()); this.body.clear(); for (const w of this.wheels) this.root.remove(w.hub); this.wheels = []; }
  /** Waits until pictures and patterns are there. */
  settled() { return Promise.all([this.ready, this.decals.ready]); }
  dispose() { this.gone = true; this.decals.dispose(); this.clear(); this.mat.dispose(); this.glass.dispose(); this.root.removeFromParent(); }
}
