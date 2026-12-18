# Cut paper kit (`cutpaper.js`, `window.CutPaper`)

Layered cut paper: jianzhi lace, stacked coloured card on spacers (Zim&Zou, Google's Lunar New Year 2023 doodle), and silhouette / shadow theatre (Reiniger) via a backlit mode.

**Fits:** Lunar New Year (red/gold jianzhi), Halloween (backlit silhouette, black on orange glow), Christmas (white lace snowflake windows, layered card), Valentine's (folded-symmetric hearts, red on pink), Easter (pastel stacked layers). Works for Diwali too (backlit = lantern).

## How it works
1. **Marks (Canvas 2D, 4 layers + card).** You cut paper; you don't draw shading.
   - `K.layer(i)` choose sheet 0..3 (paint order = stack order).
   - `K.sheet(pts, colour)` a piece of paper. Points are turned into **knife edges** (`K.knife`): short straight facets with tiny deflections. Pass `{exact:1}` to keep a brand silhouette exact.
   - `K.window(pts)` cut a hole out of the current sheet, with **overcuts** (the blade runs a hair past some sharp corners).
   - `K.crescent(p,q,b1,b2)` jianzhi "moon-tooth"; `K.lens(p,q,b)` rice-grain/petal; `K.teeth(p,q,{n,depth,side})` jianzhi sawtooth row; `K.punch(x,y,r)` punched hole.
   - `K.field(shape)` signed distance field of any shape (Logo, Path2D, pts). `K.lace(F,{seed,frame,bridge,size,mirror,rings,bands,passes,types})` packs a **freehand lace** into it: a solid frame band along every edge (holes too), a sawtooth row, then rows of one motif each walked along the iso-lines (moon-teeth, petals, drops, grains, spacing and size drifting by hand), then a free centre and dots/slits in the gaps. `mirror:x` = folded once and cut (halves identical, crease visible). `K.motif(type,…)` one freehand outline (leaf/drop/crescent/slit/dot: bent axis, asymmetric profile, wobble). `K.cut(list,n)` cuts the first n (for stop-motion).
   - `K.sheet(L, colour, {grow:d})` takes a Logo (evenodd); `grow` > 0 = a mat around the mark, < 0 = an under-sheet hidden inside its edge.
   - `K.score(p,q,{strength})` fold crease (uneven light/dark, as from folding the sheet to cut it symmetrically).
   - `K.poly.inset/ngon/circle/lerp` geometry helpers.
   Layers are cached: call `K.begin()` + marks only when the cut-out changes (the demo keys on the number of windows cut).
2. **Light (one WebGL pass), `K.light(t,{k,h,move,fold,cam,curl,backlit})`.** (Second pass: each sheet has a height map = spacer height + **curl** where little paper surrounds a point, so tips, corners and thin lace lift; shadows are **contact-hardening** across three blur levels chosen per pixel by height, density varies, plus an ambient-occlusion halo; thin bright rim on lamp-facing cut walls, dark rim on the far side, rim width wobbles; fibre fuzz on every edge; tooth lit by the raking lamp; tone mottle; lamp pool; sensor grain; `cam` drifts the camera so layers shift by parallax ∝ height.) Photographs the stack: one lamp (`light` option, default upper-left); each sheet casts a shadow onto whatever is under it, offset and blurred in proportion to the **height difference** (`h`, drawing units, 0–12); a contact shadow when sheets lie close; the cut **wall** facing the lamp shows the paper's lighter core, the far wall goes dark; per-sheet fibre/formation mottle and tone; low-frequency warp (sheets aren't flat, and catch the light a little); matte card with fibre and lamp falloff. `move[i]=[dx,dy,angle,scale]` places a sheet (slide in, stop-motion nudge); `fold[i]` 0..1 folds a sheet in about its pivot and darkens it as it tilts. Heights are forced to stay in stack order.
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

## Any logo
`demo-logo.html?logo=mercury|exa|whop` (or `#exa`; `test-<name>.html` wrappers for filming). Logic in `demo-logo.js`: `L=Logo(window.LOGO)`, `F=K.field(L)`, rings from `L.polys()`. Treatment by `L.strokeWidth`:
- **thin (< 14, Mercury)**: no lace (no room). The mark is cut exactly from brand paper and lifted over two mats (`grow` 5.5 and 13), white and tinted ground; holes show the mat, so they stay holes.
- **medium (14–40, Exa)**: two rows of rice-grain windows walked along each stroke (`bands:[['leaf',…,'tan']]`), slits in the gaps, frame ≈ 0.14·stroke.
- **thick (≥ 40, Whop, Vercel)**: full lace with sawtooth row, scaled by stroke width.
Colours: card = `L.background` (or brand ground), top sheet = `L.color` (pure white made paper-white), accent under-sheet = darker ground for a light mark (Exa), gold-tinted mark on a dark ground (Whop), lightened mark otherwise.
Struggles: dark grounds hide the cast shadows (Whop reads by its rims, less by depth); thin logos get no lace, only layering; lace bands on tight curves/corners leave sparse spots; the lace is generic (leaf/drop/crescent families), not motif-specific to an occasion.
