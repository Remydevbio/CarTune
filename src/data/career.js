import { STAGE } from './stages.js';
import { PAR, PAR_SIM } from './par.js';
/** The season: five years, each with a class of car. An event is [stage, mode, laps]. */
const Y = (name, cls, need, pay, skill, list) => ({ name, cls, need, pay, skill, events: list.map(([stage, mode, laps = 1, more = {}]) => ({ stage, mode, laps, cls, pay, skill, ...more })) });
export const YEARS = [
  Y('Club year', 'D', 0, 1500, 0.3, [['riverside', 'race', 3], ['airfield', 'drift', 2], ['pines', 'rally'], ['quarry', 'race', 3], ['lake', 'time', 3], ['touge', 'drift', 2], ['coast', 'duel', 2]]),
  Y('Regional year', 'C', 10, 2600, 0.45, [['harbour', 'race', 3], ['icelake', 'race', 3], ['dunes', 'rally'], ['harbour', 'drift', 2], ['canyon', 'time', 3], ['touge', 'duel', 2], ['ash', 'rally']]),
  Y('National year', 'B', 24, 4600, 0.6, [['coast', 'race', 4], ['neon', 'race', 3], ['taiga', 'rally'], ['icelake', 'drift', 2], ['airfield', 'time', 3], ['canyon', 'duel', 2], ['quarry', 'race', 4]]),
  Y('Continental year', 'A', 39, 8200, 0.74, [['canyon', 'race', 5], ['lake', 'race', 4], ['col', 'rally'], ['neon', 'drift', 2], ['riverside', 'time', 3], ['neon', 'duel', 3], ['pines', 'rally']]),
  Y('Open year', 'S', 54, 15000, 0.88, [['riverside', 'race', 6], ['touge', 'race', 4], ['col', 'rally'], ['touge', 'drift', 3], ['coast', 'time', 3], ['harbour', 'race', 5], ['ash', 'rally']]),
];
YEARS.forEach((y, i) => y.events.forEach((e, j) => { e.id = `${i + 1}-${j + 1}`; e.year = i; }));
export const EVENTS = YEARS.flatMap((y) => y.events);
export const MODES = {
  race: { name: 'Race', icon: 'flag', text: 'Eight cars. You start at the back.', won: ['Finish third', 'Finish second', 'Win'] }, duel: { name: 'Duel', icon: 'duel', text: 'You and one rival who knows the way.', won: ['Finish within 5 s', 'Finish within 2 s', 'Win'] },
  drift: { name: 'Drift', icon: 'drift', text: 'Points for angle, speed and long chains. Near the wall counts double. Three rivals collect points as well, one for each star.' }, time: { name: 'Against the clock', icon: 'clock', text: 'A flying start and three laps. The best one counts. Three rivals drive at the pace for one, two and three stars: stay with them.' },
  rally: { name: 'Special stage', icon: 'stage', text: 'One road from start to finish, eight cars. You start at the back.', won: ['Finish fifth', 'Finish third', 'Win'] }, free: { name: 'Free drive', icon: 'road', text: 'No places and no laps to finish, as long as you like.' },
};
/** Seconds for bronze, silver and gold. */
export const times = (stage, cls, arcade = true) => { const p = (arcade ? PAR : PAR_SIM)[stage]?.[cls] ?? 60; return (arcade ? [1.17, 1.075, 0.995] : [1.12, 1.05, 0.99]).map((k) => p * k); };
const ARC_POINTS = [1.3, 3.2, 6.5];
/** Points for bronze, silver and gold. */
export const points = (stage, laps, cls = 'C', arcade = true) => { const L = (PAR[stage]?.len ?? 1200) * laps * (stage === 'touge' || stage === 'neon' ? 0.75 : 1), k = { D: 0.85, C: 1, B: 1.1, A: 1.2, S: 1.35 }[cls]; return (arcade ? ARC_POINTS : [0.55, 1.15, 2.1]).map((x) => Math.round((x * L * k) / 50) * 50); };
/** Stars for a result: 0 to 3. */
export function stars(ev, r, arcade = true) {
  if (ev.mode === 'race') return Math.max(0, 4 - r.pos); if (ev.mode === 'rally') return r.pos === 1 ? 3 : r.pos <= 3 ? 2 : r.pos <= 5 ? 1 : 0; if (ev.mode === 'duel') return r.pos === 1 ? 3 : r.gap < 2 ? 2 : r.gap < 5 ? 1 : 0;
  if (ev.mode === 'time') { const t = times(ev.stage, ev.cls, arcade); return r.best == null ? 0 : r.best <= t[2] ? 3 : r.best <= t[1] ? 2 : r.best <= t[0] ? 1 : 0; } if (ev.mode === 'drift') { const p = points(ev.stage, ev.laps, ev.cls, arcade); return r.points >= p[2] ? 3 : r.points >= p[1] ? 2 : r.points >= p[0] ? 1 : 0; } return 0;
}
export const starCount = (save) => EVENTS.reduce((a, e) => a + (save.stars[e.id] ?? 0), 0);
export const reward = (ev, n, had = 0) => { const share = [0.12, 0.4, 0.65, 1]; return Math.round((ev.pay * (n > had ? share[n] : share[n] * 0.35)) / 10) * 10; };
/** Coins for good driving, picked up on the way: [for what, how many in the first year]. */
export const PICKUP = { kick1: 3, kick2: 8, kick3: 18, flick: 4, kiss: 5, apex: 4, pass: 15, counter: 3, spin360: 7, spin180: 5 };
/** Harder races are worth more; in one race the way can bring at most `most`. */
export const purseOf = (ev) => { const k = ev.free ? 0.5 + (ev.level ?? 1) * 0.35 : ev.pay / 1500; return { k, most: Math.round(ev.free ? 260 * k : ev.pay * 0.35) }; };
export const stageOf = (ev) => STAGE[ev.stage];
/** Drivers you meet. */
export const NAMES = ['Mika', 'Yuna', 'Bruno', 'Ines', 'Otto', 'Saga', 'Rafael', 'Noor', 'Keiji', 'Lotte', 'Tomas', 'Amara', 'Piet', 'Vera', 'Hugo', 'Suki', 'Emil', 'Dalia', 'Goran', 'Freya'];
