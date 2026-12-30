import * as THREE from 'three/webgpu';
const A = new THREE.Color(), B = new THREE.Color(), UNDER = ['under', 'both', 'pulse', 'two', 'strobe', 'rainbow'], WHEELS = ['wheels', 'both', 'pulse', 'two', 'strobe', 'rainbow'];
/** Has this neon tubes under the car? */
export const tubes = (n) => UNDER.includes(n);
/** Neon light of a car at the moment t (seconds). u: the numbers its paint reads; ground: the light on the ground; k: how strong it is there. "Flashing" stays below two flashes a second, for people who cannot stand more. */
export function neon(look, t, u, ground, k = 1) {
  const n = look?.neon; if (!n) return false; A.set(look.neonColor || '#00e5ff'); if (n === 'rainbow') A.setHSL((t * 0.14) % 1, 1, 0.5); if (n === 'two') { B.set(look.neon2 || '#ff2bd6'); const m = 0.5 - 0.5 * Math.cos(t * 1.5), r = A.r, g = A.g, b = A.b; A.lerp(B, m); B.lerp({ r, g, b }, m); } else if (n === 'rainbow') B.setHSL((t * 0.14 + 0.35) % 1, 1, 0.5); else B.copy(A);
  const f = t % 1.3, beat = n === 'pulse' ? 0.45 + 0.55 * Math.sin(t * 2.6) ** 2 : n === 'strobe' ? (f < 0.14 || (f > 0.3 && f < 0.44) ? 1.5 : 0.12) : 1, low = tubes(n); ground?.value.set(A.r, A.g, A.b).multiplyScalar(beat * k * (low ? 1 : 0.28)); u?.glow?.value.set(A.r, A.g, A.b).multiplyScalar(low ? 5 * beat : 5); u?.ring?.value.set(B.r, B.g, B.b).multiplyScalar(WHEELS.includes(n) ? 3.2 * beat : 0); return true;
}
