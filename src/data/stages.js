import { F_TUNNEL, F_BRIDGE, F_TOWN, F_CLEAR } from '../sim/surfaces.js';

/** Corners are drawn as on a map with north up: [east, north, radius, height, { settings from here on }]. The game's x axis points west. */
const map = (pts, k = 1) => pts.map(([e, n, ...r]) => [-e * k, n * k, ...r]);
/** Special stages are written like pace notes: "120 L45/60 80 R110/22^6": metres straight on, then a bend of so many degrees with that radius, ^ rises (or falls) by so many metres up to there. {key} takes settings from `sets`. */
export function notes(text, sets = {}, h0 = 0) {
  let x = 0, z = 0, a = 0, back = 0, run = 0, y = 0, pend = null; const pts = [[0, 0, 0, 0, sets['0']]]; for (const w of text.trim().split(/\s+/)) {
    if (w[0] === '{') { pend = { ...pend, ...sets[w.slice(1, -1)] }; continue; } const m = w.match(/^([LR])(\d+)\/(\d+)(?:\^(-?[\d.]+))?$/); if (!m) { const q = w.split('^'); run += +q[0]; if (q[1]) y += +q[1]; continue; } const deg = +m[2], r = +m[3], t = Math.tan((deg * Math.PI) / 360) * r, d = back + run + t; x += Math.sin(a) * d; z += Math.cos(a) * d; if (m[4]) y += +m[4]; pts.push([x, z, r, y, pend ?? undefined]); pend = null; a += ((m[1] === 'L' ? 1 : -1) * deg * Math.PI) / 180; back = t; run = 0;
  } const d = back + run; pts.push([x + Math.sin(a) * d, z + Math.cos(a) * d, 0, y, pend ?? undefined]); return pts.map((p) => { const q = [p[0], p[1], p[2], p[3] + h0]; if (p[4]) q.push(p[4]); return q; });
}

/**
 * kind: 'circuit' or 'rally'. look: scenery (src/data/looks.js). wear: tyres that suit. par: seconds of a good lap in a middling car, measured by tools/dev/laps.mjs.
 * things: [what, pieces per 100 m, 'edge' | 'road'].
 */
export const STAGES = [
  { id: 'riverside', name: 'Riverside Park', place: 'Grand Prix track', kind: 'circuit', look: 'park', wear: 'sport', text: 'Fast sweeps along the river, one heavy stop, and kerbs you may use.', start: 0.42,
    base: { hw: 6.2, shL: 7, shR: 7, left: 'tyres', right: 'tyres', verge: 'grass', kerb: true, bank: 3 },
    pts: map([[0, 0, 70, 2], [0, 560, 34, 4], [170, 480, 60, 7], [280, 640, 42, 9], [470, 560, 48, 8], [410, 330, 95, 4], [540, 180, 50, 2], [470, 10, 36, 1], [310, 100, 40, 2], [190, -50, 60, 2]], 0.93),
    zones: [[9.6, 0.9, { left: 'wall', right: 'wall', shL: 3.5, shR: 4 }], [0.92, 1.1, { shL: 13, vergeL: 'trap' }], [2.92, 3.12, { shL: 11, vergeL: 'trap' }], [6.9, 7.12, { shL: 11, vergeL: 'trap' }]] },
  { id: 'harbour', name: 'Container Harbour', place: 'Docks at sunset', kind: 'circuit', look: 'harbour', wear: 'drift', text: 'Square corners, steel walls and room for angle.', start: 0.35,
    base: { hw: 7, shL: 1.6, shR: 1.6, left: 'wall', right: 'wall', surf: 'concrete', verge: 'concrete', bank: 0, flags: F_CLEAR },
    pts: map([[0, -70, 28, 3], [0, 330, 24], [120, 330, 22], [120, 470, 26], [340, 470, 24], [340, 300, 20], [480, 300, 30], [480, 80, 26], [310, 80, 20], [310, -70, 24]], 0.76),
    zones: [[1.5, 3.4, { surf: 'asphalt' }], [6.1, 6.9, { hw: 8, surf: 'asphalt', right: 'quay' }], [9.1, 9.9, { surf: 'asphalt', hw: 8 }]] },
  { id: 'airfield', name: 'Old Airfield', place: 'Drift ground', kind: 'circuit', look: 'airfield', wear: 'drift', text: 'Wide concrete, long arcs. One clean slide can last half a lap.', start: 0.45,
    base: { hw: 8.5, shL: 5, shR: 5, left: 'none', right: 'none', surf: 'concrete', verge: 'grass', bank: 0, flags: F_CLEAR },
    pts: map([[0, 0, 60, 1], [0, 500, 24], [115, 250, 45], [250, 420, 62], [420, 380, 28], [290, 190, 60], [400, 10, 42], [200, -80, 70]], 0.95), zones: [[0.8, 1.2, { left: 'tyres', shL: 6 }], [3.8, 4.2, { left: 'tyres', shL: 6 }]] },
  { id: 'lake', name: 'Lakeside Road', place: 'Alps', kind: 'circuit', look: 'lake', wear: 'sport', text: 'A country road once round the lake. Narrow, flowing, with a tunnel.', start: 0.4,
    base: { hw: 4.7, shL: 1.1, shR: 1.1, left: 'rail', right: 'stone', verge: 'grass', bank: 5 },
    pts: map([[0, 0, 50, 6], [-30, 180, 75, 9], [45, 330, 42, 13], [10, 480, 55, 12], [150, 565, 46, 8], [265, 495, 40, 5], [400, 590, 52, 7], [530, 470, 60, 12], [495, 330, 45, 15], [590, 200, 48, 12], [520, 50, 50, 7], [380, 90, 38, 5], [275, -25, 42, 6], [130, 60, 50, 6]], 0.8),
    zones: [[8.4, 9.4, { flags: F_TUNNEL, left: 'wall', right: 'wall', shL: 0.8, shR: 0.8, verge: 'concrete' }], [3.4, 4.6, { left: 'none', shL: 2.2 }]] },
  { id: 'touge', name: 'Maple Touge', place: 'Honshu', kind: 'circuit', look: 'maple', wear: 'drift', text: 'Six hairpins up, one long breath, and a dance back down.', start: 0.5,
    base: { hw: 4.6, shL: 0.9, shR: 0.9, left: 'rail', right: 'rail', verge: 'grass', bank: 5 },
    pts: map([[0, -60, 24, 0], [0, 210, 14, 13], [62, 40, 13, 21], [120, 230, 14, 32], [182, 60, 13, 41], [250, 250, 34, 50], [400, 290, 26, 54], [415, 130, 45, 45], [330, 30, 20, 37], [400, -90, 18, 26], [250, -150, 34, 15], [120, -70, 26, 8]], 0.84) },
  { id: 'neon', name: 'Neon City', place: 'Downtown, past midnight', kind: 'circuit', look: 'neon', wear: 'sport', text: 'Rain has just stopped. Every street light has a twin in the tarmac.', start: 0.4,
    base: { hw: 6.4, shL: 2, shR: 2, left: 'wall', right: 'wall', surf: 'wet', verge: 'concrete', bank: 0, flags: F_TOWN },
    pts: map([[0, -90, 22, 0], [0, 310, 19, 0], [140, 310, 17, 0], [140, 440, 22, 0], [340, 440, 30, 2], [440, 330, 34, 8], [440, 180, 24, 8], [300, 180, 18, 2], [300, 60, 18, 0], [440, 60, 18, 0], [440, -90, 22, 0]], 0.7),
    zones: [[4.3, 6.6, { flags: F_TOWN | F_BRIDGE, left: 'wall', right: 'wall', shL: 0.6, shR: 0.6 }], [9.15, 9.85, { flags: F_TUNNEL | F_TOWN }]] },
  { id: 'canyon', name: 'Red Canyon', place: 'Desert highway', kind: 'circuit', look: 'canyon', wear: 'sport', text: 'A figure of eight between red walls, with a bridge over your own tracks.', start: 0.3,
    base: { hw: 5.6, shL: 2.4, shR: 2.4, left: 'rail', right: 'rail', verge: 'sand', bank: 6 },
    pts: map([[0, -120, 50, 0], [0, 330, 52, 5], [190, 450, 55, 10], [370, 330, 48, 14], [260, 160, 60, 14.5], [-190, 90, 48, 11], [-270, -80, 42, 5], [-130, -190, 46, 1]], 0.92), zones: [[4.42, 4.72, { flags: F_BRIDGE, left: 'wall', right: 'wall', shL: 0.7, shR: 0.7 }]] },
  { id: 'icelake', name: 'Frozen Lake', place: 'Lapland', kind: 'circuit', look: 'icelake', wear: 'stud', text: 'Nothing but ice and snow walls. Slow hands, early turns.', start: 0.45,
    base: { hw: 7.2, shL: 0.8, shR: 0.8, left: 'bank', right: 'bank', surf: 'ice', verge: 'snow', bank: 0, flags: F_CLEAR },
    pts: map([[0, 0, 55, 0], [15, 230, 45], [150, 300, 38], [255, 190, 34], [370, 300, 42], [490, 180, 48], [400, 20, 40], [280, 80, 36], [165, -70, 46]], 0.8), zones: [[1.4, 2.4, { surf: 'snow' }], [4.5, 5.4, { surf: 'snow' }]] },
  { id: 'quarry', name: 'Quarry Cross', place: 'Rallycross', kind: 'circuit', look: 'quarry', wear: 'rally', text: 'Half tarmac, half gravel, and one jump that everybody talks about.', start: 0.35,
    base: { hw: 6.6, shL: 1.8, shR: 1.8, left: 'tyres', right: 'tyres', surf: 'asphalt', verge: 'dirt', bank: 4 },
    pts: map([[0, -60, 34, 0], [0, 250, 22, 1], [130, 285, 26, 3], [125, 140, 20, 5], [235, 70, 24, 6], [340, 210, 34, 8], [450, 120, 26, 7], [400, -80, 32, 3], [200, -110, 30, 1]], 1.0), zones: [[1.1, 4.3, { surf: 'gravel', verge: 'gravel' }], [6.15, 7.9, { surf: 'dirt', verge: 'gravel' }]], humps: [[6.62, 20, 1.5, 'jump']] },
  { id: 'coast', name: 'Cliff Coast', place: 'Mediterranean', kind: 'circuit', look: 'coast', wear: 'sport', text: 'Out along the sea, back through the village on cobbles.', start: 0.35,
    base: { hw: 5, shL: 1, shR: 1, left: 'stone', right: 'stone', verge: 'grass', bank: 5 },
    pts: map([[0, 0, 40, 16], [-35, 170, 55, 18], [35, 300, 34, 21], [-10, 440, 44, 25], [75, 560, 26, 31], [180, 470, 22, 38], [130, 330, 30, 43], [235, 230, 26, 48], [160, 110, 24, 44], [230, -10, 22, 36], [110, -90, 30, 25]], 0.95), zones: [[6.6, 8.3, { surf: 'cobble', flags: F_TOWN, hw: 4.3, left: 'house', right: 'house', shL: 1.2, shR: 1.2, verge: 'cobble' }]] },

  { id: 'pines', name: 'Pine Crests', place: 'Finland', kind: 'rally', look: 'pines', wear: 'rally', text: 'Fast gravel through tall pines. Trust the notes over the crests.',
    base: { hw: 4.1, shL: 1.3, shR: 1.3, left: 'none', right: 'none', surf: 'gravel', verge: 'grass', bank: 4 },
    pts: notes('170 L28/140^3 120 R40/95^4 90^-3 L22/160 140^4 R55/60^-2 70 L70/45^2 160^5 R25/170^-3 110 R30/110^-4 60 L85/34^1 90 R35/90^3 150^6 L20/200^-5 130 R62/52 50 L58/50^2 170^4 R24/180^-2 120 L45/80^-5 80 R95/30^1 100^3 L38/95^3 200^5 R30/130^-6 90 L50/65^-2 60 R48/65^2 180^6 L26/170^-4 140 R75/40 90^2 L32/110^2 220^5 R22/190^-6 110 L64/48 80 R40/80^2 260^4', {}, 40), humps: [[2.5, 26, 1.0], [5.5, 28, 1.3], [8.5, 24, 1.0], [10.6, 26, 1.25], [13.5, 28, 1.3], [18.5, 30, 1.4], [21.5, 26, 1.1], [24.5, 30, 1.5]] },
  { id: 'col', name: 'Night over the Col', place: 'Maritime Alps', kind: 'rally', look: 'col', wear: 'sport', text: 'Dry tarmac at the bottom, ice at the top. Pick tyres you can live with.',
    base: { hw: 3.9, shL: 0.8, shR: 0.8, left: 'stone', right: 'stone', surf: 'asphalt', verge: 'grass', bank: 4 },
    pts: notes('130 L45/50^5 70 R60/36^5 90 L160/13^7 100 R165/13^8 80 L40/50^5 60 R35/60^4 120 L168/12^8 110 R120/20^7 {wet} 90 L55/40^6 70 R70/30^6 100 L160/13^7 {snow} 120 R45/55^6 130^6 {ice} L60/42^3 90 R55/45^1 140 L30/90^-2 {snow} 110 R150/15^-7 100 L158/14^-8 90 {wet} R50/45^-6 80 L65/34^-6 120 R162/13^-8 {dry} 110 L155/14^-8 90 R40/60^-6 70 L35/70^-5 130 R80/28^-6 90 L60/40^-5 200^-6', { wet: { surf: 'wet' }, snow: { surf: 'snow', verge: 'snow', left: 'bank', right: 'bank' }, ice: { surf: 'ice', verge: 'snow', left: 'bank', right: 'bank' }, dry: { surf: 'asphalt', verge: 'grass', left: 'stone', right: 'stone' } }, 60), },
  { id: 'taiga', name: 'White Forest', place: 'Sweden', kind: 'rally', look: 'taiga', wear: 'stud', text: 'Snow banks on both sides. Lean on them, but do not dive in.',
    base: { hw: 4.4, shL: 0.7, shR: 0.7, left: 'bank', right: 'bank', surf: 'snow', verge: 'deepsnow', bank: 4 },
    pts: notes('180 R30/130^2 110 L42/90^3 130^-2 R58/56 80 L48/70^2 190^4 L25/170^-3 100 R72/42 90 L35/110^2 160^3 R28/150^-4 70 L88/32 100 R46/80^2 210^4 L24/190^-3 120 R40/95 60 L62/50^2 150^-3 R34/120^3 90 L30/140 200^3 R80/36^-3 80 L55/60 140^4 L28/150^-4 110 R50/75^2 170^3 L38/110^-2 90 R66/46 240^2', {}, 20), humps: [[5.5, 26, 0.9], [9.5, 24, 0.8], [12.5, 28, 1.1], [18.5, 26, 0.9]] },
  { id: 'dunes', name: 'Dust Road', place: 'Savannah', kind: 'rally', look: 'dunes', wear: 'rally', text: 'Red sand, wide sky, long slides. The dust stays behind you, if you are quick.',
    base: { hw: 5.2, shL: 2, shR: 2, left: 'none', right: 'none', surf: 'sand', verge: 'dune', bank: 4 },
    pts: notes('220 R32/140^4 150 L50/80^2 170^-5 R26/190 210^6 L64/56^-3 120 R58/60 140 L36/120^4 260^3 R44/95^-6 100 L82/38 130^5 R30/160^2 230^-4 L42/100 90 R70/48^3 200^4 L28/180^-5 150 R50/80 110 L56/70^3 280^5 R34/140^-6 130 L76/42 160^3 R40/110^2 210^-3 L30/170 140 R62/58 300^2', {}, 30), humps: [[2.6, 30, 1.4], [3.5, 26, 1.2], [7.5, 32, 1.5], [10.5, 28, 1.3], [16.5, 30, 1.6], [19.5, 26, 1.2]] },
  { id: 'ash', name: 'Ash Highlands', place: 'Iceland', kind: 'rally', look: 'ash', wear: 'rally', text: 'Black gravel between moss and steam, with rain on the glass.',
    base: { hw: 4.3, shL: 1.5, shR: 1.5, left: 'none', right: 'none', surf: 'gravel', verge: 'grass', bank: 4 },
    pts: notes('160 L38/100^4 100 R64/50^5 120 L52/62^4 170^6 R30/140^3 80 R58/52^2 {mud} 110 L90/28^-3 90 R42/80^-5 {gr} 160^-4 L34/120^-3 120 R76/38^2 70 L60/48^5 180^6 R28/160^-2 100 L46/80^-6 {mud} 130^-4 R84/32 {gr} 90 L30/130^4 200^5 R50/70^2 80 L66/46^-4 150^-6 R36/110^-3 110 L44/85^2 170^4 R70/42^-3 90 L32/130^-2 230^-3', { mud: { surf: 'mud' }, gr: { surf: 'gravel' } }, 90), humps: [[4.5, 26, 1.1], [11.5, 28, 1.2], [15.5, 28, 1.3], [20.5, 26, 1.1]] },
];
/** How much larger a circuit is built than it is drawn, so that a lap takes about a minute at the pace of the arcade race. */
const GROW = { riverside: 1.06, harbour: 1.16, airfield: 1.08, lake: 1.14, touge: 1.14, neon: 1.24, canyon: 1.24, icelake: 1.24, quarry: 1.2, coast: 1.28 };
for (const s of STAGES) { s.closed = s.kind === 'circuit'; if (s.kind === 'rally') s.start = 0; const g = GROW[s.id]; if (g) s.pts = s.pts.map(([x, z, r, ...more]) => [x * g, z * g, r * (1 + (g - 1) * 0.8), ...more]); }
export const STAGE = Object.fromEntries(STAGES.map((s) => [s.id, s]));
