import { CARS } from './cars.js';
import { COLORS } from './parts.js';
import { NAMES } from './career.js';
import { stock } from '../car/build.js';
import { setup, rating, LIMIT, classOf } from '../sim/setup.js';
import { rng, hash } from '../sim/rng.js';
/** Rivals for an event: cars that fit under `limit` points and come close to it. */
export function field(stage, n, { cls, points = null, skill = 0.5, seed = 1 }) {
  const r = rng(hash(stage.id) + seed * 97), top = points != null ? points + 25 : Math.min(LIMIT[cls], 780), low = top - (cls === 'S' ? 170 : 95), pool = []; for (const c of CARS) for (let up = 0; up <= 3; up++) { const u = up ? { engine: up, weight: up, susp: up, brakes: up, gearbox: up } : {}, p = rating(setup(stock(c.id), { tyre: 'sport', up: u })); if (p <= top && p > low) { pool.push({ id: c.id, u, p }); break; } }
  while (pool.length < n) pool.push({ id: ['hachi', 'komachi', 'pocket', 'karat'][pool.length % 4], u: {}, p: 340 }); const names = [...NAMES].sort(() => r() - 0.5), out = []; const wear = stage.wear, slippery = stage.look === 'icelake' || stage.look === 'taiga' || stage.kind === 'rally'; const order = pool.map((x) => [x, r() + (slippery && CARS.find((c) => c.id === x.id).drive.drive === 'awd' ? 0.35 : 0)]).sort((a, b) => b[1] - a[1]).map((x) => x[0]); for (let i = 0; i < n; i++) { const c = order[i % order.length], look = { ...stock(c.id), paint: COLORS[Math.floor(r() * COLORS.length)], second: COLORS[Math.floor(r() * COLORS.length)], livery: ['', '', 'stripes', 'side', 'two', 'slash', 'stripe'][Math.floor(r() * 7)] }; if (r() < 0.35) look.spoiler = ['duck', 'street', 'gt', 'lip'][Math.floor(r() * 4)]; if (r() < 0.25) look.neon = ''; out.push({ name: names[i % names.length], look, p: setup(look, { tyre: wear, up: c.u }), skill: Math.max(0.05, Math.min(1, skill + (r() - 0.5) * 0.22 + (i === 0 ? 0.08 : 0))) }); }
  return out;
}
export { classOf };
