---
name: shapeshift
description: Turn a company logo into a short looping animation for a holiday, season or event (Christmas, Lunar New Year, Halloween, Diwali, Pride, a launch, an anniversary, a sports event, a partnership), in which the logo itself transforms into the occasion and comes home again, in an authored art style (cut paper, pencil sketch, paint, print, glass, felt, clay, photoreal…, never clip-art), delivered as animated code and video with sound. Use it whenever someone wants a seasonal, holiday or event version of a logo, a festive logo animation, a "Google Doodle" style treatment of their mark, a holiday social post or splash animation built from a brand mark, or asks to make their logo "do something" for an occasion, even if they don't use the word animation.
license: MIT
compatibility: Needs a shell, python3 (numpy, opencv, scipy, scikit-image, Pillow, cairosvg), Node.js 20+ with Playwright and Chromium, ffmpeg, and network access for research and installs. Works in any Agent Skills client that can run commands and view images.
---

# Shapeshift

The job: the original logo opens, transforms into a form of the occasion that only this logo could become, holds it, and returns home, in a loop that someone who knows the occasion names with the sound off, that is still unmistakably this brand's mark, and that looks like a studio spent a week on it.

## Why outputs go wrong (read this first)

Tested blind, earlier versions failed in three ways:
- **Clip-art.** Left alone, a model draws holidays as flat vector icons, or as glossy gradient vector with an outer glow, or as a stock 3D render. Any authored art style fixes this: made (cut paper, felt, glass), drawn or painted (pencil sketch, ink, gouache), printed, or photographed. Clip-art is the only style that is never allowed.
- **Stock objects forced onto the logo.** Starting from the occasion's obvious props ("Christmas: lights, baubles, bows") made six different logos look alike (two traced in lights, two as red baubles on a branch) and melted or filled in marks that didn't fit. The best results came when the logo's own shape already *was* the object: a pyramid that is a light tree, a petal ring that is a wreath, a triangle cut into a lantern.
- **No real approval.** Runs graded their own work and passed it. Approval now comes from the person or a fresh reviewer.

## Modes

- **Direction pick (default: on).** Before designing anything, offer the person three directions as a multiple-choice question in words and build only the one they choose. This is the cheapest place to catch a weak idea.
- **Fully automatic (off by default).** Turn it on when the person asks ("fully automatic", "don't ask me", "just make it", "auto"), when the run is scheduled, unattended or non-interactive (a one-shot headless run such as `claude -p`, `codex exec` or `gemini -p`), or when no person can answer (you are running as a subagent). A fresh reviewer then picks and approves; if none can be started, follow the self-review protocol in `references/review.md` and say so.
- **Running as a subagent without reviewers.** Subagents usually can't start their own subagents, so every gate would be self-review. Then: pick the direction yourself, but save the three directions, the hero (1080, 160 and 96 px) and the original logo in your work folder, and hand back to the lead with the gates marked *pending*. The lead runs the blind occasion test, brand and craft checks with fresh reviewers (`assets/recognition-prompt.md`, `assets/brand-craft-prompt.md`) and sends fixes back. A run of several pieces is judged side by side by one blind reviewer, never by the pieces' own makers.

## Inputs

Ask for, in this order of preference: the logo as SVG; the company's website (the mark, the brand palette, the page ground and the photography style are all there); a PNG or photo (trace it first, `references/read-the-mark.md`). Also the occasion and where it will run. With only a company name, find the mark and brand world yourself.

## Workflow

Keep a task list. Spend the time on ideas and craft, not on rendering. In a batch of runs, give each run its own snapshot of the skill (copy the folder) so a change made mid-batch doesn't change a run under it; log the commit in the note. When a batch fixes the kit, the three directions differ in object and in that kit's idiom (for block print: multi-block nianhua, white-line, two-ink) instead of in style. Steps marked *parallel* go to subagents when you can start them; when you can't, do them yourself in the same order and say in the delivery note which ones were not independent.

0. **Check the tools once.** Run `ffmpeg -version` and film one kit frame: `node <skill folder>/scripts/shoot.mjs <skill folder>/kits/pencil/demo-logo.html still check.png 4` (prints `ok`). If something is missing and you can't install it (no network, a sandbox, no permission), give the person the setup commands from the README and carry on with what runs: research, directions and the HTML piece. Say in the delivery note which checks and outputs were skipped.

1. **Read the mark and the brand world** (`references/read-the-mark.md`). First run `python3 <skill folder>/scripts/logo_prep.py logo.svg <skill folder>/kits/logos/<name>` (the skill folder is the one that holds this SKILL.md; if it can't be written, as in Codex's default sandbox or a global install, write to `logos/<name>` in the working folder instead, as Files says): every style kit reads the logo from it (parts, holes, colour, background, stroke width). The mark's construction (parts, angles, radii, gaps, stroke weight) and three observations true of no other logo. Then the brand world: the website's ground colour, brand colours, type, imagery, the brief's register ("premium", "playful"). The opening frame uses the brand's real ground.

2. **Research, with pictures** (*parallel*, `references/research.md`). If the occasion has a pack in `references/occasions.md` (the top 10), start from it: its cues, confusions, fresher crafts, the kits that suit it and the ones to avoid; research then mostly covers the company. The company; the occasion's cues and its lesser-known crafts and rituals; crafts that share the mark's geometry; and precedent: real holiday logos, doodles, idents and studio work. Collect at least 6 visual references in `refs/`. Start from `references/precedents.md`.

3. **Let the shape pick the object** (`references/directions.md`). List 5–8 things from this occasion that the mark's shape already is or could physically be, keeping its exact silhouette, gaps and stroke weight. The occasion's first-thought looks (`references/banned.md`, "Classic looks") are the fallback, not the start.

4. **Three directions, in words.** Each is a shape reading, an idea and an art style (`references/styles.md`); the three differ in object and style, one of them bold. Check `memory.md` so pieces don't repeat (see Files: it lives in the working folder, not the skill folder). Don't draw them: words are enough to choose, and drawing all three costs more time than anything else in the run. For each write a short name, the art style, and one or two sentences describing the hero frame exactly as a stranger would see it ("the black apple, engraved like old silver, stands on a tray of eight small oil lights; its leaf is the flame"), plus the main risk.

5. **Pick a direction.**
   - *Direction pick on:* ask the person with a multiple-choice question (your ask-the-user or multiple-choice tool if you have one; otherwise a short lettered list in your reply, then end your turn and wait): A, B, C, each with its name, style and one-line description, your recommendation first and marked. They can also answer "none, try again", which means three new shape readings; after a second "none", offer one classic look. Wait for the answer, then build only the chosen one.
   - *Fully automatic:* a fresh reviewer reads the three descriptions and picks the strongest for brand, occasion and originality; you pick if no reviewer can be started. If the chosen hero later fails its gate (step 7), go to the next direction.

6. **Write the SPEC** (`references/spec.md`): adjectives turned into numbers, the art style's rules, the palette with sources (brand colour kept in the hold; occasion colours as accents), the sound palette (`references/sound.md`), the BANNED list.

7. **Design and gate the hero frame before animating.** Make the chosen direction's hero frame at full quality, then the three checks (`references/review.md`), by a fresh reviewer or the person:
   - **Occasion**: named unprompted at 160 px and 96 px.
   - **Brand**: beside the original, clearly that logo: silhouette, gaps and stroke weight intact, brand colour present. **Measure it**: `python3 scripts/brand_check.py piece.html --hold <t>` (silhouette IoU ≥ 0.85, outline ≥ 0.75, covered ≤ 15 %). In tests, makers passed their own squashed, cropped and overprinted marks three times out of five; the script and a fresh reviewer did not. Draw the mark from `logo.js`'s exact paths, never a retraced or re-proportioned copy. The script compares with frame 0, so first confirm frame 0 against an independent render of the SVG (`check_loop.py --original`). Exact pixels are not enough: reviewers read a mark as squashed or redrawn when something hugs its outline (an added ink outline, an offset shadow plate, an extrusion), when it sits on a coloured plaque, or when a hard seam (two stitch directions, two plates) splits it; heed the script's halo and seam warnings and keep the mark's own edge clean.
   - **Craft**: beside three references, it belongs; it is authored, not clip-art.
   Fix the hero until all three pass.

8. **Build the loop** (`references/motion-craft.md`, `references/premium.md`, `references/styles.md` for how the style moves). Start from `assets/template.html` (every frame a pure function `render(t)`). Original logo on its brand ground first, transform with a match cut built from the mark's own parts, hold the themed form longest, return, rest. The style moves the way it is really made (a sketch draws on, paper lifts and casts a shadow, paint spreads, stop-motion boils at 12 fps, glass catches light).

9. **Review as a harsh motion director** (`references/review.md`). Film a contact sheet bracketing every handoff and the seam (`scripts/shoot.mjs`). A fresh critic writes P0/P1 fix lines (no scores). Run `scripts/check_loop.py`. Fix every P0; re-shoot what changed.

10. **Sound** (`references/sound.md`): the material layer comes from the marks themselves, never hand-placed. While building (step 8), load `kits/score.js` and wrap the kit and its props so the page records every mark it draws; then `scripts/foley_score.py piece.html --style <kit> --T <s>` reads that record (or, failing it, the film) for every stroke, tap and process pass and renders the art style's real sound on them (graphite, brush, gouge, needle, scissors, burin, press), in sync, panned to where each mark is. Then the music, in the **occasion's** idiom (its own instruments, rhythm and scale: the occasion pack's Music line, or a short music search for occasions without a pack), restrained by the brand, with an original figure (`scripts/sound_kit.py`), one occasion signature at most, mixed by `Kit.write(..., foley=...)` to −14 LUFS. Check the spectrogram against the score; you cannot hear it, say so.

11. **Deliver**: the animated code, an MP4 with sound (`scripts/make_video.py`), the hero still, **an SVG of the transformed logo** (`scripts/export_svg.py piece.html --hold <t> --out <brand>-<occasion>.svg`: the page's `window.__svg(t)` as a clean flat vector of the themed mark, exact logo paths from `L.svgPath()` plus the occasion's shapes; if the page has none, a colour trace of the hold frame, which you say in the note), the references used, and a short delivery note (the shape reading, idea and style; the directions not built; who approved what; what was measured vs only looked at; whether a classic look was used as fallback; the weakest moment). Append a line to `memory.md` in the working folder (create it if it's missing).

## Rendering

**Use a style kit when one fits** (`kits/`): tested mark sets plus a process pass that make a style look genuinely made. Read the kit's README and draw the idea with its marks; don't rebuild the style from scratch. See `kits/README.md` for the list, their status and the occasions each fits. For a style without a kit, build it the same way: the style's real marks as drawing primitives, then one process pass (press, paper, thread) over everything, never filters on top of vector shapes.


Choose the style from the shape, references and brand, then the renderer from the style:
- **SVG + filters / canvas** for cut paper, sketch, ink, paint, print, felt, enamel: layered shapes with real shadows, paper grain, variable-width strokes, edge roughness.
- **WebGL shaders** for print presses, glass, neon, liquid, light; **three.js** for clay, ceramic, glass objects and isometric 3D.
- **Photoreal (Blender)** when the brand or occasion asks for a filmed, physical look; needs a GPU for a fast turnaround.
Recipes are in `references/styles.md`. Deliver code where the style allows, and an MP4.

## The rules that most often decide the result

- **Never clip-art.** Any authored style is welcome, sketch and paint included. If the hero could sit in an icon pack or a stock library, it fails, however clever the idea.
- **The shape picks the object.** The mark is never melted, inflated, filled in or bent to fit an object it isn't.
- **The brand stays visible**: silhouette, gaps, stroke weight and brand colour readable in every frame, the hold included.
- **The logo becomes the occasion; nothing is pasted on.** Themed shapes come from the mark's own parts.
- **The occasion reads with the sound off at thumbnail size.** Glow, bokeh and sparkle can finish a frame but never carry the occasion.
- **Original logo first** on its real brand ground, ~0.5–0.8 s; the occasion by ~2 s; the themed hold longest.
- **The hold is alive.** A themed hold that only sits there reads as a still that froze. Give it one slow secondary motion from the occasion or the medium (a lantern sways, light travels along engraved lines, snow keeps falling, ink keeps soaking, a stitch catches the light), small enough that the mark stays exact.
- **The mark fills the frame.** At the hold the themed form, logo included, spans about 60–75 % of the frame's shorter side; a thin or wide mark with small props must not float in empty paper. Measure the main body's bounding box on the hero frame (hanging cords and tassels may run past it). To make room, scale the mark only uniformly (`L.scaled(s, cx, cy)`), never re-proportion it.
- **Motion with a cause**: asymmetric easing by role, 2–4 frame overlaps, one lead action at a time; the action is the occasion's ritual or the style's making.
- **Approval is never self-approval** when a person or a fresh reviewer is available.

## Files

Paths in this file (`scripts/`, `kits/`, `references/`, `assets/`) are inside this skill's folder; from the working folder, run the scripts by their full path there. Make the pieces, `refs/` and `memory.md` in the working folder where the person wants the outputs, never inside the skill folder, which may be read-only. The one exception is step 1's `kits/logos/<name>`, which the kits' `demo-logo.html` pages read; if the skill folder can't be written, write it to `logos/<name>` in the working folder and have the piece load `logos/<name>/logo.js` from there. `memory.md` is one line per piece made (format in `references/directions.md`); create it on the first run.

- `references/read-the-mark.md`: the mark and the brand world; tracing rasters.
- `references/research.md`: research wells, visual references, subagent prompts.
- `references/precedents.md`: real high-craft holiday logos and idents.
- `references/directions.md`: shape → object, ideas, styles, gates, memory, lessons from tests.
- `references/styles.md`: art styles and how to render and move each one in code.
- `references/occasions.md`: packs for the top 10 occasions (cues, confusions, crafts, kit fit, sound signature, precedents).
- `references/occasion-cues.md`: cues for other occasions.
- `references/spec.md`, `references/banned.md` (including the classic-look fallbacks), `references/motion-craft.md`, `references/premium.md`, `references/sound.md`, `references/review.md` (who approves, the gates).
- `references/sound-research.md`: what each medium really sounds like and how to synthesize it (with sources).
- `scripts/`: `shoot.mjs`, `check_loop.py`, `brand_check.py`, `gate_sheets.py`, `tile.py`, `thumb_check.py`, `export_svg.py`, `stroke_score.py`, `foley.py`, `foley_score.py`, `sound_kit.py`, `make_video.py`; helpers `pw.mjs` (finds Playwright) and `deps.py` (checks node and ffmpeg).
- `kits/`: ready style kits (each a JS module, README and demo). The demos draw the sample mark in `kits/sample/` unless given `?logo=<name>`.
- `assets/`: `template.html`, `designer-brief.md`, `critic-prompt.md`, `recognition-prompt.md`, `brand-craft-prompt.md`.
