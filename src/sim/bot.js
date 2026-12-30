import { clamp, lerp, smooth, rng } from './rng.js';
import { speeds } from './line.js';
import { AIDS } from './car.js';

/** Drives a car along the racing line with the same controls a player has. skill 0..1. */
export class Bot {
  constructor(car, line, skill = 0.8, seed = 1) { this.car = car; this.line = line; this.skill = skill; this.r = rng(seed * 7919 + 13); car.aids = { ...AIDS.relaxed, tc: 0.95, sharp: true, calm: 1.1, damp: 4 }; car.raw = true; this.pace = lerp(0.7, 0.9, skill); this.plan = speeds(car.world.track, line, car.p, this.pace); this.side = 0; this.want = 0; this.lane = (this.r() - 0.5) * 0.7; this.mood = this.r() * 10; this.stuck = 0; this.back = 0; this.push = 1; this.show = false; this.toss = 0; }
  /** others: cars nearby; t: race time. */
  drive(dt, others, t) {
    const c = this.car, { track } = c.world, ctl = c.ctl, sp = c.speed, n = track.n, W = track.W; ctl.shift = 0; ctl.hand = 0;
    if (this.back > 0) { this.back -= dt; ctl.reverse = true; ctl.throttle = 0.7; ctl.brake = 0; const f = track.at(c.s), a = angle(c.Z, f.T); ctl.steer = clamp(a * 1.6, -1, 1); if (this.back <= 0) { ctl.reverse = false; this.stuck = 0; } return; }
    // room for others: move over for the one ahead, leave space beside
    let want = 0, slow = 1; for (const o of others) { if (o === c) continue; const ds = track.ahead(c.s, o.s ?? 0), dd = o.d - c.d; if (ds > -4 && ds < 7 + sp * 0.55 && Math.abs(dd) < 3.6) { const closing = c.vz - o.speed; if (ds > 3.5) { if (closing > -1) { const hw = track.hw[W(Math.round(o.s))], roomR = hw - o.d, roomL = hw + o.d, sideWay = this.passing ? this.passing : roomR > roomL ? 1 : -1; this.passing = sideWay; want += sideWay * 2.6 * smooth(7 + sp * 0.55, 6, ds); if (Math.abs(dd) < 1.7 && ds < 6 + closing * 0.8) slow = Math.min(slow, clamp((o.speed + (ds - 5) * 0.8) / Math.max(5, sp), 0.3, 1)); } } else want -= Math.sign(dd || 1) * clamp(2.4 - Math.abs(dd), 0, 2) * 1.3; } } if (!want) this.passing = 0;
    this.side += clamp(want - this.side, -3.2 * dt, 3.2 * dt); const wob = Math.sin(t * 0.37 + this.mood) * 0.28 * (1.2 - this.skill), look = Bot.K[0] + sp * Bot.K[1], s1 = c.s + look, i1 = track.closed ? W(Math.round(s1)) : Math.min(n - 1, Math.round(s1)), over = track.closed ? 0 : Math.max(0, s1 - (n - 1)), hw = track.hw[i1] - 1.25, off = clamp(this.line.off[i1] + this.side + (this.lane * 0.6 + wob) * (1 - Math.min(1, Math.abs(this.line.k[i1]) * 40)), -hw, hw);
    const R = track.R, P = track.P, T = track.T, tx = P[i1 * 3] + R[i1 * 3] * off + T[i1 * 3] * over - c.pos[0], tz = P[i1 * 3 + 2] + R[i1 * 3 + 2] * off + T[i1 * 3 + 2] * over - c.pos[2], dir = sp > 3 ? Math.atan2(c.v[0], c.v[2]) : Math.atan2(c.Z[0], c.Z[2]); let e = Math.atan2(tx, tz) - dir; e -= Math.round(e / (2 * Math.PI)) * 2 * Math.PI; const dist = Math.hypot(tx, tz), kap = (2 * Math.sin(clamp(e, -1.5, 1.5))) / dist, i0 = track.closed ? W(Math.round(c.s)) : clamp(Math.round(c.s), 0, n - 1);
    const mu = c.mu * 0.95, need = (kap * sp * sp) / (9.81 * mu); let st = need * 0.62 + need * Math.abs(need) * 0.3; if (sp < 9) st = lerp(clamp(e * 2.2, -1, 1), st, smooth(4, 9, sp)); st += clamp((kap * sp - c.yaw) * Bot.K[2] * smooth(5, 13, sp), -0.6, 0.6); if (c.beta * st > 0 && Math.abs(c.beta) > 0.25) st *= 0.5; ctl.steer = clamp(st, -1, 1);
    // speed: look a little ahead, brake when too fast
    const j = track.closed ? W(i0 + Math.round(2 + sp * 0.06)) : Math.min(n - 1, i0 + Math.round(2 + sp * 0.06)); let v = this.plan.v[j] * this.push * slow; const wide = Math.abs(c.d) - track.hw[i0] + 0.6; if (wide > 0) v *= 0.93; const dv = v - sp, tight = Math.min(1, Math.abs(need)); if (dv > 0) { ctl.brake = 0; ctl.throttle = clamp(dv * 0.7 + 0.12, 0, 1) * (1 - 0.35 * Math.max(0, tight - 0.7) / 0.3) * (1 - Bot.K[3] * smooth(0.14, 0.45, Math.abs(c.beta))); } else { ctl.throttle = dv > -0.6 ? 0.1 : 0; ctl.brake = clamp((-dv - 0.5) * 0.4, 0, 1) * (1 - tight * 0.4); }
    if (this.show && c.glide) this._slide(dt, need, sp, i0);
    if (sp < 1.2 && t > 2 && c.onG) { this.stuck += dt; if (this.stuck > 1.6) { this.back = 1.3; } } else this.stuck = Math.max(0, this.stuck - dt * 2);
  }
  /** Drift events: a dab on the brake throws the car into the bend, then it steers against the slide with the gas on until the bend opens. */
  _slide(dt, need, sp, i0) {
    const c = this.car, { track } = c.world, ctl = c.ctl, G = c.glide, k = this.line.k, at = (m) => k[track.closed ? track.W(i0 + Math.round(m)) : Math.min(track.n - 1, i0 + Math.round(m))], near = at(3 + sp * 0.12), bend = Math.abs(near) > 1 / 110 ? -Math.sign(near) : 0, on = Math.abs(at(4 + sp * 0.5)) > 1 / 150 || Math.abs(near) > 1 / 90, wide = Math.abs(c.beta), room = track.hw[i0] - Math.abs(c.d); this.toss -= dt;
    const fast = sp / Math.max(4, this.plan.v[i0] * this.push), outside = bend * c.d > track.hw[i0] - 2.6;
    if (!G.on || wide < 0.3) { if (this.toss <= 0 && bend && sp > 12 && on && !outside && fast < Bot.S[0] && room > 1.2 && need * bend > 0.2) this.toss = 0.75; if (this.toss > 0 && bend) { ctl.steer = bend; const dab = this.toss > 0.55; ctl.brake = dab ? 1 : 0; ctl.throttle = dab || fast > 1.1 ? 0 : 1; } }
    else if (bend && G.D === bend && on && !(outside && fast > 0.9)) { this.toss = 0.3; ctl.steer = -bend * clamp(0.42 - (Math.abs(need) - Bot.S[1]) * 0.5, 0.14, 0.62); ctl.throttle = fast > Bot.S[2] ? 0.38 : 1; ctl.brake = 0; }
  }
}
function angle(Z, T) { let e = Math.atan2(T[0], T[2]) - Math.atan2(Z[0], Z[2]); e -= Math.round(e / (2 * Math.PI)) * 2 * Math.PI; return -e; }
/** Hand of the driver: metres looked ahead when standing, seconds more with speed, how firmly a wobble is caught, how much throttle a slide costs. */
Bot.K = [5, 0.43, 1, 0.8];
/** Sliding for show: how much too fast a bend may be for it, how much turning a bend may ask for before the hands give way, and from which speed the gas goes back. */
Bot.S = [1.05, 0.5, 0.8];
