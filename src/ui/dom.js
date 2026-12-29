export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const time = (t, sign = false) => { if (t == null || !Number.isFinite(t)) return '–'; const a = Math.abs(t), m = Math.floor(a / 60), s = a - m * 60, txt = m ? `${m}:${s.toFixed(2).padStart(5, '0')}` : s.toFixed(2); return (t < 0 ? '−' : sign ? '+' : '') + txt; };
/** An amount of coins, with the coin in front. */
export const coin = (n, sign = '') => `<span class="coin">${sign}${num(n)}</span>`;
export const num = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ' ');
export const speed = (v, units) => Math.round(Math.abs(v) * (units === 'mph' ? 2.23694 : 3.6));
/** Moves the marked button in one direction, for keys and gamepads. */
export function step(root, dir) {
  const l = [...root.querySelectorAll('button:not(:disabled), input:not(:disabled), select, a[href]')].filter((e) => e.offsetParent !== null && !e.closest('[inert]')), now = document.activeElement; if (!l.length) return null; if (!l.includes(now)) { const f = root.querySelector('[data-first]') ?? l[0]; f.focus({ focusVisible: true }); return f; }
  if (now.type === 'range' && (dir === 'left' || dir === 'right')) { now[dir === 'left' ? 'stepDown' : 'stepUp'](); now.dispatchEvent(new Event('input', { bubbles: true })); now.dispatchEvent(new Event('change', { bubbles: true })); return now; }
  const r = now.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2, [ux, uy] = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir]; let best = null, score = 1e9; for (const e of l) { if (e === now) continue; const q = e.getBoundingClientRect(), dx = q.x + q.width / 2 - cx, dy = q.y + q.height / 2 - cy, along = dx * ux + dy * uy; const gap = ux ? Math.max(0, Math.abs(dy) - (q.height + r.height) / 2) : Math.max(0, Math.abs(dx) - (q.width + r.width) / 2); if (along < 4) continue; const v = along + gap * 3 + Math.abs(ux ? dy : dx) * 0.3; if (v < score) { score = v; best = e; } }
  if (best) { best.focus({ focusVisible: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); } return best;
}
