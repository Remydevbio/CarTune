import { save } from '../save.js';
import { isTouch } from '../render/engine.js';
import { Stick } from './stick.js';
import { Pair } from './pair.js';
import { keyRate } from './keys.js';
import { Twirl } from './twirl.js';
import { clamp } from '../sim/rng.js';
const dead = (x, d = 0.1) => (Math.abs(x) < d ? 0 : (x - Math.sign(x) * d) / (1 - d));
/** Physical keys, so that WASD is ZQSD on a French keyboard. Never Ctrl: Ctrl+W closes the tab. */
export const KEYS = { left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], gas: ['ArrowUp', 'KeyW'], brake: ['ArrowDown', 'KeyS'], hand: ['Space'], boost: ['ShiftLeft', 'ShiftRight', 'KeyN'], back: ['KeyB'] };
const ONCE = { KeyC: 'camera', KeyR: 'rescue', KeyE: 'up', KeyQ: 'down', ControlRight: 'down', KeyG: 'gears', KeyM: 'map', KeyV: 'spin1', KeyF: 'spin2', ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7].flatMap((n) => [[`Digit${n}`, `view${n}`], [`Numpad${n}`, `view${n}`]])) }, NAV = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Escape: 'back' };

/** Brings keyboard, gamepad, touch and tilt together: `ctl` for the car, `onnav` for menus, `onpress` for single presses. */
export class Input {
  constructor() {
    this.keys = new Set(); this.touch = { steer: 0, gas: 0, brake: 0, hand: 0, boost: 0, back: 0 }; this.ctl = { steer: 0, throttle: 0, brake: 0, hand: 0, boost: false, shift: 0, manual: false, trick: null }; this.arcade = true; this.twirl = new Twirl(); this.mirror = false; this.look = 0; this.back = false; this.tilt = null; this.source = isTouch ? 'touch' : 'keys'; this.pad = null; this.prev = []; this.repeat = 0; this.held = null; this.racing = false; this.steer = 0;
    navigator.keyboard?.getLayoutMap?.().then((m) => { this.layout = m; }).catch(() => {});
    addEventListener('keydown', (e) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox') return; if (e.metaKey || e.altKey || e.ctrlKey) return; this._from('keys');
      if (this.racing && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); if (!e.repeat) { if ((e.code === 'Escape' || e.code === 'KeyP') && this.onpress?.('pause')) return; if (ONCE[e.code]) this._once(ONCE[e.code]); } if (!this.racing && e.target.type !== 'range' && NAV[e.code] && this.onnav?.(NAV[e.code])) e.preventDefault(); this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => this.clear()); addEventListener('gamepadconnected', () => this._from('pad'));
    addEventListener('deviceorientation', (e) => { if (e.gamma == null) return; const a = screen.orientation?.angle ?? window.orientation ?? 90; this.tilt = (a === 90 ? e.beta : a === 270 || a === -90 ? -e.beta : e.gamma) / 32; });
    for (const t of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  }
  _from(s) { if (this.source !== s) { this.source = s; this.onsource?.(s); } }
  _once(k) { if (k === 'up' || k === 'down') { if (this.racing) this.ctl.shift = k === 'up' ? 1 : -1; } else this.onpress?.(k); }
  clear() { this.keys.clear(); this.twirl.clear(); this.mirror = false; this.ctl.trick = null; for (const k in this.touch) this.touch[k] = 0; this.release?.(); }
  async enableTilt() { try { if (globalThis.DeviceOrientationEvent?.requestPermission) return (await DeviceOrientationEvent.requestPermission()) === 'granted'; return 'DeviceOrientationEvent' in globalThis; } catch { return false; } }
  bindTouch(root) {
    root.querySelectorAll('[data-hold]').forEach((el) => { const k = el.dataset.hold, slide = el.hasAttribute('data-slide'); let id = null; const at = (e) => { if (!slide) return 1; const r = el.getBoundingClientRect(); return clamp(0.45 + ((r.bottom - e.clientY) / r.height) * 0.85, 0.35, 1); }, set = (v) => { this.touch[k] = v; el.classList.toggle('on', v > 0); el.style.setProperty('--v', v); }; el.addEventListener('pointerdown', (e) => { e.preventDefault(); this._from('touch'); id = e.pointerId; el.setPointerCapture?.(id); navigator.vibrate?.(7); set(at(e)); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === id) set(at(e)); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, (e) => { if (e.pointerId === id) { id = null; set(0); } }); });
    root.querySelectorAll('[data-press]').forEach((el) => el.addEventListener('pointerdown', (e) => { e.preventDefault(); this._from('touch'); this._once(el.dataset.press); })); root.addEventListener('contextmenu', (e) => e.preventDefault());
    const zone = root.querySelector('[data-steer]'), ring = zone.querySelector('.stick'), knob = ring.firstElementChild, [l, r] = zone.querySelectorAll('.tb'), k = new Stick(), pair = new Pair(); let tool = k; const size = () => { k.reach = Math.round(clamp(Math.min(innerWidth, innerHeight) * 0.16, 46, 74)); ring.style.setProperty('--r', `${k.reach}px`); }; size(); addEventListener('resize', size);
    const show = () => { this.touch.steer = -tool.value; l.classList.toggle('on', tool === pair && tool.value < 0); r.classList.toggle('on', tool === pair && tool.value > 0); ring.classList.toggle('on', k.held); if (!k.held) { ring.style.translate = knob.style.translate = ''; return; } const z = zone.getBoundingClientRect(); ring.style.translate = `${k.x - z.left}px ${k.y - z.top}px`; knob.style.translate = `${clamp(k.tx - k.x, -k.reach, k.reach)}px ${(k.ty - k.y) * 0.35}px`; };
    zone.addEventListener('pointerdown', (e) => { e.preventDefault(); this._from('touch'); if (tool === pair) pair.over(l.getBoundingClientRect(), r.getBoundingClientRect()); if (!tool.down(e.pointerId, e.clientX, e.clientY, e.width)) return; zone.setPointerCapture?.(e.pointerId); show(); }); zone.addEventListener('pointermove', (e) => { if (tool.move(e.pointerId, e.clientX, e.clientY, e.width)) show(); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(t, (e) => { if (tool.up(e.pointerId)) show(); });
    this.finger = () => (tool === k && k.held ? k : null); this.release = () => { k.up(); pair.up(); show(); }; this.steerWith = (kind) => { this.release(); tool = kind === 'buttons' ? pair : k; zone.dataset.kind = kind; }; this.steerWith(save.settings.steer);
  }
  /** A key as printed on this keyboard, if the browser knows. */
  key(code) { if (code.startsWith('Digit')) return code[5]; return { Space: 'Space', ArrowUp: '↑', ArrowLeft: '←', ArrowDown: '↓', ArrowRight: '→', Escape: 'Esc', ShiftLeft: 'Shift' }[code] ?? this.layout?.get(code)?.toUpperCase() ?? code.replace('Key', ''); }
  /** Call once per picture. */
  poll(dt, speed = 0) {
    const g = (this.pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected) ?? null), b = g ? g.buttons.map((q) => q.pressed) : [], edge = (i) => b[i] && !this.prev[i], v = (i) => g?.buttons[i]?.value ?? 0; if (g && (b.some(Boolean) || g.axes.some((a) => Math.abs(a) > 0.35))) this._from('pad');
    if (g) {
      if (edge(9)) this.onpress?.('pause'); if (this.racing) { const arc = this.arcade; if ((!arc && edge(1)) || edge(5)) this.ctl.shift = 1; if ((!arc && edge(2)) || (edge(4) && save.settings.gears === 'manual')) this.ctl.shift = -1; if (edge(3) || edge(12)) this.onpress?.('camera'); if (edge(8)) this.onpress?.('rescue'); } else {
        if (edge(0)) this.onnav?.('ok'); if (edge(1)) this.onnav?.('back'); if (edge(4)) this.onnav?.('prev'); if (edge(5)) this.onnav?.('next'); const x = g.axes[0] ?? 0, y = g.axes[1] ?? 0, d = b[12] || y < -0.6 ? 'up' : b[13] || y > 0.6 ? 'down' : b[14] || x < -0.6 ? 'left' : b[15] || x > 0.6 ? 'right' : null; this.repeat -= dt; if (!d) this.held = null; else if (d !== this.held) { this.held = d; this.repeat = 0.38; this.onnav?.(d); } else if (this.repeat < 0) { this.repeat = 0.13; this.onnav?.(d); } }
      this.prev = b;
    }
    const K = this.keys, h = (n) => (KEYS[n].some((x) => K.has(x)) ? 1 : 0), t = this.touch, c = this.ctl, S = save.settings, thumbs = this.source === 'touch';
    // keys are on or off: the hand on the wheel is not, and gets slower with speed
    const key = h('left') - h('right'), rate = (this.arcade ? keyRate(key, this.steer) : key ? (key * this.steer < 0 ? 9 : 5.2 - Math.min(2.4, speed * 0.05)) : 7.5) * S.sense; this.steer += clamp(key - this.steer, -rate * dt, rate * dt); let st = this.steer + t.steer; const sx = dead(g?.axes[0] ?? 0); if (g) st -= Math.sign(sx) * Math.abs(sx) ** (1.5 / Math.max(0.5, S.sense)); if (S.steer === 'tilt' && thumbs && this.tilt != null) st -= dead(this.tilt * S.sense, 0.06); // a circle drawn with the stick is a trick, and steers little while it is drawn
    const W = this.twirl, f = thumbs ? this.finger?.() : null, spin = !this.racing || !this.arcade ? W.clear() : f ? W.thumb(f.tx, f.ty, f.reach, dt) : g && !thumbs ? W.stick(g.axes[0] ?? 0, g.axes[1] ?? 0, dt) : W.clear(); if (spin) c.trick = spin; if (W.busy) st *= 0.25; c.steer = clamp(st, -1, 1);
    c.brake = Math.max(h('brake'), v(6), t.brake); const auto = S.autoGas && thumbs && c.brake < 0.1 && (!t.hand || this.arcade) ? 1 : 0, want = Math.max(h('gas'), v(7), t.gas, auto); this.gas = (this.gas ?? 0) + clamp(want - (this.gas ?? 0), -dt * 12, dt * 7); c.throttle = this.gas; c.hand = Math.max(h('hand'), b[0] ? 1 : 0, t.hand); c.boost = !!(h('boost') || (this.arcade && (b[1] || b[2])) || t.boost); c.manual = S.gears === 'manual'; this.look = g && this.racing ? -dead(g.axes[2] ?? 0, 0.2) * 1.5 : 0; this.back = this.racing && !!(h('back') || b[11] || b[13] || (b[4] && S.gears !== 'manual') || t.back || this.mirror);
  }
  rumble(s, w, ms) { if (this.source === 'pad' && save.settings.rumble) this.pad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(s, 0, 1), weakMagnitude: clamp(w, 0, 1) }).catch(() => {}); }
}
