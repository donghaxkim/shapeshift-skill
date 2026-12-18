# Designer brief (for a designer subagent building one direction)

Fill the brackets, save as `brief.md` in the project, and give each designer subagent: this brief, its direction paragraph, its own folder, and a time box (about 8 minutes).

## The mark
[path to the SVG and a PNG of it] · [the three observations] · [the shared dimension: strip width / radius / angle / end shape]. Never change the silhouette or proportions in the opening and closing frames. Derived shapes reuse the mark's dimension, angle and end shapes.

## Brand
Palette with names and sources: [hex list]. One occasion accent allowed if the idea needs it. Illustration style and culture: [from research].

## Medium and references
[medium name and its rules; paths to 3+ reference images in refs/ and what to take from each]

## Your direction
[one paragraph: what the mark becomes or does, the occasion object and its defining parts, the ritual or craft the motion follows, the Christmas/occasion context it needs to be nameable]

## Rules that decide pass or fail
1. Opens on the exact original mark on its brand ground; t=0 and t=T render identically. Hold ~0.5–0.8 s, transform, hold the themed form longest, return, rest.
2. The occasion reads with sound off at 160 px: a canonical object in its colours + one supporting cue. Glow, bokeh, sparkle, generic snow never count.
3. Every themed shape is built from the mark's own parts. No clip-art (no default star path, no dot lights, no generic tree, no random snow).
4. Made in the chosen medium ([medium and its rules from the SPEC]): substrate texture, one light direction, material-true motion. Plain flat fills with no texture or light look like an icon pack and fail. Transitions obey the medium too.
4b. The brand stays visible: the mark's silhouette or signature geometry is readable in every frame, the hold included.
5. Motion: asymmetric easing by role, overlap 2–4 frames, follow-through and settle, one lead action at a time, no rubber stretching mid-transition, nothing crossing the frame edge.
6. The main action is the occasion's ritual or its craft's making.
7. Connections physically work (hanging, weaving, wrapping).
See also: [skill]/references/banned.md and motion-craft.md.

## Deliverable
`[your folder]/index.html` from `[skill]/assets/template.html`: square SVG, mark ~65–72 % of the width at rest, `render(t)`, `window.__setT`, `?still`, reduced motion shows the hero.
Check yourself, at least twice: `node [skill]/scripts/shoot.mjs [your folder]/index.html sheet [your folder]/sheet.png 0,0.6,1.0,1.4,1.8,2.2,2.8,3.6,4.4,4.8,5.2,5.6,5.9 216`, then Read the PNG and fix what looks cheap. Also a hero still at 160 px.
Reply with: one-sentence pitch; style rules; beat timeline with times (for sound); the hero time; the three weakest things still in it.
