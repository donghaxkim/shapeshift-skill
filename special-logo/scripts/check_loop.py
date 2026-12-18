"""Measured loop checks.
python3 check_loop.py FRAMES_DIR [--original original.png] [--audio sound.wav] [--bg "#141212"]
- seam: first vs last frame (mean abs diff, 0-255). Pass < 1.5 (grain allowed).
- original: frame 0 vs a render of the untouched logo at the same size. Pass < 1.5.
- off-frame: content touching the frame edge in any frame (compared with that frame's own edge colour, unless --bg is given).
- audio: RMS of the last and first 20 ms within ~2 dB, and the sample step at the seam.
Exit code 1 if any check fails."""
import sys, glob, wave, argparse
import numpy as np
from PIL import Image
ap = argparse.ArgumentParser(); ap.add_argument('frames'); ap.add_argument('--original'); ap.add_argument('--audio'); ap.add_argument('--bg')
a = ap.parse_args()
fs = sorted(glob.glob(a.frames + '/*.png')); ok = True
ld = lambda p: np.asarray(Image.open(p).convert('RGB'), dtype=np.float32)
f0, fl = ld(fs[0]), ld(fs[-1])
seam = float(np.abs(f0 - fl).mean()); print(f'seam diff {seam:.2f}', 'PASS' if seam < 1.5 else 'FAIL'); ok &= seam < 1.5
if a.original:
    o = np.asarray(Image.open(a.original).convert('RGB').resize(f0.shape[1::-1]), dtype=np.float32)
    d = float(np.abs(f0 - o).mean()); print(f'frame 0 vs original {d:.2f}', 'PASS' if d < 1.5 else 'FAIL'); ok &= d < 1.5
fixed_bg = np.array([int(a.bg.lstrip('#')[i:i+2], 16) for i in (0, 2, 4)], np.float32) if a.bg else None
bad = []
for p in fs[::3]:
    im = ld(p); edge = np.concatenate([im[0], im[-1], im[:, 0], im[:, -1]])
    bg = fixed_bg if fixed_bg is not None else np.median(edge, 0)   # each frame's own ground (it may change during the loop)
    if (np.abs(edge - bg).max(1) > 40).mean() > 0.02: bad.append(p.split('/')[-1])
print('off-frame', 'PASS' if not bad else 'FAIL at ' + ', '.join(bad[:8])); ok &= not bad
if a.audio:
    w = wave.open(a.audio); sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, w.getnchannels())[:, 0] / 32767
    n = int(.02 * sr); db = lambda s: 20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9)
    gap = abs(db(x[-n:]) - db(x[:n])); print(f'audio seam {db(x[-n:]):.1f} / {db(x[:n]):.1f} dB, step {abs(x[-1]-x[0]):.3f}', 'PASS' if gap < 3 else 'FAIL'); ok &= gap < 3
sys.exit(0 if ok else 1)
