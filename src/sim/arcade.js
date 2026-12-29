import { SURF } from './surfaces.js';
import { clamp, lerp, smooth } from './rng.js';
const G = 9.81;

/**
 * Arcade driving. Springs, jumps, gears and barriers are those of the simulation; what happens along the ground is not worked out
 * from four tyres but from what the driver wants: either the car grips and goes where it is steered, or it drifts, and then
 * the steering sets the angle of the slide. It never spins round.
 */
export const ARC = {
  power: 1.32, grip: 1.2, air: 0.8, brake: 1.35, shift: 0.45,
  base: 0.5, range: 0.44, most: 1.08, // angle of a slide with the steering straight, what steering adds, and the end of it (radians)
  drain: 0.27, push: 6.2, tiers: [0.9, 2, 3.6], kick: [0.55, 0.95, 1.5],
};
/** Slippery ground is less slippery here, so that every stage can be driven fast. */
export const softMu = (mu) => mu ** 0.6;
const softKind = (k) => k ** 0.7;
/** How well tyre `ty` holds on surface `sf`, measured against firm ground. */
export function kindOf(sf, ty, arc) { const k = sf === SURF.ice ? ty.ice / ty.firm : sf.fx === 'snow' ? ty.snow / ty.firm : sf === SURF.wet && ty.wet ? ty.wet / ty.firm : lerp(1, ty.loose / ty.firm, Math.min(1, sf.loose * 1.4)); return arc ? softKind(k) : k; }
export const muOf = (sf, arc) => (arc ? softMu(sf.mu) : sf.mu);

/** The numbers of a car as the arcade race uses them, for the player and the rivals alike. */
export function arcadeSpec(p) {
  if (p.arc) return p; const W = p.W * ARC.power, cda = p.cda * ARC.air, vTop = Math.cbrt((2 * W * 0.88) / (1.2 * cda)), k = p.vTop / vTop, n = p.ratio.length;
  return { ...p, arc: true, W, cda, vTop, ratio: p.ratio.map((r, i) => r * lerp(n === 1 ? k : 0.94, k, n === 1 ? 1 : i / (n - 1))), gripF: p.gripF * ARC.grip, gripR: p.gripR * ARC.grip, brake: p.brake * ARC.brake, shift: p.shift * ARC.shift };
}

/** What the arcade model remembers about one car. */
export class Glide {
  constructor() { this.nitro = 0.4; this.reset(); }
  reset() { this.on = false; this.D = 0; this.base = 0; this.time = 0; this.tier = 0; this.last = 0; this.kick = 0; this.fire = 0; this.psi = 0; this.hold = 0; this.lift = 0; this.wasThr = 0; this.wasBrk = 0; this.wasHand = 0; this.arm = 0; this.swing = 0; this.events = []; this.wall = 0; this.daze = 0; this.wx = this.wz = 0; }
}

/** Along the ground, one step. Tax: torque at the driven axles, on: wheels that touch. */
export function glide(c, dt, Tax, on) {
  const { p, ctl, v, w, X, Y, Z, wheels } = c, A = (c.glide ??= new Glide()), T = c.world.track;
  // ---- the ground under the car
  let nx = 0, ny = 0, nz = 0, N = 0, mu = 0, loose = 0, roll = 0, off = 0, edge = 99, surf = null; for (const h of wheels) { if (!h.on || h.F <= 0) continue; const n = h.hit.n, sf = h.hit.surf, g = h.front ? p.gripF : p.gripR; nx += n[0]; ny += n[1]; nz += n[2]; N += h.F; mu += muOf(sf, true) * kindOf(sf, p.tyre, true) * g * h.F; loose += sf.loose * h.F; roll += sf.roll * h.F; if (!h.hit.on) off++; edge = Math.min(edge, h.hit.edge); if (h.i === 2 || !surf) surf = sf; c._push(h.bx, h.by, h.bz, n[0] * h.F, n[1] * h.F, n[2] * h.F); }
  if (surf) c.surf = surf; c.edge = edge; c.off = off; const steer = clamp(ctl.steer, -1, 1), thr = c.throttle, brk = ctl.brake, hand = ctl.hand > 0.3, sp3 = c.speed;
  A.kick = Math.max(0, A.kick - dt); const want = ctl.boost && A.nitro > (A.burn ? 0 : 0.1) && !ctl.reverse; if (want && !A.burn) A.events.push({ type: 'boost' }); A.burn = want; if (want) A.nitro = Math.max(0, A.nitro - dt * ARC.drain / (p.tank ?? 1)); A.fire += ((want ? 1 : A.kick > 0 ? 0.85 : 0) - A.fire) * Math.min(1, dt * 9);
  if (on < 2 || N <= 0) { c.slide = 0; for (const h of wheels) turn(c, h, h.w * h.r, dt, 0, 0); if (sp3 > 8) A.nitro = Math.min(1, A.nitro + dt * 0.08);
    // in the air: it falls a little faster than it should and comes round to the way it flies, so that it lands ready to go on
    if (on === 0) c.F[1] -= p.kg * G * 0.45; const q = Math.atan2(v[0], v[2]) - Math.atan2(Z[0], Z[2]), e = q - Math.round(q / 6.2832) * 6.2832, keep = A.on ? 0.3 : 0.06; if (sp3 > 6 && Y[1] > 0.4 && !ctl.reverse && c.vz > -2) { const wy = Math.abs(e) > keep ? clamp((e - Math.sign(e) * keep) * 5, -3, 3) : 0; c.M[1] += clamp((wy - w[1]) / 0.12, -30, 30) * p.Iy;
      const j = T.W(Math.round(c.s + sp3 * 0.45)), way = Math.atan2(T.T[j * 3], T.T[j * 3 + 2]), q2 = way - Math.atan2(v[0], v[2]), er = q2 - Math.round(q2 / 6.2832) * 6.2832; if (on === 0 && Math.abs(er) < 0.9) { const h = Math.hypot(v[0], v[2]) || 1, f = clamp(er * 2 + clamp(c.d / T.hw[j], -1.2, 1.2) * 0.35 + steer * 0.25, -0.75, 0.75) * G * p.kg; c.F[0] += (v[2] / h) * f; c.F[2] -= (v[0] / h) * f; } } return; }
  const nl = 1 / Math.hypot(nx, ny, nz); nx *= nl; ny *= nl; nz *= nl; mu /= N; loose /= N; roll /= N; const mass = p.kg, load = clamp(N / (mass * G), 0.25, 1.7), aMax = G * mu * load;
  let fx = Z[0], fy = Z[1], fz = Z[2]; const dn = fx * nx + fy * ny + fz * nz; fx -= nx * dn; fy -= ny * dn; fz -= nz * dn; const fl = 1 / Math.hypot(fx, fy, fz); fx *= fl; fy *= fl; fz *= fl; const lx = ny * fz - nz * fy, ly = nz * fx - nx * fz, lz = nx * fy - ny * fx; // ahead and to the left, along the ground
  const vl = v[0] * fx + v[1] * fy + v[2] * fz, vs = v[0] * lx + v[1] * ly + v[2] * lz, sp = Math.hypot(vl, vs), yaw = w[0] * Y[0] + w[1] * Y[1] + w[2] * Y[2], psi = sp > 2 && vl > -1 ? -Math.atan2(vs, Math.max(vl, 0.01)) : 0; A.psi = psi; // psi: how far the nose points to the left of the way it goes

  // ---- the road, for the light hand that helps to follow it
  const n = T.n, i = T.W(Math.round(c.s + sp * 0.28)), k = -T.k[i], j = T.W(Math.round(c.s)), way = Math.atan2(T.T[j * 3], T.T[j * 3 + 2]), dir = Math.atan2(v[0], v[2]); let err = way - dir; err -= Math.round(err / 6.2832) * 6.2832; void n; const along = Math.abs(err) < 1.1 && off < 3, room = T.hw[j] - Math.abs(c.d), out = c.d > 0 ? 1 : -1, // out: the near edge is on the right (+)
    need = along ? (k * sp * sp + err * sp * 1.9 + (room < 1.6 ? out * (1.6 - room) * 3 : 0)) / aMax : 0;

  // ---- in and out of the slide
  const into = steer * A.D, press = (hand && !A.wasHand) || (hand && Math.abs(steer) > 0.2 && !A.on), dab = brk > 0.4 && A.wasBrk <= 0.4 && Math.abs(steer) > 0.45 && sp > 13, stab = thr > 0.6 && A.lift > 0.03 && A.lift < 0.26 && Math.abs(steer) > 0.55 && sp > 13; A.lift = thr < 0.35 ? A.lift + dt : thr > 0.6 ? 0 : A.lift; A.wasBrk = brk; A.wasHand = hand; A.arm = Math.abs(steer) > 0.75 && loose > 0.4 && sp > 9 && thr > 0.4 ? A.arm + dt : 0;
  const start = (D, kick = 1) => { A.on = true; A.D = D; A.base = Math.max(A.base, 0.3); A.time = 0; A.tier = 0; A.hold = 0; A.swing = kick; A.events.push({ type: 'slide' }); };
  if (!A.on) { if (sp > 6.5 && vl > 0) { if (press && Math.abs(steer) > 0.15) start(Math.sign(steer)); else if (dab || stab || A.arm > 0.22) start(Math.sign(steer)); else if (Math.abs(psi) > 0.36) start(Math.sign(psi), 0); } }
  else {
    const same = k * A.D > 0.004 ? 1 : 0, B0 = ARC.base * (p.drive === 'fwd' ? 0.84 : p.awd ? 0.94 : 1) * (1 + 0.16 * (p.tail ?? 0)) + loose * 0.1; if (into > 0.12) A.base += (B0 - A.base) * Math.min(1, dt * 5); else if (into > -0.12) A.base -= A.base * dt * (thr > 0.3 ? (same ? 0.35 : 1.5) : 1.1); else A.base -= A.base * dt * 3;
    if (Math.abs(psi) < 0.24 && into < -0.45 && sp > 8) { A.hold += dt; if (A.hold > 0.05) { A.D = -A.D; A.base = B0 * 0.92; A.hold = 0; A.swing = 0.8; A.nitro = Math.min(1, A.nitro + 0.05); A.events.push({ type: 'flick' }); } } else A.hold = 0;
    const small = Math.abs(psi) < 0.13 && A.base < 0.2 && into < 0.2; if (small || sp < 5 || vl < -1) { if (small && A.tier && thr > 0.4) { A.kick = ARC.kick[A.tier - 1]; A.last = A.tier; A.events.push({ type: 'kick', n: A.tier }); } A.on = false; A.time = 0; A.tier = 0; }
  }
  A.swing = Math.max(0, A.swing - dt * 2.2);

  // ---- sideways and turning
  let ax = 0, as = 0, rate; const s = Math.sin(psi), a = Math.abs(s), cp = Math.cos(psi); let Fx = Tax / (p.split > 0.5 ? p.rF : p.rR); const pull = clamp(Fx / mass, -aMax * 0.5, aMax * (p.awd ? 1.05 : 0.92)), burn = A.fire * ARC.push * (p.nitro ?? 1) * smooth(0, 6, sp + 3);
  if (A.on) {
    // the slide: steering sets the angle, the angle sets how tight the bend is
    const lock = clamp(p.lock / 0.72, 0.8, 1.3), aim = clamp(A.D * A.base + steer * ARC.range * lock * (into > 0 ? 1 : 1.12) + A.D * ((hand ? 0.24 : 0) + (brk > 0.3 ? 0.1 : 0) + A.swing * 0.14 - (thr < 0.2 ? 0.05 : 0)), -ARC.most * lock, ARC.most * lock); let f = Math.sign(s) * 1.42 * a ** 0.7 + 0.34 * steer; const follow = (need - f) * 0.4; if (along) f += clamp(follow, -0.34, 0.34) * (Math.sign(need) === A.D || Math.abs(need) < 0.25 ? 1 : 0.4); f = clamp(f, -1.64, 1.64) * (1 + 0.1 * A.fire);
    const lat = f * aMax, u = 1 / Math.max(sp, 3); rate = lat * u + clamp((aim - psi) * lerp(6, 4.6, loose) * (p.snap ?? 1), -3.4, 3.4);
    const drag = aMax * (0.36 * a ** 1.4 * (1 - 0.35 * loose) * (1 - 0.14 * (p.hold ?? 0)) + (thr < 0.2 ? 0.14 : 0) + (hand ? 0.3 : 0) + brk * 0.62 * (p.stop ?? 1)); // along the way it goes
    const go = Math.max(0, pull) * 0.92 * (hand ? 0.35 : 1) + burn - drag; // turned from the way it goes into the axes of the car
    ax = go * cp + lat * s; as = -go * s + lat * cp; A.time += dt; const t0 = A.tier; while (A.tier < 3 && A.time > ARC.tiers[A.tier]) A.tier++; if (A.tier > t0) A.events.push({ type: 'tier', n: A.tier }); A.nitro = Math.min(1, A.nitro + dt * (0.04 + 0.1 * a) * clamp(sp / 24, 0.3, 1.3) * (1 + (room < 1.2 && along ? 0.5 : 0)) * (p.brew ?? 1));
  } else {
    // grip: it goes where it points, as tight as the tyres allow
    const free = Math.abs(vl) / 4.8, r0 = Math.min(free, (aMax * 1.04) / Math.max(sp, 1)), help = along && sp > 9 ? clamp((need - (steer * r0 * sp) / aMax) * 0.2, -0.12, 0.12) * (steer || Math.abs(need) < 0.4 ? 1 : 0.5) : 0; rate = clamp(steer * r0 + (help * aMax) / Math.max(sp, 6), -r0, r0) * (vl < -0.3 ? -1 : 1);
    const kS = lerp(hand ? 4 : 9.5, hand ? 2.6 : 5, loose) * (p.snap ?? 1) + smooth(4, 0, sp) * 14; as = clamp(-vs * kS, -aMax * 1.2, aMax * 1.2); const stop = Math.min(1.25, brk * 1.05 * (p.stop ?? 1) + (hand ? 0.4 : 0)) * aMax; ax = pull + burn * Math.sign(vl || 1) - Math.sign(vl) * Math.min(Math.abs(vl) / dt, stop) - Math.sign(vl) * Math.abs(as) * 0.05;
    if (thr < 0.05 && brk < 0.05 && sp < 0.8) ax -= vl * 9;
  }
  // nose against a barrier: it is turned along the road again
  if (A.wall > 0) { A.wall -= dt; const nose = -(fx * A.wx + fz * A.wz); let q = way - Math.atan2(fx, fz); q -= Math.round(q / 6.2832) * 6.2832; if (nose > 0.03 && Math.abs(q) < 2.4 && !ctl.reverse) { rate = clamp(q * 6, -3.2, 3.2); as += (A.wx * lx + A.wz * lz) * 3; } }
  // after a heavy knock it comes round to the way ahead by itself
  if (A.daze > 0) { A.daze -= dt; let q = way - Math.atan2(fx, fz); q -= Math.round(q / 6.2832) * 6.2832; if (Math.abs(q) > 0.9 && thr > 0.3 && sp < 24) { rate = Math.sign(q) * 3.4; A.on = false; if (vl < 0 || Math.abs(q) > 1.6) as -= clamp(vs * 4, -8, 8); } }
  ax -= Math.sign(vl) * roll * G * (loose > 0.8 ? 0.7 : 0.5) * smooth(0, 2, Math.abs(vl)) * (off > 2 ? 1 : 0.7);
  const F = [fx * ax + lx * as, fy * ax + ly * as, fz * ax + lz * as], arm = p.hcg * 0.62; c._push(-Y[0] * arm, -Y[1] * arm, -Y[2] * arm, F[0] * mass, F[1] * mass, F[2] * mass);
  const twist = clamp((rate - yaw) / lerp(A.on ? 0.085 : 0.095, 0.13, loose), -34, 34) * p.Iy * Math.min(1, on / 3); c.M[0] += Y[0] * twist; c.M[1] += Y[1] * twist; c.M[2] += Y[2] * twist;

  // ---- wheels: only for the eye, the ear and the rev counter
  const st = A.on ? clamp(-psi * 0.95 + steer * 0.16, -0.8, 0.8) : steer * lerp(0.62, 0.13, smooth(4, 34, sp)); c.steer += clamp(st - c.steer, -dt * 9, dt * 9); let slide = 0;
  for (const h of wheels) { const share = c._share(h) > 0, q = h.front ? c.steer : 0, side = vs + yaw * h.z, spin = share && !ctl.reverse ? (A.on ? sp * (1.04 - cp) + thr * (3 + sp * 0.12) - (thr < 0.2 ? sp * 0.12 : 0) : thr * smooth(11, 2, sp) * 5 * (pull > aMax * 0.7 ? 1 : 0.25)) + A.fire * 2 : 0, lock = hand && !h.front ? 0.2 : 1; turn(c, h, vl * lock + spin, dt, vl * Math.cos(q) + side * Math.sin(q), side * Math.cos(q) - vl * Math.sin(q)); if (h.slipV > 2) slide += h.slipV * 0.25; }
  c.slide = slide;
}
/** Lets a wheel run at speed `run` on the ground and tells how much it slips against the road. */
function turn(c, h, run, dt, vl, vs) { h.steer = h.front ? c.steer : 0; const cap = c.gear > 0 && c._share(h) ? (c.p.wMax * 1.01) / c.p.ratio[c.gear - 1] : 300; h.w += (run / h.r - h.w) * Math.min(1, dt * 22); h.w = clamp(h.w, -cap, cap); h.spin += h.w * dt; h.sx = h.sy = h.fx = h.fy = 0; h.slipV = h.F > 0 ? Math.hypot(h.w * h.r - vl, vs) : 0; h.rho = h.slipV / 2.1; }
