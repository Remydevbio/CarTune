"""
Breakable parts for a finished car model, so that a game (CarTune) can bend them, hang them loose and tear them off.

Copy next to build_car.py. Works in metres on finished objects: +X right, +Y forward, +Z up.
Order: body done (mirror, subsurf, booleans, edge split applied) -> cut_all_panels -> cut_lamp -> add_crash_beams
-> exports -> studio renders -> render_exploded_view.
"""

import os
import re

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree


# ---------------------------------------------------------------- cutting

VIEWS = {   # name: (3D point -> 2D point of the outline, 2D -> 3D)
    'SIDE': (lambda v: (v.y, v.z), lambda a, b: Vector((0, a, b))),
    'END': (lambda v: (v.y, v.z), lambda a, b: Vector((0, a, b))),
    'TOP': (lambda v: (v.x, v.y), lambda a, b: Vector((a, b, 0))),
    'FRONT': (lambda v: (v.x, v.z), lambda a, b: Vector((a, 0, b))),
}


def cut_panel(body, name, outline, view, where, gap=0.004, mat=None):
    """Moves the faces of `body` inside `outline` into a new object `name` and returns it.

    outline: corners of a CONVEX shape in metres: (y, z) for 'SIDE' and 'END' (a slice through nose or tail, both sides
             at once), (x, y) for 'TOP', (x, z) for 'FRONT' (lamps, seen from the front or the rear).
    where:   function(centre, normal) -> bool: which faces may belong to the panel at all,
             e.g. lambda c, n: c.x > 0 and n.x > 0.15 for the right side.
    gap:     width of the shut line. mat: another material for the panel (lamps); None keeps that of the body.
    """
    flat, space = VIEWS[view]
    mid = (sum(p[0] for p in outline) / len(outline), sum(p[1] for p in outline) / len(outline))
    bm = bmesh.new()
    bm.from_mesh(body.data)
    mark = bm.faces.layers.int.new('panel')     # before any face is kept in a list: a new layer makes old references void
    bm.normal_update()
    faces = [f for f in bm.faces if where(f.calc_center_median(), f.normal)]
    for (a, b), (c, d) in zip(outline, outline[1:] + outline[:1]):
        n = (d - b, a - c)                      # across the edge, turned to point outwards
        if n[0] * (mid[0] - a) + n[1] * (mid[1] - b) > 0:
            n = (-n[0], -n[1])
        geom = list({v for f in faces for v in f.verts}) + list({e for f in faces for e in f.edges}) + faces
        cut = bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=space(a, b), plane_no=space(*n))['geom']
        found = []
        for f in cut:
            if isinstance(f, bmesh.types.BMFace) and f.is_valid:
                p = flat(f.calc_center_median())
                if (p[0] - a) * n[0] + (p[1] - b) * n[1] < 0:
                    found.append(f)
        faces = found
    if not faces:
        bm.free()
        raise ValueError(f'{name}: no faces of {body.name} inside this outline')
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
    obj = _object(name, part, body, [mat] if mat else body.data.materials)
    if mat:
        for p in obj.data.polygons:
            p.material_index = 0
    return obj


def cut_all_panels(body, front_axle, rear_axle, wheel_front, wheel_rear, cowl, deck, sill=0.30, waist=0.90,
                   nose_line=0.62, tail_line=0.72, hood_half=0.52, deck_half=0.50, door=None, rear_door=None, fenders=True, quarters=False):
    """Hood, trunk lid, two doors, both bumpers and the front fenders from a few measures in metres. Returns {name: object}.

    front_axle / rear_axle: Y of the axles. wheel_front / wheel_rear: tyre radii. cowl: Y of the foot of the windscreen.
    deck: Y where the trunk lid begins behind the rear window (None: no trunk lid, e.g. a fastback without one).
    sill / waist: lower and upper edge of the doors (waist: just below the side window).
    nose_line / tail_line: upper edges of the bumpers, just below the lamps.
    hood_half / deck_half: half widths of hood and trunk lid.
    door: (y_rear, y_front) if the doors are not simply the space between the wheels.
    rear_door: (y_rear, y_front) of the rear pair of a car with four doors; give `door` for the front pair then. Names: Door_FL, Door_RL ...
    quarters: also cut the rear side panels. Real cars show no shut line there, so only for bolted-on wide wings.
    """
    ys = [(body.matrix_world @ v.co).y for v in body.data.vertices]
    nose, tail = max(ys), min(ys)
    y0, y1 = door or (rear_axle + wheel_rear + 0.18, front_axle - wheel_front - 0.14)
    f, r = front_axle + wheel_front + 0.05, rear_axle - wheel_rear - 0.05
    up, k, out = (lambda c, n: n.z > 0.35), 0.05, {}

    def cut(name, outline, view, where):
        out[name] = cut_panel(body, name, outline, view, where)

    cut('Hood', [(-hood_half, cowl + k), (hood_half, cowl + k), (hood_half * 0.86, nose - 0.24), (-hood_half * 0.86, nose - 0.24)], 'TOP', up)
    if deck is not None:
        cut('Trunk', [(-deck_half * 0.9, tail + 0.10), (deck_half * 0.9, tail + 0.10), (deck_half, deck), (-deck_half, deck)], 'TOP', up)
    sides = (('R', lambda c, n: c.x > 0 and n.x > 0.15), ('L', lambda c, n: c.x < 0 and n.x < -0.15))
    for (a, b), row in zip([(y0, y1)] + ([rear_door] if rear_door else []), 'FR'):
        leaf = [(a + 0.05, sill), (b - 0.02, sill), (b, waist - 0.06), (b - 0.06, waist), (a + 0.02, waist), (a, waist - 0.1)]
        for s, where in sides:
            cut(f'Door_{row if rear_door else ""}{s}', leaf, 'SIDE', where)
    back = (rear_door or (y0, y1))[0]
    cut('Bumper_Front', [(f, -1), (nose + 1, -1), (nose + 1, nose_line), (f, nose_line)], 'END', lambda c, n: c.y > f - 0.3)
    cut('Bumper_Rear', [(r, -1), (tail - 1, -1), (tail - 1, tail_line), (r, tail_line)], 'END', lambda c, n: c.y < r + 0.3)
    for s, where in sides:
        if fenders:
            cut(f'Fender_F{s}', [(y1 + 0.004, sill), (f, sill), (f, waist - 0.03), (y1 + 0.004, waist - 0.03)], 'SIDE', where)
        if quarters:
            cut(f'Fender_R{s}', [(back - 0.004, sill), (r, sill), (r, waist - 0.03), (back - 0.004, waist - 0.03)], 'SIDE', where)
    return out


def cut_lamp(body, name, outline, depth=0.05, reach=0.35):
    """Makes a lamp lens out of the skin of `body` (or of a bumper or fender), with a dark housing behind it.

    name: 'Headlight_L', 'Headlight_R', 'Taillight_L' or 'Taillight_R'. outline: convex, (x, z) seen from the front; x < 0 is left.
    reach: how far the lens may wrap round the corner, from its foremost point. Faces further along the car keep their place.
    """
    rear = name.startswith('Tail')
    mat = _material('Mat_Taillight', (0.45, 0.004, 0.004), 0.0, 0.12, 1.0) if rear else _material('Mat_Headlight', (0.82, 0.86, 0.9), 0.1, 0.06, 1.0)
    way = -1 if rear else 1
    xs, zs = [p[0] for p in outline], [p[1] for p in outline]
    skin = [p.center.y * way for p in body.data.polygons if p.normal.y * way > 0.1 and min(xs) < p.center.x < max(xs) and min(zs) < p.center.z < max(zs)]
    if not skin:
        raise ValueError(f'{name}: {body.name} has no skin facing the {"rear" if rear else "front"} at this place')
    edge = max(skin) - reach
    lens = cut_panel(body, name, outline, 'FRONT', lambda c, n: c.y * way > edge and n.y * way > 0.1, mat=mat)
    # not called "Headlight ...": whatever has that word in its own name lights up in the game
    _skin_behind(lens, f'Housing_{"R" if rear else "F"}{name[-1]}', lambda v: Vector((0, depth if rear else -depth, 0)))
    return lens


# ---------------------------------------------------------------- behind the panels

def add_crash_beams(front=None, rear=None):
    """What is seen when a bumper is gone: a dark wall, a metal beam that follows the bumper, and a radiator in front."""
    made = []
    for bumper, end, way in ((front, 'Front', 1), (rear, 'Rear', -1)):
        if bumper is None:
            continue
        tag = f'Behind_Bumper_{end}'
        lo, hi = _bounds(bumper)
        made.append(_skin_behind(bumper, f'{tag}_Wall', lambda v: Vector((-v.x * 0.10, -way * 0.17, 0))))
        bm = bmesh.new()
        bm.from_mesh(bumper.data)
        tree = BVHTree.FromBMesh(bm)
        bm.free()
        z, half, line = lo.z + (hi.z - lo.z) * 0.6, min(-lo.x, hi.x) * 0.78, []
        for i in range(13):
            x = half * (i / 6 - 1)
            hits = [h[0].y for dz in (0, 0.05, -0.05, 0.1, -0.1) for h in [tree.ray_cast(Vector((x, way * 20, z + dz)), Vector((0, -way, 0)))] if h[0]]
            if hits:                            # over an intake there is no skin: the beam goes straight on
                line.append((x, (min(hits) if way > 0 else max(hits)) - way * 0.10))
        if len(line) < 2:
            continue
        bm = bmesh.new()
        rings = [[bm.verts.new((x, y + dy, z + dz)) for dy, dz in ((-0.025, -0.045), (0.025, -0.045), (0.025, 0.045), (-0.025, 0.045))] for x, y in line]
        for a, b in zip(rings, rings[1:]):
            for i in range(4):
                bm.faces.new((a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i]))
        bm.faces.new(rings[0])
        bm.faces.new(rings[-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        made.append(_object(f'{tag}_Beam', bm, bumper, [_material('Mat_Beam_Metal', (0.42, 0.43, 0.45), 0.9, 0.38)]))
        if way > 0:
            bm = bmesh.new()
            y, w, z0, z1 = min(p[1] for p in line) - 0.02, half * 0.62, lo.z + 0.05, hi.z - 0.03
            for i in range(9):                  # slats
                at = z0 + (z1 - z0) * (i + 0.5) / 9
                cube = bmesh.ops.create_cube(bm, size=1.0)['verts']
                bmesh.ops.scale(bm, vec=(w * 2, 0.02, (z1 - z0) / 9 * 0.55), verts=cube)
                bmesh.ops.translate(bm, vec=(0, y, at), verts=cube)
            made.append(_object(f'{tag}_Radiator', bm, bumper, [_material('Mat_Radiator', (0.09, 0.095, 0.1), 0.6, 0.5)]))
    return made


def _skin_behind(panel, name, shift):
    """A dark copy of a panel, moved inwards by shift(vertex), with a rim out to the edge of the opening."""
    bm = bmesh.new()
    bm.from_mesh(panel.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-4)     # edge split has opened every sharp edge
    border = [e for e in bm.edges if len(e.link_faces) == 1]
    new = bmesh.ops.extrude_edge_only(bm, edges=border)['geom']
    rim = {v for v in new if isinstance(v, bmesh.types.BMVert)}
    for v in bm.verts:
        if v not in rim:
            v.co += shift(v.co)
    return _object(name, bm, panel, [_material('Mat_Behind_Panel', (0.012, 0.012, 0.013), 0.0, 0.85)])


# ---------------------------------------------------------------- looking at it

SHOW = [(re.compile(w), way) for w, way in (      # the first word that fits counts, as in the game
    ('mirror', 'side'), ('hood|bonnet', 'up'), ('trunk|boot|tailgate|hatch|decklid', 'up'), ('door', 'side'), ('bumper|fascia', 'end'),
    ('fender|quarterpanel', 'side'), ('diffuser|splitter|lip|canard', 'end'), ('spoiler|wing|ducktail', 'up'), ('skirt', 'side'),
    ('bullbar|pushbar', 'end'), ('roofrack|rack|lightbar|scoop|blower', 'up'), ('exhaust|tailpipe|muffler', 'side'), ('headlight|taillight', 'end'))]
STAY = re.compile('wheel|under|inner|behind|bay|interior|seat|dash|steering|console|liner|well|axle|studio|light_|camera')


def render_exploded_view(output_dir, name='07_parts', move=0.55):
    """Renders the car with every breakable part pulled away. Call after the studio renders: it uses their camera and light."""
    low = lambda o: re.sub(r'([a-z])([A-Z])', r'\1_\2', o.name).lower()
    back, moved = {}, set()
    for o in sorted(bpy.data.objects, key=lambda o: len(_line(o))):
        if o.type not in {'MESH', 'EMPTY'} or STAY.search(low(o)) or any(p in moved for p in _line(o)):
            continue
        way = next((d for w, d in SHOW if w.search(low(o))), None)
        if not way:
            continue
        lo, hi = _bounds(o)
        c = (lo + hi) / 2
        by = {'up': Vector((0, 0, move)), 'side': Vector((move if c.x > 0 else -move, 0, 0)), 'end': Vector((0, move if c.y > 0 else -move, 0))}[way]
        back[o] = o.location.copy()
        o.location += by * (0.6 if re.search('fender|light', low(o)) else 1.0)
        moved.add(o)
    scene, cam = bpy.context.scene, bpy.context.scene.camera
    for tag, loc in (('front', (4.9, 6.4, 3.0)), ('rear', (-4.9, -6.4, 3.0))):
        cam.data.lens = 46.0
        cam.location = loc
        cam.rotation_euler = (Vector((0, 0, 0.7)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = os.path.join(output_dir, f'{name}_{tag}.png')
        bpy.ops.render.render(write_still=True)
    for o, loc in back.items():
        o.location = loc
    return sorted(o.name for o in moved)


# ---------------------------------------------------------------- helpers

def _line(o):
    out = []
    while o.parent:
        o = o.parent
        out.append(o)
    return out


def _bounds(o):
    pts = [q.matrix_world @ Vector(c) for q in [o, *o.children_recursive] if q.type == 'MESH' for c in q.bound_box] or [o.matrix_world.translation]
    return Vector([min(p[i] for p in pts) for i in range(3)]), Vector([max(p[i] for p in pts) for i in range(3)])


def _material(name, color, metallic, roughness, coat=0.0):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name)
        if not mat.use_nodes:
            mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get('Principled BSDF')
        for key, value in (('Base Color', (*color, 1.0)), ('Metallic', metallic), ('Roughness', roughness), ('Coat Weight', coat)):
            bsdf.inputs[key].default_value = value
    return mat


def _object(name, bm, like, materials):
    """A new object beside `like`: same place, same collection, smooth shading. Uses up `bm`."""
    old = bpy.data.objects.get(name)
    if old is not None:
        raise ValueError(f'{name} exists already: Blender would call the new one {name}.001')
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for m in materials:
        mesh.materials.append(m)
    obj = bpy.data.objects.new(name, mesh)
    obj.matrix_world = like.matrix_world
    (like.users_collection[0] if like.users_collection else bpy.context.scene.collection).objects.link(obj)
    return obj
