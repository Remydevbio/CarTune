"""Eight pictures of a tree -> one sheet (2048 x 512, one row). python pack_trees.py <in> <out> spruce fir cypress"""
import sys
import numpy as np
from PIL import Image

src, out, *keys = sys.argv[1:]
for k in keys:
    sheet = Image.new('RGBA', (2048, 512))
    for i in range(8):
        a = np.asarray(Image.open(f'{src}/{k}_{i}.png').convert('RGBA'), np.float32) / 255; p = a.copy(); p[..., :3] *= a[..., 3:]
        s = np.stack([np.asarray(Image.fromarray(p[..., c]).resize((256, 512), Image.Resampling.BOX)) for c in range(4)], -1)
        al = s[..., 3].copy(); col = s[..., :3].copy(); w = al.copy()
        for r in (1, 2, 4, 8, 16, 32): # colour runs out under the see-through part, so smaller copies get no dark rims
            c2, w2 = col.copy(), w.copy()
            for ax in (0, 1):
                for d in (-r, r): c2 += np.roll(col, d, ax) * .25; w2 += np.roll(w, d, ax) * .25
            thin = w < .5; col[thin], w[thin] = c2[thin], w2[thin]
        rgb = col / np.maximum(w, 1e-4)[..., None]; rgb[w < 1e-4] = rgb[al > .5].mean(0); al = np.clip(al * 1.35, 0, 1); al[:1] = al[:, :1] = al[:, -1:] = 0
        sheet.paste(Image.fromarray((np.clip(np.dstack([rgb, al]), 0, 1) * 255).astype(np.uint8)), (i * 256, 0))
    sheet.save(f'{out}/tree_{k}_i.webp', quality=88, method=6, exact=True); q = np.asarray(sheet) / 255.; print(k, 'mean light', round(float(((q[..., :3][q[..., 3] > .5] ** 2.2) @ [.3, .6, .1]).mean()), 4))
