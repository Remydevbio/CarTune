"""
Tells which parts of a finished .glb the game CarTune can damage, by the same rules as its importer.
Plain Python, no Blender:  python3 check_damage_parts.py car_model.glb
Ends with code 1 if something has to be corrected.
"""

import json
import re
import struct
import sys

WORDS = [('mirror', 'mirror mirrors'), ('hood', 'hood bonnet'), ('trunk', 'trunk trunklid boot bootlid tailgate hatch decklid'), ('door', 'door doors'),
         ('bumper', 'bumper bumpers fascia'), ('fender', 'fender fenders quarterpanel'), ('diffuser', 'diffuser'), ('splitter', 'splitter lip canard canards airdam'),
         ('wing', 'spoiler wing ducktail'), ('skirt', 'skirt skirts sideskirt sideskirts'), ('bullbar', 'bullbar pushbar'), ('roof load', 'roofrack rack lightbar'),
         ('scoop', 'scoop scoops blower'), ('exhaust', 'exhaust exhausts tailpipe tailpipes muffler'),
         ('lamp', 'headlight headlights headlamp headlamps taillight taillights taillamp taillamps')]
WORDS = [(k, set(w.split())) for k, w in WORDS]
BEHIND = set('under inner behind bay jamb'.split())
STAYS = set('interior seat seats dash dashboard steering console liner liners well wells backing axle axles'.split())
GLOW = set('headlight headlights headlamp headlamps taillight taillights taillamp taillamps brakelight brakelights'.split())
SIDED = {'mirror', 'door', 'fender', 'skirt', 'exhaust', 'lamp'}
ENDED = {'bumper', 'fender', 'lamp'}
WORD = {'hood': 'Hood', 'trunk': 'Trunk', 'door left': 'Door_L', 'door right': 'Door_R', 'bumper front': 'Bumper_Front', 'bumper rear': 'Bumper_Rear'}
MUST = ['hood', 'door left', 'door right', 'bumper front', 'bumper rear']
NICE = ['trunk', 'fender front left', 'fender front right', 'lamp front left', 'lamp front right', 'lamp rear left', 'lamp rear right']


def words(name):
    return [w for w in re.split(r'[^a-z]+', re.sub(r'([a-z])([A-Z])', r'\1 \2', name).lower()) if w]


def load(path):
    data = open(path, 'rb').read()
    if data[:4] != b'glTF':
        sys.exit('This is not a .glb file.')
    size = struct.unpack_from('<I', data, 12)[0]
    return json.loads(data[20:20 + size])


def matrix(n):
    if 'matrix' in n:
        m = n['matrix']
        return [[m[c * 4 + r] for c in range(4)] for r in range(3)]
    x, y, z, w = n.get('rotation', (0, 0, 0, 1))
    s, t = n.get('scale', (1, 1, 1)), n.get('translation', (0, 0, 0))
    r = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    return [[r[i][j] * s[j] for j in range(3)] + [t[i]] for i in range(3)]


def times(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(3)) + (a[i][3] if j == 3 else 0) for j in range(4)] for i in range(3)]


def pieces(g):
    """Every mesh of the file: names from the top down, box in Blender's axes (x right, y forward, z up), materials, triangles."""
    out = []

    def walk(i, m, path):
        n = g['nodes'][i]
        m, path = times(m, matrix(n)), path + [n.get('name', '')]
        if 'mesh' in n:
            pts, mats, tris = [], set(), 0
            for p in g['meshes'][n['mesh']]['primitives']:
                a = g['accessors'][p['attributes']['POSITION']]
                for c in range(8):
                    q = [a['max' if c >> k & 1 else 'min'][k] for k in range(3)]
                    v = [sum(m[r][k] * q[k] for k in range(3)) + m[r][3] for r in range(3)]
                    pts.append((v[0], -v[2], v[1]))
                if 'material' in p:
                    mats.add(p['material'])
                tris += g['accessors'][p['indices']]['count'] // 3 if 'indices' in p else a['count'] // 3
            out.append({'path': path, 'lo': [min(p[k] for p in pts) for k in range(3)], 'hi': [max(p[k] for p in pts) for k in range(3)], 'mats': mats, 'tris': tris})
        for c in n.get('children', []):
            walk(c, m, path)

    for r in g['scenes'][g.get('scene', 0)]['nodes']:
        walk(r, [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]], [])
    return out


def what(path):
    """The part a mesh belongs to, looking at its own name first and then at its parents; and whether it lies behind it."""
    for name in reversed(path):
        w = set(words(name))
        if w & STAYS:
            return None, False
        for k, l in WORDS:
            if w & l:
                return k, bool(w & BEHIND)
    return None, False


def main(path):
    g = load(path)
    todo, hints = [], []
    if set(g.get('extensionsRequired', [])) & {'KHR_draco_mesh_compression', 'EXT_meshopt_compression'}:
        sys.exit('The file is compressed, which the game cannot read. Export it with compression off.')
    P, mats = pieces(g), g.get('materials', [])
    wheels = {w: [p for p in P if any(f'wheel_{w}' in n.lower() for n in p['path'])] for w in ('fl', 'fr', 'rl', 'rr')}
    for w, l in wheels.items():
        if not l:
            todo.append(f'Wheel_{w.upper()} is missing.')
    spin = [p for l in wheels.values() for p in l]
    body = [p for p in P if p not in spin]
    if not body:
        sys.exit('There is no body in this file.')
    mid = lambda p, k: (p['lo'][k] + p['hi'][k]) / 2
    if wheels['fl'] and wheels['rr'] and not (mid(wheels['fl'][0], 0) < mid(wheels['rr'][0], 0) and mid(wheels['fl'][0], 1) > mid(wheels['rr'][0], 1)):
        todo.append('Wheel_FL is not at the front left: the car must point to +Y with +X on its right.')
    lo, hi = [min(p['lo'][k] for p in P) for k in range(3)], [max(p['hi'][k] for p in P) for k in range(3)]
    long, wide = hi[1] - lo[1], hi[0] - lo[0]
    cx, cy = (lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2
    if spin:
        cy = (max(p['hi'][1] for p in spin) + min(p['lo'][1] for p in spin)) / 2
    found, behind = {}, {}
    for p in body:
        k, hidden = what(p['path'])
        if not k:
            continue
        name = p['path'][-1]
        if p['hi'][1] - p['lo'][1] > long * 0.7 and k not in ('skirt', 'exhaust'):
            todo.append(f'{name} is longer than 70 % of the car, so it cannot come off as "{k}". Cut it up or name it differently.')
            continue
        end = 'front' if mid(p, 1) > cy else 'rear'
        both = k in SIDED and p['lo'][0] < cx - 0.1 * wide and p['hi'][0] > cx + 0.1 * wide
        if (k, end) in (('splitter', 'rear'), ('wing', 'front')):
            hints.append(f'{name}: the game takes this for a {"wing" if k == "splitter" else "front lip"}, because of where it is.')
        for side in (('left', 'right') if both else ('left' if mid(p, 0) < cx else 'right',)):
            key = ' '.join([k] + ([end] if k in ENDED else []) + ([side] if k in SIDED else []))
            (behind if hidden else found).setdefault(key, []).append(p)
    print(f'{path}: {long:.2f} m long, {sum(p["tris"] for p in P)} triangles, {len(P)} objects\n\nParts that can come off:')
    for k in sorted(found):
        l = sorted(found[k], key=lambda p: -p['tris'])
        size = [max(p['hi'][i] for p in l) - min(p['lo'][i] for p in l) for i in range(3)]
        print(f'  {k:20} {size[0]:.2f} x {size[1]:.2f} x {size[2]:.2f} m   {", ".join(p["path"][-1] for p in l[:4])}{" ..." if len(l) > 4 else ""}')
        if k.startswith('lamp') and size[1] > 0.6:
            todo.append(f'{k} reaches {size[1]:.2f} m along the car: its outline has caught other parts of the body.')
        if max(size) < 0.04:
            todo.append(f'{k} is only {max(size) * 100:.0f} cm large.')
    print('Modelled behind a panel:', ', '.join(sorted(behind)) or 'nothing (the game puts a dark surface there)')
    for k in MUST:
        if k not in found:
            todo.append(f'No {k}: the car has no such part to lose.')
    for k in NICE:
        if k not in found:
            hints.append(f'No {k}. Fine if the real car has none or shows none.')
    for k in found:
        if ' left' in k and k.replace(' left', ' right') in found:
            a, b = (sum(p['hi'][1] - p['lo'][1] for p in found[x]) for x in (k, k.replace(' left', ' right')))
            if abs(a - b) > 0.1 * max(a, b):
                hints.append(f'{k} and its right one differ in length.')
    # small things that sit on a panel but do not say so would hang in the air when it is gone
    for p in body:
        if what(p['path'])[0] or set(words(p['path'][-1])) & (STAYS | {'glass', 'window', 'windshield'}) or max(p['hi'][k] - p['lo'][k] for k in range(3)) > 0.4:
            continue
        for k, axis, way in (('hood', 2, 1), ('trunk', 2, 1), ('door left', 0, -1), ('door right', 0, 1), ('bumper front', 1, 1), ('bumper rear', 1, -1)):
            for q in found.get(k, [])[:]:
                rest = [i for i in range(3) if i != axis]
                if all(q['lo'][i] < mid(p, i) < q['hi'][i] for i in rest) and (p['hi'][axis] > q['lo'][axis] if way > 0 else p['lo'][axis] < q['hi'][axis]) and q['tris'] > p['tris'] / 4:
                    hints.append(f'{p["path"][-1]} is at the {k}. Does it go with this panel? Then put the word into its name ({WORD[k]}_...), or it stays behind in the air. Does it lie behind? Then {"Behind" if "bumper" in k else "Under" if k in ("hood", "trunk") else "Inner"}_{WORD[k]}_...')
    names = {i: set(words(m.get('name', ''))) for i, m in enumerate(mats)}
    used = {i for p in body for i in p['mats']}
    clear = {i for i in used if mats[i].get('pbrMetallicRoughness', {}).get('baseColorFactor', (1, 1, 1, 1))[3] < 0.93 or names[i] & {'glass', 'window', 'windshield'}}
    if not clear:
        todo.append('No glass: windows need a material with "Glass" in its name, so that they can crack.')
    if not any(names[i] & {'body', 'paint'} for i in used):
        todo.append('No paint: the main colour needs "Body" or "Paint" in the name of its material.')
    lit = {i for i in used if names[i] & GLOW}
    if not any(names[i] & {'headlight', 'headlights', 'headlamp', 'headlamps'} for i in lit):
        hints.append('No material called Headlight: the game puts a plain light at each front corner.')
    for p in body:
        if set(words(p['path'][-1])) & GLOW and not p['mats'] & lit:
            todo.append(f'{p["path"][-1]} would light up as a whole because of its name. Give a rim or housing another name and make it a child of the lamp.')
    for h in dict.fromkeys(hints):
        print('  note:', h)
    print('\n' + ('To correct:\n  ' + '\n  '.join(dict.fromkeys(todo)) if todo else 'Everything needed for damage is there.'))
    return 1 if todo else 0


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    sys.exit(main(sys.argv[1]))
