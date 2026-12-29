"""Rebuilds public/assets/models/tree_fir.glb from Poly Haven's "Fir Sapling Medium" (CC0), with its texture coordinates.
blender -b --factory-startup -Y -P tools/assets/fir.py -- <fir_sapling_medium_1k.blend> <out.glb>
The scan stores UVMap as three numbers per corner; exporters only take two, so it is copied into a real UV layer first."""
import bpy, sys
import numpy as np
from mathutils import Matrix

src, out = sys.argv[-2:]
bpy.ops.wm.open_mainfile(filepath=src, use_scripts=False)
me = bpy.data.objects['fir_sapling_medium_b_LOD2'].data.copy()
uv = np.empty(len(me.loops) * 3, np.float32); me.attributes['UVMap'].data.foreach_get('vector', uv); uv = uv.reshape(-1, 3)[:, :2]
me.attributes.remove(me.attributes['UVMap']); me.uv_layers.new(name='UVMap').uv.foreach_set('vector', uv.ravel().copy())
co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); low = co[:, 2].min(); b = co[co[:, 2] < low + .3][:, :2].mean(0)
me.transform(Matrix.Translation((-b[0], -b[1], -low)))
leaf = np.array(['twigs' in me.materials[p.material_index].name for p in me.polygons])
import bmesh
parts = []
for name, keep in (('fir_leaves', leaf), ('fir_wood', ~leaf)):
    m = me.copy(); bm = bmesh.new(); bm.from_mesh(m); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep[f.index]], context='FACES'); bm.to_mesh(m); bm.free(); m.materials.clear()
    o = bpy.data.objects.new(name, m); m.name = name; bpy.context.scene.collection.objects.link(o); parts.append(o)
bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_materials='NONE', export_normals=True, export_texcoords=True, export_yup=True, export_animations=False)
print('PARTS', [(o.name, len(o.data.vertices), len(o.data.polygons)) for o in parts], 'uv', uv.min(0), uv.max(0))
