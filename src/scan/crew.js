/**
 * A crew of workers. `make()` gives a worker with postMessage and onmessage. A job goes to the worker with the least to do;
 * a job that goes on with a picture (no `win`) goes to the one that has it.
 */
export function crew(n, make, first) {
  const W = Array.from({ length: n }, make), open = new Map(), busy = new Array(n).fill(0), home = new Map(); let id = 0; for (const w of W) { w.onmessage = ({ data }) => { const o = open.get(data.id); open.delete(data.id); if (!o) return; busy[o[2]]--; if (data.error) o[1](new Error(data.error)); else o[0](data.value); }; w.onerror = (e) => { for (const o of open.values()) o[1](new Error(e.message || 'A worker stopped')); open.clear(); busy.fill(0); }; }
  const ask = (k, job, args) => new Promise((ok, no) => { open.set(++id, [ok, no, k]); busy[k]++; W[k].postMessage({ id, job, args }); }), free = () => busy.indexOf(Math.min(...busy));
  return { size: n, ready: Promise.all(W.map((_, k) => ask(k, 'start', first))), do(job, args) { const k = job === 'look' && !args.win ? (home.get(args.i) ?? args.i % n) : free(); if (args.win) home.set(args.i, k); return ask(k, job, args); }, stop: () => W.forEach((w) => w.terminate()) };
}
