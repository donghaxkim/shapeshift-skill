# Cut paper kit (`cutpaper.js`, `window.CutPaper`)

Layered cut paper: jianzhi lace, stacked coloured card on spacers (Zim&Zou, Google's Lunar New Year 2023 doodle), and silhouette / shadow theatre (Reiniger) via a backlit mode.

**Fits:** Lunar New Year (red/gold jianzhi), Halloween (backlit silhouette, black on orange glow), Christmas (white lace snowflake windows, layered card), Valentine's (folded-symmetric hearts, red on pink), Easter (pastel stacked layers). Works for Diwali too (backlit = lantern).

## How it works
1. **Marks (Canvas 2D, 4 layers + card).** You cut paper; you don't draw shading.
   - `K.layer(i)` choose sheet 0..3 (paint order = stack order).
   - `K.sheet(pts, colour)` a piece of paper. Points are turned into **knife edges** (`K.knife`): short straight facets with tiny deflections. Pass `{exact:1}` to keep a brand silhouette exact.
   - `K.window(pts)` cut a hole out of the current sheet, with **overcuts** (the blade runs a hair past some sharp corners).
   - `K.crescent(p,q,b1,b2)` jianzhi "moon-tooth"; `K.lens(p,q,b)` rice-grain/petal; `K.teeth(p,q,{n,depth,side})` jianzhi sawtooth row; `K.punch(x,y,r)` punched hole.
   - `K.score(p,q,{strength})` fold crease (uneven light/dark, as from folding the sheet to cut it symmetrically).
   - `K.poly.inset/ngon/circle/lerp` geometry helpers.
   Layers are cached: call `K.begin()` + marks only when the cut-out changes (the demo keys on the number of windows cut).
2. **Light (one WebGL pass), `K.light(t,{k,h,move,fold,backlit})`.** Photographs the stack: one lamp (`light` option, default upper-left); each sheet casts a shadow onto whatever is under it, offset and blurred in proportion to the **height difference** (`h`, drawing units, 0–12); a contact shadow when sheets lie close; the cut **wall** facing the lamp shows the paper's lighter core, the far wall goes dark; per-sheet fibre/formation mottle and tone; low-frequency warp (sheets aren't flat, and catch the light a little); matte card with fibre and lamp falloff. `move[i]=[dx,dy,angle,scale]` places a sheet (slide in, stop-motion nudge); `fold[i]` 0..1 folds a sheet in about its pivot and darkens it as it tilts. Heights are forced to stay in stack order.
   `backlit:true` = shadow theatre: card becomes a warm glow (`glow` option), sheets block light, thin coloured sheets transmit like gel with visible fibre clouds.
3. **Transition:** `k` 0 = the flat clean original (white ground, flat colours, no shadow/texture/warp), 1 = full paper.

## How it should move
Stop-motion, not tweens: animate on twos (12 fps). Windows appear one cut at a time; sheets **lift with stagger** (shadow grows and softens as each rises) and settle with a small overshoot, like card on foam spacers; hand-placed pieces nudge a fraction of a unit between frames while moving. Pieces slide (`move`) or fold in (`fold`). Never morph or squash paper; paper is rigid.
Demo (`demo-vercel.html`, 6 s, `__setT`, `?still`): flat logo → black sheet on card → knife cuts sawtooth, crescents, grains, petals (12 fps) revealing red and gold sheets → the three sheets lift in turn → hold → settle, cut-outs laid back in reverse → flat logo.

## What makes cut paper look fake (and what the kit does)
- Perfect vector edges → knife facets, overcuts, sub-pixel fibre on the edge.
- Drop shadow at one fixed offset → shadow offset and blur scale with each sheet's height above the receiving surface, through windows too.
- No thickness → lit/dark cut walls with a pale core (most visible on dark paper).
- Flat colour fills → fibre mottle per sheet, tone drift, warp shading, card texture.
- Floating islands in a paper-cut → only cut windows from a sheet (connected by construction); don't place loose pieces inside holes unless they sit on another layer.
- Smooth 60 fps easing → 12 fps on twos with frame nudges.

## Limits
4 sheets + card (pack more pieces of the same height into one sheet; colours are per-pixel so one sheet can hold several papers). No true 3D curl. The lace you design matters more than the shader: dense, hand-irregular, mirror-symmetric motifs read most like real jianzhi.

No third-party code. Refs: `refs/SOURCES.md` (Met Open Access, CC0).
