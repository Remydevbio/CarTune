import mat from './mat.json' with { type: 'json' };
/** The printed mat: markers around an empty middle. Millimetres, x to the right (the front of the car), y up the page. */
export const MAT = mat;
const CODES = mat.markers.map((m) => { const g = [...m.bits].map(Number), r = [g]; for (let k = 1; k < 4; k++) { const p = r[k - 1], q = new Array(16); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) q[y * 4 + x] = p[(3 - x) * 4 + y]; r.push(q); } return r; });
/** Corners of a marker on the mat: top left, top right, bottom right, bottom left. */
export const corners = (i) => { const m = mat.markers[i], h = mat.size / 2; return [[m.x - h, m.y + h], [m.x + h, m.y + h], [m.x + h, m.y - h], [m.x - h, m.y - h]]; };

export function grey(rgba, w, h) { const g = new Uint8Array(w * h); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 150 + rgba[j + 2] * 29) >> 8; return g; }

/** Finds the mat's markers in a grey picture. Returns [{id, c: [[x, y] * 4]}] with corners finer than a pixel. */
export function findMarkers(g, w, h) {
  const I = new Float64Array((w + 1) * (h + 1)); for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; } }
  const found = new Map(), lin = Float32Array.from(g, (v) => (v * v) / 255), seen = new Int32Array(w * h), dark = new Uint8Array(w * h), stack = new Int32Array(w * h); let mark = 0;
  for (const R of [Math.round(w / 34), Math.round(w / 80)]) {
    for (let y = 0; y < h; y++) { const y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1); for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), m = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0)); dark[y * w + x] = g[y * w + x] < m * 0.88 - 3 ? 1 : 0; } }
    const base = mark; for (let s = 0; s < w * h; s++) {
      if (!dark[s] || seen[s] > base) continue; const id = ++mark; let n = 0, top = 0, x0 = w, x1 = 0, y0 = h, y1 = 0; stack[top++] = s; seen[s] = id; const edge = [];
      while (top) { const p = stack[--top], x = p % w, y = (p / w) | 0; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; let out = 0; for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, y > 0], [p + w, y < h - 1]]) { if (!ok) continue; if (!dark[q]) out = 1; else if (seen[q] !== id) { seen[q] = id; stack[top++] = q; } } if (out) edge.push(x, y); }
      const W = x1 - x0 + 1, H = y1 - y0 + 1; if (n < 60 || W < 10 || H < 8 || W > w * 0.6 || x0 < 1 || y0 < 1 || x1 > w - 2 || y1 > h - 2) continue; const q = quad(edge); if (!q) continue; const c = sharpen(lin, w, h, q); if (!c) continue; const r = decode(g, w, h, c); if (r && (!found.has(r.id) || found.get(r.id).err > r.err)) found.set(r.id, r);
    }
  }
  return [...found.values()];
}
/** Four corners of the outline of a dark patch, or null when it is not a clean four-sided shape. */
function quad(e) {
  const n = e.length / 2; let cx = 0, cy = 0; for (let i = 0; i < n; i++) { cx += e[i * 2]; cy += e[i * 2 + 1]; } cx /= n; cy /= n; const far = (x, y) => { let b = -1, k = 0; for (let i = 0; i < n; i++) { const d = (e[i * 2] - x) ** 2 + (e[i * 2 + 1] - y) ** 2; if (d > b) { b = d; k = i; } } return [e[k * 2], e[k * 2 + 1]]; };
  const a = far(cx, cy), c = far(...a), dx = c[0] - a[0], dy = c[1] - a[1], L = Math.hypot(dx, dy); if (L < 12) return null; let hi = 0, lo = 0, b, d; for (let i = 0; i < n; i++) { const s = ((e[i * 2] - a[0]) * dy - (e[i * 2 + 1] - a[1]) * dx) / L; if (s > hi) { hi = s; b = [e[i * 2], e[i * 2 + 1]]; } if (s < lo) { lo = s; d = [e[i * 2], e[i * 2 + 1]]; } }
  if (hi < 4 || lo > -4) return null; const q = [a, b, c, d]; let area = 0; for (let i = 0; i < 4; i++) { const p = q[i], r = q[(i + 1) % 4]; area += p[0] * r[1] - r[0] * p[1]; } if (area < 0) q.reverse();
  // every outline point must lie near one of the sides or well inside (holes of the pattern)
  let bad = 0, tol = 1.2 + L * 0.02; for (let i = 0; i < n; i++) { let m = 1e9; for (let k = 0; k < 4; k++) { const p = q[k], r = q[(k + 1) % 4], ux = r[0] - p[0], uy = r[1] - p[1], s = ((e[i * 2] - p[0]) * -uy + (e[i * 2 + 1] - p[1]) * ux) / Math.hypot(ux, uy); if (s < m) m = s; } if (m < -tol) bad++; } return bad > n * 0.03 ? null : q;
}
const at = (g, w, h, x, y) => { x = Math.min(w - 1.001, Math.max(0, x)); y = Math.min(h - 1.001, Math.max(0, y)); const i = x | 0, j = y | 0, a = x - i, b = y - j, p = j * w + i; return (g[p] * (1 - a) + g[p + 1] * a) * (1 - b) + (g[p + w] * (1 - a) + g[p + w + 1] * a) * b; };
/** Moves the sides onto the strongest dark-to-white step and meets them again in the corners. */
function sharpen(g, w, h, q0) {
  let q = q0; for (let round = 0; round < 2; round++) {
    const lines = []; for (let k = 0; k < 4; k++) {
      const p = q[k], r = q[(k + 1) % 4], dx = r[0] - p[0], dy = r[1] - p[1], L = Math.hypot(dx, dy); if (L < 6) return null; const nx = dy / L, ny = -dx / L, reach = round ? 2 : Math.min(4, 1.5 + L * 0.05), P = [];
      for (let i = 0; i < 16; i++) { const t = 0.1 + (0.8 * i) / 15, x = p[0] + dx * t, y = p[1] + dy * t; let best = 0, bs = 0, prev = 0; const G = []; for (let s = -reach; s <= reach; s += 0.5) G.push(at(g, w, h, x + nx * (s + 0.5), y + ny * (s + 0.5)) - at(g, w, h, x + nx * (s - 0.5), y + ny * (s - 0.5))); for (let j = 1; j < G.length - 1; j++) if (G[j] > best) { best = G[j]; const den = G[j - 1] - 2 * G[j] + G[j + 1]; bs = -reach + 0.5 * (j + (den ? (0.5 * (G[j - 1] - G[j + 1])) / den : 0)); } void prev; if (best > 5) P.push([x + nx * bs, y + ny * bs]); }
      if (P.length < 6) return null; let l = fit(P); const keep = P.filter((a) => Math.abs(l[0] * a[0] + l[1] * a[1] + l[2]) < 0.8); if (keep.length >= 5) l = fit(keep); lines.push(l);
    }
    const c = []; for (let k = 0; k < 4; k++) { const a = lines[(k + 3) % 4], b = lines[k], d = a[0] * b[1] - a[1] * b[0]; if (Math.abs(d) < 1e-3) return null; c.push([(a[1] * b[2] - b[1] * a[2]) / d, (b[0] * a[2] - a[0] * b[2]) / d]); } for (let k = 0; k < 4; k++) if (Math.hypot(c[k][0] - q0[k][0], c[k][1] - q0[k][1]) > 12) return null; q = c;
  }
  return q;
}
function fit(P) { let mx = 0, my = 0; for (const p of P) { mx += p[0]; my += p[1]; } mx /= P.length; my /= P.length; let a = 0, b = 0, c = 0; for (const p of P) { const x = p[0] - mx, y = p[1] - my; a += x * x; b += x * y; c += y * y; } const t = 0.5 * Math.atan2(2 * b, a - c), nx = -Math.sin(t), ny = Math.cos(t); return [nx, ny, -(nx * mx + ny * my)]; }
/** 3x3 matrix that maps the points A onto B (four or more). */
export function homography(A, B) { const M = Array.from({ length: 8 }, () => new Float64Array(9)); for (let i = 0; i < A.length; i++) { const [x, y] = A[i], [u, v] = B[i]; for (const r of [[x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]]) for (let a = 0; a < 8; a++) for (let b = 0; b < 9; b++) M[a][b] += r[a] * r[b]; } const s = solve(M); return s && [...s, 1]; }
/** Solves the small linear system whose rows are [a..., b]. */
export function solve(M) { const n = M.length; for (let c = 0; c < n; c++) { let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r; if (Math.abs(M[p][c]) < 1e-14) return null; [M[c], M[p]] = [M[p], M[c]]; for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; if (f) for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; } } return M.map((r, i) => r[n] / r[i]); }
export const through = (H, x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]; };
function decode(g, w, h, c) {
  const H = homography([[0, 0], [6, 0], [6, 6], [0, 6]], c); if (!H) return null; const v = []; let lo = 255, hi = 0; for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { let s = 0; for (const [a, b] of [[0.5, 0.5], [0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]]) { const p = through(H, x + a, y + b); s += at(g, w, h, p[0], p[1]); } s /= 5; v.push(s); lo = Math.min(lo, s); hi = Math.max(hi, s); } if (hi - lo < 25) return null;
  const mid = (lo + hi) / 2; let frame = 0; for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) if ((x === 0 || y === 0 || x === 5 || y === 5) && v[y * 6 + x] > mid) frame++; if (frame > 2) return null; const bits = []; for (let y = 1; y < 5; y++) for (let x = 1; x < 5; x++) bits.push(v[y * 6 + x] > mid ? 1 : 0);
  let best = null; CODES.forEach((r, i) => r.forEach((k, rot) => { let e = 0; for (let j = 0; j < 16; j++) e += k[j] !== bits[j]; if (e <= 1 && (!best || e < best.err)) best = { i, rot, err: e }; })); if (!best) return null; const o = []; for (let k = 0; k < 4; k++) { const q = c[(k + best.rot) % 4]; o.push([q[0] + 0.5, q[1] + 0.5]); } return { id: best.i, err: best.err + frame * 0.1, c: o };
}
