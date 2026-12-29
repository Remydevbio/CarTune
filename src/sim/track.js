import { clamp, lerp } from './rng.js';
import { SURF, SURFS, EDGE, EDGES, F_JUMP } from './surfaces.js';
const DEG = Math.PI / 180;

function box(a, w, closed) { // running mean
  const n = a.length, r = new Float64Array(n), h = Math.floor(w / 2); if (h < 1) return Float64Array.from(a); const g = closed ? (i) => a[((i % n) + n) % n] : (i) => a[i < 0 ? 0 : i >= n ? n - 1 : i]; let s = 0;
  for (let i = -h; i <= h; i++) s += g(i); for (let i = 0; i < n; i++) { r[i] = s / (2 * h + 1); s += g(i + h + 1) - g(i - h); } return r;
}
const soft = (a, w, c) => box(box(a, w, c), w, c);

export const newFrame = () => ({ s: 0, i: 0, P: [0, 0, 0], T: [0, 0, 1], R: [-1, 0, 0], U: [0, 1, 0], k: 0, hw: 5, shL: 1, shR: 1 });
export const newSpot = () => ({ p: [0, 0, 0], N: [0, 1, 0], B: [-1, 0, 0], x: 0 });
export const newHit = () => ({ h: 0, n: [0, 1, 0], surf: SURF.asphalt, s: 0, d: 0, on: true, edge: 0 });

/**
 * A road from corners on a map. pts: [x, z, radius, height, { ...settings from here on }]. Settings: hw half width, shL/shR room beside the road up to the barrier, left/right what stands there,
 * surf, verge (ground beside the road), bank degrees at full bend, kerb true/false, flags, zone. Places are given in corners: 3 is the middle of corner 3, 3.5 half way to the next.
 * zones: [from, to, { settings }], humps: [place, length, height, 'crest' | 'jump' | 'dip'].
 */
export class Track {
  constructor(def) {
    this.def = def; const closed = (this.closed = def.closed !== false), pts = def.pts, m = pts.length, at = (i) => pts[((i % m) + m) % m];
    // straight lines with rounded corners
    const C = []; for (let i = 0; i < m; i++) { if (!closed && (i === 0 || i === m - 1)) { C.push({ t: 0, p: at(i), end: true }); continue; } const a = at(i - 1), b = at(i), c = at(i + 1); let ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1]; const lu = Math.hypot(ux, uz), lv = Math.hypot(vx, vz); ux /= lu; uz /= lu; vx /= lv; vz /= lv; const turn = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz), r = b[2] ?? 40; C.push({ p: b, ux, uz, vx, vz, turn, r, t: Math.abs(Math.tan(turn / 2)) * r, lu, lv }); }
    for (let k = 0; k < 6; k++) for (let i = 0; i < (closed ? m : m - 1); i++) { const a = C[i], b = C[(i + 1) % m], l = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]), sum = a.t + b.t; if (sum > l * 0.999) { const f = (l * 0.998) / sum; for (const q of [a, b]) if (!q.end) { q.t *= f; q.r = q.t / Math.max(1e-6, Math.abs(Math.tan(q.turn / 2))); } } }
    this.squeezed = C.map((c, i) => (!c.end && c.r < (c.p[2] ?? 40) * 0.8 ? [i, c.p[2], +c.r.toFixed(1)] : null)).filter(Boolean);
    const X = [], Z = [], Q = []; let mark = 0; const put = (x, z, u) => { X.push(x); Z.push(z); Q.push(u); };
    for (let i = 0; i < m; i++) {
      const c = C[i]; if (c.end) { put(c.p[0], c.p[1], i); } else {
        const steps = Math.max(2, Math.ceil(Math.abs(c.turn) * c.r / 1.5)), sx = c.p[0] - c.ux * c.t, sz = c.p[1] - c.uz * c.t, sg = Math.sign(c.turn) || 1, nx = -c.uz * sg, nz = c.ux * sg; // towards the middle of the bend
        for (let k = 0; k <= steps; k++) { const f = k / steps, a = Math.abs(c.turn) * f, al = Math.sin(a) * c.r, ac = (1 - Math.cos(a)) * c.r; put(sx + c.ux * al + nx * ac, sz + c.uz * al + nz * ac, i + (f - 0.5) * 0.3); }
      }
      if (!closed && i === m - 1) break; const d = C[(i + 1) % m], x0 = X[X.length - 1], z0 = Z[Z.length - 1], x1 = d.end ? d.p[0] : d.p[0] - d.ux * d.t, z1 = d.end ? d.p[1] : d.p[1] - d.uz * d.t, l = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(l / 2), u0 = Q[Q.length - 1], u1 = i + 1 - (d.end ? 0 : 0.15); for (let k = 1; k < n; k++) put(lerp(x0, x1, k / n), lerp(z0, z1, k / n), lerp(u0, u1, k / n)); mark = i;
    }
    if (closed) { X.push(X[0]); Z.push(Z[0]); Q.push(Q[0] + m); }
    // even steps of one metre, softened so that bends open and close gradually, and evened out again
    const even = (X, Z, Q, n0) => { const L = [0]; for (let i = 1; i < X.length; i++) L.push(L[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1])); const T = L[L.length - 1], n = n0 ?? Math.round(T), x = new Float64Array(n), z = new Float64Array(n), q = new Float64Array(n); let j = 0; for (let i = 0; i < n; i++) { const s = (i / (closed ? n : n - 1)) * T; while (j < L.length - 2 && L[j + 1] < s) j++; const t = clamp((s - L[j]) / Math.max(1e-9, L[j + 1] - L[j]), 0, 1); x[i] = lerp(X[j], X[j + 1], t); z[i] = lerp(Z[j], Z[j + 1], t); q[i] = lerp(Q[j], Q[j + 1], t); } return [x, z, q]; };
    let [x, z, q] = even(X, Z, Q); const ease = def.ease ?? 15, n1 = x.length, off = new Float64Array(n1); if (closed) { x = soft(x, ease, true); z = soft(z, ease, true); } else { const sx = soft(x, ease), sz = soft(z, ease); for (let i = 0; i < n1; i++) { const e = Math.min(i, n1 - 1 - i), k = clamp(e / 40, 0, 1); x[i] = lerp(x[i], sx[i], k); z[i] = lerp(z[i], sz[i], k); } } void off; void mark;
    if (closed) { [x, z, q] = even([...x, x[0]], [...z, z[0]], [...q, q[0] + m]); } else [x, z, q] = even(x, z, q);
    let n = x.length; if (closed) { const st = def.start ?? 0; let j = 0; while (j < n - 1 && q[j] < st) j++; const roll = (a, add) => Float64Array.from(a, (_, i) => (i + j < n ? a[i + j] : a[i + j - n] + add)); x = roll(x, 0); z = roll(z, 0); q = roll(q, m); }
    this.n = n; this.length = closed ? n : n - 1; this.q = q; this.m = m; const place = (this.place = (u) => { if (closed) while (u < q[0]) u += m; let a = 0, b = n - 1; while (a < b) { const c = (a + b) >> 1; if (q[c] < u) a = c + 1; else b = c; } return a; });
    // height through the corners that name one
    const K = []; pts.forEach((p, i) => { if (typeof p[3] === 'number') K.push([place(i), p[3]]); }); if (!K.length) K.push([0, def.y ?? 0]); K.sort((a, b) => a[0] - b[0]); const y0 = new Float64Array(n);
    if (K.length === 1) y0.fill(K[0][1]); else { const E = closed ? [[K[K.length - 1][0] - n, K[K.length - 1][1]], ...K, [K[0][0] + n, K[0][1]]] : K, sl = []; for (let i = 0; i < E.length - 1; i++) sl.push((E[i + 1][1] - E[i][1]) / Math.max(1, E[i + 1][0] - E[i][0])); const T = E.map((_, i) => { const a = sl[i - 1] ?? (closed ? sl[sl.length - 2] : 0), b = sl[i] ?? (closed ? sl[1] : 0); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); }); let j = 0; for (let i = 0; i < n; i++) { while (j < E.length - 2 && E[j + 1][0] < i) j++; const h = E[j + 1][0] - E[j][0], t = clamp((i - E[j][0]) / h, 0, 1), t2 = t * t, t3 = t2 * t; y0[i] = (2 * t3 - 3 * t2 + 1) * E[j][1] + (t3 - 2 * t2 + t) * h * T[j] + (-2 * t3 + 3 * t2) * E[j + 1][1] + (t3 - t2) * h * T[j + 1]; } }
    const y = soft(y0, def.soften ?? 31, closed), lift = (this.lift = new Float64Array(n)), jump = new Uint8Array(n);
    for (const [u, len, h, kind = 'crest'] of def.humps ?? []) { const c = place(u); for (let i = -Math.ceil(len); i <= len; i++) { const j = closed ? (c + i + n) % n : c + i; if (j < 0 || j >= n) continue; if (kind === 'jump') { const up = len * 0.7, dn = len * 0.55; if (i <= 0 && i > -up) { const t = 1 + i / up; lift[j] += h * t * t * (1.7 - 0.7 * t); } else if (i > 0 && i < dn) { const t = 1 - i / dn; lift[j] += h * t * t * (3 - 2 * t); } if (i > -3 && i < dn * 2.2) jump[j] = 1; } else { const t = i / len; lift[j] += (kind === 'dip' ? -h : h) * (1 + Math.cos(Math.PI * t)) / 2; } } }
    // settings
    const base = { hw: 5.5, shL: 2.5, shR: 2.5, left: 'rail', right: 'rail', surf: 'asphalt', verge: 'grass', bank: 4, kerb: false, flags: 0, zone: 0, ...def.base }, now = { ...base }, from = pts.map((p) => { if (p[4]) Object.assign(now, p[4]); return { ...now }; }); if (closed && pts.some((p) => p[4])) { /* settings run on past the end of the lap */ for (let i = 0; i < m && !pts[i][4]; i++) from[i] = { ...from[m - 1] }; }
    const zones = (def.zones ?? []).map(([a, b, o]) => ({ a, b, o })), S = []; for (let i = 0; i < n; i++) { let u = q[i]; if (closed) u = ((u % m) + m) % m; let c = from[Math.min(m - 1, Math.floor(u))]; for (const zn of zones) if (zn.a <= zn.b ? u >= zn.a && u < zn.b : u >= zn.a || u < zn.b) c = { ...c, ...zn.o }; S.push(c); }
    const num = (k, w) => soft(S.map((c) => c[k]), w, closed); this.hw = num('hw', 21).map((v) => v * 1.12 + 0.7) /* room for a car that goes sideways */; this.shL = num('shL', 13); this.shR = num('shR', 13); this.surf = Uint8Array.from(S, (c) => SURFS.indexOf(c.surf)); this.vergeL = Uint8Array.from(S, (c) => SURFS.indexOf(c.vergeL ?? c.verge)); this.vergeR = Uint8Array.from(S, (c) => SURFS.indexOf(c.vergeR ?? c.verge)); this.eL = Uint8Array.from(S, (c) => EDGES.indexOf(c.left)); this.eR = Uint8Array.from(S, (c) => EDGES.indexOf(c.right)); this.flags = Uint8Array.from(S, (c, i) => c.flags | (jump[i] ? F_JUMP : 0)); this.zone = Uint8Array.from(S, (c) => c.zone);
    for (const a of [this.surf, this.vergeL, this.vergeR]) for (const v of a) if (v === 255) throw Error(`${def.id}: unknown surface`); for (const a of [this.eL, this.eR]) for (const v of a) if (v === 255) throw Error(`${def.id}: unknown edge`);
    // bends: k > 0 turns right
    const W = closed ? (i) => ((i % n) + n) % n : (i) => clamp(i, 0, n - 1), th = new Float64Array(n); for (let i = 0; i < n; i++) { const a = W(i - 1), b = W(i + 1); th[i] = Math.atan2(x[b] - x[a], z[b] - z[a]); } const k0 = new Float64Array(n); for (let i = 0; i < n; i++) { let d = th[W(i + 1)] - th[W(i - 1)]; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; k0[i] = -d / 2; } this.W = W; this.k = soft(k0, 5, closed);
    const full = S.map((c) => c.bank), bank = (this.bank = soft(Float64Array.from(this.k, (k, i) => clamp(k * 45, -1, 1) * full[i] * DEG), 25, closed));
    const P = (this.P = new Float64Array(n * 3)), T = (this.T = new Float64Array(n * 3)), R = (this.R = new Float64Array(n * 3)), U = (this.U = new Float64Array(n * 3)); for (let i = 0; i < n; i++) { P[i * 3] = x[i]; P[i * 3 + 1] = y[i] + lift[i]; P[i * 3 + 2] = z[i]; }
    for (let i = 0; i < n; i++) { const a = W(i - 1), c = W(i + 1); let tx = P[c * 3] - P[a * 3], ty = P[c * 3 + 1] - P[a * 3 + 1], tz = P[c * 3 + 2] - P[a * 3 + 2]; const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l; const h = Math.hypot(tx, tz), rx = -tz / h, rz = tx / h, cb = Math.cos(bank[i]), sb = -Math.sin(bank[i]), ux = -rz * ty, uy = rz * tx - rx * tz, uz = rx * ty, o = i * 3; T[o] = tx; T[o + 1] = ty; T[o + 2] = tz; R[o] = rx * cb + ux * sb; R[o + 1] = uy * sb; R[o + 2] = rz * cb + uz * sb; U[o] = ux * cb - rx * sb; U[o + 1] = uy * cb; U[o + 2] = uz * cb - rz * sb; }
    const kv = new Float64Array(n); for (let i = 0; i < n; i++) kv[i] = (Math.asin(clamp(T[W(i + 1) * 3 + 1], -1, 1)) - Math.asin(clamp(T[W(i - 1) * 3 + 1], -1, 1))) / 2; this.kv = box(kv, 7, closed);
    this.curl = this.flat = new Float32Array(n); this.corners = this._corners(); this._kerbs(S); this._f = newFrame(); this._g = newFrame(); this._o = [0, 0, 0];
  }
  _corners() { const { k, n, closed } = this, r = []; let a0 = 0; if (closed) while (a0 < n && Math.abs(k[a0]) > 0.004) a0++; let i = a0; const end = closed ? a0 + n : n, K = (j) => k[j % n]; while (i < end) { if (Math.abs(K(i)) < 0.0048) { i++; continue; } const dir = Math.sign(K(i)), a = i; let ang = 0, peak = 0, ap = i; while (i < end && K(i) * dir > 0.0035) { ang += Math.abs(K(i)); if (Math.abs(K(i)) > peak) { peak = Math.abs(K(i)); ap = i; } i++; } if (ang > 11 * DEG) r.push({ a: a % n, b: i % n, len: i - a, dir, angle: ang, radius: 1 / peak, apex: Math.round((a + i) / 2) % n, tight: ap % n }); i++; } return r; }
  /** Kerbs: on the inside around the apex, on the outside where the car runs wide. */
  _kerbs(S) { const n = this.n, L = (this.kL = new Float32Array(n)), R = (this.kR = new Float32Array(n)); for (const c of this.corners) { const mid = c.apex, half = Math.min(c.len * 0.42, 45) + 4, on = (A, i) => { const j = this.W(i); if (S[j].kerb) A[j] = 1; }; const inn = c.dir > 0 ? R : L, out = c.dir > 0 ? L : R; for (let i = -Math.round(half); i <= half; i++) on(inn, mid + i); if (c.radius < 160) for (let i = 0; i < 26 + c.len * 0.12; i++) on(out, c.a + c.len - 8 + i); } this.kL = Float32Array.from(soft(L, 5, this.closed)); this.kR = Float32Array.from(soft(R, 5, this.closed)); }
  wrap(s) { const n = this.n; return this.closed ? ((s % n) + n) % n : s; }
  /** Way from a to b along the track, the short way round. */
  ahead(a, b) { let d = b - a; if (this.closed) { const n = this.n; d = (((d % n) + n * 1.5) % n) - n / 2; } return d; }
  at(s, f = this._f) {
    const n = this.n; let q = this.closed ? ((s % n) + n) % n : clamp(s, 0, n - 1.001); if (q >= n) q = 0; const i = Math.floor(q), t = q - i, j = this.closed ? (i + 1) % n : i + 1, over = this.closed ? 0 : s - q, L = (a) => a[i] + (a[j] - a[i]) * t, { P, T, R, U } = this; f.s = s; f.i = t > 0.5 ? j : i;
    for (let c = 0; c < 3; c++) { const o = i * 3 + c, m = j * 3 + c; f.T[c] = T[o] + (T[m] - T[o]) * t; f.R[c] = R[o] + (R[m] - R[o]) * t; f.U[c] = U[o] + (U[m] - U[o]) * t; f.P[c] = P[o] + (P[m] - P[o]) * t + (over ? f.T[c] * over : 0); }
    f.k = over ? 0 : L(this.k); f.hw = L(this.hw); f.shL = L(this.shL); f.shR = L(this.shR); return f;
  }
  /** Map position -> [s, d], searching near a known s. d counts metres to the right of the middle. */
  find(x, z, s, out = this._o) { const f = this._g; let d = 0; for (let i = 0; i < 4; i++) { this.at(s, f); const a = x - f.P[0], c = z - f.P[2], h2 = f.T[0] * f.T[0] + f.T[2] * f.T[2], t = (a * f.T[0] + c * f.T[2]) / h2, rh = Math.hypot(f.R[0], f.R[2]) || 1; d = (a * f.R[0] + c * f.R[2]) / rh; if (Math.abs(t) < 0.004) break; s += clamp(t / clamp(1 - f.k * d, 0.35, 3), -8, 8); } out[0] = this.closed ? this.wrap(s) : s; out[1] = d; return out; }
  /** The nearest place on the whole track, for when nothing is known. */
  locate(x, z, y = null) { let b = 1e18, s = 0; const P = this.P; for (let i = 0; i < this.n; i += 3) { const e = (P[i * 3] - x) ** 2 + (P[i * 3 + 2] - z) ** 2 + (y == null ? 0 : (P[i * 3 + 1] - y) ** 2 * 4); if (e < b) { b = e; s = i; } } return this.find(x, z, s, [0, 0, 0]); }
  /** Ground under a map position: height, slope and what it is made of. `land` answers for everything beyond the road and its shoulders. */
  ground(x, z, s, land, out) {
    const o = this.find(x, z, s), f = this._g, i = f.i, d = o[1], a = Math.abs(d), right = d > 0; out.s = o[0]; out.d = d; const sh = right ? f.shR : f.shL, U = f.U, over = a - f.hw; out.on = over <= 0.05; out.edge = f.hw + sh - a;
    const dx = x - f.P[0], dz = z - f.P[2]; let h = f.P[1] - (U[0] * dx + U[2] * dz) / U[1]; const inside = this.closed || (s > -30 && s < this.n + 30);
    if (inside && (over <= sh + 0.02 || !land)) { const kb = (right ? this.kR : this.kL)[i]; if (over > 0) { if (kb > 0.3 && over < 1.15) { out.surf = SURF.kerb; h += 0.045 * kb * Math.min(1, over * 6) * (over > 0.95 ? (1.15 - over) * 5 : 1); } else { out.surf = SURF[SURFS[(right ? this.vergeR : this.vergeL)[i]]]; h -= 0.03 * Math.min(1, over * 3); } } else out.surf = SURF[SURFS[this.surf[i]]]; out.h = h; out.n[0] = U[0]; out.n[1] = U[1]; out.n[2] = U[2]; return out; }
    out.surf = SURF[land?.surfAt?.(x, z) ?? SURFS[(right ? this.vergeR : this.vergeL)[i]]]; const e = 0.6, a0 = land.h(x, z), ax = land.h(x + e, z), az = land.h(x, z + e); let nx = a0 - ax, nz = a0 - az; const l = Math.hypot(nx, e, nz); out.h = a0; out.n[0] = nx / l; out.n[1] = e / l; out.n[2] = nz / l; return out;
  }
  /** Point on the road surface, d metres right of the middle. */
  spot(f, d, out = newSpot()) { for (let i = 0; i < 3; i++) { out.p[i] = f.P[i] + f.R[i] * d; out.B[i] = f.R[i]; out.N[i] = f.U[i]; } out.x = d; return out; }
  /** Room to the barrier on one side. */
  room(f, side) { return f.hw + (side < 0 ? f.shL : f.shR); }
  edge(i, right) { return EDGE[EDGES[(right ? this.eR : this.eL)[i]]]; }
}
export { SURFS, EDGES };
