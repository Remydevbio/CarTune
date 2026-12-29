import { clamp, smooth } from './rng.js';
/** Points for sliding: angle and speed count, long chains and changes of direction multiply, barriers and grass end it. */
export class DriftScore {
  constructor() { this.total = 0; this.best = 0; this.reset(); }
  reset() { this.pts = 0; this.mul = 1; this.time = 0; this.rest = 0; this.dir = 0; this.on = false; this.angle = 0; this.lost = 0; this.near = 0; }
  /** edge: metres between the tail and the barrier or the end of the tarmac (null: none near). Returns null or an event. */
  step(dt, c, edge) {
    const ab = Math.abs(c.beta), sp = c.speed, ok = c.onG >= 2 && c.off < 3 && ab > 0.17 && ab < 1.95 && sp > 6.5; this.angle = ab; if (this.lost > 0) this.lost -= dt; let ev = null; const bump = c.bumped ?? 0; c.bumped = 0;
    if (this.pts > 0 && c.off > 3 && bump <= 3.6) { const p = Math.round(this.pts); if (p > 60) { this.total += p; this.best = Math.max(this.best, p); ev = { type: 'bank', pts: p, mul: 1 }; } this.reset(); this.held = 1; this.lost = 0.8; return ev; } // running wide costs the multiplier, a hit costs everything
    if (this.pts > 0 && bump > 3.6) { ev = { type: 'lost', pts: Math.round(this.pts * this.mul) }; this.reset(); this.lost = 0.8; return ev; }
    if (ok && this.lost <= 0) {
      const d = Math.sign(c.beta); this.near = edge != null && edge < 1.3 ? smooth(1.3, 0.25, edge) : 0; const gain = sp * (0.35 + 1.5 * smooth(0.17, 0.8, ab)) * (1 + this.near) * 1.15; this.pts += gain * dt; this.time += dt; this.rest = 0; if (this.dir && d !== this.dir && this.time > 0.4) { this.mul = Math.min(8, this.mul + 0.5); ev = { type: 'switch', mul: this.mul }; } this.dir = d; this.on = true; const m = 1 + Math.floor(this.time / 2.2) * 0.25; if (m > this.held) { this.mul = Math.min(8, this.mul + 0.25); } this.held = Math.max(this.held ?? 1, m);
    } else if (this.pts > 0) { this.on = false; this.near = 0; this.rest += dt; if (this.rest > 1.1) { const p = Math.round(this.pts * this.mul); if (p > 60) { this.total += p; this.best = Math.max(this.best, p); ev = { type: 'bank', pts: p, mul: this.mul }; } this.reset(); this.held = 1; } }
    return ev;
  }
  /** What counts right now, including the chain that is still open. */
  get live() { return Math.round(this.pts * this.mul); }
  close() { const p = Math.round(this.pts * this.mul); if (p > 60) { this.total += p; this.best = Math.max(this.best, p); } this.reset(); return this.total; }
}
export const grade = (angle) => Math.round(clamp(angle * 57.3, 0, 120));
