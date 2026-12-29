import { homography, corners, solve } from './markers.js';
/** A camera: R (3x3, row by row) and t bring a point in front of the lens (x right, y down, z away); f in pixels; k bends the picture a little. */
export const project = (c, X, Y, Z) => { const R = c.R, x = R[0] * X + R[1] * Y + R[2] * Z + c.t[0], y = R[3] * X + R[4] * Y + R[5] * Z + c.t[1], z = R[6] * X + R[7] * Y + R[8] * Z + c.t[2], a = x / z, b = y / z, d = 1 + (c.k ?? 0) * (a * a + b * b); return [c.cx + c.f * a * d, c.cy + c.f * b * d, z]; };
/** Where the lens is. */
export const eye = (c) => { const R = c.R, t = c.t; return [-(R[0] * t[0] + R[3] * t[1] + R[6] * t[2]), -(R[1] * t[0] + R[4] * t[1] + R[7] * t[2]), -(R[2] * t[0] + R[5] * t[1] + R[8] * t[2])]; };
/** Direction of the ray through a pixel. */
export const ray = (c, u, v) => { let a = (u - c.cx) / c.f, b = (v - c.cy) / c.f; if (c.k) { const a0 = a, b0 = b; for (let i = 0; i < 4; i++) { const d = 1 + c.k * (a * a + b * b); a = a0 / d; b = b0 / d; } } const R = c.R, x = R[0] * a + R[3] * b + R[6], y = R[1] * a + R[4] * b + R[7], z = R[2] * a + R[5] * b + R[8], l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
export const mul = (A, B) => { const C = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return C; };
export const turn = (x, y, z) => { const a = Math.hypot(x, y, z); if (a < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1]; const s = Math.sin(a) / a, c = (1 - Math.cos(a)) / (a * a); return [1 - c * (y * y + z * z), c * x * y - s * z, c * x * z + s * y, c * x * y + s * z, 1 - c * (x * x + z * z), c * y * z - s * x, c * x * z - s * y, c * y * z + s * x, 1 - c * (x * x + y * y)]; };
/** A camera that looks from an angle at a point. Angles in radians, `az` 0 = in front of the car (+x), 90° = on its left (+y). */
export function lookFrom({ az, el, roll = 0, dist, aim = [0, 0, 0], f, cx, cy, ox = 0, oy = 0 }) {
  const ce = Math.cos(el), d = [ce * Math.cos(az), ce * Math.sin(az), Math.sin(el)], z = [-d[0], -d[1], -d[2]], x = [-Math.sin(az), Math.cos(az), 0], y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], c = Math.cos(roll), s = Math.sin(roll), X = x.map((v, i) => v * c + y[i] * s), Y = y.map((v, i) => y[i] * c - x[i] * s), R = [...X, ...Y, ...z];
  // ox, oy: where the aimed point appears in the picture, in pixels from the middle
  const t = [-(X[0] * aim[0] + X[1] * aim[1] + X[2] * aim[2]) + (ox / f) * dist, -(Y[0] * aim[0] + Y[1] * aim[1] + Y[2] * aim[2]) + (oy / f) * dist, -(z[0] * aim[0] + z[1] * aim[1] + z[2] * aim[2]) + dist]; return { R, t, f, cx, cy, k: 0 };
}
/** Pose from the flat mat: points [X, Y, u, v] at a known focal length. */
function start(P, f, cx, cy) {
  const H = homography(P.map((p) => [p[0] / 100, p[1] / 100]), P.map((p) => [(p[2] - cx) / f, (p[3] - cy) / f])); if (!H) return null; let a = [H[0], H[3], H[6]], b = [H[1], H[4], H[7]], t = [H[2], H[5], H[8]]; const s = Math.sqrt(Math.hypot(...a) * Math.hypot(...b)) * (t[2] < 0 ? -1 : 1); a = a.map((v) => v / s); b = b.map((v) => v / s); t = t.map((v) => (v / s) * 100);
  let l = Math.hypot(...a); a = a.map((v) => v / l); const q = a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; b = b.map((v, i) => v - q * a[i]); l = Math.hypot(...b); b = b.map((v) => v / l); const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; return { R: [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]], t, f, cx, cy, k: 0 };
}
/** Improves R and t (Levenberg-Marquardt). Returns the mean error in pixels. */
export function refine(c, P, rounds = 8) {
  let lam = 1e-3; const cost = (q) => { let s = 0; for (const p of P) { const [u, v] = project(q, p[0], p[1], 0), e = Math.hypot(u - p[2], v - p[3]); s += e < 2 ? e * e : 4 * e - 4; } return s; }; let now = cost(c);
  for (let it = 0; it < rounds; it++) {
    const A = Array.from({ length: 6 }, () => new Float64Array(7)); for (const p of P) { const R = c.R, a = R[0] * p[0] + R[1] * p[1], b = R[3] * p[0] + R[4] * p[1], d = R[6] * p[0] + R[7] * p[1], x = a + c.t[0], y = b + c.t[1], z = d + c.t[2], [u, v] = project(c, p[0], p[1], 0), ru = p[2] - u, rv = p[3] - v, e = Math.hypot(ru, rv), W = e < 2 ? 1 : 2 / e, g = c.f * (1 + c.k * ((x * x + y * y) / (z * z))), ux = g / z, uz = (-g * x) / (z * z), vy = g / z, vz = (-g * y) / (z * z); const J = [[uz * b, ux * d - uz * a, -ux * b, ux, 0, uz], [-vy * d + vz * b, -vz * a, vy * a, 0, vy, vz]], r = [ru, rv]; for (let q = 0; q < 2; q++) for (let i = 0; i < 6; i++) { for (let j = 0; j < 6; j++) A[i][j] += W * J[q][i] * J[q][j]; A[i][6] += W * J[q][i] * r[q]; } }
    for (let i = 0; i < 6; i++) A[i][i] *= 1 + lam; const s = solve(A); if (!s) break; const n = { ...c, R: mul(turn(s[0], s[1], s[2]), c.R), t: [c.t[0] + s[3], c.t[1] + s[4], c.t[2] + s[5]] }, e = cost(n); if (e < now) { const gain = now - e; c.R = n.R; c.t = n.t; now = e; lam = Math.max(1e-7, lam * 0.3); if (gain < 1e-6 * now) break; } else lam *= 8;
  }
  return Math.sqrt(now / P.length);
}
/** Finds lens and place of every picture from the markers in it. shots: [{w, h, marks, focal?}]; sets shot.cam (or null) and returns the typical error in pixels. */
export function calibrate(shots) {
  const groups = new Map(); for (const s of shots) { s.pts = s.marks.flatMap((m) => corners(m.id).map((c, i) => [...c, ...m.c[i]])); s.cam = null; if (s.marks.length < 2) continue; const key = `${Math.max(s.w, s.h)}:${s.focal ?? 0}`; if (!groups.has(key)) groups.set(key, []); groups.get(key).push(s); }
  let sum = 0, n = 0; for (const G of groups.values()) {
    const L = Math.max(G[0].w, G[0].h), use = G.filter((s) => s.marks.length >= 4).slice(0, 24), trial = (f, k) => { let e = 0, m = 0; for (const s of use) { const c = start(s.pts, f, s.w / 2, s.h / 2); if (!c) continue; c.k = k; e += Math.min(400, refine(c, s.pts, 6) ** 2) * s.pts.length; m += s.pts.length; } return m ? e / m : 1e9; };
    let f = G[0].focal ? (G[0].focal / 36) * L : L * 0.8, k = 0; if (use.length) { let best = 1e9; const f0 = f; for (let q = G[0].focal ? 0.8 : 0.65; q < (G[0].focal ? 1.3 : 3.6); q *= 1.09) { const e = trial(f0 * q, 0); if (e < best) { best = e; f = f0 * q; } } let df = 0.05, dk = 0.05; for (let r = 0; r < 14; r++) { let moved = false; for (const [a, b] of [[f * (1 + df), k], [f * (1 - df), k], [f, k + dk], [f, k - dk]]) { if (Math.abs(b) > 0.35) continue; const e = trial(a, b); if (e < best) { best = e; f = a; k = b; moved = true; } } if (!moved) { df *= 0.45; dk *= 0.45; } if (df < 3e-4) break; } }
    for (const s of G) { const c = start(s.pts, f, s.w / 2, s.h / 2); if (!c) continue; c.k = k; s.err = refine(c, s.pts, 14); if (s.err < 0.004 * L && eye(c)[2] > 5) { s.cam = c; sum += s.err; n++; } }
  }
  return n ? sum / n : null;
}

/** Quick look at one picture of the mat: from which side and height it was taken (radians), or null. */
export function glance(marks, w, h, focal = 0.8) { if (marks.length < 3) return null; const P = marks.flatMap((m) => corners(m.id).map((c, i) => [...c, ...m.c[i]])), f = Math.max(w, h) * focal, c = start(P, f, w / 2, h / 2); if (!c) return null; refine(c, P, 5); const e = eye(c), d = Math.hypot(...e); return e[2] > 5 ? { az: Math.atan2(e[1], e[0]), el: Math.asin(e[2] / d), dist: d } : null; }
