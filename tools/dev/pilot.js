// A person with slow hands on the arcade driving: decides 20 times a second, sees things 0.1 s late, keys only (left, right, gas, brake, hand, boost).
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), wrap = (a) => a - Math.round(a / 6.2832) * 6.2832;
export class Pilot {
  /** style: 'drift' slides through every bend, 'grip' does not. */
  constructor(car, line, style = 'drift') { this.c = car; this.line = line; this.style = style; this.T = car.world.track; this.hist = []; this.st = 0; this.gas = 0; this.n = 0; }
  /** One step of dt; returns { steer, throttle, brake, hand, boost }. */
  step(dt) {
    const { c, T, line, style, hist } = this, p = c.p; this.n += dt; if (this.n >= 0.05 || !hist.length) { this.n = 0; const t = c.speed > 3 ? 9 : 0, st = this.st;
      const sp = c.speed, W = T.W, g = c.glide, mu = p.gripF * c.mu, A = 9.81 * mu, look = 5 + sp * 0.5, i = T.closed ? W(Math.round(c.s + look)) : Math.min(T.n - 1, Math.round(c.s + look)), oo = clamp(line.off[i] * 0.6, -T.hw[i] + 1.8, T.hw[i] - 1.8), tx = T.P[i * 3] + T.R[i * 3] * oo - c.pos[0], tz = T.P[i * 3 + 2] + T.R[i * 3 + 2] * oo - c.pos[2], e = wrap(Math.atan2(tx, tz) - (sp > 3 ? Math.atan2(c.v[0], c.v[2]) : Math.atan2(c.Z[0], c.Z[2]))), kap = (2 * Math.sin(clamp(e, -1.4, 1.4))) / Math.hypot(tx, tz), need = (kap * sp * sp) / A;
      const hold = style === 'drift' ? 1.22 : 0.98; let kmax = 0, bend = 0; for (let m = 3; m < (sp * sp) / 9 + 14; m += 3) { const q = T.closed ? W(Math.round(c.s + m)) : Math.min(T.n - 1, Math.round(c.s + m)), kk = Math.abs(line.k[q]); if (kk < 1e-3) continue; const v = Math.sqrt((A * hold) / kk), b = Math.sqrt(v * v + 2 * A * 0.75 * Math.max(0, m - 5)); kmax = Math.max(kmax, sp / b); if (m < 6 + sp * 0.45 && kk > 1 / 75) bend = -Math.sign(line.k[q]); }
      const cmd = { l: 0, gas: 1, brake: 0, hand: 0, boost: 0 }, ab = Math.abs(c.beta); if (g?.on) { const x = need * 1.05 - (Math.sign(-c.beta) * 1.42 * Math.sin(ab) ** 0.7) ; cmd.l = x > 0.16 ? 1 : x < -0.16 ? -1 : 0; if (kmax > 1.02) cmd.gas = 0; if (kmax > 1.12) cmd.brake = 0.8; } else { const x = need + clamp((kap * sp - c.yaw) * 0.3, -0.4, 0.4); cmd.l = x > 0.22 ? 1 : x < -0.22 ? -1 : 0; if (kmax > 1) { cmd.gas = 0; if (kmax > 1.05) cmd.brake = 1; } if (style === 'drift' && bend && Math.abs(need) > 0.45 && sp > 10 && kmax < 1.25) { cmd.hand = 1; cmd.l = bend; } }
      if (c.speed < 9 && t > 3) { cmd.brake = 0; cmd.hand = 0; cmd.gas = 1; } if (g && g.nitro > (style === 'drift' ? 0.35 : 0.2) && kmax < 0.75 && Math.abs(need) < 0.4 && sp > 8) cmd.boost = 1; else if (g?.burn && g.nitro > 0.03 && kmax < 0.85) cmd.boost = 1; hist.push(cmd); if (hist.length > 3) hist.shift();
    }
    const h = hist[0], rate = h.l ? (h.l * this.st < 0 ? 12 : 7.5) : 9; this.st += clamp(h.l - this.st, -rate * dt, rate * dt); this.gas += clamp(h.gas - this.gas, -12 * dt, 7 * dt); return { steer: this.st, throttle: this.gas, brake: h.brake, hand: h.hand, boost: !!h.boost };
  }
}
/** Lets it drive in the running game: await (await import('/tools/dev/pilot.js')).take(app) */
export function take(app, style = 'drift') { const me = app.game.race.me, p = new Pilot(me.car, app.game.race.line, style), was = app.input.poll.bind(app.input); app.input.poll = (dt, v) => { was(dt, v); if (app.game.race?.me !== me) { app.input.poll = was; return; } Object.assign(app.input.ctl, p.step(Math.max(0.001, Math.min(0.1, dt)))); }; return p; }
