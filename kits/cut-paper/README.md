# Cut paper kit (`cutpaper.js`, `window.CutPaper`)

Layered cut paper: jianzhi lace, stacked coloured card on spacers (Zim&Zou, Google's Lunar New Year 2023 doodle), and silhouette / shadow theatre (Reiniger) via a backlit mode.

**Fits:** Lunar New Year (red/gold jianzhi; occasion pieces: lantern, tassel, plum, firecrackers, coin, 福 doufang), Halloween (backlit silhouette, black on orange glow), Christmas (white lace snowflake windows, layered card), Valentine's (folded-symmetric hearts, red on pink), Easter (pastel stacked layers). Works for Diwali too (backlit = lantern).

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
Demo (`demo-triangle.html`, a hand-built triangle, 6 s, `__setT`, `?still`): flat logo → black sheet on card → knife cuts sawtooth, crescents, grains, petals (12 fps) revealing red and gold sheets → the three sheets lift in turn → hold → settle, cut-outs laid back in reverse → flat logo.

## What makes cut paper look fake (and what the kit does)
- Perfect vector edges → knife facets, overcuts, sub-pixel fibre on the edge.
- Drop shadow at one fixed offset → shadow offset and blur scale with each sheet's height above the receiving surface, through windows too.
- No thickness → lit/dark cut walls with a pale core (most visible on dark paper).
- Flat colour fills → fibre mottle per sheet, tone drift, warp shading, card texture.
- Floating islands in a paper-cut → only cut windows from a sheet (connected by construction); don't place loose pieces inside holes unless they sit on another layer.
- Smooth 60 fps easing → 12 fps on twos with frame nudges.

## Limits
4 sheets + card (pack more pieces of the same height into one sheet; colours are per-pixel so one sheet can hold several papers). No true 3D curl. The lace you design matters more than the shader: dense, hand-irregular, mirror-symmetric motifs read most like real jianzhi.

No third-party code. References used while building it: Met Open Access (CC0) cut-paper pieces (not shipped).

## Any logo
`demo-logo.html` shows the sample mark (`../sample/logo.js`); `demo-logo.html?logo=<name>` (or `#<name>`) shows `../logos/<name>/logo.js`, made with `python3 scripts/logo_prep.py logo.svg kits/logos/<name>`. Logic in `demo-logo.js`: `L=Logo(window.LOGO)`, `F=K.field(L)`, rings from `L.polys()`. Treatment by `L.strokeWidth`:
- **thin (< 14, e.g. a 9-unit line mark)**: no lace (no room). The mark is cut exactly from brand paper and lifted over two mats (`grow` 5.5 and 13), white and tinted ground; holes show the mat, so they stay holes.
- **medium (14–40)**: two rows of rice-grain windows walked along each stroke (`bands:[['leaf',…,'tan']]`), slits in the gaps, frame ≈ 0.14·stroke.
- **thick (≥ 40, e.g. the sample mark, a solid triangle)**: full lace with sawtooth row, scaled by stroke width.
Colours: card = `L.background` (or brand ground), top sheet = `L.color` (pure white made paper-white), accent under-sheet = darker ground for a light mark (white on blue), gold-tinted mark on a dark ground, lightened mark otherwise.
Struggles: dark grounds hide the cast shadows (a mark on #141212 reads by its rims, less by depth); thin logos get no lace, only layering; lace bands on tight curves/corners leave sparse spots; the lace is generic (leaf/drop/crescent families), not motif-specific to an occasion.

## Relief (folds and scores), added for the occasion pieces
Each sheet now has a hidden **relief map** as well as its colour. Only `K.light` reads it, scaled by `k`, so k=0 stays the flat original and the silhouettes don't change. Folded paper is flat facets, so the tones are flat per facet, not airbrushed.
- `K.tone(shape,v)` sets a facet's tone (−1 turned away from the lamp, +1 turned to it). `K.lit(nx,ny,tilt)` gives the tone of a facet tilted towards (nx,ny).
- `K.foldPoly(pts,a,b,{valley,tilt})` folds a piece along a→b. `K.crease(p,q)` adds a score lip. `K.pleat(p,q,{width})` adds a gathered fold that dies out.
- `K.ridge(F,{tilt,width,valley})` folds **any** shape (logo included) along its medial line. Strokes become centre-scored strips and dots become shallow cones.
- `K.overShade(shape)` adds the shade a piece casts on paper of the same sheet that was laid before it.
- `K.light(t,{shadow, relief})` sets the cast-shadow density (use about 1.4 on dark grounds) and the relief strength (default .42).

## Occasion pieces (`cutpaper-props.js` → `K.props`)
**Marks at thumbnail (`P.bold`, default 1; `P.mark(S)`, `P.relief()`):** cut paper's marks are value steps, so the mark rule (`../README.md`) sets them: fold facets are tilted × (1 + bold) so lit and shaded halves differ clearly, creases ≥ .25 mark wide and 1.4× stronger, the shade a piece throws is offset ≥ .55 mark (blur ≥ .3 mark), needle shoots ≥ 1.5 mark apart, punched dots ≥ .6 mark. On a sheet with pieces pass `K.light(t,{relief:P.relief()})` (.62 at bold 1). It stays flat colour by nature: `thumb_check.py` texture is low (0.04) even when the folds read; judge by legibility and by eye. `P.bold=0` = the old soft folds.
Load it after `cutpaper.js`. Every `CutPaper()` then has `K.props`. Pieces go on the current `K.layer(i)`. Every piece is **cut** (knife edges), **folded/scored** (relief) and **laid** (overlap shade). There are no strokes or gradients.

Common options: `seed`, `colour/colour2/light` (default palette `K.props.pal`), `tilt`, `shade`, and `progress` 0..1.

**How they draw on:** the pieces are laid one at a time, in the order a hand would lay them. The newest piece sits a hair off and turned, then settles. Rebuild the layer on twos as progress steps.

| piece | API | how it's made / draws on |
|---|---|---|
| fir bough | `fir(path,{size,spacing,length})` | A stem strip grows along the path. Fringed needle shoots, each folded on its axis, are laid alternately left and right in two greens. |
| fir tree | `tree(cx,cy,size,{tiers,star})` | Trunk first, then tiers from the bottom up. Each tier is a fringe-bottomed triangle folded down its centre and shades the tier below. The star goes last. |
| holly | `hollyLeaf(c,len,ang)`, `holly(cx,cy,s,{leaves,berries})` | A real 3-spike outline, folded on the midrib, with a scored vein and side veins. The leaves are laid, then the berries. |
| berries | `berries(c,r,n)` | Punched circles in a cluster. Each gets a small pale punched dot glued on as its highlight. |
| star | `star(cx,cy,r,{points:5\|8, rayed})` | A folded star: mountain ridges run to the tips, with valleys between, so each arm has a lit facet and a shaded one. `rayed` makes a sunburst. |
| snow | `flake(cx,cy,r)`, `snow(box,{flakes,fall,avoid})`, `drift(x0,x1,y)`, `dot`, `disc` | Punched dots and cut six-arm flakes (arms scored) in a hand half-drop. `fall` scrolls them. The drift is a scalloped cut strip with its lip turned up. |
| cord / ribbon / bow | `cord(a,b,{sag})`, `ribbon(path,{w,from:'mid',turn,pleats})`, `bow(cx,cy,s)` | The cord is a twisted strip (alternating facets with diagonal creases) that draws on from the hook. The ribbon is centre-folded, its ends turn down over an edge, and it gathers into pleats at pinch points. It unrolls from one end or from the middle. The bow is two ridged loops, notched tails and a pleated knot, laid as tails, loops, then knot. |
| bauble | `bauble(x,y,r)` → hook point | A crimped cap (alternating facets) and a ring hook. |
| heart, leaf, clover | `heart(cx,cy,s)`, `leaf(c,len,ang)`, `clover(cx,cy,s)` | A folded-and-cut heart (centre crease), a leaf with a midrib fold and scored veins, and a clover made of three folded hearts plus a stem. |

### Lunar New Year pieces
Same rules (cut, folded/scored, laid in hand order; `progress` 0..1; `P.mark`/`P.bold` honoured: fringe slits ≥ .22 mark wide and ~1.1 mark apart, knots ≥ .5 mark, crimp facets ~.9 mark, coin rim ≥ .6 mark, cast shade ≥ .45 mark). Palette additions in `P.pal`: `lred #c3272b`, `lred2`, `plum`, `pink`, `branch`, `gold2`, `ink`. `o.swing` (radians) hangs a piece about its top point and `P.around(c,a,fn)` rotates anything you draw: rebuild that layer on twos for a live hold (a draft through the room).

| piece | API | how it's made / draws on |
|---|---|---|
| tassel | `tassel(x,y,len,{w,swing,lag,cord,colour})` | Hangs from (x,y): a twisted cord, a gold diamond knot folded on both diagonals, a crimped gold cap, then a red fringe (strands turned alternately) whose slits are cut one by one from the bottom. `lag` bends the fringe a little further than the swing (follow-through). |
| lantern | `lantern(cx,cy,r,{ribs,squash,swing,tassel,hang})` → hang point | Round palace lantern. The red body is laid, curved meridian ribs are scored one by one (each gore a flat facet turned to its side, so it reads round), gold crimped caps top and bottom, the cord, then the tassel. |
| plum blossom | `blossom(cx,cy,r,{bud})`, `plum(path,{flowers,buds,twigs,flower,stem})` | Five round petals laid one over the next (each turned out from the centre, a scored vein), stamens scored, a gold punched centre. `plum` grows a kinked dark branch and twigs, then lays flowers and buds along them. |
| firecrackers | `firecrackers(top,n,{size,gap,swing})` | A gold cord draws down; red tubes are laid top to bottom, alternately left and right, each three facets across (rolled), with a gold wrap band and a dark fuse. |
| coin | `coin(cx,cy,r,{hole})` | A gold disc is laid, the square hole is **cut** (whatever is on the layers below shows through), a raised rim ring and the hole's rim are laid, four short folded bars stand for the inscription. |
| 福 doufang | `doufang(cx,cy,s,{flip,glyph,font,text})` | A red square set on its point, folded on its diagonals; a gold border strip; then 福 cut from gold paper and glued on (shade + lit edge in the relief). Uses the system CJK font; with none it falls back to a diamond lattice (`glyph:false` forces that). `flip` = upside down (福到了). Text in frame: the occasion must still read with it masked. |

`props.html?set=lny` lays all of them on one sheet (lantern and tassel swinging). Thumbnail check (640 px sheet, `thumb_check.py`): legibility 0.658 (PASS), texture 0.044 (cut paper is flat by nature, as for the Christmas sheet: 0.65 / 0.042).
Known limits: the swing rotates the piece's pixels on its layer, so rebuild that layer each tick (keep swinging pieces on a layer of their own); the coin's hole and the tassel's slits are windows and cut through anything earlier on the same layer; the 福 glyph depends on the viewer's fonts.

`props.html` shows all the pieces on one sheet, laid on in sequence (`__setT`, `?still`, 6 s loop).
Known limits: the pieces in one sheet share one height (overlap shade fakes the stacking). The snow `fall` is a scroll, not a tumble. Flakes are small at thumbnail size.
