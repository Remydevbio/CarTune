import { Fn, If, float, vec2, vec3, vec4, mix, smoothstep, step, abs, fract, floor, sin, cos, max, min, clamp, hash, length, fwidth, dFdx, dFdy, pow, mx_noise_float, mx_worley_noise_float } from 'three/tsl';
/**
 * Patterns and multicolour paint, drawn from the place on the car, so they run across any mix of pieces and need no pictures.
 * Which one is drawn is a uniform. Graphics drivers take long to get ready for all of them at once, so the paint of a car only holds those it uses.
 */
export const LIV = ['', 'stripes', 'stripe', 'two', 'side', 'slash', 'split', 'flames', 'check', 'fade', 'camo', 'drip', 'sash', 'chevron', 'zebra', 'tiger', 'leopard', 'hex', 'dots', 'halftone', 'shards', 'bolt', 'wave', 'pixels', 'splash', 'sun', 'tartan', 'topo', 'band', 'nose', 'spear', 'scales'];
export const MIX = ['', 'long', 'high', 'across', 'slant', 'ring', 'bands', 'flip', 'shift', 'marble', 'splat', 'smoke', 'galaxy', 'oil', 'heat', 'rainbow'];
export const RIMPAT = ['', 'fade', 'every', 'flank', 'half', 'cake', 'swirl', 'rings', 'rainbow'];
/** What the paint for some looks must be able to do: patterns, blends, patterns on rims (their numbers), and whether there are stickers. `id` is the same for the same needs. */
export function uses(looks) { const of = (l, k) => [...new Set(looks.map((x) => l.indexOf(x[k] ?? '')).filter((i) => i > 0))].sort((a, b) => a - b), use = { liv: of(LIV, 'livery'), mix: of(MIX, 'mix'), rim: of(RIMPAT, 'rimPat'), stick: looks.some((x) => x.stickers?.length || x.plate) }; use.id = JSON.stringify(use); return use; }
/** Runs the branch whose number the uniform has. only: the numbers that can come up; all if there is no such list. */
const which = (id, list, only) => { let c = null; for (const [n, f] of list) { if (only && !only.includes(n)) continue; const is = abs(id.sub(n)).lessThan(0.5); c = c ? c.ElseIf(is, f) : If(is, f); } }, sat = (v) => clamp(v, 0, 1);
/** Colours of the rainbow at h (1 = once round), for light that adds up. */
const hue = (h) => pow(cos(vec3(h, h.sub(0.333), h.sub(0.667)).mul(6.2832)).mul(0.5).add(0.5), vec3(1.7));

/** How much of a place is second colour (x) and how much is the line round it (y). u.z: front axle, rear axle, waist, roof; u.lsize: how large the pattern is. */
export const pattern = (p, n, u, only) => (only && !only.length ? vec2(0) : Fn(() => {
  const z = p.z, x = p.x, ax = abs(x), y = p.y, zF = u.z.x, zR = u.z.y, belt = u.z.z, L = zF.sub(zR), S = u.lsize, up = smoothstep(0.35, 0.6, n.y), w = length(fwidth(p)).mul(0.42).add(1e-5).toVar(), flat = step(0.12, abs(n.y).add(abs(n.z)));
  // d: distance to the edge in metres, below 0 inside. on: where the pattern may be at all. c: for those that are no clean shape
  const d = float(1).toVar(), on = float(1).toVar(), c = float(-1).toVar(), q = p.div(S), top = step(max(abs(n.x), abs(n.z)), n.y), end = step(abs(n.x), abs(n.z)).mul(top.oneMinus()), g = mix(vec2(q.z, mix(q.y, q.x, top)), vec2(q.x, q.y), end), wave = (f, a) => sin(z.mul(f)).mul(a), even = (e) => { const v = e.toVar(); return v.div(length(vec2(dFdx(v), dFdy(v))).add(1e-6)).mul(w).mul(1.7); }; // the same in metres, whatever its slope
  which(u.livery, [
    [1, () => { d.assign(abs(ax.sub(0.19)).sub(S.mul(0.095))); on.assign(flat); }],
    [2, () => { d.assign(min(ax.sub(S.mul(0.24)), abs(ax.sub(S.mul(0.24).add(0.06))).sub(0.018))); on.assign(flat); }],
    [3, () => { d.assign(belt.sub(0.13).sub(y).add(sin(z.mul(1.1).add(0.5)).mul(0.025)).add(S.sub(1).mul(0.35))); }],
    [4, () => { const s = belt.sub(0.3); d.assign(min(abs(y.sub(s)).sub(S.mul(0.045)), abs(y.sub(s.sub(S.mul(0.045).add(0.04)))).sub(0.012))); on.assign(up.oneMinus()); }],
    [5, () => { const s = z.sub(y.mul(0.75)); d.assign(min(abs(s.add(0.25)).sub(S.mul(0.24)), abs(s.add(S.mul(0.24).add(0.44))).sub(0.06)).mul(0.8)); }],
    [6, () => { d.assign(x); }],
    [7, () => { const t = zF.add(0.75).sub(z).div(L.mul(0.95).mul(S)), k = max(y, ax.mul(0.9)).mul(7.5).add(sin(z.mul(2.6)).mul(0.32)).add(t.mul(0.6)), tri = float(1).sub(abs(fract(k).sub(0.5)).mul(2)), lick = pow(tri, 1.6).mul(hash(floor(k).add(31)).mul(0.5).add(0.34)).add(0.3); d.assign(even(t.sub(lick))); }],
    [8, () => { const cell = floor(q.z.mul(9)).add(floor(max(q.y, abs(q.x).mul(up)).mul(9))); c.assign(step(0.5, fract(cell.mul(0.5))).mul(smoothstep(-0.15, 0.1, zR.add(L.mul(0.42)).sub(z)))); }],
    [9, () => { c.assign(smoothstep(zF.sub(0.2), zR.add(0.1), z)); }],
    [10, () => { const a = vec2(q.z.mul(2.1), q.y.mul(2.6).add(abs(q.x).mul(1.7))), blob = sin(a.x.mul(3.1).add(sin(a.y.mul(2.3)).mul(1.4))).add(sin(a.y.mul(3.7).add(sin(a.x.mul(1.9).add(1)).mul(1.6)))); d.assign(even(float(0.25).sub(blob))); }],
    [11, () => { d.assign(min(z.sub(zR.add(L.mul(0.2)).add(y.mul(0.5))), y.sub(belt.sub(0.32)))); }],
    [12, () => { const s = q.z.add(mix(q.y, abs(q.x), top).mul(0.7)).mul(1.7); d.assign(abs(fract(s).sub(0.5)).sub(0.2).div(2.1).mul(S)); }],
    [13, () => { const s = q.z.add(mix(abs(q.y.sub(belt.mul(0.62).div(S))), abs(q.x), top).mul(0.95)).mul(1.9); d.assign(abs(fract(s).sub(0.5)).sub(0.21).div(2.6).mul(S)); }],
    [14, () => { const v = sin(q.z.mul(15).add(mx_noise_float(q.mul(2.3)).mul(6)).add(q.y.mul(2))); d.assign(even(v.sub(0.05))); }],
    [15, () => { const side = mix(q.y.sub(belt.mul(0.6).div(S)).mul(2.2), abs(q.x).mul(1.5), top), v = abs(fract(q.z.mul(3.4).add(mx_noise_float(q.mul(vec3(3, 3.4, 2.2))).mul(0.85))).sub(0.5)); d.assign(even(v.sub(sat(abs(side)).mul(0.24).add(0.015)))); }],
    [16, () => { const f = mx_worley_noise_float(q.mul(6.5)), h = mx_noise_float(q.mul(9)); d.assign(even(max(abs(f.sub(0.36)).sub(0.1), h.sub(0.18).mul(0.8)))); }],
    [17, () => { const s = vec2(1, 1.7320508), a = g.mul(7), h1 = a.sub(floor(a.div(s).add(0.5)).mul(s)), b = a.sub(s.mul(0.5)), h2 = b.sub(floor(b.div(s).add(0.5)).mul(s)), h = abs(mix(h2, h1, step(length(h1), length(h2)))), e = max(h.x, h.x.mul(0.5).add(h.y.mul(0.8660254))); d.assign(float(0.43).sub(e).mul(S).div(7)); }],
    [18, () => { const a = g.mul(6.2), row = floor(a.y), b = fract(vec2(a.x.add(row.mul(0.5)), a.y)).sub(0.5); d.assign(length(b).sub(0.27).mul(S).div(6.2)); }],
    [19, () => { const a = g.mul(13), row = floor(a.y), b = fract(vec2(a.x.add(row.mul(0.5)), a.y)).sub(0.5), t = sat(zF.add(0.4).sub(z).div(L.add(0.9))); d.assign(length(b).sub(t.mul(0.74)).mul(S).div(13)); }],
    [20, () => { const a = g.mul(3.1), s = vec2(a.x.sub(a.y.mul(0.5)), a.y), cell = floor(s), f = fract(s), half = step(1, f.x.add(f.y)), r = hash(cell.x.add(cell.y.mul(37.7)).add(half.mul(91.3)).add(211)), rim = min(min(mix(f.x, f.x.oneMinus(), half), mix(f.y, f.y.oneMinus(), half)), abs(f.x.add(f.y).sub(1)).mul(0.7)); c.assign(step(r, 0.42)); d.assign(rim.mul(S).div(3.1)); }],
    [21, () => { const k = S.mul(0.62), t = fract(z.div(k)), tri = min(t.div(0.72), t.oneMinus().div(0.28)), yc = belt.mul(0.64).add(tri.sub(0.5).mul(0.3)), th = float(0.075).mul(S).mul(smoothstep(zR.sub(0.5), zF.add(0.5), z).mul(0.85).add(0.3)); d.assign(abs(y.sub(yc)).sub(th).mul(mix(float(0.52), float(0.84), step(t, 0.72)))); on.assign(up.oneMinus()); }],
    [22, () => { const e = belt.mul(0.52).add(wave(3.1, 0.07)).add(wave(6.7, 0.025)), a = y.sub(e).div(S.mul(0.5).add(0.5)); d.assign(min(a, min(abs(a.sub(0.085)).sub(0.022), abs(a.sub(0.16)).sub(0.011)))); }],
    [23, () => { const a = floor(g.mul(13)), t = sat(zF.add(0.2).sub(z).div(L.add(0.6))); c.assign(step(hash(a.x.mul(17.3).add(a.y.mul(131.9)).add(4000)), t.mul(t).mul(1.5))); }],
    [24, () => { const e = z.sub(zF.sub(S.mul(0.95))).add(mx_noise_float(p.mul(2.6)).mul(0.5)).add(mx_noise_float(p.mul(8)).mul(0.16)), drop = mx_worley_noise_float(p.mul(5)).sub(sat(e.add(0.95)).mul(0.24)).mul(0.17); d.assign(min(e.negate().mul(0.6), drop)); }],
    [25, () => { const a = mix(vec2(z.sub(zF.sub(0.35)), y.sub(0.35)), vec2(z.sub(zF.sub(0.35)), x), top), r = length(a), t = a.y.atan(a.x).div(6.2832).mul(16); d.assign(min(abs(fract(t).sub(0.5)).sub(0.25).mul(r).mul(0.38), r.sub(S.mul(0.24)))); }],
    [26, () => { const bar = (v, f) => step(abs(fract(v.mul(f)).sub(0.5)), 0.2).mul(0.42), thin = (v, f) => step(abs(fract(v.mul(f).add(0.5)).sub(0.5)), 0.035).mul(0.75); c.assign(sat(bar(g.x, 3.4).add(bar(g.y, 3.4)).add(max(thin(g.x, 3.4), thin(g.y, 3.4))))); }],
    [27, () => { const v = mx_noise_float(q.mul(1.7)).mul(5.5); d.assign(even(abs(fract(v).sub(0.5)).sub(0.07))); }],
    [28, () => { const a = abs(z.add(0.1)), b = S.mul(0.3); d.assign(min(a.sub(b), abs(a.sub(b.add(0.085))).sub(0.022))); }],
    [29, () => { d.assign(zF.sub(S.mul(0.42)).add(y.mul(0.3)).sub(z)); }],
    [30, () => { const t = sat(zF.sub(0.42).sub(z).div(L.sub(0.1))), yc = belt.mul(0.66).sub(t.mul(0.05)), h = pow(t, 0.62).mul(0.2).mul(S); d.assign(abs(y.sub(yc)).sub(h).add(step(t, 0.001))); on.assign(up.oneMinus()); }],
    [31, () => { const a = g.mul(8.5), row = floor(a.y), b = vec2(fract(a.x.add(row.mul(0.5))).sub(0.5), fract(a.y)); d.assign(abs(length(vec2(b.x, b.y.sub(1))).sub(0.72)).sub(0.09).mul(S).div(8.5)); }],
  ], only);
  const own = step(0, c), clean = sat(float(0.5).sub(d.div(w.mul(2)))), lw = u.line.w, line = sat(float(0.5).sub(abs(d.sub(lw)).sub(lw).div(w.mul(2)))).mul(step(1e-4, lw)).mul(max(own.oneMinus(), step(abs(u.livery.sub(20)), 0.5))); return vec2(mix(clean, c, own), line).mul(on).mul(step(0.5, u.livery));
})());

/** The paint itself when it has more than one colour. nv: 1 seen straight on, 0 along the metal. */
export const blend = (p, nv, u, only) => (only && !only.length ? vec3(u.c1) : Fn(() => {
  const c1 = u.c1, a = u.mA.xyz, b = u.mB.xyz, three = u.mB.w, zF = u.z.x, zR = u.z.y, long = sat(zF.add(0.75).sub(p.z).div(zF.sub(zR).add(1.5))), high = sat(p.y.sub(0.22).div(u.z.w.sub(0.3))), at = (t) => mix(mix(c1, a, t), mix(mix(c1, a, sat(t.mul(2))), b, sat(t.mul(2).sub(1))), three), turn = pow(nv.oneMinus(), 0.8), c = vec3(c1).toVar();
  which(u.mix, [
    [1, () => { c.assign(at(smoothstep(0.04, 0.96, long))); }], [2, () => { c.assign(at(smoothstep(0, 1, high))); }], [3, () => { c.assign(at(smoothstep(-0.8, 0.8, p.x))); }], [4, () => { c.assign(at(smoothstep(0.05, 0.95, long.mul(0.72).add(high.mul(0.28))))); }],
    [5, () => { c.assign(at(smoothstep(0.15, 1.9, length(p.sub(vec3(0, 0.6, 0)))))); }], [6, () => { const t = mix(step(0.5, long), floor(long.mul(2.999)).mul(0.5), three); c.assign(at(t)); }],
    [7, () => { c.assign(at(smoothstep(0.08, 0.85, turn))); }], [8, () => { c.assign(at(fract(long.mul(0.6).add(turn.mul(0.75))).mul(2).sub(1).abs().oneMinus())); }],
    [9, () => { const v = sin(p.z.mul(2.6).add(p.y.mul(3.5)).add(mx_noise_float(p.mul(2.1)).mul(6.5)).add(mx_noise_float(p.mul(5.3)).mul(2))); c.assign(at(smoothstep(-0.9, 0.9, v))); }],
    [10, () => { const f = mx_worley_noise_float(p.mul(5.5)), g = mx_worley_noise_float(p.mul(13).add(7)); c.assign(mix(mix(c1, a, step(f, 0.24)), mix(a, b, three), step(g, 0.17))); }],
    [11, () => { const v = mx_noise_float(p.mul(1.6)).mul(0.6).add(mx_noise_float(p.mul(3.7)).mul(0.3)).add(mx_noise_float(p.mul(8.1)).mul(0.15)); c.assign(at(smoothstep(-0.35, 0.45, v))); }],
    [12, () => { const v = mx_noise_float(p.mul(1.9)).add(mx_noise_float(p.mul(4.4)).mul(0.5)), s = floor(p.mul(95)), r = hash(s.x.add(s.y.mul(57.3)).add(s.z.mul(131.7)).add(60000)), star = step(0.9965, r).mul(hash(r.mul(9999)).mul(0.8).add(0.2)); c.assign(mix(mix(c1, a, smoothstep(-0.25, 0.55, v)), mix(a, b, three), smoothstep(0.3, 0.9, v)).add(star.mul(1.4))); }],
    [13, () => { const v = mx_noise_float(p.mul(1.8)); c.assign(mix(c1.mul(0.35), hue(turn.mul(1.1).add(v.mul(0.7)).add(0.1)), turn.mul(0.45).add(0.4))); }],
    [14, () => { const t = long.add(mx_noise_float(p.mul(2.4)).mul(0.09)).add(turn.mul(0.12)); c.assign(mix(c1, vec3(0.62, 0.36, 0.1), smoothstep(0.3, 0.45, t))); c.assign(mix(c, vec3(0.42, 0.07, 0.3), smoothstep(0.45, 0.62, t))); c.assign(mix(c, vec3(0.03, 0.12, 0.6), smoothstep(0.62, 0.78, t))); c.assign(mix(c, vec3(0.06, 0.45, 0.6), smoothstep(0.8, 1, t))); }],
    [15, () => { c.assign(hue(long.mul(0.95).add(p.y.mul(0.12)))); }],
  ], only); return c;
})());

/** The colours on a rim. share: 1 at the tyre, 0 in the middle; part: 1 and 7 spokes, 2 lip, 3 barrel, 4 hub, 5 cap, 6 nuts; 0 for the rim of a model, 8 for its other colours. w: a pixel in shares. Returns the colour and how much of the old one it covers. */
export const rimPaint = (was, p, n, share, part, rear, u, w, only) => Fn(() => {
  const is = (v) => step(abs(part.sub(v)), 0.5), own = is(0), ang = p.z.atan(p.y).div(6.2832), k = float(0).toVar(), c = vec3(was).toVar(), put = (col, m) => { c.assign(mix(c, col.xyz, m.mul(col.w))); k.assign(max(k, m.mul(col.w))); }, skin = max(max(is(1), is(7)), max(max(is(2), is(4)), own)), band = (e) => sat(share.sub(e).div(w).add(0.5));
  put(u.rimBack, rear.mul(skin)); const t = float(0).toVar();
  which(u.rimPat, [
    [1, () => { t.assign(smoothstep(0.25, 0.95, share)); }], [2, () => { t.assign(max(is(7), own.mul(step(0.5, fract(ang.mul(5)))))); }], [3, () => { t.assign(max(is(1), max(is(7), own)).mul(step(abs(n.x), 0.72))); }], [4, () => { t.assign(step(0, p.z)); }],
    [5, () => { t.assign(step(0.5, fract(ang.mul(6)))); }], [6, () => { t.assign(step(0.5, fract(ang.mul(5).add(share.mul(0.9))))); }], [7, () => { t.assign(step(0.5, fract(share.mul(4.5)))); }],
    [8, () => { c.assign(mix(c, hue(ang.add(share.mul(0.25))), skin)); k.assign(max(k, skin)); }],
  ], only); if (!only || only.length) put(u.rim2, t.mul(skin).mul(step(abs(u.rimPat.sub(8)), 0.5).oneMinus()));
  put(u.rimIn, is(3)); put(u.rimCap, max(is(5), max(own, is(8)).mul(step(share, 0.2)))); put(u.rimNut, is(6)); put(u.rimLip, band(u.rimLipW.oneMinus()).mul(is(3).oneMinus()).mul(is(6).oneMinus())); put(u.rimLine, sat(float(0.5).sub(abs(share.sub(u.rimLineAt)).sub(0.013).div(w))).mul(is(3).oneMinus())); return vec4(c, k);
})();
