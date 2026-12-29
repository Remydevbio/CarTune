import { crew } from './crew.js';
import { fetchNet } from './net.js';
import { onMat, shape, body } from './scan.js';
import { outlines, solveTurn, solveViews, settle } from './free.js';
import { sharpen, look, sidePicture, finish } from './finish.js';
/** The worker that leads a scan. It keeps the pictures and the rough body between the steps, so that the player can check them. */
let S = null, L = null, back = false; const say = (stage, k) => self.postMessage({ stage, k }), fail = (code, more = {}) => { const e = new Error(code); e.more = more; throw e; };
/** Lamps at the wrong end? Red lamps belong to the tail. */
function tailFirst(l) { const red = (j) => { const u = l.u, r = u.page.find((q) => q.j === j && q.l === 0); if (!r) return 0; let n = 0, s = 0; for (let y = Math.ceil(r.y * u.perMm); y < (r.y + r.h) * u.perMm - 1; y++) for (let x = Math.ceil(r.x * u.perMm); x < (r.x + r.w) * u.perMm - 1; x++) { const q = (y * u.w + x) * 4; if (l.px[q + 3] < 61) continue; n++; if (l.px[q] > 95 && l.px[q] > 1.7 * Math.max(l.px[q + 1], l.px[q + 2])) s++; } return n ? s / n : 0; }, f = red(3), r = red(4); return f > 0.006 && f < 0.3 && f > r * 2.5; }
const JOBS = {
  async scan({ ports, base, shots }) {
    S = L = null; back = false; say('net', 0); const files = await fetchNet(base, (k) => say('net', k * 0.8)).catch((e) => { console.warn('outline network:', String(e?.message ?? e).slice(0, 160)); return null; }), P = ports.slice(), C = crew(P.length, () => { const p = P.shift(), o = { postMessage: (m) => p.postMessage(m), terminate: () => p.close() }; p.onmessage = (e) => o.onmessage(e); return o; }, { base, shots, files }); const ready = await C.ready, net = ready.every((r) => r.net); say('net', 1);
    try {
      if (!net) fail('net');
      const views = shots.some((s) => s.view), n = shots.length; let mode = 'mat', left = [], M = null; M = await onMat(C, n, say, (i) => shots[i].focal).catch(() => null); const on = M?.shots.filter((s) => s.cam) ?? [];
      if (on.length >= 6 && on.length >= n * 0.3) { S = await shape(C, on, say); if (!S) fail('empty'); left = shots.map((_, i) => i).filter((i) => !S.views.some((v) => v.shot.i === i)); }
      else { if (n < (views ? 4 : 12)) fail(views ? 'few-views' : 'few', { n }); mode = views ? 'views' : 'turn'; let V = await outlines(C, shots.map((s, i) => ({ i, w: s.w, h: s.h, focal: s.focal, view: s.view, az: s.az, el: s.el })), say); const whole = V.filter((v) => v.tight); if (whole.length >= Math.max(views ? 4 : 12, V.length * 0.6)) V = whole; if (V.length < (views ? 4 : 12)) fail('outline', { n: V.length }); const R = (views ? solveViews : solveTurn)(V, say); if (!R || R.err > (views ? 1.2 : 1.1)) fail(views ? 'views' : 'turn', { err: R?.err }); V = R.views ?? V; left = shots.map((_, i) => i).filter((i) => !V.some((v) => v.shot.i === i)); S = await settle(C, V, R.rig, say); if (!S) fail('empty'); sharpen(S, body, say); }
      L = look(S, body, { say, nose: mode === 'turn' ? tailFirst : null }); back = L.back; return { mode, used: S.views.length, of: n, left, ...sides() };
    } finally { C.stop(); }
  },
  /** The car faces the other way than thought. */
  async other() { back = !back; L = look(S, body, { back, say }); return sides(); },
  async finish({ wheels, size, triangles }) { const d = await finish(L, wheels, { size, triangles, say }); d.tex = await picture(d.tex); d.rims = await Promise.all(d.rims.map((r) => picture(r))); return d; },
};
const sides = () => ({ side: sidePicture(L, 1, 900), wheels: { front: L.wheels.front, rear: L.wheels.rear, r: L.wheels.r, high: L.wheels.high, wide: L.wheels.wide }, length: L.length });
/** Pictures are stored as WebP, or as JPEG where the browser cannot write WebP. */
async function picture({ px, w, h }) { const c = new OffscreenCanvas(w, h), d = new Uint8ClampedArray(px); for (let i = 3; i < d.length; i += 4) d[i] = 255; c.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0); const b = await c.convertToBlob({ type: 'image/webp', quality: 0.93 }); return b.type === 'image/webp' ? b : c.convertToBlob({ type: 'image/jpeg', quality: 0.93 }); }
self.onmessage = async ({ data: { id, job, args } }) => { try { self.postMessage({ id, value: await JOBS[job](args) }); } catch (e) { if (!e?.more) console.error(e); self.postMessage({ id, error: String(e?.message ?? e).slice(0, 300), more: e?.more ?? null }); } };
