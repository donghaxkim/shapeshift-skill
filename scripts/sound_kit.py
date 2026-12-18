"""Loop-safe sound synthesis. Import it, build cues on a timeline of length T, write a WAV.

    import sys; sys.path.insert(0, '<skill>/scripts'); from sound_kit import *
    k = Kit(T=6.0)
    dry = k.room() + k.swish(.66, 1.5, .06) + k.bell(783.99, 2.30, 1.3, .05) + k.bells_run(2.95, 16, .018)
    k.write('sound.wav', dry)

Every envelope wraps around the loop ((t - at) % T) and the reverb is circular, so tails cross the seam.
Notes: use an original figure (e.g. a pentatonic run), never a melody from a song or carol."""
import numpy as np, wave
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
    def reverb(self, x, decay=1.6, wet=.28, seed=1):
        L = int(decay * self.sr); k = np.arange(L) / self.sr
        ir = np.random.default_rng(seed).normal(0, 1, L) * np.exp(-k * 6.9 / decay); ir = self.lp(ir, .7); ir /= np.sqrt((ir ** 2).sum())
        ir = np.pad(ir, (0, max(0, self.N - L)))[:self.N]
        return x * (1 - wet) + np.fft.irfft(np.fft.rfft(x) * np.fft.rfft(ir), self.N) * wet
    def write(self, path, dry, peak=.85):
        st = np.stack([self.reverb(dry, seed=1), self.reverb(dry, seed=2)], 1); st /= np.abs(st).max() / peak
        with wave.open(path, 'wb') as f:
            f.setnchannels(2); f.setsampwidth(2); f.setframerate(self.sr); f.writeframes((st * 32767).astype('<i2').tobytes())
        x = st[:, 0]; n = int(.02 * self.sr); db = lambda s: 20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9)
        print(f'wrote {path}; seam {db(x[-n:]):.1f} / {db(x[:n]):.1f} dB')
