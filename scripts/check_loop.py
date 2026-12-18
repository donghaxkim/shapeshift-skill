"""Measured loop checks.
python3 check_loop.py FRAMES_DIR [--original original.png] [--audio sound.wav] [--bg "#141212"]
- seam: first vs last frame (mean abs diff, 0-255). Pass < 1.5 (grain allowed).
- original: frame 0 vs an INDEPENDENT render of the untouched logo (the SVG rendered on its ground, e.g. with cairosvg),
  never a frame of the same page (that always passes). Pass < 1.5.
- --allow top,left: sides where bleed is designed (a cord hung from above, corner sprigs); they aren't checked.
- off-frame: an object touching the frame edge in any frame. Each side is compared with its own smoothed ground (so paper
  grain, cloth weave, vignettes and lighting gradients don't count); only solid runs that stand out from it do. --bg forces a flat ground.
- audio: RMS of the last and first 20 ms within ~2 dB, and the sample step at the seam.
Exit code 1 if any check fails."""
import sys, glob, wave, argparse
import numpy as np
from PIL import Image
ap = argparse.ArgumentParser(); ap.add_argument('frames'); ap.add_argument('--original'); ap.add_argument('--audio'); ap.add_argument('--bg')
ap.add_argument('--allow', default='', help='sides with designed bleed, e.g. top or top,left (a cord from above, corner sprigs)')
a = ap.parse_args()
fs = sorted(glob.glob(a.frames + '/*.png')); ok = True
ld = lambda p: np.asarray(Image.open(p).convert('RGB'), dtype=np.float32)
f0, fl = ld(fs[0]), ld(fs[-1])
seam = float(np.abs(f0 - fl).mean()); print(f'seam diff {seam:.2f}', 'PASS' if seam < 1.5 else 'FAIL'); ok &= seam < 1.5
if a.original:
    o = np.asarray(Image.open(a.original).convert('RGB').resize(f0.shape[1::-1]), dtype=np.float32)
    d = float(np.abs(f0 - o).mean()); print(f'frame 0 vs original {d:.2f}', 'PASS' if d < 1.5 else 'FAIL'); ok &= d < 1.5
fixed_bg = np.array([int(a.bg.lstrip('#')[i:i+2], 16) for i in (0, 2, 4)], np.float32) if a.bg else None
import cv2
def side_fail(strip, fixed):
    s = cv2.GaussianBlur(strip.mean(0, keepdims=True), (0, 0), 2)[0]          # average 3 rows, soften grain
    if fixed is not None: base = np.broadcast_to(fixed, s.shape)
    else:
        k = max(31, (len(s) // 6) | 1)                                          # running median along the side = its ground
        base = np.stack([cv2.medianBlur(np.ascontiguousarray(s[:, c].astype(np.uint8)[None]), min(k, 255))[0] for c in range(3)], 1).astype(np.float32)
    m = (np.abs(s - base).max(1) > 40).astype(np.uint8)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m[None], connectivity=4)
    run = sum(st[i, cv2.CC_STAT_WIDTH] for i in range(1, n) if st[i, cv2.CC_STAT_WIDTH] >= 8)
    return run > .01 * len(s)
bad = []
for p in fs[::3]:
    im = ld(p)
    sides = {'top': im[:3], 'bottom': im[-3:], 'left': im[:, :3].transpose(1, 0, 2), 'right': im[:, -3:].transpose(1, 0, 2)}
    allow = set(x.strip() for x in a.allow.split(',') if x.strip())
    if any(side_fail(sd, fixed_bg) for k, sd in sides.items() if k not in allow): bad.append(p.split('/')[-1])
print('off-frame', 'PASS' if not bad else 'FAIL at ' + ', '.join(bad[:8])); ok &= not bad
if a.audio:
    w = wave.open(a.audio); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, w.getnchannels())[:, 0] / 32767
    n = int(.02 * sr); db = lambda s: 20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9)
    gap = abs(db(x[-n:]) - db(x[:n])); print(f'audio seam {db(x[-n:]):.1f} / {db(x[:n]):.1f} dB, step {abs(x[-1]-x[0]):.3f}', 'PASS' if gap < 3 else 'FAIL'); ok &= gap < 3
sys.exit(0 if ok else 1)
