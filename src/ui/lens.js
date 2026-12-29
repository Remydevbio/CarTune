import { lensOf } from '../scan/media.js';
/** The camera of the phone: which lens, how far it zooms, where it is sharp, and how a picture is taken. */
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); }), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) }), soon = (p, ms) => Promise.race([p, new Promise((_, no) => { setTimeout(() => no(new Error('slow')), ms); })]);
const BACK = /back|rear|environment|arri[eè]re|rück|hinten|tras|poster/i, FRONT = /front|user|facetime|avant|vorn|selfie/i;
/** 35 mm equivalent of an ordinary main lens. */
export const MAIN = 27;
const want = (id) => ({ audio: false, video: { ...(id ? { deviceId: { exact: id } } : { facingMode: { ideal: 'environment' } }), width: { ideal: 3840 }, height: { ideal: 2160 } } });

export class Lens {
  constructor(video) { this.v = video; this.stream = this.track = this.cap = null; this.list = []; this.id = ''; this.hw = 1; this.range = null; this.modes = []; this.u = 0.5; this.mode = 'auto'; this.busy = false; }
  /** Opens the lens used last time, or the main one on the back. */
  async open(id) {
    const get = (i) => navigator.mediaDevices.getUserMedia(want(i)); let s = null; if (id) try { s = await get(id); } catch { id = ''; } await this._use(s ?? (await get()));
    this.list = await this._lenses(); if (id) return; // some phones hand out the wide or the close-up lens, which cannot focus: the main one has the lowest number
    const no = (l) => +(/camera2? (\d+)/i.exec(l.label)?.[1] ?? NaN), main = this.list.filter((l) => no(l) >= 0).sort((a, b) => no(a) - no(b))[0]; if (main && main.id !== this.id) await this._swap(main.id);
  }
  async _lenses() { try { const l = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'), b = l.filter((d) => BACK.test(d.label) || d.getCapabilities?.().facingMode?.includes('environment')); return (b.length ? b : l.filter((d) => !FRONT.test(d.label))).map((d) => ({ id: d.deviceId, label: d.label })); } catch { return []; } }
  async _swap(id) { const old = this.id; this._stop(); try { await this._use(await navigator.mediaDevices.getUserMedia(want(id))); } catch { await this._use(await navigator.mediaDevices.getUserMedia(want(old))); } }
  /** The next lens on the back of the phone. Returns its number, counted from 1. */
  async next() { const i = this.list.findIndex((l) => l.id === this.id), n = this.list[(i + 1) % this.list.length]; if (n && n.id !== this.id) await this._swap(n.id); return this.no; }
  get no() { return this.list.findIndex((l) => l.id === this.id) + 1; }
  _stop() { if (this.track) this.track.onended = null; this.stream?.getTracks().forEach((t) => t.stop()); }
  async _use(s) {
    this.stream = s; const t = (this.track = s.getVideoTracks()[0]); t.onended = () => this.ended?.(); this.id = t.getSettings?.().deviceId ?? ''; this.v.srcObject = s; await this.v.play().catch(() => {}); this.cap = null; if (globalThis.ImageCapture) try { this.cap = new ImageCapture(t); await soon(this.cap.getPhotoCapabilities?.() ?? wait(0), 1500); } catch { /* the video picture does as well */ }
    const c = t.getCapabilities?.() ?? {}, f = c.focusDistance; this.modes = c.focusMode ?? []; this.hw = 1; this.range = null; this.mode = 'auto'; this.zooms = c.zoom?.max > c.zoom?.min ? c.zoom : null;
    if (this.modes.includes('manual') && f && f.max > f.min) this.range = f.max > 20 && (f.step ?? 0) >= 1 ? { raw: true, a: f.max, b: f.min } : { a: 1 / Math.max(f.min, 0.06), b: 1 / clamp(f.max, 0.3, 1.2) }; // metres; sharpness goes evenly with 1 / distance
  }
  close() { this._stop(); this.v.srcObject = null; }
  async _set(o) { try { await this.track.applyConstraints({ advanced: [{ ...(this.zooms ? { zoom: this.hw } : {}), ...o }] }); return true; } catch { return false; } }
  /** Up to 2x is only a closer look at the middle of the same lens; beyond that some phones change to one that cannot focus nearby. */
  async zoom(z) { if (!this.zooms) return; const was = this.hw; this.hw = clamp(z, this.zooms.min, Math.min(this.zooms.max, 2)); if (!(await this._set({}))) this.hw = was; }
  /** Distance the lens is set to, in metres, or null when the camera only knows bare numbers. */
  get metres() { return !this.range || this.range.raw ? null : 1 / (this.range.a + (this.range.b - this.range.a) * this.u); }
  /** Sets the focus by hand: 0 as near as it goes, 1 far. */
  async focus(u) { const r = this.range; if (!r) return; this.u = clamp(u, 0, 1); if (this._next) { this._next = true; return; } this._next = 'on'; do { this._next = 'on'; const x = r.a + (r.b - r.a) * this.u; await this._set({ focusMode: 'manual', focusDistance: r.raw ? Math.round(x) : 1 / x }); } while (this._next === true && this.range === r); this._next = null; }
  /** Lets the camera focus by itself, on the middle of the picture or on the place given (0 to 1). */
  async auto(x = 0.5, y = 0.5, once = false) { this.mode = 'auto'; const m = once && this.modes.includes('single-shot') ? 'single-shot' : this.modes.includes('continuous') ? 'continuous' : null, poi = navigator.mediaDevices.getSupportedConstraints?.().pointsOfInterest ? { pointsOfInterest: [{ x, y }] } : null; if (!m && !poi) return false; return (await this._set({ ...(m ? { focusMode: m } : {}), ...poi })) || (m ? this._set({ focusMode: m }) : false); }
  /** Goes through all distances and stays where `measure` is highest: sharp on the car, not on what is behind it. */
  async seek(measure, alive = () => true) {
    if (!this.range || this.busy) return false; this.busy = true; const S = new Map(), look = async (u, ms = 130) => { u = clamp(u, 0, 1); if (S.has(u) || !alive()) return; await this.focus(u); await wait(ms); await this.frame(); S.set(u, measure()); }, best = () => [...S].sort((a, b) => b[1] - a[1])[0][0]; try { const { a, b: z, raw } = this.range, at = (m) => clamp((1 / m - a) / (z - a), 0, 1), from = raw ? 0 : at(0.13), to = raw ? 1 : at(0.75), N = raw ? 10 : 7, step = (to - from) / N; for (let i = 0; i <= N; i++) await look(from + step * i, i ? 110 : 300); for (let i = 1; i < 4 && !raw; i++) { const b = best(); if (Math.abs(b - from) < 1e-6 || b < from) await look(from - step * i); else if (Math.abs(b - to) < 1e-6 || b > to) await look(to + step * i); else break; } if (!alive()) return false; for (const d of [0.5, 0.25]) { const b = best(); await look(b - d * step, 140); await look(b + d * step, 140); } if (!alive()) return false; await this.focus(best()); this.mode = 'car'; await wait(200); return true; } finally { this.busy = false; }
  }
  /** The next picture of the video. */
  frame() { const v = this.v; return new Promise((ok) => { const t = setTimeout(ok, 160); v.requestVideoFrameCallback?.(() => { clearTimeout(t); ok(); }); }); }
  /** What the video shows inside r = {x, y, w, h}, in its own pixels. */
  grab(r, max = 2400) { const k = Math.min(1, max / Math.max(r.w, r.h)), c = canvas(r.w * k, r.h * k), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(this.v, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height); return c; }
  /** 35 mm equivalent for a part of a picture `long` pixels long. */
  _focal(long, part, f = MAIN * this.hw) { return (f * long) / part; }
  /** One photo, as large as the phone can, cut to what is on the screen. Returns { canvas, focal }. */
  async photo(r) {
    const v = this.v, L = Math.max(v.videoWidth, v.videoHeight); if (this.cap?.takePhoto) try {
      const b = await soon(this.cap.takePhoto(), 3500), i = await createImageBitmap(b), n = Math.max(i.width, i.height); if (n > L * 1.1 && i.width > i.height === v.videoWidth > v.videoHeight) { let f = lensOf(await b.slice(0, 262144).arrayBuffer()); if (f && this.hw > 1.2 && f < MAIN * this.hw * 0.72) f *= this.hw; const q = (n / L) * 1.05, w = Math.min(i.width, r.w * q), h = Math.min(i.height, r.h * q), k = Math.min(1, 2400 / Math.max(w, h)), c = canvas(w * k, h * k), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, (i.width - w) / 2, (i.height - h) / 2, w, h, 0, 0, c.width, c.height); i.close(); return { canvas: c, focal: this._focal(n, Math.max(w, h), f ?? undefined) }; } i.close();
    } catch { /* next way */ } await this.frame(); return { canvas: this.grab(r), focal: this._focal(L, Math.max(r.w, r.h)) };
  }
  /**
   * What a small aperture would do: pictures focused before, on and behind the middle of the car, put together from their sharp parts.
   * depth: how far apart, in dioptres (or steps of the camera); car: its box in r, 0 to 1.
   */
  async deep(r, car, depth = 0.45) {
    const span = Math.abs(this.range.b - this.range.a), d = this.range.raw ? 0.05 : depth / span, u = this.u, L = Math.max(this.v.videoWidth, this.v.videoHeight), shots = []; for (const [i, k] of [-1, 0, 1].entries()) { await this.focus(u + k * d); await wait(i ? 170 : 200); await this.frame(); const c = this.grab(r); shots.push(await createImageBitmap(c)); } this.focus(u); const w = new Worker(new URL('../scan/stack.js', import.meta.url), { type: 'module' });
    try { const m = await soon(new Promise((ok, no) => { w.onmessage = (e) => ok(e.data); w.onerror = () => no(new Error('stack')); w.postMessage({ shots, car }, shots); }), 9000), c = canvas(m.bitmap.width, m.bitmap.height); c.getContext('2d').drawImage(m.bitmap, 0, 0); m.bitmap.close(); return { canvas: c, focal: this._focal(L, Math.max(r.w, r.h)), used: m.used }; } catch { return this.photo(r); } finally { w.terminate(); }
  }
}

const pad = canvas(8, 8);
/** How sharp a part of a picture is. fine: strength of the finest detail; ratio: about 0.3 for crisp edges, near 0.11 for a blur, null when there is nothing to judge by; dots: the sharp places (0 to 1), if asked for. */
export function sharpness(src, r, { width = 320, dots = false } = {}) {
  const w = width, h = Math.max(24, Math.round((r.h / r.w) * w)); if (pad.width !== w || pad.height !== h) { pad.width = w; pad.height = h; } const g = pad.getContext('2d', { willReadFrequently: true }); g.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, w, h); const p = g.getImageData(0, 0, w, h).data, L = new Float32Array(w * h); for (let i = 0, j = 0; i < L.length; i++, j += 4) L[i] = p[j] * 0.3 + p[j + 1] * 0.6 + p[j + 2] * 0.1;
  const M = dots ? new Float32Array(w * h) : null; let a = 0, b = 0, e = 0, n = 0, s = 0, s2 = 0; for (let y = 3; y < h - 3; y++) for (let x = 3; x < w - 3; x++) { const i = y * w + x, q = 4 * L[i], f = Math.abs(q - L[i - 1] - L[i + 1] - L[i - w] - L[i + w]), c = Math.abs(q - L[i - 3] - L[i + 3] - L[i - w * 3] - L[i + w * 3]); if (M) M[i] = f; if (c > 20) { a += f; b += c; } e += f * f; s += L[i]; s2 += L[i] * L[i]; n++; } const out = { fine: e / n, ratio: b > n * 0.8 ? a / b : s2 / n - (s / n) ** 2 > 200 ? 0.1 : null }; if (M) { const l = Math.max(26, Math.sqrt(e / n) * 2); out.dots = []; for (let y = 3; y < h - 3; y += 2) for (let x = 3; x < w - 3; x += 2) if (M[y * w + x] > l) out.dots.push([x / w, y / h]); } return out;
}
