import { lookFrom, ray, eye } from './camera.js';
import { solve as linear } from './markers.js';
/**
 * Works out where the camera stood from nothing but outlines. The rule (Hernández, Schmitt and Cipolla, 2007): a ray through the
 * edge of one outline must touch the space that all the other outlines leave for the car.
 * A view is {w, h (picture), win, sd, box: [x0, y0, x1, y1] of the outline in picture pixels}; angles are in radians.
 */
const RAYS = 44, DEEP = 36;
/** Evenly spread points on the edge of an outline, in picture pixels. */
function rim(v) { const { win, p } = v, w = win.w, h = win.h, E = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (p[i] > 0.5 && (p[i - 1] <= 0.5 || p[i + 1] <= 0.5 || p[i - w] <= 0.5 || p[i + w] <= 0.5)) E.push([x, y]); } let cx = 0, cy = 0; for (const e of E) { cx += e[0]; cy += e[1]; } cx /= E.length; cy /= E.length; const B = Array.from({ length: RAYS }, () => null); for (const e of E) { const a = Math.atan2(e[1] - cy, e[0] - cx), k = Math.floor(((a + Math.PI) / (2 * Math.PI)) * RAYS) % RAYS, d = Math.hypot(e[0] - cx, e[1] - cy); if (!B[k] || d > B[k][2]) B[k] = [...e, d]; } return B.filter(Boolean).map(([x, y]) => [win.x + (x + 0.5) / win.s, win.y + (y + 0.5) / win.s]); }
/** Edge distance in millimetres that camera c sees at a place in space. */
function dist(c, v, X, Y, Z) { const R = c.R, t = c.t, z = R[6] * X + R[7] * Y + R[8] * Z + t[2]; if (z < 1) return -50; const win = v.win; let u = (c.cx + (c.f * (R[0] * X + R[1] * Y + R[2] * Z + t[0])) / z - win.x) * win.s - 0.5, w = (c.cy + (c.f * (R[3] * X + R[4] * Y + R[5] * Z + t[1])) / z - win.y) * win.s - 0.5, out = 0; const W = win.w, H = win.h; if (u < 0) { out -= u; u = 0; } else if (u > W - 1.01) { out += u - W + 1.01; u = W - 1.01; } if (w < 0) { out -= w; w = 0; } else if (w > H - 1.01) { out += w - H + 1.01; w = H - 1.01; } const i = u | 0, j = w | 0, a = u - i, b = w - j, p = j * W + i, s = v.sd; return ((((s[p] * (1 - a) + s[p + 1] * a) * (1 - b) + (s[p + W] * (1 - a) + s[p + W + 1] * a) * b) - out) * z) / (c.f * win.s); }

export class Rig {
  /** poses: [{az, el, roll, dist, ox, oy}] in the order of the views; f in picture pixels. */
  constructor(views, poses, size) { this.V = views; this.P = poses.map((p) => ({ ...p })); this.P0 = poses.map((p) => ({ ...p })); this.size = size; for (const v of views) v.rim ??= rim(v); this.cams = this.P.map((p, i) => this.cam(p, i)); this.deep = size * 0.72; this._lay(); }
  cam(p, i) { const v = this.V[i]; return lookFrom({ ...p, f: v.f, cx: v.w / 2, cy: v.h / 2 }); }
  /** Points along the edge rays of view i. */
  _points(c, i) { const v = this.V[i], e = eye(c), far = Math.hypot(...e), P = new Float32Array(v.rim.length * DEEP * 3); let k = 0; for (const [x, y] of v.rim) { const d = ray(c, x, y); for (let q = 0; q < DEEP; q++) { const s = far - this.deep + (2 * this.deep * q) / (DEEP - 1); P[k++] = e[0] + d[0] * s; P[k++] = e[1] + d[1] * s; P[k++] = e[2] + d[2] * s; } } return P; }
  /** For every point of every ray: the two smallest distances among the other views. */
  _lay() { this.old = 0; this.L = this.V.map((v, i) => this._row(this.cams[i], i)); }
  _row(c, i) { const pts = this._points(c, i), n = pts.length / 3, a = new Float32Array(n).fill(99), b = new Float32Array(n).fill(99), who = new Int16Array(n).fill(-1); for (let j = 0; j < this.V.length; j++) { if (j === i) continue; const cj = this.cams[j], vj = this.V[j]; for (let k = 0; k < n; k++) { const s = dist(cj, vj, pts[k * 3], pts[k * 3 + 1], pts[k * 3 + 2]); if (s < a[k]) { b[k] = a[k]; a[k] = s; who[k] = j; } else if (s < b[k]) b[k] = s; } } return { pts, a, b, who }; }
  /** How far each edge ray of a row misses the car. `j`: view j is replaced by camera c. A ray that touches needs no further look. */
  _miss(row, out, j = -1, c = null) {
    const { pts, a, b, who } = row, vj = this.V[j]; row.top ??= this._tops(a); for (let k = 0, r = 0; k < a.length; k += DEEP, r++) { let m = -99; if (j < 0) m = a[row.top[r]]; else for (let n = -1; n < DEEP && m < 0; n++) { const q = n < 0 ? row.top[r] : k + n; let s = who[q] === j ? b[q] : a[q]; if (s <= m) continue; const d = dist(c, vj, pts[q * 3], pts[q * 3 + 1], pts[q * 3 + 2]); if (d < s) s = d; if (s > m) m = s; } out.push(m >= 0 ? 0 : -m); }
  }
  /** The place on every ray that lies deepest in the car. */
  _tops(a) { const T = new Int32Array(a.length / DEEP); for (let r = 0, k = 0; k < a.length; k += DEEP, r++) { let t = k; for (let q = k + 1; q < k + DEEP; q++) if (a[q] > a[t]) t = q; T[r] = t; } return T; }
  /** The same for the rays of view i itself, seen from camera c. `near` remembers which place and which other view decided last time. */
  _own(c, i, out, near) {
    const pts = this._points(c, i), n = this.V.length; for (let r = 0, k = 0; k < pts.length / 3; k += DEEP, r++) { let m = -99, best = 0; const first = near ? near.at[r] : DEEP >> 1; for (let g = -1; g < DEEP && m < 0; g++) { const at = g < 0 ? first : g, q = (k + at) * 3; let s = 99, h = near ? near.who[r] : 0; for (let e = 0; e < n && s > m; e++, h = h + 1 === n ? 0 : h + 1) { if (h === i) continue; const d = dist(this.cams[h], this.V[h], pts[q], pts[q + 1], pts[q + 2]); if (d < s) { s = d; if (near && s <= m) near.who[r] = h; } } if (s > m) { m = s; best = at; } } if (near) near.at[r] = best; out.push(m >= 0 ? 0 : -m); }
  }
  /** How badly each picture fits the others: what its own rays miss, and what the rays of the others miss because of it. */
  blame() { return this.V.map((v, i) => { const own = [], with_ = [], without = []; this._miss(this.L[i], own); for (let j = 0; j < this.V.length; j++) if (j !== i) { this._miss(this.L[j], with_); const r = this.L[j]; this._miss({ ...r, a: r.a.map((a, q) => (r.who[q] === i ? r.b[q] : a)), top: null }, without); } const m = (l) => l.reduce((s, x) => s + Math.min(x, 12), 0) / l.length; return m(own) * 0.5 + (m(with_) - m(without)) * (this.V.length - 1); }); }
  total() { const o = []; for (const r of this.L) this._miss(r, o); let s = 0; for (const v of o) s += Math.min(v, 6); return s / o.length; }
  _res(i, p) { const c = this.cam(p, i), o = [], R = this.V[i].rim.length; this._own(c, i, o, (this.near ??= [])[i] ??= { at: new Uint8Array(R).fill(DEEP >> 1), who: new Uint8Array(R) }); const own = o.length; for (let j = 0; j < this.V.length; j++) if (j !== i) this._miss(this.L[j], o, i, c); for (let k = 0; k < o.length; k++) o[k] = o[k] > 2 ? 2 * Math.sqrt(o[k] - 1) : o[k]; const z = this.P0[i], w = this.hold; o.push((p.el - z.el) * w.el, (p.roll - z.roll) * w.roll, Math.log(p.dist / z.dist) * w.dist, (p.az - z.az) * w.az); void own; return o; }
  /** One round over all views. Returns the mean miss in millimetres. */
  round(keys = ['az', 'el', 'roll', 'dist', 'ox', 'oy'], hold = {}) {
    this.hold = { az: 1.5, el: 4, roll: 4, dist: 6, ...hold }; for (let i = 0; i < this.V.length; i++) { const p = this.P[i], r0 = this._res(i, p), f = this.V[i].f / p.dist, h = { az: 0.008, el: 0.008, roll: 0.008, dist: p.dist * 0.006, ox: f * 0.4, oy: f * 0.4 }, J = keys.map((k) => { const r = this._res(i, { ...p, [k]: p[k] + h[k] }); return r.map((v, q) => (v - r0[q]) / h[k]); }), c0 = r0.reduce((s, v) => s + v * v, 0); let ok = false; for (const lam of [0.03, 1, 30]) { const A = keys.map((_, a) => [...keys.map((_, b) => { let s = 0; for (let q = 0; q < r0.length; q++) s += J[a][q] * J[b][q]; return a === b ? s * (1 + lam) + 1e-9 : s; }), -J[a].reduce((s, v, q) => s + v * r0[q], 0)]), d = linear(A); if (!d) break; const n = { ...p }; keys.forEach((k, a) => (n[k] += Math.max(-h[k] * 25, Math.min(h[k] * 25, d[a])))); const c1 = this._res(i, n).reduce((s, v) => s + v * v, 0); if (c1 < c0 * 0.9995) { this.P[i] = n; ok = true; break; } } if (ok) { this.cams[i] = this.cam(this.P[i], i); this.L[i] = this._row(this.cams[i], i); if (++this.old >= Math.max(4, this.V.length / 2.5)) this._lay(); } }
    this._lay(); return this.total();
  }
}
/**
 * First guess for a film of one turn round the car: the outline is widest from the side and narrowest from the front.
 * Returns [{az, el}] for both ways round, with the turns made between first and last picture.
 */
export function guessTurn(views) {
  const n = views.length, W = views.map((v) => (v.box[2] - v.box[0]) / v.f), H = views.map((v) => (v.box[3] - v.box[1]) / v.f); let best = null; for (let turns = 0.45; turns <= 2.1; turns += 0.025) for (let a0 = 0; a0 < Math.PI; a0 += 0.05) { let sa = 0, sb = 0, sab = 0, ya = 0, yb = 0; for (let i = 0; i < n; i++) { const a = a0 + (turns * 2 * Math.PI * i) / (n - 1), s = Math.abs(Math.sin(a)), c = Math.abs(Math.cos(a)); sa += s * s; sb += c * c; sab += s * c; ya += s * W[i]; yb += c * W[i]; } const D = sa * sb - sab * sab, L = (ya * sb - yb * sab) / D, B = (yb * sa - ya * sab) / D; if (!(L > 0) || !(B > 0) || L < B * 1.5 || L > B * 4.5) continue; let e = 0; for (let i = 0; i < n; i++) { const a = a0 + (turns * 2 * Math.PI * i) / (n - 1); e += (L * Math.abs(Math.sin(a)) + B * Math.abs(Math.cos(a)) - W[i]) ** 2; } e *= 1 + 0.15 * Math.abs(Math.log(turns)); if (!best || e < best.e) best = { e, turns, a0, L, B }; } if (!best) return null;
  // height of the outline: H cos(el) + depth sin(el)
  let el = 0.4, be = 1e9; for (let s = 0.05; s < 0.95; s += 0.01) { const d = views.map((_, i) => { const a = best.a0 + (best.turns * 2 * Math.PI * i) / (n - 1); return (best.L * Math.abs(Math.cos(a)) + best.B * Math.abs(Math.sin(a))) * s; }), h = H.map((v, i) => v - d[i]), m = h.reduce((x, y) => x + y, 0) / n, e = h.reduce((x, y) => x + (y - m) ** 2, 0); if (m > best.B * 0.35 && e < be) { be = e; el = Math.asin(s); } } return { ...best, el, fit: Math.sqrt(best.e / n) / best.L };
}
