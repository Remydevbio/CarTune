const DEG = Math.PI / 180, wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/**
 * Finds circles drawn with the stick: half a circle asks for a 180, a whole one for a 360. The half is told at once and a circle that
 * goes on is told again as a whole, so the car never waits for the hand. Turning clockwise turns the car to the right.
 * `stick` and `thumb` are called once per picture and return null or { n: 1 half or 2 halves, dir: 1 left, -1 right }.
 *
 * Quick steering from one side to the other along the rim is half a circle as well. That is why a half only counts from the top to
 * the bottom or back, places nobody steers to; a circle that starts at the side has to go on for more than a half.
 */
export class Twirl {
  constructor() { this.clear(); }
  clear() { this.last = null; this.from = null; this.at = null; this._begin(0); }
  _begin(a) { this.first = a; this.sum = 0; this.t = 0; this.still = 0; this.told = 0; this.w = this.h = 0; this.from = this.at; }
  /** True while a circle is being drawn: the stick is not steering then. */
  get busy() { return Math.abs(this.sum) > 100 * DEG; }
  /** A real stick: x to the right, y down, both -1 to 1. */
  stick(x, y, dt) { if (Math.hypot(x, y) < 0.6) { this.clear(); return null; } this._turn(Math.atan2(y, x), dt); const s = Math.abs(this.sum); return this._tell(s > 150 * DEG && Math.abs(Math.sin(this.first)) > 0.77, s > 205 * DEG, s > 318 * DEG); }
  /** A thumb on the glass, in pixels. There is no middle to turn round, so the way it moves is watched instead. */
  thumb(x, y, reach, dt) {
    if (!this.at) { this.clear(); this.at = this.from = [x, y]; return null; } const dx = x - this.at[0], dy = y - this.at[1]; if (Math.hypot(dx, dy) < reach * 0.09) { if ((this.still += dt) > 0.16) { this._begin(0); this.last = null; } return null; } this.at = [x, y];
    this._turn(Math.atan2(dy, dx), dt); const s = Math.abs(this.sum), w = Math.abs(x - this.from[0]), h = Math.abs(y - this.from[1]); this.w = this.sum ? Math.max(this.w, w) : 0; this.h = this.sum ? Math.max(this.h, h) : 0; const big = Math.min(this.w, this.h) > reach * 0.6; // steering bows are wide but flat
    return this._tell(big && s > 135 * DEG && h > reach * 1.1 && h > w * 1.6, big && s > 205 * DEG, big && s > 300 * DEG);
  }
  _turn(a, dt) { if (this.last === null) { this.last = a; this._begin(a); return; } const d = wrap(a - this.last); this.last = a; this.t += dt; if (Math.abs(d) < 1.5 * DEG) { if ((this.still += dt) > 0.16) this._begin(a); return; } this.still = 0; if (Math.abs(d) > 100 * DEG || this.t > 1.3 || (this.sum * d < 0 && Math.abs(d) > 6 * DEG)) { this._begin(a); return; } this.sum += d; }
  _tell(half, more, whole) { const dir = -Math.sign(this.sum); if (whole && this.told < 2) { this._begin(this.last); return { n: 2, dir }; } if ((half || more) && !this.told) { this.told = 1; return { n: 1, dir }; } return null; }
}
