/**
 * Splits every edge longer than `max` metres in half until none is left, so that flat metal has corners enough to bend.
 * m: { position, normal, index, parts, and any other table with so many numbers per corner }. Whether an edge is split
 * depends on its length alone: both faces beside it agree, and no crack opens.
 */
export function refine(m, max = 0.17, rounds = 6) {
  const n0 = m.position.length / 3, tabs = Object.entries(m).filter(([k, v]) => ArrayBuffer.isView(v) && k !== 'index').map(([k, v]) => [k, Array.from(v), v.length / n0, v.constructor]), P = tabs.find((t) => t[0] === 'position')[1], N = tabs.find((t) => t[0] === 'normal')[1], top = max * max; let I = Array.from(m.index), parts = (m.parts ?? []).map((p) => ({ ...p })), n = n0;
  for (let r = 0; r < rounds; r++) {
    const mids = new Map(), out = [], next = parts.map((p) => ({ ...p })), long = (a, b) => { const x = P[a * 3] - P[b * 3], y = P[a * 3 + 1] - P[b * 3 + 1], z = P[a * 3 + 2] - P[b * 3 + 2]; return x * x + y * y + z * z > top; }; let more = false;
    const half = (a, b) => { const key = a < b ? a * 4194304 + b : b * 4194304 + a; let v = mids.get(key); if (v === undefined) { v = n++; mids.set(key, v); for (const [, t, w] of tabs) for (let k = 0; k < w; k++) t.push((t[a * w + k] + t[b * w + k]) / 2); const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; for (let k = 0; k < 3; k++) N[v * 3 + k] /= l; } return v; };
    for (let i = 0, at = 0; i <= I.length; i += 3) {
      for (; at < parts.length * 2; at++) { const p = parts[at >> 1]; if (at & 1 ? i < p.start + p.count : i < p.start) break; if (at & 1) next[at >> 1].count = out.length - next[at >> 1].start; else next[at >> 1].start = out.length; } if (i === I.length) break;
      let a = I[i], b = I[i + 1], c = I[i + 2]; let x = long(a, b), y = long(b, c), z = long(c, a); const s = x + y + z; if (!s) { out.push(a, b, c); continue; } more = true;
      if (s === 3) { const u = half(a, b), v = half(b, c), w = half(c, a); out.push(a, u, w, u, b, v, w, v, c, u, v, w); continue; } while (s === 1 ? !x : z) { [a, b, c] = [b, c, a]; [x, y, z] = [y, z, x]; } if (s === 1) { const u = half(a, b); out.push(a, u, c, u, b, c); } else { const u = half(a, b), v = half(b, c); out.push(u, b, v, a, u, v, a, v, c); }
    }
    I = out; parts = next; if (!more) break;
  }
  return { ...m, ...Object.fromEntries(tabs.map(([k, v, , T]) => [k, new T(v)])), index: n > 65535 ? new Uint32Array(I) : new Uint16Array(I), parts };
}
