# shapeshift

A Claude skill that turns a company logo into a short looping animation for a holiday, season or event: the original logo opens, transforms into the occasion in a crafted art style, holds, and comes home again. Delivered as animated code, an MP4 with sound, and an SVG of the transformed logo.

Use it with `/shapeshift`, for example: `/shapeshift here's our logo, make one for our 10-year anniversary`.

- `SKILL.md`: the workflow (read the mark, research, shape-led directions, pick a direction, build, review, sound, deliver).
- `references/`: occasion packs for the top 10 occasions, art styles, motion, review and sound guides.
- `kits/`: style kits (block print, engraving, pencil, dither/ASCII, embroidery, cut paper, ink brush), each with its own occasion pieces; they work on any logo through `scripts/logo_prep.py`.
- `scripts/`: logo preparation, filming, loop checks, sound and video encoding.
