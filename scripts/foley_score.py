"""One command from a finished loop to its stroke-synced material sound.

    python3 scripts/foley_score.py piece.html --style pencil --T 6 [--tool knife] [--key D dorian] [--seed 3]
        -> piece.score.json (the strokes read off the film) and piece.foley.wav (dry stereo foley, not mastered)

Then in the sound script:
    k = Kit(T=6); fol = k.read('piece.foley.wav')
    k.write('sound.wav', music, foley=fol)          # foley ~7 dB under the music, desk ambience, -14 LUFS

If the page loads kits/score.js (and wraps its kit and props), the strokes come straight from the page: exact
timing, speed and place for every piece drawn with a progress. Otherwise it films the page small and fast (160 px, 50 fps: the shapes of the marks, not their detail, are what
the score needs), so it costs about 20-60 s on two cores. Re-run it whenever the motion changes."""
import argparse, json, os, subprocess, sys, tempfile, wave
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
    # 1) the page's own record (kits/score.js), exact; 2) else its declared spans (window.__sound) + reading the pixels
    js = ("import {createRequire} from 'node:module';import fs from 'node:fs';const r=createRequire(process.env.PLAYWRIGHT_PATH||'/opt/npm-tools/node_modules/');"
          "const {chromium}=r('playwright');const b=await chromium.launch();const p=await b.newPage({viewport:{width:96,height:96}});"
          "const [url,T,fps,out]=process.argv.slice(1);await p.goto(url);await p.waitForFunction(()=>typeof window.__setT==='function');"
          "const res=await p.evaluate(([T,fps])=>{if(!window.Score)return {sound:window.__sound||{}};Score.on=true;"
          "for(let i=0;i<=Math.round(T*fps);i++){const t=i/fps;Score.frame(t);window.__setT(t)}return {score:Score.events(T,fps)}},[+T,+fps]);"
          "fs.writeFileSync(out,JSON.stringify(res));await b.close();")
    m = __import__('re').match(r'^([^?#]*)(\?[^#]*)?(#.*)?$', a.page); url = 'file://' + os.path.abspath(m[1]) + ((m[2] + '&still') if m[2] else '?still') + (m[3] or '')
    probe = os.path.join(d, 'probe.json'); res = {}
    try:
        subprocess.run(['node', '--input-type=module', '-e', js, url, str(a.T), '100', probe], check=True, timeout=600, capture_output=True)
        res = json.load(open(probe))
    except Exception as ex: print('page probe failed, reading pixels:', ex)
    if res.get('score') and res['score']['events']:
        json.dump(res['score'], open(base + '.score.json', 'w')); n_ev = len(res['score']['events'])
        print(f'{base}.score.json: from the page (kits/score.js), {n_ev} events')
        cmd = None
    else:
        spans = json.dumps(res.get('sound') or {})
        cmd = [sys.executable, os.path.join(here, 'stroke_score.py'), d, base + '.score.json', '--fps', str(a.fps)]
        if spans != '{}': cmd += ['--spans', spans]; print('page spans', spans)
    if cmd:
        subprocess.run(['node', os.path.join(here, 'shoot.mjs'), a.page, 'frames', d, str(int(round(a.T * a.fps))), str(a.size), str(a.fps)], check=True, stdout=subprocess.DEVNULL)
        subprocess.run(cmd, check=True)
k = Kit(T=a.T)
fol = Foley(k, a.style, seed=a.seed, tool=a.tool, key=scale(a.key[0], a.key[1])).score(base + '.score.json')
fol = fol / (np.abs(fol).max() + 1e-9) * .5
with wave.open(base + '.foley.wav', 'wb') as f:
    f.setnchannels(2); f.setsampwidth(2); f.setframerate(k.sr); f.writeframes((fol * 32767).astype('<i2').tobytes())
print('wrote', base + '.foley.wav')
