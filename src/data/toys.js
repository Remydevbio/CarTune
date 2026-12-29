import { CAR } from './cars.js';
/** Toy cars become cars like all others: an entry in the car table, with a name that begins with "toy:". Motor, weight and grip come from the car it drives like. */
export const isToy = (id) => typeof id === 'string' && id.startsWith('toy:');
export function addToy(id, t) { const D = CAR[t.drive] ?? CAR.hachi; return (CAR[id] = { id, name: t.name, note: 'Your own toy', tier: D.tier, toy: true, like: D.id, color: [t.paint, t.second ?? '#f4f4f0'], look: t.look ?? {}, front: t.front, body: t.body, rear: t.rear, drive: D.drive }); }
export const dropToy = (id) => { if (isToy(id)) delete CAR[id]; };
/** Numbers that are no lengths. */
const FREE = ['pow', 'pf', 'pb', 'split', 'taper', 'pillar', 'pillarC', 'doors', 'posts', 'arch', 'at', 'dip', 'mat', 'on'];
export const scaleSpec = (v, k, digits = 5) => (typeof v === 'number' ? +(v * k).toFixed(digits) : Array.isArray(v) ? v.map((x) => scaleSpec(x, k, digits)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([a, b]) => [a, FREE.includes(a) ? b : scaleSpec(b, k, digits)])) : v);
/** The same toy, longer or shorter. */
export function resized(t, long) { const k = long / t.long, of = (p) => scaleSpec(p, k, 4); return Math.abs(k - 1) < 1e-4 ? t : { ...t, long, front: of(t.front), body: of(t.body), rear: of(t.rear), ...(t.print ? { print: { ...t.print, at: t.print.at.map(([ax, bx, ay, by]) => [ax / k, bx, ay / k, by]) } } : {}) }; }
