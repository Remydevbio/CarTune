import { THREE, loadMat, loadGLB, loadTex, std, toView, bump, texture, vec2, vec3, float, mix, smoothstep, vnoise, positionWorld } from './lib.js';
import { uv, normalWorldGeometry, normalMap, attribute, fract, step, positionLocal, max, abs } from 'three/tsl';
import { SURFS } from '../sim/surfaces.js';
import { PLANT } from '../sim/world.js';
import { Loose } from './loose.js';
import { rng, hash, ridged } from '../sim/rng.js';
import { groundMaterial, groundMesh, mountains, water } from './terrain.js';
import { buildRoad, place } from './roadMesh.js';
import { plant, swap, tufts } from './plants.js';
import { buildSky } from './sky.js';
import { KITS } from './kits/index.js';
const GRASS = SURFS.indexOf('grass');

/** Material of a scanned prop, using its own picture coordinates. */
export async function propMaterial(key, { tint = [1, 1, 1], snow = 0, gain = 1, metal = 0, rough = 1 } = {}) {
  const [c, n] = await Promise.all([loadTex(`prop_${key}_c`, { srgb: true, model: true }), loadTex(`prop_${key}_n`, { model: true })]), m = std(), t = texture(c, uv()).rgb, x = texture(n, uv()); let col = t.mul(vec3(...tint)).mul(gain); if (snow) col = mix(col, vec3(0.8, 0.86, 0.95), smoothstep(0.35, 0.75, normalWorldGeometry.y).mul(snow)); m.colorNode = col; m.normalNode = normalMap(vec3(x.x, x.y, 1)); m.roughnessNode = x.z.mul(rough); m.metalness = metal; return m;
}
export async function props(key, part, list, group, o = {}) { if (!list.length) return; const [g, m] = await Promise.all([loadGLB('prop_' + key), propMaterial(key, o)]); place(g[part ?? key], m, list, group, o); }

const M = (x, y, z, yaw, s, sy = s, tilt = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, yaw, tilt * 0.7, 'YXZ')), new THREE.Vector3(s, sy, s));

/** Builds everything that does not move. Returns what the picture needs every frame. */
export async function buildScene(engine, world, onstep = () => {}) {
  const scene = new THREE.Scene(), { track: road, land, look, stage } = world, group = new THREE.Group(), q = engine.q, r = rng(hash(stage.id + 'scenery')), ticks = [], sets = [], loose = []; scene.add(group);
  const sky = await buildSky(engine, scene, look); onstep(0.12); const tarmac = await buildRoad(road, look, engine); group.add(tarmac); onstep(0.3);
  const mat = await groundMaterial(look.ground); group.add(groundMesh(land, mat, { reach: Math.min(q.reach, look.land.view ?? 620) })); if (look.land.sea != null) { const b = land.box; group.add(water(look, land.sea, 9000, [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2])); }
  if (look.mountains) group.add(mountains(land, look.mountains, (x, z) => ridged(x, z, 5, 77 + hash(stage.id) % 50), sky.haze)); onstep(0.45);
  const ctx = { scene, group, road, land, look, stage, world, engine, sky, r, ticks, sets, loose, keep: [], wet: [], M, props, place }; for (const k of ['gate', ...(look.kit ?? [])]) { const [id, o] = [].concat(k); if (!KITS[id]) { console.warn('no kit ' + id); continue; } await KITS[id](ctx, o); } onstep(0.6);
  for (const [x, z, R] of ctx.keep) for (const k of ['tree', 'rock']) void k, world.solids.clear(x, z, R * 0.8); const kept = (t, rad = 1) => ctx.keep.every((k) => Math.hypot(k[0] - t.x, k[1] - t.z) > k[2] * 0.8 + rad * 0.3); // solid huts and people are added after or outside their own circle
  for (const k in world.plants) { const far = q.trees < 0.6 ? 16 : 30, l = world.plants[k].filter((t) => (t.edge < 12 || t.pick < q.trees) && kept(t, PLANT[k].rad * t.s)).map((t) => ({ ...t, near: t.edge < far })); if (l.length) sets.push(await plant(k, l, group, { look: look.plant?.[k] ?? look.foliage, sun: sky.dir, engine })); } onstep(0.78);
  if (look.tufts) { const T = look.tufts, l = [], n = Math.round((road.n / 100) * T.n * q.grass), o = {}; for (let c = 0; c < n; c++) { const i = Math.floor(r() * road.n), side = r() < 0.5 ? -1 : 1, off = road.hw[i] + 0.35 + (T.out ?? 0) + r() * r() * (T.wide ?? 11), [x, z] = world.beside(i, side, off); land.at(x, z, o); if ((side < 0 ? road.vergeL : road.vergeR)[i] !== GRASS && o.edge < 0.3) continue; if (land.sea != null && o.h < land.sea + 0.5) continue; l.push({ x, y: o.h - 0.03, z, yaw: r() * 6.28, row: T.rows[Math.floor(r() * T.rows.length)], col: Math.floor(r() * 4), s: (T.s[0] + r() * (T.s[1] - T.s[0])) * (o.edge < 0.5 ? 0.6 : 1) }); } if (l.length) ticks.push({ far: await tufts(l, group, { look, engine }) }); }
  for (const kind in world.rocks) for (const part in world.rocks[kind]) await props(kind, part, world.rocks[kind][part].filter((t) => kept(t)).map((t) => M(t.x, t.y, t.z, t.yaw, t.s, t.sy, t.tilt)), group, look.rock ?? {});
  if (look.cliffs) { const bins = { cliffA: [], cliffC: [] }, names = ['cliffA', 'cliffC'], o = {}; for (let s = 20; s < road.n - 20; s += 7 / look.cliffs) for (const side of [-1, 1]) { const i = Math.round(s), at = (d) => { const [x, z] = world.beside(i, side, d); return land.at(x, z, o); }, E = road.hw[i] + (side < 0 ? road.shL[i] : road.shR[i]), y0 = road.P[i * 3 + 1]; if (road.flags[i] & 12 || at(E + 9).edge < 5) continue; const rise = o.h - y0; if (rise < 3.2 || r() < 0.25) continue; const d = E + 4.2 + r() * 1.5, k = names[Math.floor(r() * names.length)], sc = Math.min(1.5, 0.5 + rise * 0.07) * 0.95, [x, z] = world.beside(i, side, d); if (land.at(x, z, o).edge < 2.6) continue; const p = i * 3; bins[k].push(M(x, Math.min(o.h, y0 + 1) - 1.3 * sc, z, Math.atan2(-road.R[p] * side, -road.R[p + 2] * side) + (r() - 0.5) * 0.7, sc)); } for (const k in bins) await props(k, k, bins[k], group, look.rock ?? {}); }
  if (look.wet) scene.traverse((o) => { if (o.isMesh && (o.userData.road || o.userData.ground)) o.renderOrder = -3; }); const fly = new Loose(group, loose);
  // small things are skipped once they would only be a few pixels tall
  const small = [], m4 = new THREE.Matrix4(); group.traverse((o) => { if (!o.isInstancedMesh || !o.castShadow || !o.count || o.userData.swap || !o.frustumCulled) return; o.geometry.boundingSphere ?? o.geometry.computeBoundingSphere(); o.getMatrixAt(0, m4); if (!o.boundingSphere) o.computeBoundingSphere(); small.push({ o, c: o.boundingSphere.center, d: o.boundingSphere.radius + Math.max(90, o.geometry.boundingSphere.radius * m4.getMaxScaleOnAxis() * (engine.level === 'high' ? 330 : 210)) }); }); let tick = 0;
  onstep(0.92); return { ctx, scene, group, road, land, sky, ticks, look, loose: fly, update(dt, eye, t) { if (tick++ % 5 === 0) for (const e of small) e.o.visible = e.c.distanceTo(eye) < e.d; swap(sets, eye, engine.level === 'high' ? 95 : engine.level === 'medium' ? 62 : 38); for (const k of ticks) { k.far?.(eye); k.step?.(dt, t, eye); } } };
}
