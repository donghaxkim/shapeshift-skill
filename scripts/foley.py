"""The art style's own sound, placed on the strokes the viewer sees being made.

    import sys; sys.path.insert(0, '<skill>/scripts')
    from sound_kit import Kit, scale
    from foley import Foley
    k = Kit(T=6.0)
    fx = Foley(k, 'pencil', seed=3)          # pencil, ink-brush, block-print, risograph, embroidery, cut-paper, engraving, dither
    mat = fx.score('score.json')             # stereo (N, 2), dry, close-miked
    music = k.marimba(scale('D', 'dorian')[4], 2.3) + ...   # the tuned layer, mono or stereo
    k.write('sound.wav', music, foley=mat)   # music gets the room; foley a short desk ambience; master -14 LUFS

`score.json` comes from scripts/stroke_score.py (read off the filmed loop). Every scratch, stitch, snip and
press starts on the frame where its mark appears, follows that mark's speed and pressure, and is panned
to where it is drawn. Each style has three voices:
  stroke(e)   a continuous mark: friction whose surface grain is read faster as the tool moves faster
              (FoleyAutomatic), resonances that shift with speed, level sqrt(speed x pressure)
  tap(e)      a discrete mark (stitch, dot, chip, snip, stamp): a modal impact (damped modes)
  process(e)  the style's process pass (press and peel, seal, drum cycle, unfold, refresh)
Marks being removed (sign -1, the return) play as the medium's undo (eraser, lift, unpick), softer.
Every event varies (+-4 % pitch, +-2.5 dB, +-12 % filter, fresh noise) so repeats never machine-gun.
Numbers come from references/sound-research.md; tune by ear where you can.
"""
import json
import numpy as np
from scipy.signal import butter, sosfilt, lfilter

STYLES = ('pencil', 'ink-brush', 'block-print', 'risograph', 'embroidery', 'cut-paper', 'engraving', 'dither')


class Foley:
    def __init__(self, kit, style, seed=1, gain=1.0, width=.35, key=None, tool=None):
        """width: pan spread (+-); key: frequencies of the music's scale (dither pitches its blips to it);
        tool: style variant (cut-paper: 'scissors' | 'knife'; dither: 'thermal' | 'crt' | 'pixel'; engraving: 'copper' | 'steel')."""
        assert style in STYLES, f'style must be one of {STYLES}'
        self.k, self.style, self.sr, self.T, self.N = kit, style, kit.sr, kit.T, kit.N
        self.r = np.random.default_rng(seed); self.gain, self.width = gain, width
        self.key = key or [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3]; self.tool = tool

    # ================= building blocks =================
    def _n(self, n): return self.r.normal(0, 1, n)
    def pink(self, n, beta=1.0):
        """1/f^beta noise (beta 1 pink, 2 brown)."""
        f = np.fft.rfftfreq(n, 1 / self.sr); s = np.fft.rfft(self._n(n)); f[0] = f[1]
        x = np.fft.irfft(s / f ** (beta / 2), n); return x / (x.std() + 1e-12)
    def surface(self, rate, beta=1.0):
        """A rough surface profile read at a time-varying rate (array, ~0.3..1.5): grain locked to tool speed."""
        ph = np.cumsum(rate); L = int(ph[-1]) + 4; prof = self.pink(L, beta)
        prof = np.convolve(prof, np.hanning(7) / 3, 'same')          # a tool can't follow every pit
        return np.interp(ph, np.arange(L), prof)
    def bp(self, x, lo, hi, order=2):
        lo, hi = max(20, lo), min(self.sr / 2 - 200, hi)
        return sosfilt(butter(order, [lo, hi], 'bandpass', fs=self.sr, output='sos'), x)
    def lp(self, x, f, order=2): return sosfilt(butter(order, min(f, self.sr / 2 - 200), 'lowpass', fs=self.sr, output='sos'), x)
    def hp(self, x, f, order=2): return sosfilt(butter(order, max(f, 20), 'highpass', fs=self.sr, output='sos'), x)
    def vbp(self, x, fc, q, blk=256):
        """Band-pass whose centre follows the array fc (RBJ biquad, coefficients per block, state carried)."""
        y = np.zeros_like(x); zi = np.zeros(2)
        for i in range(0, len(x), blk):
            w = 2 * np.pi * np.clip(fc[min(i, len(fc) - 1)], 30, self.sr * .45) / self.sr; al = np.sin(w) / (2 * q)
            b = np.array([al, 0, -al]); a = np.array([1 + al, -2 * np.cos(w), 1 - al])
            y[i:i + blk], zi = lfilter(b / a[0], a / a[0], x[i:i + blk], zi=zi)
        return y
    def res(self, x, f, q):
        w = 2 * np.pi * f / self.sr; rr = np.exp(-w / (2 * q))
        return lfilter([1 - rr], [1, -2 * rr * np.cos(w), rr * rr], x)
    def ad(self, n, a, d):
        t = np.arange(n) / self.sr; return (1 - np.exp(-t / max(a, 1e-4))) * np.exp(-t / max(d, 1e-4))
    def modal(self, modes, exc=.001, dur=None, var=.04):
        """Damped sinusoids [(freq, decay_s, gain_dB)], excited by a short half-sine contact pulse (harder = shorter)."""
        dur = dur or max(d for _, d, _ in modes) * 5; n = int(dur * self.sr); t = np.arange(n) / self.sr
        v = self.r.uniform(1 - var, 1 + var)
        x = sum(10 ** (g / 20) * np.exp(-t / d) * np.sin(2 * np.pi * f * v * t + self.r.uniform(0, 6.3)) for f, d, g in modes)
        m = max(2, int(exc * self.sr)); return np.convolve(x, np.sin(np.linspace(0, np.pi, m)))[:n] / m * 4
    def burst(self, dur, lo, hi, decay, a=.0003):
        n = int(dur * self.sr); return self.bp(self._n(n), lo, hi) * self.ad(n, a, decay)
    def grains(self, rate, n, kernel, sigma=.5):
        """PhISEM: Poisson events at rate (Hz, array or scalar), log-normal sizes, convolved with a short kernel."""
        rate = np.broadcast_to(np.asarray(rate, float), (n,))
        imp = (self.r.random(n) < np.clip(rate, 0, None) / self.sr) * self.r.lognormal(0, sigma, n)
        return np.convolve(imp, kernel)[:n]
    def mix(self, *xs):
        n = max(len(x) for x in xs); out = np.zeros(n)
        for x in xs: out[:len(x)] += x
        return out
    def vary(self): return 10 ** (self.r.normal(0, 2.5) / 20)
    def curve(self, e, col, n, pre=0.0):
        s = np.array(e['samples']); tt = e['t0'] - pre + np.arange(n) / self.sr
        return np.interp(tt, s[:, 0], s[:, col], left=s[0, col], right=s[-1, col])
    def onepole(self, x, ms):
        a = np.exp(-1 / (ms / 1000 * self.sr)); return lfilter([1 - a], [1, -a], x)

    # ================= placing on the loop, in stereo =================
    def put(self, out, sig, at, x=.5, g=1.0):
        p = np.clip((x - .5) * 2, -1, 1) * self.width; th = (p + 1) * np.pi / 4
        sig = sig[:self.N] * g; i = int(round((at % self.T) * self.sr)); idx = (np.arange(len(sig)) + i) % self.N
        np.add.at(out[:, 0], idx, sig * np.cos(th)); np.add.at(out[:, 1], idx, sig * np.sin(th))

    def score(self, src, min_level=.04, handling=True):
        """Render a stroke score (path or dict) to dry stereo foley (N, 2)."""
        sc = json.load(open(src)) if isinstance(src, str) else src
        ev = sc['events']; self.out = out = np.zeros((self.N, 2))
        if self.style == 'risograph': ev = self.one_machine(ev)
        pk = np.array([e['peak'] for e in ev if e['kind'] != 'global'] or [1.0])
        self.ref = ref = float(np.percentile(pk, 75)); self.vref = float(np.percentile(
            [np.median(np.array(e['samples'])[:, 3]) for e in ev if e['kind'] == 'stroke'] or [1.0], 60)) or 1.0
        self.busy = []                                          # one hand, one needle, one pair of scissors: see one_tool()
        for e in ev:
            big = e['kind'] != 'global' and e['peak'] > 6 * ref and sc.get('source') != 'page'   # only pixels mistake a fade for a mark
            lvl = e.get('level', .6) if e['kind'] == 'global' or big else float(np.clip(np.sqrt(e['peak'] / ref), 0, 2.2)) / 1.5
            if e['kind'] == 'motion': sig, at = self.motion(e)
            elif e['kind'] == 'global' or big:
                sig, at = self.process(e); sig = None if sig is None else sig * lvl / .6
            elif e['kind'] == 'tap':
                if lvl < min_level: continue
                sig, at = self.tap(e, lvl)
            else: sig, at = self.stroke(e, lvl)
            if sig is None: continue
            if e.get('sign', 1) < 0 and not (e['kind'] in ('global', 'motion') or big): sig = sig * .5
            self.put(out, sig * self.vary(), at, self.xpan(e), self.gain)
        out = self.shared(out)
        if handling: out += self.bed()
        return out

    def one_machine(self, ev, gap=.5):
        """A riso is one machine: every printing mark joins one run per pass (gaps < 0.5 s merge), never a motor per mark."""
        keep = [e for e in ev if e['kind'] == 'global']; runs = []
        for e in sorted((e for e in ev if e['kind'] in ('stroke', 'tap') and e.get('sign', 1) > 0), key=lambda e: e['t0']):
            if runs and e['t0'] - runs[-1]['t1'] < gap:
                r = runs[-1]; r['t1'] = max(r['t1'], e['t1']); r['peak'] = max(r['peak'], e['peak']); r['xs'].append(self.xpan(e))
            else: runs.append(dict(kind='stroke', sign=1, t0=e['t0'], t1=e['t1'], peak=e['peak'], xs=[self.xpan(e)], turns=[]))
        for r in runs:
            x = float(np.mean(r.pop('xs'))); r['samples'] = [[r['t0'], x, .5, 0, r['peak']], [r['t1'], x, .5, 0, r['peak']]]
        return keep + runs
    def one_tool(self, ts, gap):
        """Keep only tool actions at least `gap` s from any already placed: a single needle or blade can't overlap itself."""
        keep = []
        for v in sorted(ts):
            if all(abs(v - b) >= gap for b in self.busy): keep.append(v); self.busy.append(v)
        return keep
    def xpan(self, e): return float(np.mean([s[1] for s in e['samples']])) if e.get('samples') else .5
    def stroke(self, e, lvl): return getattr(self, '_stroke_' + self.style.replace('-', '_'))(e, lvl)
    def tap(self, e, lvl):
        if e.get('action') == 'lay': return self._lay(lvl), e['t0'] + .003
        return getattr(self, '_tap_' + self.style.replace('-', '_'))(e, lvl)
    def _lay(self, lvl):
        """A piece laid on the surface: a soft pat (paper, cloth or block), the same for every medium, never rationed."""
        n = int(.06 * self.sr); dark = 900 if self.style in ('embroidery', 'ink-brush') else 2200
        return self.mix(self.lp(self.pink(n, 1.2), dark) * self.ad(n, .002, .012) * .5, self.modal([(180, .02, -6), (420, .012, -10)], .003) * .2) * lvl * .3
    def process(self, e): return getattr(self, '_process_' + self.style.replace('-', '_'))(e)
    def shared(self, out): return out
    def motion(self, e):
        """Ink moving, not being made (a sway, drifting flakes): the medium handled, very quietly. Silent for machines."""
        if self.style in ('risograph', 'dither'): return None, 0
        d = max(.2, e['t1'] - e['t0']); n = int((d + .2) * self.sr)
        x = self.lp(self.pink(n, 1.8), 1500 if self.style in ('ink-brush', 'embroidery') else 3000) * self.ad(n, d * .3, d * .5)
        return x * .012, e['t0']
    def bed(self):
        """Handling layer: quiet desk room tone, never dead silence between strokes."""
        n = self.N; x = self.lp(self.pink(n, 1.5), 400) * .0035
        return np.stack([x, np.roll(x, n // 3)], 1)

    def friction(self, e, lvl, pre=.01, post=.03, a=.004, r=.03, rate=(.4, .8), beta=1.0):
        """Shared continuous-mark core. Returns (n, at, sound-ready controls)."""
        dur = max(.04, e['t1'] - e['t0']); n = int((dur + pre + post) * self.sr); at = e['t0'] - pre
        v = np.clip(self.curve(e, 3, n, pre) / self.vref, 0, 2.5); v = self.onepole(v, 15)
        p = self.curve(e, 4, n, pre); p = np.clip(p / (np.percentile(p, 90) + 1e-9), 0, 1.3)
        t = np.arange(n) / self.sr - pre
        gate = np.clip((t + pre) / max(a, 1e-4), 0, 1) * np.clip((dur + post - t) / r, 0, 1)
        g = np.sqrt(np.clip(v, .05, None) * np.clip(p, .15, None)) * gate
        g *= 10 ** (.075 * self.pink(n, 2) / 20 * 20) if n > 64 else 1     # slow +-1.5 dB wobble
        surf = self.surface(rate[0] + rate[1] * v, beta)
        return dict(n=n, at=at, v=v, p=p, g=self.onepole(g, 12), surf=surf, dur=dur, pre=pre, t=t)

    def turns(self, e, c, make):
        x = np.zeros(c['n'])
        for tt in e.get('turns', [])[:16]:
            j = int((tt - c['at']) * self.sr); s = make()
            if 0 <= j < c['n']: x[j:j + len(s)] += s[:c['n'] - j] * self.r.uniform(.6, 1)
        return x

    # ================= pencil: graphite over paper tooth =================
    def _stroke_pencil(self, e, lvl):
        if e.get('sign', 1) < 0: return self._eraser(e, lvl)
        c = self.friction(e, lvl, .01, .03, .004, .025); v, n = c['v'], c['n']; s = c['surf']
        k = .75 + .5 * np.clip(v, 0, 1.5)
        x = (self.vbp(s, 2800 * k, 1.2) + .5 * self.vbp(s, 900 * k, .7) + .4 * self.vbp(s, 5500 * k, 1.5))
        x = self.hp(self.lp(x, 9000), 300)
        tooth = self.hp(self.grains(300 + 900 * v, n, self.burst(.003, 2500, 9000, .0005), sigma=.5 + .2 * c['p'].mean()), 2000)
        x = (x + tooth * .9) * c['g']
        x += self.turns(e, c, lambda: self.burst(.004, 2000, 5000, .001) * .5)               # catch at each reversal
        tap = self.modal([(1800, .008, 0), (3100, .006, -3), (5400, .004, -6)], .0008); x[:len(tap)] += tap * .35
        j = int((c['dur'] + c['pre']) * self.sr); fl = self.vbp(self._n(int(.03 * self.sr)), np.linspace(2000, 5000, int(.03 * self.sr)), 2) * self.ad(int(.03 * self.sr), .003, .008)
        x[j:j + len(fl)] += fl[:n - j] * .3                                                       # lift-off flick
        return x * lvl * .06, c['at']
    def _eraser(self, e, lvl):
        c = self.friction(e, lvl, .01, .05, .02, .05, rate=(.3, .5), beta=1.5)
        rub = .55 + .45 * np.sin(2 * np.pi * self.r.uniform(4, 7) * c['t']) ** 2
        return self.vbp(c['surf'], np.full(c['n'], 900.), .8) * c['g'] * rub * lvl * .05, c['at']
    def _tap_pencil(self, e, lvl): return self.modal([(1800, .008, 0), (3100, .006, -3), (5400, .004, -6)], .0008) * lvl * .1, e['t0'] + .003
    def _process_pencil(self, e):
        n = int((e['t1'] - e['t0'] + .45) * self.sr)
        return self.lp(self._n(n), 4000) * self.ad(n, .1, .2) * .03, e['t0']

    # ================= ink brush: wet sumi on rice paper; dry brush scratches; the seal =================
    def _stroke_ink_brush(self, e, lvl):
        c = self.friction(e, lvl, .015, .06, .016, .05, rate=(.3, .6), beta=1.5); n, v = c['n'], c['v']
        u = np.linspace(0, 1, n); load = np.clip(c['p'], 0, 1) * (1 - .55 * u)        # unloads along the stroke
        wet = self.hp(self.lp(self.vbp(c['surf'], np.full(n, 450.), .7) + .6 * self.vbp(c['surf'], np.full(n, 1600.), 1), 3500), 120)
        wet *= 1 + .15 * np.sin(2 * np.pi * self.r.uniform(6, 12) * c['t'])          # bristle clumps
        dry = self.hp(self.vbp(self.grains(80 + 500 * v, n, self.burst(.004, 2000, 8000, .001), .6), np.full(n, 3500.), .9), 1500)
        x = (wet * load + dry * (1 - load) ** 2 * 1.4) * c['g']
        tk = self.burst(.004, 700, 1500, .001); x[int(c['pre'] * self.sr):][:len(tk)] += tk * .1
        j = int((c['dur'] + c['pre'] - .03) * self.sr); m = int(.05 * self.sr)
        if j > 0: x[j:j + m] += (self.vbp(self._n(m), np.linspace(1000, 3000, m), 1.5) * self.ad(m, .005, .015))[:n - j] * .25
        return x * lvl * .05, c['at']
    def _tap_ink_brush(self, e, lvl):
        if e['peak'] > 2.5 * self.ref: return self._seal(), e['t0'] + .004
        n = int(.06 * self.sr); return self.lp(self.pink(n, 2), 1200) * self.ad(n, .006, .015) * lvl * .05, e['t0']
    def _seal(self):
        th = self.modal([(95, .06, 0), (170, .04, -4), (260, .025, -8)], .006) * .9
        paper = self.lp(self._n(int(.015 * self.sr)), 2000) * self.ad(int(.015 * self.sr), .001, .005) * .2
        peel = self.hp(self.grains(800, int(.07 * self.sr), self.burst(.002, 2500, 9000, .0004)), 2500) * np.linspace(1, 0, int(.07 * self.sr)) * .08
        x = np.zeros(int(.5 * self.sr)); x[:len(th)] += th; x[:len(paper)] += paper; j = int(.3 * self.sr); x[j:j + len(peel)] += peel
        return x * .35
    def _process_ink_brush(self, e):
        if e.get('sign', 1) > 0 and e['t1'] - e['t0'] < .25: return self._seal(), e['t0'] + .004
        d = max(.3, e['t1'] - e['t0']) + .5; n = int(d * self.sr)           # ink soaking out / a sheet lifted
        return self.bp(self.pink(n, 1.2), 400, 2500) * self.ad(n, .2, d * .5) * .025, e['t0']

    # ================= block print: gouge crunch through lino; brayer, press, peel =================
    def _stroke_block_print(self, e, lvl):
        c = self.friction(e, lvl, .01, .05, .01, .02, rate=(.3, .5)); n, v, p = c['n'], c['v'], c['p']
        fc = 900 * (1.15 - .3 * np.clip(p, 0, 1))                                     # deeper cut = lower
        x = self.lp(self.vbp(c['surf'], fc, .8) + .55 * self.vbp(c['surf'], fc * 2.7, 1.2), 5000)
        crunch = self.vbp(self.grains(60 + 300 * v, n, self.burst(.006, 400, 5000, .0015), .7), np.full(n, 1500.), .7) * 2.2
        x = (x * .7 + crunch) * c['g']
        bite = self.vbp(self._n(int(.012 * self.sr)), np.full(int(.012 * self.sr), 700.), 1) * self.ad(int(.012 * self.sr), .003, .006)
        x[int(c['pre'] * self.sr):][:len(bite)] += bite * .4
        pop = self.modal([(3000, .006, 0), (4700, .004, -6)], .0005) * .5         # chip pops free as the gouge exits
        j = int((c['dur'] + c['pre']) * self.sr); x[j:j + len(pop)] += pop[:n - j]
        return x * lvl * .09, c['at']
    def _tap_block_print(self, e, lvl):
        return self.mix(self.modal([(240, .03, -6), (610, .02, 0), (980, .012, -4)], .002) * .5, self.burst(.02, 400, 5000, .004) * .3) * lvl * .2, e['t0'] + .003
    def _process_block_print(self, e):
        part = e.get('part')
        if part in ('roll', 'press', 'peel'): return self._bp_part(e, part)
        d = float(np.clip(e['t1'] - e['t0'], .35, 1.2)); n = int((d + 1.4) * self.sr); t = np.arange(n) / self.sr
        roll = np.clip(t / .06, 0, 1) * np.clip((d - t) / .1 + 1, 0, 1)
        rumble = self.lp(self.pink(n, 2), 220) * (1 + .2 * np.sin(2 * np.pi * 7 * t))
        tack = self.hp(self.grains(3000, n, self.burst(.0015, 2500, 12000, .0003), .4), 2500)
        x = (rumble * .5 + tack * .5) * roll * .05                                     # brayer: tacky crackle over the roll
        th = self.modal([(65, .12, 0), (140, .07, -4), (310, .04, -8)], .003) * .5; ck = self.burst(.004, 200, 12000, .001) * .1; th[:len(ck)] += ck
        j = int(d * self.sr); x[j:j + len(th)] += th[:n - j]                           # press
        m = int(.9 * self.sr); pl = self.hp(self.grains(np.linspace(300, 2000, m), m, self.burst(.002, 1800, 9000, .0005), .5), 1800)
        pl *= np.sin(np.linspace(0, np.pi, m)) ** .7 * .07; j2 = j + int(.3 * self.sr); x[j2:j2 + m] += pl[:max(0, n - j2)]   # peel
        return x, e['t0']

    def _bp_part(self, e, part):
        d = max(.12, e['t1'] - e['t0'])
        if part == 'press':
            th = self.modal([(65, .12, 0), (140, .07, -4), (310, .04, -8)], .003) * .5; ck = self.burst(.004, 200, 12000, .001) * .1; th[:len(ck)] += ck
            return th, e['t1']                      # the platen lands at the end of the press
        n = int((d + .1) * self.sr); t = np.arange(n) / self.sr; env = np.clip(t / .05, 0, 1) * np.clip((d - t) / .08 + 1, 0, 1)
        if part == 'roll':
            x = self.lp(self.pink(n, 2), 220) * (1 + .2 * np.sin(2 * np.pi * 7 * t)) * .5 + self.hp(self.grains(3000, n, self.burst(.0015, 2500, 12000, .0003), .4), 2500) * .5
            return x * env * .05, e['t0']
        pl = self.hp(self.grains(np.linspace(300, 2000, n), n, self.burst(.002, 1800, 9000, .0005), .5), 1800)
        return pl * np.sin(np.linspace(0, np.pi, n)) ** .7 * .07, e['t0']

    # ================= risograph: the machine's cycle, locked to the passes =================
    def _cycle(self, dur, cov=.5, f0=110.):
        n = int((dur + .5) * self.sr); t = np.arange(n) / self.sr; f0 *= self.r.uniform(.97, 1.03)
        spin = np.clip(t / .6, 0, 1); env = spin * np.clip((dur + .4 - t) / .4, 0, 1)
        fr = f0 * (.6 + .4 * spin); ph = 2 * np.pi * np.cumsum(fr) / self.sr
        motor = sum(10 ** (g / 20) * np.sin(h * ph) for h, g in ((1, 0), (2, -6), (3, -12), (5, -18)))
        gear = self.res(self._n(n), 800, 6) * (1 + np.sin(ph)) * .15
        drum = self.vbp(self.pink(n), np.full(n, 1800.), .7) * (1 - .6 * np.sin(np.pi * 1.6 * t) ** 2) * .35
        x = (motor * .25 + gear + drum) * env * .3
        per = 1 / 1.6
        for k in np.arange(.3, dur, per):                                               # one sheet per drum turn
            j = int(k * self.sr); m = int(.12 * self.sr)
            fw = self.vbp(self._n(m), np.linspace(1500, 4000, m), 1) * self.ad(m, .01, .05) * .2
            cl = self.modal([(180, .035, 0), (420, .02, -4), (950, .012, -8)], .003) * .3
            sh = self.hp(self.grains(2500, int(.2 * self.sr), self.burst(.0015, 3000, 12000, .0003)), 3000) * np.linspace(1, 0, int(.2 * self.sr)) * .05 * (.4 + cov)
            for s, o in ((fw, 0), (cl, int(.1 * self.sr)), (sh, int(.13 * self.sr))):
                if j + o < n: x[j + o:j + o + len(s)] += s[:n - j - o]
        return x
    def _stroke_risograph(self, e, lvl): return self._cycle(max(.6, e['t1'] - e['t0']), lvl) * .5, e['t0'] - .3
    def _tap_risograph(self, e, lvl): return None, 0
    def _process_risograph(self, e):
        x = self._cycle(max(.8, e['t1'] - e['t0']), 1.0) * .8
        knock = self.modal([(140, .05, 0), (330, .03, -4)], .004) * .3; j = len(x) - int(.3 * self.sr)
        x[j:j + len(knock)] += knock[:len(x) - j]; return x, e['t0'] - .3

    # ================= embroidery: needle through a taut hoop, thread drawn through =================
    def _stitch(self, ell=.04, front=True):
        f1 = 620 * self.r.uniform(.94, 1.06) * (1 if front else .92)
        prick = self.hp(self._n(int(.0015 * self.sr)), 4000) * .3
        mem = self.modal([(f1, .035, -20), (f1 * 1.59, .022, -6), (f1 * 2.14, .015, -10), (f1 * 2.30, .012, -14), (1400, .018, -20)], .002)
        m = int(np.clip(120 + ell * 4000, 120, 500) / 1000 * self.sr); u = np.linspace(0, 1, m)
        pull = self.vbp(self.surface(.6 + .6 * u), 2200 * (1 + .25 * u), 1.5) * np.sin(np.pi * u) ** .6 * .35
        sq = self.vbp(self._n(m), np.full(m, 3100.), 12) * (self.r.random(m) < 45 / self.sr).cumsum() % 2 * .05
        tug = self.modal([(180, .04, 0), (310, .025, -4)], .004) * .25
        gap = int(.04 * self.sr); x = np.zeros(len(mem) + gap + m + len(tug))
        x[:len(prick)] += prick; x[:len(mem)] += mem; x[len(mem) + gap:len(mem) + gap + m] += pull + sq; x[-len(tug):] += tug
        return x
    def _stroke_embroidery(self, e, lvl):
        s = np.array(e['samples']); d = np.r_[0, np.cumsum(np.hypot(np.diff(s[:, 1]), np.diff(s[:, 2])))]
        ts = list(np.interp(np.arange(0, d[-1], .03), d, s[:, 0])) if d[-1] > .03 else []
        t = e['t0']
        while t <= e['t1']: ts.append(t); t += self.r.uniform(.16, .26)     # a growing fill: stitches keep coming
        ts = self.one_tool(np.unique(np.round(ts, 3)), .14); rate = len(ts) / max(.1, e['t1'] - e['t0'])
        n = int((e['t1'] - e['t0'] + .7) * self.sr); x = np.zeros(n)
        for i, v in enumerate(ts):
            st = self._stitch(.03 if rate > 4 else .06, i % 2 == 0) * (.6 if rate > 4 else 1)
            j = int((v - e['t0'] + self.r.uniform(0, .008)) * self.sr); x[j:j + len(st)] += st[:max(0, n - j)]
        return x * lvl * .25, e['t0']
    def _tap_embroidery(self, e, lvl):
        return (self._stitch() * lvl * .2, e['t0'] + .003) if self.one_tool([e['t0']], .14) else (None, 0)
    def _process_embroidery(self, e):
        f1 = 620; th = self.modal([(f1, .07, -6), (f1 * 1.59, .044, -6), (f1 * 2.14, .03, -10), (180, .08, 0)], .006) * .4
        n = int(.8 * self.sr); x = np.zeros(n); x[:len(th)] += th
        sn = self._snip(3500) * .5; j = int(.45 * self.sr); x[j:j + len(sn)] += sn[:n - j]   # fabric drummed taut, thread snipped
        return x * .6, e['t0']

    # ================= cut paper: scissors or knife; layers lift, land, unfold =================
    def _snip(self, fc=4300):
        m = int(self.r.uniform(.06, .12) * self.sr); u = np.linspace(0, 1, m)
        shear = self.hp(self.vbp(self._n(m), fc * (.7 + .55 * u), 1.2), 1500) * self.ad(m, .002, .05)
        fib = self.hp(self.grains(2500, m, self.burst(.001, 3000, 12000, .0002), .6), 3000) * .5
        piv = self.modal([(3400, .03, 0), (5900, .018, -4), (8200, .01, -8)], .0004) * .4
        x = np.zeros(m + len(piv)); x[:m] += (shear + fib) * np.sin(np.pi * u) ** .3; x[m - 20:m - 20 + len(piv)] += piv[:len(x) - m + 20]
        return x
    def _stroke_cut_paper(self, e, lvl):
        s = np.array(e['samples']); d = np.r_[0, np.cumsum(np.hypot(np.diff(s[:, 1]), np.diff(s[:, 2])))]
        dur = e['t1'] - e['t0']; tool = self.tool or ('scissors' if d[-1] > .1 and dur > .4 else 'knife')
        if tool == 'scissors':
            n = int((dur + .3) * self.sr); x = np.zeros(n)
            ts = np.interp(np.arange(0, d[-1], .06), d, s[:, 0]) if d[-1] > .06 else [e['t0']]
            ts = self.one_tool(ts, .17)                                                   # a blade cycle takes >=170 ms
            for v in ts:
                sn = self._snip(); j = int((v - e['t0']) * self.sr); x[j:j + len(sn)] += sn[:max(0, n - j)]
            return x * lvl * .2, e['t0']
        c = self.friction(e, lvl, .005, .03, .003, .02, rate=(.5, .9), beta=.7); n, v = c['n'], c['v']
        x = self.vbp(c['surf'], np.full(n, 2800.), 2.5) + .5 * self.vbp(c['surf'], np.full(n, 6000.), 2)
        x += self.hp(self.grains(150 + 400 * v, n, self.burst(.002, 3000, 10000, .0005), .6), 2500) * .7
        x += self.res(x, 350, 3) * .1
        return x * c['g'] * lvl * .07, c['at']
    def _tap_cut_paper(self, e, lvl):
        return (self._snip() * lvl * .15, e['t0'] + .003) if self.one_tool([e['t0']], .17) else (None, 0)
    def _rustle(self, n, rate=80, mult=1.0):
        burst_gate = (self.lp(self._n(n), 6) > 0).astype(float)                       # clustered: runs then gaps
        g = self.grains(rate * burst_gate * 2, n, self.burst(.005, 800, 9000, .0015), .8)
        return sum(self.vbp(g, np.full(n, f * mult * self.r.uniform(.8, 1.2)), 1.5) for f in (1200, 2800, 5500))
    def _process_cut_paper(self, e):
        d = float(np.clip(e['t1'] - e['t0'], .3, 1.5)); n = int((d + .35) * self.sr)
        x = self._rustle(n, 60 + 80 * np.linspace(0, 1, n)) * self.ad(n, .08, d * .7) * .25
        land = self.lp(self._n(int(.04 * self.sr)), 3000) * self.ad(int(.04 * self.sr), .001, .01) * .25
        shf = self.lp(self._n(int(.15 * self.sr)), 2500) * self.ad(int(.15 * self.sr), .02, .05) * .06
        j = int(d * self.sr); x[j:j + len(land)] += land[:n - j]; x[j:j + len(shf)] += shf[:n - j]
        return x, e['t0']

    # ================= engraving: burin through copper, one shared plate rings =================
    def _stroke_engraving(self, e, lvl):
        steel = self.tool == 'steel'
        c = self.friction(e, lvl, .005, .04, .004, .03, rate=(.3, .4), beta=.6); n, v, p = c['n'], c['v'], c['p']
        fc = (5500 if steel else 3800) * (1 - .15 * np.clip(p, 0, 1))
        x = self.hp(self.vbp(c['surf'], fc, 3 if steel else 2) + .5 * self.vbp(c['surf'], fc * 1.84, 2.5), 1500)
        chat = 1 - .3 * (1 + .5 * np.clip(p, 0, 1)) * (self.grains(80 + 120 * (1 - np.clip(p, 0, 1)), n, np.ones(int(.002 * self.sr))) > 0)
        x = x * chat * c['g']
        if steel and self.r.random() < .05:
            m = int(.1 * self.sr); tt = np.arange(m) / self.sr
            x[:m] += np.sin(2 * np.pi * 4000 * (tt + .02 / 18 * np.sin(2 * np.pi * 18 * tt))) * np.sin(np.pi * tt / tt[-1]) * .02
        fl = self.modal([(4800, .012, 0), (7600, .007, -4)], .0003) * .4; j = int((c['dur'] + c['pre']) * self.sr); x[j:j + len(fl)] += fl[:n - j]
        return x * lvl * .05, c['at']
    def _tap_engraving(self, e, lvl): return self.modal([(4800, .012, 0), (7600, .007, -4)], .0003) * lvl * .04, e['t0'] + .003
    def shared_engraving(self, out):
        # one plate on a leather sandbag: every cut excites the same damped inharmonic modes (the metal cue)
        modes = (610, 1180, 1730, 2490, 3320, 4410, 5260, 6900); wet = np.zeros_like(out)
        for f in modes:
            q = self.r.uniform(60, 150)
            for ch in (0, 1): wet[:, ch] += self.res(out[:, ch], f * self.r.uniform(.98, 1.02), q)
        return out + wet * .25
    def _process_engraving(self, e):
        d = float(np.clip(e['t1'] - e['t0'], .6, 2.5)); n = int((d + 1.2) * self.sr); t = np.arange(n) / self.sr
        run = np.clip(t / .2, 0, 1) * np.clip((d - t) / .25 + 1, 0, 1)
        grind = (self.lp(self.pink(n, 2), 300) * (1 + .25 * np.sin(2 * np.pi * 3 * t)) + self.bp(self.grains(40, n, self.burst(.003, 800, 2000, .001)), 800, 2000) * .5) * run * .12
        for k in np.arange(.2, d, .75):                                                 # star-wheel ratchet
            cl = self.modal([(140, .08, 0), (360, .04, -4), (820, .02, -8)], .003) * .25; j = int(k * self.sr); grind[j:j + len(cl)] += cl[:n - j]
        m = int(1.0 * self.sr); pl = self.lp(self.grains(np.linspace(200, 900, m), m, self.burst(.003, 1500, 6000, .001)), 6000) * np.sin(np.linspace(0, np.pi, m)) * .06
        j = int(d * self.sr) + int(.15 * self.sr); grind[j:j + m] += pl[:max(0, n - j)]   # damp paper peeled off the plate
        return grind, e['t0']
    def shared(self, out):
        f = getattr(self, 'shared_' + self.style.replace('-', '_'), None); return f(out) if f else out

    # ================= dither: the device; pitches from the music's key, exact timing =================
    def _blip(self, f, dur=.003, pw=.25, g=1.0):
        n = int(max(dur, .0015) * self.sr); ph = (np.arange(n) * f / self.sr) % 1
        return self.lp((ph < pw) * 2. - 1, 6000) * self.ad(n, .0003, dur / 2) * g
    def _rowpitch(self, y):
        k = sorted(self.key); i = int(np.clip((1 - y) * (len(k) * 2 - 1), 0, len(k) * 2 - 1)); return k[i % len(k)] * 2 ** (i // len(k) + 1)
    def _stroke_dither(self, e, lvl):
        tool = self.tool or 'pixel'; s = np.array(e['samples']); dur = e['t1'] - e['t0']; n = int((dur + .05) * self.sr)
        if tool == 'thermal':
            fr = 300 + 900 * np.clip(self.curve(e, 3, n) / self.vref, 0, 1); ph = 2 * np.pi * np.cumsum(fr) / self.sr
            x = self.bp(np.sin(ph) + .3 * np.sin(3 * ph) + .16 * np.sin(5 * ph), 600, 4000)
            x += self.res(x, 230, 10) * .1 + self.res(x, 540, 10) * .1
            return x * np.clip(np.arange(n) / 200, 0, 1) * lvl * .025, e['t0']
        x = np.zeros(n); amt = s[:, 4]; tt = e['t0']                                    # pixel / crt: ticks per block, pitched by row
        while tt < e['t1']:
            y = np.interp(tt, s[:, 0], s[:, 2]); a = np.interp(tt, s[:, 0], amt) / (amt.max() + 1e-9)
            b = self._blip(self._rowpitch(y), .003 if tool == 'crt' else .02, .125 + .375 * a, .7 + .3 * a)
            j = int((tt - e['t0']) * self.sr); x[j:j + len(b)] += b[:n - j]
            tt += 1 / (20 + 40 * np.log1p(a * 4))
        return x * lvl * .04, e['t0']
    def _tap_dither(self, e, lvl): return self._blip(self._rowpitch(e['samples'][0][2]), .02, .25) * lvl * .05, e['t0']
    def _process_dither(self, e):
        tool = self.tool or 'pixel'; d = max(.2, e['t1'] - e['t0'])
        if tool == 'thermal':                                                           # tear and snap
            m = int(.2 * self.sr); x = self.hp(self.grains(3000, m, self.burst(.001, 2000, 12000, .0002)), 2000) * np.linspace(.3, 1, m) * .1
            return np.r_[x, self.burst(.01, 1500, 8000, .002) * .3], e['t1']
        if tool == 'crt':                                                               # degauss thoom
            n = int(1.0 * self.sr); t = np.arange(n) / self.sr; f = 120 * np.exp(-t * .9) + 50
            return np.sin(2 * np.pi * np.cumsum(f) / self.sr) * (1 + .5 * np.sin(2 * np.pi * 60 * t)) * self.ad(n, .02, .3) * .08, e['t0']
        k = sorted(self.key); x = np.concatenate([self._blip(k[i] * 4, .05, .25, .8) for i in (0, 2, 4)])   # confirm arpeggio in key
        return x * .05, e['t1']
