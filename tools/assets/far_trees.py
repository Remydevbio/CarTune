"""Pictures of the conifers for the distance: eight sides of the game's own light meshes, so near and far look alike.
blender -b --factory-startup -Y -P tools/assets/far_trees.py -- <assets folder> <out folder> spruce fir cypress"""
import bpy, sys, math, os
from mathutils import Matrix, Vector

base, out, *keys = sys.argv[sys.argv.index('--') + 1:]
W, H = 384, 768
for key in keys:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{base}/models/tree_{key}.glb')
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 12; s.cycles.use_denoising = False; s.cycles.transparent_max_bounces = 32; s.cycles.max_bounces = 0
    s.render.film_transparent = True; s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.resolution_x, s.render.resolution_y = W, H
    lo, hi, rad = 1e9, -1e9, 0
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        leaf = 'leaves' in o.name or 'leaves' in o.data.name; tex = f'{base}/tex/tree_{key}_l.webp' if leaf else f"{base}/tex/tree_{'fir' if key == 'cypress' else key}_w.webp"
        for v in o.data.vertices: p = o.matrix_world @ v.co; lo = min(lo, p.z); hi = max(hi, p.z); rad = max(rad, math.hypot(p.x, p.y))
        m = bpy.data.materials.new(key + str(leaf)); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N, L = t.nodes.new, t.links.new
        img = N('ShaderNodeTexImage'); img.image = bpy.data.images.load(os.path.abspath(tex)); em = N('ShaderNodeEmission'); end = N('ShaderNodeOutputMaterial'); ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 8; ao.inputs['Distance'].default_value = 1.4
        k = N('ShaderNodeMath'); k.operation = 'MULTIPLY_ADD'; k.inputs[1].default_value = .8; k.inputs[2].default_value = .2; L(ao.outputs['AO'], k.inputs[0]); L(k.outputs[0], em.inputs[1]); L(img.outputs[0], em.inputs[0])
        if leaf:
            cut = N('ShaderNodeMath'); cut.operation = 'GREATER_THAN'; cut.inputs[1].default_value = .3; L(img.outputs[1], cut.inputs[0]); mix = N('ShaderNodeMixShader'); L(cut.outputs[0], mix.inputs[0]); L(N('ShaderNodeBsdfTransparent').outputs[0], mix.inputs[1]); L(em.outputs[0], mix.inputs[2]); L(mix.outputs[0], end.inputs[0])
        else: L(em.outputs[0], end.inputs[0])
        o.data.materials.clear(); o.data.materials.append(m)
    size = max((hi - 0) * 1.03, rad * 2 * 1.03 * H / W); cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam; cam.data.type = 'ORTHO'; cam.data.sensor_fit = 'VERTICAL'; cam.data.ortho_scale = size; cam.data.clip_end = 300
    for i in range(8):
        a = i / 8 * 2 * math.pi; z = Vector((math.sin(a), -math.cos(a), .06)).normalized(); x = Vector((0, 0, 1)).cross(z).normalized(); m = Matrix((x, z.cross(x), z)).transposed().to_4x4(); m.translation = Vector((0, 0, size * .49)) + z * 90; cam.matrix_world = m
        s.render.filepath = f'{out}/{key}_{i}.png'; bpy.ops.render.render(write_still=True)
    print('TREE', key, 'pic', [round(size * W / H, 3), round(size, 3)], 'height', round(hi, 3), 'radius', round(rad, 3), flush=True)
