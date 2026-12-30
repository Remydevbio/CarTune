import * as THREE from 'three/webgpu';
import { uv, vec4, float, smoothstep, abs, max, uniform, length } from 'three/tsl';
import { CarModel } from '../car/model.js';
import { load } from '../import/model.js';
import { printOf } from '../car/print.js';
import { Wreck } from '../car/wreck.js';
import { Debris } from './debris.js';
import { buildScene } from './scenery.js';
import { neon } from '../car/neon.js';
import { uses } from '../car/patterns.js';
import { Trail, Air, Flames, TIER } from './fx.js';
import { Cam } from './cam.js';
import { nextStage } from './lib.js';
import { dispose } from './engine.js';
import { clamp, smooth } from '../sim/rng.js';
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();

/** Colours of the tyre smoke somebody has paid for: one for each side of the car, null for plain smoke. */
const dye = ({ smoke, smokeA, smokeB }) => { const c = (v) => { const l = new THREE.Color(v); return [l.r * 1.15 + 0.03, l.g * 1.15 + 0.03, l.b * 1.15 + 0.03]; }; return smoke === 'rainbow' ? 'rainbow' : smoke ? [c(smokeA || '#ff4fb0'), c(smoke === 'two' ? smokeB || '#00e5ff' : smokeA || '#ff4fb0')] : null; };
/** Shade and neon light on the ground under a car: one soft card each. */
function underlay(car) {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), g = uniform(new THREE.Vector3()), a = uniform(1), st = uv().sub(0.5).mul(2), box = max(abs(st.x).sub(0.36), abs(st.y).sub(0.6)), d = length(max(vec4(abs(st.x).sub(0.34), abs(st.y).sub(0.58), 0, 0), 0)), dark = smoothstep(0.22, -0.12, box).mul(0.72).mul(a), light = smoothstep(0.46, 0, d).pow(2);
  m.colorNode = vec4(g.mul(light), dark); m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.premultipliedAlpha = false; m.polygonOffset = true; m.polygonOffsetFactor = -5; m.polygonOffsetUnits = -5; void float;
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), o = new THREE.Mesh(geo, m); o.scale.set(3.3, 1, car.p.zTip - car.p.zTail + 1.5); o.renderOrder = 2; o.frustumCulled = false; return { o, g, a };
}

/** The moving picture of a race: the stage, the cars on it, what they stir up, and the eye that follows. */
export class Show {
  constructor(engine, world, scene, race, scans) { this.scans = scans;
    Object.assign(this, { engine, world, S: scene, race }); this.cam = new Cam(); this.t = 0; const { look } = world, night = look.night ? 1 : 0; this.lamps = look.headlight ?? (night ? 1 : 0); const sun = scene.sky?.light ?? (night ? [0.16, 0.17, 0.22] : [1, 1, 1]);
    this.trail = new Trail(scene.scene, engine, race.cars.length, sun, look); this.air = look.air ? new Air(scene.scene, engine, look.air, sun) : null; const q = engine.level === 'low' ? 0 : 1;
    this.cars = race.cars.map((o, i) => this._add(o, i, i ? q : 1)); this.ghost = null; this.wind = race.arcade ? new Air(scene.scene, engine, 'wind', sun) : null; if (race.arcade) this.cars[0].fire = new Flames(this.cars[0].m.root, this.cars[0].m.spec?.exits, race.me.car.p.zTail);
    this.debris = race.damage === 'off' ? null : new Debris(scene.scene, engine.level === 'low' ? 10 : 26, (x, z) => world.land.h(x, z));
    if (this.lamps) { const l = (this.beam = new THREE.SpotLight('#fff1d8', 0, 130, 0.5, 0.75, 1.35)); scene.scene.add(l, l.target); }
  }
  static async make(engine, world, race, onstep) { nextStage(); await Promise.all(race.cars.map((o) => o.look.livery === 'toy' && printOf(o.look.body))); const scans = new Map(); for (const o of race.cars) if (o.look.scan && !scans.has(o.look.scan)) scans.set(o.look.scan, await load(o.look.scan, o.look, { still: true, coat: engine.level !== 'low', worn: race.damage !== 'off' }).catch(() => null)); const s = await buildScene(engine, world, onstep), show = new Show(engine, world, s, race, scans); show.trail.dye = race.cars.map((o) => dye(o.look)); await Promise.all(show.cars.map((v) => v.m.settled?.())); engine.use(s.scene, show.cam.cam, s.look.grade); return show; }
  _add(o, i, q) { const m = this.scans?.get(o.look.scan) ?? new CarModel(o.look, { q, still: i === 0, coat: this.engine.level !== 'low', worn: !!o.car.dmg, use: i ? (this.pack ??= uses(this.race.cars.slice(1).map((x) => x.look))) : null }), u = underlay(o.car); this.S.scene.add(m.root, u.o); m.u.head.value = this.lamps; m.u.tail.value = this.lamps ? 1 : 0.25; if (this.world.look.dust) m.u.dirtC?.value.set(...this.world.look.dust.map((x) => x * 0.55)); return { m, u, look: o.look, p: new THREE.Vector3(), q: m.root.quaternion, wreck: o.car.dmg ? new Wreck(m) : null, puff: 0 }; }
  /** A see-through copy of the player's own best lap. */
  setGhost(tape, look) { if (!tape) return; if (look.scan) look = { ...look, front: 'sylph', body: 'sylph', rear: 'sylph' }; look = { ...look, stickers: [], plate: '' }; const m = new CarModel(look, { q: 0, coat: false, still: false }), mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: '#9fe8ff', opacity: 0.24 }); m.root.traverse((o) => { if (o.isMesh) { o.material = mat; o.castShadow = false; } }); this.S.scene.add(m.root); this.ghost = { m, tape, out: { p: [0, 0, 0], q: [0, 0, 0, 1], steer: 0 } }; }
  _pose(v, c, rest, dt) {
    const r = v.m.root, o = c.origin(this._o ??= [0, 0, 0]); X.set(...c.X); Y.set(...c.Y); Z.set(...c.Z); r.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); r.position.set(o[0] + c.v[0] * rest, o[1] + c.v[1] * rest, o[2] + c.v[2] * rest); v.p.copy(r.position); const cam = v.look.camber ?? 0;
    v.m.wheels.forEach((w, i) => { const h = c.wheels[i]; w.hub.position.y = w.r + clamp(h.c, -0.12, 0.16); const b = v.wreck?.bent[i] ?? 0; w.hub.rotation.set(0, h.steer + b * w.side * (w.front ? -0.05 : 0.03), w.side * (cam + b * 0.09) + b * 0.035 * Math.sin(h.spin)); w.spin.rotation.x = h.spin % 6.28318; }); const u = v.m.u; u.brake.value = c.ctl.brake > 0.05 && c.gear > 0 ? 1 : 0; u.dirt.value = c.dirt; void dt;
    // under the car: shade while it is near the ground, and neon
    const N = c.wheels[0].hit.n, gy = (c.wheels[0].hit.h + c.wheels[1].hit.h + c.wheels[2].hit.h + c.wheels[3].hit.h) / 4, high = Math.max(0, r.position.y - gy); v.u.o.position.set(r.position.x, gy + 0.02, r.position.z); Y.set(N[0], N[1], N[2]); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y).normalize(); v.u.o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); v.u.a.value = clamp(1 - high * 1.4, 0, 1) * (this.world.look.night ? 0.8 : 0.55); v.u.o.visible = Y.y > 0.3;
    neon(v.look, this.t, u, v.u.g, 1.5 * (this.lamps ? 0.55 : 0.1) * clamp(1 - high, 0, 1));
  }
  /** rest: time that has passed since the last step of the simulation; view: { yaw, back, calm, orbit }. */
  update(dt, rest, view = {}) {
    const { race, S, cam, engine } = this; this.t += dt; const me = race.me.car, floor = (this._f ??= (x, z) => this.world.land.h(x, z)); this.cars.forEach((v, i) => this._pose(v, race.cars[i].car, rest, dt));
    if (view.orbit) cam.orbit(view.orbit, this.cars[0], view.shot, floor); else cam.update(dt, me, this.cars[0], { floor, calm: view.calm ?? 1, yaw: view.yaw ?? 0, back: view.back }); const inside = cam.view.on && !view.orbit && !view.back; this.cars[0].m.body.visible = !(inside && cam.view.id === 'bumper');
    const eye = cam.cam.position; this.cars.forEach((v, i) => { const d = v.p.distanceTo(eye), k = i ? clamp(1.25 - d / 90, 0, 1) * 0.6 : inside ? 0.7 : 1; v.m.root.visible = d < 420; if (dt > 0) this.trail.car(i, race.cars[i].car, dt, k); });
    for (const o of race.cars) { const c = o.car; const v = this.cars[o.i]; for (const h of c.hits) { v.wreck?.hit(h); if (dt > 0 && h.v > 1) this.trail.hit(h, c); if (o === race.me) cam.kick(Math.min(1, h.v / 9)); this.onhit?.(o, h); } c.hits.length = 0; if (o === race.me && c.landed) { cam.kick(Math.min(0.9, c.landed * 0.9)); this.onland?.(c.landed); c.landed = 0; }
      if (v.wreck && dt > 0) { for (const part of v.wreck.update(dt, c.dmg, c.speed)) { this.debris.add(part, v.m, c); this.onpart?.(o, part); } const st = v.wreck.steam; if (st > 0 && v.p.distanceTo(cam.cam.position) < 90) { v.puff = Math.min(3, v.puff + dt * (5 + 16 * st)); while (v.puff >= 1) { v.puff--; this.trail.smoke(c, v.p, st); } } } } this.debris?.update(dt);
    if (dt > 0) { for (const h of S.loose.update(dt, race.cars.map(({ car: c }) => ({ x: c.pos[0], y: c.pos[1] - c.p.hcg, z: c.pos[2], X: c.X, Z: c.Z, v: c.v, speed: c.speed, half: c.p.width, front: c.p.zTip - c.p.cg, back: c.p.zTail - c.p.cg })))) this.onloose?.(h); this.trail.update(dt); this.air?.update(dt, cam.cam, me.glide?.fire ?? 0); const hot = me.glide?.fire ?? 0, fast = smooth(20, 52, me.speed), G = me.glide; this.wind?.update(dt, cam.cam, hot * 1.4, view.orbit ? 0 : (0.5 * fast ** 1.5 + hot * 0.9) * (view.calm === 0 ? 0.4 : 1)); this.cars[0].fire?.update(dt, hot, G && !G.burn && G.kick > 0 ? G.last : 0);
      if (race.arcade) { const calm = view.calm ?? 1; engine.u.punch.value = view.orbit ? 0 : (0.05 * fast ** 2 + 0.13 * hot) * (0.35 + 0.65 * calm); engine.shutter = 0.62 + 0.4 * fast + 0.2 * hot; if (hot > 0.05) { const c = G.burn || !G.last ? [0.12, 0.4, 1.2] : TIER[G.last]; this.cars[0].u.g.value.set(c[0], c[1], c[2]).multiplyScalar(hot * (this.lamps ? 1 : 0.35)); } else if (!this.cars[0].look.neon) this.cars[0].u.g.value.set(0, 0, 0); } }
    if (this.beam) { const p = me.p; this.beam.position.set(0, 0.72, p.zTip + 0.05).applyQuaternion(this.cars[0].q).add(this.cars[0].p); this.beam.target.position.set(0, -0.9, p.zTip + 24).applyQuaternion(this.cars[0].q).add(this.cars[0].p); this.beam.target.updateMatrixWorld(); this.beam.intensity = 520 * this.lamps * (this.cars[0].wreck?.beam ?? 1); }
    if (this.ghost) { const g = this.ghost, o = race.me, ok = o.begun && g.tape.at(race.t - o.lapAt + rest, g.out) && !o.time; g.m.root.visible = !!ok; if (ok) { g.m.root.position.set(...g.out.p); g.m.root.quaternion.set(...g.out.q); const far = g.m.root.position.distanceTo(this.cars[0].p); g.m.root.visible = far > 3.2; } }
    S.sky.follow(this.cars[0].p, Z.set(me.Z[0], 0, me.Z[2]).normalize()); S.ctx.ahead = this.cars[0].p; S.update(dt, eye, this.t); engine.render(dt);
  }
  dispose() { this.engine.u.punch.value = 0; this.engine.shutter = 0.62; for (const v of this.cars) v.m.dispose(); this.ghost?.m.root.removeFromParent(); dispose(this.S.scene); this.engine.drop(); }
}
