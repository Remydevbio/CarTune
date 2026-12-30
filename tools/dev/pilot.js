// A person with slow hands on the arcade driving: decides 20 times a second, sees things 0.1 s late, keys only (left, right, gas, brake, boost; never the hand brake).
import { keyRate } from '../../src/input/keys.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), wrap = (a) => a - Math.round(a / 6.2832) * 6.2832;
export class Pilot {
  /** style: 'drift' slides through every bend, 'grip' does not, 'lift' never touches the brake: it lets the gas go where the others would brake, and so comes into every bend too fast. */
  constructor(car, line, style = 'drift') { this.c = car; this.line = line; this.style = style; this.T = car.world.track; this.hist = []; this.st = 0; this.gas = 0; this.n = 0; }
  /** One step of dt; returns { steer, throttle, brake, hand, boost }. */
  step(dt) {
    const { c, T, line, style, hist } = this, p = c.p; this.n += dt; if (this.n >= 0.05 || !hist.length) { this.n = 0; const t = c.speed > 3 ? 9 : 0, st = this.st;
      const sp = c.speed, W = T.W, g = c.glide, mu = p.gripF * c.mu, A = 9.81 * mu, look = 5 + sp * 0.5, i = T.closed ? W(Math.round(c.s + look)) : Math.min(T.n - 1, Math.round(c.s + look)), oo = clamp(line.off[i] * 0.6, -T.hw[i] + 1.8, T.hw[i] - 1.8), tx = T.P[i * 3] + T.R[i * 3] * oo - c.pos[0], tz = T.P[i * 3 + 2] + T.R[i * 3 + 2] * oo - c.pos[2], e = wrap(Math.atan2(tx, tz) - (sp > 3 ? Math.atan2(c.v[0], c.v[2]) : Math.atan2(c.Z[0], c.Z[2]))), kap = (2 * Math.sin(clamp(e, -1.4, 1.4))) / Math.hypot(tx, tz), need = (kap * sp * sp) / A;
      const hold = style === 'drift' ? 1.1 : 0.98; let kmax = 0, bend = 0; for (let m = 3; m < (sp * sp) / 9 + 14; m += 3) { const q = T.closed ? W(Math.round(c.s + m)) : Math.min(T.n - 1, Math.round(c.s + m)), kk = Math.abs(line.k[q]); if (kk < 1e-3) continue; const v = Math.sqrt((A * hold) / kk), b = Math.sqrt(v * v + 2 * A * 0.75 * Math.max(0, m - 5)); kmax = Math.max(kmax, sp / b); if (m < 6 + sp * 0.45 && kk > 1 / 75) bend = -Math.sign(line.k[q]); }
      // it steers for the line; a slide turns by itself, so then it asks for less. The drift style throws the car into the bend with a tap on the brake
      const cmd = { l: 0, gas: 1, brake: 0, hand: 0, boost: 0 }, ang = -c.beta, turn = g?.on ? 0.3 : 0, x = need * (1 - turn * 0.5) + clamp((kap * sp - c.yaw) * 0.3, -0.4, 0.4) - turn * clamp(ang * 1.6, -1, 1) * (Math.abs(ang) > 0.55 ? 1.5 : 0.5); cmd.l = x > 0.22 ? 1 : x < -0.22 ? -1 : 0; if (sp < 9) cmd.l = Math.abs(e) > 0.15 ? Math.sign(e) : 0; if (kmax > 1) { cmd.gas = 0; if (kmax > 1.05 && style !== 'lift') cmd.brake = 1; } this.tap = Math.max(0, (this.tap ?? 0) - 0.05);
      if (style === 'drift' && bend && !g?.on && Math.abs(need) > 0.4 && Math.sign(need) === bend && sp > 13 && kmax > 0.8 && this.tap <= 0) this.tap = 1.2; if (this.tap > 1.05) { cmd.brake = 1; cmd.l = bend || cmd.l; } if (Math.abs(ang) > 0.8) cmd.gas = 0;
      if (c.speed < 9 && t > 3) { cmd.brake = 0; cmd.hand = 0; cmd.gas = 1; } if (g && g.nitro > (style === 'drift' ? 0.35 : 0.2) && kmax < 0.75 && Math.abs(need) < 0.4 && sp > 8) cmd.boost = 1; else if (g?.burn && g.nitro > 0.03 && kmax < 0.85) cmd.boost = 1; hist.push(cmd); if (hist.length > 3) hist.shift();
    }
    const h = hist[0], rate = keyRate(h.l, this.st); this.st += clamp(h.l - this.st, -rate * dt, rate * dt); this.gas += clamp(h.gas - this.gas, -12 * dt, 7 * dt); return { steer: this.st, throttle: this.gas, brake: h.brake, hand: h.hand, boost: !!h.boost };
  }
}
/** Lets it drive in the running game: await (await import('/tools/dev/pilot.js')).take(app) */
export function take(app, style = 'drift') { const me = app.game.race.me, p = new Pilot(me.car, app.game.race.line, style), was = app.input.poll.bind(app.input); app.input.poll = (dt, v) => { was(dt, v); if (app.game.race?.me !== me) { app.input.poll = was; return; } Object.assign(app.input.ctl, p.step(Math.max(0.001, Math.min(0.1, dt)))); }; return p; }
