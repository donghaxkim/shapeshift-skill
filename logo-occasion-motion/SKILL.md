---
name: logo-occasion-motion
description: Turn a company logo into a short looping animation for a holiday, season or special event (Christmas, Lunar New Year, Halloween, Diwali, Pride, a launch, an anniversary, a sports event, a partnership), in which the logo itself transforms into the occasion and comes home again, art-directed in a real crafted style (cut paper, print, glass, clay, neon, photoreal…) and delivered as animated code or video. Use it whenever someone wants a seasonal, holiday or event version of a logo, a festive logo animation, a "Google Doodle" style treatment of their mark, a holiday social post or splash animation built from a brand mark, or asks to make their logo "do something" for an occasion, even if they don't use the word animation.
---

# Logo × occasion motion

The job: the original logo opens, transforms into a form of the occasion that only this logo could become, holds it, and returns home, in a loop that someone who knows the occasion names with the sound off, that is still unmistakably this brand's mark, and that looks like a studio spent a week on it.

## Why outputs go wrong (read this first)

Left alone, a model drawing a holiday logo lands on the same look every time: **flat vector shapes with solid fills, drawn like an icon pack**: a stock pumpkin, a stock lantern, a Santa hat on a letter, dot lights, random snow. Tested blind against a plain model, an earlier version of this skill lost every comparison because it produced exactly that: the ideas were good, but they were drawn as clip-art, the logo's silhouette disappeared during the hold, and nobody checked the craft.

The cause is not the idea; it is the **art direction**. Flat SVG is the easiest thing to draw, so it becomes the default. Great holiday logos are made in a *medium*: cut paper lit from behind, felt and stop-motion, risograph, blown glass, neon, clay, a photograph. Every step below exists to choose that medium on purpose, from real references, and to make the drawing live up to it.

## Inputs

Ask for, in this order of preference: the logo as SVG; the company's website (the mark, the brand palette, the page ground and the photography style are all there); a PNG or photo (trace it first, `references/read-the-mark.md`). Also the occasion and where it will run. With only a company name, find the mark and brand world yourself.

## Workflow

Keep a task list. Spend the time on art direction and craft, not on rendering. Steps marked *parallel* go to subagents when you can start them; when you can't (for example when you are yourself running as a subagent), do them yourself in the same order and say in the delivery note which ones were not independent.

1. **Read the mark and the brand world** (`references/read-the-mark.md`). The mark's construction (parts, angles, radii, the shared dimension) and three observations true of no other logo. Then the brand world: the website's ground colour, type, photography and illustration style, the brief's register ("premium", "playful"). The opening frame uses the brand's real ground, not a default white or black.

2. **Research, with pictures** (*parallel*, `references/research.md`). Four wells: the company; the occasion's canonical cues and its lesser-known crafts and rituals; crafts that share the mark's geometry; and **precedent as inspiration**: real holiday logos, doodles, idents and studio work. Collect at least 6 visual references (image search, the browser, saved screenshots in `refs/`), each with what makes it premium. Start from `references/precedents.md`.

3. **Art direction: pick the medium** (`references/styles.md`). From the references and the brand world, choose a medium and write its rules: what it is made of, how light, depth and texture show, how it moves. Plain flat vector with solid fills is not a medium; if the brand is flat, choose a crafted flat medium (cut paper with real depth and grain, screen print, risograph, enamel pin, felt) or a material.

4. **Three directions, in words** (`references/directions.md`). Each direction is an idea **and** a medium, and the three must differ in both, one of them bold. For each: one sentence, the hero frame described as a stranger would see it, the references it draws on, the beats, the risk. Check `memory.md` (beside the outputs) so logos never repeat a skeleton. When the person is present, let them pick; otherwise pick by the gates and say what you rejected.

5. **Write the SPEC** (`references/spec.md`): adjectives turned into numbers, the medium's rules, the palette with sources, the BANNED list (`references/banned.md`).

6. **Gate the hero frame before animating.** Draw only the themed hero frame, in the chosen medium, at full quality. Then three checks (`references/review.md`), by a fresh subagent where possible:
   - **Occasion**: named unprompted at 160 px and 96 px.
   - **Brand**: shown the original logo beside the hero, a viewer says the hero is clearly that logo. If the mark's silhouette is gone (it became a stock object with the logo as a detail), it fails.
   - **Craft**: shown the hero beside three of your references, it belongs in that company; it is not an icon-pack drawing.
   Fix the hero until all three pass. This is the cheapest place to fix the look.

7. **Build the loop** (`references/motion-craft.md`, `references/premium.md`, `references/styles.md` for the medium's motion). Start from `assets/template.html` (every frame a pure function `render(t)`). Original logo on its brand ground first, transform with a match cut built from the mark's own parts, hold the themed form longest, return, rest. The medium moves the way it really moves (paper is lifted and casts a shadow, stop-motion boils at 12 fps, ink is printed plate by plate, glass catches light).

8. **Review as a harsh motion director** (`references/review.md`). Film a contact sheet bracketing every handoff and the seam (`scripts/shoot.mjs`). A fresh critic writes P0/P1 fix lines (no scores), and compares the piece with the references. Run `scripts/check_loop.py`. Fix every P0; re-shoot what changed; repeat once if a P0 remains.

9. **Sound** (`references/sound.md`, `scripts/sound_kit.py`): cut to the frame, seamless; you cannot hear it, say so.

10. **Deliver**: the animated code, an MP4 with sound (`scripts/make_video.py`), the hero still, the references used, and a short delivery note (the creative call and medium; directions not built; what was measured vs only looked at; which gates were independent; the weakest moment). Append a line to `memory.md`.

## Media and rendering

Choose the medium from the references and the brand, then the renderer from the medium:
- **SVG + filters** for cut paper, print, enamel, felt: layered shapes with real offset shadows, paper grain (feTurbulence), edge roughness (feDisplacementMap), halftone or misregistration.
- **WebGL shaders** for print presses, glass, neon, liquid, light; **three.js** for clay, ceramic, glass objects and isometric 3D (renders headlessly; slower on CPU but fine for 6 s).
- **Photoreal (Blender)** when the brand or occasion asks for a physical, filmed look; needs a GPU for a fast turnaround.
Recipes for each are in `references/styles.md`. Whatever the renderer, deliver code where the medium allows, and an MP4.

## The rules that most often decide the result

- **It must look made in a medium, not drawn as an icon.** If the hero could sit in a stock icon pack, it fails, however clever the idea.
- **The brand stays visible.** The mark's silhouette (or its signature geometry) is readable in every frame, the themed hold included. The occasion takes over colour, material and detail; it doesn't replace the logo with a stock object.
- **The logo becomes the occasion; nothing is pasted on.** Themed shapes come from the mark's own parts.
- **The occasion reads with the sound off at thumbnail size**, from a recognisable object or ritual in its colours, rendered in the medium. Glow, bokeh and sparkle can finish a frame but never carry the occasion.
- **Original logo first** on its real brand ground, ~0.5–0.8 s; the occasion by ~2 s; the themed hold longest.
- **Connections physically work**: hanging, weaving, wrapping, gripping, checked enlarged.
- **Motion with a cause**: asymmetric easing by role, 2–4 frame overlaps, one lead action at a time; the action is the occasion's ritual or its craft's making.
- **Gates are measured and independent where possible**: occasion, brand, craft, seam, first frame.

## Files

- `references/read-the-mark.md`: the mark and the brand world; tracing rasters.
- `references/research.md`: the four wells, visual references, subagent prompts.
- `references/precedents.md`: real high-craft holiday logos and idents to start from.
- `references/styles.md`: media and how to render and move each one in code.
- `references/directions.md`: families, gates, idea × medium, memory.
- `references/occasion-cues.md`: what makes each occasion recognisable, and what doesn't.
- `references/spec.md`: the SPEC and words-to-numbers.
- `references/banned.md`: defaults that read as generated.
- `references/motion-craft.md`, `references/premium.md`, `references/sound.md`, `references/review.md`.
- `scripts/`: `shoot.mjs` (film any page with `window.__setT`), `check_loop.py`, `gate_sheets.py`, `tile.py`, `sound_kit.py`, `make_video.py`.
- `assets/`: `template.html`, `designer-brief.md`, `critic-prompt.md`, `recognition-prompt.md`, `brand-craft-prompt.md`.
