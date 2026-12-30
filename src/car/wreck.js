import { THREE, geometry } from './paint.js';
import { M } from './soup.js';
import { engineUnder } from './parts.js';
import { clamp, smooth } from '../sim/rng.js';

const F = (z) => Math.max(z[0], z[1]), B = (z) => Math.max(z[2], z[3]), front = (z) => 0.5 * F(z) + 0.25 * (z[0] + z[1]), rear = (z) => 0.5 * B(z) + 0.25 * (z[2] + z[3]);
/** When a part starts to hang (`loose`) and when it goes (`gone`), measured on the zones of damage.js. `turn`: about which edge it moves while it hangs. */
const RULES = {
  bumperF: { of: F, loose: 0.34, gone: 0.7, turn: 'end', say: 'Front bumper' }, bumperR: { of: B, loose: 0.36, gone: 0.72, turn: 'end', say: 'Rear bumper' }, hood: { of: front, loose: 0.4, gone: 0.86, turn: 'back', say: 'Bonnet' }, boot: { of: rear, loose: 0.42, gone: 0.88, turn: 'front', say: 'Boot lid' },
  doorL: { of: (z) => Math.max(z[4], z[0] * 0.55, z[2] * 0.5), loose: 0.4, gone: 0.8, turn: 'door', say: 'Door' }, doorR: { of: (z) => Math.max(z[5], z[1] * 0.55, z[3] * 0.5), loose: 0.4, gone: 0.8, turn: 'door', say: 'Door' }, doorBL: { of: (z) => Math.max(z[4], z[2] * 0.6), loose: 0.48, gone: 0.9, turn: 'door', say: 'Door' }, doorBR: { of: (z) => Math.max(z[5], z[3] * 0.6), loose: 0.48, gone: 0.9, turn: 'door', say: 'Door' },
  mirrorL: { of: (z) => Math.max(z[4] * 1.5, z[0] * 0.6, z[6]), gone: 0.36, say: 'Mirror' }, mirrorR: { of: (z) => Math.max(z[5] * 1.5, z[1] * 0.6, z[6]), gone: 0.36, say: 'Mirror' }, wing: { of: (z) => Math.max(rear(z), z[6] * 1.2), loose: 0.55, gone: 0.8, turn: 'end', say: 'Wing' }, lip: { of: F, gone: 0.3, say: 'Front lip' }, guard: { of: front, loose: 0.7, gone: 0.95, turn: 'end', say: 'Bull bar' }, diffuser: { of: B, gone: 0.5, say: 'Diffuser' }, rack: { of: rear, gone: 0.75, say: 'Rear load' },
  skirtL: { of: (z) => Math.max(z[4], (z[0] + z[2]) * 0.4), gone: 0.45, say: 'Side skirt' }, skirtR: { of: (z) => Math.max(z[5], (z[1] + z[3]) * 0.4), gone: 0.45, say: 'Side skirt' }, roof: { of: (z) => Math.max(z[6] * 1.5, front(z) * 0.75), gone: 0.55, say: 'Roof load' }, scoop: { of: front, gone: 0.6, say: 'Scoop' }, exhaustL: { of: (z) => z[2], gone: 0.85, say: 'Exhaust' }, exhaustR: { of: (z) => z[3], gone: 0.85, say: 'Exhaust' },
  fenderFL: { of: (z) => z[0], gone: 0.9, say: 'Wing panel' }, fenderFR: { of: (z) => z[1], gone: 0.9, say: 'Wing panel' }, fenderRL: { of: (z) => z[2], gone: 0.97, say: 'Wing panel' }, fenderRR: { of: (z) => z[3], gone: 0.97, say: 'Wing panel' }, lampFL: { of: (z) => z[0], gone: 0.88, say: 'Headlamp' }, lampFR: { of: (z) => z[1], gone: 0.88, say: 'Headlamp' }, lampRL: { of: (z) => z[2], gone: 0.88, say: 'Tail lamp' }, lampRR: { of: (z) => z[3], gone: 0.88, say: 'Tail lamp' },
};
export const PARTS = Object.keys(RULES);
/** What these parts are called, each word once: "bonnet, door, mirror". */
export const partNames = (ids) => [...new Set(ids.filter((id) => RULES[id]).map((id) => RULES[id].say.toLowerCase()))].join(', ');
/** Parts that leave a hole in the body: something dark is put behind them. */
const HOLE = /^(hood|boot|door|bumper|fender)/;

/**
 * Shows what the physics say a car has been through: bends the metal where it was hit, scratches the paint, cracks the glass,
 * lets parts hang and lose hold. Works on any of the car models; one that has no parts of its own only gets bent.
 */
export class Wreck {
  constructor(model) {
    this.m = model; this.list = []; this.queue = []; this.wait = 0; this.n = 0; this.off = new Map(); this.gone = new Set(); this.bent = [0, 0, 0, 0]; this.steam = 0; this.t = Math.random() * 9; const s = model.spec; this.up = s.lower ?? 0;
    model.body.traverse((o) => { const g = o.geometry; if (o.isMesh && g.index && g.attributes.normal && !o.material.isMeshBasicNodeMaterial) this.list.push({ o, g, p: g.attributes.position, n: g.attributes.normal, k: g.attributes.kind ?? g.attributes.scar ?? null, whole: !!g.attributes.kind, was: null, parts: g.userData.parts ?? [] }); });
    // no two cars break at quite the same moment
    this.luck = Object.fromEntries(PARTS.map((id) => [id, 0.88 + Math.random() * 0.24])); this.nose = Math.max(0.1, s.zTip - s.zF - s.rF - 0.04); this.tail = Math.max(0.1, s.zR - s.zTail - s.rR - 0.04);
    // a first knock into thin air while the race is being loaded, so that the first real one takes no longer than the others
    for (let i = 0; i < 4; i++) this._press({ at: [0, -60, 0], into: [0, 1, 0], harm: 0.2, kind: 'rail' });
  }
  /** h: a knock from the physics, with `at` and `into` in the car's own axes and `harm`, how much worse it made the car. */
  hit(h) { if (h.harm > 0.004 || (h.slide > 3 && h.v > 0.6 && h.kind !== 'soft')) this.queue.push(h); }
  /** Brings the picture up to date. Returns the parts that came off just now: [{ id, group, size, say }]. */
  update(dt, dmg, speed) {
    this.t += dt; this.wait -= dt; if (this.queue.length && this.wait <= 0) { this.wait = 0.1; if (this.queue.length > 3) this.queue.sort((a, b) => b.harm - a.harm); for (const h of this.queue.slice(0, 3)) this._press(h); this.queue.length = 0; for (const l of this.list) if (l.dirty) { l.p.needsUpdate = l.n.needsUpdate = true; if (l.k) l.k.needsUpdate = true; l.dirty = false; l.g.boundingSphere = null; } }
    const lost = []; if (dmg.n !== this.n) { this.n = dmg.n; this._state(dmg.z); for (const id of PARTS) { if (this.gone.has(id) || !this._has(id)) continue; const r = RULES[id], v = r.of(dmg.z) * this.luck[id]; if (v > r.gone) lost.push(this._drop(id)); else if (r.loose && v > r.loose && !this.off.has(id)) this._hang(id, dmg.z); } }
    for (const [id, a] of this.off) { this._swing(a, speed, dt); a.left -= dt * smooth(8, 45, speed); if (a.left <= 0) lost.push(this._drop(id)); } return lost.filter(Boolean);
  }
  _state(z) {
    const u = this.m.u, dead = [0, 1, 2, 3].map((i) => (z[i] > 0.52 * (0.85 + 0.3 * ((i * 0.37 + this.luck.hood) % 1)) ? 1 : 0)); u.hurt.value.set(...dead); u.crack.value.set(Math.max(z[6] * 1.1, front(z) * 0.95), Math.max(z[4] * 1.4, z[6], z[0] * 0.5), Math.max(z[5] * 1.4, z[6], z[1] * 0.5), Math.max(rear(z), z[6])); for (const b of this.m.bulbs ?? []) b.o.visible = !dead[(b.front ? 0 : 2) + (b.left ? 0 : 1)];
    for (let i = 0; i < 4; i++) this.bent[i] = smooth(0.45, 1, z[i]); this.steam = smooth(0.62, 1, front(z)); this.beam = 1 - 0.28 * (dead[0] + dead[1]);
  }
  _has(id) { return this.off.has(id) || this.list.some((l) => l.parts.some((p) => p.id === id)); }

  /** One hollow: deepest where the knock was, with folds in it. The normals follow from how steep the hollow is. */
  _press({ at: [ax, ay, az], into, harm, kind }) {
    const s = this.m.spec, y0 = ay + this.up, R = harm > 0.004 ? 0.34 + 0.75 * harm : 0.24, R2 = R * R, D = harm > 0.004 ? 0.05 + 0.5 * harm : 0, scar = harm > 0.004 ? 0.35 + harm * 1.6 : 0.09, [dx, dy, dz] = into, a = this.t % 6.28, soft = kind === 'soft' ? 0.35 : 1;
    const fold = (x, y, z) => { const q = (x - ax) * (x - ax) + (y - y0) * (y - y0) * 0.6 + (z - az) * (z - az); if (q >= R2) return 0; const f = 1 - q / R2; return D * soft * f * f * (0.8 + 0.3 * Math.sin(x * 7 + z * 5 + a + 1.5 * Math.sin(y * 6 + a)) * Math.sin(y * 9 - z * 4 + a * 2) + 0.07 * Math.sin((x * 1.3 + y - z * 0.8) * 23 + 2 * Math.sin(y * 13 + a))); };
    for (const l of this.list) {
      if (l.off) continue; const P = l.p.array, N = l.n.array, K = l.k?.array, n = P.length / 3; l.was ??= P.slice(); const W = l.was;
      const far = R * 1.15;
      for (let i = 0, j = 0; i < n; i++, j += 3) {
        const z = P[j + 2]; if (z > az + far || z < az - far) continue; const x = P[j], y = P[j + 1], q = (x - ax) * (x - ax) + (y - y0) * (y - y0) * 0.6 + (z - az) * (z - az); if (q >= R2 * 1.3) continue; const nx = N[j], ny = N[j + 1], nz = N[j + 2];
        if (K && nx * dx + ny * dy + nz * dz < 0.25) { const f = 1 - q / (R2 * 1.3), v = K[i], base = l.whole ? Math.floor(v + 0.5) : 0, c = Math.min(0.45, v - base + 0.45 * scar * soft * f); K[i] = base + c; l.dirty = true; }
        if (!D) continue; const d = fold(x, y, z); if (d <= 0) continue; const e = 0.012, gx = (fold(x + e, y, z) - d) / e, gy = (fold(x, y + e, z) - d) / e, gz = (fold(x, y, z + e) - d) / e;
        // not further than there is room: the wheels stay where they are
        let u = P[j] + dx * d - W[j], v = P[j + 1] + dy * d - W[j + 1], w = P[j + 2] + dz * d - W[j + 2]; const most = z > s.zF ? Math.min(0.34, this.nose) : z < s.zR ? Math.min(0.34, this.tail) : 0.13, h = Math.hypot(u / Math.min(most, 0.16), v / 0.14, w / most); if (h > 1) { u /= h; v /= h; w /= h; } P[j] = W[j] + u; P[j + 1] = W[j + 1] + v; P[j + 2] = W[j + 2] + w;
        const dn = dx * nx + dy * ny + dz * nz, k = h > 1 ? 0.5 / h : 1, den = Math.max(0.3, 1 + k * (gx * dx + gy * dy + gz * dz)), mx = nx - (k * gx * dn) / den, my = ny - (k * gy * dn) / den, mz = nz - (k * gz * dn) / den, len = Math.hypot(mx, my, mz) || 1; N[j] = mx / len; N[j + 1] = my / len; N[j + 2] = mz / len; l.dirty = true;
      }
    }
  }
  /** Takes a part out of the body as it looks now. It keeps the car's coordinates; `group` turns about the edge it hangs on. */
  _take(id) {
    const group = new THREE.Group(), all = [], b = new THREE.Box3(), v = new THREE.Vector3(); const dark = [];
    for (const l of [...this.list]) for (const p of l.parts) {
      if (p.id !== id) continue; const I = l.g.index.array, map = new Map(), idx = []; for (let i = p.start; i < p.start + p.count; i++) { let w = map.get(I[i]); if (w === undefined) { w = map.size; map.set(I[i], w); } idx.push(w); } I.fill(0, p.start, p.start + p.count); l.g.index.needsUpdate = true;
      const g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(l.g.attributes)) { const w = a.itemSize, t = new a.array.constructor(map.size * w); for (const [from, to] of map) for (let c = 0; c < w; c++) t[to * w + c] = a.array[from * w + c]; g.setAttribute(k, new THREE.BufferAttribute(t, w)); } g.setIndex(idx);
      const q = g.attributes.position; for (let i = 0; i < q.count; i++) b.expandByPoint(v.fromBufferAttribute(q, i)); const o = new THREE.Mesh(g, l.o.material); o.castShadow = l.o.castShadow; o.receiveShadow = l.o.receiveShadow; o.renderOrder = l.o.renderOrder; group.add(o); all.push(o); if (l.o.renderOrder !== 3 && !p.on) dark.push([q.array, g.attributes.normal.array, idx]); const e = { o, g, p: q, n: g.attributes.normal, k: g.attributes.kind ?? g.attributes.scar ?? null, whole: l.whole, was: null, parts: [], of: id }; this.list.push(e); all.at(-1).entry = e;
    }
    for (const l of this.list) l.parts = l.parts.filter((p) => p.id !== id); if (!all.length) return null; if (HOLE.test(id) && !this.m.inner?.includes(id)) this._behind(id, dark, b); return { id, group, all, box: b };
  }
  /** What is seen where a panel was: the same shape further in, black, with a rim round it. Under the bonnet there is a motor. */
  _behind(id, lots, box) {
    if (!lots.length) return; const hood = id === 'hood', P = [], N = [], I = [], deep = hood ? 0.25 : id.startsWith('bumper') ? 0.07 : 0.1, edges = new Map(), sp = this.m.spec, mid = sp.roof * 0.4, dir = Math.sign(box.max.z + box.min.z), shift = hood || id === 'boot' ? () => [0, -deep, 0] : id.startsWith('bumper') ? (x) => [-x * 0.08, 0, -dir * deep] : (x) => [-Math.sign(x) * deep, 0, 0]; for (const [p, n, idx] of lots) { const at = P.length / 3; for (let i = 0; i < p.length; i += 3) { const d = shift(p[i]); P.push(p[i] + d[0], p[i + 1] + d[1], p[i + 2] + d[2]); N.push(n[i], n[i + 1], n[i + 2]); } for (let i = 0; i < idx.length; i += 3) { let out = 0; for (let k = 0; k < 3; k++) { const v = idx[i + k] * 3, z = p[v + 2]; out += n[v] * p[v] + n[v + 1] * (p[v + 1] - mid) + n[v + 2] * (z - clamp(z, sp.zR * 0.7, sp.zF * 0.7)); } if (out < 0) continue; /* the inner side of a panel with thickness */ I.push(idx[i] + at, idx[i + 1] + at, idx[i + 2] + at); for (let k = 0; k < 3; k++) { const a = idx[i + k], c = idx[i + ((k + 1) % 3)], key = (v) => `${Math.round(p[v * 3] * 2000)},${Math.round(p[v * 3 + 1] * 2000)},${Math.round(p[v * 3 + 2] * 2000)}`, ka = key(a), kc = key(c); if (ka === kc) continue; if (!edges.delete(`${kc}|${ka}`)) edges.set(`${ka}|${kc}`, [p, a, c, at]); } } }
    for (const [p, a, c, at] of edges.values()) { const b = P.length / 3; for (const v of [a, c]) { P.push(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]); N.push(0, 1, 0); } I.push(b, b + 1, c + at, b, c + at, a + at); }
    const n = P.length / 3, mesh = (g) => { const o = new THREE.Mesh(g, this.m.mat); o.receiveShadow = true; this.m.body.add(o); return o; }; mesh(geometry({ position: new Float32Array(P), normal: new Float32Array(N), kind: new Float32Array(n).fill(M.cabin), aux: new Float32Array(n * 2), index: n > 65535 ? new Uint32Array(I) : new Uint16Array(I) }));
    if (hood && !this.m.spec.bare) { const z = (box.min.z + box.max.z) / 2; let y = 0, k = 0; for (const [p] of lots) for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 2] - z) < 0.2 && Math.abs(p[i]) < 0.25) { y += p[i + 1]; k++; } if (k) mesh(geometry(engineUnder({ motor: [y / k - 0.2, z, (box.max.x - box.min.x) / 2 - 0.05] }))).castShadow = true; }
  }
  _hang(id, z) {
    const a = this._take(id); if (!a) return; const { box: b, group } = a, how = RULES[id].turn, left = id.startsWith('bumperF') || id === 'guard' ? z[0] > z[1] : z[2] > z[3], c = b.getCenter(new THREE.Vector3()), at = how === 'back' ? [0, b.max.y - 0.02, b.min.z] : how === 'front' ? [0, b.max.y - 0.02, b.max.z] : how === 'door' ? [c.x, c.y, b.max.z] : [left ? b.min.x * 0.8 : b.max.x * 0.8, c.y, c.z];
    group.position.set(...at); for (const o of a.all) { o.position.set(-at[0], -at[1], -at[2]); } a.how = how; a.side = how === 'door' ? Math.sign(c.x) : left ? 1 : -1; a.left = 7 + Math.random() * 16; a.ph = Math.random() * 9; this.m.body.add(group); this.off.set(id, a); this._swing(a, 0, 0);
  }
  _swing(a, v, dt) { void dt; const w = smooth(6, 45, v), t = this.t + a.ph, f = (Math.sin(t * 31) * 0.5 + Math.sin(t * 19.7) * 0.5) * w, r = a.group.rotation; if (a.how === 'back') r.x = -(0.07 + 0.15 * w + 0.035 * f); else if (a.how === 'front') r.x = 0.09 + 0.1 * w + 0.04 * f; else if (a.how === 'door') r.y = -a.side * (0.14 + 0.1 * Math.sin(t * 2.1) * w + 0.05 * f); else { r.z = -a.side * (0.11 + 0.025 * f); r.x = 0.02 * f; } }
  /** Off it goes: the group is handed over with its middle at its origin. */
  _drop(id) { this.gone.add(id); const a = this.off.get(id) ?? this._take(id); this.off.delete(id); if (!a) return null; for (const o of a.all) { o.entry.off = true; this.list.splice(this.list.indexOf(o.entry), 1); } const c = a.box.getCenter(new THREE.Vector3()), turn = a.group.quaternion.clone(), g = new THREE.Group(); a.group.removeFromParent(); for (const o of a.all) { o.position.set(-c.x, -c.y, -c.z); g.add(o); } g.position.copy(c); g.quaternion.copy(turn); return { id, group: g, size: a.box.getSize(new THREE.Vector3()), say: RULES[id].say }; }
}
