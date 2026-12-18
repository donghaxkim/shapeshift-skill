"""Make blind recognition sheets from four frames.
python3 gate_sheets.py OUTDIR f0.png f1.png f2.png hero.png
Writes OUTDIR/sheet_160.png, sheet_96.png, sheet_blur.png (2x2 grids) and hero_160.png.
Give the reviewer neutral file names only; never the brief."""
import sys, os
from PIL import Image, ImageFilter
out, files = sys.argv[1], sys.argv[2:6]
os.makedirs(out, exist_ok=True)
ims = [Image.open(f).convert('RGB') for f in files]
def grid(size, blur=0):
    g = Image.new('RGB', (size * 2, size * 2))
    for i, im in enumerate(ims):
        s = im.resize((size, size), Image.LANCZOS)
        if blur: s = s.filter(ImageFilter.GaussianBlur(blur))
        g.paste(s, ((i % 2) * size, (i // 2) * size))
    return g
grid(160).save(f'{out}/sheet_160.png'); grid(96).save(f'{out}/sheet_96.png'); grid(160, 1.5).save(f'{out}/sheet_blur.png')
ims[3].resize((160, 160), Image.LANCZOS).save(f'{out}/hero_160.png')
print('wrote', out)
