import { Track } from './track.js';
import { Land } from './land.js';
import { STAGE } from '../data/stages.js';
import { LOOKS } from '../data/looks.js';
import { rng, hash } from './rng.js';

/** Upright things that stop a car (trunks, poles, boulders), found by place. */
export class Solids {
  constructor() { this.cells = new Map(); this.n = 0; }
  key(x, z) { return Math.floor(x / 8) * 73856093 ^ Math.floor(z / 8) * 19349663; }
  add(x, y, z, r, kind = 'tree', h = 6) { const k = this.key(x, z), o = { x, y, z, r, kind, h }; (this.cells.get(k) ?? this.cells.set(k, []).get(k)).push(o); this.n++; return o; }
  /** A row of them from one place to another: boards, fences. */
  row(x0, z0, x1, z1, y, r, kind, h) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (r * 1.7))); for (let i = 0; i <= n; i++) this.add(x0 + ((x1 - x0) * i) / n, y, z0 + ((z1 - z0) * i) / n, r, kind, h); }
  /** Round the foot of something square, w wide and d deep, turned by yaw. */
  square(x, y, z, yaw, w, d, kind, h, r = 0.5) { const c = Math.cos(yaw), s = Math.sin(yaw), a = w / 2 - r, b = d / 2 - r, p = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [x + u * c + v * s, z - u * s + v * c]); p.forEach((q, i) => this.row(...q, ...p[(i + 1) % 4], y, r, kind, h)); }
  near(x, z, f) { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = this.cells.get(this.key(x + i * 8, z + j * 8)); if (l) for (const o of l) f(o); } }
  /** Takes away the trees and rocks inside a circle (a house is built there). */
  clear(x, z, r) { for (const [k, l] of this.cells) { const m = l.filter((o) => (o.kind !== 'tree' && o.kind !== 'rock') || Math.hypot(o.x - x, o.z - z) > r); if (m.length !== l.length) this.cells.set(k, m); } }
}

/** Sizes of the plants: height, width of the picture, space they need, trunk as thick as a car notices (0: drive through). */
export const PLANT = {
  fir: { tall: 7.9, wide: 5.17, rad: 1.7, trunk: 0.2 }, spruce: { tall: 18.9, wide: 9.46, rad: 2.4, trunk: 0.27 }, oak: { tall: 19.5, wide: 23.9, rad: 6, trunk: 0.7 }, elm: { tall: 4.6, wide: 5.45, rad: 1.3, trunk: 0.14 }, olive: { tall: 5, wide: 5.03, rad: 1.6, trunk: 0.24 }, cypress: { tall: 9, wide: 4.5, rad: 0.9, trunk: 0.2 }, bush: { tall: 2.7, wide: 3.09, rad: 1.2, trunk: 0 }, shrub: { tall: 2.3, wide: 2.34, rad: 0.8, trunk: 0 }, quiver: { tall: 1.47, wide: 0.885, rad: 0.3, trunk: 0.1 },
};

/** Rocks as a car meets them: discs [x, z, radius] on the ground, measured on the models. */
export const ROCK = { rock1: [[0, -0.65, 0.9], [0, 0.65, 0.9]], rock2: [[0, -0.55, 1], [0, 0.55, 1]], rock3: [[0, 0, 0.95]], rock4: [[0, 0, 0.9]], boulder: [[0, -0.28, 0.55], [0, 0.28, 0.55]], cliffA: [-3.2, -1.6, 0, 1.6, 3.2].map((x) => [x, 1.3, 1]), cliffC: [-2.4, -0.8, 0.8, 2.4].map((x) => [x, 1.3, 1]) };

/** Everything about a stage that the driving needs. The scenery is drawn from the same lists, so what you see is what you hit. */
export class World {
  constructor(id) {
    const stage = (this.stage = STAGE[id]), look = (this.look = LOOKS[stage.look]); this.id = id; this.track = new Track(stage); this.land = new Land(this.track, look.land, hash(stage.look) % 1000); this.solids = new Solids(); this.plants = {}; this.rocks = {}; this._sow(look); this._rocks(look);
    const n = this.track.n; this.finish = stage.closed ? n : n - 80; this.lap = stage.closed ? n : this.finish;
  }
  /** Beside the road: `off` metres from its middle. */
  beside(i, side, off) { const { P, R } = this.track, q = i * 3, h = Math.hypot(R[q], R[q + 2]) || 1; return [P[q] + (R[q] / h) * side * off, P[q + 2] + (R[q + 2] / h) * side * off]; }
  /** Makes a rock solid. */
  rock(part, x, y, z, yaw, s, h) { const c = Math.cos(yaw) * s, n = Math.sin(yaw) * s; for (const [u, v, r] of ROCK[part]) this.solids.add(x + u * c + v * n, y, z - u * n + v * c, r * s, 'rock', h); }
  _sow(look) {
    const { track: T, land, solids } = this, r = rng(hash(this.id + 'plants')), o = {}, taken = new Map(), cell = (x, z) => `${Math.floor(x / 6)},${Math.floor(z / 6)}`; const free = (x, z, rad) => { for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const t of taken.get(`${Math.floor(x / 6) + i},${Math.floor(z / 6) + j}`) ?? []) if (Math.hypot(t[0] - x, t[1] - z) < (t[2] + rad) * 0.62) return false; return true; };
    for (const [kind, share, lo, hi, a, b, opts = {}] of look.plants ?? []) {
      const K = PLANT[kind], list = (this.plants[kind] ??= []), n = Math.round((T.n / 100) * share); for (let c = 0, tries = 0; c < n && tries < n * 9; tries++) {
        const i = Math.floor(r() * T.n), side = r() < 0.5 ? -1 : 1, u = r(), sh = side < 0 ? T.shL[i] : T.shR[i], off = T.hw[i] + Math.max(sh, 1) + a + (b - a) * u * u; let [x, z] = this.beside(i, side, off); x += (r() - 0.5) * 6; z += (r() - 0.5) * 6; const s = lo + r() * (hi - lo), rad = K.rad * s; land.at(x, z, o); const over = o.h < T.P[i * 3 + 1] - 1.2 || K.tall < 9 ? K.wide * 0.5 * s - 0.6 : 0; // crowns at the height of the driver stay off the road
        if (o.edge < Math.max(Math.max(a * 0.8, 0.5) + rad * 0.45, over, K.trunk ? 3.4 : 0) || (land.sea != null && o.h < land.sea + 1.2)) continue; const e = 1.6, hx = land.h(x + e, z), hz = land.h(x, z + e); land.at(x, z, o); const ny = 1 / Math.hypot((hx - o.h) / e, (hz - o.h) / e, 1); if (ny < (opts.slope ?? 0.62) || !free(x, z, rad)) continue;
        const y = o.h - 0.12 * s - (1 - ny) * 0.8 * s; list.push({ x, y, z, yaw: r() * 6.283, s, edge: o.edge, pick: r() }); const k = cell(x, z); (taken.get(k) ?? taken.set(k, []).get(k)).push([x, z, rad]); c++; if (K.trunk && o.edge < 26) solids.add(x, y, z, K.trunk * s + 0.05, 'tree', K.tall * s);
      }
    }
  }
  _rocks(look) {
    const { track: T, land, solids } = this, r = rng(hash(this.id + 'rocks')), o = {}; for (const [kind, share, lo, hi, a, b] of look.rocks ?? []) {
      const parts = kind === 'rocks' ? ['rock1', 'rock2', 'rock3', 'rock4'] : [kind], n = Math.round((T.n / 100) * share); for (let c = 0; c < n; c++) {
        const i = Math.floor(r() * T.n), side = r() < 0.5 ? -1 : 1, s = lo + r() * r() * (hi - lo), sh = side < 0 ? T.shL[i] : T.shR[i], off = T.hw[i] + Math.max(sh, 1) + a + s + r() * r() * (b - a), [x, z] = this.beside(i, side, off), part = parts[Math.floor(r() * parts.length)], yaw = r() * 6.28, sy = s * (0.8 + r() * 0.5), tilt = (r() - 0.5) * 0.4; land.at(x, z, o);
        if (o.edge < s * 1.1 + 0.6 || (land.sea != null && o.h < land.sea - 1)) continue; ((this.rocks[kind] ??= {})[part] ??= []).push({ x, y: o.h - 0.22 * s, z, yaw, s, sy, tilt }); if (o.edge < 20) this.rock(part, x, o.h, z, yaw, s, s * 0.8);
      }
    }
  }
}
