// Takes photos and videos of toy cars from a phone on the same network and puts them into scans/<car>/.
// Start: npm run capture. Only somebody with the key in the printed address can send or see anything; nothing is ever overwritten.
import { createServer } from 'node:https';
import { createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { getCertificate } from '@vitejs/plugin-basic-ssl';
import { renderUnicodeCompact } from 'uqr';

const root = new URL('../../', import.meta.url), at = (p) => new URL(p, root);
const PORT = +(process.env.PORT ?? 5299), LIMIT = 600e6;
mkdirSync(at('.cache/cert/'), { recursive: true }); mkdirSync(at('scans/'), { recursive: true });
if (!existsSync(at('.cache/capture-key'))) writeFileSync(at('.cache/capture-key'), randomBytes(6).toString('hex'), { mode: 0o600 });
const key = readFileSync(at('.cache/capture-key'), 'utf8').trim();
const pem = await getCertificate(at('.cache/cert/').pathname);
const PAGES = { '/': ['tools/capture/index.html', 'text/html; charset=utf-8'], '/scan-mat.svg': ['public/scan-mat.svg', 'image/svg+xml'] };
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'application/json': 'json' };
const clean = (s) => String(s ?? '').normalize('NFKD').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
const same = (a) => { const x = Buffer.from(String(a ?? '')), y = Buffer.from(key); return x.length === y.length && timingSafeEqual(x, y); };

const server = createServer({ key: pem, cert: pem }, (req, res) => {
  const url = new URL(req.url, 'https://x'), say = (code, body, type = 'application/json') => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(body); };
  if (req.method === 'GET' && PAGES[url.pathname]) { const [f, t] = PAGES[url.pathname]; return say(200, readFileSync(at(f)), t); }
  if (!same(req.headers['x-key'])) return say(403, '{"error":"key"}');
  if (req.method === 'GET' && url.pathname === '/api/list') {
    const cars = readdirSync(at('scans/'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => ({ car: d.name, files: readdirSync(at(`scans/${d.name}/`)).filter((f) => !f.endsWith('.part')) }));
    return say(200, JSON.stringify(cars));
  }
  if (req.method === 'PUT' && url.pathname === '/api/put') {
    const car = clean(url.searchParams.get('car')) || 'car', shot = clean(url.searchParams.get('shot')) || 'photo', ext = EXT[(req.headers['content-type'] ?? '').split(';')[0]];
    if (!ext) return say(415, '{"error":"type"}');
    mkdirSync(at(`scans/${car}/`), { recursive: true });
    const part = at(`scans/${car}/${randomBytes(5).toString('hex')}.part`), out = createWriteStream(part);
    let size = 0, over = false; const drop = () => { out.destroy(); try { unlinkSync(part); } catch { /* gone */ } };
    req.on('data', (c) => { size += c.length; if (size > LIMIT && !over) { over = true; drop(); say(413, '{"error":"size"}'); req.destroy(); } });
    req.on('aborted', () => { if (!over) drop(); });
    req.pipe(out);
    out.on('finish', () => { if (over) return; let n = 1, name; do name = `${shot}${n > 1 ? `_${n}` : ''}.${ext}`; while (existsSync(at(`scans/${car}/${name}`)) && n++); renameSync(part, at(`scans/${car}/${name}`)); console.log(`received ${car}/${name} ${(statSync(at(`scans/${car}/${name}`)).size / 1e6).toFixed(1)} MB`); say(200, JSON.stringify({ car, name })); });
    out.on('error', () => { if (!over) say(500, '{"error":"disk"}'); });
    return undefined;
  }
  return say(404, '{"error":"nothing here"}');
});
server.requestTimeout = 0;
server.listen(PORT, '0.0.0.0', () => {
  const nets = Object.entries(networkInterfaces()).filter(([n]) => !/^(lo|docker|veth|br-)/.test(n)).flatMap(([, l]) => l).filter((i) => i.family === 'IPv4' && !i.internal);
  for (const i of nets) { const a = `https://${i.address}:${PORT}/#${key}`; console.log(`\n${a}\n${renderUnicodeCompact(a)}`); }
});
