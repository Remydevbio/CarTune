import { project, eye } from './camera.js';
import { lab } from './redraw.js';
/** Half width and height of a body in millimetres. */
export function extentOf({ f, nx, ny, nz, o, c }) { let wide = 0, high = 0; for (let k = 0, i = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let q = 0; q < nx; q++, i++) if (f[i] > 0) { wide = Math.max(wide, Math.abs(o[1] + j * c)); high = Math.max(high, o[2] + k * c); } return { wide, high }; }
/**
 * One side of the car, straightened out of the photograph that shows it best: `n` dots long, the ground at the bottom.
 * Side 1 is the left one, with the nose to the left; side 2 the right one, with the nose to the right.
 */
export function sidePicture({ views, length, wide, high }, side, n = 640) {
  const Y = (side === 1 ? 1 : -1) * wide * 0.93, mm = (length * 1.08) / n, h = Math.ceil((high * 1.22) / mm), px = new Uint8ClampedArray(n * h * 4); let best = null; for (const v of views) { const e = eye(v.cam), c = (e[1] * Math.sign(Y)) / Math.hypot(...e); if (!best || c > best.c) best = { c, v }; } if (!best || best.c < 0.5) return null; const { cam, win, px: P } = best.v;
  for (let y = 0; y < h; y++) for (let x = 0; x < n; x++) { const s = (x + 0.5 - n / 2) * mm, [u, v] = project(cam, side === 1 ? -s : s, Y, (h - y - 0.5) * mm), a = (u - win.x) * win.s - 0.5, b = (v - win.y) * win.s - 0.5, i = Math.floor(a), j = Math.floor(b); if (i < 0 || j < 0 || i >= win.w - 1 || j >= win.h - 1) continue; const p = a - i, q = b - j, k = (j * win.w + i) * 4, d = win.w * 4, o = (y * n + x) * 4; for (let t = 0; t < 3; t++) px[o + t] = (P[k + t] * (1 - p) + P[k + 4 + t] * p) * (1 - q) + (P[k + d + t] * (1 - p) + P[k + d + 4 + t] * p) * q; px[o + 3] = 255; }
  return { px, w: n, h, mm, side, c: best.c };
}
const LIN = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
/**
 * Finds the wheels in the pictures of the sides: a circle that stands on the ground, with one colour just inside it and another
 * one just outside. The colour does not matter: toys have orange and white tyres too. Returns {front, rear, r: [front, rear], lift}.
 */
export function findWheels({ length: L, high }, pictures) {
  const A = 28, C = Array.from({ length: A }, (_, a) => [Math.cos((a / A) * 2 * Math.PI), Math.sin((a / A) * 2 * Math.PI)]), S = pictures.filter(Boolean).map((p) => { const c = new Float32Array(p.w * p.h * 3); for (let i = 0; i < p.w * p.h; i++) { const l = p.px[i * 4 + 3] ? lab(LIN[p.px[i * 4]], LIN[p.px[i * 4 + 1]], LIN[p.px[i * 4 + 2]]) : [0.9, 0, 0]; c[i * 3] = l[0]; c[i * 3 + 1] = l[1] * 1.6; c[i * 3 + 2] = l[2] * 1.6; } return { ...p, c, sign: p.side === 1 ? -1 : 1 }; });
  const dot = (s, X, Z) => (Math.min(s.h - 1, Math.max(0, Math.round(s.h - 0.5 - Z / s.mm))) * s.w + Math.min(s.w - 1, Math.max(0, Math.round((s.sign * X) / s.mm + s.w / 2 - 0.5)))) * 3, I = new Float32Array(A * 3), mid = (o) => { const l = []; for (let a = o; a < A * 3; a += 3) l.push(I[a]); l.sort((x, y) => x - y); return l[A >> 1]; }, off = (c, q, m) => Math.hypot(c[q] - m[0], c[q + 1] - m[1], c[q + 2] - m[2]);
  const one = (s, X, r, zc) => { let e = 0, u = 0, h = 0; for (let a = 0; a < A; a++) { const [x, z] = C[a], q = dot(s, X + x * r * 0.9, zc + z * r * 0.9), o = dot(s, X + x * r * 1.09, zc + z * r * 1.09); for (let k = 0; k < 3; k++) I[a * 3 + k] = s.c[q + k]; e += Math.min(0.2, Math.hypot(s.c[q] - s.c[o], s.c[q + 1] - s.c[o + 1], s.c[q + 2] - s.c[o + 2])); } const m = [mid(0), mid(1), mid(2)]; for (let a = 0; a < A; a++) { const [x, z] = C[a]; u += Math.min(0.16, off(I, a * 3, m)) + Math.min(0.16, off(s.c, dot(s, X + x * r * 0.82, zc + z * r * 0.82), m)) * 0.6; h += Math.min(0.2, off(s.c, dot(s, X + x * r * 0.5, zc + z * r * 0.5), m)); } return (e / 0.2 - (u / 0.16) * 0.8 + (h / 0.2) * 0.35) / A; };
  const score = (X, r, lift) => { let t = 0; for (const s of S) { let b = -9; for (const d of [-0.05, 0, 0.05]) b = Math.max(b, one(s, X + d * r, r, r * (1 + lift))); t += b / S.length; } return t; };
  if (!S.length) return { front: L * 0.31, rear: -L * 0.31, r: [L * 0.09, L * 0.09], lift: 0, score: 0 }; let best = null; for (const lift of [-0.2, -0.1, 0, 0.1, 0.2]) { const T = [1, -1].map((e) => { const l = []; for (let r = L * 0.06; r < Math.min(L * 0.15, high * 0.42); r *= 1.05) { let b = null; for (let X = L * 0.14; X < L * 0.42; X += r * 0.08) { const s = score(e * X, r, lift); if (!b || s > b.s) b = { s, X: e * X, r }; } l.push(b); } return l; }); for (const a of T[0]) for (const b of T[1]) { const s = a.s + b.s - Math.abs(Math.log(a.r / b.r)) * 0.9 - Math.abs(lift) * 0.5; if (!best || s > best.s) best = { s, a, b, lift }; } }
  const fine = (w) => { let b = [score(w.X, w.r, best.lift), w.X, w.r]; for (let d = w.r * 0.05; d > w.r * 0.006; d /= 2) for (let k = 0; k < 5; k++) for (const [x, r] of [[d, 0], [-d, 0], [0, d], [0, -d]]) { const s = score(b[1] + x, b[2] + r, best.lift); if (s > b[0]) b = [s, b[1] + x, b[2] + r]; } return b; }, f = fine(best.a), r = fine(best.b); return { front: f[1], rear: r[1], r: [f[2], r[2]], lift: best.lift * (f[2] + r[2]) * 0.5, score: best.s };
}
