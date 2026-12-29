"""Repairs the spruce sheet: six good photographed sides get a pointed top (the scan pictures were cut off), two double-exposed ones are replaced by mirrored sides.
python spruce_far.py <old tree_spruce_i.webp> <new>"""
import sys
import numpy as np
from PIL import Image

a = np.asarray(Image.open(sys.argv[1]).convert('RGBA')).copy(); cells = [a[:, i * 256:(i + 1) * 256].copy() for i in range(8)]; rnd = np.random.default_rng(3)
cells[2] = cells[4][:, ::-1].copy(); cells[6] = cells[0][:, ::-1].copy(); out = []
for c in cells:
    al = c[..., 3].astype(np.float32); trunk = np.argmax(al[380:470].mean(0)); top = np.where(al[:40].sum(0) > 900)[0]; mid = trunk * .5 + top.mean() * .5
    jag = np.repeat(rnd.uniform(-1, 1, (32, 2)), 4, 0) # little steps like twigs
    for y in range(110):
        h = (y + 4) / 114; half = 4 + 62 * h ** .85
        for side in (0, 1):
            e = half * (1 + .28 * jag[y, side]); x = np.arange(256); d = (mid - x) if side == 0 else (x - mid); al[y] *= np.where(d > 0, np.clip((e - d) / 1.5 + .5, 0, 1), 1)
    al[0] = 0; c[..., 3] = al.astype(np.uint8); out.append(c)
Image.fromarray(np.concatenate(out, 1)).save(sys.argv[2], quality=88, method=6, exact=True)
