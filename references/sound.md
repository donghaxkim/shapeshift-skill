# Sound

Write the sound score next to the motion beats: every visible event that would make a sound gets one, on its frame. The occasion must still read with the sound muted; sound is the feel, not the meaning.

## Why every piece sounded the same
Earlier runs all reached for the occasion's stock sound (for Christmas: a bell chime, a pentatonic run and sleigh-bell shimmer), so six different logos sounded like one. The occasion is the least useful thing to score from. Score from **what the viewer sees being made** and **who the brand is**.

## The material layer is scored from the strokes (do this, don't hand-place it)
The material sound is most of what makes a piece feel made, and it only sounds real when it *is the marks*: each scratch starts on the frame its line appears, gets brighter and grainier as the line speeds up, louder as it presses, ticks at each turn, and lifts off when the line ends. Hand-placed "a pencil sound from 1.2 to 2.0 s" sounds like a sound effect laid on top. So:

```
python3 scripts/foley_score.py piece.html --style <kit> --T <loop s> [--tool ...] [--key D dorian]
```
**Give the page a score first.** Load `kits/score.js` after the kit and wrap what you draw with: `Score.wrap(K.props); Score.wrap(K, {only:['stroke','seal']})`; for anything else animated with a progress, `Score.mark(id, p, {x, y, len})`; declare the process pass, the hold's motion and any silence: `Score.process(a, b)`, `Score.span('motion', a, b)`, `Score.span('quiet', a, b)`, and hits with `Score.tap(t, {x, y})`. The page knows exactly when each mark is drawn; pixels only guess (in tests they misheard line boil, sways and cuts that reveal colour as hundreds of marks). Without a score, `foley_score.py` falls back to filming the loop small and fast and reading every mark off the frames (`scripts/stroke_score.py`: continuous **strokes** with speed, pressure and position over time; discrete **taps**; **process passes** where much of the frame changes at once), and renders the kit's own voice on them (`scripts/foley.py`). Re-run it whenever the motion changes. Then `k.write('sound.wav', music, foley=k.read('piece.foley.wav'))`: the foley stays close and dry (a desk ambience, no hall reverb), sits about 7 dB under the music, and the mix is mastered to −14 LUFS, true peak ≤ −1 dBTP.

What each kit sounds like (recipes, numbers and sources in `references/sound-research.md`):
| Kit | Stroke | Tap | Process pass | Variants (`--tool`) |
|---|---|---|---|---|
| pencil | graphite over paper tooth: hiss + tooth grains, both read faster with speed; landing tap, lift flick, catch at each reversal; eraser rub on the return | lead tap | paper settled | |
| ink-brush | soft velvety wet sweep that turns scratchy (dry-brush grains) as the brush unloads; soft press, tip flick | dab; a big tap is the **seal**: dull stone thud on felt + tacky peel | ink soaking out | |
| block-print | gouge crunch through lino (irregular chunky grains), deeper = lower; chip pops at the exit | chisel knock in the block | brayer's tacky crackle over the roll → press thump → peel | |
| risograph | one machine for the whole piece: all printing joins one run per pass; motor spin-up, a sheet per drum turn (feed fwip, drum clack, ink separation hiss), wind-down | (joins the run) | full pass + stack knock | |
| embroidery | stitch by stitch along the line, one needle: prick + taut-hoop membrane pop, then the thread drawn through (rising), tug | one stitch | fabric drummed taut + thread snip | |
| cut-paper | scissors: a snip per blade length (shear + fibre crunch + pivot click), one blade; or a knife's thin rasp | snip | layer lifts (clustered rustle) and lands | `scissors`, `knife` |
| engraving | burin through copper: thin pitched scrape with stick-slip chatter, burr flick; **one shared plate** rings under every cut | burr tick | press: grind, star-wheel ratchet, damp peel | `copper`, `steel` |
| dither | the device: ticks or blips per revealed block, pitched by row **in the music's key**, exact timing | blip | refresh: arpeggio / degauss / tear | `pixel`, `crt`, `thermal` |

A style without a kit: pick the nearest voice (gouache → ink-brush, collage → cut-paper, woodcut → block-print, any screen look → dither), or add a voice to `foley.py` the same way: one continuous friction voice (surface noise read at a speed-locked rate, resonances that move with speed, level √(speed × pressure)), one modal impact for discrete marks, one process sound.

## Choose the rest of the palette (write it in the SPEC)
1. **Material voice**: the kit's, above. Note the variant (scissors or knife, copper or steel, thermal or CRT) and any extra cue the score can't see (a match strike, a bulb click: `sound_kit.py`'s `match`, `click`, `crackle`).
2. **Tuned voice, from the brand's register and the material.** One lead instrument, sometimes a second: plucked strings (`pluck`, harp or pizzicato), `marimba` (warm wood, playful), `glass` (cold, precise, premium), `musicbox` (nostalgic, small), `kalimba` (soft, human), `piano` (intimate), `bowed` (cinematic swell), `bell` (ceremonial). A robotics brand might be marimba and soft clicks; a bank, piano and glass; a playful consumer brand, pizzicato and kalimba.
3. **Key, mode and tempo.** `scale(root, mode)`: major or lydian for bright, dorian or mixolydian for warm and modern, minor or harmonic minor for night and candlelight, whole-tone for magic, pentatonic only when nothing else fits. Tempo follows the motion's beats, not a default.
4. **One occasion signature, used sparingly.** One short gesture that nods to the occasion, layered on top, not the bed: a single sleigh-bell pass for Christmas, one gong for Lunar New Year, a creak for Halloween. One, not a constant shimmer.

Check `memory.md`: the palette must differ from the last pieces for the same occasion in at least two of material voice, lead instrument and mode. Log the palette in the memory line.

## Typical cues
- Opening: a quiet room tone so the loop's silence isn't dead (the foley includes a desk bed).
- Transform: the material doing its thing on the lead move (it comes from the score), not a generic whoosh.
- Landing beats: one tuned note per landing from the chosen instrument and mode, building an original figure across staggered parts. Never a melody from a song or carol.
- Ritual: the thing itself (a bulb clicking on, a match strike, a ribbon pull, a stamp).
- Hold: little: one sustained note or pad, or room tone with a single detail. Not a constant shimmer.
- Return: the cues reversed and softer; a small landing sound as it settles home.

## Seamless loop
- Every envelope wraps around the loop: a tail that runs past the end continues at the start (`Kit.env` with `(t - at) % T`; one-shot voices go through `Kit.place`, which wraps them).
- Reverb is circular (FFT convolution at exactly the loop length), so its tail wraps too.
- Check: the last and first 20 ms within about 2 dB, no click at the seam.

## Check what you can't hear
Make a spectrogram of `sound.wav` with the score's events drawn over it: every visible mark has sound on it, the hold isn't a wall of noise, discrete media (stitches, snips) read as separate events, and the style's band is right (pencil and paper mostly above 1 kHz, a brush soft and below 4 kHz, a seal or press low). Loudness −14 LUFS ±1, seam within ~3 dB.

## Honesty
You can measure sound (levels, a spectrogram, its sync to the score) but not hear it. Say so in the delivery note. Synthesized sound is a placeholder for a sound designer or a licensed library in production.
