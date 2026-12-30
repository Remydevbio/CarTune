import { LoadingManager, Matrix3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
/** What a file is, by its first bytes: names can be wrong, phones like to change them. */
export function kindOf(b) { const s = String.fromCharCode(...b.subarray(0, 24)); return s.startsWith('glTF') ? 'glb' : s.startsWith('Kaydara FBX Binary') || /^\s*; FBX/.test(s) ? 'fbx' : s.startsWith('TOYC') ? 'toycar' : s.startsWith('BLENDER') || (b[0] === 0x28 && b[1] === 0xb5 && b[2] === 0x2f && b[3] === 0xfd) ? 'blend' : /^\s*\{/.test(s) ? 'gltf' : 'other'; }
const oops = (m) => new Error(m), clamp = (v) => Math.min(1, Math.max(0, v));

/**
 * Reads a 3D model and hands over its triangles, in metres or whatever the file uses, with y up:
 * pieces [{ path: names from the top down, mat, P, N, UV, I }] and mats [{ name, c: linear colour, rough, metal, coat, alpha, emit, map: Blob }].
 */
export async function readModel(bytes) {
  const kind = kindOf(bytes), buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), man = new LoadingManager(); if (kind !== 'glb' && kind !== 'gltf' && kind !== 'fbx') throw oops(kind === 'blend' ? 'model-blend' : 'model-format');
  // pictures and data that lie next to the file cannot be reached from here; nothing is asked from the network
  man.setURLModifier((u) => (/^(blob|data):/.test(u) ? u : 'data:,')); let scene;
  try { if (kind === 'fbx') { let busy = false; man.onStart = () => (busy = true); const done = new Promise((ok) => (man.onLoad = ok)), { FBXLoader } = await import('three/addons/loaders/FBXLoader.js'); scene = new FBXLoader(man).parse(buf, ''); scene.scale.multiplyScalar((scene.userData.unitScaleFactor ?? 1) / 100); if (busy) await Promise.race([done, new Promise((ok) => setTimeout(ok, 8000))]); } else scene = (await new GLTFLoader(man).parseAsync(buf, '')).scene; } catch (e) { throw oops(/draco|ktx|meshopt/i.test(e.message) ? 'model-packed' : 'model-broken'); }
  // Blender writes the colours of an FBX file as they are, the loader takes them for screen colours
  const plain = kind === 'fbx' && new TextDecoder('latin1').decode(bytes.subarray(0, 4000)).includes('Blender'); scene.updateMatrixWorld(true); const pieces = [], mats = [], known = new Map(), v = new Vector3(), nm = new Matrix3();
  const matOf = (m) => { if (!known.has(m)) { known.set(m, mats.length); mats.push(describe(m, plain)); } return known.get(m); };
  scene.traverseVisible((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position) return; const g = o.geometry, M = o.matrixWorld, flip = M.determinant() < 0; if (!g.attributes.normal) g.computeVertexNormals(); const { position: p, normal: n, uv } = g.attributes, c = p.count, P = new Float32Array(c * 3), N = new Float32Array(c * 3); nm.getNormalMatrix(M);
    for (let i = 0; i < c; i++) { v.fromBufferAttribute(p, i).applyMatrix4(M).toArray(P, i * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(N, i * 3); }
    const path = []; for (let q = o; q && q !== scene; q = q.parent) if (q.name) path.unshift(q.name); const all = g.index ? g.index.count : c, at = (i) => (g.index ? g.index.getX(i) : i), many = Array.isArray(o.material), parts = many && g.groups.length ? g.groups : [{ start: 0, count: all, materialIndex: 0 }];
    for (const q of parts) { const m = many ? o.material[q.materialIndex ?? 0] ?? o.material[0] : o.material, end = Math.min(all, q.start + q.count), I = new Uint32Array(Math.max(0, Math.floor((end - q.start) / 3) * 3)); for (let i = 0; i < I.length; i += 3) { I[i] = at(q.start + i); I[i + 1] = at(q.start + i + (flip ? 2 : 1)); I[i + 2] = at(q.start + i + (flip ? 1 : 2)); } if (!I.length) continue; let UV = null; if (uv && m.map) { m.map.updateMatrix(); UV = new Float32Array(c * 2); const e = m.map.matrix.elements, up = m.map.flipY; for (let i = 0; i < c; i++) { const x = uv.getX(i), y = uv.getY(i); UV[i * 2] = e[0] * x + e[3] * y + e[6]; UV[i * 2 + 1] = e[1] * x + e[4] * y + e[7]; if (up) UV[i * 2 + 1] = 1 - UV[i * 2 + 1]; } } pieces.push({ path, mat: matOf(m), P, N, UV, I }); }
  });
  if (!pieces.length) throw oops('model-empty'); for (const m of mats) { m.map = m.tex ? await picture(m.tex) : null; delete m.tex; } scene.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); return { kind, pieces, mats };
}
/** Older kinds of material (from FBX) know shininess instead of roughness, and only their name tells what is metal. */
function describe(m, plain) {
  const old = !m.isMeshStandardMaterial, name = m.name ?? '', shiny = /chrom|metal|steel|alu|silver/i.test(name), c = m.color ? (plain ? m.color.clone().convertLinearToSRGB() : m.color).toArray() : [0.6, 0.6, 0.6], e = m.emissive ? Math.max(...m.emissive.toArray()) * (m.emissiveIntensity ?? 1) : 0;
  return { name, c, rough: old ? clamp(1 - Math.sqrt(clamp((m.shininess ?? 20) / 100))) : m.roughness, metal: old ? (shiny ? 1 : m.reflectivity < 1 ? clamp(m.reflectivity) : 0) : m.metalness, coat: m.clearcoat ?? 0, alpha: Math.min(m.opacity ?? 1, 1 - (m.transmission ?? 0) * 0.5), emit: e, glow: e ? m.emissive.toArray() : null, tex: m.map ?? null };
}
/** A picture of the model as a file of its own, not larger than a phone can bear. */
async function picture(t, most = 2048) { const i = t.image, w = i?.width, h = i?.height; if (!w || !h || typeof document === 'undefined') return null; const k = Math.min(1, most / Math.max(w, h)), c = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) }); try { c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return await new Promise((ok) => c.toBlob(ok, 'image/webp', 0.92)); } catch { return null; } }
