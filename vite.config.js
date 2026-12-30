import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import basicSsl from '@vitejs/plugin-basic-ssl';
// `npm run dev:phone` serves over HTTPS on the local network: browsers only offer WebGPU and the camera on secure pages.
// Some hosts serve the page from an opaque origin, where crossorigin tags fail to load.
const plainTags = { name: 'plain-tags', enforce: 'post', transformIndexHtml: { order: 'post', handler: (h) => h.replaceAll(' crossorigin', '') } };
const git = (...a) => execFileSync('git', a, { cwd: import.meta.dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const version = (dev) => { const n = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version; if (dev) return `${n}, development`; try { return `${n}, ${git('log', '-1', '--format=%cs')}, ${git('describe', '--always', '--abbrev=7', '--dirty=+', '--exclude=*')}`; } catch { return n; } };
export default defineConfig(({ mode, command }) => ({ base: './', define: { __VERSION__: JSON.stringify(version(command === 'serve')) }, plugins: mode === 'phone' ? [plainTags, basicSsl()] : [plainTags], worker: { format: 'es' }, build: { target: 'esnext', chunkSizeWarningLimit: 2500 }, optimizeDeps: { include: ['three', 'three/addons/loaders/FBXLoader.js', 'three/addons/libs/meshopt_simplifier.module.js'] }, server: { port: 5377, watch: { ignored: ['**/.cache/**', '**/scans/**', '**/code_log/**'] } }, preview: { port: 5378 } }));
