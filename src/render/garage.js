import { neon } from '../car/neon.js';
import { THREE, loadMat, texture, vec2, vec3, float, mix, smoothstep, vnoise, positionWorld } from './lib.js';
import { uniform, length, atan, abs, fract, step, clamp as clampN, color } from 'three/tsl';
import { CarModel } from '../car/model.js';
import { load } from '../import/model.js';
import { clamp, lerp } from '../sim/rng.js';
const HUE = new THREE.Color();
/** Where the camera stands for each part of the car: angle, height, distance, height it looks at, along the car. */
const SPOTS = { whole: [0.72, 0.26, 7.4, 0.55, 0], front: [0.42, 0.18, 5.6, 0.55, 0.9], rear: [2.55, 0.24, 5.8, 0.62, -0.9], side: [1.5, 0.12, 6.6, 0.55, 0], wheel: [1.12, 0.08, 3.5, 0.38, 1.05], back: [2.02, 0.08, 3.5, 0.38, -1.05], right: [-1.5, 0.12, 6.6, 0.55, 0], hood: [0.5, 0.5, 4.8, 0.8, 0.9], roof: [1.0, 0.55, 6, 1, 0], low: [0.85, 0.05, 6.8, 0.42, 0] };

/** The workshop: a turntable in a light room, where cars are looked at, built and painted. */
export class Garage {
  constructor(engine) { this.engine = engine; this.cam = new THREE.PerspectiveCamera(30, 1.6, 0.1, 200); this.a = 0.72; this.p = 0.26; this.d = 7.4; this.y = 0.55; this.z = 0; this.to = { a: 0.72, p: 0.26, d: 7.4, y: 0.55, z: 0 }; this.box = { x: 0, y: 0, w: 1, h: 1 }; this.dark = 0; this.wantDark = 0; this.idle = 0; this.spin = 0; this.t = 0; }
  async init() {
    const s = (this.scene = new THREE.Scene()), r = this.engine.renderer, pm = new THREE.PMREMGenerator(r); this.bg = new THREE.Color('#cfcabb'); s.background = this.bg.clone(); s.fog = new THREE.Fog(this.bg.clone(), 16, 46);
    // light boxes seen only by reflections
    const R = new THREE.Scene(), wall = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicNodeMaterial({ side: THREE.BackSide, color: '#8f8b80' })); wall.scale.y = 0.6; R.add(wall); const under = new THREE.Mesh(new THREE.CircleGeometry(29, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicNodeMaterial({ color: '#6f6b62' })); under.position.y = -1.2; R.add(under); const pane = (x, y, z, w, h, v) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, color: new THREE.Color(v, v, v * 0.97) })); m.position.set(x, y, z); m.lookAt(0, 0.5, 0); R.add(m); }; for (const x of [-3.4, 0, 3.4]) pane(x, 7.5, 0, 1.5, 11, 7.5); pane(12, 3.4, 5, 7, 3, 4); pane(-13, 3, -3, 9, 2.4, 3); pane(0, 3, 14, 10, 1.6, 2.6); pane(2, 2.6, -14, 12, 1.4, 2.4); s.environment = pm.fromScene(R, 0.015, 0.1, 100).texture; this.env = 0.95; s.environmentIntensity = this.env; R.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    const sun = (this.sun = new THREE.DirectionalLight('#fff3e0', 2)); sun.position.set(3.4, 8, 3.6); sun.castShadow = this.engine.q.shadow > 0; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -4.4, right: 4.4, top: 4.4, bottom: -4.4, far: 20 }); sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0004; sun.shadow.radius = 5; s.add(sun);
    // floor with a turntable that is marked in degrees, like the scanning mat
    const scan = await loadMat('concrete'), m = new THREE.MeshStandardNodeMaterial(), P = positionWorld.xz, rad = length(P), turn = uniform(0), ang = atan(P.y, P.x).add(turn).div(Math.PI * 2), tick = (n, w) => smoothstep(w, w * 0.6, abs(fract(ang.mul(n)).sub(0.5)).mul(-1).add(0.5).mul(rad).mul(6.2832 / n)), ring = (r0, w) => smoothstep(w, w * 0.5, abs(rad.sub(r0))), lines = clampN(ring(3.3, 0.022).add(ring(2.78, 0.012)).add(tick(72, 0.012).mul(step(3.02, rad)).mul(step(rad, 3.3))).add(tick(12, 0.03).mul(step(2.78, rad)).mul(step(rad, 3.3))), 0, 1), grey = texture(scan.c, P.div(4.2)).g, wear = vnoise(P.mul(0.7)).mul(0.5).add(vnoise(P.mul(3.1)).mul(0.5)), glow = (this.glow = uniform(new THREE.Vector3())), sq = length(vec2(P.x.abs().sub(0.5).max(0), P.y.abs().sub(1.35).max(0))); this.turn = turn;
    m.colorNode = mix(mix(color('#cfcabb').mul(grey.mul(0.55).add(0.72)), color('#cfcabb'), smoothstep(7, 15, rad)), vec3(0.03, 0.035, 0.04), lines.mul(wear.mul(0.5).add(0.45)).mul(0.85)); m.roughnessNode = mix(texture(scan.n, P.div(4.2)).z.mul(0.6).add(0.12), float(1), smoothstep(5, 12, rad)); m.emissiveNode = glow.mul(smoothstep(1.5, 0, sq).pow(2)); m.envMapIntensity = 0.65; const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 64).rotateX(-Math.PI / 2), m); floor.receiveShadow = true; s.add(floor);
    const ao = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, color: '#000000' }); const q = P.toVarying ? P : P, dark = smoothstep(0.5, -0.35, length(vec2(q.x.abs().sub(0.55).max(0), q.y.abs().sub(1.75).max(0)))); ao.opacityNode = dark.mul(0.55); this.shade = new THREE.Mesh(new THREE.PlaneGeometry(4, 7).rotateX(-Math.PI / 2), ao); this.shade.position.y = 0.004; this.shade.renderOrder = 1; s.add(this.shade); this.hold = new THREE.Group(); s.add(this.hold); return this;
  }
  use() { this.engine.use(this.scene, this.cam, { exposure: 1, sat: 1.06, contrast: 1.04, bloom: 0.14, threshold: 1.6 }); }
  /** Shows a car: a look from the workshop, or a scanned one. */
  async show(car) {
    const look = car?.look ?? car; if (!look) return; if (car.scan) { if (this.scanId !== car.scan) { const m = await load(car.scan, look, { still: false }).catch(() => null); if (m) { this._clear(); this.model = m; this.scanId = car.scan; this.hold.add(m.root); } } if (this.scanId === car.scan) { this.model.set(look); this.look = look; this.model.pose({ steer: this.wheel ?? 0.38 }); return; } }
    if (!this.model || this.scanId) { this._clear(); this.model = new CarModel(look, { q: 1, still: false }); this.hold.add(this.model.root); } else this.model.set(look); this.look = look; this.model.pose({ steer: this.wheel ?? 0.38 }); this.model.u.tail.value = 0.3;
  }
  /** A model that is not saved yet, from the scanner. */
  put(model, look = {}) { this._clear(); this.model = model; this.scanId = 'new'; this.look = look; this.hold.add(model.root); }
  _clear() { if (this.model) { this.model.dispose(); this.model = null; } this.scanId = null; }
  spot(k, quick) { const s = SPOTS[k] ?? SPOTS.whole, long = this.model?.spec ? (this.model.spec.zF - this.model.spec.zR) / 2.5 : 1; let a = s[0]; while (a - this.a > Math.PI) a -= 2 * Math.PI; while (a - this.a < -Math.PI) a += 2 * Math.PI; this.to = { a, p: s[1], d: s[2] * clamp(long, 0.8, 1.15), y: s[3], z: s[4] * clamp(long, 0.8, 1.2) }; this.idle = 0; if (quick) Object.assign(this, this.to); }
  /** Part of the window that menus leave free: the car stands in its middle. */
  frame(x, y, w, h) { this.box = { x, y, w, h }; }
  drag(dx, dy) { this.to.a -= dx * 0.0075; this.to.p = clamp(this.to.p + dy * 0.005, 0.02, 1.35); this.idle = 0; }
  /** What lies under a place of the window: on which side of the car it is and where there, in metres of the car. Null beside it. */
  pick(x, y) {
    const m = this.model; if (!m?.spec) return null; (this.ray ??= new THREE.Raycaster()).setFromCamera(new THREE.Vector2((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2), this.cam); m.root.updateWorldMatrix(true, true); const l = m.body.children.filter((o) => o.isMesh && !o.material.isMeshBasicNodeMaterial), mid = (m.spec.box.z0 + m.spec.box.z1) / 2;
    for (const h of this.ray.intersectObjects(l, false)) { if (!h.face) continue; const n = h.face.normal.clone(), p = m.body.worldToLocal(h.point.clone()), d = this.ray.ray.direction.clone().transformDirection(m.body.matrixWorld.clone().invert()); if (n.dot(d) > 0) n.negate(); const ax = Math.abs(n.x), az = Math.abs(n.z); if (h.object.material === m.glass) { if (ax > 0.62) continue; return { at: p.z > mid ? 'screen' : 'window', x: p.x, y: p.y }; } if (ax >= Math.max(n.y * 0.8, az)) return { at: n.x > 0 ? 'left' : 'right', x: p.z, y: p.y }; if (n.y >= Math.max(az * 0.8, 0.01)) return { at: 'top', x: p.x, y: p.z }; return { at: n.z > 0 ? 'front' : 'rear', x: p.x, y: p.y }; } return null;
  }
  zoom(k) { this.to.d = clamp(this.to.d * k, 2.6, 12); this.idle = 0; }
  update(dt) {
    this.t += dt; this.idle += dt; const e = 1 - Math.exp(-dt * 5.5); if (this.idle > 5 && !this.hold) this.to.a += dt * 0.16; for (const k of ['a', 'p', 'd', 'y', 'z']) this[k] += (this.to[k] - this[k]) * e; this.dark += (this.wantDark - this.dark) * (1 - Math.exp(-dt * 4)); const n = this.dark, cam = this.cam, W = this.engine.w || 1, H = this.engine.h || 1, b = this.box, bw = Math.max(0.2, b.w), bh = Math.max(0.2, b.h);
    // fit the car into the free part of the window
    const asp = (W * bw) / (H * bh), tall = 1 / bh, fit = Math.max(1, 1.42 / asp) * Math.max(1, tall / 2.2), dist = this.d * fit; cam.aspect = W / H; const cx = b.x + bw / 2 - 0.5, cy = b.y + bh / 2 - 0.5; cam.fov = (2 * Math.atan(Math.tan((15 * Math.PI) / 180) * Math.min(tall, 2.2)) * 180) / Math.PI; cam.setViewOffset(W, H, -cx * W, -cy * H, W, H); const cp = Math.cos(this.p); cam.position.set(Math.sin(this.a) * cp * dist, this.y + Math.sin(this.p) * dist, this.z + Math.cos(this.a) * cp * dist); if (cam.position.y < 0.14) cam.position.y = 0.14; cam.lookAt(0, this.y, this.z); cam.updateProjectionMatrix();
    HUE.copy(this.bg).multiplyScalar(lerp(1, 0.035, n)); this.scene.background.copy(HUE); this.scene.fog.color.copy(HUE); this.scene.environmentIntensity = this.env * lerp(1, 0.1, n); this.sun.intensity = 2 * lerp(1, 0.05, n); const u = this.model?.u; if (u?.head) { u.head.value = n > 0.3 ? 1 : 0; u.tail.value = lerp(0.3, 1, n); } if (!neon(this.look, this.t, u, this.glow, lerp(0.35, 1.5, n))) this.glow.value.set(0, 0, 0);
    this.engine.render(dt);
  }
}
