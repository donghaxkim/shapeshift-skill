"""Is the logo still exactly the logo in the hold? A measured gate, because self-review keeps passing broken marks.

    python3 scripts/brand_check.py piece.html --hold 3.4 [--size 512] [--out brand.png]

Frame 0 is the untouched original logo on its brand ground (a rule of the skill). The script takes the mark from
frame 0, finds it in the hold frame at the best position and scale (the hold may lift or move it a little), blurs both
so the medium's texture (dry brush, stitches, halftone) averages out, and measures:
  silhouette  IoU of the mark's shape in the hold vs the original, after alignment       PASS >= 0.85
  outline     how well the outlines match (F1 within 2.5 % of the mark's size)         PASS >= 0.75
  covered     share of the mark hidden under something else (a coin, a character, a lantern)  PASS <= 0.15
Texture gaps inside the mark (dry brush, halftone, stitch rows) are closed first: they are the medium, not lost shape.
It writes a sheet: original | hold | the difference (red: mark lost or covered, blue: brand colour spilling outside).
Fails mean: the mark was squashed, re-drawn, cropped, recoloured, or something sits on it. Fix the piece, not the threshold.
A direction that deliberately turns one part of the mark into an object (a dot into a lantern) shows up here as lost area:
it may still be right, but then say which part and how much in the delivery note, and keep it under ~15 %.
"""
import argparse, os, subprocess, sys, tempfile
import numpy as np, cv2

ap = argparse.ArgumentParser(); ap.add_argument('page'); ap.add_argument('--hold', type=float, required=True)
ap.add_argument('--size', type=int, default=512); ap.add_argument('--out'); ap.add_argument('--t0', type=float, default=0.0)
a = ap.parse_args(); here = os.path.dirname(os.path.abspath(__file__))

def shot(t, path):
    subprocess.run(['node', os.path.join(here, 'shoot.mjs'), a.page, 'still', path, str(t), str(a.size)], check=True, stdout=subprocess.DEVNULL)
    return cv2.imread(path)

with tempfile.TemporaryDirectory() as d:
    f0, fh = shot(a.t0, d + '/0.png'), shot(a.hold, d + '/h.png')
lab = lambda im: cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32) * [100 / 255, 1, 1] - [0, 128, 128]
S = a.size; sig = S * .006
L0 = lab(cv2.GaussianBlur(f0, (0, 0), sig)); LH = lab(cv2.GaussianBlur(fh, (0, 0), sig))   # same blur: edges compare like for like
border = np.concatenate([L0[0], L0[-1], L0[:, 0], L0[:, -1]]); ground = np.median(border, 0)
mask0 = (np.linalg.norm(L0 - ground, axis=2) > 25).astype(np.uint8)
mask0 = cv2.morphologyEx(mask0, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
if mask0.sum() < 50: sys.exit('no mark found in frame 0 (is frame 0 the original logo on its ground?)')
brand = np.median(L0[mask0 > 0], 0)
bgH = np.median(np.concatenate([LH[0], LH[-1], LH[:, 0], LH[:, -1]]), 0)
dist = np.linalg.norm(LH - brand, axis=2); dg = np.linalg.norm(LH - bgH, axis=2)
hb = ((dist < 32) & (dist < dg)).astype(np.uint8)    # brand-coloured, and nearer the brand than the hold's own ground (edges on a new ground)
k = max(3, int(S * .03) | 1)                                                         # texture gaps (dry brush, halftone, stitch
hb = cv2.morphologyEx(hb, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (k, k)))   #   rows) are the medium, not lost shape

# best alignment: scale 0.7..1.3, translation by template matching on the brand-coloured mask
ys, xs = np.nonzero(mask0); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
tmpl = mask0[y0:y1, x0:x1].astype(np.float32); best = (-1, 1.0, (x0, y0))
for s in np.linspace(.7, 1.3, 25):
    tw, th = max(4, int(tmpl.shape[1] * s)), max(4, int(tmpl.shape[0] * s))
    if tw >= S or th >= S: continue
    tm = cv2.resize(tmpl, (tw, th), interpolation=cv2.INTER_AREA)
    r = cv2.matchTemplate(hb.astype(np.float32), tm, cv2.TM_CCORR_NORMED); _, v, _, loc = cv2.minMaxLoc(r)
    v *= 1 - .2 * abs(np.log(s))                                            # slight preference for the original size
    if v > best[0]: best = (v, s, loc)
_, s, (bx, by) = best
tw, th = int(tmpl.shape[1] * s), int(tmpl.shape[0] * s)
m = np.zeros((S, S), np.uint8); m[by:by + th, bx:bx + tw] = cv2.resize(mask0[y0:y1, x0:x1], (tw, th), interpolation=cv2.INTER_NEAREST)
win = np.zeros((S, S), np.uint8); pad = int(.04 * S)
win[max(0, by - pad):by + th + pad, max(0, bx - pad):bx + tw + pad] = 1
hbw = hb * win
iou = (m & hbw).sum() / max(1, (m | hbw).sum())
lost = m & (1 - hb)
gh = lab(cv2.GaussianBlur(fh, (0, 0), sig * 2)); bg_h = np.median(np.concatenate([gh[0], gh[-1], gh[:, 0], gh[:, -1]]), 0)
covered = (lost & (np.linalg.norm(LH - bg_h, axis=2) > 25)).sum() / max(1, m.sum())   # not brand, not ground: something sits on it
spill = hbw & (1 - m)
# outline match: share of each outline within 2.5 % of the mark's size of the other (catches squashed or redrawn marks)
def edge(x): return cv2.morphologyEx(x, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)) > 0
e0, eh = edge(m), edge(hbw); tol = max(2, .025 * max(tw, th))
d0 = cv2.distanceTransform((~eh).astype(np.uint8), cv2.DIST_L2, 3); dh = cv2.distanceTransform((~e0).astype(np.uint8), cv2.DIST_L2, 3)
P = (dh[eh] <= tol).mean() if eh.any() else 0; R = (d0[e0] <= tol).mean() if e0.any() else 0; f1 = 2 * P * R / max(1e-9, P + R)
ok = iou >= .85 and f1 >= .75 and covered <= .15
pf = lambda c: 'PASS' if c else 'FAIL'
print(f'silhouette IoU {iou:.2f} ({pf(iou >= .85)})  outline {f1:.2f} ({pf(f1 >= .75)})  covered {covered:.2f} ({pf(covered <= .15)})  '
      f'scale {s:.2f}  ->  {pf(ok)}')
if a.out:
    diff = fh.copy(); diff[lost > 0] = (0, 0, 230); diff[spill > 0] = (230, 120, 0)
    cv2.imwrite(a.out, np.concatenate([f0, fh, cv2.addWeighted(fh, .35, diff, .65, 0)], 1))
sys.exit(0 if ok else 1)
