/**
 * The pattern of a redrawn toy: areas of flat colour, stored as one number per dot in five sheets (left, right, top, front, rear) that
 * lie side by side in one picture. 0 is the paint and stays free, so the car can be painted in any colour.
 * {w, h, runs: how often each number repeats, pal: [{c: [r, g, b] in linear light, metal, rough}], at: [[ax, bx, ay, by] for every sheet]}
 */
export function squeeze(T) { const o = []; for (let i = 0; i < T.length;) { const v = T[i]; let j = i; while (j < T.length && T[j] === v) j++; let n = j - i; i = j; o.push(v); while (n > 127) { o.push((n & 127) | 128); n >>>= 7; } o.push(n); } return Uint8Array.from(o); }
export function unfoldRuns(R, size) { const T = new Uint8Array(size); let q = 0; for (let i = 0; i < R.length;) { const v = R[i++]; let n = 0, s = 0, b; do { b = R[i++]; n |= (b & 127) << s; s += 7; } while (b & 128); T.fill(v, q, q + n); q += n; } return T; }
