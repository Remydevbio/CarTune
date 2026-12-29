import { eye } from './camera.js';
import { raster } from './fit.js';
import { plain, lay, deep, seen } from './flat.js';
import { lab, light, whites } from './redraw.js';
/**
 * Which way round was the car photographed from above? Nose and tail often have the same outline there, but their colours differ.
 * Returns a function that says how badly the colours of a view agree with those of the other pictures, and its left side with its right.
 */
export function colours(spec, views) {
  if (!views[0].px) return () => 0; const A = plain(spec), top = lay(A.mesh, A.box, 0.03)[2], V = views.filter((v) => high(v.cam) < 0.95), W = whites(V), D = deep(A.whole, V), Q = [], look = (v, w, u, t) => { const c = [0, 0, 0], i = Math.floor(u), j = Math.floor(t); let n = 0; for (const [a, b] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= v.win.w || y >= v.win.h || v.sd[y * v.win.w + x] < 2) continue; const l = light(v, w, (y * v.win.w + x) * 4); for (let k = 0; k < 3; k++) c[k] += l[k]; n++; } return n > 2 ? lab(...c.map((x) => x / n)) : null; };
  for (let q = 0; q < top.K.length; q++) { if (top.K[q] < 0 || top.N[q * 3 + 1] < 0.4) continue; const at = [0, 1, 2].map((k) => top.P[q * 3 + k]), n = [0, 1, 2].map((k) => top.N[q * 3 + k]), b = seen(V, D, ...at, ...n).sort((a, b) => b[1] - a[1])[0], c = b && look(V[b[0]], W[b[0]], b[2], b[3]); if (c) Q.push([at, n, c]); }
  const far = (P) => { const s = P.map(([a, b]) => b[0] - a[0]).sort((a, b) => a - b)[P.length >> 1]; return P.reduce((t, [a, b]) => t + Math.min(0.25, Math.abs(b[0] - a[0] - s)) + Math.min(0.25, 2.2 * Math.hypot(b[1] - a[1], b[2] - a[2])), 0) / P.length; };
  return (v) => { const w = whites([v])[0], d = [raster(A.whole.position, A.whole.index, v.cam, v.win, 420)], P = [], M = [], at = (p, n) => { const o = seen([v], d, ...p, ...n)[0]; return o && look(v, w, o[2], o[3]); }; for (const [p, n, c] of Q) { const e = at(p, n); if (!e) continue; P.push([c, e]); if (p[0] > 0.05) { const m = at([-p[0], p[1], p[2]], [-n[0], n[1], n[2]]); if (m) M.push([e, m]); } } return P.length < 60 ? 1 : (far(P) + (M.length > 30 ? far(M) : 0.2)) / 2; };
}
/** How far up a camera (in the axes of the model) looks from: 0 level, 1.57 straight down. */
export const high = (cam) => { const e = eye(cam); return Math.asin(e[1] / Math.hypot(...e)); };
