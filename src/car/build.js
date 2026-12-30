import { shell, cabin } from './shape.js';
import { details, oneSided } from './details.js';
import { parts, pipes } from './parts.js';
import { wheel, brake, turning } from './wheels.js';
import { M, PART } from './soup.js';
import { CAR } from '../data/cars.js';
import { zoneOf, ZONES } from '../data/custom.js';

export const WIDE = { '': 0, trim: 0, wide: 0.03, bolt: 0.045, boxy: 0.055, huge: 0.085 };
/** Everything a car is made of, as plain arrays. No three.js in here, so it also runs in a worker and in the tests. */
export function assemble(look, q = 1) {
  const l = { ...look }, wide = WIDE[l.arches ?? ''] ?? 0; l.wide = wide; l.lower = l.lower ?? 0; l.tyre = l.tyre ?? 0; l.offset = (l.offset ?? 0) + (l.arches === 'bolt' || l.arches === 'boxy' ? 0.025 : 0);
  const g = shell(l.front, l.body, l.rear, l, q); g.elec = !!CAR[l.body].drive.electric; cabin(g, l); details(g, l, q); parts(g, l, q); g.s.mirror(); oneSided(g.s, g, l, q); pipes(g.s, g, l, q);
  const size = l.rimSize ?? 0.7, knobs = !!l.knobs, wf = wheel(g.rF, g.tw.f, l.rim ?? 'six', { size, q, knobs }), wr = !l.rimB && Math.abs(g.rF - g.rR) + Math.abs(g.tw.f - g.tw.r) < 1e-6 ? wf : wheel(g.rR, g.tw.r, l.rimB || (l.rim ?? 'six'), { size, q, knobs });
  // which part of the car a triangle is, for colours of single parts: named parts first, then the cabin, and what is left of the sides
  const zone = (i, id) => { const z = zoneOf(id); if (z) return z; const { s } = g, v = [0, 1, 2].map((k) => s.t[i * 3 + k]), on = s.g[v[0]]; if (on === PART.cab) return ZONES.roof.no; if (on !== PART.skin) return 0; const y = (s.p[v[0] * 3 + 1] + s.p[v[1] * 3 + 1] + s.p[v[2] * 3 + 1]) / 3, w = (s.p[v[0] * 3 + 2] + s.p[v[1] * 3 + 2] + s.p[v[2] * 3 + 2]) / 3; return g.ahead(y, w) > 0 ? ZONES.wingF.no : g.behind(y, w) > 0 ? ZONES.wingR.no : 0; };
  let over = 0; const box = { x: 0, y0: 9, y1: 0, z0: 9, z1: -9 }; for (let i = 0; i < g.s.count * 3; i += 3) { box.x = Math.max(box.x, g.s.p[i]); box.y0 = Math.min(box.y0, g.s.p[i + 1]); box.y1 = Math.max(box.y1, g.s.p[i + 1]); box.z0 = Math.min(box.z0, g.s.p[i + 2]); box.z1 = Math.max(box.z1, g.s.p[i + 2]); if (Math.abs(g.s.p[i]) < 0.4 && g.s.p[i + 2] > g.zC) over = Math.max(over, g.s.p[i + 1]); }
  const body = g.s.pack((m) => m !== M.glass, (i) => g.s.part(i, g.panels), zone), no = new Set(); for (const k of body.kind) no.add(Math.floor((k + 0.5) / 32));
  return {
    body, glass: g.s.pack((m) => m === M.glass), wheelF: turning(wf.pack(), 0), wheelR: turning(wr.pack(), 1), brakeF: q > 0.4 ? brake(g.rF, size, q, g.tw.f, l.rim).pack() : null, brakeR: q > 0.4 ? brake(g.rR, size, q, g.tw.r, l.rimB || l.rim).pack() : null,
    spec: { has: Object.fromEntries(Object.entries(ZONES).filter(([, z]) => no.has(z.no)).map(([k]) => [k, true])), wb: g.wb, zF: g.zFA, zR: g.zRA, xF: g.hub.f, xR: g.hub.r, rF: g.rF, rR: g.rR, wF: g.tw.f, wR: g.tw.r, lower: l.lower, zTip: g.zTip, zTail: g.zTail, box, over, exits: g.exits, lamps: lampSpots(g), roof: g.R0[1], seat: g.seat, belt: g.belt(0), bot: g.bot(0), plate: g.plate, doorZ: (g.zC + g.zD) / 2, bare: !!l.hood || !!g.F.open || !!g.F.exposed || g.elec || CAR[l.body].drive.front < 0.47 },
  };
}
function lampSpots(g) { const pos = (l, dir) => { const [x, y] = l[0] === 'bar' ? [l[3] * 0.7, l[1]] : [Math.min(l[1], g.w(dir > 0 ? g.zTip - 0.2 : g.zTail + 0.2) * 0.86), l[2]]; return [x, y, dir > 0 ? g.nose(x, y) : g.stern(x, y)]; }; const spot = (p, dir) => [p.spot[0], p.spot[1], dir > 0 ? g.nose(...p.spot) : g.stern(...p.spot)]; return { front: g.F.spot ? [spot(g.F, 1)] : (g.F.lamps ?? []).slice(0, 1).map((l) => pos(l, 1)), rear: g.R.spot ? [spot(g.R, -1)] : (g.R.lamps ?? []).slice(0, 2).map((l) => pos(l, -1)) }; }
/** The car as it leaves the factory. */
const RIMS_OF = { hachi: 'steel', sylph: 'twin', rotaro: 'star', raijin: 'six', sora: 'star', komachi: 'swirl', kaido: 'steel', tengu: 'twin', bison: 'slot', stallion: 'slot', viperine: 'tri', hoss: 'slot', ratrod: 'steel', lowboy: 'moon', fiftyfive: 'steel', hauler: 'crag', tegel: 'ten', karat: 'mesh', autobahn: 'wye', boxer: 'star', pocket: 'swirl', brute: 'fan', button: 'slot', cinque: 'steel', krabbel: 'steel', cuneo: 'slot', vortex: 'claw', duchess: 'wire', lm9: 'fine', klotz: 'steel', polygon: 'fan', alpin: 'tri' };
export const stock = (id) => CAR[id].toy ? { front: id, body: id, rear: id, paint: CAR[id].color[0], second: CAR[id].color[1], finish: 'gloss', livery: 'toy', rim: 'star', rimColor: '#b9bdc2', rimSize: 0.7, ...CAR[id].look } : ({ front: id, body: id, rear: id, paint: CAR[id].color[0], second: CAR[id].color[1], finish: ['hachi', 'kaido', 'button', 'krabbel', 'fiftyfive', 'brute', 'lm9'].includes(id) ? 'gloss' : ['klotz', 'polygon', 'ratrod'].includes(id) ? 'satin' : 'metal', rim: RIMS_OF[id] ?? 'six', rimColor: ['kaido', 'cinque', 'krabbel', 'fiftyfive', 'ratrod', 'brute'].includes(id) ? '#e8e4d8' : ['hauler', 'klotz', 'polygon', 'vortex'].includes(id) ? '#1b1c1e' : '#b9bdc2', rimSize: ['kaido', 'cinque', 'krabbel', 'hauler', 'klotz', 'ratrod', 'fiftyfive', 'lowboy', 'button', 'hachi'].includes(id) ? 0.62 : ['bison', 'stallion', 'hoss', 'duchess', 'alpin', 'karat', 'pocket', 'komachi', 'tegel', 'cuneo'].includes(id) ? 0.66 : 0.73, knobs: ['hauler', 'klotz'].includes(id) });
