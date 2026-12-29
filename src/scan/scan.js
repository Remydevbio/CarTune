import { calibrate, project, eye } from './camera.js';
import { area, blur } from './mask.js';
import { carve, extent, biggest, skin, smooth, normals } from './hull.js';
import { findAxes, toCar, mirrorField } from './align.js';
import { depth } from './bake.js';

/** Window of a picture that shows a box in space, `size` pixels on its longer side at most. */
export function windowOf(cam, W, H, box, margin, size) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < 8; i++) { const [u, v, z] = project(cam, box[i & 1], box[2 + ((i >> 1) & 1)], box[4 + (i >> 2)]); if (z <= 1) continue; a = Math.min(a, u); b = Math.min(b, v); c = Math.max(c, u); d = Math.max(d, v); } const m = Math.max(c - a, d - b) * margin; a = Math.max(0, Math.floor(a - m)); b = Math.max(0, Math.floor(b - m)); c = Math.min(W, Math.ceil(c + m)); d = Math.min(H, Math.ceil(d + m)); if (c - a < 24 || d - b < 24) return null; const s = Math.min(1, size / Math.max(c - a, d - b)), w = Math.max(8, Math.round((c - a) * s)), h = Math.max(8, Math.round((d - b) * s)); return { x: a, y: b, s, w, h, W: c - a, H: d - b }; }
/** Outline of a mesh in a window, with soft edges `soft` pixels wide. */
export function shadowOf(mesh, v, soft) { const d = depth(mesh, v, 0.5), a = new Float32Array(d.w * d.h); for (let i = 0; i < a.length; i++) a[i] = d.D[i] < 1e8 ? 1 : 0; const b = blur(a, d.w, d.h, Math.max(1, Math.round(soft / 2))), o = new Float32Array(v.win.w * v.win.h); for (let y = 0; y < v.win.h; y++) for (let x = 0; x < v.win.w; x++) o[y * v.win.w + x] = b[Math.min(d.h - 1, y >> 1) * d.w + Math.min(d.w - 1, x >> 1)]; return o; }

const bytes = (f) => { const o = new Uint8Array(f.length); for (let i = 0; i < f.length; i++) o[i] = f[i] * 255; return o; };
/** Runs jobs for many pictures at once and tells how far it is. */
const all = (list, f, say) => { let n = 0; return Promise.all(list.map((a, i) => f(a, i).then((r) => (say(++n / list.length), r)))); };

/** Finds the mat in all pictures. Returns the shots with cameras. */
export async function onMat(crew, n, say, focal = () => null) { const shots = await all(Array.from({ length: n }, (_, i) => i), (i) => crew.do('marks', { i }), (k) => say('mat', k)); for (const s of shots) s.focal = focal(s.i); return { shots, err: calibrate(shots) }; }

/** From pictures with known cameras to a rough body, clean outlines and the car's own axes. */
export async function shape(crew, shots, say, { room = [-108, 108, -62, 62, 0, 78], detail = 640, mat = true } = {}) {
  // a first, rough look at a dozen pictures, from high up if there is a mat
  const high = shots.filter((s) => eye(s.cam)[2] / Math.hypot(...eye(s.cam)) > 0.42), few = mat && high.length >= 6 ? high : shots, every = Math.max(1, few.length / 12), pickd = []; for (let q = 0; q < few.length; q += every) { const s = few[Math.floor(q)], win = windowOf(s.cam, s.w, s.h, room, 0.02, 320); if (win) pickd.push({ s, win }); }
  let V = (await all(pickd, async ({ s, win }) => ({ cam: s.cam, shot: s, win, ...(await crew.do('look', { i: s.i, win, cam: s.cam, mat, last: true })) }), (k) => say('find', k))).filter((v) => area(v.p) > v.win.w * v.win.h * 0.004); if (V.length < 3) return null;
  let G = carve(V, room, 2.6, Math.min(2, Math.floor(V.length / 6))); biggest(G); let box = extent(G, 5); if (!box) return null; box[4] = 0;
  // closer look at all of them; then the shape tells every picture what the others see
  const near = shots.map((s) => ({ s, win: windowOf(s.cam, s.w, s.h, box, 0.07, detail) })).filter((a) => a.win); V = await all(near, async ({ s, win }) => ({ cam: s.cam, shot: s, win, ...(await crew.do('look', { i: s.i, win, cam: s.cam, mat })) }), (k) => say('outline', k)); const c1 = Math.max(0.7, (box[1] - box[0]) / 90), drop = Math.min(2, Math.floor(V.length / 12)); G = carve(V, box, c1, drop); biggest(G); let m = skin(G); V = await all(V, async (v) => { const r = await crew.do('look', { i: v.shot.i, hint: bytes(shadowOf(m, v, v.win.w / 40)), last: true }); return { ...v, p: r.p, sd: r.sd }; }, (k) => say('agree', k));
  // pictures whose outline still disagrees with all the others are left out
  G = carve(V, box, c1, drop); biggest(G); m = skin(G); for (const v of V) { const s = shadowOf(m, v, 2); let u = 0, x = 0; for (let i = 0; i < s.length; i++) { const a = s[i] > 0.5, b = v.p[i] > 0.5; x += a !== b; u += a || b; } v.miss = u ? x / u : 1; } const mid = V.map((v) => v.miss).sort((a, b) => a - b)[V.length >> 1], K = V.filter((v) => v.miss < Math.max(0.12, mid * 2.6)), bad = V.length - K.length; if (K.length >= 5) V = K;
  G = carve(V, box, c1, Math.min(1, drop)); biggest(G); const W = V.map((v) => v.white).filter(Boolean), white = W.length > 2 ? [0, 1, 2].map((k) => W.map((c) => c[k]).sort((a, b) => a - b)[W.length >> 1]) : null; return { views: V, ax: findAxes(G), coarse: G, bad, mid, white };
}
/** The fine body. `back`: the car faces the other way. */
export function body(S, { back = false, cells = 190, say = () => {} } = {}) {
  const V = S.views.map((v) => ({ ...v, cam: toCar(v.cam, S.ax, back) })), L = S.ax.length, m0 = skin(S.coarse), C = Math.cos(S.ax.yaw), D = Math.sin(S.ax.yaw); let wide = 0, high = 0; for (let i = 0; i < m0.p.length; i += 3) { wide = Math.max(wide, Math.abs(-(m0.p[i] - S.ax.x) * D + (m0.p[i + 1] - S.ax.y) * C)); high = Math.max(high, m0.p[i + 2] - (S.ax.z ?? 0)); } const c = L / cells, ny = Math.ceil((wide + 2) / c), box = [-L / 2 - 3 * c - 1, L / 2 + 3 * c + 1, -ny * c, ny * c, -2 * c, high + 2 + 2 * c]; const G = carve(V, box, c, V.length >= 32 ? 1 : 0, (k) => say('shape', k)); for (let k = 0; k < 2; k++) for (let i = 0; i < G.nx * G.ny; i++) G.f[k * G.nx * G.ny + i] = Math.min(G.f[k * G.nx * G.ny + i], (k - 2) * c * 0.5 - 0.01); biggest(G); mirrorField(G, V.length < 14); return { views: V, G, length: L, white: S.white, free: !!S.turned && !S.level };
}
export { smooth, normals, skin, eye };
