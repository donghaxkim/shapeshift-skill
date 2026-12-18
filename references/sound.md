# Sound

Write the sound score next to the motion beats: every visible event that would make a sound gets one, on its frame. The occasion must still read with the sound muted; sound is the feel, not the meaning.

## Why every piece sounded the same
Earlier runs all reached for the occasion's stock sound (for Christmas: a bell chime, a pentatonic run and sleigh-bell shimmer), so six different logos sounded like one. The occasion is the least useful thing to score from. Score from **what the viewer sees being made** and **who the brand is**.

## Choose a sound palette first (write it in the SPEC)
Decide four things, each from the piece itself:
1. **Material voice (foley), from the art style.** What would this really sound like? Cut paper: folds and crinkle (`paper`). Pencil sketch: graphite scratch (`pencil`). Paint or ink: brush strokes (`brush`). Glass: clinks and rings (`glass`). Ceramic: a short clink (`ceramic`). Felt or clay: soft thuds (`felt`). Candle, lantern: a match and a crackle (`match`, `crackle`). Lights: switch clicks (`click`). This layer is most of what makes it feel made.
2. **Tuned voice, from the brand's register and the material.** One lead instrument, sometimes a second: plucked strings (`pluck`, harp or pizzicato), `marimba` (warm wood, playful), `glass` (cold, precise, premium), `musicbox` (nostalgic, small), `kalimba` (soft, human), `piano` (intimate), `bowed` (cinematic swell), `bell` (ceremonial). A robotics brand might be marimba and soft clicks; a bank, piano and glass; a playful consumer brand, pizzicato and kalimba.
3. **Key, mode and tempo.** `scale(root, mode)`: major or lydian for bright, dorian or mixolydian for warm and modern, minor or harmonic minor for night and candlelight, whole-tone for magic, pentatonic only when nothing else fits. Tempo follows the motion's beats, not a default.
4. **One occasion signature, used sparingly.** One short gesture that nods to the occasion, layered on top, not the bed: a single sleigh-bell pass for Christmas, one gong for Lunar New Year, a creak for Halloween. One, not a constant shimmer.

Check `memory.md`: the palette must differ from the last pieces for the same occasion in at least two of material voice, lead instrument and mode. Log the palette in the memory line.

## Typical cues
- Opening: a quiet room tone so the loop's silence isn't dead (`room`).
- Transform: the material doing its thing on the lead move (paper lift, brush stroke, glass inflating), not a generic whoosh.
- Landing beats: one tuned note per landing from the chosen instrument and mode, building an original figure across staggered parts. Never a melody from a song or carol.
- Ritual: the thing itself (a bulb clicking on, a match strike, a ribbon pull, a stamp).
- Hold: little: one sustained note or pad, or room tone with a single detail. Not a constant shimmer.
- Return: the cues reversed and softer; a small landing sound as it settles home.

## Seamless loop
- Every envelope wraps around the loop: a tail that runs past the end continues at the start (`Kit.env` with `(t - at) % T`; one-shot voices go through `Kit.place`, which wraps them).
- Reverb is circular (FFT convolution at exactly the loop length), so its tail wraps too.
- Check: the last and first 20 ms within about 2 dB, no click at the seam.

## Honesty
You can measure sound (levels, a spectrogram) but not hear it. Say so in the delivery note. Synthesized sound is a placeholder for a sound designer or a licensed library in production.
