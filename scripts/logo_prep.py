#!/usr/bin/env python3
"""Turn any logo SVG (or PNG) into one standard form every style kit reads.

    python3 logo_prep.py logo.svg out_dir [--size 500] [--fill 0.62] [--keep-bg]

Writes to out_dir:
  logo.json   parts (each: outer polygon + holes) in a 500x500 drawing space, centred, filling ~62% of it,
              plus the mark colour, the background colour if the SVG had one, the bounding box and the
              typical stroke width (thin-line logos like wireframes have a small one).
  logo.js     the same data as `window.LOGO = {...}` so a page can load it with a <script> tag (no fetch, works from file://).
  mask.png    the mark at 2000 px (white on black), for checks.
The SVG is rasterised (cairosvg) and traced, so curves, holes, transforms, several paths and strokes all come out the
same way. A rect covering the whole viewBox is treated as background and dropped (its colour is kept) unless --keep-bg.
"""
import sys, json, re, argparse, io
import numpy as np, cv2

ap = argparse.ArgumentParser(); ap.add_argument('src'); ap.add_argument('out')
ap.add_argument('--size', type=float, default=500); ap.add_argument('--fill', type=float, default=.62)
ap.add_argument('--keep-bg', action='store_true'); a = ap.parse_args()
import os; os.makedirs(a.out, exist_ok=True)
R = 4000
bg = None; col = None
if a.src.lower().endswith('.svg'):
    import cairosvg
    s = open(a.src).read()
    s = re.sub(r'<style>.*?</style>', '', s, flags=re.S)
    vb = re.search(r'viewBox="([^"]+)"', s); W, H = (list(map(float, vb.group(1).split()))[2:] if vb else (None, None))
    if not a.keep_bg:
        for m in re.finditer(r'<rect\b[^>]*/?>', s):
            t = m.group(0); w = re.search(r'width="([\d.]+)', t); h = re.search(r'height="([\d.]+)', t)
            if w and h and W and float(w.group(1)) >= W * .98 and float(h.group(1)) >= H * .98:
                f = re.search(r'fill="([^"]+)"', t); bg = f.group(1) if f else None; s = s.replace(t, '')
    fills = [f for f in re.findall(r'fill="(#[0-9a-fA-F]{3,8})"', s)] or re.findall(r'stroke="(#[0-9a-fA-F]{3,8})"', s)   # line-only marks: their stroke colour
    col = max(set(fills), key=fills.count) if fills else '#000000'
    png = cairosvg.svg2png(bytestring=s.encode(), output_width=R, output_height=int(R * (H / W)) if W else R)
    im = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_UNCHANGED)
    alpha = im[..., 3] if im.shape[2] == 4 else 255 - cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
else:
    im = cv2.imread(a.src, cv2.IMREAD_UNCHANGED)
    if im.shape[2] == 4: alpha = im[..., 3]
    else:
        g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); corner = np.median(np.r_[g[0], g[-1], g[:, 0], g[:, -1]])
        alpha = np.clip(np.abs(g.astype(int) - corner) * 3, 0, 255).astype(np.uint8)
    ys, xs = np.nonzero(alpha > 128); b, gg, r = np.median(im[ys, xs][:, :3], 0).astype(int); col = '#%02x%02x%02x' % (r, gg, b)
alpha = cv2.morphologyEx(alpha, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))   # seal hairline seams where SVG sub-paths meet
m = (alpha > 127).astype(np.uint8)
ys, xs = np.nonzero(m); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
sc = a.size * a.fill / max(x1 - x0, y1 - y0); ox = a.size / 2 - (x0 + x1) / 2 * sc; oy = a.size / 2 - (y0 + y1) / 2 * sc
# sub-pixel outlines: trace the antialiased alpha at its half level (marching squares), so edges sit where the SVG's edges are
from skimage import measure
A = np.pad(alpha.astype(np.float32), 1)
rings = []
for c in measure.find_contours(A, 127.5):
    xy = np.ascontiguousarray(c[:, ::-1] - 1, np.float32)                     # (row,col) -> (x,y), undo the pad
    if len(xy) < 4: continue
    area = cv2.contourArea(xy)
    if area < 80: continue
    simp = cv2.approxPolyDP(xy.reshape(-1, 1, 2), .3, True).reshape(-1, 2)
    rings.append((area, simp))
rings.sort(key=lambda r: -r[0])
def inside(pt, ring): return cv2.pointPolygonTest(ring.reshape(-1, 1, 2), (float(pt[0]), float(pt[1])), False) > 0
depth = [sum(inside(r[1][0], o[1]) for o in rings if o is not r and o[0] > r[0]) for r in rings]   # nesting depth: even = solid, odd = hole
T = lambda c: [[round(float(x) * sc + ox, 2), round(float(y) * sc + oy, 2)] for x, y in c]
parts = []
for i, (ar, r) in enumerate(rings):
    if depth[i] % 2: continue
    holes = [T(rings[j][1]) for j in range(len(rings)) if depth[j] == depth[i] + 1 and rings[j][0] < ar and inside(rings[j][1][0], r)]
    parts.append({'outer': T(r), 'holes': holes, 'area': round(ar * sc * sc, 1)})
parts.sort(key=lambda p: -p['area'])
d = cv2.distanceTransform(m, cv2.DIST_L2, 5)
from skimage.morphology import skeletonize
sk = skeletonize(m > 0); sw = float(np.median(d[sk]) * 2 * sc) if sk.any() else 0
data = {'size': a.size, 'color': col, 'background': bg, 'parts': parts,
        'box': [round(x0 * sc + ox, 2), round(y0 * sc + oy, 2), round(x1 * sc + ox, 2), round(y1 * sc + oy, 2)],
        'strokeWidth': round(sw, 2), 'holes': sum(len(p['holes']) for p in parts)}
json.dump(data, open(f'{a.out}/logo.json', 'w'))
open(f'{a.out}/logo.js', 'w').write('window.LOGO=' + json.dumps(data) + ';\n')
cv2.imwrite(f'{a.out}/mask.png', m * 255)
print(f"{len(parts)} parts, {data['holes']} holes, stroke ~{data['strokeWidth']}, colour {col}, background {bg}")
