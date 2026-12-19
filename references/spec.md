# The SPEC

Adjectives are where the default look lives. Given "premium, festive, clean", a model fills every gap with its defaults. Turn each adjective into a number and the default loses that decision. Write `SPEC.md` before building, build from it, and update it when a review changes the piece.

```text
GOAL:     what the viewer feels and names at the end, one sentence
MARK:     the three observations; the shared dimension (e.g. strip 8 u, 45°, end arc chord 11.34)
OUTPUT:   code (SVG/canvas) or photoreal video; size; fps; loop length T and why
ORIGINAL: background and colours of the untouched logo; opening hold (s)
SHAPE:    the shape reading (what object the mark already is) and whether it is a classic-look fallback;
SOUND:    material voice, lead instrument, key and mode, the one occasion signature (sound.md);
LOOK:     the art style (any authored style; never clip-art), the 3+ references it comes from, and its rules (what marks it can make, how light and shade are shown, grain or none);
          palette as hex, each with its source (brand page, occasion colour code); max colours per frame
OBJECTS:  the occasion object(s), drawn so they read without a label, with the parts that define them sized
          (e.g. bauble cap = 35 % of ball width, hook visibly over the twig)
MOTION:   eases by role (arrive, move, leave, settle) as cubic-beziers or spring damping; base timing unit;
          stagger in frames; overshoot %; hold lengths
BEATS:    one line per beat: time range, the one lead action, what the viewer reads, the sound
BANNED:   the list in banned.md, plus anything this piece must not become
QA:       the frames to check (t=0, every handoff ±2 frames, hero, seam) and what each must show
```

## Words into numbers
| Word | Becomes |
|---|---|
| premium | one material with numbers (satin with 2 % grain; chrome roughness 0.05); spring damping 0.7–0.85; ≥ 0.3 s stillness after each beat |
| playful | springs damping 0.45–0.6 on position and scale (never on colour or opacity); 10–30 % exaggeration |
| clean | one shared dimension reused everywhere; ≤ 4 colours per frame; one accent |
| snappy | arrivals 0.25–0.4 s on a long-tail ease-out; exits 40–50 % shorter |
| festive | the occasion's colour code on the hero + one ritual action, not more props |

## Sound line in the SPEC
Kit voice and variant (`--tool`); the **occasion's music** in one line (instruments, feel, key and mode, from the occasion pack's Music line or the music research), how the brand restrains it, the occasion signature (one); never a borrowed melody; and the **foley level**
against the music (`Kit.write(..., foley_db=)`): about −7 dB when the music leads, −3 to 0 dB when the sound of the making is
the point (a cut, a press, a seal). Declare the page's process passes and the hold's motion with `kits/score.js`.
