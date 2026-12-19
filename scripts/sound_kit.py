"""Loop-safe sound synthesis. Import it, build cues on a timeline of length T, write a WAV.

    import sys; sys.path.insert(0, '<skill>/scripts'); from sound_kit import *
    k = Kit(T=6.0)
    dry = k.room() + k.swish(.66, 1.5, .06) + k.bell(783.99, 2.30, 1.3, .05) + k.bells_run(2.95, 16, .018)
    k.write('sound.wav', dry)

Every envelope wraps around the loop ((t - at) % T) and the reverb is circular, so tails cross the seam.
Pick the palette from the idea and the art style (references/sound.md), not from the occasion alone:
    k.pluck, k.marimba, k.glass, k.musicbox, k.kalimba, k.piano, k.bowed, k.bell, k.gong (tuned voices)
    k.brass, k.fanfare, k.snare, k.drum_roll, k.timpani, k.fife, k.whistle, k.organ, k.choir, k.sleigh,
    k.bodhran, k.tanpura, k.tabla, k.theremin (occasion voices: choose by the occasion's own music, references/sound.md)
    k.paper, k.pencil, k.brush, k.ceramic, k.felt, k.match, k.crackle, k.click, k.thump, k.swish (materials)
    scale('D', 'dorian') gives frequencies; vary root, mode, tempo and register between pieces.
Notes: write an original figure, never a melody from a song or carol.

The material layer is NOT hand-placed any more: scripts/foley_score.py reads the strokes off the filmed loop and
renders the art style's own sound on them (scripts/foley.py). Pass it as k.write(path, music, foley=k.read(...)).
The material methods below (paper, pencil, brush, ...) remain for small extra cues the score can't see."""
import numpy as np, wave

NOTES = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
MODES = {'major': [0, 2, 4, 5, 7, 9, 11], 'minor': [0, 2, 3, 5, 7, 8, 10], 'dorian': [0, 2, 3, 5, 7, 9, 10], 'lydian': [0, 2, 4, 6, 7, 9, 11],
         'mixolydian': [0, 2, 4, 5, 7, 9, 10], 'pentatonic': [0, 2, 4, 7, 9], 'minor_pent': [0, 3, 5, 7, 10], 'whole_tone': [0, 2, 4, 6, 8, 10],
         'hirajoshi': [0, 2, 3, 7, 8], 'harmonic_minor': [0, 2, 3, 5, 7, 8, 11]}

def scale(root='C', mode='major', octave=4, n=8):
    """n ascending frequencies of a mode from root in the given octave (A4 = 440)."""
    st = MODES[mode]; base = NOTES[root] + 12 * (octave + 1) - 69
    return [440 * 2 ** ((base + st[i % len(st)] + 12 * (i // len(st))) / 12) for i in range(n)]
from scipy.signal import lfilter

class Kit:
    def __init__(self, T, sr=48000, seed=1):
        self.T, self.sr = T, sr; self.N = int(T * sr); self.t = np.arange(self.N) / sr; self.rng = np.random.default_rng(seed)
    def env(self, attack, decay, at):
        tt = (self.t - at) % self.T; return (1 - np.exp(-tt / max(attack, 1e-4))) * np.exp(-tt / decay)
    def noise(self): return self.rng.normal(0, 1, self.N)
    def lp(self, x, a): return lfilter([1 - a], [1, -a], x)
    def hp(self, x, a): return x - self.lp(x, a)
    def ss(self, x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
    def room(self, g=.015): return self.lp(self.noise(), .995) * g
    def swish(self, a, b, g, bright=.6):
        w = self.ss((self.t - a) / ((b - a) * .45)) * (1 - self.ss((self.t - a - (b - a) * .55) / ((b - a) * .45)))
        return self.lp(self.hp(self.noise(), .97), bright) * w * g
    def bell(self, f, at, decay, g, partials=((1, 1), (2.76, .32), (5.4, .12), (8.9, .05))):
        return sum(np.sin(2 * np.pi * f * k * self.t) * gg * self.env(.002, decay / (1 + k * .7), at) for k, gg in partials) * g
    def click(self, at, g=.06): return self.hp(self.noise(), .3) * self.env(.0005, .01, at) * g + np.sin(2 * np.pi * 160 * self.t) * self.env(.002, .06, at) * g * 1.3
    def thump(self, at, f=95, g=.25): return np.sin(2 * np.pi * f * self.t) * self.env(.002, .09, at) * g
    def bells_run(self, start, n, g, gap=(.07, .13)):
        return sum(self.hp(self.noise(), .4) * self.env(.001, .05, a) * g for a in np.cumsum(self.rng.uniform(*gap, n)) + start)
    def pad(self, freqs, a, b, g, fade=.5):
        w = self.ss((self.t - a) / fade) * (1 - self.ss((self.t - b) / fade))
        return sum(np.sin(2 * np.pi * f * self.t) * gg for f, gg in freqs) * w * g
    # --- placing one-shot sounds so they wrap around the loop ---
    def place(self, sig, at):
        out = np.zeros(self.N); s = sig[:self.N]; i = int((at % self.T) * self.sr)
        out[:len(s)] = s; return np.roll(out, i)
    def _tt(self, dur): return np.arange(int(dur * self.sr)) / self.sr
    def _partials(self, f, at, g, parts, dur):
        tt = self._tt(dur); x = sum(np.sin(2 * np.pi * f * r * tt) * a * np.exp(-tt / d) for r, a, d in parts)
        return self.place(x * (1 - np.exp(-tt / .002)) * g, at)
    # --- tuned voices ---
    def pluck(self, f, at, g=.2, decay=.996, bright=.5, dur=2.0):
        """Karplus-Strong string: harp/guitar/pizzicato. bright 0..1."""
        n = max(2, int(self.sr / f)); buf = self.rng.uniform(-1, 1, n); out = np.zeros(int(dur * self.sr))
        for i in range(len(out)):
            j = i % n; out[i] = buf[j]; buf[j] = decay * (bright * buf[j] + (1 - bright) * .5 * (buf[j] + buf[(j + 1) % n]))
        return self.place(out * g, at)
    def marimba(self, f, at, g=.2): return self._partials(f, at, g, ((1, 1, .35), (3.93, .35, .08), (9.2, .1, .02)), 1.2)
    def glass(self, f, at, g=.12): return self._partials(f, at, g, ((1, 1, 1.8), (2.32, .5, 1.1), (4.25, .3, .6), (6.63, .15, .35)), 3.0)
    def musicbox(self, f, at, g=.12): return self._partials(f, at, g, ((1, 1, .9), (3.0, .25, .25), (6.7, .12, .08)), 2.0)
    def kalimba(self, f, at, g=.18): return self._partials(f, at, g, ((1, 1, .7), (5.4, .3, .05), (13.1, .1, .02)), 1.5)
    def piano(self, f, at, g=.15):
        x = self._partials(f, at, g, tuple((k, 1 / k ** 1.3, 1.6 / k ** .6) for k in range(1, 8)), 3.0)
        return x + self.place(self.hp(self.rng.normal(0, 1, 1200), .5) * np.exp(-np.arange(1200) / 150) * g * .15, at)
    def gong(self, f, at, g=.25, tail=2.6):
        """A chau gong: inharmonic partials with a slow bloom (the higher ones swell after the strike) and a long tail."""
        tt = self._tt(tail + .3); x = np.zeros_like(tt)
        for r, a, d, bloom in ((1, 1, tail, .0), (1.48, .55, tail * .7, .08), (2.05, .45, tail * .55, .15), (2.68, .3, tail * .4, .25), (3.2, .22, tail * .3, .3)):
            x += np.sin(2 * np.pi * f * r * tt * (1 + .004 * np.exp(-tt / .4))) * a * np.exp(-tt / d) * (1 - np.exp(-tt / max(bloom, .003)))
        hit = self.lp(self.rng.normal(0, 1, len(tt)), .9) * np.exp(-tt / .02) * .3
        return self.place((x + hit) * g, at)
    def bowed(self, f, a, b, g=.06, vib=5.0):
        """A sustained bowed string or voice from a to b, with vibrato and a soft bow-noise."""
        w = self.ss((self.t - a) / .3) * (1 - self.ss((self.t - b) / .4)); ph = 2 * np.pi * f * self.t + .004 * f * np.sin(2 * np.pi * vib * self.t) / vib
        x = sum(np.sin(ph * k) / k ** 1.5 for k in range(1, 7)) + self.lp(self.noise(), .9) * .15
        return x * w * g
    # --- occasion voices: pick by the occasion's own music (references/sound.md, "The music comes from the occasion") ---
    def _win(self, a, b, att=.04, rel=.12):
        return self.ss((self.t - a) / att) * (1 - self.ss((self.t - b) / rel))
    def brass(self, f, a, b, g=.06, voices=3, bright=1.0):
        """A brass section note (trumpets/horns): sawtooth-rich tone whose brightness blooms on the attack ('blat'), slight detune."""
        w = self._win(a, b, .03, .15); tt = np.clip(self.t - a, 0, None)
        br = (.35 + .65 * (1 - np.exp(-tt / .05))) * bright * (1 - .25 * self.ss(tt / .6)) + .2
        x = 0
        for v in range(voices):
            ph = 2 * np.pi * f * (1 + (v - (voices - 1) / 2) * .0025) * self.t + .002 * f * np.sin(2 * np.pi * 5.2 * self.t) * self.ss(tt / .4) / 5.2
            x = x + sum(np.sin(ph * k) / k * np.exp(-k / (1.5 + 9 * br)) for k in range(1, 16) if f * k < self.sr / 2.2)
        return x * w * g / voices
    def fanfare(self, notes, start, step=.18, g=.06, hold=.14):
        """A short brass call: notes (freqs) one per step, the last held a little longer. Write your own figure."""
        x = 0
        for i, f in enumerate(notes):
            a = start + i * step; x = x + self.brass(f, a, a + (hold if i < len(notes) - 1 else hold * 3), g)
        return x
    def snare(self, at, g=.12, wires=1.0):
        """One snare stroke: drumhead body (~185 Hz) plus a bright buzz of wires."""
        tt = self._tt(.35); body = np.sin(2 * np.pi * 185 * tt * (1 + .08 * np.exp(-tt / .01))) * np.exp(-tt / .06)
        buzz = self.hp(self.rng.normal(0, 1, len(tt)), .55) * np.exp(-tt / (.07 * wires + .02)) * wires
        return self.place((body * .7 + buzz) * (1 - np.exp(-tt / .0008)) * g, at)
    def drum_roll(self, a, b, g=.07, rate=26, swell=True):
        """A snare roll (marching, fife-and-drum, fanfare lead-in): strokes at `rate`/s, crescendo if swell."""
        x = 0; n = int((b - a) * rate)
        for i in range(n):
            u = i / max(1, n - 1); x = x + self.snare(a + i / rate + self.rng.uniform(-.004, .004), g * ((.35 + .65 * u) if swell else 1) * self.rng.uniform(.75, 1), .8)
        return x
    def timpani(self, f, at, g=.2):
        """Kettledrum: tuned membrane modes, a soft mallet; for a ceremonial hit or a roll's landing."""
        return self._partials(f, at, g, ((1, 1, .9), (1.5, .55, .7), (1.99, .35, .5), (2.44, .2, .35), (2.9, .1, .25)), 2.5)
    def fife(self, f, a, b, g=.05, vib=5.5):
        """Fife or flute: near-sine with a little 2nd harmonic, breath noise, delayed vibrato, a tongued start."""
        w = self._win(a, b, .025, .08); tt = np.clip(self.t - a, 0, None); v = .006 * f * self.ss((tt - .15) / .3) * np.sin(2 * np.pi * vib * self.t) / vib
        ph = 2 * np.pi * f * self.t + 2 * np.pi * v
        breath = self.lp(self.hp(self.noise(), .8), .6) * .12
        tongue = self.hp(self.noise(), .5) * self.env(.0005, .012, a) * .4
        return (np.sin(ph) + .18 * np.sin(2 * ph) + .05 * np.sin(3 * ph) + breath) * w * g + tongue * g
    def whistle(self, f, a, b, g=.05, cut=True):
        """Tin whistle with an Irish 'cut' (a 25 ms grace note above) on the attack."""
        x = self.fife(f, a, b, g, vib=6.0)
        if cut: x = x + self.fife(f * 2 ** (3 / 12), a - .03, a, g * .8)
        return x
    def organ(self, freqs, a, b, g=.05, stops=((1, 1), (2, .6), (3, .3), (4, .35), (8, .12))):
        """Pipe/church or drawbar organ chord: freqs held a..b, flue harmonics, a small key 'chiff'."""
        w = self._win(a, b, .05, .25)
        x = sum(np.sin(2 * np.pi * f * k * self.t) * gg for f in freqs for k, gg in stops if f * k < self.sr / 2.2)
        chiff = sum(self.hp(self.noise(), .7) * self.env(.002, .03, a) for _ in range(1)) * .2
        return (x / max(1, len(freqs)) + chiff) * w * g
    def choir(self, freqs, a, b, g=.04, vowel='a', voices=4):
        """A choir 'aah'/'ooh' pad: detuned voices of a buzzy source through vowel formants, slow swell."""
        F = {'a': ((800, 1), (1150, .5), (2900, .25)), 'o': ((450, 1), (800, .45), (2830, .1)), 'u': ((325, 1), (700, .3), (2530, .05))}[vowel]
        w = self._win(a, b, .35, .5); x = 0
        for f in freqs:
            for v in range(voices):
                ff = f * (1 + self.rng.uniform(-.004, .004)); vib = .003 * ff * np.sin(2 * np.pi * self.rng.uniform(4.5, 5.5) * self.t + v) / 5
                ph = 2 * np.pi * ff * self.t + 2 * np.pi * vib
                x = x + sum(np.sin(ph * k) / k * sum(gg * np.exp(-((ff * k - fc) / (fc * .12)) ** 2) for fc, gg in F) for k in range(1, 30) if ff * k < 4500)
        return x * w * g * 8 / max(1, voices * len(freqs))
    def sleigh(self, a, b, g=.04, rate=5.0):
        """Sleigh bells / jingles shaken at `rate`/s: clusters of small bright metallic pings."""
        x = 0; tt = self._tt(.25)
        for s0 in np.arange(a, b, 1 / rate):
            for _ in range(6):
                f = self.rng.uniform(4200, 9000); x = x + self.place(np.sin(2 * np.pi * f * tt) * np.exp(-tt / self.rng.uniform(.04, .1)) * self.rng.uniform(.3, 1), s0 + self.rng.uniform(0, .03))
        return x * g / 3
    def bodhran(self, at, g=.2, low=True):
        """Frame drum (bodhrán, daf, tar): a low skin thump (low=True) or a higher rim/top-end tap."""
        f = 85 if low else 210; tt = self._tt(.5)
        body = np.sin(2 * np.pi * f * tt * (1 + .15 * np.exp(-tt / .015))) * np.exp(-tt / (.18 if low else .07))
        skin = self.lp(self.rng.normal(0, 1, len(tt)), .8) * np.exp(-tt / .015) * .4
        return self.place((body + skin) * (1 - np.exp(-tt / .001)) * g, at)
    def tanpura(self, f, a, b, g=.04, cycle=2.4):
        """Tanpura drone (Indian classical): pa-SA-SA-sa plucks around a cycle, buzzing jawari bloom that rises after each pluck."""
        x = 0; tt = self._tt(cycle * 1.6)
        for i, ratio in enumerate((1.5 / 2, 1, 1, .5)):
            for c0 in np.arange(a + i * cycle / 4, b, cycle):
                ff = f * ratio; bloom = 1 - np.exp(-tt / .25)
                tone = sum(np.sin(2 * np.pi * ff * k * tt) / k ** (1.4 - .9 * bloom) for k in range(1, 18) if ff * k < self.sr / 2.2)
                x = x + self.place(tone * np.exp(-tt / (cycle * .8)) * (1 - np.exp(-tt / .003)), c0)
        return x * g * self._win(a, b, .3, .6) / 4
    def tabla(self, at, bol='na', g=.15, f=380):
        """Tabla strokes: 'na'/'tin' (dayan, ringing harmonic membrane at f), 'ge' (bayan, low with a pitch bend up), 'dha' (both)."""
        tt = self._tt(.6); x = np.zeros_like(tt)
        if bol in ('na', 'tin', 'dha'):
            x += sum(np.sin(2 * np.pi * f * k * tt) * a * np.exp(-tt / d) for k, a, d in ((1, 1, .25 if bol == 'tin' else .12), (2, .6, .1), (3, .4, .07), (4, .25, .05)))
        if bol in ('ge', 'dha'):
            ph = 2 * np.pi * np.cumsum(85 * (1 + .35 * (1 - np.exp(-tt / .15)))) / self.sr
            x += np.sin(ph) * np.exp(-tt / .35) * 1.2
        x += self.hp(self.rng.normal(0, 1, len(tt)), .5) * np.exp(-tt / .006) * .3
        return self.place(x * (1 - np.exp(-tt / .0007)) * g, at)
    def theremin(self, f, a, b, g=.05, glide_from=None, vib=6.0):
        """Theremin (Halloween, sci-fi): pure tone with wide vibrato, sliding from glide_from to f."""
        w = self._win(a, b, .12, .3); tt = np.clip(self.t - a, 0, None)
        f0 = glide_from or f; fr = f + (f0 - f) * np.exp(-tt / .35)
        fr = fr * (1 + .012 * np.sin(2 * np.pi * vib * self.t)); ph = 2 * np.pi * np.cumsum(fr) / self.sr
        return (np.sin(ph) + .08 * np.sin(2 * ph)) * w * g
    # --- materials (foley) ---
    def paper(self, at, dur=.3, g=.08, grains=14):
        """Paper crinkle / fold: a burst of short filtered noise grains."""
        x = sum(self.hp(self.noise(), .6) * self.env(.0005, .006, at + u) for u in np.sort(self.rng.uniform(0, dur, grains)))
        return x * g
    def pencil(self, a, b, g=.05):
        w = self.ss((self.t - a) / .05) * (1 - self.ss((self.t - b) / .05)); grit = (self.rng.random(self.N) < .02) * self.rng.normal(0, 1, self.N)
        return self.hp(self.noise() * .3 + grit * 3, .8) * w * g
    def brush(self, a, b, g=.05):
        w = self.ss((self.t - a) / ((b - a) * .4)) * (1 - self.ss((self.t - a - (b - a) * .6) / ((b - a) * .4)))
        return self.lp(self.hp(self.noise(), .9), .35) * w * g
    def ceramic(self, at, g=.1): return self._partials(2100, at, g, ((1, 1, .12), (2.7, .6, .06), (5.1, .3, .03)), .6)
    def felt(self, at, g=.2): return self.place(self.lp(self.rng.normal(0, 1, 4000), .97) * np.exp(-np.arange(4000) / 700) * g * 4, at)
    def match(self, at, g=.1): return self.hp(self.noise(), .5) * self.env(.001, .03, at) * g * 2 + self.lp(self.noise(), .8) * self.env(.02, .5, at + .03) * g * .6
    def crackle(self, a, b, g=.05, rate=25):
        w = (self.t > a) * (self.t < b) * 1.0; pops = (self.rng.random(self.N) < rate / self.sr) * self.rng.uniform(.3, 1, self.N)
        return lfilter([1], [1, -.6], pops) * w * g * 6
    def reverb(self, x, decay=1.6, wet=.28, seed=1):
        L = int(decay * self.sr); k = np.arange(L) / self.sr
        ir = np.random.default_rng(seed).normal(0, 1, L) * np.exp(-k * 6.9 / decay); ir = self.lp(ir, .7); ir /= np.sqrt((ir ** 2).sum())
        ir = np.pad(ir, (0, max(0, self.N - L)))[:self.N]
        return x * (1 - wet) + np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(ir), self.N) * wet
    def read(self, path):
        """A stereo WAV (e.g. foley_score.py's output) as an (N, 2) float array fitted to this loop."""
        with wave.open(path) as f: x = np.frombuffer(f.readframes(f.getnframes()), '<i2').reshape(-1, f.getnchannels()) / 32768
        x = self.stereo(x[:, 0]) if x.shape[1] == 1 else x
        return np.pad(x, ((0, max(0, self.N - len(x))), (0, 0)))[:self.N]
    def stereo(self, x): return x if x.ndim == 2 else np.stack([x, x], 1)
    def desk(self, x):
        """Close-miked foley stays dry: early reflections at 3-9 and 11-17 ms plus a short (0.3 s) tail, HP 200 Hz into it."""
        out = x.copy(); sr = self.sr
        for ms, db in ((5, -14), (8, -16), (13, -20), (16, -22)):
            out += np.roll(x, int(ms * sr / 1000), 0) * 10 ** (db / 20)
        L = int(.35 * sr); k = np.arange(L) / sr; wet = np.zeros_like(x)
        for ch in range(x.shape[1]):
            ir = np.random.default_rng(7 + ch).normal(0, 1, L) * np.exp(-k * 6.9 / .3); ir = np.pad(ir / np.sqrt((ir ** 2).sum()), (0, max(0, self.N - L)))[:self.N]
            hp = x[:, ch] - self.lp(x[:, ch], .974)
            wet[:, ch] = np.fft.irfft(np.fft.rfft(hp) * np.fft.rfft(ir), self.N)
        return out + wet * 10 ** (-24 / 20) * 4
    def limit(self, st, ceil, look=.003, release=.06):
        """Look-ahead peak limiter that wraps around the loop (no click at the seam)."""
        from scipy.ndimage import maximum_filter1d
        w = int(look * self.sr); pk = maximum_filter1d(np.abs(st).max(1), 2 * w + 1, mode='wrap')
        g = np.minimum(1, ceil / (pk + 1e-12)); a = np.exp(-1 / (release * self.sr))
        g2 = np.concatenate([g, g]); sm = lfilter([1 - a], [1, -a], 1 - g2)[self.N:]   # second pass: steady-state across the seam
        g = np.minimum(g, 1 - sm); return st * np.minimum(maximum_filter1d(g, 1, mode='wrap'), 1)[:, None]
    def lufs(self, st):
        """Integrated loudness, ITU-R BS.1770 K-weighting (ungated: fine for short loops)."""
        from scipy.signal import bilinear
        sr = self.sr; f0, G, Q = 1681.97, 3.9998, .7072; K = np.tan(np.pi * f0 / sr); Vh, Vb = 10 ** (G / 20), 10 ** (G / 20) ** .4996
        a0 = 1 + K / Q + K * K; b1 = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0]; a1 = [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
        f0, Q = 38.135, .5003; K = np.tan(np.pi * f0 / sr); a0 = 1 + K / Q + K * K
        b2 = [1, -2, 1]; a2 = [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]
        z = sum(np.mean(lfilter(b2, a2, lfilter(b1, a1, st[:, c])) ** 2) for c in range(st.shape[1]))
        return -.691 + 10 * np.log10(z + 1e-12)
    def write(self, path, dry, foley=None, music_db=0.0, foley_db=-7.0, lufs=-14.0, tp=-1.0):
        """dry: the tuned/music layer (mono or stereo), given the room reverb. foley: stereo from foley.Foley.score,
        kept close and dry (desk ambience), sitting ~7 dB under the music by default. Mastered to -14 LUFS, true peak <= -1 dBTP."""
        dry = self.stereo(np.asarray(dry, float)) if np.ndim(dry) else np.zeros((self.N, 2))
        st = np.stack([self.reverb(dry[:, 0], seed=1), self.reverb(dry[:, 1], seed=2)], 1) if np.abs(dry).max() > 0 else dry
        if foley is not None:
            fo = self.desk(np.asarray(foley, float))
            if np.abs(st).max() > 0:   # foley sits foley_db under the music in loudness, whatever their raw levels
                fo *= 10 ** ((self.lufs(st) + foley_db - music_db - self.lufs(fo)) / 20)
            st = st + fo
        lim = 10 ** (tp / 20)
        for _ in range(8):                                   # loudness up, peaks held by a 3 ms look-ahead limiter
            err = lufs - self.lufs(st)
            if abs(err) < .3: break
            st = self.limit(st * 10 ** (err / 20), lim * .94)
        up = np.abs(np.fft.irfft(np.fft.rfft(st, axis=0), 4 * self.N, axis=0)).max() * 4   # 4x oversampled true peak
        if up > lim: st = st * lim / up
        with wave.open(path, 'wb') as f:
            f.setnchannels(2); f.setsampwidth(2); f.setframerate(self.sr); f.writeframes((np.clip(st, -1, 1) * 32767).astype('<i2').tobytes())
        x = st[:, 0]; n = int(.02 * self.sr); db = lambda s: 20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9)
        print(f'wrote {path}; {self.lufs(st):.1f} LUFS, peak {20*np.log10(np.abs(st).max()+1e-9):.1f} dBFS; seam {db(x[-n:]):.1f} / {db(x[:n]):.1f} dB')
