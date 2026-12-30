import { SURF } from './surfaces.js';
import { clamp, lerp, smooth } from './rng.js';
const G = 9.81;

/**
 * Arcade driving. Springs, jumps, gears and barriers are those of the simulation. Along the ground the car has two axles instead of
 * four tyres: the front one pulls the nose to where it is steered, the rear one holds the tail. Gas, brake, a lifted foot and a sharp
 * turn take hold away from the tail, so a slide starts, grows and ends with steering and pedals alone. The angle is where the two
 * axles balance: more steering or more gas opens it, less closes it. Arcade is what is missing: no spins, and little speed is lost.
 */
export const ARC = {
  power: 1.32, grip: 1.2, air: 0.8, brake: 1.35, shift: 0.45,
  tail: 1.16, loosen: 0.5, open: 1.7, most: 1, // hold of the tail against the nose, what gas and brake take away, how fast the angle gets harder to widen, and its end (radians)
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
  reset() { this.on = false; this.D = 0; this.time = 0; this.tier = 0; this.last = 0; this.kick = 0; this.fire = 0; this.psi = 0; this.slack = 0; this.toss = 0; this.wasThr = 0; this.wasBrk = 0; this.big = 0; this.small = 0; this.bend = 0; this.events = []; this.wall = 0; this.daze = 0; this.wx = this.wz = 0; }
}

/** Along the ground, one step. Tax: torque at the driven axles, on: wheels that touch. */
export function glide(c, dt, Tax, on) {
  const { p, ctl, v, w, X, Y, Z, wheels } = c, A = (c.glide ??= new Glide()), T = c.world.track;
  // ---- the ground under the car
  let nx = 0, ny = 0, nz = 0, N = 0, mu = 0, loose = 0, roll = 0, off = 0, edge = 99, surf = null; for (const h of wheels) { if (!h.on || h.F <= 0) continue; const n = h.hit.n, sf = h.hit.surf, g = h.front ? p.gripF : p.gripR; nx += n[0]; ny += n[1]; nz += n[2]; N += h.F; mu += muOf(sf, true) * kindOf(sf, p.tyre, true) * g * h.F; loose += sf.loose * h.F; roll += sf.roll * h.F; if (!h.hit.on) off++; edge = Math.min(edge, h.hit.edge); if (h.i === 2 || !surf) surf = sf; c._push(h.bx, h.by, h.bz, n[0] * h.F, n[1] * h.F, n[2] * h.F); }
  if (surf) c.surf = surf; c.edge = edge; c.off = off; const D = c.dmg, steer = clamp(ctl.steer + (D ? D.pull * smooth(3, 12, c.speed) : 0), -1, 1), thr = c.throttle, brk = ctl.brake, hand = ctl.hand > 0.3, sp3 = c.speed;
  A.kick = Math.max(0, A.kick - dt); const want = ctl.boost && A.nitro > (A.burn ? 0 : 0.1) && !ctl.reverse; if (want && !A.burn) A.events.push({ type: 'boost' }); A.burn = want; if (want) A.nitro = Math.max(0, A.nitro - dt * ARC.drain / (p.tank ?? 1)); A.fire += ((want ? 1 : A.kick > 0 ? 0.85 : 0) - A.fire) * Math.min(1, dt * 9);
  if (on < 2 || N <= 0) { c.slide = 0; for (const h of wheels) turn(c, h, h.w * h.r, dt, 0, 0); if (sp3 > 8) A.nitro = Math.min(1, A.nitro + dt * 0.08);
    // in the air: it falls a little faster than it should and comes round to the way it flies, so that it lands ready to go on
    if (on === 0) c.F[1] -= p.kg * G * 0.45; const q = Math.atan2(v[0], v[2]) - Math.atan2(Z[0], Z[2]), e = q - Math.round(q / 6.2832) * 6.2832, keep = A.on ? 0.3 : 0.06; if (sp3 > 6 && Y[1] > 0.4 && !ctl.reverse && c.vz > -2) { const wy = Math.abs(e) > keep ? clamp((e - Math.sign(e) * keep) * 5, -3, 3) : 0; c.M[1] += clamp((wy - w[1]) / 0.12, -30, 30) * p.Iy;
      const j = T.W(Math.round(c.s + sp3 * 0.45)), way = Math.atan2(T.T[j * 3], T.T[j * 3 + 2]), q2 = way - Math.atan2(v[0], v[2]), er = q2 - Math.round(q2 / 6.2832) * 6.2832; if (on === 0 && Math.abs(er) < 0.9) { const h = Math.hypot(v[0], v[2]) || 1, f = clamp(er * 2 + clamp(c.d / T.hw[j], -1.2, 1.2) * 0.35 + steer * 0.25, -0.75, 0.75) * G * p.kg; c.F[0] += (v[2] / h) * f; c.F[2] -= (v[0] / h) * f; } } return; }
  const nl = 1 / Math.hypot(nx, ny, nz); nx *= nl; ny *= nl; nz *= nl; mu *= (D ? D.grip : 1) / N; loose /= N; roll /= N; const mass = p.kg, load = clamp(N / (mass * G), 0.25, 1.7), aMax = G * mu * load;
  let fx = Z[0], fy = Z[1], fz = Z[2]; const dn = fx * nx + fy * ny + fz * nz; fx -= nx * dn; fy -= ny * dn; fz -= nz * dn; const fl = 1 / Math.hypot(fx, fy, fz); fx *= fl; fy *= fl; fz *= fl; const lx = ny * fz - nz * fy, ly = nz * fx - nx * fz, lz = nx * fy - ny * fx; // ahead and to the left, along the ground
  const vl = v[0] * fx + v[1] * fy + v[2] * fz, vs = v[0] * lx + v[1] * ly + v[2] * lz, sp = Math.hypot(vl, vs), yaw = w[0] * Y[0] + w[1] * Y[1] + w[2] * Y[2], psi = sp > 2 && vl > -1 ? -Math.atan2(vs, Math.max(vl, 0.01)) : 0; A.psi = psi; // psi: how far the nose points to the left of the way it goes

  // ---- the road, for the light hand that helps to follow it
  const n = T.n, i = T.W(Math.round(c.s + sp * 0.28)), k = -T.k[i], j = T.W(Math.round(c.s)), way = Math.atan2(T.T[j * 3], T.T[j * 3 + 2]), dir = Math.atan2(v[0], v[2]); let err = way - dir; err -= Math.round(err / 6.2832) * 6.2832; void n; const along = Math.abs(err) < 1.1 && off < 3, room = T.hw[j] - Math.abs(c.d), out = c.d > 0 ? 1 : -1, // out: the near edge is on the right (+)
    need = along ? (k * sp * sp + err * sp * 1.9 + (room < 1.6 ? out * (1.6 - room) * 3 : 0)) / aMax : 0;

  // ---- how much hold the tail has left
  const turnIn = Math.abs(steer), sharp = smooth(0.5, 0.95, turnIn), tail = vs - yaw * p.b, ar = Math.atan2(tail, Math.max(Math.abs(vl), 3)), aa = Math.abs(ar), slid = smooth(0.12, 0.3, aa), quick = smooth(3.5, 8, sp) * (vl > 0 ? 1 : 0);
  if (brk > 0.35 && A.wasBrk <= 0.35 && turnIn > 0.3) A.toss = 1; else if (thr < 0.3 && A.wasThr > 0.55 && turnIn > 0.45 && !A.on) A.toss = Math.max(A.toss, 0.75); A.wasBrk = brk; A.wasThr = thr < A.wasThr ? Math.max(thr, A.wasThr - dt * 3) : thr; A.toss = Math.max(0, A.toss - dt * (brk > 0.35 ? 0.5 : 1.9));
  const own = p.drive === 'fwd' ? 0.74 : p.awd ? 0.9 : 1, gone = Math.max(thr * own * Math.max(sharp, 0.92 * slid), A.toss * 1.5, brk * 0.8 * Math.max(sharp, slid), hand ? 1.25 : 0) + loose * 0.22 * (thr > 0.2 || slid > 0.5 ? 1 : 0); A.slack += (gone - A.slack) * Math.min(1, dt * (gone > A.slack ? 11 : 4.5));
  const peak = lerp(0.13, 0.2, loose), hold = ARC.tail * (1 - ARC.loosen * A.slack) * (1 - 0.12 * (p.tail ?? 0)), x = aa / peak, open = x < 1 ? x * (1.5 - 0.5 * x * x) : 1 + ARC.open * Math.max(0, aa - 0.3) + 7 * Math.max(0, aa - ARC.most), back = -Math.sign(ar) * hold * open, nose = steer * (1 + 0.1 * A.fire); // sideways push of the two axles, 1 = all the tyres have; left is +

  // ---- a slide is whatever the car does beyond a small angle: it is counted, not commanded
  const wide = Math.abs(psi); if (sp > 7 && vl > 0 && wide > 0.2) A.big += dt; else A.big = 0; if (wide < 0.12 || sp < 5 || vl < 0) A.small += dt; else A.small = 0;
  if (!A.on) { if (A.big > 0.1) { A.on = true; A.D = Math.sign(psi); A.time = 0; A.tier = 0; A.events.push({ type: 'slide' }); } }
  else if (A.big > 0.02 && Math.sign(psi) !== A.D) { A.D = -A.D; A.nitro = Math.min(1, A.nitro + 0.05); A.events.push({ type: 'flick' }); }
  else if (A.small > 0.24) { if (A.tier && thr > 0.3 && sp > 5) { A.kick = ARC.kick[A.tier - 1]; A.last = A.tier; A.events.push({ type: 'kick', n: A.tier }); } A.on = false; A.time = 0; A.tier = 0; }
  if (A.on) { A.time += dt * clamp(wide / 0.45, 0.5, 1.4) * smooth(5, 12, sp); const t0 = A.tier; while (A.tier < 3 && A.time > ARC.tiers[A.tier]) A.tier++; if (A.tier > t0) A.events.push({ type: 'tier', n: A.tier }); A.nitro = Math.min(1, A.nitro + dt * (0.04 + 0.1 * Math.sin(Math.min(wide, 1.2))) * clamp(sp / 24, 0.3, 1.3) * (1 + (room < 1.2 && along ? 0.5 : 0)) * (p.brew ?? 1)); }

  // ---- sideways and turning
  const s = Math.sin(psi), cp = Math.cos(psi), Fx = Tax / (p.split > 0.5 ? p.rF : p.rR), pull = clamp(Fx / mass, -aMax * 0.5, aMax * (p.awd ? 1.05 : 0.92)), burn = A.fire * ARC.push * (p.nitro ?? 1) * smooth(0, 6, sp + 3), share = p.front ?? 0.5;
  // sliding or at speed: the two axles. `side` is the push across the way it goes, `go` the push along it
  const lat = (nose * share + back * (1 - share)) * aMax; let side = lat * cp + Math.max(0, pull) * s * 0.9 + burn * s * 0.5; if (along) side += clamp((need * aMax - side) * 0.35, -1, 1) * aMax * lerp(0.12, 0.2, slid) * (steer || Math.abs(need) < 0.4 ? 1 : 0.5);
  const go = pull * (pull > 0 ? cp * 0.96 : 1) * (hand ? 0.35 : 1) + burn - 0.42 * (1 - 0.14 * (p.hold ?? 0)) * (1 - 0.3 * loose) * Math.abs(lat * s) - (brk * (1.05 - 0.35 * slid) * (p.stop ?? 1) + (hand ? 0.32 : 0)) * aMax;
  const path = side / Math.max(sp, 3), over = Math.max(0, wide - 1.12) * Math.sign(psi), turnQ = ((nose - back) * 2.5 * aMax * (p.snap ?? 1)) / p.wb - (yaw - path) * lerp(9, 3.1, Math.max(slid, Math.min(1, A.toss * 1.4))) - over * 60;
  // walking pace: it goes where it points
  const free = Math.abs(vl) / 4.8, r0 = Math.min(free, (aMax * 1.04) / Math.max(sp, 1)); let rate = steer * r0 * (vl < -0.3 ? -1 : 1), way0 = 1 - quick; const kS = lerp(9.5, 5, loose) + smooth(4, 0, sp) * 14, as0 = clamp(-vs * kS, -aMax * 1.2, aMax * 1.2), stop = Math.min(1.25, brk * 1.05 * (p.stop ?? 1) + (hand ? 0.4 : 0)) * aMax; let ax0 = pull + burn * Math.sign(vl || 1) - Math.sign(vl) * Math.min(Math.abs(vl) / dt, stop) - Math.sign(vl) * Math.abs(as0) * 0.05; if (thr < 0.05 && brk < 0.05 && sp < 0.8) ax0 -= vl * 9;
  let ax = lerp(ax0, go * cp + side * s, quick), as = lerp(as0, -go * s + side * cp, quick);
  // nose against a barrier: it is turned along the road again
  if (A.wall > 0) { A.wall -= dt; const nose = -(fx * A.wx + fz * A.wz); let q = way - Math.atan2(fx, fz); q -= Math.round(q / 6.2832) * 6.2832; if (nose > 0.03 && Math.abs(q) < 2.4 && !ctl.reverse) { rate = clamp(q * 6, -3.2, 3.2); way0 = 1; as += (A.wx * lx + A.wz * lz) * 3; } }
  // after a heavy knock it comes round to the way ahead by itself
  if (A.daze > 0) { A.daze -= dt; let q = way - Math.atan2(fx, fz); q -= Math.round(q / 6.2832) * 6.2832; if (Math.abs(q) > 0.9 && thr > 0.3 && sp < 24) { rate = Math.sign(q) * 3.4; way0 = 1; A.on = false; if (vl < 0 || Math.abs(q) > 1.6) as -= clamp(vs * 4, -8, 8); } }
  ax -= Math.sign(vl) * roll * G * (loose > 0.8 ? 0.7 : 0.5) * smooth(0, 2, Math.abs(vl)) * (off > 2 ? 1 : 0.7);
  const F = [fx * ax + lx * as, fy * ax + ly * as, fz * ax + lz * as], arm = p.hcg * 0.62; c._push(-Y[0] * arm, -Y[1] * arm, -Y[2] * arm, F[0] * mass, F[1] * mass, F[2] * mass);
  const twist = clamp(lerp(turnQ, (rate - yaw) / lerp(0.095, 0.13, loose), way0), -34, 34) * p.Iy * Math.min(1, on / 3); c.M[0] += Y[0] * twist; c.M[1] += Y[1] * twist; c.M[2] += Y[2] * twist;

  // ---- wheels: only for the eye, the ear and the rev counter
  const st = lerp(steer * lerp(0.62, 0.13, smooth(4, 34, sp)), clamp(-psi * 0.95 + steer * 0.24, -0.8, 0.8), slid * quick); c.steer += clamp(st - c.steer, -dt * 9, dt * 9); let slide = 0;
  for (const h of wheels) { const driven = c._share(h) > 0, q = h.front ? c.steer : 0, side = vs + yaw * h.z, spin = driven && !ctl.reverse ? (slid > 0.5 && quick > 0.5 ? sp * (1.04 - cp) + thr * (3 + sp * 0.12) - (thr < 0.2 ? sp * 0.12 : 0) : thr * smooth(11, 2, sp) * 5 * (pull > aMax * 0.7 ? 1 : 0.25)) + A.fire * 2 : 0, lock = hand && !h.front ? 0.2 : 1; turn(c, h, vl * lock + spin, dt, vl * Math.cos(q) + side * Math.sin(q), side * Math.cos(q) - vl * Math.sin(q)); if (h.slipV > 2) slide += h.slipV * 0.25; }
  c.slide = slide;
}
/** Lets a wheel run at speed `run` on the ground and tells how much it slips against the road. */
function turn(c, h, run, dt, vl, vs) { h.steer = h.front ? c.steer : 0; const cap = c.gear > 0 && c._share(h) ? (c.p.wMax * 1.01) / c.p.ratio[c.gear - 1] : 300; h.w += (run / h.r - h.w) * Math.min(1, dt * 22); h.w = clamp(h.w, -cap, cap); h.spin += h.w * dt; h.sx = h.sy = h.fx = h.fy = 0; h.slipV = h.F > 0 ? Math.hypot(h.w * h.r - vl, vs) : 0; h.rho = h.slipV / 2.1; }
