"""Read the strokes off a filmed loop, so the sound follows what is actually being made.

    node scripts/shoot.mjs piece.html frames /tmp/score_frames 300 160 50   # small and fast: 160 px, 50 fps
    python3 scripts/stroke_score.py /tmp/score_frames score.json --fps 50

It works on pixels, so it fits every kit and any page: it measures how much "ink" (distance from the
ground colour) each part of the frame gains or loses from frame to frame, on a coarse blurred grid so
line boil and paper jitter cancel out, then follows each patch of change over time:

  stroke  a front of new ink that lasts and moves (pencil line, brush stroke, burin line, a long cut):
          samples of [t, x, y, speed, amount] drive a continuous friction voice
  tap     a short burst in one place (a stitch, a dot, a gouge chip, a snip, a stamp): one impact
  global  much of the frame, or most of the inked mark, changing at once (the process pass: press, soak,
          print, reveal, the flat logo fading into the medium and back)
  motion  ink that moves without being made (a hold's sway, drifting snow): a quiet voice, never a mark sound
A page can declare its own spans as window.__sound = {process:[[a,b]], motion:[[a,b]], quiet:[[a,b]]} (seconds);
foley_score.py reads it and passes it here (--spans). Declare them: the page knows its timeline better than pixels.

sign +1 = ink being added (making), -1 = removed (the return). x, y are 0..1 (x drives stereo pan);
speed is frame-widths per second; amount is ink gained per second in that patch (pressure / load).
"""
import argparse, glob, json, os
import numpy as np, cv2

ap = argparse.ArgumentParser()
ap.add_argument('frames'); ap.add_argument('out')
ap.add_argument('--fps', type=float, default=50)
ap.add_argument('--grid', type=int, default=64, help='coarse grid size; boil below this scale cancels')
ap.add_argument('--thr', type=float, default=.012, help='min ink change per cell per frame (0..1)')
ap.add_argument('--gap', type=float, default=.17, help='a stroke survives this long without new ink (pages drawn on twos or at 8-12 fps)')
ap.add_argument('--global-frac', type=float, default=.30, help='fraction of cells changing at once that counts as a process pass')
ap.add_argument('--ink-frac', type=float, default=.45, help='...or this fraction of the inked area changing at once (a whole mark fading flat <-> ink)')
ap.add_argument('--making', default='adding', choices=['adding', 'removal'], help='removal: the medium makes marks by taking away (relief cuts, cut paper revealing colour, white-line, scratchboard)')
ap.add_argument('--spans', help='JSON from the page (window.__sound): {"process":[[a,b]],"motion":[[a,b]],"quiet":[[a,b]]} seconds')
a = ap.parse_args()

files = sorted(glob.glob(os.path.join(a.frames, '*.png')) + glob.glob(os.path.join(a.frames, '*.jpg')))
assert len(files) > 2, 'no frames'
G, dt = a.grid, 1 / a.fps

def ink(img, ground):
    d = np.sqrt(((img.astype(np.float32) - ground) ** 2).sum(2)) / 441.0
    c = cv2.resize(d, (G, G), interpolation=cv2.INTER_AREA)
    return cv2.GaussianBlur(c, (0, 0), 1.0)

def ground_of(img):  # the commonest border colour
    b = np.concatenate([img[0], img[-1], img[:, 0], img[:, -1]]).reshape(-1, 3) // 8
    v, n = np.unique(b, axis=0, return_counts=True); return (v[n.argmax()] * 8 + 4).astype(np.float32)

imgs = [cv2.imread(f) for f in files]
N = len(imgs); T = N * dt
cov = []
for im in imgs:
    cov.append(ink(im, ground_of(im)))
cov = np.stack(cov)
# wrap: the loop's last frame leads into the first
d = np.roll(cov, -1, 0) - cov                           # change from frame i to i+1
if a.making == 'removal': d = -d
tracks, live, nid, glob_ev = [], [], 0, []
spans_in = json.loads(open(a.spans).read()) if a.spans and os.path.exists(a.spans) else (json.loads(a.spans) if a.spans else {})
inside = lambda t, key: any(x <= t <= y for x, y in spans_in.get(key, []))
inked = cov > .04                                          # where there is ink in a frame
balance = np.zeros(N)
yy, xx = np.mgrid[0:G, 0:G] / (G - 1)
for i in range(N):
    di = d[i]; m = np.abs(di) > a.thr; frac = m.mean()
    t = (i + 1) * dt % T
    if inside(t, 'quiet'): live = []; continue
    ink_area = (inked[i] | inked[(i + 1) % N]).sum(); ink_frac = m.sum() / max(1, ink_area)
    tot = np.abs(di[m]).sum(); balance[i] = abs(di[m].sum()) / tot if tot > 0 else 1   # ~0: ink moves, isn't made
    if frac > a.global_frac or (ink_frac > a.ink_frac and m.mean() > .02) or inside(t, 'process'):                              # process pass: record and skip tracking this frame
        glob_ev.append([round(t, 4), round(float(frac), 3), round(float(np.abs(di[m]).mean() / dt), 4), int(np.sign(di[m].sum()))])
        for tr in live: tr['end'] = True
        live = []; continue
    n, lab, st, cen = cv2.connectedComponentsWithStats(m.astype(np.uint8), connectivity=8)
    comps = []
    for c in range(1, n):
        if st[c, cv2.CC_STAT_AREA] < 2: continue
        sel = lab == c; amt = float(di[sel].sum()); w = np.abs(di[sel])
        comps.append(dict(x=float((xx[sel] * w).sum() / w.sum()), y=float((yy[sel] * w).sum() / w.sum()),
                          amt=abs(amt) / dt / (G * G) * 100, sign=1 if amt > 0 else -1, area=int(sel.sum())))
    used = set(); nxt = []
    for tr in live:                                         # nearest same-sign component continues a track
        best, bd = None, .07 + .4 * max(0, t - tr['s'][-1][0])
        for j, c in enumerate(comps):
            if j in used or c['sign'] != tr['sign']: continue
            dd = np.hypot(c['x'] - tr['s'][-1][1], c['y'] - tr['s'][-1][2])
            if dd < bd: best, bd = j, dd
        if best is None:
            if t - tr['s'][-1][0] < a.gap: nxt.append(tr)       # between drawing steps: keep it alive
            continue
        used.add(best); c = comps[best]; el = max(dt, t - tr['s'][-1][0])
        tr['s'].append([t, c['x'], c['y'], bd / el, c['amt'] * dt / el]); nxt.append(tr)
    for j, c in enumerate(comps):
        if j in used: continue
        tr = dict(id=nid, sign=c['sign'], s=[[t, c['x'], c['y'], 0.0, c['amt']]]); nid += 1
        tracks.append(tr); nxt.append(tr)
    live = nxt

events = []
for tr in tracks:
    s = np.array(tr['s']); dur = len(s) * dt
    if s[:, 4].max() < .02: continue                       # too faint to hear
    if len(s) > 1: s[0, 3] = s[1, 3]
    path = float(np.hypot(np.diff(s[:, 1]), np.diff(s[:, 2])).sum()) if len(s) > 1 else 0.0
    kind = 'tap' if (len(s) <= 3 or (dur < .12 and path < .03)) else 'stroke'
    fi = [int(round(v / dt)) - 1 for v in s[:, 0]]
    moved = np.mean([balance[j % N] < .3 for j in fi])
    if moved > .7 or all(inside(v, 'motion') for v in s[:, 0]): kind = 'motion'   # a sway, a drift: ink moving, not being made
    # direction changes along the stroke (pencil and burin ticks, needle turns)
    turns = []
    if len(s) > 3:
        v = np.diff(s[:, 1:3], axis=0); ang = np.arctan2(v[:, 1], v[:, 0]); da = np.abs((np.diff(ang) + np.pi) % (2 * np.pi) - np.pi)
        turns = [round(float(s[k + 1, 0]), 4) for k in np.where(da > 1.2)[0] if np.linalg.norm(v[k]) > 1e-3]
    events.append(dict(id=tr['id'], kind=kind, sign=tr['sign'], t0=round(float(s[0, 0]), 4), t1=round(float(s[-1, 0]), 4),
                       length=round(path, 4), peak=round(float(s[:, 4].max()), 4), turns=turns,
                       samples=[[round(float(v), 4) for v in r] for r in s]))
# merge global frames into spans
spans = []
for g in glob_ev:
    if spans and g[0] - spans[-1]['t1'] <= 2.5 * dt and g[3] == spans[-1]['sign']:
        sp = spans[-1]; sp['t1'] = g[0]; sp['peak'] = max(sp['peak'], g[2]); sp['frac'] = max(sp['frac'], g[1])
    else: spans.append(dict(kind='global', t0=round(g[0], 4), t1=g[0], peak=g[2], frac=g[1], sign=g[3]))
events += spans
events.sort(key=lambda e: e['t0'])
json.dump(dict(T=round(T, 4), fps=a.fps, frames=N, events=events), open(a.out, 'w'))
k = lambda n: sum(e['kind'] == n for e in events)
print(f'{a.out}: T={T:.2f}s  strokes {k("stroke")}  taps {k("tap")}  motion {k("motion")}  process passes {k("global")}')
