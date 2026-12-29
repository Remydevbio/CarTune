/** Everything you can drive on. mu: hold, loose: 0 firm to 1 deep (wide slip angles hold well there), roll: rolling loss, rough: height of the bumps in metres, end: hold left over in a full slide, fx: what flies up. */
export const SURF = {
  asphalt: { mu: 1.06, loose: 0, roll: 0.012, rough: 0.0015, end: 0.86, fx: 'smoke' }, wet: { mu: 0.8, loose: 0.08, roll: 0.02, rough: 0.0015, end: 0.86, fx: 'spray' }, concrete: { mu: 1.0, loose: 0, roll: 0.013, rough: 0.003, end: 0.86, fx: 'smoke' },
  cobble: { mu: 0.9, loose: 0.05, roll: 0.018, rough: 0.007, end: 0.84, fx: 'smoke' }, kerb: { mu: 0.98, loose: 0, roll: 0.014, rough: 0.009, end: 0.8, fx: 'smoke' }, gravel: { mu: 0.76, loose: 0.75, roll: 0.03, rough: 0.008, end: 1.02, fx: 'dust' }, dirt: { mu: 0.8, loose: 0.6, roll: 0.026, rough: 0.007, end: 1, fx: 'dust' },
  mud: { mu: 0.6, loose: 0.8, roll: 0.055, rough: 0.01, end: 1, fx: 'mud' }, sand: { mu: 0.64, loose: 0.9, roll: 0.045, rough: 0.008, end: 1.04, fx: 'dust' }, snow: { mu: 0.56, loose: 0.7, roll: 0.028, rough: 0.005, end: 1, fx: 'snow' }, ice: { mu: 0.36, loose: 0.3, roll: 0.012, rough: 0.002, end: 0.9, fx: 'snow' },
  grass: { mu: 0.58, loose: 0.6, roll: 0.075, rough: 0.02, end: 0.95, fx: 'grass' }, trap: { mu: 0.52, loose: 1, roll: 0.2, rough: 0.016, end: 1.1, fx: 'dust' }, deepsnow: { mu: 0.44, loose: 1, roll: 0.13, rough: 0.02, end: 1, fx: 'snow' }, dune: { mu: 0.55, loose: 1, roll: 0.1, rough: 0.02, end: 1, fx: 'dust' },
};
export const SURFS = Object.keys(SURF);
/** What stands beside the road. e: bounce, rub: friction along it, soft: gives way (snow, tyres), h: height. */
export const EDGE = {
  none: { solid: false }, rail: { solid: true, e: 0.22, rub: 0.22, h: 0.8 }, wall: { solid: true, e: 0.18, rub: 0.3, h: 1.0 }, fence: { solid: true, e: 0.15, rub: 0.25, h: 1.4 }, tyres: { solid: true, e: 0.4, rub: 0.5, h: 0.9, soft: 0.3 }, stone: { solid: true, e: 0.14, rub: 0.4, h: 0.8 }, bank: { solid: true, e: 0.12, rub: 0.35, h: 0.9, soft: 0.6 }, bales: { solid: true, e: 0.25, rub: 0.4, h: 0.8, soft: 0.5 }, cliff: { solid: true, e: 0.12, rub: 0.45, h: 6 }, house: { solid: true, e: 0.15, rub: 0.35, h: 8 }, quay: { solid: true, e: 0.18, rub: 0.3, h: 0.5 },
};
export const EDGES = Object.keys(EDGE);
export const F_JUMP = 2, F_TUNNEL = 4, F_BRIDGE = 8, F_TOWN = 16, F_CLEAR = 64;
/** Tyres: how they hold on firm ground, loose ground, snow and ice, how gently they let go, and the look of the rubber. */
export const TYRE = {
  street: { name: 'Road', firm: 0.95, loose: 0.92, snow: 0.86, ice: 0.8, slide: 1.02, price: 0, note: 'A bit of everything.' }, sport: { name: 'Sport', firm: 1.06, loose: 0.86, snow: 0.76, ice: 0.7, slide: 1, price: 900, note: 'More hold on tarmac.' }, slick: { name: 'Slicks', firm: 1.2, loose: 0.68, snow: 0.55, ice: 0.5, wet: 0.72, slide: 0.95, price: 2600, note: 'Glue on dry tarmac, soap anywhere else.' },
  drift: { name: 'Drift', firm: 0.98, rear: 0.9, loose: 0.88, snow: 0.8, ice: 0.75, slide: 1.1, price: 1100, note: 'Slides early, slides long, slides predictably.' }, rally: { name: 'Rally', firm: 0.9, loose: 1.12, snow: 0.98, ice: 0.9, slide: 1.05, price: 1400, note: 'Knobs for gravel, mud and sand.' }, stud: { name: 'Studded', firm: 0.8, loose: 0.98, snow: 1.24, ice: 1.8, slide: 1.02, price: 1600, note: 'Steel teeth for snow and ice.' },
};
