import { clamp, smooth } from './rng.js';
/** Points for sliding: angle and speed count, long chains and changes of direction multiply, barriers and grass end it. */
export class DriftScore {
  constructor(arc = false) { this.arc = arc; this.total = 0; this.best = 0; this.reset(); }
  reset() { this.pts = 0; this.mul = 1; this.time = 0; this.rest = 0; this.dir = 0; this.on = false; this.angle = 0; this.lost = 0; this.near = 0; this.kiss = 0; }
  /** edge: metres between the tail and the barrier or the end of the tarmac (null: none near). Returns null or an event. */
  step(dt, c, edge) {
    const ab = Math.abs(c.beta), sp = c.speed, hard = this.arc ? 6.5 : 3.6, ok = c.onG >= 2 && c.off < 3 && (this.arc && c.glide ? c.glide.on && ab > 0.1 : ab > 0.17) && ab < 1.95 && sp > 6.5; this.angle = ab; if (this.lost > 0) this.lost -= dt; let ev = null; const bump = c.bumped ?? 0; c.bumped = 0;
    if (this.pts > 0 && c.off > 3 && bump <= hard) { const p = Math.round(this.pts); if (p > 60) { this.total += p; this.best = Math.max(this.best, p); ev = { type: 'bank', pts: p, mul: 1 }; } this.reset(); this.held = 1; this.lost = 0.8; return ev; } // running wide costs the multiplier, a hit costs everything
    if (this.arc && this.pts > 0 && bump > hard && bump < 13) { const was = this.mul; this.mul = Math.max(1, 1 + (this.mul - 1) * 0.4); if (was - this.mul > 0.2) { this.held = 1; this.time = 0; return { type: 'knock', mul: this.mul }; } }
    else if (this.pts > 0 && bump > hard) { ev = { type: 'lost', pts: Math.round(this.pts * this.mul) }; this.reset(); this.lost = 0.8; return ev; }
    const k = this.arc ? c.glide?.trick : null; if (k && !k.fail && c.off < 3) { if (this.pts > 0) this.rest = 0; if (k.ride > 0) this.pts += sp * 1.5 * dt; return ev; } // a trick keeps the chain open, going backwards counts like a wide slide
    if (ok && this.lost <= 0) {
      const d = Math.sign(c.beta); this.near = edge != null && edge < 1.3 ? smooth(1.3, 0.25, edge) : 0; const gain = sp * (this.arc ? 0.5 + 1.8 * smooth(0.12, 0.7, ab) : 0.35 + 1.5 * smooth(0.17, 0.8, ab)) * (1 + this.near) * 1.15; this.pts += gain * dt; this.time += dt; this.rest = 0; if (this.dir && d !== this.dir && this.time > 0.4) { this.mul = Math.min(8, this.mul + 0.5); ev = { type: 'switch', mul: this.mul }; } this.dir = d; this.on = true; if (this.near > 0.45) { this.kiss += dt; if (this.kiss > 0.22 && this.kiss < 9) { this.kiss = 9; this.mul = Math.min(8, this.mul + 0.25); ev = { type: 'kiss', mul: this.mul }; } } else if (this.near < 0.1) this.kiss = 0; const m = 1 + Math.floor(this.time / 2.2) * 0.25; if (m > this.held) { this.mul = Math.min(8, this.mul + 0.25); } this.held = Math.max(this.held ?? 1, m);
    } else if (this.pts > 0) { this.on = false; this.near = 0; this.rest += dt; if (this.rest > (this.arc ? 2.3 : 1.1)) { const p = Math.round(this.pts * this.mul); if (p > 60) { this.total += p; this.best = Math.max(this.best, p); ev = { type: 'bank', pts: p, mul: this.mul }; } this.reset(); this.held = 1; } }
    return ev;
  }
  /** A bonus from the driving model: a quick change of direction, an apex. */
  bonus(k) { if (this.pts > 0) this.mul = Math.min(8, this.mul + k); }
  /** A trick that worked: points, and a step up for the multiplier. Doing the same again and again is worth less and less (`fresh` in arcade.js). */
  trick(pts, k) { this.pts += pts; this.rest = 0; this.mul = Math.min(8, this.mul + k); }
  /** What counts right now, including the chain that is still open. */
  get live() { return Math.round(this.pts * this.mul); }
  close() { const p = Math.round(this.pts * this.mul); if (p > 60) { this.total += p; this.best = Math.max(this.best, p); } this.reset(); return this.total; }
}
export const grade = (angle) => Math.round(clamp(angle * 57.3, 0, 120));
