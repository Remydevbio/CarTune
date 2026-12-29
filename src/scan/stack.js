import { blur } from './mask.js';
/** Puts pictures of the same thing with different focus together: every place comes from the picture in which it is sharpest. */
const grey = (d, n) => { const L = new Float32Array(n); for (let i = 0, j = 0; i < n; i++, j += 4) L[i] = (d[j] * 0.3 + d[j + 1] * 0.6 + d[j + 2] * 0.1) / 255; return L; };
/** Solves a small set of equations. */
const solve = (A, b) => { const n = b.length, M = A.map((r, i) => [...r, b[i]]); for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; if (Math.abs(M[i][i]) < 1e-12) return null; for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; } } return M.map((r, i) => r[n] / r[i]); };
/** Even light and an equal blur, so that only the shapes are compared. */
const calm = (L, w, h) => { const a = blur(blur(L, w, h, 2), w, h, 1), m = blur(a, w, h, Math.max(4, Math.round(w / 12))); for (let i = 0; i < a.length; i++) a[i] -= m[i]; return a; };
/**
 * How picture B has to be moved, turned and scaled (about its middle) to lie on picture A: [a, b, tx, ty] with x' = (1+a)x - b y + tx, in parts of the width.
 * a list of [A, B, w, h] from small to large; car: the box that counts. Returns { q, fit } with fit up to 1.
 */
export function align(levels, car = [0, 0, 1, 1]) {
  const q = [0, 0, 0, 0]; let fit = 0; for (const [A, B, w, h] of levels) {
    const cx = w / 2, cy = h / 2, x0 = Math.max(2, Math.floor(car[0] * w)), x1 = Math.min(w - 2, Math.ceil(car[2] * w)), y0 = Math.max(2, Math.floor(car[1] * h)), y1 = Math.min(h - 2, Math.ceil(car[3] * h)); for (let it = 0; it < 14; it++) {
      const H = Array.from({ length: 5 }, () => new Float64Array(5)), g = new Float64Array(5); let aa = 0, bb = 0, ab = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const X = x - cx, Y = y - cy, u = (1 + q[0]) * X - q[1] * Y + q[2] * w + cx, v = q[1] * X + (1 + q[0]) * Y + q[3] * w + cy; if (u < 1 || v < 1 || u >= w - 2 || v >= h - 2) continue; const i = u | 0, j = v | 0, f = u - i, k = v - j, o = j * w + i, p = B[o] * (1 - f) * (1 - k) + B[o + 1] * f * (1 - k) + B[o + w] * (1 - f) * k + B[o + w + 1] * f * k, gx = ((B[o + 1] - B[o]) * (1 - k) + (B[o + w + 1] - B[o + w]) * k), gy = ((B[o + w] - B[o]) * (1 - f) + (B[o + w + 1] - B[o + 1]) * f), a = A[y * w + x], J = [gx * X + gy * Y, -gx * Y + gy * X, gx * w, gy * w, -a], r = a - p; aa += a * a; bb += p * p; ab += a * p; for (let m = 0; m < 5; m++) { g[m] += J[m] * r; for (let n = m; n < 5; n++) H[m][n] += J[m] * J[n]; } }
      for (let m = 0; m < 5; m++) { for (let n = 0; n < m; n++) H[m][n] = H[n][m]; H[m][m] *= 1.0005; } fit = ab / Math.sqrt(aa * bb + 1e-12); const s = solve(H.map((r) => [...r]), [...g]); if (!s || s.some((v) => !Number.isFinite(v))) break; for (let m = 0; m < 4; m++) q[m] += s[m]; if (Math.max(...s.slice(0, 4).map(Math.abs)) * w < 0.01) break;
    }
  } return { q, fit };
}
/** Mixes pictures (RGBA, same size, already lying on each other) by their sharpness. */
export function mix(D, w, h) {
  const n = w * h, r = Math.max(3, Math.round(w / 140)), S = D.map((d) => { const L = blur(grey(d, n), w, h, 1), e = new Float32Array(n); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; e[i] = Math.abs(4 * L[i] - L[i - 1] - L[i + 1] - L[i - w] - L[i + w]); } return blur(blur(e, w, h, r), w, h, r); }), W = S.map(() => new Float32Array(n)); for (let i = 0; i < n; i++) { let m = 1.5e-3; for (const s of S) m = Math.max(m, s[i]); let t = 0; S.forEach((s, k) => { const a = ((s[i] + 1e-4) / m) ** 8; W[k][i] = a; t += a; }); for (const q of W) q[i] /= t; } const B = W.map((q) => blur(q, w, h, Math.max(1, r >> 1))), out = new Uint8ClampedArray(n * 4); for (let i = 0, j = 0; i < n; i++, j += 4) { let a = 0, b = 0, c = 0; for (let k = 0; k < D.length; k++) { const q = B[k][i], d = D[k]; a += d[j] * q; b += d[j + 1] * q; c += d[j + 2] * q; } out[j] = a; out[j + 1] = b; out[j + 2] = c; out[j + 3] = 255; } return out;
}
if (globalThis.WorkerGlobalScope && self instanceof WorkerGlobalScope) self.onmessage = ({ data: { shots, car } }) => {
  const w = shots[0].width, h = shots[0].height, mid = shots.length >> 1, sheet = (W, H) => new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true }), small = (b, W) => { const H = Math.round((h / w) * W), g = sheet(W, H); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, W, H); return [calm(grey(g.getImageData(0, 0, W, H).data, W * H), W, H), H]; }, sizes = [160, 320, 640].filter((s) => s <= w), base = sizes.map((s) => small(shots[mid], s)), layers = []; let used = 0;
  shots.forEach((b, i) => { const g = sheet(w, h); if (i !== mid) { const { q, fit } = align(sizes.map((s, k) => [base[k][0], small(b, s)[0], s, base[k][1]]), car); if (fit < 0.8 || Math.abs(q[0]) > 0.08 || Math.hypot(q[2], q[3]) > 0.12) return; const d = (1 + q[0]) ** 2 + q[1] ** 2, a = (1 + q[0]) / d, c = -q[1] / d, x = q[2] * w, y = q[3] * w; g.drawImage(shots[mid], 0, 0); g.imageSmoothingQuality = 'high'; g.setTransform(a, c, -c, a, w / 2 - (a * (w / 2 + x) - c * (h / 2 + y)), h / 2 - (c * (w / 2 + x) + a * (h / 2 + y))); } g.drawImage(b, 0, 0); layers.push(g.getImageData(0, 0, w, h).data); used++; });
  const g = sheet(w, h); g.putImageData(new ImageData(mix(layers, w, h), w, h), 0, 0); const bitmap = g.canvas.transferToImageBitmap(); self.postMessage({ bitmap, used }, [bitmap]);
};
