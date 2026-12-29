import * as THREE from 'three/webgpu';
import { texture, vec2, vec4, float, abs, step, mix, select, dFdx, dFdy, positionGeometry, normalGeometry, uniformArray } from 'three/tsl';
import * as store from '../store.js';
import { unfoldRuns } from './runs.js';
const enc = Uint8Array.from({ length: 4096 }, (_, i) => { const v = i / 4095; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); });
/** Colours for the graphics card: edges softened over a dot, colour already weighted with how much of the dot it covers. */
export function paintPrint({ w, h, runs, pal }) {
  const T = unfoldRuns(runs, w * h), px = new Uint8Array(w * h * 4), fx = new Uint8Array(w * h * 4), P = pal.map((p) => [...p.c, p.metal ?? 0, p.rough ?? 0.35]), put = (q, r, g, b, a, m, u) => { const i = q * 4; px[i] = enc[Math.round(r * 4095)]; px[i + 1] = enc[Math.round(g * 4095)]; px[i + 2] = enc[Math.round(b * 4095)]; px[i + 3] = Math.round(a * 255); fx[i] = Math.round(m * 255); fx[i + 1] = Math.round(u * 255); fx[i + 3] = 255; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = y * w + x, t = T[q], l = x ? T[q - 1] : t, r = x < w - 1 ? T[q + 1] : t, u = y ? T[q - w] : t, d = y < h - 1 ? T[q + w] : t; if (l === t && r === t && u === t && d === t) { if (t) put(q, P[t][0], P[t][1], P[t][2], 1, P[t][3], P[t][4]); continue; } const s = [0, 0, 0, 0, 0, 0]; for (const [k, g] of [[t, 0.5], [l, 0.125], [r, 0.125], [u, 0.125], [d, 0.125]]) if (k) { const p = P[k]; for (let c = 0; c < 5; c++) s[c + (c > 2 ? 1 : 0)] += p[c] * g; s[3] += g; } put(q, s[0], s[1], s[2], s[3], s[4], s[5]); }
  const tex = (a, space) => { const x = new THREE.DataTexture(a, w, h); x.colorSpace = space; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.generateMipmaps = true; x.anisotropy = 8; x.needsUpdate = true; return x; }; return { map: tex(px, THREE.SRGBColorSpace), fx: tex(fx, THREE.NoColorSpace) };
}
const open = new Map();
/** Pattern of a toy by the name of its car, ready to use; null when it is not on this device. */
export function printOf(id) { if (!open.has(id)) open.set(id, store.get('scans', id).then((d) => (d?.print ? { ...paintPrint(d.print), at: d.print.at } : null)).catch(() => null)); return open.get(id); }
/** For a toy that is not saved yet. */
export function givePrint(id, print) { dropPrint(id); open.set(id, Promise.resolve({ ...paintPrint(print), at: print.at })); }
export function dropPrint(id) { const p = open.get(id); open.delete(id); p?.then((x) => { x?.map.dispose(); x?.fx.dispose(); }); }
/** Colour (weighted), cover, metal and roughness of the pattern at a place of the car. Only the bodywork has one, not what is bolted on. */
export function printNodes({ map, fx, at }, a) {
  const p = positionGeometry, n = normalGeometry, A = uniformArray(at.map((v) => new THREE.Vector4(...v)), 'vec4'), up = step(max2(abs(n.x), abs(n.z)), n.y), end = step(abs(n.x), abs(n.z)), plus = step(0, n.x), ahead = step(0, n.z);
  // left and right [z, y], above [z, x], front and rear [x, y]
  const s = mix(mix(mix(A.element(1), A.element(0), plus), mix(A.element(4), A.element(3), ahead), end), A.element(2), up), pick = (v) => mix(mix(vec2(v.z, v.y), vec2(v.x, v.y), end), vec2(v.z, v.x), up), k = vec2(s.x, s.z), uv = pick(p).mul(k).add(vec2(s.y, s.w)), gx = pick(dFdx(p)).mul(k), gy = pick(dFdy(p)).mul(k), on = step(1e-4, abs(a.x).add(abs(a.y))).mul(step(-0.55, n.y));
  const c = texture(map, uv).grad(gx, gy), f = texture(fx, uv).grad(gx, gy); return { rgb: c.rgb.mul(on), cover: c.a.mul(on), metal: f.x.mul(on), rough: f.y.mul(on) };
}
const max2 = (a, b) => select(a.greaterThan(b), a, b); void vec4; void float;
