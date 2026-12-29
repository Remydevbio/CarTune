/**
 * Everything that can be bolted on. Each group of the body has several places (`PARTS` keys); every place takes one part, and parts in
 * different places go together, so a bull bar, a splitter, lamps and a tow strap can all sit on the same front.
 * price in credits; `up` is what the part does to the car (see src/sim/setup.js).
 */
const p = (id, name, price = 0, up = {}) => ({ id, name, price, up });
export const PARTS = {
  // --- front
  lip: { name: 'Under the bumper', group: 'front', at: 'front', list: [p('', 'As built'), p('lip', 'Chin lip', 350, { df: 0.08 }), p('splitter', 'Splitter', 1300, { df: 0.25 }), p('deep', 'Deep race splitter', 2300, { df: 0.36, drag: 0.012 }), p('dam', 'Air dam', 600, { df: 0.14 }), p('skid', 'Skid plate', 450, { kg: 9 })] },
  canard: { name: 'Bumper corners', group: 'front', at: 'front', list: [p('', 'None'), p('one', 'One pair of canards', 300, { df: 0.05 }), p('two', 'Two pairs of canards', 600, { df: 0.1, drag: 0.006 }), p('three', 'Three pairs of canards', 950, { df: 0.15, drag: 0.012 })] },
  guard: { name: 'Guard', group: 'front', at: 'front', list: [p('', 'As built'), p('bull', 'Bull bar', 700, { kg: 22 }), p('nudge', 'Nudge bar', 450, { kg: 12 }), p('push', 'Patrol push bar', 650, { kg: 18 }), p('tube', 'Tube bumper', 800, { kg: 10 }), p('winch', 'Winch bumper', 1200, { kg: 34 }), p('plough', 'Plough', 1600, { kg: 48, drag: 0.01 }), p('chrome', 'Chrome bar', 400, { kg: 8 })] },
  lamps: { name: 'Extra lamps', group: 'front', at: 'front', list: [p('', 'None'), p('two', 'Two rally lamps', 500, { kg: 3 }), p('four', 'Four rally lamps', 900, { kg: 6 }), p('six', 'Six rally lamps', 1300, { kg: 9 }), p('fog', 'Fog lamps', 300, { kg: 2 }), p('led', 'Light strip', 700, { kg: 3 })] },
  tow: { name: 'Tow hook', group: 'front', at: 'front', list: [p('', 'None'), p('strap', 'Tow strap', 60), p('ring', 'Tow ring', 90)] },
  // --- bonnet
  scoop: { name: 'Scoop', group: 'bonnet', at: 'hood', list: [p('', 'As built'), p('scoop', 'Scoop', 500, { kw: 0.01 }), p('shaker', 'Shaker', 1200, { kw: 0.02 }), p('hat', 'Bug catcher', 1400, { kw: 0.024, kg: 6 }), p('twin', 'Two small scoops', 650, { kw: 0.012 }), p('cowl', 'Cowl hood', 800, { kw: 0.015 }), p('snorkel', 'Snorkel', 550, { kg: 3, kw: 0.005 })] },
  vents: { name: 'Vents', group: 'bonnet', at: 'hood', list: [p('', 'As built'), p('vents', 'Gills', 600, { df: 0.05 }), p('louvres', 'Louvres', 700, { df: 0.05 }), p('exits', 'Radiator exits', 1300, { df: 0.12 })] },
  pins: { name: 'On top', group: 'bonnet', at: 'hood', list: [p('', 'None'), p('pins', 'Bonnet pins', 80), p('straps', 'Leather straps', 140), p('figure', 'Chrome figure', 300), p('horns', 'Long horns', 420, { kg: 2 })] },
  // --- sides
  skirts: { name: 'Skirts', group: 'sides', at: 'side', list: [p('', 'As built'), p('blade', 'Blades', 600, { df: 0.06 }), p('box', 'Box skirts', 900, { df: 0.1 }), p('race', 'Race blades with fins', 1500, { df: 0.15 })] },
  steps: { name: 'Sills', group: 'sides', at: 'side', list: [p('', 'None'), p('steps', 'Side steps', 450, { kg: 12 }), p('sliders', 'Rock sliders', 600, { kg: 18 }), p('boards', 'Running boards', 700, { kg: 14 })] },
  arches: { name: 'Wheel arches', group: 'sides', at: 'whole', list: [p('', 'As built'), p('trim', 'Chrome trim', 250), p('wide', 'Widened', 1600, { track: 0.03, grip: 0.01 }), p('bolt', 'Bolt-on flares', 2800, { track: 0.06, grip: 0.02 }), p('boxy', 'Boxed arches', 3600, { track: 0.07, grip: 0.024 }), p('huge', 'Full wide body', 5200, { track: 0.09, grip: 0.03 })] },
  sidevent: { name: 'Side vents', group: 'sides', at: 'side', list: [p('', 'None'), p('gills', 'Gills', 350, { df: 0.02 }), p('ports', 'Chrome ports', 280), p('duct', 'Side intakes', 900, { kw: 0.01 })] },
  mirrors: { name: 'Mirrors', group: 'sides', at: 'side', list: [p('', 'As built'), p('race', 'Race mirrors', 300, { drag: -0.002 }), p('wing', 'On the front wings', 350), p('tow', 'Towing mirrors', 200, { drag: 0.004 }), p('cams', 'Cameras', 900, { drag: -0.004 })] },
  // --- roof
  roof: { name: 'Load', group: 'roof', at: 'roof', list: [p('', 'Bare'), p('rack', 'Rack with luggage', 450, { kg: 30, drag: 0.02 }), p('surf', 'Surfboard', 350, { kg: 6 }), p('kayak', 'Kayak', 420, { kg: 18, drag: 0.01 }), p('box', 'Roof box', 500, { kg: 20, drag: 0.01 }), p('spare', 'Spare wheel', 380, { kg: 19, drag: 0.012 }), p('duckling', 'Bath duck', 250, { kg: 1 })] },
  roofF: { name: 'Front edge', group: 'roof', at: 'roof', list: [p('', 'Bare'), p('bar', 'Light bar', 700, { kg: 7 }), p('led', 'Light strip', 650, { kg: 3 }), p('visor', 'Sun visor', 220)] },
  roofT: { name: 'On top', group: 'roof', at: 'roof', list: [p('', 'Bare'), p('scoop', 'Air scoop', 500), p('siren', 'Blue light', 250), p('taxi', 'Taxi sign', 80), p('horns', 'Air horns', 260), p('sign', 'Delivery sign', 180)] },
  roofR: { name: 'Rear edge', group: 'roof', at: 'roof', list: [p('', 'Bare'), p('fins', 'Vortex fins', 300, { df: 0.03 }), p('lip', 'Roof spoiler', 650, { df: 0.1 }), p('shark', 'Shark fin', 120), p('whip', 'Whip aerial with a flag', 60)] },
  // --- back
  spoiler: { name: 'Wing', group: 'back', at: 'rear', list: [p('', 'As built'), p('none', 'None'), p('street', 'Street wing', 900, { df: 0.3, drag: 0.012 }), p('gull', 'Gull wing', 1200, { df: 0.36, drag: 0.014 }), p('rally', 'Rally wing', 1500, { df: 0.42, drag: 0.02 }), p('drag', 'Drag strip wing', 1800, { df: 0.35, drag: 0.012 }), p('gt', 'GT wing', 2200, { df: 0.6, drag: 0.025 }), p('box', 'Box wing', 2400, { df: 0.6, drag: 0.03 }), p('double', 'Double decker', 2600, { df: 0.7, drag: 0.04 }), p('sky', 'Sky-high wing', 2900, { df: 0.62, drag: 0.018 }), p('swan', 'Swan neck', 3200, { df: 0.75, drag: 0.028 }), p('attack', 'Time attack wing', 4600, { df: 0.95, drag: 0.05 })] },
  decklip: { name: 'Edge of the boot', group: 'back', at: 'rear', list: [p('', 'As built'), p('none', 'None'), p('lip', 'Boot lip', 250, { df: 0.06 }), p('gurney', 'Gurney flap', 320, { df: 0.09, drag: 0.004 }), p('duck', 'Ducktail', 400, { df: 0.12 }), p('whale', 'Whale tail', 1100, { df: 0.32, drag: 0.012 })] },
  bumperR: { name: 'Under the bumper', group: 'back', at: 'rear', list: [p('', 'As built'), p('diffuser', 'Diffuser', 1400, { df: 0.2 }), p('fins', 'Race diffuser', 2400, { df: 0.35 }), p('rain', 'Endurance diffuser', 3300, { df: 0.45 })] },
  barR: { name: 'Rear guard', group: 'back', at: 'rear', list: [p('', 'As built'), p('chrome', 'Chrome bar', 400, { kg: 8 }), p('tube', 'Tube bumper', 700, { kg: 10 }), p('hitch', 'Tow bar', 260, { kg: 11 }), p('wheelie', 'Wheelie bars', 1300, { kg: 16 })] },
  extra: { name: 'On the tail', group: 'back', at: 'rear', list: [p('', 'As built'), p('chute', 'Parachute', 900, { kg: 6 }), p('twin', 'Two parachutes', 1500, { kg: 11 }), p('spare', 'Spare wheel', 350, { kg: 19 }), p('cans', 'Petrol cans', 240, { kg: 24 }), p('key', 'Wind-up key', 500, { kg: 4 })] },
  tailfins: { name: 'Tail fins', group: 'back', at: 'rear', list: [p('', 'None'), p('fifties', 'Fifties fins', 1100, { kg: 8 }), p('rocket', 'Rocket fins', 1700, { kg: 12 }), p('race', 'Race fins', 900, { df: 0.06 })] },
  flaps: { name: 'Mud flaps', group: 'back', at: 'rear', list: [p('', 'As built'), p('red', 'Red mud flaps', 120), p('black', 'Black mud flaps', 120), p('long', 'Long truck flaps', 180, { kg: 3 })] },
  // --- motor and inside
  hood: { name: 'Through the bonnet', group: 'motor', at: 'hood', list: [p('', 'As built'), p('blower', 'Blower', 5200, { kw: 0.12, kg: 45 }), p('tall', 'Twin stack blower', 7400, { kw: 0.18, kg: 60 }), p('stacks', 'Eight trumpets', 4200, { kw: 0.07 }), p('turbo', 'Turbo', 5600, { kw: 0.14, kg: 20 }), p('twin', 'Two turbos', 8600, { kw: 0.2, kg: 34 }), p('filter', 'Big air filter', 1900, { kw: 0.035, kg: 4 }), p('open', 'No bonnet at all', 1600, { kg: -14 })] },
  exhaust: { name: 'Exhaust', group: 'motor', at: 'rear', list: [p('', 'As built'), p('dual', 'One each side', 500, { kw: 0.01 }), p('quad', 'Four pipes', 900, { kw: 0.015 }), p('six', 'Six pipes', 1300, { kw: 0.018 }), p('center', 'Two in the middle', 800, { kw: 0.015 }), p('cannon', 'Cannon', 600, { kw: 0.015 }), p('side', 'Side pipes', 1500, { kw: 0.02 }), p('fender', 'Out of the front wing', 1700, { kw: 0.025 }), p('jet', 'Jet pipe', 2600, { kw: 0.03, kg: 18 }), p('bosozoku', 'Bamboo pipes', 1100, { kw: -0.01 }), p('stack', 'Truck stacks', 1000, { kg: 14 })] },
  cage: { name: 'Cage', group: 'inside', at: 'side', list: [p('', 'None'), p('half', 'Half cage', 900, { kg: 14, grip: 0.004 }), p('cage', 'Roll cage', 1800, { kg: 28, grip: 0.008 }), p('cross', 'Cross-braced cage', 2900, { kg: 34, grip: 0.013 })] },
};
export const GROUPS = { front: 'Front', bonnet: 'Bonnet', sides: 'Sides', roof: 'Roof', back: 'Back', inside: 'Inside' };
export const inGroup = (g) => Object.keys(PARTS).filter((k) => PARTS[k].group === g);

/** Looks from before the places were split up: which place each old part went to. */
const MOVED = {
  bumperF: { lip: { lip: 'lip' }, splitter: { lip: 'splitter' }, canards: { lip: 'splitter', canard: 'two' }, bull: { guard: 'bull' }, lamps: { lamps: 'four' }, chrome: { guard: 'chrome' } },
  bumperR: { chute: { extra: 'chute' }, chrome: { barR: 'chrome' }, flaps: { flaps: 'red' } }, skirts: { steps: { steps: 'steps' } }, hood: { scoop: { scoop: 'scoop' }, shaker: { scoop: 'shaker' }, vents: { vents: 'vents' } },
  roof: { scoop: { roofT: 'scoop' }, taxi: { roofT: 'taxi' }, siren: { roofT: 'siren' }, bar: { roofF: 'bar' }, fins: { roofR: 'fins' } }, spoiler: { duck: { spoiler: 'none', decklip: 'duck' }, lip: { spoiler: 'none', decklip: 'lip' }, whale: { spoiler: 'none', decklip: 'whale' } },
};
/** Brings a look from an older save up to date. */
export function mendLook(look) { for (const [k, m] of Object.entries(MOVED)) { const to = m[look[k]]; if (to) { look[k] = ''; Object.assign(look, to); } } delete look.bumperF; for (const [k, g] of Object.entries(PARTS)) if (look[k] && !g.list.some((x) => x.id === look[k])) look[k] = ''; return look; }
/** The same for what has been paid for. */
export const mendGot = (got) => [...new Set(got.flatMap((key) => { const [k, v] = key.split(':'), to = MOVED[k]?.[v]; return to ? Object.entries(to).filter(([, x]) => x !== 'none').map(([a, x]) => `${a}:${x}`) : [key]; }))];
export const FINISH = [['gloss', 'Gloss', 0], ['metal', 'Metallic', 300], ['pearl', 'Two-tone pearl', 1200], ['candy', 'Candy', 900], ['satin', 'Satin', 600], ['matte', 'Matt', 500], ['chrome', 'Chrome', 3000]];
export const LIVERY = [['', 'Plain', 0], ['stripes', 'Two stripes', 250], ['stripe', 'One wide stripe', 200], ['two', 'Two-tone', 400], ['side', 'Side stripe', 200], ['slash', 'Slash', 500], ['split', 'Half and half', 500], ['flames', 'Flames', 900], ['check', 'Chequers', 500], ['fade', 'Fade', 600], ['camo', 'Camouflage', 700], ['drip', 'Rally blocks', 600]];
export const TYRES = [['', 'Black', 0], ['white', 'White wall', 150], ['red', 'Red line', 150], ['letters', 'White letters', 200]];
export const NEON = [['', 'Off', 0], ['under', 'Under the car', 800], ['wheels', 'In the wheels', 700], ['both', 'Under and wheels', 1400], ['pulse', 'Breathing', 1600], ['rainbow', 'Rainbow', 2500]];
export const COLORS = ['#f4f4f0', '#c9cdd2', '#8d949b', '#4c5258', '#17181b', '#3a0d10', '#8d1119', '#c8171e', '#e2401c', '#ee7a12', '#f2b10e', '#f3df3a', '#b6cf2b', '#4f9a2e', '#17603a', '#0f3b2a', '#12807c', '#4cb5c9', '#7fb9e6', '#2b6fd0', '#1b3fa4', '#141f52', '#4b2a8a', '#8a3fb0', '#d1489b', '#f0a2b8', '#8a5a34', '#c9ab7a', '#e9dfc4', '#5d6a48'];
export const GLOWS = ['#ff2a2a', '#ff6a00', '#ffd000', '#6dff2e', '#00ff9d', '#00e5ff', '#1f6bff', '#8a2bff', '#ff27d4', '#ffffff'];
