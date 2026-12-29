/** Sounds made from numbers, so that nothing has to be downloaded. Pure functions on arrays: usable without a browser. */
const TAU = Math.PI * 2;
export function noise(n, r = Math.random) { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = r() * 2 - 1; return a; }
/** Simple low pass over a ring, so that the loop has no seam. */
export function soften(a, k, times = 1) { const n = a.length; for (let t = 0; t < times; t++) { let y = a[n - 1]; for (let p = 0; p < 2; p++) for (let i = 0; i < n; i++) { y += (a[i] - y) * k; if (p) a[i] = y; } } return a; }
const level = (a, to = 0.8) => { let m = 0; for (const x of a) m = Math.max(m, Math.abs(x)); const k = m ? to / m : 1; for (let i = 0; i < a.length; i++) a[i] *= k; return a; };

/** When each cylinder fires, as parts of a full cycle of two turns, and the bank it breathes into. */
export function firing(kind, cyl) {
  if (kind === 'cross') return [[0, 0], [90, 1], [180, 0], [270, 0], [360, 1], [450, 0], [540, 1], [630, 1]].map(([a, b]) => [a / 720, b]); // American V8: uneven on each side, hence the rumble
  if (kind === 'boxer4') return [[0, 0], [180, 1], [360, 0], [540, 1]].map(([a, b]) => [a / 720 + (b ? 0.035 : 0), b]); // pipes of unequal length
  if (kind === 'twin') return [[0, 0], [360, 0]].map(([a, b]) => [a / 720, b]); if (kind === 'rotary') return [0, 1, 2, 3].map((i) => [i / 4, i % 2]);
  return Array.from({ length: cyl }, (_, i) => [i / cyl, i % 2]);
}
/**
 * A loop of an engine at one speed. rpm: speed of the crank, load: 0 coasting to 1 full throttle, body: size of the exhaust (0 small and sharp, 1 big and deep).
 */
export function engineLoop(rate, { kind = 'even', cyl = 4, rpm = 3000, load = 1, body = 0.5, raw = 0.3 }, r = Math.random) {
  const T = 120 / rpm, cycles = Math.max(6, Math.round(1.1 / T)), n = Math.round(cycles * T * rate), out = new Float32Array(n), banks = [new Float32Array(n), new Float32Array(n)], F = firing(kind, cyl), len = Math.min(0.03, (T / F.length) * 2.2), m = Math.round(len * rate), res = 230 - body * 135, bark = 620 - body * 260;
  for (let c = 0; c < cycles; c++) for (const [i, [at, bank]] of F.entries()) { const j = Math.round((c + at + (r() - 0.5) * 0.004) * T * rate), v = (1 + (r() - 0.5) * (load ? 0.16 : 0.5)) * (1 + 0.09 * Math.sin(i * 2.4)), B = banks[bank], d1 = 0.0022 + body * 0.0024, d2 = 0.007 + body * 0.006; for (let k = 0; k < m; k++) { const t = k / rate, e = Math.min(1, t / 0.0004); B[(j + k + n) % n] += v * e * (Math.exp(-t / d1) * 1.1 - Math.exp(-t / d2) * 0.42 + Math.exp(-t / d2) * 0.5 * Math.sin(TAU * res * t) + load * Math.exp(-t / d1) * 0.4 * Math.sin(TAU * bark * t) + (r() - 0.5) * raw * Math.exp(-t / d1)); } }
  // the pipes: each side rings at its own length, then both meet
  for (const [b, B] of banks.entries()) { const D = Math.round((0.0052 + body * 0.0036 + b * 0.0011) * rate), y = new Float32Array(n); for (let p = 0; p < 3; p++) for (let i = 0; i < n; i++) y[i] = B[i] - 0.46 * y[(i - D + n) % n]; for (let i = 0; i < n; i++) out[i] += y[i]; }
  soften(out, load ? 0.62 - body * 0.2 : 0.24, 1); const lo = soften(out.slice(), 0.012); for (let i = 0; i < n; i++) out[i] -= lo[i]; level(out, 1); const drive = load ? 2.1 : 1.1; for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] * drive); return level(out, 0.7);
}
/** Rubber crying over tarmac: a few close tones that wander, on a bed of noise. */
export function squealLoop(rate, r = Math.random) { const n = Math.round(rate * 2), out = new Float32Array(n), bed = soften(noise(n, r), 0.3); for (const [f, g] of [[690, 1], [735, 0.8], [1015, 0.5], [1390, 0.34], [2080, 0.15]]) { const k = Math.round(f * 2), a = r() * 6, b = r() * 6; for (let i = 0; i < n; i++) { const u = i / n; out[i] += g * Math.sin(TAU * k * u + 1.8 * Math.sin(TAU * 7 * u + a) + 0.9 * Math.sin(TAU * 17 * u + b)) * (0.7 + 0.3 * Math.sin(TAU * 11 * u + b)); } } for (let i = 0; i < n; i++) out[i] = out[i] * 0.55 + bed[i] * 1.2; return level(out, 0.7); }
/** Stones under the floor. */
export function gravelLoop(rate, r = Math.random) { const n = Math.round(rate * 1.7), out = soften(noise(n, r), 0.16); for (let i = 0; i < n; i++) out[i] *= 0.5; for (let c = 0; c < 420; c++) { const j = Math.floor(r() * n), f = 900 + r() * 2600, g = r() ** 3 * 1.4, m = Math.round(rate * 0.012); for (let k = 0; k < m; k++) out[(j + k) % n] += g * Math.exp(-k / (rate * 0.0022)) * Math.sin((TAU * f * k) / rate); } return level(out, 0.7); }
/** Wind, rolling and snow: noise of a given darkness. */
export function hushLoop(rate, k = 0.05, r = Math.random) { const n = Math.round(rate * 2.3); return level(soften(noise(n, r), k, 2), 0.7); }
/** Short sounds. */
export function crash(rate, hard = 1, r = Math.random) { const n = Math.round(rate * 0.7), a = new Float32Array(n); let y = 0; const tones = Array.from({ length: hard ? 9 : 0 }, () => [180 + r() * 1900, r() * 6, 0.02 + r() * 0.09]); for (let i = 0; i < n; i++) { const t = i / rate; y += ((r() * 2 - 1) - y) * (hard ? 0.5 : 0.09); a[i] = y * Math.exp(-t / (hard ? 0.06 : 0.09)) * (hard ? 0.9 : 3) + Math.sin(TAU * (hard ? 74 : 52) * t * (1 - t * 0.6)) * Math.exp(-t / 0.08) * 0.9; for (const [f, p, d] of tones) a[i] += 0.16 * Math.sin(TAU * f * t + p) * Math.exp(-t / d); } return level(a, 0.9); }
export function pop(rate, r = Math.random) { const n = Math.round(rate * 0.16), a = new Float32Array(n); let y = 0; for (let i = 0; i < n; i++) { const t = i / rate; y += ((r() * 2 - 1) - y) * 0.4; a[i] = (y * 1.4 + Math.sin(TAU * 120 * t)) * Math.exp(-t / 0.022) + y * 0.4 * Math.exp(-t / 0.06); } return level(a, 0.9); }
