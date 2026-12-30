import { Car, AIDS, bump } from './car.js';
import { Bot } from './bot.js';
import { racingLine, speeds } from './line.js';
import { DriftScore } from './score.js';
import { arcadeSpec, spin } from './arcade.js';
import { Damage } from './damage.js';
import { clamp, rng, hash } from './rng.js';
export const DT = 1 / 240;
export const COUNT = 3.6;

/**
 * One event on a stage, without pictures. mode: race, duel, time, drift, rally or free.
 * entrants: [{ name, look, p, skill (null: a person), aids, lap, points }]; the first one is the player. Nobody drives alone: `others` in
 * src/data/field.js says who comes along. lap: seconds a rival takes for each lap (against the clock), points: what it brings home (drift).
 * Everything that happened is told in `events`, which the picture, the sound and the display read and empty.
 */
export class Race {
  constructor(world, { mode = 'race', laps = 3, entrants, seed = 1, ghost = null, target = null, arcade = false, damage = 'off' }) { this.damage = damage;
    this.arcade = arcade;
    this.world = world; const T = (this.track = world.track); this.mode = T.closed ? mode : mode === 'free' ? 'free' : 'rally'; this.laps = T.closed ? (mode === 'free' ? Infinity : laps) : 1; this.events = []; this.t = this.mode === 'free' ? 0 : -COUNT; this.said = 4; this.done = false; this.over = 0; this.target = target; this.ghost = ghost; this.rec = null; this.sub = 0; this.line = world.line ??= racingLine(T); this.r = rng(hash(world.id) + seed * 31);
    this.cars = entrants.map((e, i) => { const car = new Car(arcade ? sharper(arcadeSpec(e.p), e.skill) : e.p, world); car.no = i; if (damage !== 'off') car.dmg = new Damage({ feel: damage === 'full', share: i ? 0.6 : 1 }); const o = { i, name: e.name, look: e.look, car, skill: e.skill ?? null, bot: null, goal: e.lap ?? null, worth: e.points ?? null, pts: 0, way: 0, lap: 0, laps: [], best: null, lapAt: 0, time: null, pos: i + 1, splits: [], split: 0, s0: 0, lost: 0, wrong: 0, cut: 0, clean: true, score: i ? null : new DriftScore(arcade) }; if (o.skill != null) { o.bot = new Bot(car, this.line, o.skill, seed * 17 + i); if (arcade && mode === 'drift') { o.bot.show = true; car.aids = AIDS.arcade; } } else car.aids = arcade ? AIDS.arcade : AIDS[e.aids]?.arcade ? AIDS.relaxed : AIDS[e.aids] ?? AIDS.relaxed; return o; });
    this.me = this.cars[0]; const m = this.cars.length; this.cars.forEach((o, i) => this._grid(o, m > 1 ? (i ? i - 1 : m - 1) : 0)); this.marks = T.closed ? [1 / 3, 2 / 3, 1].map((f) => f * T.n) : [0.2, 0.4, 0.6, 0.8, 1].map((f) => 14 + f * (world.finish - 14)); if (this.mode === 'time' || this.mode === 'drift') this._roll(); this._pack(); this._order();
  }
  /** Standing start: slot 0 is in front. The player starts last and has to work for it. */
  _grid(o, slot) { const T = this.track; let s, d; if (T.closed) { s = T.n - 5 - slot * 7.5; d = (slot % 2 ? 1 : -1) * Math.min(2.4, T.hw[T.W(Math.round(s))] * 0.42); if (this.cars.length === 1) d = 0; o.way = s - T.n; } else { const m = this.cars.length; s = 11 + (m - 1 - slot) * 8; d = m > 1 ? (slot % 2 ? 1 : -1) * Math.min(2.2, T.hw[Math.round(s)] * 0.4) : 0; o.way = s; } this._put(o, s, d); }
  /** Rolling start for a lap against the clock, a standing one just before the line for drift points. The others go first, the best one in front. */
  _roll() { const T = this.track; if (!T.closed) return; const time = this.mode === 'time', from = T.n - (time ? 170 : 60), m = this.cars.length; for (const o of this.cars) { const s = from + (o.i ? (m - o.i) * (time ? 21 : 9) : 0), i = T.W(Math.round(s)); this._put(o, s, this.line.off[i], time ? Math.min(28, speeds(T, this.line, o.car.p, 0.8).u[i]) : 0); o.way = s - T.n; } if (time) this.t = 0; }
  _put(o, s, d, v = 0) { const T = this.track, f = T.at(s), P = [0, 1, 2].map((i) => f.P[i] + f.R[i] * d), yaw = Math.atan2(f.T[0], f.T[2]); o.car.reset(P, yaw, [...f.U], v); o.car.s = f.s; o.car.d = d; o.s0 = f.s; o.lost = 0; o.car.hits.length = 0; if (o.bot) { o.bot.stuck = o.bot.back = 0; } }
  /** Back on the road where the car left it. */
  rescue(o = this.me) { const T = this.track, s = T.closed ? o.safe ?? o.car.s : clamp(o.safe ?? o.car.s, 11, T.n - 60); if (this.t < 0) return; this._put(o, s, clamp(this.line.off[T.W(Math.round(s))], -2, 2), 5); this.say('rescue', o); o.back = (o.back ?? 0) + 1; if (o.bot && o.most) o.most *= 0.6; o.score?.reset(); }
  /** A trick of the player, n half turns to the left (1), the right (-1) or wherever the hands or the bend point (0). Only in the arcade race. */
  trick(n, dir = 0) { const { me } = this; return this.arcade && this.t >= 0 && !me.time && !me.car.ctl.reverse && spin(me.car, n, dir || (Math.abs(me.car.ctl.steer) > 0.25 ? Math.sign(me.car.ctl.steer) : 0)); }
  say(type, o, more) { this.events.push({ type, me: o === this.me, i: o?.i, ...more }); }

  /** One step of 1/240 s. ctl: what the player asks for: steer, throttle, brake, hand, shift, manual. */
  step(ctl) {
    const { cars, me } = this, dt = DT, go = this.t >= 0, was = this.t; this.t += dt; this.sub = (this.sub + 1) % 4; const c = me.car, k = c.ctl;
    if (!go) { const left = Math.ceil(-this.t); if (left < this.said && left <= 3 && left > 0) { this.said = left; this.say('count', null, { n: left }); } } if (was < 0 && this.t >= 0) this.say('go');
    if (!me.bot) {
      const rev = c.gear === -1; k.steer = ctl.steer; k.manual = !!ctl.manual; if (ctl.shift) { k.shift = ctl.shift; ctl.shift = 0; }
      if (ctl.trick) { this.trick(ctl.trick.n, ctl.trick.dir); ctl.trick = null; } if (c.glide?.trick) this.back = 0;
      // the brake pedal becomes reverse once the car stands, and the throttle brakes when it rolls backwards
      if (ctl.brake > 0.1 && ctl.throttle < 0.1 && c.vz < 0.6 && go && !c.glide?.trick) this.back = Math.min(1, (this.back ?? 0) + dt * 4); else if (ctl.throttle > 0.1 || ctl.brake < 0.05) this.back = c.vz < -0.8 && ctl.throttle > 0.1 ? this.back : ctl.throttle > 0.1 ? 0 : Math.max(0, (this.back ?? 0) - dt * 2);
      k.reverse = (this.back ?? 0) >= 1; if (k.reverse) { k.throttle = ctl.brake; k.brake = ctl.throttle; } else { k.throttle = ctl.throttle; k.brake = ctl.brake; } void rev; k.hand = ctl.hand; k.boost = !!ctl.boost && go; if (!go) { k.hand = 1; k.brake = 0; k.reverse = false; }
    }
    if (this.sub === 0) { const list = cars.map((o) => o.car); for (const o of cars) if (o.bot) { if (go) o.bot.drive(dt * 4, list, this.t); else { const q = o.car.ctl; q.hand = 1; q.brake = 0; q.throttle = 0.3 + 0.3 * Math.sin(this.t * 5 + o.i * 2); q.steer = 0; } } if (go) { this._help(); this._order(); } }
    for (const o of cars) { o.car.step(dt); o.car.scrape = (o.car.scrape ?? 0) * (1 - dt * 14); }
    if (cars.length > 1) for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) bump(cars[i].car, cars[j].car);
    for (const o of cars) this._follow(o, dt, go); if (go && !me.time) { this._score(dt); if (this.rec) this.rec.add(this.t - me.lapAt, c); }
    if (this.done) this.over += dt;
  }
  /** Laps, split times and going astray. */
  _follow(o, dt, go) {
    const T = this.track, c = o.car, d = T.closed ? T.ahead(o.s0, c.s) : c.s - o.s0; o.s0 = c.s; if (Math.abs(d) < 60) o.way += d; if (!go) return;
    const f = T._f ?? null; void f; const i = T.W(Math.round(c.s)), room = T.hw[i] + (c.d > 0 ? T.shR[i] : T.shL[i]), out = Math.abs(c.d) - room, land = this.world.land; if (c.off < 2 && c.Y[1] > 0.8 && c.onG) o.safe = c.s;
    if (o.bot && o.time == null) { o.idle = (o.idle ?? 0) + dt; if (o.idle > 7) { const far = o.way - (o.from ?? -99); o.idle = 0; o.from = o.way; if (far < 18) return this.rescue(o); } } // a rival that gets nowhere is put back on the road
    const wet = land.sea != null && c.pos[1] < land.sea + 0.25, deep = c.pos[1] < T.P[i * 3 + 1] - 40, shut = c.past && out > 0.5 && T.edge(i, c.d > 0).solid; /* behind a barrier there is no way back */ if (out > 38 || c.flip > 1.4 || wet || deep || shut) o.lost += dt * (shut && c.past === 1 ? 0.4 : 1); else o.lost = Math.max(0, o.lost - dt * 2); if (o.lost > (wet || deep ? 0.5 : 1.3)) { if (wet) this.say('splash', o); return this.rescue(o); }
    if (this.arcade && o === this.me && !o.time) { o.still = c.speed < 1.4 && c.ctl.throttle > 0.5 ? (o.still ?? 0) + dt : 0; if (o.still > 2.2) { o.still = 0; return this.rescue(o); } }
    if (o === this.me) { const vt = c.v[0] * T.T[i * 3] + c.v[2] * T.T[i * 3 + 2]; const w = o.wrong > 1.2; o.wrong = vt < -3 ? o.wrong + dt : 0; if (o.wrong > 1.2 !== w) this.say(w ? 'right' : 'wrong', o); if (c.off > 3 && c.speed > 12) { o.cut += dt; if (o.cut > 1.6 && o.clean) { o.clean = false; if (this.mode === 'time') this.say('cut', o); } } else o.cut = Math.max(0, o.cut - dt * 0.5); }
    if (o.time) return; const base = T.closed ? o.lap * T.n : 0; if (T.closed && o.way < 0) return; if (T.closed && !o.begun) { o.begun = true; if (this.mode === 'time') { o.lapAt = this.t; } if (o === this.me && this.record) this.rec = new Tape(); }
    if (!T.closed && !o.begun && o.way > 14) { o.begun = true; if (o === this.me && this.record) this.rec = new Tape(); }
    while (o.split < this.marks.length && o.way >= base + this.marks[o.split]) {
      const m = this.marks[o.split++], over = (o.way - base - m) / Math.max(4, c.speed), t = this.t - o.lapAt - Math.max(0, over); o.splits.push(t); const last = o.split === this.marks.length; if (!last) { this.say('split', o, { n: o.split, t, ref: this._ref(o, o.split - 1) }); continue; }
      o.laps.push(t); const clean = o.clean; if (clean && (o.best == null || t < o.best)) { o.best = t; o.bestSplits = o.splits; if (o === this.me && this.rec) { this.rec.time = t; this.rec.splits = o.splits; this.tape = this.rec; } } o.lap++; o.split = 0; o.lapAt = this.t - Math.max(0, over); if (o === this.me) { this.rec = this.record && o.lap < this.laps ? new Tape() : null; if (this.rec) this.rec.t0 = 0; }
      const splits = o.splits; o.splits = []; o.clean = true; if (o.lap >= this.laps) { o.time = this.t - Math.max(0, over); o.total = o.laps.reduce((a, b) => a + b, 0); this._finish(o, t, clean, splits); } else this.say('lap', o, { n: o.lap, t, best: o.best === t, clean, ref: this.ghost?.time ?? null }); break;
    }
  }
  _ref(o, n) { if (o !== this.me) return null; const b = this.ghost?.splits ?? o.bestSplits; return b?.[n] ?? null; }
  _finish(o, t, clean, splits) {
    this._order(); this.say('finish', o, { t: o.time, lap: t, clean, splits, pos: o.pos }); if (o !== this.me) return; this.done = true; o.car.ctl.boost = false; o.score?.close(); for (const x of this.cars) if (!x.time) { const left = (this.track.closed ? this.laps * this.track.n : this.world.finish) - x.way, pace = Math.max(12, x.way / Math.max(10, this.t)); x.guess = this.t + left / pace; }
    const c = o.car; o.bot = new Bot(c, this.line, 0.45, 5); if (!this.track.closed) o.bot.push = 0.6; // someone takes the car home while you read the results
  }
  /** Places: who is in front, in a drift event who has more points, against the clock who has the better lap. */
  _order() { const by = this.mode === 'drift' ? (a, b) => this.pointsOf(b) - this.pointsOf(a) || b.way - a.way : this.mode === 'time' ? (a, b) => this.lapOf(a) - this.lapOf(b) : (a, b) => (a.time && b.time ? a.time - b.time : a.time ? -1 : b.time ? 1 : b.way - a.way), l = [...this.cars].sort(by); l.forEach((o, i) => { if (o.pos !== i + 1 && o === this.me && this.t > 3 && !o.time && this.mode !== 'free') this.say(i + 1 < o.pos ? 'passed' : 'dropped', o, { pos: i + 1 }); o.pos = i + 1; }); this.order = l; }
  /** Points of a car so far; a rival's grow with the way it has gone. */
  pointsOf(o) { return o.score ? o.score.total : o.pts; }
  /** Best lap of a car; a rival's is the one it drives again and again. */
  lapOf(o) { return o.goal ?? o.best ?? 1e9; }
  /** Slipstream, and rivals that stay around the player. */
  _help() { const T = this.track; for (const o of this.cars) { const c = o.car; let tow = 0; for (const x of this.cars) { if (x === o) continue; const ds = T.ahead(c.s, x.car.s); if (ds > 3 && ds < 26 && Math.abs(x.car.d - c.d) < 1.6) tow = Math.max(tow, 0.32 * (1 - ds / 26)); } c.tow = (c.tow ?? 0) + (tow - (c.tow ?? 0)) * 0.05; if (o.bot && o !== this.me) { if (this.me.time) this._pace(o, 0); else this._chase(o, o.way - this.me.way); } } }
  /**
   * Where the rivals like to be, in metres in front of the player (`o.lead`): the best one well ahead, the more so the harder the event, the weakest
   * a little behind. That way somebody is always near, and a place is still worth what it takes to pass the car that holds it.
   */
  _pack() { const l = this.cars.slice(1).sort((a, b) => b.skill - a.skill), m = l.length, far = { time: 60, drift: 45, free: 60 }[this.mode]; l.forEach((o, j) => { const best = far ?? 60 + 170 * o.skill, last = far ? 12 : -40; o.lead = m > 1 ? best + ((last - best) * j) / (m - 1) : best * 0.35; if (o.goal) { const u = speeds(this.track, this.line, o.car.p, o.bot.pace).u; let sum = 0; for (const v of u) sum += 1 / v; o.per = Float32Array.from(u, (v) => o.goal / v / sum); o.late = 0; } }); }
  /** Further ahead than it likes, a rival eases off, soon and a lot; behind the player it finds hold and power, the good ones more of it. In the simulation all of that is smaller. */
  _chase(o, gap) {
    const arc = this.arcade, slow = clamp((gap - o.lead) / 65, 0, 1) * (arc ? 0.46 : 0.3), back = clamp((-gap - 10) * 0.003, 0, this.mode === 'free' ? 0.25 : 0.12 + 0.1 * o.skill); let k = back - slow;
    if (o.per) { const i = this.track.W(Math.round(o.car.s)); if (slow > 0.02 || this.t < 1) o.late *= 0.98; else o.late = clamp(o.late + DT * 4 * (1 - o.car.speed * o.per[i]), -4, 4); k += clamp(o.late * 0.11, -0.25, 0.3); }
    if (o.worth) o.pts = Math.max(o.pts, Math.round((o.worth * clamp(o.way / (this.laps * this.track.n), 0, 1)) / 10) * 10); this._pace(o, Math.min(k, arc ? (o.most ??= 0.32 * clamp((0.72 - o.car.p.hcg / o.car.p.width) / 0.1, 0.25, 1)) : o.per ? 0.08 : 0.035)); // tall cars would tip over, and one that has left the road is more careful from then on
  }
  _pace(o, k) { const p = o.car.p, b = (o.base ??= { f: p.gripF, r: p.gripR, W: p.W }), up = this.arcade ? Math.max(0, k) : 0, g = (1 + up) ** 2; o.bot.push = 1 + k; p.gripF = b.f * g; p.gripR = b.r * g; p.W = b.W * (1 + up) ** 2.6; }
  _score(dt) { const o = this.me, c = o.car, T = this.track, i = T.W(Math.round(c.s)), right = c.d > 0, ed = T.edge(i, right), room = T.hw[i] + (ed.solid ? (right ? T.shR[i] : T.shL[i]) : 0.2), tail = c.p.zTail - c.p.cg, x = Math.abs(c.d) + Math.abs(Math.sin(c.beta) * tail) * 0.9 + c.p.width * 0.5; const g = c.glide; if (this.arcade && g) {
      if (c.tow > 0.12 && c.speed > 20) g.nitro = Math.min(1, g.nitro + dt * 0.05); if (o.score.near > 0.3 && g.on) g.nitro = Math.min(1, g.nitro + dt * 0.06);
      for (const x of g.events) { if (x.type === 'flick') o.score.bonus(0.5); if (x.type === 'counter') o.score.bonus(0.25); if (x.type === 'trick' && !x.about) o.score.trick((x.rode ? 110 : 150) * (x.air ? 2 : 1) * x.fresh, 0.5 * x.fresh); this.say('arc', o, { ...x, kind: x.type, type: 'arc' }); } g.events.length = 0;
      // the inside of a bend, brushed while sliding
      const k = T.k[i]; if (Math.abs(k) > 1 / 90 && g.on && Math.abs(c.beta) > 0.3) { const inside = Math.sign(k) * c.d > T.hw[i] - 2.4; if (inside && !this.apex) { this.apex = true; o.score.bonus(0.25); g.nitro = Math.min(1, g.nitro + 0.04); this.say('arc', o, { kind: 'apex', type: 'arc' }); } } else if (Math.abs(k) < 1 / 200) this.apex = false;
    }
    const e = o.score.step(dt, c, room - x); if (e) this.say('drift', o, { ...e, kind: e.type, type: 'drift' }); }
}

/** A drive on tape: ten places a second, turned into a ghost or a saved record. */
export class Tape {
  constructor(d = []) { this.d = d; this.t0 = null; this.time = null; this.splits = null; }
  add(t, c) { const n = this.d.length / 8; if (t < n * 0.1) return; const o = c.origin(this._o ??= [0, 0, 0]); this.d.push(o[0], o[1], o[2], c.q[0], c.q[1], c.q[2], c.q[3], c.steer); }
  at(t, out) { const n = this.d.length / 8; if (n < 2 || t < 0) return false; const x = clamp(t / 0.1, 0, n - 1.001), i = Math.floor(x), f = x - i, a = i * 8, b = a + 8, D = this.d; for (let k = 0; k < 3; k++) out.p[k] = D[a + k] + (D[b + k] - D[a + k]) * f; let dot = 0; for (let k = 3; k < 7; k++) dot += D[a + k] * D[b + k]; const s = dot < 0 ? -1 : 1; let l = 0; for (let k = 0; k < 4; k++) { out.q[k] = D[a + 3 + k] * (1 - f) + s * D[b + 3 + k] * f; l += out.q[k] ** 2; } l = Math.sqrt(l); for (let k = 0; k < 4; k++) out.q[k] /= l; out.steer = D[a + 7]; return t / 0.1 < n + 4; }
  /** Whole numbers, small enough for the store: centimetres and parts of 30000. */
  pack() { const D = this.d, a = new Int32Array(D.length); for (let i = 0; i < D.length; i++) a[i] = Math.round(D[i] * (i % 8 < 3 ? 100 : 30000)); return { v: 1, time: this.time, splits: this.splits, a }; }
  static unpack(o) { if (!o?.a) return null; const t = new Tape(Array.from(o.a, (x, i) => x / (i % 8 < 3 ? 100 : 30000))); t.time = o.time; t.splits = o.splits; return t; }
}

/** Rivals have no boost: the better they are, the more hold and power they get instead. */
export const sharper = (p, skill) => (skill == null ? p : { ...p, gripF: p.gripF * (1.03 + 0.09 * skill), gripR: p.gripR * (1.03 + 0.09 * skill), W: p.W * (1.04 + 0.13 * skill) });
