import { World } from './sim/world.js';
import { Race, DT, Tape, rivalTimes } from './sim/race.js';
import { SURFS } from './sim/surfaces.js';
import { paceNotes } from './sim/notes.js';
import { AIDS } from './sim/car.js';
import { Show } from './render/show.js';
import { Hud } from './ui/hud.js';
import { CoDriver } from './audio/audio.js';
import { STAGE } from './data/stages.js';
import { field } from './data/field.js';
import { MODES, stars, reward, times, points, PICKUP, purseOf } from './data/career.js';
import { PAR } from './data/par.js';
import { save, keep, current, specOf, pointsOf, records } from './save.js';
import { classOf } from './sim/setup.js';
import { CAR } from './data/cars.js';
import { time, num, esc } from './ui/dom.js';
import * as store from './store.js';
import { clamp } from './sim/rng.js';

/** One event from loading to the result. */
export class Game {
  constructor(app) { this.app = app; this.hud = new Hud(document.getElementById('hud'), document.getElementById('touch'), app.input); this.voice = new CoDriver(); this.race = null; this.show = null; this.acc = 0; this.paused = false; }
  async load(event, progress) {
    this.close(); this.event = event; const mine = (this.car = current()), stage = STAGE[event.stage], p = specOf(mine), pts = pointsOf(mine), cls = (this.cls = classOf(pts)); progress(0.05); await nextFrame(); const world = new World(event.stage); progress(0.14); await nextFrame();
    const level = event.free ? [0.2, 0.5, 0.75, 1][event.level ?? 1] : event.skill, seed = Math.floor(Math.random() * 1e6), n = event.mode === 'race' ? event.rivals ?? 7 : event.mode === 'duel' ? 1 : event.mode === 'rally' ? 7 : 0, F = n ? field(stage, n, { cls: event.cls, points: event.free ? pts : null, skill: event.mode === 'duel' ? Math.min(1, level + 0.12) : level, seed }) : [], entrants = [{ name: 'You', look: { ...mine.look, scan: mine.scan }, p, skill: null, aids: save.settings.aids }], arcade = !!AIDS[save.settings.aids]?.arcade, alone = event.mode === 'rally'; if (!alone) entrants.push(...F);
    const key = (this.ghostKey = `${arcade ? '3:arcade' : '2:sim'}:${event.stage}:${cls}`), tape = save.settings.ghost && (event.mode === 'time' || event.mode === 'rally' || event.mode === 'free') ? Tape.unpack(await store.get('ghosts', key).catch(() => null)) : null, target = event.mode === 'drift' ? { points: points(event.stage, event.laps, event.cls ?? cls, arcade) } : event.mode === 'time' ? { times: times(event.stage, event.cls ?? cls, arcade) } : null;
    const race = (this.race = new Race(world, { mode: event.mode, laps: event.mode === 'free' ? Infinity : event.laps, entrants, seed, ghost: tape, target, arcade, damage: save.settings.damage })); this.app.input.arcade = arcade; this.tips = arcade ? 0 : 9; race.record = true; this.purse = 0; this.worth = purseOf(event); this.place = 0; if (alone) race.rivals = rivalTimes(world, F, seed, arcade, arcade ? PAR[event.stage]?.[event.cls ?? cls] : 0); if (this.app.engine.level === 'low' || matchMedia('(pointer: coarse)').matches) for (const o of race.cars) o.car.cheap = true;
    this.show = await Show.make(this.app.engine, world, race, (k) => progress(0.14 + k * 0.76)); this.show.cam.set(save.settings.view); this.show.onpart = (o, part) => this._lost(o, part); if (tape) this.show.setGhost(tape, tape.look ?? mine.look); this.notes = paceNotes(world.track, SURFS); this.hud.build(race, this.notes); this.hud.view(this.show.cam.view.name); this.said = -1; this.show.onhit = (o, h) => { const near = o === race.me ? 1 : clamp(1 - this.show.cars[o.i].p.distanceTo(this.show.cars[0].p) / 60, 0, 1) * 0.6; if (near) this.app.sound.hit(h, near); if (o === race.me) this.app.input.rumble(h.v / 10, h.v / 6, 90 + h.v * 12); }; this.show.onland = (a) => { this.app.sound.one(this.app.sound.b?.soft, clamp(a, 0.2, 0.9), 0.8); this.app.input.rumble(a, a * 0.5, 160); }; this.show.onloose = () => this.app.sound.one(this.app.sound.b?.soft, 0.35, 1.6);
    this.acc = 0; this.t = 0; this.endT = 0; this.paused = false; this.styled = 0; this.km = 0; this.eye = { p: this.show.cam.cam.position, r: { x: 1, z: 0 } }; progress(0.92); this.show.update(0, 0, {}); await this.app.engine.renderer.compileAsync?.(this.show.S.scene, this.show.cam.cam).catch(() => {}); progress(1); await nextFrame(); this.app.sound.start(race.cars.map((o) => o.car.p)); const T = document.getElementById('touch'); T.classList.toggle('manual', save.settings.gears === 'manual'); T.classList.toggle('auto', !!save.settings.autoGas); T.classList.toggle('arcade', arcade); this.thumbs(this.app.input.source === 'touch'); if (event.mode === 'free') this.hud.say(`${stage.name}<small>${stage.place}</small>`, 2.6);
  }
  thumbs(on) { document.getElementById('touch').hidden = !on || !this.race || !!this.result; document.body.classList.toggle('thumbs', on && !!this.race); }
  frame(dt) {
    const { race, show, app } = this, S = save.settings, me = race.me, c = me.car; if (this.paused) { show.update(0, 0, { calm: S.shake, ...(this.view ?? {}) }); return; } const ctl = app.input.ctl; this.t += dt; this.acc = Math.min(this.acc + dt, 0.12); while (this.acc >= DT) { race.step(ctl); this.acc -= DT; } this.km += (c.speed * dt) / 1000;
    if (c.dmg?.feel && c.dmg.all > 0.12) this._tip('damage', 'Damage: the car has a little less power and pulls to its bent side. After the event it is as good as new.');
    if (race.arcade && !me.time && c.speed > 18 && !(this.hud.deltaT > 0)) { const by = app.input.source; if (race.t > 22) this._tip('trick', { keys: `Tricks: ${app.input.key('KeyF')} spins the car once round, ${app.input.key('KeyV')} half round.`, pad: 'Tricks: a full circle with the left stick is a 360, half a circle from top to bottom a 180.', touch: 'Tricks: draw a circle with the steering thumb, or tap 180 and 360.' }[by]); if (race.t > 40) this._tip('mirror', { keys: `Hold ${app.input.key('KeyB')} to see your car from the front.`, pad: `Hold ${save.settings.gears === 'manual' ? 'the right stick' : 'LB'} to see your car from the front.`, touch: 'Hold Mirror to see your car from the front.' }[by]); if (race.t > 58) this._tip('counter', 'In a slide, steer against it with the gas on: it holds the angle.'); }
    if (race.cars.length > 1 && race.t > 3 && !me.time) { if (this.place && me.pos < this.place) this._pick('pass'); this.place = me.pos; }
    for (const e of race.events) this._tell(e); race.events.length = 0; const end = race.done ? (this.endT += dt) : 0, orbit = end > 1.1 ? end : 0, before = race.t < -2.6 && race.mode !== 'time' && race.mode !== 'free'; this.view = { calm: S.shake, yaw: app.input.look, back: app.input.back, orbit: orbit || (before ? 0.01 + this.t * 1.2 : 0), shot: orbit ? { dist: 7.4, h: 1.5, speed: 0.16, from: Math.atan2(c.Z[0], c.Z[2]) + 0.5 } : { dist: 6.4, h: 1.15, speed: 0.5, from: Math.atan2(c.Z[0], c.Z[2]) + 0.55 } }; show.update(dt, this.acc, this.view);
    const q = show.cam.cam.matrixWorld.elements; this.eye.r.x = q[0]; this.eye.r.z = q[2]; app.sound.update(dt, race, this.eye, this.result ? 0.65 : 0); this.hud.update(dt, race.t); if (!race.done && race.mode === 'rally') this._read(); if (race.done && end > 2.4 && !this.result) this._finish();
    if (c.onG && c.surf) { const slip = Math.max(...c.wheels.map((w) => w.slipV)); if (slip > 5 || c.surf.rough > 0.006) { this.buzz = (this.buzz ?? 0) - dt; if (this.buzz <= 0) { this.buzz = 0.09; app.input.rumble(0, clamp(slip / 40 + c.surf.rough * 14 * Math.min(1, c.speed / 20), 0, 0.5), 100); } } }
  }
  /** Reads the next notes early enough to act on them. */
  _read() { const s = this.race.me.car.s, sp = this.race.me.car.speed, n = this.notes; if (this.race.t < -1) return; let i = this.said + 1; while (i < n.length && n[i].s < s - 5) i++; if (i >= n.length || n[i].s - s > 45 + sp * 3.4) { this.said = i - 1; return; } let text = n[i].text, k = i; while (k + 1 < n.length && (n[k].link || n[k].kind !== 'bend') && n[k + 1].s - n[i].s < 90 && k - i < 2) { k++; text += `${n[k - 1].link ? ' into ' : ', '}${n[k].text}`; } if (n[k].gap) text += `, ${n[k].gap}`; this.voice.say(text); this.said = k; }
  _tell(e) {
    const { hud, app, race } = this, s = app.sound; switch (e.type) {
      case 'count': hud.say(`<span class="count">${e.n}</span>`, 1); s.play('count'); break; case 'go': hud.say('<span class="count">Go</span>', 0.8); s.play('go'); if (race.arcade) { const K = { keys: 'Shift', pad: 'X', touch: 'Boost' }[this.app.input.source]; this._tip('steer', 'No button for sliding: steer hard with the gas on and the tail comes out. A tap on the brake starts it sooner.'); this._tip('go', `${K}: boost. Sliding fills it.`); } break;
      case 'split': if (e.me) { s.play('split'); hud.delta(e.ref == null ? null : e.t - e.ref, race.mode === 'rally' && race.rivals ? `${this._rank(e)} at split ${e.n}` : e.ref == null ? `Split ${time(e.t)}` : race.ghost ? 'Against your best' : 'Against your last best'); } break;
      case 'lap': if (e.me) { s.play(e.best ? 'bank' : 'split'); hud.say(`${time(e.t)}<small>${!e.clean ? 'Corner cut: this lap does not count' : e.best ? 'Your best lap so far' : `Lap ${e.n}`}</small>`, 2.2, e.best ? 'good' : ''); this._saveLap(e); if (race.laps - e.n === 1) setTimeout(() => this.race === race && !this.paused && hud.say('Last lap', 1.4), 2300); } break;
      case 'finish': if (e.me) { s.play('win'); this.app.input.clear(); hud.say(race.mode === 'race' || race.mode === 'duel' ? (e.pos === 1 ? 'You win' : `Finished ${ordinal(e.pos)}`) : race.mode === 'drift' ? `${num(race.me.score.total)} points` : 'Finish', 2.6); const p = this.show.cars[0].p; if (e.pos === 1) this.show.trail.confetti(p.x, p.y, p.z); this._saveLap({ ...e, t: e.lap }); this.voice.hush(); } break;
      case 'drift': if (race.mode === 'rally' || race.me.time) break; if (e.kind === 'bank') { this.styled = Math.max(this.styled, e.pts); this._pick(null, e.pts / 90); if (race.mode === 'drift' || race.mode === 'free' || e.pts > 400) { hud.say(`+${num(e.pts)}`, 1, 'good'); s.play('bank'); } } else if (e.kind === 'lost' && (race.mode === 'drift' || race.mode === 'free') && e.pts > 80) { hud.say(`${num(e.pts)} lost`, 1.1, 'bad'); s.play('lost'); } else if (e.kind === 'switch' && race.mode === 'drift') s.play('click'); else if (e.kind === 'knock') { hud.shout(`Hit: ×${e.mul.toFixed(1)}`, 'bad'); s.play('lost'); } else if (e.kind === 'kiss') { this._pick('kiss'); hud.shout('Wall kiss', 't2'); s.play('flick'); } break;
      case 'arc': this._arc(e); break;
      case 'wrong': hud.say('Wrong way', 3, 'bad'); break; case 'right': hud.say('', 0.01); break; case 'cut': hud.say('Corner cut<small>This lap will not count</small>', 1.6, 'bad'); break; case 'splash': if (e.me) hud.say('Splash', 1); break; case 'passed': hud.delta(null, `Up to ${ordinal(e.pos)}`); break; case 'dropped': hud.delta(null, `Down to ${ordinal(e.pos)}`); break;
    }
  }
  /** The arcade race: sliding, charging, boosting. */
  _arc(e) {
    const { hud, app, race } = this, s = app.sound, G = race.me.car.glide; if (race.me.time) return; this._pick(e.kind + (e.kind === 'kick' ? e.n : '')); switch (e.kind) {
      case 'slide': if (race.t > 0) this._tip('slide', 'More steering or gas: more angle. Less of either: it closes. Hold it: blue, orange, pink.'); break;
      case 'tier': s.play(`tier${e.n}`); app.input.rumble(0.15 * e.n, 0.3 * e.n, 70); if (e.n === 1) this._tip('kick', 'Charged. Straighten up now and it kicks you out of the bend.'); break;
      case 'kick': hud.shout(['', 'Kick', 'Big kick', 'Monster kick'][e.n], `t${e.n}`); s.play('kick'); this.show.cam.kick(0.12 * e.n); app.input.rumble(0.3 * e.n, 0.6, 160); break;
      case 'flick': hud.shout('Flick', 't1'); s.play('flick'); break; case 'apex': hud.shout('Apex', 't1'); s.play('click'); break;
      case 'counter': hud.shout('Countersteer', 't1'); s.play('click'); break;
      case 'spin': s.play('flick'); app.input.rumble(0.2, 0.5, 260); break; case 'half': hud.shout('180', 't1'); s.play('click'); break;
      case 'trick': if (e.about) { hud.shout('Turned round', 't1'); break; } this._pick(null, (e.rode ? PICKUP.spin180 : PICKUP.spin360) * e.fresh * (e.air ? 2 : 1)); hud.shout(`${e.air ? 'Air ' : ''}${e.rode ? '180 and back' : '360'}`, e.air ? 't3' : 't2'); s.play('bank'); app.input.rumble(0.4, 0.4, 120); break;
      case 'boost': s.play('boost'); app.input.rumble(0.5, 0.7, 180); break;
    } void G;
  }
  /** A key or a button for a trick; the stick asks by itself (src/input/twirl.js). */
  trick(n) { if (!this.race.arcade) { this.hud.delta(null, 'Tricks are part of the arcade driving'); return; } this.race.trick(n); }
  /** Tells a new driver one thing at a time, each only once. */
  _tip(k, text) { const seen = (save.seen ??= {}); if (seen[k]) return; seen[k] = 1; keep(); this.hud.delta(null, text); this.hud.deltaT = 5; }
  /** A car has lost a part. */
  _lost(o, { say }) { const me = o === this.race.me, near = me ? 1 : clamp(1 - this.show.cars[o.i].p.distanceTo(this.show.cars[0].p) / 45, 0, 1) * 0.6, s = this.app.sound; if (near > 0) for (const [t, g, r] of [[0, 0.6, 1.5], [190, 0.34, 1.9], [420, 0.2, 2.3]]) setTimeout(() => this.race && !this.paused && s.one(s.b?.hard, g * near, r + Math.random() * 0.2), t); if (me && !o.time) this.hud.shout(`${say} off`, 'bad'); }
  /** Coins for good driving, on top of the prize money. */
  _pick(what, n = PICKUP[what]) { if (!n || !this.race.arcade) return; const was = Math.round(this.purse); this.purse = Math.min(this.worth.most, this.purse + n * this.worth.k); if (Math.round(this.purse) > was) this.hud.coins(this.purse); }
  _rank(e) { return ordinal(1 + this.race.rivals.filter((r) => r.splits[e.n - 1] < e.t).length); }
  _saveLap(e) { if (!e.clean) return; const b = (records().best[this.event.stage] ??= {}), was = b[this.cls]; if (this.race.mode === 'drift' || (was && was <= e.t)) return; b[this.cls] = Math.round(e.t * 1000) / 1000; this.record = true; keep(); const tape = this.race.tape; if (tape?.time && Math.abs(tape.time - e.t) < 0.01) store.put('ghosts', this.ghostKey, { ...tape.pack(), look: this.car.look }).catch(() => {}); }
  _finish() {
    const { race, event } = this, me = race.me; let table = null, r = { event, time: me.time, best: me.best, laps: me.laps, points: me.score.total, pos: me.pos, style: Math.max(this.styled, me.score.best) };
    if (race.mode === 'rally') { table = [...race.rivals.map((x) => ({ name: x.name, car: carName(x.look), time: x.time })), { me: true, name: 'You', car: this.car.name, time: me.laps[0] }].sort((a, b) => a.time - b.time); r.pos = table.findIndex((x) => x.me) + 1; r.time = me.laps[0]; } else if (race.cars.length > 1) { table = [...race.cars].map((o) => ({ me: o === me, name: o.name, car: o === me ? this.car.name : carName(o.look), time: o.time ?? o.guess })).sort((a, b) => a.time - b.time); r.pos = table.findIndex((x) => x.me) + 1; r.gap = me.time - table[0].time; } r.table = table ?? [{ me: true }];
    const ev = event, n = (r.stars = ev.free ? 0 : stars(ev, r, race.arcade)); if (ev.free) r.pay = Math.round((150 + (ev.level ?? 1) * 90) * (race.mode === 'race' || race.mode === 'duel' || race.mode === 'rally' ? 1.6 / Math.sqrt(r.pos) : 0.7) * Math.max(1, race.track.n * (me.laps.length || 1) / 2600) / 10) * 10; else { const had = save.stars[ev.id] ?? 0; r.pay = reward(ev, n, had); if (n > had) save.stars[ev.id] = n; r.next = n < 3 ? nextGoal(ev, n, race.arcade) : ''; }
    r.record = this.record; r.purse = Math.round(this.purse); save.credits += r.pay + r.purse; save.stats.events++; if (table?.length > 1 && r.pos === 1) save.stats.wins++; if (race.mode === 'drift') { const d = records().drift; d[ev.stage] = Math.max(d[ev.stage] ?? 0, r.points); } keep(); this.result = r; this.hud.root.hidden = true; this.thumbs(this.app.input.source === 'touch'); this.app.input.racing = false; this.app.go('results', r);
  }
  /** Another view: the one with this name, or the next. */
  camera(id) { const { cam } = this.show; if (id) cam.set(id); else cam.next(); const v = cam.view; save.settings.view = v.id; keep(); this.hud.view(v.name); if (!this.paused) this.hud.delta(null, `View: ${v.name}`); }
  close() { this.voice.hush(); this.app.sound.stop(); if (this.race && this.car) { this.car.km += this.km ?? 0; save.stats.km += this.km ?? 0; keep(); } this.show?.dispose(); this.show = this.race = this.result = null; this.record = false; this.hud.hide(); document.body.classList.remove('thumbs'); }
}
const ordinal = (n) => `${n}${['st', 'nd', 'rd'][n - 1] ?? 'th'}`, carName = (l) => CAR[l.body]?.name ?? ''; export const nextFrame = () => new Promise((r) => (document.hidden ? setTimeout(r, 16) : requestAnimationFrame(() => r())));
const nextGoal = (ev, n, arc) => (ev.mode === 'time' ? `a lap of ${time(times(ev.stage, ev.cls, arc)[n])}` : ev.mode === 'drift' ? `${num(points(ev.stage, ev.laps, ev.cls, arc)[n])} points` : MODES[ev.mode].won[n].toLowerCase()); void AIDS; void esc;
