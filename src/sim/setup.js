import { CAR } from '../data/cars.js';
import { PARTS } from '../data/parts.js';
import { plan } from '../car/shape.js';
import { WIDE } from '../car/build.js';
import { TYRE } from './surfaces.js';
import { clamp, lerp } from './rng.js';

/** What the player can turn in the workshop, each from -1 to 1 with 0 as delivered. */
export const TUNE = {
  gear: ['Gearing', 'Short for the start, long for top speed'], diff: ['Differential', 'Open turns in, locked slides'], spring: ['Springs', 'Soft for rough roads, stiff for tarmac'], roll: ['Balance', 'Front pushes wide, or the tail comes round'], brake: ['Brake bias', 'Towards the front, or towards the rear'], lock: ['Steering lock', 'More lock holds bigger angles'], front: ['Front downforce', 'More bite at speed'], rear: ['Rear downforce', 'More calm at speed'],
};
/** Upgrades in four steps each. */
export const UPGRADE = {
  engine: { name: 'Engine', step: [0, 1400, 3200, 6800], note: 'More power' }, weight: { name: 'Lightening', step: [0, 1200, 2800, 5600], note: 'Less weight' }, susp: { name: 'Suspension', step: [0, 900, 2200, 4200], note: 'Flatter, calmer, tougher' }, brakes: { name: 'Brakes', step: [0, 700, 1600, 3200], note: 'Stop later' }, gearbox: { name: 'Gearbox', step: [0, 800, 2000, 4000], note: 'Faster shifts, tighter lock' },
};

/** From looks, upgrades and tuning to the numbers the simulation runs on. Mixed cars take the motor from the body, the weight share from all three. */
/** A scanned toy brings its own measures; motor and drive come from the car it drives like. */
const scanned = (pl, g) => ({ ...pl, wb: g.wb, zTip: g.zTip, zTail: g.zTail, F: { ...pl.F, r: g.rF, tw: clamp(g.twF, 0.15, 0.33), open: false, w: [g.half, g.half, g.half] }, R: { ...pl.R, r: g.rR, tw: clamp(g.twR, 0.15, 0.36), open: false, w: [g.half, g.half, g.half] }, B: { ...pl.B, type: 'closed', roof: [g.roof], bot: g.bot } });
export function setup(look, { up = {}, tune = {}, tyre = 'sport' } = {}) {
  const g = look.geo, pl = g ? scanned(plan(look.front, look.body, look.rear), g) : plan(look.front, look.body, look.rear), D = { gears: 5, tall: 0, travel: 1, aero: 0, turbo: 0, split: 0.4, ...CAR[look.body].drive }, Df = CAR[look.front].drive, Dr = CAR[look.rear].drive, add = { df: 0, drag: 0, kw: 0, kg: 0, track: 0, grip: 0 };
  for (const [k, g] of Object.entries(PARTS)) { const it = g.list.find((x) => x.id === (look[k] ?? '')); if (it) for (const [a, v] of Object.entries(it.up)) add[a] += v; }
  const lv = (k) => clamp(up[k] ?? 0, 0, 3), T = (k) => clamp(tune[k] ?? 0, -1, 1), wide = WIDE[look.arches ?? ''] ?? 0, { F, B, R, wb } = pl;
  const kg = (D.kg * 0.6 + Df.kg * 0.22 + Dr.kg * 0.18) * [1, 0.965, 0.925, 0.88][lv('weight')] + add.kg + 75, kw = D.kw * [1, 1.13, 1.29, 1.5][lv('engine')] * (1 + add.kw), front = clamp(D.front * 0.6 + Df.front * 0.2 + Dr.front * 0.2 + (add.kw > 0.05 && D.front > 0.45 ? 0.008 : 0), 0.36, 0.64);
  const lower = look.lower ?? 0, tall = g ? clamp((g.roof - 1.3) / 1.0, -0.15, 0.7) : D.tall ?? 0, hcg = 0.46 + tall * 0.55 - lower * 0.8 - lv('susp') * 0.008, rF = F.r, rR = R.r, half = (F.w[1] + R.w[1]) / 2, tF = g ? g.tF + (look.offset ?? 0) : (F.open ? F.w[1] + (F.poke ?? 0.3) * 0.75 : F.w[1] - 0.1) + wide + (look.offset ?? 0), tR = g ? g.tR + (look.offset ?? 0) : (R.open ? R.w[1] + (R.poke ?? 0.3) * 0.75 : R.w[1] - 0.1) + wide + (look.offset ?? 0);
  const ty = TYRE[tyre] ?? TYRE.sport, wF = (F.tw ?? 0.215) + (look.tyreW ?? 0), wR = (R.tw ?? 0.225) + (look.tyreW ?? 0), grip = 1 + add.grip, tw = (w) => 1 + (clamp(w, 0.13, 0.34) - 0.22) * 0.55, area = 1.7 + tall * 1.6 + (half - 0.85) * 1.5, cda = (0.33 + tall * 0.35 + (B.type === 'open' ? 0.05 : 0) + (F.open ? 0.12 : 0)) * area * 1.03 + add.drag * 6 + (D.aero ?? 0) * 0.22;
  const awd = D.drive === 'awd', split = D.drive === 'fwd' ? 1 : awd ? D.split : 0, W = kw * 1000, vTop = Math.cbrt((2 * W * 0.88) / (1.2 * cda)), rpm = D.rpm, idle = D.electric ? 0 : 850 + (8 - Math.min(8, D.cyl)) * 40, wMax = (rpm * Math.PI) / 30;
  // gears: the first one runs out at 55 to 70 km/h, the last one a little above top speed
  const n = D.electric ? 1 : D.gears + (lv('gearbox') >= 3 && D.gears < 6 ? 1 : 0), Rd = split > 0.5 ? rF : rR, gmul = 1 - T('gear') * 0.16, v1 = n === 1 ? vTop * 1.05 : n === 4 ? 21 : 17.5, vN = vTop * 1.04, ratio = []; for (let i = 0; i < n; i++) { const t = n === 1 ? 1 : i / (n - 1), v = v1 * Math.pow(vN / v1, Math.pow(t, 0.86)); ratio.push(((wMax * Rd) / v) * gmul); }
  const hz = lerp(1.75, 2.45, 0.35 + 0.5 * T('spring')) * (1 + lv('susp') * 0.05) / Math.sqrt(D.travel), k = (share) => (kg * share * 0.5) * (2 * Math.PI * hz) ** 2, aeroF = 0.05 + D.aero * 0.55 + add.df * 0.42, aeroR = 0.07 + D.aero * 0.75 + add.df * 0.58;
  return {
    kg, kw, front, wb, hcg, rF, rR, tF, tR, width: Math.max(half + wide, 0.7), zTip: pl.zTip, zTail: pl.zTail, roof: Math.max(...B.roof) - lower, bot: B.bot - lower, a: wb * (1 - front), b: wb * front, cg: wb * (front - 0.5),
    Iy: kg * (wb * wb * 0.235 + 0.35), Ix: kg * (wb * wb * 0.215 + 0.2), Iz: kg * (half * half * 0.42 + 0.12), IwF: (0.55 + 1.2 * wF) * (rF / 0.32) ** 3, IwR: (0.55 + 1.2 * wR) * (rR / 0.32) ** 3,
    kF: k(front), kR: k(1 - front) * 1.08, cF: 0, cR: 0, damp: 0.34 + lv('susp') * 0.06, travel: 0.085 * D.travel * (1 + lv('susp') * 0.08) + (D.travel > 1 ? 0.03 : 0), arbF: k(front) * (0.55 - T('roll') * 0.35), arbR: k(1 - front) * (0.3 + T('roll') * 0.3),
    gripF: ty.firm * grip * tw(wF) * (1 + T('roll') * 0.02), gripR: ty.firm * (ty.rear ?? 1) * grip * tw(wR), tyre: ty, slide: ty.slide,
    lock: (0.72 + lv('gearbox') * 0.03 + T('lock') * 0.16) * (tyre === 'drift' ? 1.12 : 1), brake: kg * 9.81 * 1.25 * (0.86 + lv('brakes') * 0.09) * Rd, bias: clamp(front + 0.09 - T('brake') * 0.1, 0.4, 0.8),
    drive: D.drive, split, awd, dlock: clamp(0.42 + T('diff') * 0.4 + (tyre === 'drift' ? 0.12 : 0), 0.03, 1), rpm, idle, wMax, ratio, rev: -ratio[0] * 0.95, shift: D.electric ? 0 : [0.26, 0.2, 0.14, 0.085][lv('gearbox')], Ie: D.electric ? 0.05 : 0.09 + D.cyl * 0.014, turbo: D.turbo, electric: !!D.electric, cyl: D.cyl, boxer: !!D.boxer, W, blown: ['blower', 'tall'].includes(look.hood),
    cda, dfF: aeroF * (1 + T('front') * 0.7), dfR: aeroR * (1 + T('rear') * 0.7), vTop,
  };
}
/** Points for the class of a car. */
export function rating(p) { const pw = (p.kw * 1000) / p.kg, v = 105 * Math.log2(1 + pw / 38) + 260 * ((p.gripF + p.gripR) / 2 - 0.8) + 60 * (p.dfF + p.dfR) + (p.awd ? 18 : 0) + (p.shift < 0.15 ? 10 : 0); return Math.round(clamp(v * 1.32, 60, 999)); }
export const LIMIT = { D: 380, C: 455, B: 530, A: 640, S: 9999 };
export const classOf = (r) => (r < LIMIT.D ? 'D' : r < LIMIT.C ? 'C' : r < LIMIT.B ? 'B' : r < LIMIT.A ? 'A' : 'S');
/** What a car costs, from how quick it is as delivered. */
export const priceOf = (r) => Math.round((2600 * Math.exp((r - 300) / 96)) / 100) * 100;
