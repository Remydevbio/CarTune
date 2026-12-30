import { CARS, CAR } from './data/cars.js';
import { PARTS, FINISH, LIVERY, NEON, TYRES, mendLook, mendGot } from './data/parts.js';
import { addToy, dropToy, isToy } from './data/toys.js';
import { RIMS } from './car/wheels.js';
import { stock } from './car/build.js';
import { setup, rating, classOf, priceOf, UPGRADE, STEPS, mendUp } from './sim/setup.js';
import { TYRE } from './sim/surfaces.js';
import { extras } from './data/custom.js';
import { STICKER } from './data/stickers.js';

const KEY = 'car-tune-1', touch = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false;
export const SETTINGS = { aids: 'arcade', gears: 'auto', units: 'kmh', quality: 'auto', motor: 0.8, sound: 0.9, voice: 0.8, notes: true, view: 'near', steer: 'stick', autoGas: touch, sense: 1, shake: 1, rumble: true, map: true, ghost: true, damage: 'full' };
const REV = 3, fresh = () => ({ v: 1, rev: REV, credits: 5000, cars: [], cur: null, shapes: { front: [], body: [], rear: [] }, toys: {}, stars: {}, best: {}, drift: {}, sim: { best: {}, drift: {} }, stats: { km: 0, slide: 0, events: 0, wins: 0, time: 0 }, seen: {}, settings: { ...SETTINGS } });
export let save = fresh();
export function load(store = globalThis.localStorage) { try { const o = JSON.parse(store?.getItem(KEY) ?? 'null'); if (o?.v === 1) { save = { ...fresh(), ...o, settings: { ...SETTINGS, ...o.settings }, stats: { ...fresh().stats, ...o.stats }, shapes: { ...fresh().shapes, ...o.shapes } }; for (const [id, t] of Object.entries(save.toys)) if (isToy(id) && t?.front && t.body && t.rear) addToy(id, t); else delete save.toys[id]; save.cars = save.cars.filter((c) => c?.look && CAR[c.look.front] && CAR[c.look.body] && CAR[c.look.rear]); if ((o.rev ?? 1) < 2) older(save); delete save.settings.open; /* a switch that made everything free */ if (typeof save.settings.view === 'number') save.settings.view = ['near', 'high', 'hood', 'bumper'][save.settings.view] ?? 'near'; save.rev = REV; } } catch { /* unreadable: start again, the old text stays until something is saved */ } if (!save.cars.some((c) => c.id === save.cur)) save.cur = save.cars[0]?.id ?? null; return save; }
/** The first version had fewer places for parts, three steps of upgrades, shorter stages and no arcade driving. Times of then cannot be compared: they are kept aside. */
function older(s) { for (const c of s.cars) { mendLook(c.look); c.got = mendGot(c.got ?? []); c.up = mendUp(c.up ?? {}); } s.settings.aids = 'arcade'; if (touch) s.settings.autoGas = true; s.first = { best: s.best, drift: s.drift }; s.best = {}; s.drift = {}; }
let timer = 0; export let failed = false;
export function keep(now = false) { clearTimeout(timer); const put = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); failed = false; } catch { failed = true; } }; if (now) put(); else timer = setTimeout(put, 250); }
globalThis.addEventListener?.('pagehide', () => keep(true)); globalThis.document?.addEventListener?.('visibilitychange', () => document.hidden && keep(true));
export function wipe() { const s = save.settings; for (const id in save.toys) dropToy(id); save = fresh(); save.settings = s; keep(true); }
/** The whole save as text, to carry it to another device. */
export const exportText = () => JSON.stringify(save);
export function importText(t) { const o = JSON.parse(t); if (o?.v !== 1 || !Array.isArray(o.cars) || typeof o.credits !== 'number') throw new Error('This is not a CarTune save.'); localStorage.setItem(KEY, JSON.stringify(o)); load(); }

/** Is the game set to arcade driving? Times and points are kept apart from those of the simulation. */
export const arcade = () => !SIM.includes(save.settings.aids);
export const records = () => (arcade() ? save : (save.sim ??= { best: {}, drift: {} }));
const SIM = ['relaxed', 'drift', 'real'];
export const current = () => save.cars.find((c) => c.id === save.cur) ?? save.cars[0] ?? null;
export const specOf = (car, tyre = car.tyre) => setup(car.look, { up: car.up, tune: car.tune, tyre });
export const pointsOf = (car, tyre = 'sport') => rating(specOf(car, tyre));
export const classOfCar = (car) => classOf(pointsOf(car));
const stockPoints = new Map(); export const stockRating = (id) => { if (!stockPoints.has(id)) stockPoints.set(id, rating(setup(stock(id), { tyre: 'sport' }))); return stockPoints.get(id); };
export const carPrice = (id) => priceOf(stockRating(id));
export const shapePrice = (id) => Math.round((carPrice(id) * 0.22) / 50) * 50;
export const owns = (id) => save.cars.some((c) => c.made === id);
export const hasShape = (part, id) => save.shapes[part].includes(id) || owns(id);
/** Scans and imported models take motor, weight and grip from a car of the game, the one underneath. It can be changed at any time; paint, wheels, set-up and upgrades stay. */
export const isOwn = (c) => !!c && (!!c.scan || (isToy(c.made) && c.look.body === c.made));
export const under = (c) => (c.scan ? c.look.body : CAR[c.made].like);
/** Half the price of that car, less what was paid before; free for cars one has, and for the three to start with. */
export const underPrice = (id, paid = 0) => (owns(id) || ['hachi', 'tegel', 'pocket'].includes(id) ? 0 : Math.max(0, Math.round((carPrice(id) * 0.5) / 50) * 50 - paid));
/** The numbers a car would have with another one underneath. */
export function tryUnder(car, id, o = { up: car.up, tune: car.tune, tyre: 'sport' }) { if (car.scan) return setup({ ...car.look, front: id, body: id, rear: id }, o); const t = save.toys[car.made]; addToy(car.made, { ...t, drive: id }); try { return setup(car.look, o); } finally { addToy(car.made, t); } }
export function swapUnder(car, id) { const p = underPrice(id, car.paid); if (!isOwn(car) || !CAR[id] || isToy(id) || p > save.credits) return false; save.credits -= p; car.paid = (car.paid ?? 0) + p; if (car.scan) Object.assign(car.look, { front: id, body: id, rear: id }); else { save.toys[car.made].drive = id; addToy(car.made, save.toys[car.made]); stockPoints.delete(car.made); } keep(); return true; }
/** A new car in the garage. */
export function addCar(id, more = {}) { const n = CAR[id]; const c = { id: `c${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`, made: id, name: n.name, look: stock(id), up: {}, tune: {}, tyre: 'sport', tyres: ['street', 'sport'], got: [], km: 0, ...more }; save.cars.push(c); save.cur = c.id; keep(); return c; }
export function buyCar(id) { const p = carPrice(id); if (save.credits < p) return null; save.credits -= p; return addCar(id); }
export const worth = (c) => { let v = c.scan || isToy(c.made) ? c.paid ?? 0 : carPrice(c.made); for (const [k, n] of Object.entries(c.up)) for (let i = 1; i <= n; i++) v += UPGRADE[k].step[i]; return Math.round((v * 0.55) / 50) * 50; };
export function sellCar(id) { const i = save.cars.findIndex((c) => c.id === id); if (i < 0 || save.cars.length < 2) return false; save.credits += worth(save.cars[i]); const made = save.cars[i].made; save.cars.splice(i, 1); if (isToy(made) && !save.cars.some((c) => c.made === made || [c.look.front, c.look.body, c.look.rear].includes(made))) { delete save.toys[made]; dropToy(made); } if (save.cur === id) save.cur = save.cars[Math.max(0, i - 1)].id; keep(); return true; }

const listPrice = (l, id) => l.find((x) => x[0] === id)?.[2] ?? 0;
/** How the car came: colours and paint of then are always free. An imported model keeps that in car.first (from its file). */
export const origin = (c) => (c.scan ? { ...stock(under(c)), livery: '', rim: 'toy', ...(c.first ?? {}) } : stock(c.made));
/** What it costs to turn a car's present look into another one: [[name, price]]. Things bought once for a car stay with it. */
export function bill(car, look) {
  const out = [], was = car.look, first = origin(car), got = new Set(car.got), add = (key, name, price) => { if (price > 0 && !got.has(key)) out.push([name, price, key]); };
  for (const part of ['front', 'body', 'rear']) if (look[part] !== was[part] && !hasShape(part, look[part])) out.push([`${CAR[look[part]].name} ${part}`, shapePrice(look[part]), `shape:${part}:${look[part]}`]);
  for (const [k, g] of Object.entries(PARTS)) { const v = look[k] ?? ''; if (v !== (was[k] ?? '')) { const it = g.list.find((x) => x.id === v); if (it && v !== (first[k] ?? '')) add(`${k}:${v}`, it.name, it.price); } }
  if (look.rim !== was.rim && look.rim !== first.rim) { const r = RIMS.find((x) => x.id === look.rim); add(`rim:${look.rim}`, `${r?.name ?? 'Rims'} rims`, r?.price ?? 0); }
  for (const [k, l, n] of [['finish', FINISH, 'paint'], ['livery', LIVERY, 'livery'], ['neon', NEON, 'neon'], ['wall', TYRES, 'tyre walls']]) if ((look[k] ?? '') !== (was[k] ?? '') && (look[k] ?? '') !== (first[k] ?? '')) add(`${k}:${look[k]}`, `${l.find((x) => x[0] === look[k])?.[1] ?? ''} ${n}`.trim(), listPrice(l, look[k]));
  if ((look.tyreW ?? 0) > (was.tyreW ?? 0) + 0.001) add(`width:${look.tyreW}`, 'Wider tyres', Math.round((look.tyreW - (was.tyreW ?? 0)) * 20000));
  const known = { rims: RIMS, stickers: STICKER }, had = new Set([...extras(was, known), ...extras(first, known)].map((x) => x[0])); for (const [key, name, price] of extras(look, known)) if (!had.has(key) && !(key.startsWith('rim:') && (key === `rim:${was.rim}` || out.some((o) => o[2] === key)))) add(key, name, price); return out;
}
export function fit(car, look) { const b = bill(car, look), sum = b.reduce((a, x) => a + x[1], 0); if (sum > save.credits) return false; save.credits -= sum; for (const [, , key] of b) { const m = key.match(/^shape:(\w+):(.+)$/); if (m) save.shapes[m[1]].push(m[2]); else car.got.push(key); } car.look = structuredClone(look); keep(); return true; }
export function upgrade(car, k) { const n = (car.up[k] ?? 0) + 1, p = UPGRADE[k].step[n]; if (p == null || n > STEPS || save.credits < p) return false; save.credits -= p; car.up[k] = n; keep(); return true; }
export function buyTyre(car, k) { const p = TYRE[k].price; if (save.credits < p) return false; save.credits -= p; car.tyres.push(k); car.tyre = k; keep(); return true; }
export const hasTyre = (car, k) => car.tyres.includes(k);
export { CARS };
