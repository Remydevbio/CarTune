import * as THREE from 'three/webgpu';
import { Fn, If, texture, vec2, vec3, vec4, float, step, abs, max, min, sign, dFdx, dFdy, sRGBTransferEOTF } from 'three/tsl';
import { STICKER } from '../data/stickers.js';
import { loadArt, artReady, drawSticker } from './art.js';
/**
 * Stickers of a car. All of them are drawn on one picture that holds the car from seven sides; the paint looks up its place there from where it is on the car.
 * So a sticker follows every shape, also that of an imported model, and any number of them costs the same to draw.
 */
const W = 2048, H = 3072, AT = { left: [1024, 310, 1024, 310], right: [1024, 930, 1024, 310], top: [1024, 1690, 1024, 450], front: [512, 2450, 512, 310], rear: [1536, 2450, 512, 310], screen: [512, 2916, 512, 156], window: [1536, 2916, 512, 156] };
const NONE = new THREE.DataTexture(new Uint8Array(4), 1, 1); NONE.needsUpdate = true; NONE.generateMipmaps = false;
let width = 2048; /** How wide the picture is, in pixels: less on weak devices. */ export const decalSize = (w) => (width = w);
/** What the shader needs: `sticky` on or off, `dz` middle of the car (z, y), `dk` metres to picture, `dw` height of the middle of the windows. */
export const decalUniforms = (uniform) => ({ sticky: uniform(0), dz: uniform(new THREE.Vector4()), dk: uniform(new THREE.Vector2(1, 1)), sheet: texture(NONE) });
const mid = (v) => vec2(AT[v][0] / W, AT[v][1] / H), half = (v) => vec2(AT[v][2] / W - 0.002, AT[v][3] / H - 0.0015), read = (u, at, gx, gy, ok, out) => { const t = u.sheet.sample(at).grad(gx, gy).toVar(), a = t.a.mul(ok); out.assign(vec4(sRGBTransferEOTF(min(t.rgb.div(max(t.a, 1e-3)), 1)), a)); };
/** Colour and cover of the stickers at a place of the bodywork. */
export const decalNodes = (u, p, n) => Fn(() => {
  const out = vec4(0).toVar(), gx = dFdx(p).toVar(), gy = dFdy(p).toVar(); If(u.sticky.greaterThan(0.5), () => {
    const ax = abs(n.x), az = abs(n.z), side = step(max(n.y.mul(0.8), az), ax).toVar(), top = step(max(az.mul(0.8), 0.01), n.y).mul(side.oneMinus()).toVar(), end = float(1).sub(side).sub(top).toVar(), sx = sign(n.x), sz = sign(n.z).toVar(), left = step(0, n.x), fore = step(0, n.z);
    const map = (v) => vec2(side.mul(sx).add(top).mul(v.z).negate().add(end.mul(sz).mul(v.x)), top.mul(v.x).sub(side.add(end).mul(v.y))).mul(u.dk), r = map(p.sub(vec3(0, u.dz.y, u.dz.x))).toVar(), h = half('left').mul(side).add(half('top').mul(top)).add(half('front').mul(end)), c = mid('right').add(mid('left').sub(mid('right')).mul(left)).mul(side).add(mid('top').mul(top)).add(mid('rear').add(mid('front').sub(mid('rear')).mul(fore)).mul(end)), ok = step(abs(r.x), h.x).mul(step(abs(r.y), h.y)).mul(step(0.25, max(max(ax, az), n.y)));
    read(u, c.add(r), map(gx), map(gy), ok, out);
  }); return out;
})();
/** The same for windscreen and rear window. */
export const glassNodes = (u, p, n) => Fn(() => { const out = vec4(0).toVar(), gx = dFdx(p).toVar(), gy = dFdy(p).toVar(); If(u.sticky.greaterThan(0.5), () => { const s = sign(p.z.sub(u.dz.x)).toVar(), map = (v) => vec2(v.x.mul(s), v.y.negate()).mul(u.dk), r = map(p.sub(vec3(0, u.dz.z, 0))).toVar(), h = half('screen'), ok = step(abs(r.x), h.x).mul(step(abs(r.y), h.y)).mul(step(abs(n.x), 0.62)); read(u, mid('window').add(mid('screen').sub(mid('window')).mul(step(0, s))).add(r), map(gx), map(gy), ok, out); }); return out; })();
/** Pixels per metre on the full sheet, so that the car fits from all sides. */
const fit = (b, hw) => Math.min((AT.left[2] * 2 - 12) / (b.z1 - b.z0), (AT.left[3] * 2 - 8) / (b.y1 - b.y0), (AT.top[3] * 2 - 8) / (b.x * 2), (AT.front[2] * 2 - 12) / (b.x * 2), (AT.screen[3] * 2 - 6) / hw);
/** The stickers of one car. */
export class Decals {
  constructor(u) { this.u = u; this.ready = null; }
  /** look.stickers and the number plate; spec: measures of the car. */
  set(look, spec) {
    const l = look.stickers ?? [], plate = look.plate && spec?.plate?.some((y) => y !== null) ? look.plate : '', b = spec?.box, key = l.length || plate ? JSON.stringify([l, plate, look.plateInk, b, spec.belt, spec.roof, spec.plate, width]) : ''; if (key === this.key) return; this.key = key; if (!key) { this.u.sticky.value = 0; this._drop(); this.ready = null; return; }
    const go = () => { if (this.gone || this.key !== key) return; this._draw(l, plate, look, spec); }; if (artReady()) go(); else this.ready = loadArt().then(go).catch(() => {});
  }
  _draw(l, plate, look, spec) {
    const w = width, k = w / W, h = Math.round(H * k); if (!this.c || this.c.width !== w) { this._drop(); this.c = Object.assign(document.createElement('canvas'), { width: w, height: h }); this.t = new THREE.CanvasTexture(this.c); Object.assign(this.t, { flipY: false, premultiplyAlpha: true, colorSpace: THREE.NoColorSpace, anisotropy: 8, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); }
    const x = this.c.getContext('2d'), b = spec.box, S = fit(b, Math.max(0.3, spec.roof - spec.belt + 0.1)), zc = (b.z0 + b.z1) / 2, yc = (b.y0 + b.y1) / 2, yw = (spec.belt + spec.roof) / 2; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, w, h);
    const put = (v, a, c, f) => { const [cx, cy, hx, hy] = AT[v]; x.save(); x.setTransform(k, 0, 0, k, 0, 0); x.beginPath(); x.rect(cx - hx + 5, cy - hy + 5, hx * 2 - 10, hy * 2 - 10); x.clip(); x.translate(cx + a * S, cy + c * S); f(x); x.restore(); };
    for (const s of l) { const d = STICKER[s.id]; if (!d) continue; const size = d.size * (s.s ?? 1) * S, turn = ((s.r ?? 0) * Math.PI) / 180, draw = (rot, flip, way) => (q) => { q.rotate(rot); q.scale(size * (flip ? -1 : 1), size); drawSticker(q, s, way); }, art = d.dir !== 0, m = !!s.m && d.kind !== 'text'; const at = s.at ?? 'side', px = s.x ?? 0, py = s.y ?? yc;
      if (at === 'side' || at === 'left') put('left', zc - px, yc - py, draw(turn, (art && d.dir > 0) !== m, 1)); if (at === 'side' || at === 'right') put('right', px - zc, yc - py, draw(-turn, (art && d.dir < 0) !== m || (!art && m), -1));
      if (at === 'top') put('top', zc - py, px, draw(turn + Math.PI / 2, m, 1)); if (at === 'front') put('front', px, yc - py, draw(turn, m, 1)); if (at === 'rear') put('rear', -px, yc - py, draw(turn, m, 1)); if (at === 'screen') put('screen', px, yw - py, draw(turn, m, 1)); if (at === 'window') put('window', -px, yw - py, draw(turn, m, 1)); }
    if (plate) for (const [i, v] of [[0, 'front'], [1, 'rear']]) if (spec.plate[i] !== null) put(v, 0, yc - spec.plate[i], (q) => { q.font = '800 100px "Saira Variable", "Arial Narrow", sans-serif'; q.textAlign = 'center'; const t = plate.toUpperCase(), g = Math.min((0.45 * S) / q.measureText(t).width, (0.085 * S) / 70); q.scale(g, g); q.fillStyle = look.plateInk || '#17181b'; q.fillText(t, 0, 35); });
    this.t.needsUpdate = true; this.u.sheet.value = this.t; this.u.dz.value.set(zc, yc, yw, 0); this.u.dk.value.set(S / W, S / H); this.u.sticky.value = 1;
  }
  _drop() { this.u.sheet.value = NONE; this.t?.dispose(); this.t = this.c = null; }
  dispose() { this.gone = true; this._drop(); }
}
