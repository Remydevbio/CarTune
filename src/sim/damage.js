import { clamp, smooth } from './rng.js';
/** Zones of a car, seen from above: the four corners, the two sides and the roof. Each goes from 0 (whole) to 1 (wrecked). */
export const ZONE = { fl: 0, fr: 1, rl: 2, rr: 3, l: 4, r: 5, top: 6 };
/** How hard things are to a car, compared with a steel barrier. */
const HARD = { rail: 1, pole: 1.25, tree: 1.25, rock: 1.25, car: 0.75, ground: 0.6, soft: 0.4 };
/** How the driving modes choose it: nothing, only to be seen, or also to be felt. */
export const DAMAGE = { off: 'Off', look: 'To see', full: 'To see and feel' };

/**
 * What a car has been through. The physics tell it every knock (`hit`), it tells the physics how much is left:
 * power, drag, grip as factors, and pull, a steady tug on the steering towards the side that is bent.
 * At the very worst a car keeps nine tenths of its top speed: it is meant to be noticed, not to end a race.
 */
export class Damage {
  constructor({ feel = true, share = 1 } = {}) { this.z = new Float64Array(7); this.feel = feel; this.share = share; this.t = 0; this.n = 0; this.last = new Float64Array(7).fill(-9); this.peak = new Float64Array(7); this._work(); }
  /** Returns how much worse it got. v: speed into the thing (m/s); x, y, z: where on the car, from the middle of its axles on the road; p: its numbers. */
  hit(v, x, y, z, kind, p) {
    let force = clamp((v - 2) / 26, 0, 0.62) * (HARD[kind] ?? 1) * this.share; if (force <= 0) return 0; const u = z > 0 ? z / p.zTip : -z / p.zTail, end = smooth(0.42, 0.72, Math.abs(u)), s = clamp(x / p.width, -1, 1), left = 0.5 + 0.5 * s, F = u > 0; const up = y > p.roof * 0.8 ? 1 : 0;
    let worse = up ? this._add(6, force) : 0; if (up) force *= 0.4; /* a car on its roof keeps its doors */ worse = Math.max(worse, this._add(F ? 0 : 2, force * end * Math.min(1, left * 1.5)), this._add(F ? 1 : 3, force * end * Math.min(1, (1 - left) * 1.5)), end < 1 ? this._add(s > 0 ? 4 : 5, force * (1 - end)) : 0); if (worse > 0) this._work(); return worse;
  }
  /** One crash is many small knocks: within a third of a second only what goes beyond the strongest so far counts. */
  _add(i, f) { if (f <= 0) return 0; if (this.t - this.last[i] > 0.35) this.peak[i] = 0; const more = f - this.peak[i]; this.last[i] = this.t; if (more <= 0) return 0; this.peak[i] = f; const was = this.z[i]; this.z[i] = Math.min(1, was + more); if (this.z[i] > was) this.n++; return more; }
  get front() { return 0.5 * Math.max(this.z[0], this.z[1]) + 0.25 * (this.z[0] + this.z[1]); }
  get rear() { return 0.5 * Math.max(this.z[2], this.z[3]) + 0.25 * (this.z[2] + this.z[3]); }
  /** All of it as one number, 0 to 1. */
  get all() { const z = this.z; return Math.min(1, (this.front * 1.3 + this.rear + 0.6 * (z[4] + z[5]) + 0.5 * z[6]) / 2.6); }
  _work() { const z = this.z, on = this.feel ? 1 : 0; this.power = 1 - on * 0.17 * smooth(0.15, 1, this.front); this.drag = 1 + on * (0.1 * this.front + 0.04 * this.rear + 0.02 * (z[4] + z[5])); this.grip = 1 - on * (0.045 * this.rear + 0.03 * this.front + 0.015 * Math.max(z[4], z[5])); const bent = (z[0] + 0.4 * z[2] + 0.3 * z[4]) - (z[1] + 0.4 * z[3] + 0.3 * z[5]); this.pull = on * 0.085 * clamp(bent, -1, 1); }
  step(dt) { this.t += dt; }
}
