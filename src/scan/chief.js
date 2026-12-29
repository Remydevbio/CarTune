import { crew } from './crew.js';
import { fetchNet } from './net.js';
import { onMat, shape, body } from './scan.js';
import { outlines, solveTurn, solveViews, settle } from './free.js';
import { sharpen, look, checkPicture } from './finish.js';
import { redraw } from './toy.js';
import { boxOf } from './mask.js';
import { eye } from './camera.js';
/** The worker that leads a scan. It keeps the pictures and the rough body between the steps, so that the player can check them. */
let S = null, L = null, back = false, spare = [], photos = []; const say = (stage, k) => self.postMessage({ stage, k }), rough = (stage, k) => say(...(stage === 'shape' ? ['body', k * 0.5] : stage === 'paint' ? ['body', 0.5 + k * 0.5] : [stage, k])), fail = (code, more = {}) => { const e = new Error(code); e.more = more; throw e; };
/** Lamps at the wrong end? Red lamps belong to the tail. */
function tailFirst(l) { const red = (j) => { const u = l.u, r = u.page.find((q) => q.j === j && q.l === 0); if (!r) return 0; let n = 0, s = 0; for (let y = Math.ceil(r.y * u.perMm); y < (r.y + r.h) * u.perMm - 1; y++) for (let x = Math.ceil(r.x * u.perMm); x < (r.x + r.w) * u.perMm - 1; x++) { const q = (y * u.w + x) * 4; if (l.px[q + 3] < 61) continue; n++; if (l.px[q] > 95 && l.px[q] > 1.7 * Math.max(l.px[q + 1], l.px[q + 2])) s++; } return n ? s / n : 0; }, f = red(3), r = red(4); return f > 0.006 && f < 0.3 && f > r * 2.5; }
const JOBS = {
  async scan({ ports, base, shots }) {
    S = L = null; back = false; spare = []; photos = shots; say('net', 0); const files = await fetchNet(base, (k) => say('net', k * 0.8)).catch((e) => { console.warn('outline network:', String(e?.message ?? e).slice(0, 160)); return null; }), P = ports.slice(), C = crew(P.length, () => { const p = P.shift(), o = { postMessage: (m) => p.postMessage(m), terminate: () => p.close() }; p.onmessage = (e) => o.onmessage(e); return o; }, { base, shots, files }); const ready = await C.ready, net = ready.every((r) => r.net); say('net', 1);
    try {
      if (!net) fail('net');
      const views = shots.some((s) => s.view), n = shots.length; let mode = 'mat', left = [], M = null; M = await onMat(C, n, say, (i) => shots[i].focal).catch(() => null); const on = M?.shots.filter((s) => s.cam) ?? [];
      if (on.length >= 6 && on.length >= n * 0.3) { S = await shape(C, on, say); if (!S) fail('empty'); left = shots.map((_, i) => i).filter((i) => !S.views.some((v) => v.shot.i === i)); }
      else { if (n < (views ? 4 : 12)) fail(views ? 'few-views' : 'few', { n }); mode = views ? 'views' : 'turn'; let V = await outlines(C, shots.map((s, i) => ({ i, w: s.w, h: s.h, focal: s.focal, view: s.view, az: s.az, el: s.el })), say); const whole = V.filter((v) => v.tight); if (whole.length >= Math.max(views ? 4 : 12, V.length * 0.6)) V = whole; if (V.length < (views ? 4 : 12)) fail('outline', { n: V.length }); const R = (views ? solveViews : solveTurn)(V, say); if (!R || R.err > (views ? 1.2 : 1.1)) fail(views ? 'views' : 'turn', { err: R?.err }); { const on = R.views ?? V; spare = V.filter((v) => v.shot.view === 'top' && !on.some((o) => o.shot.i === v.shot.i)); V = on; } left = shots.map((_, i) => i).filter((i) => !V.some((v) => v.shot.i === i)); S = await settle(C, V, R.rig, say); if (!S) fail('empty'); sharpen(S, body, say); }
      L = look(S, body, { say: rough, nose: mode === 'turn' ? tailFirst : null }); back = L.back; return { mode, used: S.views.length, of: n, left, ...sides() };
    } finally { C.stop(); }
  },
  /** The car faces the other way than thought. */
  async other() { back = !back; L = look(S, body, { back, say: rough }); return sides(); },
  /** Measures the car, draws it again with the game's own car generator and sorts its colours. A photo from above that did not fit gets a second chance here: which way round it was taken is tried out. */
  async finish({ wheels }) { const views = spread(L.views.map(whole).filter((v) => v.box)), top = spare.map(whole).filter((v) => v.box); for (const v of [...views, ...top]) v.fine = await fine(v).catch(() => null); return redraw({ views, length: L.length, wheels: { ...L.wheels, ...wheels } }, { extra: top, say }); },
};
const sides = () => ({ side: checkPicture(L), wheels: { front: L.wheels.front, rear: L.wheels.rear, r: L.wheels.r, high: L.wheels.high, wide: L.wheels.wide }, length: L.length });
/** What the solver needs of a picture: where the car is in it, in dots of the whole picture. */
const whole = (v) => { const { win } = v, b = boxOf(v.p, win.w, win.h); return { cam: v.cam, win, p: v.p, sd: v.sd, px: v.px, shot: v.shot, w: v.shot.w, h: v.shot.h, box: b && [win.x + b[0] / win.s, win.y + b[1] / win.s, win.x + b[2] / win.s, win.y + b[3] / win.s] }; };
/** The window of a picture once more, with up to 2.4 times as many dots: small lettering needs them. */
async function fine({ win, shot }) { const k = Math.min(2.4, 1 / win.s); if (k < 1.2) return null; const b = await createImageBitmap(photos[shot.i].blob), w = Math.round(win.w * k), h = Math.round(win.h * k), g = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(b, win.x, win.y, win.W, win.H, 0, 0, w, h); b.close(); return { w, h, px: g.getImageData(0, 0, w, h).data }; }
/** Out of a whole film the pictures from the most different directions. */
function spread(V, most = 14) { if (V.length <= most) return V; const D = V.map((v) => { const e = eye(v.cam), l = Math.hypot(...e); return e.map((x) => x / l); }), out = [D.reduce((b, d, i) => (Math.abs(d[1]) > Math.abs(D[b][1]) ? i : b), 0)]; while (out.length < most) { let b = -1, w = -1; D.forEach((d, i) => { const m = Math.min(...out.map((j) => Math.hypot(d[0] - D[j][0], d[1] - D[j][1], d[2] - D[j][2]))); if (m > w) { w = m; b = i; } }); out.push(b); } return out.sort((a, b) => a - b).map((i) => V[i]); }
self.onmessage = async ({ data: { id, job, args } }) => { try { self.postMessage({ id, value: await JOBS[job](args) }); } catch (e) { if (!e?.more) console.error(e); self.postMessage({ id, error: String(e?.message ?? e).slice(0, 300), more: e?.more ?? null }); } };
