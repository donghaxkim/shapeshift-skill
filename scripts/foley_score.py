"""One command from a finished loop to its stroke-synced material sound.

    python3 scripts/foley_score.py piece.html --style pencil --T 6 [--tool knife] [--key D dorian] [--seed 3]
        -> piece.score.json (the strokes read off the film) and piece.foley.wav (dry stereo foley, not mastered)

Then in the sound script:
    k = Kit(T=6); fol = k.read('piece.foley.wav')
    k.write('sound.wav', music, foley=fol)          # foley ~7 dB under the music, desk ambience, -14 LUFS

It films the page small and fast (160 px, 50 fps: the shapes of the marks, not their detail, are what
the score needs), so it costs about 20-60 s on two cores. Re-run it whenever the motion changes."""
import argparse, os, subprocess, sys, tempfile, wave
import numpy as np
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
from sound_kit import Kit, scale
from foley import Foley, STYLES

ap = argparse.ArgumentParser()
ap.add_argument('page'); ap.add_argument('--style', required=True, choices=STYLES); ap.add_argument('--T', type=float, required=True)
ap.add_argument('--tool'); ap.add_argument('--key', nargs=2, default=['D', 'dorian']); ap.add_argument('--seed', type=int, default=1)
ap.add_argument('--fps', type=float, default=50); ap.add_argument('--size', type=int, default=160); ap.add_argument('--out')
a = ap.parse_args()
base = a.out or os.path.splitext(a.page.split('?')[0])[0]
with tempfile.TemporaryDirectory() as d:
    n = int(round(a.T * a.fps))
    subprocess.run(['node', os.path.join(here, 'shoot.mjs'), a.page, 'frames', d, str(n), str(a.size), str(a.fps)], check=True, stdout=subprocess.DEVNULL)
    subprocess.run([sys.executable, os.path.join(here, 'stroke_score.py'), d, base + '.score.json', '--fps', str(a.fps)], check=True)
k = Kit(T=a.T)
fol = Foley(k, a.style, seed=a.seed, tool=a.tool, key=scale(a.key[0], a.key[1])).score(base + '.score.json')
fol = fol / (np.abs(fol).max() + 1e-9) * .5
with wave.open(base + '.foley.wav', 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(k.sr); f.writeframes((fol * 32767).astype('<i2').tobytes())
print('wrote', base + '.foley.wav')
