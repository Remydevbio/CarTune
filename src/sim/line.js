import { clamp, lerp } from './rng.js';
import { SURF, SURFS } from './surfaces.js';

/** The racing line: offsets from the middle of the road (right is positive) that open the bends as far as the road allows. */
export function racingLine(track, margin = 1.35) {
  const { n, P, R, closed } = track, off = new Float64Array(n), hx = new Float64Array(n), hz = new Float64Array(n); for (let i = 0; i < n; i++) { const l = Math.hypot(R[i * 3], R[i * 3 + 2]); hx[i] = R[i * 3] / l; hz[i] = R[i * 3 + 2] / l; } const X = (i) => P[i * 3] + hx[i] * off[i], Z = (i) => P[i * 3 + 2] + hz[i] * off[i], W = track.W;
  const cur = (ax, az, bx, bz, cx, cz) => { const x1 = cx - bx, z1 = cz - bz, x2 = ax - bx, z2 = az - bz, x3 = cx - ax, z3 = cz - az, d = Math.sqrt((x1 * x1 + z1 * z1) * (x2 * x2 + z2 * z2) * (x3 * x3 + z3 * z3)); return d < 1e-9 ? 0 : (2 * (x1 * z2 - z1 * x2)) / d; };
  const set = (p, i, q, target) => { const px = X(p), pz = Z(p), qx = X(q), qz = Z(q), dx = qx - px, dz = qz - pz, old = off[i], den = dx * hz[i] - dz * hx[i]; if (Math.abs(den) > 1e-6) off[i] = (dz * (P[i * 3] - px) - dx * (P[i * 3 + 2] - pz)) / den; const m = Math.max(0.3, track.hw[i] - margin); off[i] = clamp(off[i], -m * 1.2, m * 1.2); const e = 1e-3, k = cur(px, pz, X(i) + hx[i] * e, Z(i) + hz[i] * e, qx, qz); if (Math.abs(k) > 1e-10) { off[i] += (e / k) * target; off[i] = clamp(off[i], -m, m); } else off[i] = old; };
  for (const step of [32, 16, 8, 4]) {
    const N = Math.floor(n / step), I = (j) => (closed ? ((j % N) + N) % N : clamp(j, 0, N - 1)) * step; for (let it = 0; it < 26 * Math.sqrt(step); it++) for (let j = closed ? 0 : 1; j < (closed ? N : N - 1); j++) { const p = I(j - 1), i = I(j), q = I(j + 1), pp = I(j - 2), qq = I(j + 2), a = cur(X(pp), Z(pp), X(p), Z(p), X(i), Z(i)), b = cur(X(i), Z(i), X(q), Z(q), X(qq), Z(qq)), la = Math.hypot(X(i) - X(p), Z(i) - Z(p)), lb = Math.hypot(X(i) - X(q), Z(i) - Z(q)); set(p, i, q, (lb * a + la * b) / (la + lb || 1)); }
    for (let j = 0; j < N; j++) { const a = I(j), b = closed && j === N - 1 ? 0 : I(j + 1), len = closed && j === N - 1 ? n - a : b - a; if (len <= 0) continue; for (let k = 1; k < len; k++) { const m = track.hw[a + k] - margin; off[a + k] = clamp(lerp(off[a], off[b], k / len), -m, m); } } if (!closed) for (let i = I(N - 1); i < n; i++) off[i] = off[I(N - 1)];
  }
  for (let r = 0; r < 3; r++) { const c = off.slice(); for (let i = 0; i < n; i++) off[i] = (c[W(i - 2)] + c[W(i - 1)] + c[i] + c[W(i + 1)] + c[W(i + 2)]) / 5; }
  // bend of the line itself, over a few metres
  const k = new Float64Array(n), g = 4; for (let i = 0; i < n; i++) { const a = W(i - g), b = W(i + g); k[i] = i === a || i === b ? 0 : cur(X(a), Z(a), X(i), Z(i), X(b), Z(b)); } const ks = new Float64Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = -3; j <= 3; j++) s += k[W(i + j)]; ks[i] = s / 7; }
  return { off, k: ks };
}
/** Speed a car can carry everywhere along the line. */
export function speeds(track, line, p, skill = 1) {
  const { n, closed } = track, v = new Float64Array(n), ty = p.tyre, mass = p.kg, hold = (i) => { const sf = SURF[SURFS[track.surf[i]]], lo = Math.min(1, sf.loose * 1.4), g = sf === SURF.ice ? ty.ice : sf.fx === 'snow' ? ty.snow : sf === SURF.wet && ty.wet ? ty.wet : lerp(ty.firm, ty.loose, lo); return sf.mu * Math.min(p.gripF, p.gripR) * (g / ty.firm); }, mu = new Float64Array(n); for (let i = 0; i < n; i++) mu[i] = hold(i);
  const df = 0.6 * 1.9 * (p.dfF + p.dfR) / mass; for (let i = 0; i < n; i++) { const k = Math.abs(line.k[i]), m = mu[i] * skill * 0.97, lean = Math.sin(track.bank[i]) * Math.sign(-line.k[i] * 1) * -1, g = 9.81 * (m + Math.max(-0.05, lean * 0.8)) + (track.kv[i] > 0 ? 0 : 0); const den = k - m * df; let c = den > 1e-5 ? Math.sqrt(g / den) : 99; if (track.kv[i] < -0.002) c = Math.min(c, Math.sqrt((9.81 * 0.95) / -track.kv[i])); v[i] = Math.min(c, p.vTop * 0.97); }
  const loops = closed ? 2 : 1, a = (i, s) => { const used = Math.min(1, (s * s * Math.abs(line.k[i])) / (9.81 * mu[i] * skill + 1e-6)); return Math.sqrt(Math.max(0.04, 1 - used * used)); };
  for (let r = 0; r < loops; r++) for (let i = n - 1; i >= 0; i--) { const j = closed ? (i + 1) % n : Math.min(n - 1, i + 1), s = v[j], dec = 9.81 * mu[i] * skill * 0.86 * a(i, s) + (0.6 * p.cda * s * s) / mass + 9.81 * track.T[i * 3 + 1]; v[i] = Math.min(v[i], Math.sqrt(s * s + 2 * Math.max(0.5, dec))); }
  const u = v.slice(); if (!closed) u[0] = Math.min(u[0], 4); const driven = p.awd ? 1 : p.drive === 'fwd' ? p.front * 0.92 : (1 - p.front) * 1.18; for (let r = 0; r < loops; r++) for (let i = 0; i < n; i++) { const j = closed ? (i + n - 1) % n : Math.max(0, i - 1), s = Math.max(4, u[j]), acc = Math.min((p.W * 0.8) / s / mass, 9.81 * mu[i] * driven * 0.92 * a(i, s)) - (0.6 * p.cda * s * s) / mass - 9.81 * track.T[i * 3 + 1] - 0.15; u[i] = Math.min(u[i], Math.sqrt(Math.max(4, s * s + 2 * acc))); }
  let t = 0; for (let i = 0; i < n; i++) t += 1 / Math.max(2, u[i]); return { v, u, time: t };
}
