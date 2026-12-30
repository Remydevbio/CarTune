/**
 * Everything on a car that is only for the eye: colours of single parts, multicolour paint, rims, trim, glass and smoke.
 * Prices in coins. Whatever is bought for a car stays with it, and its colour can then be changed as often as one likes.
 */
/** Parts of the body that can have a colour of their own. `no` is the number the material knows them by. */
export const ZONES = {
  hood: { name: 'Bonnet', price: 300, no: 1, at: 'hood' }, roof: { name: 'Roof', price: 300, no: 2, at: 'roof' }, boot: { name: 'Boot', price: 250, no: 3, at: 'rear' }, door: { name: 'Doors', price: 300, no: 4, at: 'side' }, wingF: { name: 'Front wings', price: 250, no: 10, at: 'front' }, wingR: { name: 'Rear sides', price: 250, no: 11, at: 'rear' },
  bumperF: { name: 'Front bumper', price: 250, no: 5, at: 'front' }, bumperR: { name: 'Rear bumper', price: 250, no: 6, at: 'rear' }, mirror: { name: 'Mirrors', price: 120, no: 7, at: 'side' }, wing: { name: 'Spoiler', price: 200, no: 8, at: 'rear' }, aero: { name: 'Lips and skirts', price: 200, no: 9, at: 'front' },
};
/** Which of them a part of the wreck belongs to. */
const OF = { hood: 1, boot: 3, door: 4, doorB: 4, bumperF: 5, bumperR: 6, mirror: 7, wing: 8, lip: 9, skirt: 9, diffuser: 9, fenderF: 10, fenderR: 11 };
export const zoneOf = (part) => { const n = part.replace('+', ''); return OF[n] ?? OF[n.replace(/[LR]$/, '')] ?? 0; };
/** The numbers of the turning part of a wheel, in front and at the back. */
export const RIM_F = 16, RIM_R = 17;
/** The same for the wheels of an imported model: its main rim colour in front, at the back, its other colours in front, at the back, and its tyre. */
export const OWN_RIM = [20, 21, 22, 23, 24];
export const TONE_FINISH = [['', 'As the car', 0], ['gloss', 'Gloss', 100], ['metal', 'Metallic', 150], ['satin', 'Satin', 150], ['matte', 'Matt', 150], ['chrome', 'Chrome', 600], ['carbon', 'Carbon', 700]];
/** Colours that change over the car. They all start from the colour of the car and use the second one, and a third if there is one. */
export const MIXES = [['', 'One colour', 0], ['long', 'Front to back', 600], ['high', 'Bottom to top', 600], ['across', 'Left to right', 600], ['slant', 'Slanting', 700], ['ring', 'From the middle', 700], ['bands', 'Hard bands', 800], ['flip', 'Chameleon', 1800], ['shift', 'Chameleon fade', 2200], ['marble', 'Marble', 1200], ['splat', 'Paint drops', 900], ['smoke', 'Smoke', 1100], ['galaxy', 'Galaxy', 2400], ['oil', 'Oil film', 2600], ['heat', 'Burnt steel', 1900], ['rainbow', 'Rainbow', 2000]];
/** Effects that bring their own colours. */
export const FIXED = ['oil', 'heat', 'rainbow'];
export const TRIM = { chrome: { name: 'Chrome parts', price: 400 }, black: { name: 'Black trim', price: 250 }, grille: { name: 'Grille', price: 200 }, carbon: { name: 'Carbon parts', price: 250 }, steel: { name: 'Motor and steel', price: 200 }, seat: { name: 'Seats', price: 200 }, cabin: { name: 'Inside', price: 150 }, tail: { name: 'Tail lamps', price: 200 }, disc: { name: 'Brake discs', price: 150 } };
export const RIM_PARTS = { rimLip: { name: 'Border', price: 300, note: 'The edge next to the tyre' }, rimLine: { name: 'Thin line', price: 200, note: 'A ring you can move in and out' }, rimIn: { name: 'Inner ring', price: 200, note: 'What you see behind the spokes' }, rimCap: { name: 'Centre cap', price: 120, note: 'The middle of the wheel' }, rimNut: { name: 'Nuts', price: 100, note: 'Wheel nuts and rim bolts' }, rimColorB: { name: 'Rear rims', price: 300, note: 'Another colour at the back' } };
export const RIM_FINISH = [['', 'Metallic', 0], ['gloss', 'Gloss paint', 150], ['satin', 'Satin', 200], ['matte', 'Matt', 200], ['chrome', 'Chrome', 900]];
export const RIM_PATTERN = [['', 'One colour', 0], ['fade', 'Fade to the edge', 400], ['every', 'Every other spoke', 450], ['flank', 'Sides of the spokes', 450], ['half', 'Half and half', 350], ['cake', 'Slices', 500], ['swirl', 'Swirl', 600], ['rings', 'Rings', 500], ['rainbow', 'Rainbow', 1200]];
/** Single prices: [name, price]. */
export const ONCE = { line: ['line round the pattern', 250], wallColor: ['tyre wall colour', 150], glassColor: ['coloured windows', 400], tyreColor: ['tyre colour', 400], plate: ['number plate', 150], plateColor: ['plate colour', 100], rimB: ['other rims at the back', 200] };
export const SMOKE = [['', 'White', 0], ['color', 'Coloured', 900], ['two', 'Two colours', 1300], ['rainbow', 'Rainbow', 2200]];
/** Everything of this kind that a look uses: [[key it is remembered by, name, price]]. */
export function extras(look, { rims = [], stickers = {} } = {}) {
  const out = [], add = (key, name, price) => price > 0 && out.push([key, name, price]), of = (l, id) => l.find((x) => x[0] === id); for (const k in look.tone ?? {}) if (ZONES[k]) add(`tone:${k}`, `${ZONES[k].name} in another colour`, ZONES[k].price); for (const [k, f] of Object.entries(look.toneFin ?? {})) { const t = of(TONE_FINISH, f); if (t && ZONES[k]) add(`tfin:${k}:${f}`, `${t[1]} for ${ZONES[k].name.toLowerCase()}`, t[2]); }
  for (const k in look.trim ?? {}) if (TRIM[k]) add(`trim:${k}`, TRIM[k].name, TRIM[k].price); for (const k in look.own ?? {}) add(`own:${k}`, 'Colour of the model', OWN_PRICE); for (const [k, p] of Object.entries(RIM_PARTS)) if (look[k]) add(k, `Rims: ${p.name.toLowerCase()}`, p.price); for (const [k, l, n] of [['rimFinish', RIM_FINISH, 'rims'], ['rimPat', RIM_PATTERN, 'on the rims'], ['mix', MIXES, 'paint'], ['smoke', SMOKE, 'tyre smoke']]) { const t = look[k] && of(l, look[k]); if (t) add(`${k}:${look[k]}`, `${t[1]} ${n}`, t[2]); }
  for (const [k, [name, price]] of Object.entries(ONCE)) if (look[k]) add(k, name[0].toUpperCase() + name.slice(1), price); if (look.rimB) { const r = rims.find((x) => x.id === look.rimB); add(`rim:${look.rimB}`, `${r?.name ?? 'Rims'} rims`, r?.price ?? 0); } for (const id of new Set((look.stickers ?? []).map((s) => s.id))) { const s = stickers[id]; if (s) add(`sticker:${id}`, `Sticker ${s.name}`, s.price); } return out;
}
/** What one colour of an imported model costs to change. Its own colours are always free. */
export const OWN_PRICE = 150;
export const RIM_COLORS = ['#b9bdc2', '#e8e4d8', '#ffffff', '#1b1c1e', '#6b6f75', '#c9a24a', '#8a5a2b', '#b87333', '#c8171e', '#ee7a12', '#f3df3a', '#9be22e', '#17603a', '#12b5a6', '#2b6fd0', '#1b2f8a', '#8a3fb0', '#ff4fb0'];
/** Everything that changes only colours and pictures: a car need not be built again for it. */
export const SKIN = ['paint', 'second', 'finish', 'livery', 'lsize', 'line', 'lineW', 'mix', 'mixA', 'mixB', 'tone', 'toneFin', 'toneOver', 'trim', 'own', 'rimColor', 'rimFinish', 'rimLip', 'rimLipW', 'rimLine', 'rimLineAt', 'rimIn', 'rimCap', 'rimNut', 'rimPat', 'rimSecond', 'rimColorB', 'caliper', 'wall', 'wallColor', 'neonColor', 'neon2', 'glass', 'glassColor', 'smoke', 'smokeA', 'smokeB', 'plate', 'plateColor', 'plateInk', 'stickers', 'tune', 'name', 'lampColor'];
/** Values inside a look, also those a level down: 'tone.hood'. An empty value takes the entry out. */
export const peek = (o, path) => path.split('.').reduce((a, k) => a?.[k], o);
export function poke(o, path, v) { const [k, sub] = path.split('.'); if (!sub) { if (v === '' || v == null) delete o[k]; else o[k] = v; return o; } const in_ = { ...o[k] }; if (v === '' || v == null) delete in_[sub]; else in_[sub] = v; if (Object.keys(in_).length) o[k] = in_; else delete o[k]; return o; }
