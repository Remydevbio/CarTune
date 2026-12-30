import * as THREE from 'three/webgpu';
import { attribute, uniform, vec2, vec3, float, mix, smoothstep, step, abs, max, uv, positionGeometry, cameraPosition, cameraViewMatrix, normalize, length, cross, sin, cos, mod, clamp, positionWorld } from 'three/tsl';
import { vnoise, through } from './lib.js';
import { smooth, clamp as cl } from '../sim/rng.js';

const basic = (o) => through(new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, ...o }));
function instanced(n, attrs) { const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); for (const [k, s] of attrs) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = n; return g; }

const HOT = [1, 0.5, 0.2];
/** Clouds of tyre smoke, dust, snow and spray, plus solid crumbs and sparks. */
export class Particles {
  constructor(scene, engine, light) {
    const n = (this.n = engine.q.particles), g = (this.g = instanced(n, [['pa', 4], ['pb', 4], ['pc', 3]])), m = basic({ fog: true }); this.p = Array.from({ length: n }, () => ({ life: 0 })); this.i = 0;
    const pa = attribute('pa', 'vec4'), pb = attribute('pb', 'vec4').toVarying(), pc = attribute('pc', 'vec3').toVarying(), c = cos(pc.x), s = sin(pc.x), q = positionGeometry.xy, right = vec3(cameraViewMatrix[0].x, cameraViewMatrix[1].x, cameraViewMatrix[2].x), up = vec3(cameraViewMatrix[0].y, cameraViewMatrix[1].y, cameraViewMatrix[2].y); m.positionNode = pa.xyz.add(right.mul(q.x.mul(c).sub(q.y.mul(s))).add(up.mul(q.x.mul(s).add(q.y.mul(c)))).mul(pa.w));
    const st = uv().sub(0.5).mul(2), r = length(st), puff = smoothstep(1, 0.1, r.add(vnoise(st.mul(1.7).add(pc.x.mul(7))).sub(0.5).mul(1.1)).add(vnoise(st.mul(4.1).add(pc.x.mul(3))).sub(0.5).mul(0.45))).mul(smoothstep(0.98, 0.62, r)), chip = smoothstep(0.75, 0.6, max(abs(st.x), abs(st.y.mul(1.3)))), shade = st.y.mul(0.22).add(st.x.mul(0.08)).add(0.86); m.colorNode = pb.rgb.mul(mix(shade, float(1), pc.y)).mul(vec3(...light)); m.opacityNode = mix(puff.mul(smoothstep(0, 0.45, positionWorld.y.sub(pc.z))), chip, pc.y).mul(pb.a); // clouds fade out just above the ground instead of being cut by it
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
    // sparks: short bright strokes along their own path
    const k = (this.k = 160), sg = (this.sg = instanced(k, [['pa', 4], ['pv', 3], ['pt', 3]])), sm = basic({ blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide }), a = attribute('pa', 'vec4'), v = attribute('pv', 'vec3'), dir = v.mul(0.028), side = normalize(cross(v.add(0.001), a.xyz.sub(cameraPosition))); sm.positionNode = a.xyz.add(dir.mul(q.y.add(0.5))).add(side.mul(q.x).mul(0.009)); sm.colorNode = attribute('pt', 'vec3').toVarying().mul(a.w.mul(5).add(4)).mul(a.w.toVarying()); this.s = Array.from({ length: k }, () => ({ life: 0 })); this.si = 0; this.smesh = new THREE.Mesh(sg, sm); this.smesh.frustumCulled = false; this.smesh.renderOrder = 6; scene.add(this.smesh);
  }
  puff(x, y, z, vx, vy, vz, o) { const p = this.p[(this.i = (this.i + 1) % this.n)]; Object.assign(p, { x, y, z, vx, vy, vz, life: o.life, max: o.life, size: o.size, grow: o.grow ?? 1.6, a: o.a, r: o.c[0], g: o.c[1], b: o.c[2], rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * (o.spin ?? 1.4), fall: o.fall ?? -0.35, drag: o.drag ?? 2.2, hard: o.hard ?? 0, y0: o.floor ?? -1e9, low: y - 0.2 }); }
  spark(x, y, z, vx, vy, vz, c = HOT) { const p = this.s[(this.si = (this.si + 1) % this.k)]; Object.assign(p, { x, y, z, vx, vy, vz, c, life: 0.25 + Math.random() * 0.4, max: 0.6 }); }
  update(dt) {
    const { pa, pb, pc } = this.g.attributes; this.p.forEach((p, i) => { if (p.life <= 0) { pa.array[i * 4 + 3] = 0; return; } p.life -= dt; const k = Math.exp(-p.drag * dt), u = 1 - Math.max(0, p.life) / p.max; p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.fall * -1 * 0 - (p.hard ? p.fall : p.fall) * dt * (p.hard ? 1 : 1); p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.hard && p.y < p.y0) { p.y = p.y0; p.vy *= -0.3; p.vx *= 0.7; p.vz *= 0.7; } p.rot += p.spin * dt; pa.array.set([p.x, p.y, p.z, p.life > 0 ? p.size * (1 + p.grow * (p.hard ? 0 : Math.sqrt(u))) : 0], i * 4); pb.array.set([p.r, p.g, p.b, p.a * (p.hard ? Math.min(1, p.life * 5) : Math.min(1, u * 9) * (1 - u) ** 1.35)], i * 4); pc.array.set([p.rot, p.hard, p.low], i * 3); }); pa.needsUpdate = pb.needsUpdate = pc.needsUpdate = true;
    const a = this.sg.attributes.pa, v = this.sg.attributes.pv, c = this.sg.attributes.pt; this.s.forEach((p, i) => { if (p.life <= 0) { a.array[i * 4 + 3] = 0; a.array[i * 4 + 1] = -9999; return; } p.life -= dt; p.vy -= 11 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; a.array.set([p.x, p.y, p.z, Math.max(0, p.life / p.max)], i * 4); v.array.set([p.vx, p.vy, p.vz], i * 3); c.array.set(p.c, i * 3); }); a.needsUpdate = v.needsUpdate = c.needsUpdate = true;
  }
}

/** Rubber or ruts left by the four wheels of one car: rings of strips. */
export class Skids {
  constructor(scene, seg = 260) {
    this.seg = seg; const n = 4 * 2 * seg, pos = new Float32Array(n * 3), sk = new Float32Array(n * 3), idx = []; for (let t = 0; t < 4; t++) for (let i = 0; i < seg - 1; i++) { const a = (t * seg + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } for (let t = 0; t < 4; t++) { const a = (t * seg + seg - 1) * 2, b = t * seg * 2; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = (this.g = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('sk', new THREE.BufferAttribute(sk, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx); const m = basic({ fog: true, side: THREE.DoubleSide }), a = attribute('sk', 'vec3'); m.polygonOffset = true; m.polygonOffsetFactor = -4; m.polygonOffsetUnits = -4; m.colorNode = vec3(a.z.mul(a.z)); m.opacityNode = a.y.mul(smoothstep(1.02, 0.6, abs(a.x))).mul(vnoise(vec2(a.x.mul(3.5), 0)).mul(0.25).add(0.8)); this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 2; scene.add(this.mesh); this.head = new Int32Array(4); this.last = [null, null, null, null]; this.dirty = false;
  }
  /** Marks the place of wheel t. side: across the way it moves, w: half width. */
  put(t, x, y, z, sx, sy, sz, N, w, alpha, tone) {
    const L = this.last[t], far = L ? Math.hypot(x - L[0], y - L[1], z - L[2]) : 0; if (L && far < 0.42) return; const { seg } = this, i = this.head[t], q = (t * seg + i) * 6, P = this.g.attributes.position.array, S = this.g.attributes.sk.array; this.last[t] = [x, y, z];
    for (const s of [0, 1]) { const o = q + s * 3, k = (s ? 1 : -1) * w; P[o] = x + sx * k + N[0] * 0.012; P[o + 1] = y + sy * k + N[1] * 0.012; P[o + 2] = z + sz * k + N[2] * 0.012; S[o] = s ? 1 : -1; S[o + 1] = !L || far > 4 ? 0 : alpha; S[o + 2] = tone; }
    this.head[t] = (i + 1) % seg; const nx = (t * seg + ((i + 1) % seg)) * 6; for (const s of [0, 1]) { S[nx + s * 3 + 1] = 0; for (let c = 0; c < 3; c++) P[nx + s * 3 + c] = P[q + s * 3 + c]; } this.dirty = true;
  }
  lift(t) { if (!this.last[t]) return; const { seg } = this, i = (this.head[t] + seg - 1) % seg, q = (t * seg + i) * 6, S = this.g.attributes.sk.array; S[q + 1] = S[q + 4] = 0; this.last[t] = null; this.dirty = true; }
  flush() { if (this.dirty) { this.g.attributes.position.needsUpdate = this.g.attributes.sk.needsUpdate = true; this.dirty = false; } }
}

/** What floats or falls in the air, drawn as streaks against your own speed. */
const AIR = {
  pollen: { c: [1, 0.97, 0.8], a: 0.3, w: 0.011, n: 0.35, fall: [0.4, 0.1, 0.2] }, dust: { c: [0.9, 0.72, 0.5], a: 0.3, w: 0.014, n: 0.5, fall: [1.4, 0.05, 0.6] }, snow: { c: [1, 1, 1], a: 0.85, w: 0.024, n: 1, fall: [0.8, -1.5, 0.5] }, rain: { c: [0.72, 0.82, 1], a: 0.34, w: 0.011, n: 1, fall: [0.6, -13, 0.4], long: 1.5 },
  leaves: { c: [0.85, 0.24, 0.05], a: 0.95, w: 0.035, n: 0.32, fall: [0.9, -0.8, 0.5], flat: 0.045 }, petals: { c: [1, 0.72, 0.78], a: 0.95, w: 0.026, n: 0.35, fall: [0.9, -0.7, 0.4], flat: 0.03 }, ash: { c: [0.5, 0.48, 0.47], a: 0.7, w: 0.02, n: 0.6, fall: [0.9, -0.5, 0.5], glow: 0.16 }, wind: { c: [1, 1, 1], a: 0.34, w: 0.008, n: 0.5, fall: [0, 0, 0], long: 2.4 }, motes: { c: [1, 1, 1], a: 0.16, w: 0.009, n: 0.3, fall: [0, 0.05, 0] }, mist: { c: [0.9, 0.95, 1], a: 0.26, w: 0.02, n: 0.5, fall: [0.5, -0.9, 0.2] },
};
export class Air {
  constructor(scene, engine, kind, light) {
    const k = AIR[kind] ?? AIR.motes, n = Math.round(engine.q.particles * 1.5 * k.n), g = instanced(n, [['sd', 4]]); for (let i = 0; i < n * 4; i++) g.attributes.sd.array[i] = Math.random(); this.u = { eye: uniform(new THREE.Vector3()), vel: uniform(new THREE.Vector3()), t: uniform(0), gain: uniform(1), long: uniform(1) }; const u = this.u, B = vec3(30, 15, 30), sd = attribute('sd', 'vec4'), fall = vec3(...k.fall), sway = vec3(sin(u.t.mul(1.7).add(sd.w.mul(40))), sin(u.t.mul(2.3).add(sd.w.mul(70))).mul(0.4), cos(u.t.mul(1.3).add(sd.w.mul(55)))).mul(kind === 'rain' ? 0 : 0.5), rel = mod(sd.xyz.mul(B).add(fall.mul(u.t)).add(sway).sub(u.eye), B).sub(B.mul(0.5)).toVar();
    const p = u.eye.add(rel), d = fall.sub(u.vel).mul(0.016 * (k.long ?? 1)).mul(u.long), len = length(d), dir = d.div(max(len, 0.0001)), side = normalize(cross(dir, rel.add(0.0001))), q = positionGeometry.xy, dist = length(rel), w = float(k.w).mul(sd.w.mul(0.8).add(0.6)); const m = basic({ fog: true, side: THREE.DoubleSide }); m.positionNode = p.add(dir.mul(q.y.mul(max(len, k.flat ?? k.w)))).add(side.mul(q.x).mul(w.mul(2)));
    const fade = smoothstep(0.9, 2.6, dist).mul(smoothstep(14.5, 9, dist)).toVarying(), hot = k.glow ? step(sd.w, k.glow).toVarying() : float(0), thin = clamp(float(k.flat ?? k.w).mul(3).div(max(len, 0.01)).add(0.3), 0.3, 1).toVarying(), e = uv().sub(0.5).mul(2); m.colorNode = mix(vec3(...k.c).mul(vec3(...light)), vec3(7, 1.7, 0.2), hot); m.opacityNode = fade.mul(k.a).mul(thin).mul(smoothstep(1, 0.4, abs(e.x))).mul(smoothstep(1, 0.6, abs(e.y))).mul(u.gain); this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; scene.add(this.mesh); this.old = null;
  }
  update(dt, cam, boost = 0, gain = null) { const { u } = this; if (this.old && dt > 0) { u.vel.value.copy(cam.position).sub(this.old).divideScalar(dt); if (u.vel.value.length() > 90) u.vel.value.setLength(90); } (this.old ??= new THREE.Vector3()).copy(cam.position); u.eye.value.copy(cam.position); u.t.value += dt; u.gain.value = gain ?? 1 + boost * 0.7; this.mesh.visible = u.gain.value > 0.01; u.long.value = 1 + boost * 0.6; }
}

/** Smoke of a slide by how long it has been held: white, then blue, orange and pink. */
export const TIER = [[0.82, 0.83, 0.86], [0.3, 0.62, 1.25], [1.35, 0.6, 0.14], [1.4, 0.26, 0.85]];
/** Flames out of the exhausts while the boost burns. One per pipe, in the axes of the car. */
export class Flames {
  constructor(root, exits, tail) {
    const l = exits?.length ? exits.slice(0, 6) : [[0.35, 0.32, tail], [-0.35, 0.32, tail]], P = [[0, 0], [0.055, 0.02], [0.075, 0.1], [0.06, 0.3], [0.03, 0.62], [0, 1]].map(([r, y]) => new THREE.Vector2(r, y)), geo = new THREE.LatheGeometry(P, 14).rotateX(-Math.PI / 2), m = basic({ blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }); this.u = { k: uniform(0), t: uniform(0), c: uniform(new THREE.Vector3(0.5, 1.4, 5)) }; const u = this.u, z = positionGeometry.z.negate(), n = vnoise(vec2(z.mul(5).sub(u.t.mul(16)), positionGeometry.x.mul(9).add(positionGeometry.y.mul(7)))), core = smoothstep(0.55, 0, z);
    m.positionNode = vec3(positionGeometry.x.mul(n.mul(0.7).add(0.7)), positionGeometry.y.mul(n.mul(0.7).add(0.7)), positionGeometry.z.mul(u.k.mul(n.mul(0.5).add(0.65)))); m.colorNode = mix(u.c, vec3(5, 5, 6), core.mul(core)); m.opacityNode = smoothstep(1, 0.15, z).mul(n.mul(0.6).add(0.5)).mul(clamp(u.k.mul(2), 0, 1)); this.g = new THREE.Group(); for (const [x, y, zz] of l) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, zz); o.renderOrder = 8; o.frustumCulled = false; o.castShadow = false; this.g.add(o); } root.add(this.g); this.g.visible = false; this.k = 0;
  }
  /** fire: 0 to 1; tier: which kick is burning (0: nitro). */
  update(dt, fire, tier = 0) { this.k += (fire - this.k) * Math.min(1, dt * 18); this.g.visible = this.k > 0.03; if (!this.g.visible) return; const u = this.u, c = tier ? TIER[tier] : [0.12, 0.42, 1.3]; u.t.value += dt; u.k.value = this.k * (1.1 + Math.random() * 0.25); u.c.value.set(c[0] * 4, c[1] * 4, c[2] * 4); }
}

const rnd = (k = 1) => (Math.random() - 0.5) * 2 * k, SNOW = [0.95, 0.98, 1.05], SPRAY = [0.8, 0.88, 0.95];
/** Turns what the wheels do into smoke, dust, snow, spray, sparks and marks. */
export class Trail {
  constructor(scene, engine, n, light, look) { this.t = 0; this.dye = null; const low = engine.level === 'low'; this.p = new Particles(scene, engine, light); this.skids = Array.from({ length: n }, (_, i) => new Skids(scene, i ? (low ? 90 : 170) : low ? 180 : 420)); this.debt = Array.from({ length: n }, () => [0, 0, 0, 0]); this.dust = look.dust ?? [0.5, 0.42, 0.32]; this.night = look.night ? 0.35 : 1; this.share = low ? 0.4 : engine.level === 'medium' ? 0.7 : 1; }
  /** i: number of the car, c: the car in the simulation, k: how much of it is worth drawing (far cars get less). */
  car(i, c, dt, k = 1) {
    const { p } = this, dye = this.dye?.[i], sk = this.skids[i], { v, speed: sp } = c, gl = c.glide?.on && c.aids.arcade ? c.glide : null, tint = TIER[gl?.tier ?? 0], lush = gl ? 1.35 : 1, vh = Math.hypot(v[0], v[2]), dx = vh > 0.5 ? v[0] / vh : c.Z[0], dz = vh > 0.5 ? v[2] / vh : c.Z[2];
    for (const h of c.wheels) {
      const on = h.F > 0, sf = h.hit.surf, fx = sf?.fx ?? 'smoke', x = c.pos[0] + h.bx, y = h.hit.h, z = c.pos[2] + h.bz; if (!on || !sf) { sk.lift(h.i); continue; } const hard = fx === 'smoke' || fx === 'spray', slide = h.slipV, w = 0.09 + Math.min(0.05, slide * 0.006), rubber = h.rho > 1.05 ? cl((slide - 1.2) / 7, 0, 1) : 0;
      if (hard ? rubber > 0.06 : vh > 1.5) sk.put(h.i, x, y, z, -dz, 0, dx, h.hit.n, hard ? w : w + 0.03, fx === 'spray' ? rubber * 0.14 : hard ? 0.18 + rubber * 0.52 : fx === 'snow' ? 0.13 + rubber * 0.26 : 0.16 + rubber * 0.3, fx === 'snow' ? 0.66 : hard ? 0.07 : 0.28); else sk.lift(h.i);
      if (k <= 0) continue; const deep = sf.loose, spin = h.w * h.r - c.vz; let rate = fx === 'smoke' ? Math.max(0, slide - 3.6) * 5.2 * lush * Math.min(1.4, h.F / h.load) : fx === 'dust' || fx === 'mud' ? smooth(4, 22, vh) * 9 + Math.min(12, slide) * 2.6 : fx === 'snow' ? smooth(3, 20, vh) * 10 + Math.min(12, slide) * 3 : fx === 'grass' ? smooth(3, 16, vh) * 5 + slide : smooth(4, 24, vh) * 16 + Math.min(10, slide) * 2; if (h.front) rate *= fx === 'smoke' ? 0.8 : 0.45;
      const D = this.debt[i]; D[h.i] = Math.min(5, D[h.i] + rate * dt * this.share * k); const tx = -c.Z[0] * spin * 0.22, tz = -c.Z[2] * spin * 0.22, s = Math.min(1, slide / 10);
      while (D[h.i] >= 1) { D[h.i]--; const u = Math.random() * dt, X = x - v[0] * u + rnd(0.08), Z = z - v[2] * u + rnd(0.08);
        if (fx === 'smoke') p.puff(X, y + 0.12, Z, v[0] * 0.28 + tx + rnd(0.6), 0.5 + Math.random() * 0.8, v[2] * 0.28 + tz + rnd(0.6), { life: 0.9 + Math.random() * 1.1 + s * 0.8, size: 0.5 + s * 0.3, grow: 5.2, a: (0.09 + s * 0.2) * (0.6 + 0.4 * this.night) * (dye ? 1.25 : 1), c: dye === 'rainbow' ? hue(this.t * 0.35 + h.i * 0.12) : dye ? dye[h.i & 1] : tint, fall: -0.55 });
        else if (fx === 'snow') { p.puff(X, y + 0.12, Z, v[0] * 0.45 + tx + rnd(0.9), 0.8 + Math.random() * (1.2 + s * 1.6), v[2] * 0.45 + tz + rnd(0.9), { life: 0.6 + Math.random() * 0.9, size: 0.34 + s * 0.25, grow: 4, a: 0.17 + s * 0.26, c: SNOW, fall: 2 }); if (Math.random() < 0.1 + s * 0.5) p.puff(X, y + 0.1, Z, v[0] * 0.55 + tx * 1.6 + rnd(1.6), 1.6 + Math.random() * 2.8, v[2] * 0.55 + tz * 1.6 + rnd(1.6), { life: 0.7, size: 0.05 + Math.random() * 0.07, a: 1, c: SNOW, fall: 9, drag: 0.5, hard: 1, floor: y, spin: 14 }); }
        else if (fx === 'spray') p.puff(X, y + 0.08, Z, v[0] * 0.5 + tx + rnd(0.8), 0.9 + Math.random() * 1.6, v[2] * 0.5 + tz + rnd(0.8), { life: 0.35 + Math.random() * 0.5, size: 0.2 + s * 0.2, grow: 4.4, a: (0.09 + s * 0.12) * (0.35 + 0.65 * this.night), c: SPRAY, fall: 4 });
        else { const C = fx === 'grass' ? GRASS : fx === 'mud' ? MUD : this.dust, wet = fx === 'mud'; if (!wet || Math.random() < 0.4) p.puff(X, y + 0.12, Z, v[0] * 0.3 + tx + rnd(0.8), 0.6 + Math.random() * 1.1, v[2] * 0.3 + tz + rnd(0.8), { life: 1.1 + Math.random() * 1.3 + deep * 0.4, size: 0.5, grow: 5, a: (0.12 + s * 0.16) * (fx === 'grass' ? 0.5 : 1) * this.night, c: C, fall: -0.12 }); if (Math.random() < (wet ? 0.8 : 0.12 + s * 0.5)) p.puff(X, y + 0.06, Z, v[0] * 0.5 + tx * 2 + rnd(1.6), 1.4 + Math.random() * 2.8, v[2] * 0.5 + tz * 2 + rnd(1.6), { life: 0.7, size: 0.03 + Math.random() * 0.05, a: 1, c: C.map((q) => q * 0.45), fall: 11, drag: 0.4, hard: 1, floor: y, spin: 20 }); }
      }
    }
    if (gl?.tier && k > 0) for (const h of c.wheels) if (!h.front && h.F > 0 && Math.random() < dt * (14 + gl.tier * 16)) { const x = c.pos[0] + h.bx, z = c.pos[2] + h.bz, C = TIER[gl.tier]; p.spark(x + rnd(0.1), h.hit.h + 0.05, z + rnd(0.1), v[0] * 0.5 + rnd(3), 1.2 + Math.random() * 3, v[2] * 0.5 + rnd(3), C); }
    if ((c.scrape ?? 0) > 0.2 && c.touch && sp > 4 && k > 0) for (let q = Math.random() < 0.7 ? 1 + ((c.scrape * 3) | 0) : 0; q > 0; q--) { const t = c.touch; p.spark(t.x + rnd(0.2), t.y + rnd(0.2), t.z + rnd(0.2), v[0] * (0.5 + Math.random() * 0.4) + t.nx * Math.random() * 4 + rnd(1.4), 0.8 + Math.random() * 3, v[2] * (0.5 + Math.random() * 0.4) + t.nz * Math.random() * 4 + rnd(1.4)); }
    sk.flush();
  }
  /** A knock: sparks from steel, dust from the rest. */
  hit(h, c) { const n = Math.min(26, 4 + h.v * 2.4) * this.share, hot = h.kind === 'rail' || h.kind === 'car' || h.kind === 'pole'; for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, r = 1 + Math.random() * h.v * 0.5; if (hot) this.p.spark(h.x, h.y, h.z, c.v[0] * 0.6 + Math.cos(a) * r, 0.8 + Math.random() * 3.4, c.v[2] * 0.6 + Math.sin(a) * r); else if (i % 3 === 0) this.p.puff(h.x, h.y, h.z, c.v[0] * 0.3 + Math.cos(a) * r * 0.6, 0.6 + Math.random(), c.v[2] * 0.3 + Math.sin(a) * r * 0.6, { life: 0.7 + Math.random() * 0.5, size: 0.35, grow: 3.4, a: 0.22, c: this.dust, fall: 0.3 }); } }
  /** What rises from a broken radiator; the worse it is, the darker. at: the car's origin, on the road. */
  smoke(c, at, k) { const z = c.p.zTip - 0.55, x = rnd(0.45), g = 0.62 - 0.45 * k, s = Math.random() * 0.03; this.p.puff(at.x + c.X[0] * x + c.Y[0] * 0.85 + c.Z[0] * z + c.v[0] * s, at.y + c.X[1] * x + c.Y[1] * 0.85 + c.Z[1] * z, at.z + c.X[2] * x + c.Y[2] * 0.85 + c.Z[2] * z + c.v[2] * s, c.v[0] * 0.55 + rnd(0.5), 1.1 + Math.random() * 0.9, c.v[2] * 0.55 + rnd(0.5), { life: 0.8 + Math.random() * 0.8, size: 0.22, grow: 4.6, a: (0.1 + 0.14 * k) * (0.5 + 0.5 * this.night), c: [g, g, g], fall: -0.9 }); }
  /** Coloured paper over the finish line. */
  confetti(x, y, z) { const C = [[0.95, 0.65, 0.02], [0.85, 0.06, 0.05], [0.95, 0.95, 0.95], [0.05, 0.35, 0.8], [0.05, 0.65, 0.3]]; for (let i = 0; i < 130 * this.share; i++) this.p.puff(x + rnd(4), y + 1 + Math.random() * 2, z + rnd(4), rnd(4), 5 + Math.random() * 5, rnd(4), { life: 2.4 + Math.random(), size: 0.06 + Math.random() * 0.05, a: 1, c: C[i % 5], fall: 3.4, drag: 1.3, hard: 1, floor: y + 0.03, spin: 16 }); }
  update(dt) { this.t += dt; this.p.update(dt); }
}
/** A colour of the rainbow, k from 0 round to 1. */
const hue = (k) => [0, 1 / 3, 2 / 3].map((o) => 0.06 + 1.05 * cl(Math.abs((((k + o) % 1) * 6) - 3) - 1, 0, 1));
const GRASS = [0.3, 0.34, 0.16], MUD = [0.2, 0.14, 0.09];
