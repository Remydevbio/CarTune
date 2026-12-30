"""Cuts the one-piece body of a car into panels that CarTune can bend, hang loose and lose in a crash.

Works in metres on the finished body (mirror, subsurf, cut-outs and edge split applied), +Y forward, +X right, +Z up.
Call cut_all_panels(body) after the body is done and before the exports.
"""
import bmesh
import bpy
from mathutils import Vector


def cut_panel(body, name, outline, view, where, gap=0.004, thick=0.0):
    """Moves the faces inside `outline` from `body` into a new object `name` and returns it.

    outline: corners of a CONVEX shape in metres: (y, z) pairs for view 'SIDE', (x, y) pairs for view 'TOP',
             (y, z) pairs for view 'END' (a slice through nose or tail, both sides at once).
    where:   function(centre, normal) -> bool that says which faces may belong to the panel at all,
             e.g. lambda c, n: c.x > 0 and n.x > 0.2 for the right side.
    """
    flat = (lambda v: (v.x, v.y)) if view == 'TOP' else (lambda v: (v.y, v.z))
    space = (lambda a, b: Vector((a, b, 0))) if view == 'TOP' else (lambda a, b: Vector((0, a, b)))
    mid = (sum(p[0] for p in outline) / len(outline), sum(p[1] for p in outline) / len(outline))
    bm = bmesh.new()
    bm.from_mesh(body.data)
    mark = bm.faces.layers.int.new('panel')                 # before any face is kept in a list: a new layer makes old references void
    bm.normal_update()
    faces = [f for f in bm.faces if where(f.calc_center_median(), f.normal)]
    for (a, b), (c, d) in zip(outline, outline[1:] + outline[:1]):
        n = (d - b, a - c)                                  # across the edge, turned to point outwards
        if n[0] * (mid[0] - a) + n[1] * (mid[1] - b) > 0:
            n = (-n[0], -n[1])
        geom = list({v for f in faces for v in f.verts}) + list({e for f in faces for e in f.edges}) + faces
        cut = bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=space(a, b), plane_no=space(*n))['geom']
        faces = [g for g in cut if isinstance(g, bmesh.types.BMFace) and g.is_valid]
        inside = lambda f: (lambda p: (p[0] - a) * n[0] + (p[1] - b) * n[1] < 0)(flat(f.calc_center_median()))
        faces = [f for f in faces if inside(f)]
    if not faces:
        bm.free()
        raise ValueError(f'{name}: no faces inside the outline')
    # the shut line: a thin ring round the panel is thrown away
    ring = bmesh.ops.inset_region(bm, faces=faces, thickness=gap, use_boundary=True, use_even_offset=False)['faces']
    bmesh.ops.delete(bm, geom=ring, context='FACES')
    faces = [f for f in faces if f.is_valid]
    for f in faces:
        f[mark] = 1
    part = bm.copy()
    layer = part.faces.layers.int['panel']
    bmesh.ops.delete(part, geom=[f for f in part.faces if not f[layer]], context='FACES')
    bmesh.ops.delete(bm, geom=faces, context='FACES')
    bm.faces.layers.int.remove(mark)
    part.faces.layers.int.remove(layer)
    bm.to_mesh(body.data)
    bm.free()
    mesh = bpy.data.meshes.new(name)
    part.to_mesh(mesh)
    part.free()
    for m in body.data.materials:
        mesh.materials.append(m)
    obj = bpy.data.objects.new(name, mesh)
    obj.matrix_world = body.matrix_world
    body.users_collection[0].objects.link(obj)
    # only for close-up renders: the game needs no thickness, and it doubles the triangles
    if not thick:
        return obj
    solid = obj.modifiers.new('Thickness', 'SOLIDIFY')
    solid.thickness, solid.offset = thick, -1
    with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj]):
        bpy.ops.object.modifier_apply(modifier=solid.name)
    return obj


def cut_all_panels(body, front_axle, rear_axle, wheel_front, wheel_rear, cowl, deck, sill=0.30, waist=0.90,
                   nose_line=0.62, tail_line=0.72, hood_half=0.52, deck_half=0.50, door=None):
    """Hood, trunk lid, two doors and both bumpers from a few measures in metres, all read off the car.

    front_axle / rear_axle: Y of the axles; wheel_*: tyre radii; cowl: Y of the foot of the windscreen;
    deck: Y where the trunk lid starts behind the rear window (None: no trunk lid); waist: height of the door's
    upper edge, below the side window; nose_line / tail_line: upper edge of the bumpers, below the lamps.
    """
    ys = [(body.matrix_world @ v.co).y for v in body.data.vertices]
    nose, tail = max(ys), min(ys)
    y0, y1 = door or (rear_axle + wheel_rear + 0.18, front_axle - wheel_front - 0.14)
    up, k = lambda c, n: n.z > 0.35, 0.05
    parts = [cut_panel(body, 'Hood', [(-hood_half, cowl + k), (hood_half, cowl + k), (hood_half * 0.86, nose - 0.24), (-hood_half * 0.86, nose - 0.24)], 'TOP', up)]
    if deck is not None:
        parts.append(cut_panel(body, 'Trunk', [(-deck_half * 0.9, tail + 0.10), (deck_half * 0.9, tail + 0.10), (deck_half, deck), (-deck_half, deck)], 'TOP', up))
    shape = [(y0 + 0.05, sill), (y1 - 0.02, sill), (y1, waist - 0.06), (y1 - 0.06, waist), (y0 + 0.02, waist), (y0, waist - 0.1)]
    parts.append(cut_panel(body, 'Door_R', shape, 'SIDE', lambda c, n: c.x > 0 and n.x > 0.15))
    parts.append(cut_panel(body, 'Door_L', shape, 'SIDE', lambda c, n: c.x < 0 and n.x < -0.15))
    f, r = front_axle + wheel_front + 0.05, rear_axle - wheel_rear - 0.05
    parts.append(cut_panel(body, 'Bumper_Front', [(f, -1), (nose + 1, -1), (nose + 1, nose_line), (f, nose_line)], 'END', lambda c, n: c.y > f - 0.3))
    parts.append(cut_panel(body, 'Bumper_Rear', [(r, -1), (tail - 1, -1), (tail - 1, tail_line), (r, tail_line)], 'END', lambda c, n: c.y < r + 0.3))
    return parts
