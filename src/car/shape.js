import { Soup, M, PART, curve, clamp, lerp, smooth, smax, rbox, within } from './soup.js';
import { CAR } from '../data/cars.js';

/**
 * A car is three pieces, each from any car: front (nose to windscreen), body (cabin) and rear. A piece is only a set of
 * measurements. The curves that make the surface run through the measurements of all three, so any mix is one smooth body.
 * Each of the three may also be given as the measurements themselves. Metres; x to the left, y up, z forward; z = 0 half way between the axles, y = 0 on the road.
 */
export function plan(front, body, rear) {
  const F = front.len ? front : CAR[front].front, B = body.len ? body : CAR[body].body, R = rear.len ? rear : CAR[rear].rear, wb = F.axle + B.len + R.axle, zFA = wb / 2, zRA = -wb / 2, zC = zFA - F.axle, zD = zRA + R.axle, zTip = zC + F.len, zTail = zD - R.len;
  // keys that lie very close together would make a step: the one marked with a 1 (or the later one) wins
  const keys = (list) => { const a = list.sort((x, y) => x[0] - y[0]), out = []; for (const k of a) { const l = out[out.length - 1]; if (l && k[0] - l[0] < 0.22) { if (k[2]) out[out.length - 1] = k; } else out.push(k); } return curve(out); };
  const mid = (zC + zD) / 2, cowl = (F.belt[0] + B.belt[0]) / 2, deck = (R.belt[0] + B.belt[2]) / 2;
  const w = keys([[zTail, R.w[2], 1], [zRA, R.w[1], 1], [zD, (R.w[0] + B.w) / 2], [mid, B.w], [zC, (F.w[0] + B.w) / 2], [zFA, F.w[1], 1], [zTip, F.w[2], 1]]);
  const belt = keys([[zTail, R.belt[2], 1], [zRA, R.belt[1], 1], [zD, deck], [mid, B.belt[1]], [zC, cowl], [zFA, F.belt[1], 1], [zTip, F.belt[2], 1]]);
  const top = keys([[zTail, R.deck[2], 1], [(zTail + zD) / 2, R.deck[1]], [zD, (R.deck[0] + B.belt[2]) / 2 + 0.01], [mid, B.belt[1] - 0.03], [zC, (F.hood[0] + B.belt[0]) / 2 + 0.03], [(zC + zTip) / 2, F.hood[1]], [zTip, F.hood[2], 1]]);
  const bot = keys([[zTail, R.bot, 1], [zRA + 0.3, B.bot], [mid, B.bot], [zFA - 0.3, B.bot], [zTip, F.bot, 1]]);
  return { F, B, R, wb, zFA, zRA, zC, zD, zTip, zTail, w, belt, top, bot };
}
const prof = (a) => curve(a.map((v, i) => [[0, 0.22, 0.5, 0.8, 1][i], v]));

/** Rounded outline seen from above, from the middle of the tail along the left side to the middle of the nose. */
function outline(z0, z1, w, cr, pr, cf, pf, ne, ns) {
  const end = (z, dir, c, p) => { const W = w(z + dir * c), P = []; for (let i = 0; i <= 120; i++) { const t = (i / 120) * Math.PI / 2; P.push([W * Math.sin(t) ** (2 / p), z + dir * c * (1 - Math.cos(t) ** (2 / p))]); } const L = [0]; for (let i = 1; i <= 120; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const out = []; let j = 0; for (let i = 0; i <= ne; i++) { const s = (L[120] * i) / ne; while (j < 119 && L[j + 1] < s) j++; const k = (s - L[j]) / (L[j + 1] - L[j] || 1); out.push([lerp(P[j][0], P[j + 1][0], k), lerp(P[j][1], P[j + 1][1], k)]); } return out; };
  const a = end(z0, 1, cr, pr), b = end(z1, -1, cf, pf).reverse(), out = a.slice(); for (let i = 1; i < ns; i++) { const z = lerp(z0 + cr, z1 - cf, i / ns); out.push([w(z), z]); } out.push(...b);
  const n = out.length, N = out.map((_, i) => { const p = out[Math.max(0, i - 1)], q = out[Math.min(n - 1, i + 1)], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; return [dz / l, -dx / l]; }); N[0] = [0, -1]; N[n - 1] = [0, 1];
  const S = [0]; for (let i = 1; i < n; i++) S.push(S[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1])); return { P: out, N, S, n, total: S[n - 1] };
}
/** Turns the faces of a freshly made grid round if they look inwards. */
function outward(s, probe, v0, t0) { if (s.n[probe * 3] >= 0) return; for (let i = v0 * 3; i < s.count * 3; i++) s.n[i] *= -1; for (let i = t0; i < s.m.length; i++) { const t = s.t[i * 3 + 1]; s.t[i * 3 + 1] = s.t[i * 3 + 2]; s.t[i * 3 + 2] = t; } }
function seam(s, v0) { for (let v = v0; v < s.count; v++) if (s.p[v * 3] === 0) { s.n[v * 3] = 0; const l = Math.hypot(s.n[v * 3 + 1], s.n[v * 3 + 2]) || 1; s.n[v * 3 + 1] /= l; s.n[v * 3 + 2] /= l; } }

/** Builds the metal of the left half (mirrored at the end by the caller) and helpers that say where the surface is. */
export function shell(front, body, rear, look = {}, q = 1) {
  const g = plan(front, body, rear), { F, B, R, zFA, zRA, zC, zD, zTip, zTail, w, belt, top, bot } = g, s = new Soup(), n = (x) => Math.max(3, Math.round(x * q)), wide = look.wide ?? 0;
  const face = prof(F.face), tail = prof(R.face), side = prof(B.side ?? [0.07, 0.015, 0, 0.012, 0.045]), rs = B.round ?? 0.05, rF = (F.r ?? 0.33) + (look.tyre ?? 0), rR = (R.r ?? 0.33) + (look.tyre ?? 0), arch = 0.045 + (look.archUp ?? 0);
  const flareF = (F.flare ?? 0.03) + wide, flareR = (R.flare ?? 0.03) + wide * 1.15, off = look.lower ?? 0; // off: how far the body has come down over its wheels
  const cx = F.crown ?? 0.035, cr = R.crown ?? 0.02, split = F.split ?? 0.55;
  const H = (x, z) => { const W = w(z), u = Math.abs(x) / W, c = top(z), b = belt(z), f = z > (zC + zD) / 2, G = smooth(f ? split : 0.6, 0.94, u); let y = c + (b - c) * G + (f ? cx : cr) * (1 - u * u) * (z > zC || z < zD ? 1 : 0.5); if (f && F.bulge) { const [bw, bh] = F.bulge; y += bh * smooth(bw + 0.13, bw - 0.01, Math.abs(x)) * smooth(zTip - 0.12, zTip - 0.55, z) * smooth(zC - 0.05, zC + 0.12, z); } return y; };
  const bulge = (z, y) => { const a = Math.hypot(z - zFA, y - rF + off), b = Math.hypot(z - zRA, y - rR + off), k = (d, r) => smooth(r + arch + 0.34, r + arch + 0.03, d); return (F.open ? 0 : flareF * k(a, rF)) + (R.open ? 0 : flareR * k(b, rR)); };
  const o = outline(zTail, zTip, w, R.corner, R.pow, F.corner, F.pow, n(26), n(74)), nW = n(17), nS = n(5), nT = n(13), P = [], X = [], zSf = zTip - Math.min(0.5, F.corner * 0.8), zSr = zTail + Math.min(0.5, R.corner * 0.8);
  const inset = (fw, rw, h) => (1 - fw - rw) * side(h) + fw * face(h) + rw * tail(h);
  for (let c = 0; c < o.n; c++) {
    const [ox, oz] = o.P[c], [nx, nz] = o.N[c], fw = smooth(0.2, 0.9, nz), rw = smooth(0.2, 0.9, -nz), sw = 1 - fw - rw, b = bot(oz), i1 = inset(fw, rw, 1), ex = Math.max(0, ox - nx * (i1 + rs)), ez = oz - nz * (i1 + rs), yS = H(ex, clamp(ez, zTail, zTip)), col = [], aux = [], yT = yS - rs * (0.8 + 0.2 * sw);
    const i0 = inset(fw, rw, 0) + 0.02, bx = Math.max(0, ox - nx * i0), bz = oz - nz * i0, put = (p, k) => { if (c === 0 || c === o.n - 1) p[0] = 0; col.push(p); aux.push([o.total - o.S[c], o.S[c], k, sw]); };
    put([0, b + 0.01, clamp(bz, zTail + 0.12, zTip - 0.12)], 0); put([bx * 0.5, b + 0.01, lerp(clamp(bz, zTail + 0.12, zTip - 0.12), bz, 0.5)], 0); put([bx * 0.92, b, bz], 0);
    for (let r = 0; r <= nW; r++) { const h = r / nW, y = lerp(b + 0.012 * (1 - Math.min(1, h * 6)), yT, h), i = inset(fw, rw, h) - bulge(oz, y) * sw; put([Math.max(0, ox - nx * i), y, oz - nz * i], 1); }
    const blg = bulge(oz, yT) * sw; for (let r = 1; r <= nS; r++) { const a = (r / nS) * Math.PI / 2, i = i1 + rs * (1 - Math.cos(a)) - blg * (1 - (r / nS) * 0.4), px = Math.max(0, ox - nx * i); put([px, lerp(yT, H(px, oz), Math.sin(a)), oz - nz * i], 2); }
    const e = col[col.length - 1], sz = clamp(e[2], zSr, zSf); for (let r = 1; r <= nT; r++) { const t = r / nT, x = e[0] * (1 - t), z = lerp(e[2], sz, t); put([x, H(x, z), z], 3); }
    P.push(col); X.push(aux);
  }
  s.now = PART.skin; const id = s.grid(P, M.paint, { aux: (c, r) => X[c][r] }), rows = P[0].length; outward(s, id[Math.floor(o.n / 2)][3 + Math.floor(nW / 2)], 0, 0); s.now = 0;
  if (look.bare) return Object.assign(g, { s, H, q, rs, rF, rR, hub: { f: w(zFA) + (F.open ? 0 : flareF * 0.72 - (F.sink ?? 0.015)) - (F.tw ?? 0.21) / 2, r: w(zRA) + (R.open ? 0 : flareR * 0.72 - (R.sink ?? 0.015)) - (R.tw ?? 0.23) / 2 }, tw: { f: F.tw ?? 0.21, r: R.tw ?? 0.23 } }); // only the surface, always with the same corners: for fitting a shape to pictures
  for (let c = 0; c < o.n; c++) for (let r = 0; r < rows; r++) { const v = id[c][r], i = v * 3, k = X[c][r][2]; if (k === 3 && r > 3 + nW + nS + 1) { const [x, , z] = P[c][r], d = 0.02, dx = (H(x + d, z) - H(x - d, z)) / (2 * d), dz = (H(x, z + d) - H(x, z - d)) / (2 * d), l = Math.hypot(dx, 1, dz); s.n[i] = -dx / l; s.n[i + 1] = 1 / l; s.n[i + 2] = -dz / l; } if (k === 0 && r < 2) { s.n[i] = 0; s.n[i + 1] = -1; s.n[i + 2] = 0; } } seam(s, 0);

  // where the surface is, for everything that gets bolted on
  const sideX = (z, y) => { const b = bot(z), h = clamp((y - b) / (belt(z) - b)); return w(z) - side(h) + bulge(z, y); };
  /** Points along the outline at height y, `out` metres outside of it. From the middle of the tail (0) to the middle of the nose (1). */
  const rim = (y, out = 0, from = 0, to = 1, step = 1) => { const r = []; for (let c = Math.round(from * (o.n - 1)); c <= Math.round(to * (o.n - 1)); c += step) { const [ox, oz] = o.P[c], [nx, nz] = o.N[c], fw = smooth(0.2, 0.9, nz), rw = smooth(0.2, 0.9, -nz), b = bot(oz), h = clamp((y - b) / (belt(oz) - rs - b)), i = inset(fw, rw, h) - bulge(oz, y) * (1 - fw - rw) - out; r.push([c === 0 || c === o.n - 1 ? 0 : Math.max(0, ox - nx * i), y, oz - nz * i, nx, nz]); } return r; };
  const near = (x, y, a, b) => { let best = null, d = 1e9; for (const p of rim(y, 0, a, b)) if (Math.abs(p[0] - x) < d) { d = Math.abs(p[0] - x); best = p; } return best[2]; }, nose = (x, y) => near(x, y, 0.6, 1), stern = (x, y) => near(x, y, 0, 0.4);

  // wheel arches with their inner walls
  const tw = { f: (F.tw ?? 0.21) + (look.tyreW ?? 0), r: (R.tw ?? 0.23) + (look.tyreW ?? 0) }, hub = { f: w(zFA) + (F.open ? 0 : flareF * 0.72 - (F.sink ?? 0.015)) - tw.f / 2 + (look.offset ?? 0) + (F.poke ?? 0), r: w(zRA) + (R.open ? 0 : flareR * 0.72 - (R.sink ?? 0.015)) - tw.r / 2 + (look.offset ?? 0) + (R.poke ?? 0) }, wells = [];
  for (const [za, r, xc, t, piece] of [[zFA, rF, hub.f, tw.f, F], [zRA, rR, hub.r, tw.r, R]]) { if (piece.open) continue; const Rw = r + arch, cy = r - off, xi = xc - t / 2 - 0.07, k = piece.arch ?? 1; s.cut(M.paint, 31, (x, y, z) => Math.max(Math.hypot(z - za, Math.max(0, y - cy) * k + Math.min(0, y - cy)) - Rw, xi - x)); wells.push([za, cy, Rw, xi, k]); }
  for (const [i, j] of s.drop(31)) { const a = [s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]], b = [s.p[j * 3], s.p[j * 3 + 1], s.p[j * 3 + 2]], xi = wells.reduce((m, v) => (Math.abs(a[2] - v[0]) < Math.abs(a[2] - m[0]) ? v : m))[3]; if (a[0] < xi + 0.004 && b[0] < xi + 0.004) continue; s.face([b, a, [xi, a[1], a[2]], [xi, b[1], b[2]]], M.black); }
  for (const [za, cy, Rw, xi] of wells) { const f = []; for (let i = 0; i <= 20; i++) { const a = -0.25 * Math.PI + (i / 20) * Math.PI * 1.5; f.push([xi, Math.max(cy + Math.sin(a) * Rw, bot(za) + 0.01), za + Math.cos(a) * Rw]); } s.face(f.reverse(), M.black); }
  Object.assign(g, { s, H, rim, nose, stern, sideX, hub, tw, rF, rR, wells, outline: o, rs, q, off, flareF, flareR, bulge, shellEnd: o.n * rows }); return g;
}

/** Windows, pillars, roof and the hole for the seats. */
export function cabin(g, look = {}) {
  const { s, B, zC, zD, w, H, q } = g, n = (x) => Math.max(3, Math.round(x * q)), side = B.side ?? [0, 0, 0, 0, 0.045], z1 = zC + (B.nose ?? 0.05), z0 = zD - (B.tail ?? 0.03), bw = (z) => w(z) - side[4] - g.rs - (B.shelf ?? 0.012);
  const cf = B.cf ?? 0.42, pf = B.pf ?? 2.7, cb = B.cb ?? 0.38, pb = B.pb ?? 3, rz1 = z1 - B.ws, rz0 = z0 + B.rw, chop = look.chop ?? 0, R0 = B.roof.map((v) => v - chop), yr = curve([[rz0, R0[2]], [(rz0 + rz1) / 2 + 0.1, R0[1]], [rz1, R0[0]]]), wr = curve([[rz0, B.wr * (B.taper ?? 0.95)], [(rz0 + rz1) / 2, B.wr], [rz1, B.wr * 0.97]]);
  const ne = n(16), ns = n(30), base = outline(z0, z1, bw, cb, pb, cf, pf, ne, ns), rlen = rz1 - rz0, roof = outline(rz0, rz1, wr, Math.min(cb * 0.8, rlen * 0.4), pb + 0.3, Math.min(cf * 0.75, rlen * 0.4), pf + 0.4, ne, ns), nW = n(13), nS = 4, nT = n(8), rr = B.edge ?? 0.055, crown = B.arc ?? 0.035, swell = B.swell ?? 0.035;
  // the pillars start where the base turns from the side to the front and the back
  const pick = (from, to, f) => { for (let c = from; from < to ? c <= to : c >= to; c += from < to ? 1 : -1) if (base.P[c][0] >= f * bw(base.P[c][1])) return c; return to; }, cA = pick(base.n - 1, base.n - 1 - ne, B.pillar ?? 0.9), cC = pick(0, ne, B.pillarC ?? 0.9), P = [], X = [];
  const lid = (x, z) => yr(clamp(z, rz0, rz1)) + crown * (1 - (x / B.wr) ** 2), RR = rr * 1.25; // height of the roof
  for (let c = 0; c < base.n; c++) {
    const [bx, bz] = base.P[c], [rx, rz] = roof.P[c], [nx, nz] = base.N[c], y0 = H(bx, bz) - 0.02, y1 = lid(rx, rz) - 0.004, L = Math.hypot(rx - bx, rz - bz, y1 - y0), top = 1 - Math.min(0.35, RR / L), col = [], aux = [], put = (p, h, l) => { if (c === 0 || c === base.n - 1) p[0] = 0; col.push(p); aux.push([lerp(base.S[c] - base.S[cA], roof.S[c] - roof.S[cA], Math.min(1, h)), h * L, lerp(base.S[cC] - base.S[c], roof.S[cC] - roof.S[c], Math.min(1, h)), l]); };
    const at = (h) => { const b = 4 * h * (1 - h) * swell * (0.4 + 0.6 * Math.abs(nx)); return [Math.max(0, lerp(bx, rx, h) + nx * b), lerp(y0, y1, h) + b * 0.35, lerp(bz, rz, h) + nz * b * 1.2]; };
    for (let r = 0; r <= nW; r++) put(at((r / nW) * top), (r / nW) * top, L);
    const [mx, mz] = roof.N[c], A = at(top), E = [Math.max(0, rx - mx * RR), 0, rz - mz * RR]; E[1] = lid(E[0], E[2]); for (let r = 1; r <= nS; r++) { const t = r / nS, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), d = t * t; put([a * A[0] + b * rx + d * E[0], a * A[1] + b * y1 + d * E[1], a * A[2] + b * rz + d * E[2]], 1 + r, 0); } // round the edge from the window into the roof
    const sz = clamp(E[2], rz0 + 0.2, rz1 - 0.2); for (let r = 1; r <= nT; r++) { const t = r / nT, x = E[0] * (1 - t), z = lerp(E[2], sz, t); put([x, lid(x, z), z], 9, 0); }
    P.push(col); X.push(aux);
  }
  s.now = PART.cab; const v0 = s.count, t0 = s.m.length, id = s.grid(P, 30, { aux: (c, r) => X[c][r] }); s.now = 0; outward(s, id[Math.floor(base.n / 2)][Math.floor(nW / 2)], v0, t0); seam(s, v0);
  if (look.bare) return Object.assign(g, { z0, z1, rz0, rz1, R0 });
  const pa = B.pa ?? 0.045, pc = B.pc ?? 0.1, slant = B.slant ?? 0, lo = B.lo ?? 0.035, hi = Math.max(B.hi ?? 0.035, rr * 1.25 + 0.008), r = B.soft ?? 0.07, span = (y, L) => Math.max(lo - y, y - (L - hi)), wind = (a, y, L) => smax(pa - a, span(y, L), r), rear = (c, y, L) => smax((B.pr ?? 0.06) - c, span(y, L), r), doors = (a, c, y, L) => smax(smax(a + pa * 0.8, c + pc + slant * (y / L), r), span(y, L), r * 0.8);
  const all = (a, h, c, L) => (L > 0.02 ? Math.min(wind(a, h, L), B.noRear ? 1 : rear(c, h, L), doors(a, c, h, L)) : 0.2);
  if (B.type === 'open') { s.cut(30, 29, (x, y, z, nx, ny, nz, a, h, c, L) => (L > 0.02 ? a + 0.05 : -1)); s.drop(29); s.cut(30, M.glass, (x, y, z, nx, ny, nz, a, h, c, L) => (L > 0.02 ? smax(pa * 0.55 - a, Math.max(0.03 - h, h - (L - 0.03)), 0.05) : 1)); for (let i = 0; i < s.m.length; i++) if (s.m[i] === 30) s.m[i] = M.black; }
  else if (B.glass) { // windows measured on a photographed car: outlines on the side [from the middle of the cabin, height] and on the screens [across, from the middle or height]
    const G = B.glass, zm = (zC + zD) / 2, yb = g.belt(zm), k = (B.roof[1] - yb) / Math.max(0.05, B.roof[1] - chop - yb), up = (y) => (y > yb ? yb + (y - yb) * k : y), end = (P, x, y, z) => (P.on === 'top' ? within(P.pts, x, z - zm) : within(P.pts, x, up(y))), pane = (x, y, z, nx, ny, nz) => { let d = 0.2; for (const P of G.side) d = Math.min(d, Math.max(within(P, z - zm, up(y)), (0.35 - Math.abs(nx)) * 0.4)); if (G.front && z > zm) d = Math.min(d, Math.max(end(G.front, x, y, z), (0.1 - nz) * 0.4)); if (G.rear && z < zm) d = Math.min(d, Math.max(end(G.rear, x, y, z), (0.06 + nz) * 0.4)); return d; };
    s.cut(30, M.glass, pane); s.cut(30, M.black, (...v) => pane(...v) - 0.013); for (let i = 0; i < s.m.length; i++) if (s.m[i] === 30) s.m[i] = M.paint;
  } else {
    s.cut(30, M.glass, (x, y, z, nx, ny, nz, a, h, c, L) => all(a, h, c, L)); s.cut(30, M.black, (x, y, z, nx, ny, nz, a, h, c, L) => all(a, h, c, L) - 0.014);
    for (const f of B.posts ?? [0.5]) { const zp = lerp(rz0, rz1, f), k = B.lean ?? 0.12; s.cut(M.glass, M.black, (x, y, z, nx, ny, nz, a, h, c, L) => (a < 0 && c < 0 && L > 0.02 ? Math.abs(z - zp - k * (h / L - 0.5)) - 0.028 : 1)); }
    for (let i = 0; i < s.m.length; i++) if (s.m[i] === 30) s.m[i] = M.paint;
  }
  // opening below the windows with walls and floor
  const zf = z1 - 0.14, zb = z0 + 0.14, xi = bw((z0 + z1) / 2) - 0.05, floor = g.bot(0) + 0.1, zm = (zf + zb) / 2; s.cut(M.paint, 31, (x, y, z, nx, ny, nz, a, b, c) => (c > 2.5 && y < R0[1] - 0.12 ? rbox(x, z - zm, xi, (zf - zb) / 2, 0.12) : 1), (a) => a < v0);
  for (const [i, j] of s.drop(31)) { const a = [s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]], b = [s.p[j * 3], s.p[j * 3 + 1], s.p[j * 3 + 2]]; if (a[0] < 1e-4 && b[0] < 1e-4) continue; s.face([b, a, [a[0], floor, a[2]], [b[0], floor, b[2]]], M.cabin); }
  s.face([[0, floor, zb], [0, floor, zf], [xi, floor, zf], [xi, floor, zb]], M.cabin);
  Object.assign(g, { bw, z0, z1, rz0, rz1, yr, crown, roofY: (x, z) => yr(clamp(z, rz0, rz1)) + crown * (1 - (x / B.wr) ** 2), roofX: wr, xi, floor, zf, zb, R0, base, roof, cA, cC }); return g;
}
export { M };
