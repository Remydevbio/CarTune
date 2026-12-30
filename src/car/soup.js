/**
 * A triangle mesh that can be cut along curves. Every vertex has a place, a normal and four helper numbers (`aux`) that the
 * cutting functions may use; every triangle has a material number. Cutting puts new vertices exactly on the curve, so window
 * frames, lamps and wheel arches come out as clean lines however coarse the mesh is.
 */
export const M = { paint: 0, second: 1, black: 2, chrome: 3, lamp: 4, tail: 5, grille: 6, rubber: 7, rim: 8, disc: 9, caliper: 10, cabin: 11, glow: 12, gap: 13, steel: 14, glass: 15, orange: 16, carbon: 17, seat: 18, wood: 19, plate: 20, lip: 21, duck: 22, own: 23 };
/** What a corner belongs to, for cars that lose parts: the metal of the body, things lying on it that go with whatever panel is below, and parts of their own. */
export const PART = { none: 0, skin: 1, trim: 2, hood: 3, boot: 4, door: 5, doorB: 6, bumperF: 7, bumperR: 8, mirror: 9, wing: 10, lip: 11, guard: 12, diffuser: 13, rack: 14, skirt: 15, roof: 16, cab: 17 };
const NAMES = Object.keys(PART), SIDED = new Set(['door', 'doorB', 'mirror', 'skirt']);

export class Soup {
  constructor() { this.p = []; this.n = []; this.a = []; this.t = []; this.m = []; this.g = []; this.now = 0; this.count = 0; }
  vert(x, y, z, nx = 0, ny = 1, nz = 0, a = 0, b = 0, c = 0, d = 0) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.a.push(a, b, c, d); this.g.push(this.now); return this.count++; }
  tri(a, b, c, m) { this.t.push(a, b, c); this.m.push(m); }
  quad(a, b, c, d, m) { this.tri(a, b, c, m); this.tri(a, c, d, m); }

  /** Splits the triangles of material `from` along f = 0; those where f < 0 become material `to`. f gets (x, y, z, nx, ny, nz, aux..., vertex). */
  cut(from, to, f, only) {
    const { p, n, a, t, m } = this, v0 = this.count, val = new Float64Array(v0), known = new Uint8Array(v0), edges = new Map(), T = [], Mt = [];
    const at = (i) => f(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], n[i * 3], n[i * 3 + 1], n[i * 3 + 2], a[i * 4], a[i * 4 + 1], a[i * 4 + 2], a[i * 4 + 3]);
    const of = (i) => { if (!known[i]) { known[i] = 1; const v = at(i); val[i] = Math.abs(v) < 1e-7 ? 1e-7 : v; } return val[i]; };
    const mid = (i, j) => {
      const key = i < j ? i * 4194304 + j : j * 4194304 + i, hit = edges.get(key); if (hit !== undefined) return hit;
      let lo = 0, hi = 1, vl = of(i), vh = of(j), k = vl / (vl - vh); const id = this.count++, o = id * 3, q = id * 4; this.g[id] = this.g[i]; const put = (k) => { for (let c = 0; c < 3; c++) { p[o + c] = p[i * 3 + c] + (p[j * 3 + c] - p[i * 3 + c]) * k; n[o + c] = n[i * 3 + c] + (n[j * 3 + c] - n[i * 3 + c]) * k; } for (let c = 0; c < 4; c++) a[q + c] = a[i * 4 + c] + (a[j * 4 + c] - a[i * 4 + c]) * k; };
      for (let s = 0; s < 3; s++) { put(k); const v = at(id); if (Math.abs(v) < 1e-5) break; if (v * vl > 0) { lo = k; vl = v; } else { hi = k; vh = v; } k = lo + (hi - lo) * Math.min(0.95, Math.max(0.05, vl / (vl - vh))); } put(k);
      const l = Math.hypot(n[o], n[o + 1], n[o + 2]) || 1; n[o] /= l; n[o + 1] /= l; n[o + 2] /= l; edges.set(key, id); return id;
    };
    for (let i = 0; i < m.length; i++) {
      const A = t[i * 3], B = t[i * 3 + 1], C = t[i * 3 + 2]; if (m[i] !== from || (only && !only(A, B, C, this))) { T.push(A, B, C); Mt.push(m[i]); continue; }
      const s = [of(A) < 0, of(B) < 0, of(C) < 0], c = s[0] + s[1] + s[2]; if (c === 0 || c === 3) { T.push(A, B, C); Mt.push(c ? to : from); continue; }
      const V = [A, B, C], one = c === 1 ? s.indexOf(true) : s.indexOf(false), x = V[one], y = V[(one + 1) % 3], z = V[(one + 2) % 3], xy = mid(x, y), xz = mid(x, z), [in1, in2] = c === 1 ? [to, from] : [from, to];
      T.push(x, xy, xz, xy, y, z, xy, z, xz); Mt.push(in1, in2, in2);
    }
    this.t = T; this.m = Mt; return this;
  }
  /** Draws a line of half width `half` along f = 0. The first cuts put corners on the line itself, so that it cannot slip through the middle of a triangle. */
  line(from, to, f, half, only) { const T = 25; this.cut(from, T, f, only); this.cut(from, to, (...v) => Math.abs(f(...v)) - half, only); this.cut(T, to, (...v) => Math.abs(f(...v)) - half); for (let i = 0; i < this.m.length; i++) if (this.m[i] === T) this.m[i] = from; return this; }
  /** Puts corners along f = 0 in everything that `only` lets through, so that the two sides can part there. */
  score(f, only) { for (const k of new Set(this.m)) { this.cut(k, 33, f, only); for (let i = 0; i < this.m.length; i++) if (this.m[i] === 33) this.m[i] = k; } return this; }
  /** Name of the part a triangle belongs to, or ''; with a + for things that lie on a panel and are not the panel itself. panels: [{ id, f, lo, hi }], f below 0 inside, for the metal of the body between the helper numbers lo and hi. */
  part(i, panels) { const { t, p, g, a } = this, [A, B, C] = [t[i * 3], t[i * 3 + 1], t[i * 3 + 2]], k = g[A]; if (!k || k === PART.cab) return ''; const x = p[A * 3] + p[B * 3] + p[C * 3]; let id = k; if (k <= PART.trim) { const y = (p[A * 3 + 1] + p[B * 3 + 1] + p[C * 3 + 1]) / 3, z = (p[A * 3 + 2] + p[B * 3 + 2] + p[C * 3 + 2]) / 3, h = [a[A * 4 + 2], a[B * 4 + 2], a[C * 4 + 2]], q = panels.find((q) => (k === PART.trim || (Math.min(...h) > q.lo && Math.max(...h) < q.hi)) && q.f(x / 3, y, z) < 0); if (!q) return ''; id = q.id; } const n = NAMES[id]; return (SIDED.has(n) ? n + (x > 0 ? 'L' : 'R') : n) + (k === PART.skin ? '' : '+'); }
  /** Removes the triangles of a material and returns the edges of the hole, each as [from, to] in the direction the remaining mesh has them. */
  drop(mat) {
    const { t, m } = this, seen = new Map(), T = [], Mt = [], rim = [];
    for (let i = 0; i < m.length; i++) if (m[i] === mat) for (let k = 0; k < 3; k++) seen.set(t[i * 3 + k] * 4194304 + t[i * 3 + ((k + 1) % 3)], 1);
    for (let i = 0; i < m.length; i++) if (m[i] !== mat) { T.push(t[i * 3], t[i * 3 + 1], t[i * 3 + 2]); Mt.push(m[i]); for (let k = 0; k < 3; k++) { const a = t[i * 3 + k], b = t[i * 3 + ((k + 1) % 3)]; if (seen.has(b * 4194304 + a)) rim.push([a, b]); } }
    this.t = T; this.m = Mt; return rim;
  }
  /** Pushes a region in (or out) along its normals and closes the step around it. */
  inset(mat, depth, wall = mat, { dir = null, tilt = 0 } = {}) {
    const { t, m, p, n, a } = this, own = new Map(), edge = new Map(), list = [];
    for (let i = 0; i < m.length; i++) if (m[i] === mat) { list.push(i); for (let k = 0; k < 3; k++) edge.set(t[i * 3 + k] * 4194304 + t[i * 3 + ((k + 1) % 3)], [t[i * 3 + k], t[i * 3 + ((k + 1) % 3)]]); }
    const move = (v) => { let w = own.get(v); if (w === undefined) { const o = v * 3, d = dir ?? [n[o], n[o + 1], n[o + 2]]; w = this.vert(p[o] - d[0] * depth, p[o + 1] - d[1] * depth - tilt, p[o + 2] - d[2] * depth, n[o], n[o + 1], n[o + 2], a[v * 4], a[v * 4 + 1], a[v * 4 + 2], a[v * 4 + 3]); this.g[w] = this.g[v]; own.set(v, w); } return w; };
    const rims = []; for (const [i, j] of edge.values()) if (!edge.has(j * 4194304 + i)) rims.push([i, j]);
    for (const i of list) for (let k = 0; k < 3; k++) t[i * 3 + k] = move(t[i * 3 + k]);
    for (const [i, j] of rims) this.wall(i, j, own.get(i), own.get(j), wall); return this;
  }
  /** One flat-shaded strip between two edges. */
  wall(i, j, i2, j2, mat) {
    const { p } = this, g = (v) => [p[v * 3], p[v * 3 + 1], p[v * 3 + 2]], A = g(i), B = g(j), C = g(j2), D = g(i2), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [D[0] - A[0], D[1] - A[1], D[2] - A[2]];
    let x = u[1] * w[2] - u[2] * w[1], y = u[2] * w[0] - u[0] * w[2], z = u[0] * w[1] - u[1] * w[0]; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
    const q = [A, B, C, D].map((v) => this.vert(v[0], v[1], v[2], x, y, z)); for (const v of q) this.g[v] = this.g[i]; this.quad(q[0], q[1], q[2], q[3], mat);
  }
  /** A grid of points [cols][rows]; normals from the neighbours. `flip` turns the faces round. */
  grid(P, mat, { flip = false, close = false, aux = null, hard = false } = {}) {
    const C = P.length, R = P[0].length, id = [], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    if (hard) { for (let c = 0; c < C - 1 + (close ? 1 : 0); c++) for (let r = 0; r < R - 1; r++) { const q = [P[c][r], P[(c + 1) % C][r], P[(c + 1) % C][r + 1], P[c][r + 1]]; if (flip) q.reverse(); this.face(q, mat); } return this; }
    for (let c = 0; c < C; c++) { const col = []; for (let r = 0; r < R; r++) { const q = P[c][r], u = sub(P[close ? (c + 1) % C : Math.min(C - 1, c + 1)][r], P[close ? (c + C - 1) % C : Math.max(0, c - 1)][r]), v = sub(P[c][Math.min(R - 1, r + 1)], P[c][Math.max(0, r - 1)]); let x = u[1] * v[2] - u[2] * v[1], y = u[2] * v[0] - u[0] * v[2], z = u[0] * v[1] - u[1] * v[0]; if (x * x + y * y + z * z < 1e-18) { const h = r ? r - 1 : 1, w2 = sub(P[close ? (c + 1) % C : Math.min(C - 1, c + 1)][h], P[close ? (c + C - 1) % C : Math.max(0, c - 1)][h]); x = w2[1] * v[2] - w2[2] * v[1]; y = w2[2] * v[0] - w2[0] * v[2]; z = w2[0] * v[1] - w2[1] * v[0]; } const l = (Math.hypot(x, y, z) || 1) * (flip ? -1 : 1), x4 = aux ? aux(c, r) : [0, 0, 0, 0]; col.push(this.vert(q[0], q[1], q[2], x / l, y / l, z / l, ...x4)); } id.push(col); }
    for (let c = 0; c < C - 1 + (close ? 1 : 0); c++) for (let r = 0; r < R - 1; r++) { const a = id[c][r], b = id[(c + 1) % C][r], d = id[(c + 1) % C][r + 1], e = id[c][r + 1]; if (flip) this.quad(a, e, d, b, mat); else this.quad(a, b, d, e, mat); } return id;
  }
  /** A flat polygon with corners in order (seen from outside: anticlockwise). */
  face(q, mat) { const u = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], k = q.length - 1, w = [q[k][0] - q[0][0], q[k][1] - q[0][1], q[k][2] - q[0][2]]; const x = u[1] * w[2] - u[2] * w[1], y = u[2] * w[0] - u[0] * w[2], z = u[0] * w[1] - u[1] * w[0], l = Math.hypot(x, y, z) || 1, id = q.map((v) => this.vert(v[0], v[1], v[2], x / l, y / l, z / l)); for (let i = 1; i < q.length - 1; i++) this.tri(id[0], id[i], id[i + 1], mat); return this; }
  /** Box with bevelled look: centre, half sizes, optional turn about x (rx), y (ry) or z (rz) and taper of the top. */
  box(cx, cy, cz, hx, hy, hz, mat, { rx = 0, ry = 0, rz = 0, top = 1, topZ = top, shift = 0, bevel = Math.min(hx, hy, hz) * 0.25 } = {}) {
    const S = superbox(hx, hy, hz, bevel), rot = turner(rx, ry, rz), base = this.count; for (const [q, n] of S.v) { const k = (q[1] / hy + 1) / 2, w = rot([q[0] * (1 + (top - 1) * k), q[1], q[2] * (1 + (topZ - 1) * k) + shift * k]), m = rot(n); this.vert(w[0] + cx, w[1] + cy, w[2] + cz, m[0], m[1], m[2]); } for (const f of S.f) this.tri(base + f[0], base + f[1], base + f[2], mat); return this;
  }
  /** Tube along points with radius r (number or one per point). */
  tube(pts, r, mat, { seg = 10, caps = true, squash = 1 } = {}) {
    const P = [], n = pts.length; let up = null; for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); let u = up ?? (Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]); const k = dot(u, d); u = norm([u[0] - d[0] * k, u[1] - d[1] * k, u[2] - d[2] * k]); up = u; const w = cross(d, u), R = Array.isArray(r) ? r[i] : r, ring = []; for (let s = 0; s <= seg; s++) { const t = (s / seg) * Math.PI * 2, c = Math.cos(t) * R, q = Math.sin(t) * R * squash; ring.push([pts[i][0] + w[0] * c + u[0] * q, pts[i][1] + w[1] * c + u[1] * q, pts[i][2] + w[2] * c + u[2] * q]); } P.push(ring); }
    this.grid(P, mat, { flip: true }); if (caps) { this.face(P[0].slice(0, seg).reverse(), mat); this.face(P[n - 1].slice(0, seg), mat); } return this;
  }
  /** Turns a profile [[radius, x], ...] about the x axis. `at` is the middle. */
  lathe(profile, mat, { seg = 40, at = [0, 0, 0], flip = false, from = 0, to = Math.PI * 2, hard = false } = {}) {
    const P = []; for (let s = 0; s <= seg; s++) { const t = from + ((to - from) * s) / seg, c = Math.cos(t), q = Math.sin(t); P.push(profile.map(([r, x]) => [at[0] + x, at[1] + r * c, at[2] + r * q])); } const r = this.grid(P, mat, { flip, hard }); return r;
  }
  ball(cx, cy, cz, rx, ry, rz, mat, seg = 14) { const P = []; for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, c = []; for (let j = 0; j <= seg / 2; j++) { const b = (j / (seg / 2) - 0.5) * Math.PI; c.push([cx + Math.cos(a) * Math.cos(b) * rx, cy + Math.sin(b) * ry, cz + Math.sin(a) * Math.cos(b) * rz]); } P.push(c); } const from = this.count; this.grid(P, mat, { flip: true }); for (let i = from; i < this.count; i++) { const x = (this.p[i * 3] - cx) / rx ** 2, y = (this.p[i * 3 + 1] - cy) / ry ** 2, z = (this.p[i * 3 + 2] - cz) / rz ** 2, l = Math.hypot(x, y, z) || 1; this.n[i * 3] = x / l; this.n[i * 3 + 1] = y / l; this.n[i * 3 + 2] = z / l; } return this; }
  /** Adds the mirror image (x becomes -x) of everything from triangle `t0` on. */
  mirror(t0 = 0) {
    const map = new Map(), { p, n, a, t, m } = this, end = m.length, go = (v) => { let w = map.get(v); if (w === undefined) { w = Math.abs(p[v * 3]) < 1e-5 && Math.abs(n[v * 3]) < 1e-3 ? v : this.vert(-p[v * 3], p[v * 3 + 1], p[v * 3 + 2], -n[v * 3], n[v * 3 + 1], n[v * 3 + 2], a[v * 4], a[v * 4 + 1], a[v * 4 + 2], a[v * 4 + 3]); this.g[w] = this.g[v]; map.set(v, w); } return w; };
    for (let i = t0; i < end; i++) this.tri(go(t[i * 3]), go(t[i * 3 + 2]), go(t[i * 3 + 1]), m[i]); return this;
  }
  add(o, { at = [0, 0, 0], scale = [1, 1, 1], ry = 0, mat = null } = {}) { const b = this.count, r = turner(0, ry, 0), neg = scale[0] * scale[1] * scale[2] < 0; for (let i = 0; i < o.count; i++) { const q = r([o.p[i * 3] * scale[0], o.p[i * 3 + 1] * scale[1], o.p[i * 3 + 2] * scale[2]]), k = r(norm([o.n[i * 3] / scale[0], o.n[i * 3 + 1] / scale[1], o.n[i * 3 + 2] / scale[2]])); this.vert(q[0] + at[0], q[1] + at[1], q[2] + at[2], k[0], k[1], k[2], ...o.a.slice(i * 4, i * 4 + 4)); } for (let i = 0; i < o.m.length; i++) { const [x, y, z] = o.t.slice(i * 3, i * 3 + 3); if (neg) this.tri(b + x, b + z, b + y, mat ?? o.m[i]); else this.tri(b + x, b + y, b + z, mat ?? o.m[i]); } return this; }
  /** Arrays for the graphics card: one vertex per place and material. `pick` chooses the materials. With `part` the triangles lie part by part, and `parts` says from where to where. */
  /** part: names the part of a triangle; zone: gives it a number that the material reads, for colours of its own (kind = material + 32 * zone). */
  pack(pick = () => true, part = null, zone = null) {
    const map = new Map(), P = [], N = [], K = [], A = [], I = [], { p, n, a, t, m } = this, lots = new Map([['', []]]), parts = [], zn = zone && new Uint8Array(m.length);
    for (let i = 0; i < m.length; i++) if (pick(m[i])) { const k = part ? part(i) : ''; if (zone) zn[i] = zone(i, k); (lots.get(k) ?? lots.set(k, []).get(k)).push(i); }
    for (const [id, l] of lots) { const start = I.length; for (const i of l) { const A0 = t[i * 3], B0 = t[i * 3 + 1], C0 = t[i * 3 + 2]; if (A0 === B0 || B0 === C0 || A0 === C0) continue; for (const v of [A0, B0, C0]) { const key = (v * 32 + (zone ? zn[i] : 0)) * 32 + m[i]; let w = map.get(key); if (w === undefined) { w = P.length / 3; map.set(key, w); P.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); N.push(n[v * 3], n[v * 3 + 1], n[v * 3 + 2]); K.push(m[i] + (zone ? zn[i] * 32 : 0)); A.push(a[v * 4], a[v * 4 + 1]); } I.push(w); } } if (id) parts.push({ id: id.replace('+', ''), on: id.endsWith('+'), start, count: I.length - start }); }
    return { position: new Float32Array(P), normal: new Float32Array(N), kind: new Float32Array(K), aux: new Float32Array(A), index: P.length / 3 > 65535 ? new Uint32Array(I) : new Uint16Array(I), parts };
  }
}
export const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function turner(rx, ry, rz) { const [a, b] = [Math.cos(rx), Math.sin(rx)], [c, d] = [Math.cos(ry), Math.sin(ry)], [e, f] = [Math.cos(rz), Math.sin(rz)]; return ([x, y, z]) => { let t = x * e - y * f; y = x * f + y * e; x = t; t = y * a - z * b; z = y * b + z * a; y = t; t = x * c + z * d; z = z * c - x * d; return [t, y, z]; }; }
const boxes = new Map();
/** Box whose edges are rounded once; smooth normals make it look finely bevelled. */
function superbox(hx, hy, hz, b) {
  const key = [hx, hy, hz, b].map((x) => x.toFixed(4)).join(); if (boxes.has(key)) return boxes.get(key); const v = [], f = [], H = [hx, hy, hz]; b = Math.min(b, hx * 0.98, hy * 0.98, hz * 0.98);
  const at = (q, n) => { v.push([q, n]); return v.length - 1; }, corner = {};
  for (const s of [[-1, -1, -1], [1, -1, -1], [-1, 1, -1], [1, 1, -1], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1]]) corner[s] = [0, 1, 2].map((ax) => { const q = s.map((k, i) => k * (i === ax ? H[i] : H[i] - b)), n = [0, 0, 0]; n[ax] = s[ax]; return at(q, n); });
  const C = (a, b2, c, ax) => corner[[a, b2, c]][ax], quad = (a, b2, c, d, out) => { const [A, B, Cc] = [v[a][0], v[b2][0], v[c][0]], n = cross([B[0] - A[0], B[1] - A[1], B[2] - A[2]], [Cc[0] - A[0], Cc[1] - A[1], Cc[2] - A[2]]); if (dot(n, out) < 0) f.push([a, c, b2], [a, d, c]); else f.push([a, b2, c], [a, c, d]); };
  for (const s of [-1, 1]) { quad(C(s, -1, -1, 0), C(s, 1, -1, 0), C(s, 1, 1, 0), C(s, -1, 1, 0), [s, 0, 0]); quad(C(-1, s, -1, 1), C(1, s, -1, 1), C(1, s, 1, 1), C(-1, s, 1, 1), [0, s, 0]); quad(C(-1, -1, s, 2), C(1, -1, s, 2), C(1, 1, s, 2), C(-1, 1, s, 2), [0, 0, s]); }
  for (const s of [-1, 1]) for (const u of [-1, 1]) { quad(C(s, u, -1, 0), C(s, u, 1, 0), C(s, u, 1, 1), C(s, u, -1, 1), [s, u, 0]); quad(C(s, -1, u, 0), C(s, 1, u, 0), C(s, 1, u, 2), C(s, -1, u, 2), [s, 0, u]); quad(C(-1, s, u, 1), C(1, s, u, 1), C(1, s, u, 2), C(-1, s, u, 2), [0, s, u]); }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const [a, c, d] = corner[[x, y, z]]; f.push(x * y * z > 0 ? [a, c, d] : [a, d, c]); }
  const r = { v, f }; if (boxes.size > 400) boxes.clear(); boxes.set(key, r); return r;
}
export const smax = (a, b, r) => { const h = Math.max(r - Math.abs(a - b), 0) / r; return Math.max(a, b) + h * h * r * 0.25; };
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Rounded box, negative inside. */
export const rbox = (x, y, w, h, r) => { const a = Math.abs(x) - w + r, b = Math.abs(y) - h + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
/** Smooth curve through [position, value] points, without overshoot. */
export function curve(pts) {
  const P = pts.slice().sort((a, b) => a[0] - b[0]).filter((q, i, l) => !i || q[0] - l[i - 1][0] > 1e-4), n = P.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (3 * (P[i + 1][0] - P[i - 1][0])) / ((2 * P[i + 1][0] - P[i][0] - P[i - 1][0]) / d[i - 1] + (P[i + 1][0] + P[i][0] - 2 * P[i - 1][0]) / d[i]));
  return (x) => { if (x <= P[0][0]) return P[0][1]; if (x >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (x > P[i + 1][0]) i++; const h = P[i + 1][0] - P[i][0], t = (x - P[i][0]) / h, a = t * t, b = a * t; return P[i][1] * (2 * b - 3 * a + 1) + m[i] * h * (b - 2 * a + t) + P[i + 1][1] * (3 * a - 2 * b) + m[i + 1] * h * (b - a); };
}
/** Signed distance to a closed outline, negative inside. */
export function within(P, x, y) { let d = 1e9, inside = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i], ex = bx - ax, ey = by - ay, k = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1))), px = x - ax - ex * k, py = y - ay - ey * k, q = px * px + py * py; if (q < d) d = q; if (by > y !== ay > y && x < ((ax - bx) * (y - by)) / (ay - by) + bx) inside = !inside; } return (inside ? -1 : 1) * Math.sqrt(d); }
