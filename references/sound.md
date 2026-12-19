# Sound

Write the sound score next to the motion beats: every visible event that would make a sound gets one, on its frame. The occasion must still read with the sound muted; sound is the feel, not the meaning.

## Two layers, two sources
- **The material layer** (foley) comes from **what the viewer sees being made**: the art style's own sounds on the strokes (below).
- **The music** comes from **the occasion**: the instruments, rhythm and harmony people actually hear at that event. The brand decides only *how much* and *how polished* (restraint, register, density), never the idiom.
Earlier runs scored the music from the brand and the material, with sparse plucked notes in modal scales, and every piece came out sounding East Asian whatever the occasion (a Fourth of July loop scored with a plucked string sounded like a guzheng). Before that, runs grabbed the occasion's single stock sound (a bell chime and sleigh shimmer for every Christmas). The fix is both: an occasion idiom, played with an original figure.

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
| embroidery | stitch by stitch along the line, one needle: prick + taut-hoop membrane pop, then the thread drawn through (rising), tug | one stitch | fabric drummed taut + thread snip | |
| cut-paper | scissors: a snip per blade length (shear + fibre crunch + pivot click), one blade; or a knife's thin rasp | snip | layer lifts (clustered rustle) and lands | `scissors`, `knife` |
| engraving | burin through copper: thin pitched scrape with stick-slip chatter, burr flick; **one shared plate** rings under every cut | burr tick | press: grind, star-wheel ratchet, damp peel | `copper`, `steel` |
| dither | the device: ticks or blips per revealed block, pitched by row **in the music's key**, exact timing | blip | refresh: arpeggio / degauss / tear | `pixel`, `crt`, `thermal` |

A style without a kit: pick the nearest voice (gouache → ink-brush, collage → cut-paper, woodcut → block-print, any screen look → dither), or add a voice to `foley.py` the same way: one continuous friction voice (surface noise read at a speed-locked rate, resonances that move with speed, level √(speed × pressure)), one modal impact for discrete marks, one process sound.

## Choose the rest of the palette (write it in the SPEC)
1. **Material voice**: the kit's, above. Note the variant (scissors or knife, copper or steel, thermal or CRT) and any extra cue the score can't see (a match strike, a bulb click: `sound_kit.py`'s `match`, `click`, `crackle`).
2. **The music, in the occasion's idiom.** Write in the SPEC, before any code, one line: *"<occasion> music: <instruments>, <rhythm/feel>, <key and mode>"* (e.g. "Fourth of July: a brass call over a snare roll, F major, march feel"). Take it from the occasion pack's **Music** line (`references/occasions.md`) or, for an occasion without a pack, from research (below). Then pick the voices in `sound_kit.py` that play it: brass, fanfare, snare, drum_roll, timpani, fife, whistle, organ, choir, sleigh, bodhran (any frame drum), tanpura, tabla, theremin, plus the tuned set (pluck, marimba, glass, musicbox ≈ celesta, kalimba, piano, bowed ≈ strings or fiddle, bell, gong). If the idiom needs an instrument the kit lacks, add a voice rather than substituting one from another culture.
3. **The brand sets the restraint.** Same idiom, different brand: a fintech's Fourth of July is one clean brass call and a soft snare; a playful consumer brand's is a full fife-and-drum with claps. Premium usually means fewer voices, a smaller room and silence around the landings, not a different culture's instruments.
4. **Key, mode and tempo follow the idiom.** Major for marches, anthems and most Western celebrations; minor, whole-tone or chromatic for Halloween; dorian or mixolydian for Irish; Chinese pentatonic (gong-shang-jue-zhi-yu) for Lunar New Year; a raga-like scale over a drone for Diwali. **Pentatonic scales and sparse plucked or struck single notes read as East Asian: use them only when the occasion is.** Tempo follows the motion's beats.
5. **One occasion signature on top, at most**, from the same idiom (a cymbal-and-snare hit, one sleigh pass, one gong, a bodhrán roll), not a constant shimmer.
6. **Original figures only.** Never a melody from an anthem, carol, hymn, folk tune or song (no "Star-Spangled Banner", no "Jingle Bells", no "Auld Lang Syne"); write your own figure in the idiom: a call shaped like a fanfare, a cadence like a march.

### Occasions without a pack: research the music like the visuals
Ask what is actually played or heard at the event, by the people who celebrate it: the ensembles (marching band, church organ, gamelan, mariachi, klezmer, steel band, a dhol), the rhythms (march, jig, waltz, dance pulse), the scales, the street sounds (fireworks, bells, crowds, call to prayer: only if it is respectful and public). Two or three searches, noted in `refs/NOTES.md` under **Music**. Avoid tourist clichés and other cultures' sounds; when unsure, use fewer, plainer voices in a major key rather than borrowing an exotic one. Examples: Fourth of July: brass fanfare, fife-and-drum, snare rolls, march or Sousa-like feel, fireworks thumps; Bastille Day: brass band or accordion musette; Hanukkah: research it (don't guess); Oktoberfest: oompah brass and tuba.

### Check the music without hearing it
Give a fresh reviewer only the SPEC's sound line and the list of voices and figures in `sound.py` (no visuals, no occasion name) and ask: "What holiday or event is this music for? What culture does it sound like?" It should name the occasion (or its family) and the culture that celebrates it. If it says "Chinese" for a Fourth of July piece, change the instruments, not the volume.

Check `memory.md`: within the occasion's idiom, the palette must differ from the last pieces for the same occasion in at least two of material voice, lead instrument and figure. Log the palette in the memory line.

## Typical cues
- Opening: a quiet room tone so the loop's silence isn't dead (the foley includes a desk bed).
- Transform: the material doing its thing on the lead move (it comes from the score), not a generic whoosh.
- Landing beats: one note or hit per landing from the occasion's instruments, building an original figure across staggered parts (a march's cadence, a fanfare's call, a jig's lilt). Never a melody from a song, anthem or carol.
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
