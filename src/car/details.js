import { Soup, M, PART, lerp, clamp, rbox, smooth, norm, cross } from './soup.js';

/** Turns something made around the x axis so that it looks forward (1) or back (-1). */
export const facing = (s, o, at, dir = 1, scale = 1, mat = null) => s.add(o, { at, ry: -dir * Math.PI / 2, scale: [scale, scale, scale], mat });
/** The same, looking along any direction u. */
export function aim(s, o, at, u) { const a = norm(cross([0, 1, 0], u)), b = cross(u, a), ids = [], turn = (x, y, z) => [u[0] * x + b[0] * y + a[0] * -z, u[1] * x + b[1] * y + a[1] * -z, u[2] * x + b[2] * y + a[2] * -z]; for (let i = 0; i < o.count; i++) { const p = turn(...o.p.slice(i * 3, i * 3 + 3)), n = turn(...o.n.slice(i * 3, i * 3 + 3)); ids.push(s.vert(p[0] + at[0], p[1] + at[1], p[2] + at[2], n[0], n[1], n[2], ...o.a.slice(i * 4, i * 4 + 4))); } for (let i = 0; i < o.m.length; i++) s.tri(ids[o.t[i * 3]], ids[o.t[i * 3 + 1]], ids[o.t[i * 3 + 2]], o.m[i]); }
export function lampPot(r, mat, ring = M.chrome, q = 1) { const s = new Soup(), seg = Math.round(28 * q) + 6; s.lathe([[r * 1.13, -0.16], [r * 1.15, 0], [r * 1.11, 0.014], [r * 1.02, 0.012], [r * 0.99, 0]], ring, { seg }); const v = s.count; s.lathe([[r, 0.0], [r * 0.85, 0.018], [r * 0.5, 0.034], [0, 0.04]], mat, { seg }); for (let i = v; i < s.count; i++) { s.a[i * 4] = s.p[i * 3 + 2] / r + 10; s.a[i * 4 + 1] = s.p[i * 3 + 1] / r; } return s; }

/** Lamps, grilles, door lines and bumpers: everything that belongs to the pieces themselves. Works on the left half. */
export function details(g, look, q = 1) {
  const { s, F, B, R, zTip, zTail, zFA, zRA, zC, zD, rF, rR, H, rim, sideX, belt, bot, w } = g, wallOnly = (k) => Math.max(k - 2.25, 0.4 - k) * 0.2, round = [];
  // dark sill all round
  s.cut(M.paint, M.black, (x, y, z, nx, ny, nz, a, b, k) => (k > 0.5 ? y - bot(z) - 0.03 : y - bot(z) - 0.03));
  const cars = [[F, 0, 1], [R, 1, -1]];
  for (const [piece, ax, dir] of cars) {
    const cut = (from, to, [c, y0, hw, hh, r = 0.02, sl = 0], grow = 0) => s.cut(from, to, (x, y, z, nx, ny, nz, a, b, k) => { const u = (ax ? b : a) - c; return Math.max(rbox(u, y - y0 - sl * u, hw + grow, hh + grow, r + grow), wallOnly(k)); }, null), bright = piece.bumper === 'chrome';
    if (piece.bumper === 'band' || piece.bumper === 'black') { const y1 = piece.bumper === 'band' ? 0.5 : 0.56, y0 = piece.bumper === 'band' ? 0.4 : 0; s.cut(M.paint, M.black, (x, y, z, nx, ny, nz, a, b, k) => Math.max(Math.abs(y - (y0 + y1) / 2 - (piece.bot > 0.3 ? 0.22 : 0)) - (y1 - y0) / 2, wallOnly(k), dir * ((ax ? zRA - rR * 0.9 : zFA + rF * 0.9) - z))); }
    for (const l of ax ? [] : piece.grille ?? []) { if (bright) cut(M.paint, M.chrome, l, 0.016); for (const m of [M.paint, M.black, M.chrome]) cut(m, M.grille, l); }
    for (const l of piece.lamps ?? []) {
      const mat = ax ? M.tail : M.lamp; if (l[0] === 'round') { round.push([l, dir, mat]); continue; }
      const b = l[0] === 'bar' ? [0, l[1], l[3], l[2], Math.min(0.02, l[2] * 0.9), 0] : l.slice(1); for (const m of [M.paint, M.black, M.grille]) { cut(m, 28, b, 0.012); } for (let i = 0; i < s.m.length; i++) if (s.m[i] === 28) s.m[i] = M.gap; cut(M.gap, 27 + (ax ? 0 : -1), b);
      const id = 27 + (ax ? 0 : -1), v0 = s.count; s.inset(id, 0.01, M.gap); for (let v = v0; v < s.count; v++) { const S = s.a[v * 4 + ax], y = s.p[v * 3 + 1]; s.a[v * 4] = (S - b[0]) / b[2]; s.a[v * 4 + 1] = (y - b[1] - (b[5] ?? 0) * (S - b[0])) / b[3]; s.a[v * 4 + 2] = 99; } for (let i = 0; i < s.m.length; i++) if (s.m[i] === id) s.m[i] = mat;
    }
  }
  s.inset(M.grille, 0.03, M.black);
  for (const [[, x, y, r], dir, mat] of round) { // each lamp lies in the surface, turned a little towards straight ahead
    const n = [0, 0, 0], c = [0, 0, 0]; let sum = 0; for (let v = 0; v < g.shellEnd; v++) { const dx = s.p[v * 3] - x, dy = s.p[v * 3 + 1] - y; if (dx * dx + dy * dy > r * r * 1.7 || s.n[v * 3 + 2] * dir < 0.12 || (dir > 0 ? s.p[v * 3 + 2] < zFA : s.p[v * 3 + 2] > zRA)) continue; const k = 1; sum += k; for (let i = 0; i < 3; i++) { n[i] += s.n[v * 3 + i] * k; c[i] += s.p[v * 3 + i] * k; } }
    if (dir > 0 && F.open) sum = 0; const z0 = dir > 0 && F.open ? g.zTip - 0.16 : dir > 0 ? g.nose(x, y) : g.stern(x, y), f = sum ? 0.72 : 0;
    if (dir > 0 && F.open) s.tube([[x, y - r, z0 - 0.04], [x * 0.75, y - r - 0.1, z0 - 0.12], [g.w(z0 - 0.15) * 0.7, y - r - 0.12, z0 - 0.15]], 0.016, M.chrome);
    const u = norm([n[0] / (sum || 1) * f, n[1] / (sum || 1) * f, (n[2] / (sum || 1)) * f + dir * (1 - f)]), at = sum ? [x, y, c[2] / sum] : [x, y, z0], pot = lampPot(r, mat, dir > 0 || R.bumper === 'chrome' ? M.chrome : M.black, q); aim(s, pot, at.map((v, i) => v + u[i] * r * 0.17), u);
  }

  // lines between the panels
  const line = (f, only) => s.line(M.paint, M.gap, f, 0.0042, only), side = (A, b, c, m) => m.a[A * 4 + 2] > 0.6 && m.a[A * 4 + 2] < 2.6 && m.a[b * 4 + 2] < 2.6 && m.a[c * 4 + 2] < 2.6, lid = (A, b, c, m) => Math.min(m.a[A * 4 + 2], m.a[b * 4 + 2], m.a[c * 4 + 2]) > 1.6 && Math.max(m.a[A * 4 + 2], m.a[b * 4 + 2]) < 4, post = (i) => lerp(g.rz0, g.rz1, B.posts[i]) - (B.lean ?? 0.12) * 0.5;
  // the same outlines are where a panel comes off after a crash: on smooth or coarse cars they are there without being drawn
  const drawn = q > 0.6 && !B.clean, ends = [], panel = (id, f, [lo, hi], only) => { g.panels.push({ id, f, lo, hi }); if (drawn) line(f, only); else s.score(f, (A, b, c, m) => m.g[A] === PART.skin && only(A, b, c, m)); }; g.panels = [];
  {
    const z1 = Math.min(zC - 0.02, zFA - rF - 0.12), door = (a, b, rear) => { const zm = (a + b) / 2, hw = (b - a) / 2, y0 = bot(zm) + 0.09, y1 = belt(zm) + 0.3; ends.push([a, b, y0]); panel(PART.door + (rear ? 1 : 0), (x, y, z) => rbox(z - zm - 0.05 * Math.sin((y - y0) * 3), y - (y0 + y1) / 2, hw, (y1 - y0) / 2, 0.09), [0.6, 2.6], side); if (!drawn) return; const zh = a + 0.13, yh = belt(zh) - 0.13; s.now = PART.trim; s.box(sideX(zh, yh) + 0.008, yh, zh, 0.014, 0.012, 0.055, look.finish === 'chrome' || F.bumper === 'chrome' ? M.chrome : M.black); s.now = 0; };
    if (B.posts.length && B.doors === 4) { const p = post(0); door(p + 0.01, z1); if (B.type !== 'pickup') { door(Math.max(zRA + rR * 0.55, post(B.posts.length - 1) - (B.posts.length > 1 ? 0.45 : 0.6)), p - 0.01, true); } else door(p - 0.75, p - 0.01, true); } else door(B.posts.length ? post(0) : B.type === 'pickup' ? zD + 0.12 : zC - 1.02, z1);
    // ahead of the first door and behind the last one the sides are wings, which can have a colour of their own
    { const skin = (A, b, c, m) => m.g[A] === PART.skin, bow = (y, y0) => 0.05 * Math.sin((y - y0) * 3), [, b, yb] = ends[0], [a, , ya] = ends[ends.length - 1]; g.ahead = (y, z) => z - b - bow(y, yb); g.behind = (y, z) => a + bow(y, ya) - z; s.score((x, y, z) => g.ahead(y, z), skin); s.score((x, y, z) => g.behind(y, z), skin); }
    if (F.len > 0.7 && !F.open && !F.noLid) { const a = zC + 0.1, b = zTip - 0.16; panel(PART.hood, (x, y, z) => rbox(x, z - (a + b) / 2, w((a + b) / 2) * 0.8, (b - a) / 2, 0.08), [1.6, 4], lid); }
    if (R.len > 0.5 && !R.bed && !R.open) { const a = zTail + 0.1, b = zD - 0.04; panel(PART.boot, (x, y, z) => rbox(x, z - (a + b) / 2, w((a + b) / 2) * 0.78, Math.max(0.05, (b - a) / 2), 0.07), [1.6, 4], lid); }
    // bumpers that are part of the body: below the lamps, ahead of the front wheels and behind the rear ones
    const under = (P) => (P.lamps ?? []).reduce((m, l) => Math.min(m, l[0] === 'bar' ? l[1] - l[2] : l[2] - (l[0] === 'round' ? l[3] : l[4])), 9) - 0.02, body = (A, b, c, m) => m.g[A] === PART.skin; for (const [P, id, zs, dir] of [[F, PART.bumperF, zFA + rF + 0.1, 1], [R, PART.bumperR, zRA - rR - 0.1, -1]]) { if (P.open || P.bumper === 'chrome') continue; const yb = Math.min(under(P), P.bot + 0.36), f = (x, y, z) => Math.max(y - yb, dir * (zs - z)); if (yb < P.bot + 0.12) continue; g.panels.push({ id, f, lo: -1, hi: 100 }); s.score(f, body); }
    if (R.louvre && drawn) for (let i = 0; i < 5; i++) { const z = lerp(zTail + 0.3, zD - 0.12, i / 4); s.box(0, H(0, z) + 0.022, z, w(z) * 0.5, 0.005, 0.045, M.black, { rx: -0.3 }); }
  }
  // the bed of a pickup
  if (R.bed) { const a = zD - 0.1, b = zTail + 0.07, zm = (a + b) / 2, fl = R.bot + 0.25, W = w(zm) - 0.11; s.cut(M.paint, 31, (x, y, z, nx, ny, nz, p, r, k) => (k > 1.5 && ny > 0.4 && z < zD ? rbox(x, z - zm, W, (a - b) / 2, 0.03) : 1)); const mat = F.bumper === 'chrome' ? M.paint : M.black; for (const [i, j] of s.drop(31)) { const A = [s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]], C = [s.p[j * 3], s.p[j * 3 + 1], s.p[j * 3 + 2]]; if (A[0] < 1e-4 && C[0] < 1e-4) continue; s.face([C, A, [A[0], fl, A[2]], [C[0], fl, C[2]]], mat); } s.face([[0, fl, b], [0, fl, a], [W, fl, a], [W, fl, b]], F.bumper === 'chrome' ? M.wood : M.black); s.box(W - 0.09, fl + 0.13, zRA, 0.1, 0.14, rR * 1.05, mat); }

  // bumpers that stand proud
  const bar = (piece, y, out, r, mat, squash) => { const P = rim(y, out).filter((p) => (piece === F ? p[2] > zFA + rF + 0.1 : p[2] < zRA - rR - 0.1)); if (P.length > 2) s.tube(P.map((p) => [p[0], p[1], p[2]]), r, mat, { seg: 10, squash, caps: true }); };
  s.now = PART.bumperF;
  if (F.bumper === 'chrome' && !look.guard) { const y = F.bot + 0.21; bar(F, y, 0.04, 0.034, M.chrome, 1.9); s.box(0.28, y, g.nose(0.28, y) + 0.07, 0.022, 0.085, 0.03, M.chrome); } s.now = PART.bumperR; if (R.bumper === 'chrome' && !look.barR) bar(R, R.bot + 0.17, 0.04, 0.034, M.chrome, 1.9); s.now = PART.trim;
  if (F.bumper === 'chrome' && !F.open && q > 0.6) { const P = rim(0, 0, 0.2, 0.8).map((p) => { const y = belt(p[2]) - 0.12; return [sideX(p[2], y) + 0.002, y, p[2]]; }).filter((p) => p[2] < zFA + 0.1 && p[2] > zRA - 0.2); if (P.length > 3) s.tube(P, 0.007, M.chrome, { seg: 5 }); }
  // mirrors
  s.now = PART.mirror; if (!F.open && !(F.clean && !look.mirrors)) {
    const mk = look.mirrors, z = zC - 0.3 - (B.ws > 0.8 ? 0.12 : 0), y = belt(z) + 0.1, x = w(z) + 0.05; if (!mk) { s.box(x - 0.05, y - 0.04, z + 0.02, 0.07, 0.008, 0.016, M.black, { rz: 0.35 }); s.ball(x + 0.035, y, z + 0.02, 0.085, 0.056, 0.06, M.paint, q > 0.6 ? 14 : 8); s.box(x + 0.035, y, z - 0.036, 0.068, 0.043, 0.008, M.chrome); }
    if (mk === 'race') { s.tube([[x - 0.09, y - 0.06, z + 0.04], [x + 0.03, y - 0.005, z + 0.02]], 0.008, M.black, { seg: 6 }); s.ball(x + 0.055, y + 0.005, z + 0.01, 0.062, 0.036, 0.05, M.carbon, 14); s.box(x + 0.055, y + 0.005, z - 0.036, 0.05, 0.026, 0.006, M.chrome); }
    if (mk === 'tow') { s.tube([[x - 0.1, y - 0.03, z], [x + 0.06, y - 0.03, z]], 0.011, M.chrome, { seg: 6 }); s.tube([[x - 0.1, y + 0.09, z], [x + 0.06, y + 0.09, z]], 0.011, M.chrome, { seg: 6 }); s.box(x + 0.1, y + 0.04, z, 0.075, 0.12, 0.03, M.black, { bevel: 0.015 }); s.box(x + 0.1, y + 0.04, z - 0.031, 0.064, 0.105, 0.004, M.chrome); }
    if (mk === 'cams') { s.box(x + 0.0, y - 0.03, z + 0.03, 0.07, 0.008, 0.028, M.carbon, { topZ: 0.6 }); s.ball(x + 0.075, y - 0.028, z + 0.02, 0.016, 0.02, 0.045, M.black, 10); }
    if (mk === 'wing') { const zw = Math.min(zFA + 0.05, zTip - 0.35), xw = w(zw) * 0.84, yw = H(xw, zw); s.tube([[xw, yw - 0.01, zw], [xw + 0.02, yw + 0.09, zw - 0.02]], 0.009, M.chrome, { seg: 7 }); s.ball(xw + 0.03, yw + 0.12, zw - 0.02, 0.066, 0.044, 0.05, look.finish === 'chrome' ? M.chrome : M.black, 14); s.box(xw + 0.03, yw + 0.12, zw - 0.066, 0.052, 0.032, 0.006, M.chrome); }
  }
  // seats and dashboard
  s.now = 0;
  const { floor, zf, zb, xi } = g, hip = Math.min(floor + (B.bot > 0.35 ? 0.3 : 0.17), B.type === 'open' ? 9 : g.R0[1] - 0.96), zs = lerp(zf, zb, B.type === 'pickup' && B.doors === 2 ? 0.55 : zf - zb > 2.2 ? 0.4 : 0.52), xs = xi * 0.52; g.seat = [xs, hip, zs];
  if (q > 0.5) { s.box(xs, hip, zs + 0.06, 0.22, 0.06, 0.25, M.seat, { rx: 0.1 }); s.box(xs, hip + 0.33, zs - 0.22, 0.22, 0.32, 0.06, M.seat, { rx: -0.22, top: 0.78 }); s.box(xs, hip + 0.68, zs - 0.3, 0.1, 0.075, 0.045, M.seat, { rx: -0.2 }); s.box(xi * 0.5, belt(zf) - 0.09, zf - 0.08, xi * 0.5, 0.1, 0.17, M.cabin, { rx: 0.15 }); s.box(0, hip - 0.02, zs + 0.15, 0.05, 0.09, 0.45, M.cabin); }
  if (B.type === 'open' && q > 0.5) { s.tube([[xs - 0.17, hip + 0.3, zs - 0.42], [xs - 0.17, hip + 0.75, zs - 0.42], [xs - 0.09, hip + 0.84, zs - 0.42], [xs + 0.09, hip + 0.84, zs - 0.42], [xs + 0.17, hip + 0.75, zs - 0.42], [xs + 0.17, hip + 0.3, zs - 0.42]], 0.022, M.chrome, { seg: 8 }); }
  if (F.open) { // hot rod: axle, springs and the motor in plain sight
    s.tube([[0, rF, zFA], [g.hub.f - 0.05, rF, zFA]], 0.03, M.chrome); s.tube([[0.32, 0.36, zFA - 1.0], [0.26, rF + 0.03, zFA - 0.05]], 0.022, M.steel); }
  if (R.open) s.tube([[0, rR, zRA], [g.hub.r - 0.05, rR, zRA]], 0.055, M.black);
}
/** Things that are not the same on both sides, added after mirroring. */
export function oneSided(s, g, look, q) {
  const { seat: [xs, hip, zs], R, F } = g, py = look.plateY ?? (R.plate ?? clamp(R.bot + 0.24, 0.4, 0.8));
  g.plate = [F.clean ? null : F.bot + 0.1, R.clean ? null : py]; s.now = PART.trim; if (!R.clean) s.box(0, py, g.stern(0, py) - 0.006, 0.26, 0.055, 0.006, M.plate); if (!F.clean) s.box(0, F.bot + 0.1, g.nose(0, F.bot + 0.1) + 0.006, 0.26, 0.055, 0.006, M.plate); s.now = 0;
  if (q > 0.5) { const c = [xs, hip + 0.3, zs + 0.42], P = []; for (let i = 0; i <= 20; i++) { const a = (i / 20) * Math.PI * 2, y = Math.sin(a) * 0.17; P.push([c[0] + Math.cos(a) * 0.17, c[1] + y * 0.92, c[2] + y * 0.38]); } s.tube(P, 0.014, M.black, { seg: 6, caps: false }); s.tube([[c[0], c[1], c[2]], [c[0], c[1] - 0.12, c[2] + 0.3]], 0.025, M.black, { seg: 6 }); s.box(c[0], c[1], c[2], 0.15, 0.02, 0.012, M.steel, { rx: 0.4 }); }
  if (look.driver !== false && q > 0.35) { const y = hip + 0.3, b = M.second; s.ball(xs, y + 0.42, zs - 0.1, 0.125, 0.14, 0.145, M.paint, 14); s.ball(xs, y + 0.43, zs - 0.06, 0.112, 0.055, 0.12, M.black, 12); s.box(xs, y + 0.1, zs - 0.1, 0.19, 0.23, 0.11, b, { rx: -0.15, top: 0.95, bevel: 0.07 }); for (const k of [-1, 1]) s.tube([[xs + k * 0.2, y + 0.24, zs - 0.1], [xs + k * 0.23, y + 0.05, zs + 0.12], [xs + k * 0.15, y + 0.03, zs + 0.4]], [0.055, 0.045, 0.04], b, { seg: 8 }); }
}
export { smooth };
