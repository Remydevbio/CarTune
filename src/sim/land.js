import { clamp, lerp, smooth, fbm, ridged } from './rng.js';
import { EDGES, F_BRIDGE, F_TUNNEL, F_JUMP } from './surfaces.js';
const DROP = EDGES.indexOf('none');

/**
 * The ground around a road, as a function of the map position. It follows the road exactly beside the tarmac and turns into hills further out.
 * o.amp / o.scale: hills, o.ridge / o.far: mountains far out, o.left / o.right: steepness of the ground beside the road (rise per metre), o.reach: how far that goes, o.blend: width of the seam,
 * o.tilt + o.down [x, z]: the whole mountainside leans that way, o.roof: hill over tunnels, o.gorge: depth of the ground under bridges, o.sea: height of the water, o.bed: how deep it gets, o.bench: steps in the hill,
 * o.pits: [[x, z, radius, depth, rim]] hollows (lakes, quarry) or, with a negative depth, hills.
 */
export class Land {
  constructor(road, o = {}, seed = 7) {
    this.road = road; this.seed = seed; this.o = o = { amp: 10, scale: 90, ridge: 60, far: 320, blend: 9, reach: 40, left: 0, right: 0, sharp: 4, ...o }; const { P, R, T, n } = road;
    const deep = new Float32Array(n); if (o.roof) { for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) deep[i] = road.flags[i] & F_TUNNEL ? Math.min(12, deep[road.W(i - 1)] + 1) : 0; const back = new Float32Array(n); for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) back[i] = road.flags[i] & F_TUNNEL ? Math.min(12, back[road.W(i + 1)] + 1) : 0; for (let i = 0; i < n; i++) deep[i] = Math.min(deep[i], back[i]); }
    const S = []; for (let i = 0; i < n; i += 2) { const q = i * 3, h = Math.hypot(R[q], R[q + 2]) || 1, g = Math.hypot(T[q], T[q + 2]) || 1, free = !!(road.flags[i] & F_BRIDGE); S.push({ i, x: P[q], y: P[q + 1] - road.lift[i] * (road.flags[i] & F_JUMP ? 0.6 : 0) - (o.gorge && free ? o.gorge : 0), z: P[q + 2], rx: R[q] / h, rz: R[q + 2] / h, lean: R[q + 1] / h, eL: road.hw[i] + road.shL[i], eR: road.hw[i] + road.shR[i], hw: road.hw[i], free, deck: free ? P[q + 1] : null, tx: T[q] / g, tz: T[q + 2] / g, fall: road.flags[i] & F_JUMP ? 0 : T[q + 1] / g, top: deep[i] / 12, dl: road.eL[i] === DROP, dr: road.eR[i] === DROP }); }
    this.S = S; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9; for (const s of S) { x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); z0 = Math.min(z0, s.z); z1 = Math.max(z1, s.z); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y); } this.box = { x0, x1, z0, z1 }; this.top = y1; this.bottom = y0;
    let sx = 0, sy = 0, sz = 0; for (const s of S) { sx += s.x; sy += s.y; sz += s.z; } const m = S.length, cx = sx / m, cy = sy / m, cz = sz / m; let xx = 40000, xz = 0, zz = 40000, xy = 0, zy = 0; for (const s of S) { const a = s.x - cx, b = s.y - cy, c = s.z - cz; xx += a * a; xz += a * c; zz += c * c; xy += a * b; zy += c * b; } const D = xx * zz - xz * xz; this.pl = [cx, cy, cz, (xy * zz - zy * xz) / D, (zy * xx - xy * xz) / D];
    const dn = o.down ?? [1, 0], dl = Math.hypot(...dn); this.D = [dn[0] / dl, dn[1] / dl];
    // coarse grid of road heights, smoothly spread
    const g = (this.g = 14), pad = (this.pad = o.pad ?? 420); this.gx = x0 - pad; this.gz = z0 - pad; const nx = (this.nx = Math.ceil((x1 - x0 + 2 * pad) / g) + 1), nz = (this.nz = Math.ceil((z1 - z0 + 2 * pad) / g) + 1); this.B = new Float32Array(nx * nz); this.M = new Float32Array(nx * nz); this.U = new Float32Array(nx * nz);
    const every = Math.max(5, Math.round(S.length / 260)), step = S.filter((_, i) => i % every === 0); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = this.gx + i * g, z = this.gz + j * g; let w = 0, y = 0, near = 1e9, ns = null; for (const s of step) { const d2 = (s.x - x) ** 2 + (s.z - z) ** 2, k = 1 / ((d2 + 160) * (d2 + 160)); w += k; y += k * s.y; if (d2 < near) { near = d2; ns = s; } } near = Math.sqrt(near); const u = (this.U[j * nx + i] = (x - ns.x) * this.D[0] + (z - ns.z) * this.D[1]), p = this.plane(x, z), t = smooth(20, 330, near); this.B[j * nx + i] = o.tilt ? y / w + (u > 0 ? -o.tilt * 0.85 * Math.min(u, 420) : o.tilt * 0.7 * Math.min(-u, 260)) * smooth(8, 60, near) : lerp(y / w, p, t); this.M[j * nx + i] = near; }
    // which samples matter near a spot
    const c = (this.c = 8), rad = 9; this.cx = x0 - 80; this.cz = z0 - 80; this.cn = Math.ceil((x1 - x0 + 160) / c); this.cm = Math.ceil((z1 - z0 + 160) / c); this.near = new Array(this.cn * this.cm);
    for (let k = 0; k < S.length; k++) { const s = S[k], a = Math.floor((s.x - this.cx) / c), b = Math.floor((s.z - this.cz) / c); for (let j = Math.max(0, b - rad); j <= Math.min(this.cm - 1, b + rad); j++) for (let i = Math.max(0, a - rad); i <= Math.min(this.cn - 1, a + rad); i++) (this.near[j * this.cn + i] ??= []).push(k); }
    for (let q = 0; q < this.near.length; q++) { const l = this.near[q]; if (!l) continue; const x = this.cx + ((q % this.cn) + 0.5) * c, z = this.cz + (Math.floor(q / this.cn) + 0.5) * c; let m = 1e9; for (const k of l) m = Math.min(m, Math.hypot(S[k].x - x, S[k].z - z)); this.near[q] = l.filter((k) => Math.hypot(S[k].x - x, S[k].z - z) < m + 17); }
    this.sea = o.sea ?? null; this.out = { h: 0, d: 0, edge: 99, verge: 99, i: 0, side: 1 };
  }
  plane(x, z) { const [cx, cy, cz, a, b] = this.pl; const y = cy + a * (x - cx) + b * (z - cz), lo = this.bottom - 26, hi = this.top + 60; return y < lo ? lo - (lo - y) * 0.06 : y > hi ? hi + (y - hi) * 0.35 : y; }
  grid(a, x, z) { const u = clamp((x - this.gx) / this.g, 0, this.nx - 1.001), v = clamp((z - this.gz) / this.g, 0, this.nz - 1.001), i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, q = j * this.nx + i, n = this.nx; const S = s * s * (3 - 2 * s), T = t * t * (3 - 2 * t); return lerp(lerp(a[q], a[q + 1], S), lerp(a[q + n], a[q + n + 1], S), T); }
  /** Height and how it relates to the road: d metres from the middle, edge metres beyond the shoulder or beside a bridge (0 or less: road), verge the same without the bridges. */
  at(x, z, out = this.out) {
    const { o, S } = this, i = Math.floor((x - this.cx) / this.c), j = Math.floor((z - this.cz) / this.c), inside = i >= 0 && j >= 0 && i < this.cn && j < this.cm, l = inside ? this.near[j * this.cn + i] : null;
    const far = this.grid(this.M, x, z); let base = this.grid(this.B, x, z), w = 0, y = 0, e = 0, d = 1e9, best = null, off = 0, tn = 0, hwS = 0, cap = 1e9, under = 1e9, nd = 1e9;
    if (o.pits) for (const [px, pz, pr, dp, rim = 0.35] of o.pits) { const q = Math.hypot(x - px, z - pz) + 12 * fbm(x / 45, z / 45, 2, 5); if (q < pr) base -= dp * smooth(pr, pr * (1 - rim), q); }
    if (l) for (const k of l) {
      const s = S[k], dx = x - s.x, dz = z - s.z, r2 = dx * dx + dz * dz, across = dx * s.rx + dz * s.rz, edge = across < 0 ? s.eL : s.eR;
      if (s.free) { const side = Math.max(0, Math.abs(across) - edge), q = Math.hypot(side, Math.max(0, Math.abs(dx * s.tx + dz * s.tz) - 1.2)); cap = Math.min(cap, s.deck + s.lean * clamp(across, -edge, edge) - 0.9 + q * 1.1); if (r2 < nd) nd = r2; if (q < under) under = q; continue; }
      const f = o.sharp === 4 ? 1 / (r2 * r2 + 0.5) : 1 / (r2 * r2 + 0.5) ** (o.sharp / 4); w += f; y += f * (s.y + s.lean * clamp(across, -edge, edge) + s.fall * clamp(dx * s.tx + dz * s.tz, -4, 4)); e += f * edge; hwS += f * s.hw; tn += f * s.top; if (r2 < d) { d = r2; best = s; off = across; }
    }
    // another part of the road far above or below must not pull at this one: beside the tarmac only its own stretch counts, half way between them both do
    if (best) { let W = 0, Y = 0, d2 = 1e9, other = false; for (const k of l) if (!S[k].free && Math.abs(S[k].y - best.y) > 5) { other = true; break; } if (other) { for (const k of l) { const s = S[k]; if (s.free) continue; const m = smooth(5, 11, Math.abs(s.y - best.y)), dx = x - s.x, dz = z - s.z, r2 = dx * dx + dz * dz, f = (1 - m) / (r2 * r2 + 0.5); if (m > 0) d2 = Math.min(d2, Math.sqrt(r2) + (1 - m) * 30); const across = dx * s.rx + dz * s.rz; W += f; Y += f * (s.y + s.lean * clamp(across, -s.eL, s.eR) + s.fall * clamp(dx * s.tx + dz * s.tz, -4, 4)); } if (d2 < 1e8) { const E = e / w + 2.2; y = w * lerp(Y / W, y / w, smooth(0, 1, (Math.sqrt(d) - E) / Math.max(0.01, d2 - E))); } } }
    const hills = o.amp * fbm(x / o.scale, z / o.scale, 4, this.seed); out.side = 1; out.i = best ? best.i : 0; const big = o.ridge ? o.ridge * (ridged(x / o.far, z / o.far, 4, this.seed + 9) - 0.35) * smooth(70, 420, far) * (o.tilt ? 1 - smooth(-60, 90, this.grid(this.U, x, z)) : 1) : 0;
    if (!best) { out.d = far; out.verge = Math.max(9, far - 8); out.edge = Math.min(out.verge, under); let h = this._bench(base + hills * smooth(20, 110, far) + big, 1); if (this.sea != null) h = this._shore(h); out.h = Math.min(h, cap); return out; }
    d = Math.sqrt(d); const road = y / w, edge = e / w, side = off < 0 ? -1 : 1, over = d - edge; let rise = side < 0 ? o.left : o.right; if (o.tilt) { const c = side * (best.rx * this.D[0] + best.rz * this.D[1]); rise = -o.tilt * c * (c > 0 ? 1.05 : 0.95); } if (o.drop && (side < 0 ? best.dl : best.dr)) rise = -o.drop;
    const reach = o.reach, climb = rise * reach * (1 - Math.exp(-Math.max(0, over) / reach)) * Math.min(1, Math.abs(off) / Math.max(d, 0.01)), t = smooth(0.4, o.blend, over), wall = Math.abs(rise), out2 = smooth(reach * 0.6, reach * 2.6, over);
    let h = road + climb + (hills * 0.6 + o.amp * 0.22 * fbm(x / 9, z / 9, 3, this.seed + 5) * Math.min(1, 0.5 + wall)) * t; h = lerp(h, base + hills * smooth(14, 80, over), rise ? out2 : t) + big;
    if (tn > 0) h += o.roof * (tn / w) * smooth(2.6, 6.5, over) * (1 - smooth(16, 60, over)) * (0.8 + 0.4 * fbm(x / 11, z / 11, 3, this.seed + 3));
    h = this._bench(h, smooth(2, 9, over)); if (over < 0.3) h = lerp(road - 0.03 - 0.3 * smooth(0.35, 1.3, hwS / w - d), h, smooth(-0.2, 0.3, over)); if (this.sea != null && over > 1) h = this._shore(h);
    if (cap < h) h = lerp(h, cap, nd < d * d ? 1 : smooth(0.2, 2.5, over)); // never through the boards of a bridge
    out.h = h; out.d = d; out.verge = over; out.edge = Math.min(over, under); out.side = side; return out;
  }
  /** Steps cut into the hill: mines and terraces. */
  _bench(h, k) { const { bench: b, face = 0.3, terrace = 1 } = this.o; if (!b) return h; const q = h / b, i = Math.floor(q); return lerp(h, (i + smooth(0, face, q - i)) * b, k * terrace); }
  _shore(h) { const s = this.sea; return h > s + 1.5 ? h : s + 1.5 - (s + 1.5 - h) * 0.5; }
  h(x, z) { return this.at(x, z).h; }
}
