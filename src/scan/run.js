/** Leads a scan from the page: one chief worker, and a few helpers that look at the pictures. */
export class Scanner {
  constructor(base) { this.base = new URL(`${base}assets/net/`, location.href).href; this.open = new Map(); this.id = 0; this.say = () => {}; }
  _begin() { this.stop(); const w = (this.chief = new Worker(new URL('./chief.js', import.meta.url), { type: 'module' })); w.onmessage = ({ data }) => { if (data.stage) return this.say(data.stage, data.k); const o = this.open.get(data.id); this.open.delete(data.id); if (!o) return; if (data.error) o[1](Object.assign(new Error(data.error), { more: data.more })); else o[0](data.value); }; w.onerror = (e) => this._fail(e.message || 'crash'); }
  _fail(m) { for (const o of this.open.values()) o[1](new Error(m)); this.open.clear(); }
  _ask(job, args, move = []) { return new Promise((ok, no) => { this.open.set(++this.id, [ok, no]); this.chief.postMessage({ id: this.id, job, args }, move); }); }
  async scan(shots) { this._begin(); const cores = navigator.hardwareConcurrency || 4, small = (navigator.deviceMemory ?? 8) <= 3, n = Math.max(1, Math.min(small ? 2 : cores >= 12 ? Math.min(8, cores >> 1) : 4, cores - 1, shots.length)), ports = []; this.helpers = Array.from({ length: n }, () => { const w = new Worker(new URL('./helper.js', import.meta.url), { type: 'module' }), c = new MessageChannel(); w.onerror = (e) => this._fail(e.message || 'crash'); w.postMessage({ port: c.port1 }, [c.port1]); ports.push(c.port2); return w; }); try { return await this._ask('scan', { ports, base: this.base, shots: shots.map(({ blob, w, h, focal, view, az, el }) => ({ blob, w, h, focal, view, az, el })) }, ports); } finally { this._rest(); } }
  other() { return this._ask('other', {}); }
  finish(o) { return this._ask('finish', o); }
  _rest() { this.helpers?.forEach((w) => w.terminate()); this.helpers = null; }
  stop() { this._rest(); this.chief?.terminate(); this.chief = null; this._fail('stopped'); }
}
