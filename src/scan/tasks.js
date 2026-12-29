import { grey, findMarkers } from './markers.js';
import { outline } from './net.js';
import { paper, planes, segment } from './mask.js';
import { edgeDistance } from './hull.js';
/** The jobs that are done picture by picture, so that several workers can share them. `src` reads pictures: info(i), read(i, x, y, w, h, W, H). */
export function makeTasks(src) {
  const kept = new Map(); return {
    async marks({ i }) { const { w, h } = await src.info(i), s = Math.min(1, 1600 / Math.max(w, h)), W = Math.round(w * s), H = Math.round(h * s), px = await src.read(i, 0, 0, w, h, W, H), marks = findMarkers(grey(px, W, H), W, H); for (const m of marks) m.c = m.c.map(([x, y]) => [x / s, y / s]); return { i, w, h, marks }; },
    /** Outline of the car in a window. The first call reads the picture; later ones only bring a new `hint` (0..255). */
    async look({ i, win, cam, mat, hint, net = true, last }) {
      let k = kept.get(i); if (win) { const px = await src.read(i, win.x, win.y, win.W, win.H, win.w, win.h); k = { win, px, pap: mat ? paper(planes(px, win.w * win.h), win, cam) : null, net: net ? await outline(px, win.w, win.h) : null }; kept.set(i, k); } const { w, h } = k.win; let H = null; if (hint) { H = new Float32Array(w * h); for (let q = 0; q < H.length; q++) H[q] = hint[q] / 255; } const p = segment(k.px, w, h, { net: k.net, pap: k.pap, hint: H }), sd = edgeDistance(p, w, h), px = win ? k.px.slice() : null; if (last) kept.delete(i); return { i, p, sd, px, white: k.pap?.white ?? null };
    },
  };
}
