# Sound research — special-logo media kits

Scope: procedural (numpy/scipy, 48 kHz) foley that sounds like the physical medium, driven by stroke data.
Notation: BP = band-pass (2nd-order unless stated), LP/HP = Butterworth, fc = cutoff/centre, Q = quality factor.
"Stroke data" assumed available per frame: position (x,y), speed v (px/s, normalise to v_n = v / v_ref with v_ref ≈ canvas_width/0.6 s), curvature κ / direction-change events, pressure/width p (0–1), stroke start/end times, stroke index, stroke length L, mark type (continuous / discrete).

---

## 0. Shared architecture (applies to every kit)

### 0.1 Three excitation archetypes (re-used by every kit)
1. **Friction/scrape (continuous)** — "phonograph-needle" model (Van den Doel, FoleyAutomatic): a rough surface profile (fractal noise, spectrum ∝ f^β) is read at a rate proportional to tool speed, then passed through resonant filters whose centre moves with speed. Amplitude ∝ √(v·F_normal) (Coulomb friction assumption). Practical numpy form:
   - Base noise: pink/brown blend (β between −1 and −2) generated once per stroke, long enough, **read with a time-varying playback rate r(t)=0.4+0.8·v_n** (cumulative-sum phase, linear interpolation). This makes the grain of the surface physically speed-locked — the most important single realism cue.
   - Resonant colour: 1–3 parallel BP "resons", fc_i(t) = fc_i0·(0.75+0.5·v_n), Q 0.7–4.
   - Gain envelope: g(t)=√(v_n·p) smoothed with a 10–20 ms one-pole.
   - Real scrapers don't follow the surface perfectly: limit sharp profile curvature (tanh soft-clip on the profile's 2nd derivative, or a 5-sample Gaussian smoothing at 44.1 kHz ≈ 6 samples at 48 kHz) or it sounds "unrealistically rough" (Agarwal et al. scraping model).
2. **Particle/impulse train (granular)** — Cook's PhISEM: a stochastic event process where each event adds a short exponentially-decaying noise burst into a shared energy envelope, and the sum is run through the object's resonances. Use for: paper tooth grains, gouge chips, needle punches, dither pixels, riso drum ink texture, scissors fibre tearing. Parameters: event rate λ (Hz, Poisson), burst decay τ (ms), amplitude distribution (log-normal σ≈0.4–0.6), resonator bank.
   - Scratching vs rubbing perceptually differs by impulse statistics: scratching = sparser, larger, more irregular impacts; rubbing = dense, small, smooth distribution (Conan et al.). So: "dry/rough/hard press" → lower λ, higher amplitude variance; "smooth/wet/light" → higher λ, lower variance, lower level.
3. **Modal impact (discrete)** — sum of damped sinusoids y=Σ a_n e^(−d_n t) sin(2π f_n t) (FoleyAutomatic modal model). Use for: pencil tap/lift tick, seal stamp thud, press platen, scissors pivot click, needle hitting hoop, keyboard/relay ticks. 3–8 modes is enough. Excite with a 0.5–2 ms noise or half-sine "contact" pulse (harder material → shorter pulse → brighter).

### 0.2 Stroke → sound event model (generic)
| Stroke feature | Sound event / parameter |
|---|---|
| stroke start (pen-down) | onset transient ("landing"): modal tick or soft noise swell; 0–8 ms attack depending on medium |
| stroke end (pen-up) | release transient ("lift-off"): short tick/flick, 15–40 ms tail; or none for wet media |
| speed v | playback rate of surface noise, BP centre ×(0.75+0.5 v_n), level √v_n, grain rate λ ∝ v |
| pressure / line width p | level (+6 dB from p=0.3→1), LP cutoff down slightly (heavier = darker/broader), more low-body |
| curvature / direction change (κ above threshold or angle >60° within 40 ms) | momentary speed dip (level −3…−6 dB for 20–40 ms) + small "catch" transient at reversal (hatching scribble) |
| stroke length L | short strokes (<80 ms on screen): use transient-only variant; long strokes: full continuous layer with slow (0.5–2 Hz) random level/fc wobble ±1.5 dB / ±8 % |
| x position | equal-power pan, θ = (x/W)·π/2, scaled to ±0.35 width (not hard L/R) |
| y position | optional: tiny brightness tilt (top = +1 dB at 4 kHz) — keep subtle |
| discrete mark (dot, stitch, snip, pixel) | one event per mark, timed to the frame the mark appears |
| stroke index / layer | slow variation of base timbre per layer (e.g. different riso colour pass = slightly different drum pitch) |

### 0.3 Sync to animation (24–60 fps)
- Compute events in **seconds from stroke data**, not in frames; quantising to frames (41.7 ms at 24 fps) smears rhythm. Place continuous-layer envelopes at sample resolution using interpolated stroke speed.
- Perception: audio *lead* is noticed sooner than audio *lag* (hammer/peg: no asynchrony noticed from ~75 ms lead to ~188 ms lag; noise-burst/disc lead thresholds ~80–110 ms; lab detection as small as ~20 ms). Broadcast practice (ITU-R BT.1359) is roughly +45 ms lead / −125 ms lag detectability. Therefore:
  - **Transients**: place the perceptual onset (peak) on the frame the mark first becomes visible, or **0–10 ms late**. Never early by more than ~15 ms.
  - **Continuous friction**: start the noise envelope ~5–15 ms *before* the first visible pixel with a 5–10 ms fade (pre-roll so the attack's rise is complete at the frame), end 20–60 ms after the last pixel (material ring/settle).
  - Any filter with group delay (high-order IIR, long FIR) shifts the onset — use `sosfiltfilt` for offline zero-phase, or measure and compensate.
- Hold/ease frames: if a stroke eases out, the sound must ease too (√v mapping does this automatically); don't let audio continue at constant level while the line decelerates.

### 0.4 Anti-"machine-gun" variation (per event)
- Pitch/resonator fc: ±3–6 % (±50–100 cents) uniform; stitches/snips ±4 %.
- Level: ±2–3 dB (log-normal σ≈0.25 in linear amplitude).
- Filter cutoff: ±10–15 %.
- Duration/decay: ±10–20 %.
- Timing jitter for discrete repeated marks: 0–8 ms (never early beyond 10 ms).
- Never reuse the same noise buffer twice: new RNG seed per event (seeded deterministically from stroke index for reproducibility).
- Round-robin 4–6 pre-rendered variants per discrete event type is an acceptable cheap alternative, but avoid consecutive repeats.
- For dense trains (>15 Hz) use Poisson/jittered intervals (coefficient of variation 0.2–0.5), not a metronome.

### 0.5 Stereo & space
- Pan by x (equal-power), width ±0.35; continuous layers can add a tiny inter-channel decorrelation (two different noise seeds mixed 85/15) so it isn't dead-centre mono.
- Room: very short, dry "desk" ambience — early reflections at 3–9 ms and 11–17 ms, −14/−20 dB, plus a diffuse tail RT60 0.25–0.4 s at −24 dB, HP 200 Hz into the reverb. Foley for close-mic crafts reads as intimate/ASMR; too much reverb destroys it.
- Proximity: close-mic craft sounds have boosted lows (proximity effect) — a low-shelf +2–3 dB @ 150–200 Hz on contact layers (except dither).

### 0.6 Mix under a musical layer
- Foley bus sits **−6 to −10 dB below the music bus** in short-term loudness, but its transients should poke through: duck the music 1–2 dB (sidechain, attack 5 ms, release 120 ms) only on big process-pass events (press, stamp, reveal).
- Spectral carving: dip the music 2–3 dB at 3–6 kHz (where scratch/grain detail lives) instead of raising the foley level.
- Process-pass (press/stamp/reveal) is the "hit": align it to a musical downbeat if the music is tempo-aware; it can reach the music's level.

### 0.7 Loudness & export
- Master target **−14 LUFS integrated** (range −16 to −14), **true peak ≤ −1 dBTP** (YouTube/TikTok/Instagram all observed ≈ −14 LUFS; they turn loud material down, YouTube doesn't boost quiet). LRA ≤ 8 LU for short loops.
- Measure with ITU-R BS.1770 K-weighting (pyloudnorm) and normalise; then a soft limiter (lookahead 2–5 ms, release 50–100 ms) with 4× oversampled true-peak check.
- AAC 48 kHz, 192–256 kbps stereo.

### 0.8 Loop seams
- If the video loops, render audio with **circular convolution / wrap-around tails**: render 1 extra loop of length T, then add the tail past T back onto the start (overlap-add modulo T). Ambient beds: crossfade the bed with a time-shifted copy of itself over 200–500 ms at the seam (equal-power).
- Make the seam a quiet moment (post-reveal hold), and ensure DC offset = 0 and phase-continuous hum oscillators (choose hum frequencies with integer cycles per loop: f = round(f·T)/T).

### 0.9 Common fakeness causes (all kits)
- White noise with a static filter = "radio static". Fix: speed-locked playback rate, moving resonances, pink/brown base.
- Sound runs at constant level while the line accelerates/decelerates.
- Identical transients repeated (machine gun).
- Hard, instant gating at stroke start/end (clicks). Use ≥2 ms ramps, medium-appropriate.
- Too bright (energy >10 kHz) for soft media, or too much low end for small tools — the tool is small; little real energy below 150 Hz except for desk/press thumps.
- Missing the *handling* layer between strokes (silence between strokes sounds synthetic; real recordings have paper shifts, breaths of room tone).
- Reverb on dry close foley.

---

## 1. Pencil (graphite on toothy paper)

**What it sounds like.** Graphite crumbles over paper tooth: a dense, fine grainy hiss with a dry "papery" body. Energy mostly 1–8 kHz with a broad hump ~2–4 kHz; the paper sheet and desk add a soft body resonance at 150–400 Hz (louder if paper is on a hard desk, thin and loud if loose sheet). Harder lead (H) → thinner, brighter, more squeaky-scratchy; soft lead (4B–8B) → smoother, darker, quieter, more "rubbing". Faster strokes → higher pitch of the hiss and louder; slow heavy strokes → audible individual grains (crackle). Hatching = rapid back-and-forth strokes 4–10 Hz with a small catch at each reversal. Shading with the side of the lead = broad, soft, darker whoosh. Start: a light "tap" (lead touches paper, 1–3 ms, small modal tick of desk/paper). End: tiny lift-off flick (brief brightening as pressure drops and speed is still up) then silence. Long scribbles have small irregularities where paper fibres catch.

**Mapping**
| Stroke | Synthesis |
|---|---|
| speed v_n | noise playback rate 0.4+0.8 v_n; BP centres ×(0.75+0.5 v_n); level ∝ √v_n |
| pressure p (line darkness/width) | +6 dB from p 0.3→1; grain amplitude variance ↑ (scratchier); body resonance +3 dB |
| lead hardness (style param: sketch=HB, shading=4B) | HB: main BP 3.2 kHz Q 1.2; 4B: 2.2 kHz Q 0.8, LP 7 kHz, −3 dB |
| direction reversal | 25 ms dip −5 dB + catch transient (2 ms noise burst BP 3 kHz, −12 dB rel.) |
| start | landing tap: modal tick 1.8/3.1/5.4 kHz, decays 8/6/4 ms, −10 dB rel. stroke peak |
| end | lift flick: 10–20 ms rising HP sweep 2→5 kHz then 15 ms fade |
| hatch/short strokes (<120 ms) | short envelope attack 4 ms, release 25 ms |
| shading (wide p) | widen: add 2nd noise seed, BP 1.2 kHz Q 0.6, more LP (5 kHz) |

**Recipe**
- Friction layer: pink noise (β≈−1) speed-resampled; parallel BPs: 900 Hz Q 0.7 (−6 dB), 2.8 kHz Q 1.2 (0 dB), 5.5 kHz Q 1.5 (−8 dB); HP 300 Hz (2nd order); LP 9 kHz.
- Grain layer (PhISEM): Poisson λ = 300 + 900·v_n Hz, burst decay 0.3–0.8 ms, amplitude log-normal σ 0.5, through HP 2 kHz; mix −10 dB under friction (raise to −4 dB for heavy, slow strokes → crackle).
- Paper body: the summed excitation also feeds 2–3 resons at 180, 320, 520 Hz, Q 4, mix −18 dB (desk/paper bloom).
- Envelope: attack 3–5 ms (after tap), release 20–40 ms. Slow wobble: 1.3 Hz random-walk ±1.5 dB.
- Level per stroke: peak around −24 dBFS pre-master.

**Ambient/secondary.** Paper slide/shift between strokes (brown noise LP 1.5 kHz, 150–300 ms, −30 dB, occasional); hand/eraser brushing (rare); quiet room tone (pink noise LP 400 Hz at −50 dB). Optional pencil set down on desk at end: modal 420/1150/2300 Hz wood click, decays 40/25/12 ms.
**Process pass (reveal).** Blowing eraser crumbs / paper lifted: a soft broadband "fff" (LP noise 4 kHz, 300 ms swell) + paper flex (see cut-paper rustle) at −18 dB.
**Fake if:** static white noise; same brightness at all speeds; no reversal catches during hatching; missing landing tap; too loud — real pencil is quiet, should read as ASMR-intimate.

---

## 2. Ink brush (sumi ink on xuan/rice paper)

**What it sounds like.** A loaded wet brush on absorbent paper is very quiet and soft: a low, velvety "shhh" with almost no high treble (energy 300 Hz–4 kHz, rolled off above ~5 kHz), plus a faint wet suction/tack. Rice paper is thin and light; it rustles and flutters slightly, giving a soft papery hiss on top. As the brush unloads (later in stroke, or "flying white" dry-brush 飞白), the sound becomes scratchier, brighter (hair bristles skipping over fibres: 2–7 kHz), more granular and intermittent. Pressure: pressing down (wider line) → fuller, slightly lower, plus a soft squash at the press point; lifting to a tip → thinner and quieter, ends with a soft flick (the "tail" of the stroke). Onset is soft (10–25 ms), not a tap. Hooks (钩) and turns create a brief pressure swell. Seal stamp: dull thump of a stone seal on paper over a felt pad — low (80–250 Hz), short, damped; plus a slight tacky peel on lift.

**Mapping**
| Stroke | Synthesis |
|---|---|
| ink load w (1 at stroke start → decays with length; dry-brush style lower) | wet layer gain ∝ w; dry layer gain ∝ (1−w)²; LP cutoff 3.5 kHz → 8 kHz as w→0 |
| speed | wet layer playback rate 0.3+0.6 v_n; dry-layer grain rate 80+500 v_n Hz |
| pressure / width p | level +5 dB; low BP 400 Hz +3 dB; at press-down points add "squash" |
| width increase events (press) | squash: 40 ms brown-noise swell LP 900 Hz, −12 dB |
| tip lift / taper end | flick: 30–60 ms, HP sweep 1→3 kHz, falling level |
| visible streaks / broken fill (flying white) | gate the dry grains in bursts 15–60 ms, matching gaps in the mark if known |
| start | soft onset: 12–20 ms raised-cosine attack, tiny wet "tk" (band 700–1500 Hz, 4 ms, −20 dB) |

**Recipe**
- Wet layer: brown/pink blend (β≈−1.5), speed-resampled; LP 3.5 kHz (2nd order); BP 450 Hz Q 0.7 (0 dB) + BP 1.6 kHz Q 1 (−4 dB); HP 120 Hz. Slight amplitude modulation 6–12 Hz depth 15 % (bristle clumps). Peak ≈ −30 dBFS (quiet!).
- Dry-brush layer: PhISEM grains, λ as above, decay 0.5–1.5 ms, amplitude σ 0.6 (sparse/irregular = scratching), BP 3.5 kHz Q 0.9 + HP 1.5 kHz.
- Paper flutter (thin sheet): very low-level resons 220 / 410 / 760 Hz Q 6 excited by the summed signal at −20 dB, giving a papery membrane bloom.
- Seal stamp: modal thump 95, 170, 260 Hz, decays 60/40/25 ms, excitation = 6 ms half-sine (soft—felt pad) + 15 ms LP 2 kHz noise for paper contact; second event 200–400 ms later: "peel" = 50–80 ms crackle (grains λ 800 Hz, HP 2.5 kHz, decaying) at −16 dB. Optional pre-event: inking the seal in paste (2 soft dabs, 40 ms LP noise 1.2 kHz).

**Ambient/secondary.** Brush dipping/rinsing (occasional water slosh: LP noise 1.5 kHz with 2–3 droplet "plinks" — sines 1.2–2.5 kHz with upward glide 10 %, decay 30 ms), inkstone grinding (if intro: slow circular friction, brown noise rate-modulated at 0.8 Hz, LP 1.2 kHz) — keep −28 dB. Quiet room, maybe distant wind chime only if music permits.
**Process pass.** The seal stamp is the hit (align to downbeat). Alternative: paper lift with soft rice-paper rustle.
**Fake if:** too bright/scratchy throughout (that's a pencil); hard transient starts; same timbre wet and dry; seal sounds like a woodblock knock (too resonant/high).

---

## 3. Block print (linocut / woodcut)

**What it sounds like.** Three phases:
1. **Carving**: a V/U gouge pushing through lino — a crunchy, rubbery, mid-heavy scrape with chip-breaking ticks. Lino is soft (cork/linseed): energy 400 Hz–5 kHz, dull, with irregular "crunch" grains; warm lino is smoother and quieter, cold lino chunkier. Wood (woodcut) is brighter and crisper with fibre-tearing crackle and resonant block thunks (block body 200–900 Hz). The cut ends with a "flick" as the gouge exits and the chip pops free (bright short tick). Deeper cuts = louder, lower, slower; fine V-gouge lines = thin, brighter.
2. **Inking**: the brayer (rubber roller) on an ink slab/block makes the signature tacky crackle-hiss — a sticky, fizzy, "velcro-ish" sound from ink film splitting: dense fine crackle 2–8 kHz, plus a soft low roll rumble of the roller (80–250 Hz). Rhythm: back-and-forth passes ~1–2 Hz, each 300–600 ms.
3. **Press & peel**: baren rubbing (circular soft friction, 2–3 Hz) or press platen thump/bed roll; then the paper peel — a slow tacky crackle with rising brightness as the sheet lifts, ending in a paper flutter.

**Mapping**
| Stroke | Synthesis |
|---|---|
| carve stroke speed | lino friction playback 0.3+0.5 v_n (gouging is slow); grain λ 60+300 v_n Hz |
| cut width/depth p | level +6 dB, main BP 1.2 kHz → 800 Hz (deeper = lower), grain amplitude ↑ |
| material (lino / wood) | lino: LP 5 kHz, grains decay 1.5 ms; wood: LP 9 kHz, grains 0.6 ms, + fibre crackle bursts, + block modes |
| stroke end | chip pop: 1–2 ms click, BP 3 kHz Q 2, + 10 ms tick; lino −10 dB, wood −6 dB |
| stroke start | gouge bite: 8–15 ms dull push (BP 700 Hz, Q 1) |
| direction change | carvers turn the block not the tool: tiny rotation scrape (block on bench: brown noise LP 600 Hz, 120 ms, −22 dB) |
| ink pass (roller x-position) | pan follows roller; crackle λ 1500–4000 Hz ∝ speed; roller rumble |

**Recipe**
- Carve friction: pink noise speed-resampled; BP 900 Hz Q 0.8 (0 dB), BP 2.4 kHz Q 1.2 (−5 dB); LP 5 kHz (lino). Plus PhISEM crunch grains: decay 1–2 ms, σ 0.7 (irregular), through BP 1.5 kHz Q 0.7; mix −3 dB (crunch is the defining feature). Block body resons (wood) 240 / 610 / 980 Hz Q 8, −16 dB.
- Brayer: crackle grains λ ≈ 3000 Hz (dense), decay 0.2–0.4 ms, HP 2.5 kHz, amplitude σ 0.4, modulated by roller speed; rumble = brown noise LP 220 Hz, AM at roller rotation rate f_rot = v/(π·d) (d≈4 cm → ~5–10 Hz) depth 20 %; sticky "suck" on each direction reversal: 60 ms LP noise 1 kHz swell −14 dB.
- Press: platen thump modal 65 / 140 / 310 Hz, decays 120/70/40 ms, plus 2 ms broadband click (−12 dB). Etching-press bed alternative: see engraving.
- Peel: 0.6–1.2 s crackle, λ rising 300→2000 Hz, HP 1.8 kHz, amplitude rising then falling; final paper flutter (see cut-paper rustle) at −14 dB.

**Ambient/secondary.** Chips brushed away (soft broadband sweep 200 ms, LP 4 kHz), bench creak, tool set down (metal-wood modal tick 2.1/4.7 kHz).
**Process pass.** Brayer roll → press thump → peel reveal (the peel is the money shot; make it 1 s long, crisp).
**Fake if:** carving sounds like pencil (too fine, too continuous) — it needs chunky irregular grains and slower speeds; brayer without the tacky crackle; press thump too boomy (>200 ms) or sub-heavy.

---

## 4. Risograph

**What it sounds like.** A stencil duplicator: a rhythmic mechanical "chunk-whirr" per sheet. The ink drum rotates once per sheet (speeds 60–150 ppm → 1–2.5 Hz cycle), with a pressure roller pressing paper against the drum. Components: motor whir (fundamental ~ 90–140 Hz with gear-mesh harmonics 400–1200 Hz), a per-sheet "fwip" paper feed (pickup roller grabbing, 80–150 ms airy paper slide 1–6 kHz), a dull clack/thump of the pressure roller and the separation claw (low-mid, 200–600 Hz, short), and the paper landing in the tray (soft flap). The ink drum gives a slightly sticky hiss as paper separates from the inked screen. Each colour pass = whole run again with a different drum (in reality drum swap: a clunky latch & slide). Machine has a startup (spin-up whine, pitch glide up over 0.5–1 s) and a wind-down. A malfunction-ish "dry whistle" exists when the drum can't pull ink—avoid it.

**Mapping (riso is machine-driven, not hand-stroke-driven)**
| Animation event | Synthesis |
|---|---|
| colour pass start | spin-up: motor sine-cluster glide 60 %→100 % over 600 ms; drum latch clack before it |
| per-pass "sheet" reveal or scanline sweep | one cycle: feed fwip → drum thump → sticky separation hiss → tray flap |
| sweep speed (rows/s) | motor pitch and cycle rate (ppm) scale together, ±15 % |
| colour index | drum pitch offset per colour (e.g. ×1.00, ×1.04, ×0.97) + slight timbre change (BP centre) |
| ink coverage on that pass (fraction of pixels) | separation hiss level ∝ coverage (−24 → −14 dB) |
| misregistration shake (if animated) | short rattle: 3–5 clacks, 25 ms apart |
| pass end | wind-down glide 100 %→40 %, 400 ms, LP closing 4 → 1 kHz |

**Recipe**
- Motor: sum of sines f0 = 110 Hz and harmonics 2,3,5 (−6,−12,−18 dB) + gear mesh band: noise BP 800 Hz Q 6 AM-modulated at f0, −20 dB; slight 0.3 % random-walk pitch drift; HP 60 Hz. Integer cycles per loop for seamless loops.
- Drum rotation: soft periodic swish (pink noise BP 1.8 kHz Q 0.7) amplitude-modulated at drum rate with 60 % depth, −22 dB.
- Feed fwip: noise burst 120 ms, BP sweep 1.5→4 kHz Q 1, attack 10 ms, decay 80 ms, −14 dB.
- Drum/pressure thump: modal 180 / 420 / 950 Hz, decays 35/20/12 ms; excitation 3 ms; −10 dB.
- Separation hiss: grains λ 2500 Hz decay 0.3 ms HP 3 kHz, 150–250 ms, −18 dB (tacky ink).
- Tray flap: 40 ms LP noise 2 kHz + modal 260 Hz decay 30 ms, −18 dB.
- Per-cycle variation ±3 % timing, ±1.5 dB; the machine is regular — keep timing CV ≤ 0.03 (it *should* be rhythmic, unlike hand media).

**Ambient.** Constant low motor hum bed during the whole sequence (−32 dB), plus room tone. Paper stack riffle at very start (fan-through: grains λ 40 Hz of 15 ms paper flaps, 500 ms).
**Process pass.** Final sheet ejected into tray + the "reveal": a stack being squared (2–3 soft paper-edge knocks on table: modal 140/330 Hz, 50 ms) is a satisfying button.
**Fake if:** sounds like an inkjet (high stepper whine, zips) or laser printer (fan noise); no rhythm; rhythm not locked to the visible pass sweep.

---

## 5. Embroidery

**What it sounds like.** Hand embroidery on a hoop: the hoop acts like a small drum — fabric is taut, so a needle **punch** produces a tiny, dull "tuk"/pop (membrane resonance, 300–1200 Hz depending on tension and hoop size) with a crisp prick at the very front (needle tip piercing weave fibres, 3–6 kHz, 1–2 ms). Then the **thread pull**: a smooth, airy, slightly squeaky friction "zzzip/shhhh" as floss slides through the hole and over fabric, 200–600 ms, rising in pitch/brightness toward the end as it speeds up, ending in a soft tug as it tightens (low "thup" + slight fabric membrane bloom). Satin stitch = rapid alternating punch-from-back/punch-from-front: pairs of pops and short pulls at 1.5–4 Hz. Running/back stitch = several punches loaded on the needle then one long pull. French knot = wrap (tiny metallic-thread rubs) + gentle long pull + soft pop. Machine embroidery (alternative): fast motor + needle bar clatter at 10–20 Hz with a mechanical tick per stitch.

**Mapping**
| Stroke | Synthesis |
|---|---|
| each stitch (discrete mark appears) | punch event at frame where stitch's first end appears |
| stitch length ℓ | pull duration 120–500 ms ∝ ℓ (capped); pull pitch sweep amount ∝ ℓ |
| stitch rate (stitches/s) | if >4/s, merge pulls (shorter, −4 dB) and keep pops; if >10/s switch to machine-embroidery mode |
| fill vs satin vs outline | satin: alternating pan ±0.08 & alternating pop pitch (front/back ×1.0/×0.92); fill: denser, softer pops; outline: longer pulls |
| thread thickness (line width) | pull BP lower and louder with thick floss (2.5 → 1.6 kHz) |
| hoop tension (style constant) | pop pitch: 450 Hz loose → 900 Hz taut |
| stroke end (thread tied off) | knot: tug low-thup + 3 tiny rubs |
| x position | pan (hoop is small; width ±0.25) |

**Recipe**
- Punch: (a) prick = 1.5 ms noise burst HP 4 kHz, −10 dB; (b) membrane = modes at f1 ≈ 620 Hz (450–900 by tension) × circular-membrane ratios 1.00, 1.59, 2.14, 2.30 (Bessel), decays 35/22/15/12 ms, amplitudes 0, −6, −10, −14 dB; excitation 2 ms half-sine. (c) hoop wood: 1 mode 1.4 kHz decay 18 ms −20 dB.
- Pull: pink noise speed-resampled with rate ramping 0.6→1.2 over the pull; BP 2.2 kHz Q 1.5 with fc gliding +25 %; add a faint "squeak": narrow BP Q 12 at 3.1 kHz, −18 dB, intermittent stick–slip (gate at 30–60 Hz random) — a cheap Rath/Rocchesso-style friction cue; envelope attack 30 ms, release 40 ms; ends with tug: modal 180/310 Hz decays 40/25 ms + membrane at −12 dB.
- Machine mode: motor 90–130 Hz cluster + needle ticks (modal 2.8/5.1 kHz, 6 ms) at stitch rate with CV 0.02.

**Ambient.** Hoop tightening screw at start (3 ratcheting ticks), scissors trim at end (borrow cut-paper snip, lower: thread snip fc 3.5 kHz), soft fabric handling (LP noise 2 kHz brushing).
**Process pass.** Hoop removed / fabric tightened: a "drum-like" thump of fabric (membrane modes excited strongly, decay ×2) then the thread snip.
**Fake if:** pops too clicky/digital (missing membrane), all stitches identical, pull without pitch rise, constant rhythm.

---

## 6. Cut paper (scissors, craft knife, jianzhi papercut)

**What it sounds like.**
- **Scissors snip**: blades shear fibres along their closing line — a crisp, bright, short crunch with most energy above ~2 kHz, fast attack and short decay; thin paper = sharper, higher; thick card = duller, louder. Long cuts = repeated open/close cycles (each 150–350 ms), each cycle: a 60–150 ms "kssh" tearing-shear sound whose brightness rises as the cut progresses toward the pivot, ended by a metallic blade "shink"/click when blades meet (pivot click, modal 3–7 kHz, decays 20–50 ms). Opening the blades: faint metal slide.
- **Craft knife**: continuous scoring "zzzt" — narrow-band rip with crackle, brighter and more pitched than pencil (blade on cutting mat: rubbery mat thump, 1.5–6 kHz rip). Curves: slower, with intermittent chatter.
- **Paper handling**: lift, flex, fold creases (sharp crackle burst), layering (soft slap), flutter. Red papercut (thin xuan-like red paper) is light: flappy, high-pitched rustle.

**Mapping**
| Stroke | Synthesis |
|---|---|
| tool (scissors vs knife), style param | scissors = discrete snip cycles; knife = continuous score |
| scissors cut progress | 1 snip per ~cut length 12–25 px (scaled to canvas) or per 180–300 ms of stroke time, whichever slower; snip brightness ramps within cycle |
| cut speed | snip rate (2–6 Hz); knife: playback rate & level |
| curvature (tight curves) | shorter snips (40–70 ms), quieter; knife: more chatter grains |
| paper thickness (style param) | thin: BP 4.5 kHz, −0 dB; card: BP 2.5 kHz + body 600 Hz, +3 dB, longer |
| stroke end / piece freed | drop-out: piece falls (soft slap 40 ms, LP 3 kHz) + flutter |
| fold/crease events | crackle burst 80–150 ms, grains λ 1500 Hz, HP 2 kHz, then crease press (LP noise 600 Hz, 60 ms) |
| piece lift/layering | rustle 200–500 ms |

**Recipe**
- Snip: noise burst 60–120 ms; BP fc sweeps 3→5.5 kHz across burst, Q 1.2; HP 1.5 kHz; grains embedded (λ 2500 Hz, decay 0.2 ms, σ 0.6) for fibre crunch; envelope attack 2 ms, hold, decay 25 ms. Pivot click at end: modes 3.4 / 5.9 / 8.2 kHz, decays 30/18/10 ms, −8 dB rel. snip, random ±5 % freq. Blade-open slide: 50 ms HP 5 kHz noise −24 dB.
- Knife score: pink+white mix speed-resampled, BP 2.8 kHz Q 2.5 + BP 6 kHz Q 2 (−6 dB); chatter grains λ 150+400 v_n Hz; mat body: resons 350 Hz Q 3 −18 dB; start "bite" tick (BP 4 kHz, 3 ms); end lift tick.
- Rustle (PhISEM paper crinkle): events λ 30–120 Hz bursty (Poisson with clustering: run of 3–8 events then gap), each event = 2–8 ms noise burst, through BP bank 1.2 / 2.8 / 5.5 kHz (Q 1.5) with random per-event fc ±20 %; amplitude σ 0.8 (crinkle is very irregular). Thin red paper: shift bank ×1.3, softer.

**Ambient.** Paper sliding on table, occasional scissors set down (metal on wood: modal 1.9/4.4/7.8 kHz decays 60/35/20 ms with a wood thump 220 Hz).
**Process pass.** Unfolding the jianzhi to reveal the symmetric design: 0.8–1.5 s crackly unfold (rustle with crease pops λ rising) ending in a flat slap & a soft "shff" as it's laid flat. Layering pieces = soft paper slaps.
**Fake if:** snips identical; continuous noise where scissors should be discrete; no pivot click; too low (paper cutting is mostly >2 kHz).

---

## 7. Engraving (burin on copper/steel; intaglio)

**What it sounds like.** A burin is pushed (not pulled) through metal, lifting a curl of metal. It's a quiet, fine, **pitched** scrape: a thin high hiss with tonal ringing of the plate (copper plate modes, thin plate → many modes 500 Hz–6 kHz, long-ish decays 0.1–0.6 s if plate is free; damped if on a leather sandbag, which is standard → decays 30–120 ms). Steel is brighter and harder with occasional squeal; copper smoother, more buttery. Line swelling (deeper cut) = slightly louder, lower, more resistance (stick-slip chatter). Stroke end: the burin is flicked out to break off the burr — a tiny bright "tik" with brief plate ring. Engraver rotates the plate on the sandbag for curves (soft leather-on-metal rub, low). Cross-hatching/banknote guilloche: dense regular fine lines — sound becomes a rhythmic series of short, delicate scrapes. Machine-ruled (rose engine / guilloche): steady mechanical ticking + periodic cutter scrape.
Intaglio press: plate inked (dabbed with a dauber: soft thuds, tarlatan wiping: coarse cloth rub), then plate + damp paper + felt blankets through the etching press: heavy steel roller grinding, star-wheel ratchet clicks (spoke wheel turned by hand: slow regular clunks), deep rumble; then the dramatic paper peel from the plate (damp paper — softer, slower crackle than block print).

**Mapping**
| Stroke | Synthesis |
|---|---|
| speed (slow: 0.2–0.5 of pencil) | scrape playback rate 0.3+0.4 v_n; level √v_n |
| line width (swelling = depth) | level +4 dB, main fc −15 %, chatter (stick-slip) rate ↓ and amplitude ↑ |
| metal (copper/steel) | copper: BP 3.8 kHz Q 2, plate modes damped; steel: BP 5.5 kHz Q 3, +squeal probability |
| curves | add plate-rotation rub (LP 500 Hz, 150 ms, −24 dB) when |κ| high |
| stroke end | flick: 1 ms click + plate ring (modes below), −8 dB |
| stroke start | entry bite: 4 ms scrape swell; tiny ring |
| dense hatching / guilloche | events, not continuous: each line a 40–120 ms scrape; rhythm CV 0.1 (engravers are steady) |
| per-stroke | excite the *same* plate resonator (shared plate = coherent, real) |

**Recipe**
- Scrape excitation: white+pink mix (60/40) speed-resampled (metal is brighter than paper), HP 1.5 kHz; BP 3.8 kHz Q 2 (0 dB) + BP 7 kHz Q 2.5 (−6 dB); stick-slip chatter: AM by a jittered pulse train 80–200 Hz, depth 30 % (higher depth for deeper cuts).
- Plate resonator (shared by all strokes): 8 modes, e.g. 610, 1180, 1730, 2490, 3320, 4410, 5260, 6900 Hz (randomised inharmonic, rectangular plate-like), Q 60–150 → decays 40–120 ms (sandbag-damped), mix −14 dB wet. This shared ringing glues the engraving together and is the main "metal" cue.
- Squeal (steel only): rare (p=0.05 per stroke), 60–150 ms sine 3–5 kHz with ±2 % vibrato at 18 Hz, −22 dB.
- Burr flick: modal tik 4.8/7.6 kHz decays 12/7 ms.
- Etching press: roller grind = brown noise LP 300 Hz AM at roller rate + sparse grit grains (λ 40 Hz, BP 1.2 kHz); star-wheel ratchet clunks every 0.6–1 s (modal 140/360/820 Hz, decays 80/40/20 ms); felt compression wheeze (LP noise 900 Hz swell). Duration 1.5–3 s. Peel: damp paper crackle λ 200→900 Hz, LP 6 kHz (wet = darker than block-print peel), 1–1.5 s.

**Ambient.** Burin sharpened on oilstone (optional intro: rhythmic rub 1.5 Hz, BP 2 kHz), loupe/plate handling metal tink, studio room tone. Wiping with tarlatan (coarse cloth: grains λ 600 Hz, BP 1.5 kHz, circular 2 Hz AM).
**Process pass.** Press crank → peel → reveal. Alternatively for a banknote look: a single sharp intaglio "thunk" (heavy press platen: modes 55/120/260 Hz decay 200/90/50 ms) + crisp paper snap.
**Fake if:** no plate ring (sounds like paper); ringing too long/bell-like (plates are damped on sandbag); fast, scribbly timing (engraving is slow and deliberate).

---

## 8. Dither (1-bit / pixel / CRT / e-ink / thermal / ASCII)

Digital-native: the "medium" sound is the device. Choose sub-variant by look; all share **quantised, event-per-pixel-block** behaviour. Key principle: tie sound to *what is revealed per frame* — number of pixels flipped (density), row index (scan position), and block events. Here mechanical randomisation should be small (machines are precise) but timbral variation from data is large.

**Sub-variants**
- **Thermal printer** (receipts): stepper motor buzzing in steps — a tonal, zipping whine (stepper step rate 200–1500 Hz depending on line speed; harmonics), each printed dot line a faint tick; heavier dot coverage → slightly louder/heavier (head energising). Paper tear at end: fast serrated rip (grains λ 3000 Hz, HP 2 kHz, 200 ms, ending in a snap).
- **Dot-matrix**: rapid raspy buzz (print-head pins at 600–1200 Hz impact rate) modulated by text/pixel density, carriage return clunk and line-feed ratchet.
- **CRT**: 15.734 kHz flyback whine (NTSC; 15.625 kHz PAL) — too high for many listeners and lost in AAC; use subtly at −40 dB or replace with a 60 Hz mains hum + degauss "thoom" at start (low 60 Hz-modulated swell with descending boing 120→50 Hz, 1 s) and static crackle as phosphor charges (grains HP 4 kHz). Pixel reveals → soft electric ticks.
- **E-ink**: very quiet; refresh = full-screen flash ("flicker" visually) with near-silent faint electrostatic crackle; use as soft glitchy ticks + a muted "shh" per refresh, bias toward minimal.
- **1-bit / pixel / ASCII**: chiptune-adjacent: short square/pulse blips per block, bitcrushed noise for fills, keyboard-click per ASCII glyph (if typewriter-ish: mechanical key thock 1–3 kHz + spacebar).

**Mapping**
| Animation | Synthesis |
|---|---|
| pixels revealed per frame N | blip/tick density ∝ log(1+N); noise layer gain ∝ √(N/N_max) |
| scan row index / y | stepper pitch or blip pitch: map rows to a pentatonic (or the music's key) scale — makes it musical and data-coupled |
| x of reveal centroid | pan |
| reveal mode: scanline vs random dissolve vs block | scanline → continuous stepper/zip; random dissolve → Poisson ticks; blocks → per-block blip |
| luminance/ink coverage | thermal: heat-tick level & low-mid "burr"; 1-bit: pulse width 12.5/25/50 % |
| end of reveal | device-specific final: paper tear (thermal), carriage clunk (dot-matrix), CRT settle, e-ink final flash, chip "confirm" arpeggio |

**Recipe**
- Stepper (thermal): square-ish (sum of odd harmonics 1,3,5 at 0, −10, −16 dB) at f_step = 300 + 900·(line_rate/line_rate_max) Hz, through BP 1.5 kHz Q 0.8, + per-step micro-tick (1 sample impulse → BP 4 kHz) at −20 dB, + small resonant chassis (modes 230/540 Hz Q 10, −18 dB). Movement in bursts (lines), 3–8 ms gaps between line bursts.
- Pixel ticks: 1–3 ms square/pulse blips, pitch from row-scale, level −20 dB each, no reverb; optional bitcrush (8-bit, sample-hold to 11 kHz) on the noise layer.
- Variation: pitch quantised (no random detune; machines are exact), level ±1 dB; timing exact to frame (digital = frame-aligned is fine and authentic, but still render at sample accuracy).

**Ambient.** Device hum: 50/60 Hz + 120 Hz mains at −42 dB, fan noise (pink LP 2 kHz, −40 dB) for printers; for CRT add faint flyback. Choose integer-cycle frequencies for loops.
**Process pass.** Thermal: tear + paper snap; CRT: degauss at start and "power-off" collapse (pitch-down blip + high whine stop) at loop end; 1-bit: short arpeggio in music key.
**Fake if:** random, non-quantised pitches (sounds like noise not data); harsh full-scale square waves (keep them filtered and quiet); identical sound for every sub-variant.

---

## 9. Quick reference — per-kit defaults

| Kit | Main excitation | Main band | Grain rate λ | Onset | Release | Peak (pre-master) | Process hit |
|---|---|---|---|---|---|---|---|
| pencil | pink friction + fine grains | BP 2.8 kHz Q1.2 | 300–1200 Hz | tap, 3–5 ms | flick, 20–40 ms | −24 dBFS | crumbs blow / paper lift |
| ink-brush | brown wet friction → dry grains | LP 3.5 kHz → 8 kHz dry | 80–580 Hz (dry) | soft 12–20 ms | flick 30–60 ms | −30 dBFS | seal stamp thud + peel |
| block-print | crunchy gouge grains | BP 0.9–1.5 kHz | 60–360 Hz | bite 8–15 ms | chip pop | −22 dBFS | brayer crackle → press → peel |
| risograph | periodic machine cycle | motor 110 Hz + feed 1.5–4 kHz | n/a (cycle 1–2.5 Hz) | spin-up 600 ms | wind-down 400 ms | −22 dBFS | tray stack knock |
| embroidery | membrane pop + thread pull | pop 450–900 Hz; pull 2.2 kHz | per stitch | prick 1.5 ms | tug | −24 dBFS | fabric thump + snip |
| cut-paper | snip cycles / knife score | 3–5.5 kHz | 2500 (fibre) | 2 ms | pivot click | −22 dBFS | unfold crackle + slap |
| engraving | bright scrape + shared plate modes | BP 3.8–7 kHz | chatter 80–200 Hz | bite 4 ms | burr flick + ring | −28 dBFS | press crank/ratchet + damp peel |
| dither | stepper/blip/tick | data-pitched | ∝ pixels/frame | exact | exact | −24 dBFS | tear / degauss / arpeggio |

---

## Sources
- Van den Doel, Kry, Pai — FoleyAutomatic: physically-based sound effects for interactive simulation and animation (SIGGRAPH 2001): https://www.cs.mcgill.ca/~kry/pubs/foleyautomatic/foleyautomatic.pdf
- Agarwal et al. — Object-based synthesis of scraping and rolling sounds based on non-linear physical constraints (DAFx 2021): https://arxiv.org/pdf/2112.08984 ; https://dafx.de/paper-archive/details/8nGIuMznlirl-AeBOlb1Xg
- Conan et al. — Intuitive control of scraping and rubbing through audio-tactile synthesis: https://arxiv.org/pdf/2401.05757
- Perry Cook — Physically Informed Sonic Modeling / PhISEM: https://www.cs.princeton.edu/~prc/CookSig00.pdf ; https://caml.music.mcgill.ca/~gary/618/week12/phism.html ; https://www.cs.princeton.edu/~prc/ChucKU/PerryCookPhysicalModelingGameSoundCon2014.pdf ; https://soundlab.cs.princeton.edu/research/phymod
- Friction/bowed models (Rath/Rocchesso lineage, elasto-plastic friction): https://air.unimi.it/retrieve/dfa8b99e-e58d-748b-e053-3a05fe0a3a96/serafin_smac03.pdf ; https://www.mdpi.com/2076-3417/6/7/192
- Andy Farnell — Designing Sound (MIT Press), practicals: https://mitp-content-server.mit.edu/books/content/sectbyfn/books_pres_0/8375/designing_sound.zip/practical34.html
- Scissors-on-paper sound description: https://soundcy.com/article/how-would-you-describe-the-sound-of-scissors-cutting
- Riso drum "dry whistle" (malfunction noise to avoid): https://www.copytechnet.com/forums/digital-duplicators/170843-riso-rz-drum-whistle-noise-black-ink.html ; Riso background: https://en.wikipedia.org/wiki/Risograph
- Pencil foley reference libraries: https://floraphonic.itch.io/pencil-write-and-draw-foley ; https://freesound.org/s/130462
- Linocut process reference: https://instructables.com/Making-a-Linocut-Print-From-Start-to-Finish
- Punch needle / embroidery reference: https://Www.Wikipedia.org/wiki/Punch_needle
- Dot-matrix printer sound reference: https://static-files.rhizome.org/Q2791/dotmatrix.html
- AV sync tolerances (audio lead vs lag windows): https://www.frontiersin.org/articles/10.3389/fpsyg.2015.00736/full
- Social loudness targets (−14 LUFS, −1 dBTP): https://www.forasoft.com/learn/audio-for-video/articles-audio/lufs-targets-per-platform-2026 ; https://dev.to/arthurvalle1_a2586dd2b4bc/mastering-for-reels-tiktok-and-youtube-shorts-the-lufs-14-standard-2ck5

Notes on provenance: numeric filter/grain values in recipes are design starting points synthesised from the models above plus general foley/acoustics practice (membrane Bessel ratios, CRT line frequencies, ITU-R BT.1359 sync figures are standard reference values, not from the fetched pages). Tune by ear against reference recordings where possible.
