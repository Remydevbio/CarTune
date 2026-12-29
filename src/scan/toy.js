import { fit, refit, scoop } from './fit.js';
import { plain, lay, deep } from './flat.js';
import { gather, sort, rgb, hex, matt } from './redraw.js';
import { panes, soften } from './panes.js';
import { wheelLook, bolted } from './extras.js';
import { scaleSpec } from '../data/toys.js';
import { squeeze } from '../car/runs.js';
import { within } from '../car/soup.js';
/** Lower edge of the side windows: [from the middle of the cabin, height]. */
function sills(side) { const out = []; for (const P of side) { const z = P.map((p) => p[0]), a = Math.min(...z), b = Math.max(...z); for (let i = 1; i < 6; i++) { const x = a + ((b - a) * i) / 6, y = []; P.forEach((p, j) => { const q = P[(j + 1) % P.length]; if (p[0] > x !== q[0] > x) y.push(p[1] + ((q[1] - p[1]) * (x - p[0])) / (q[0] - p[0])); }); if (y.length) out.push([x, Math.min(...y)]); } } return out; }
/** Fewer digits, so that a car stays small in the save. */
const tidy = (o) => JSON.parse(JSON.stringify(o, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v)));
/** Puts the sorted sheets into one picture, enlarged with smooth edges: {w, h, runs, at}. */
export function pack(sheets, pal, W, g, e = 0.003) {
  const [A, B, C, D, E] = sheets, u = A.d / e, S = sheets.map((s) => [Math.ceil(s.w * u), Math.ceil(s.h * u)]), w = Math.max(S[0][0], S[2][0], S[3][0] + S[4][0]), h = S[0][1] + S[1][1] + S[2][1] + Math.max(S[3][1], S[4][1]), at = [[0, 0], [0, S[0][1]], [0, S[0][1] + S[1][1]], [0, S[0][1] + S[1][1] + S[2][1]], [S[3][0], S[0][1] + S[1][1] + S[2][1]]], T = new Uint8Array(w * h), N = pal.length, mid = (g.zC + g.zD) / 2; void B; void D; void E; void C;
  sheets.forEach((s, i) => {
    // nothing of the glass is painted: the windows are cut out of the surface
    const near = (q) => { if (s.K[q] < 0) return false; const x = s.P[q * 3], y = s.P[q * 3 + 1], z = s.P[q * 3 + 2] - mid; if (Math.abs(s.N[q * 3]) > 0.35 && W.side.some((P) => within(P, z, y) < 0.03)) return true; for (const [P, f] of [[W.front, 1], [W.rear, -1]]) if (P && f * z > 0 && s.K[q] >= 30 && within(P.pts, x, P.on === 'top' ? z : y) < 0.035) return true; return false; };
    const L = s.T.slice(), m = s.w * s.h; for (let q = 0; q < m; q++) if (L[q] !== 255 && near(q)) L[q] = 0;
    // dots outside the car take what is next to them, so that no edge shows
    for (let r = 0; r < 6; r++) { const M = L.slice(); for (let q = 0; q < m; q++) if (L[q] === 255) { const x = q % s.w; for (const [p, ok] of [[q - 1, x > 0], [q + 1, x < s.w - 1], [q - s.w, q >= s.w], [q + s.w, q < m - s.w]]) if (ok && L[p] !== 255) { M[q] = L[p]; break; } } L.set(M); }
    const F = []; for (let k = 0; k < N; k++) { const a = new Float32Array(m); let n = 0; for (let q = 0; q < m; q++) if (L[q] === k || (k === 0 && L[q] === 255)) { a[q] = 1; n++; } F.push(n ? soften(a, s.w, s.h, 1) : null); }
    const [ox, oy] = at[i], [sw, sh] = S[i]; for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) { const X = Math.min(s.w - 1.001, Math.max(0, (x + 0.5) / u - 0.5)), Y = Math.min(s.h - 1.001, Math.max(0, (y + 0.5) / u - 0.5)), a = X | 0, b = Y | 0, fx = X - a, fy = Y - b, q = b * s.w + a, t = L[q]; if (L[q + 1] === t && L[q + s.w] === t && L[q + s.w + 1] === t) { T[(oy + y) * w + ox + x] = t === 255 ? 0 : t; continue; } let bk = 0, bv = -1; for (let k = 0; k < N; k++) { const f = F[k]; if (!f) continue; const v = (f[q] * (1 - fx) + f[q + 1] * fx) * (1 - fy) + (f[q + s.w] * (1 - fx) + f[q + s.w + 1] * fx) * fy; if (v > bv) { bv = v; bk = k; } } T[(oy + y) * w + ox + x] = bk; }
  });
  return { w, h, runs: squeeze(T), pal: pal.map((p) => ({ c: rgb(p.c).map((v) => +v.toFixed(4)), metal: p.chrome ? 0.6 : 0, rough: p.dark ? 0.5 : p.chrome ? 0.26 : 0.34 })), at: sheets.map((s, i) => { const kx = 1 / s.d / s.w, X = (1 - s.u0 / s.d) * u + at[i][0], Y = (s.h - 1 - 1 + s.v0 / s.d) * u + at[i][1]; void kx; return [(s.us / s.d) * u / w, X / w, (-s.vs / s.d) * u / h, Y / h]; }) };
}
/** A scoop hides the middle of the bonnet, and from the side only the edges show: the bonnet lies as low as they do there, and the scoop reaches down to it. Its upper edge stays. */
function sink(spec) { const F = spec.front; if (!F.hat) return; const top = () => { const g = plain(spec).g; return g.H(0, g.zC + (g.zTip - g.zC) * F.hat.at); }, a = top(); F.hood[1] = Math.min(F.hood[1], F.belt[1] - 0.015); F.crown = 0.012; const h = F.hat.h + a - top(); F.hat.dip = (F.hat.dip * F.hat.h + (h - F.hat.h) * 0.45) / h; F.hat.h = h; }
/** Photographs with known cameras in, a car of the game out. */
export function redraw(B, { extra = [], say = () => {}, d = 0.006 } = {}) {
  const R = fit(B, { extra, say: (k) => say('shape', k * 0.75) }); return finishToy(R, { say, d }).toy;
}
export function finishToy(R, { say = () => {}, d = 0.006 } = {}) {
  let wheel = {}; const sheet = (e) => { const A = plain(R.spec), L = lay(A.mesh, A.box, e), G = gather(L, R.views, deep(A.whole, R.views), { low: Math.max(A.g.rF, A.g.rR) * 1.4 }), pal = sort(L, G, { wheels: [[A.g.zFA, A.g.rF], [A.g.zRA, A.g.rR]], tyre: wheel.tyre }); return { A, L, G, pal, W: panes(L, pal, A.g) }; };
  const first = sheet(0.012 * R.spec.body.len / 1.8); const seen = scoop(R, (k) => say('shape', 0.75 + k * 0.1)); refit(R, first.W.side.length ? sills(first.W.side) : null, (k) => say('shape', 0.85 + k * 0.15));
  // to the size of a real car, so that parts of the game fit it
  const box = plain(R.spec).box, len = box.z1 - box.z0, long = likelyLength(box.y1 / len), k = long / len; R.spec = scaleSpec(R.spec, k); R.views = R.views.map((v) => ({ ...v, cam: { ...v.cam, t: v.cam.t.map((x) => x * k) } }));
  sink(R.spec); say('paint', 0.05); wheel = wheelLook(plain(R.spec).g, R.views, first.G.gain); say('paint', 0.1); const { A, L, pal, W } = sheet(d); say('paint', 0.6); const print = pack(L, pal, W, A.g), s = R.spec, P = pal[0]; say('paint', 0.75);
  const F = s.front, B = s.body, T = s.rear, keep = (o, l) => Object.fromEntries(l.filter((k) => o[k] !== undefined).map((k) => [k, o[k]])), spotF = [A.g.w(A.g.zTip - 0.2) * 0.66, F.bot + (F.hood[2] - F.bot) * 0.62], spotR = [A.g.w(A.g.zTail + 0.2) * 0.66, T.bot + (T.belt[2] - T.bot) * 0.66];
  const toy = { v: 2, long, paint: hex(matt(P.c)), front: tidy({ ...keep(F, ['len', 'axle', 'r', 'tw', 'w', 'belt', 'hood', 'corner', 'pow', 'face', 'flare', 'bot', 'crown', 'split', 'arch', 'sink', 'hat']), clean: true, spot: spotF }), body: tidy({ ...keep(B, ['len', 'w', 'belt', 'roof', 'ws', 'rw', 'wr', 'bot', 'cf', 'cb', 'pf', 'pb', 'swell', 'side', 'round', 'edge', 'arc', 'taper', 'nose', 'tail', 'shelf']), doors: 2, posts: [], clean: true, ...(W.side.length && W.front ? { glass: W } : {}) }), rear: tidy({ ...keep(T, ['len', 'axle', 'r', 'tw', 'w', 'belt', 'deck', 'corner', 'pow', 'face', 'flare', 'bot', 'crown', 'arch', 'sink']), clean: true, spot: spotR }), print };
  const more = bolted(toy, s, R.views, (k) => say('paint', 0.75 + k * 0.25)), { spokes, sure, tyre, ...rim } = wheel; toy.look = { ...rim, ...more.look }; return { toy, sheets: { L, pal, W, A }, log: { seen, spokes, sure, tyre, miss: more.miss, tried: more.log } };
}
/** How long the full-size car would be, guessed from how flat the toy is: vans and small cars are tall for their length. */
export const likelyLength = (flat) => Math.round(Math.min(5.2, Math.max(3.4, 6.1 - flat * 5.2)) * 10) / 10;
