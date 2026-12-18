# Sound

Write the sound score next to the motion beats: every visible event that would make a sound gets one, on its frame. The occasion must still read with the sound muted; sound is the feel, not the meaning.

## Typical cues
- Opening: a quiet room tone so the loop's silence isn't dead.
- Transform: a soft swish or whoosh on the lead move; a creak, fold or paper flap per part.
- Landing beats: a tuned note per landing (bells, celesta, music box), rising across staggered parts: an original figure, never a melody from a song or carol.
- Ritual: the thing itself (lights clicking on bulb by bulb, a match strike, a ribbon pull).
- Hold: one bed for the occasion (sleigh-bell shimmer, a warm pad), quiet.
- Return: the cues reversed and softer; a soft click as it lands home.

## Seamless loop
- Every envelope wraps around the loop: a tail that runs past the end continues at the start (`scripts/sound_kit.py` does this with `(t - at) % T`).
- Reverb is circular (FFT convolution at exactly the loop length), so its tail wraps too.
- Check: the last and first 20 ms within about 2 dB, no click at the seam.

## Honesty
You can measure sound (levels, a spectrogram) but not hear it. Say so in the delivery note. Synthesized sound is a placeholder for a sound designer or a licensed library in production.
