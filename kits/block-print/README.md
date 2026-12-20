# Block print kit

Woodblock / linocut relief printing in code. You **carve** flat ink separations with gouge marks, then **press** them
onto paper with one WebGL pass (per-ink misregistration, patchy coverage, flecks, rough edges, paper fibre, overprint).
Fits winter / Christmas / New Year / Lunar New Year (folk-print tradition), Thanksgiving, Halloween (black key on orange).

## Marks
- `BP.cut(x0,y0,x1,y1,w,ink,bow)` one straight push of the gouge (enters thin, swells, lifts out); `BP.cutAlong(pts,w,ink)` the same along a curve.
- `BP.carve(shape,{angle,spacing,len,tone(x,y),width,seed})` rows of cuts that clear ink: texture and tone.
- `BP.echo(shape,{side:'out'|'in',from,gap,count,width,fade,amount,clip})` rows of cuts that follow the outline at growing distances (ground carved around a form, or modelling along strokes). `amount` 0..1 cuts them in, row by row outward.
- `BP.edge(shape,{inset,width})` white keyline just inside every edge. `BP.halo(shape,d)` a clear channel around a form.
- `BP.rod`, `BP.bough`, `BP.line`, `BP.block(rect)` (hand-cut block outline), `BP.fill(shape,ink)`.
- `BP.press(t,{k})`: k=0 clean flat separations (the original logo, exact colours), k=1 full print.
- `flatGround` option (`BlockPrint(canvas,{flatGround:true})` or a colour): at k=0 the frame shows the paper / brand ground colour instead of pure white, so a logo on #f4f4f5 opens on #f4f4f5. Default off (old behaviour).
- Shapes everywhere: a `Logo`, a Path2D (evenodd), one ring `[[x,y]..]`, or a list of rings.

## Motion
Open on the flat logo, press texture comes in, the ground block is inked (a wipe), the gouge cuts in row by row,
hold, reverse. Jitter the press at ~8 fps (`jitterFps`) so it boils like a stop-motion print run, not a video filter.

## What makes it look fake (and what the kit does)
Even tone and identical cuts (cuts vary in length/width/bow by seed, rows fade and break up with distance);
clean vector edges (press roughens every edge and misregisters each ink); flat ink (patchy coverage, flecks, fibre).

## Any logo
```html
<script src="../logo/logo.js"></script><script src="../logos/<name>/logo.js"></script><script src="blockprint.js"></script>
const L=Logo(window.LOGO), BP=BlockPrint(canvas, BlockPrint.forLogo(L));   // inks, paper, mode from the logo
BP.logo(L,{ink,carve}); BP.press(t,{k});                                    // ink: ground block 0..1, carve 0..1
```
`BlockPrint.mode(L)` picks one of three treatments (override with `forLogo(L,{mode})`):
- **thick** (`strokeWidth ≥ 36`, e.g. a bold mark, or the sample mark): the mark is its own block in the brand ink; tone cuts carved inside each part along its long axis, lit-to-shaded across it, plus an edge keyline. A dark mark prints in key; a coloured mark in its own colour.
- **thin** (thin strokes, e.g. a 9-unit line mark): carving inside 9-unit strokes can't read, so the mark prints solid and a ground block in a tint of the brand colour is carved around it: a clear channel frees the mark, then echo cuts follow every stroke, hole and part outward, thinning with distance.
- **reverse** (light mark on a coloured ground, e.g. white on blue): white-line print. The brand ground is the block; the mark is carved out of it to paper; echo cuts ring the mark (kept a solid channel away so the mark doesn't thicken) and sparse tone cuts open the far ground. At k=0 the whole frame is the flat brand ground.
Colours: `L.color` → key ink (dark) or ink b (coloured); `L.background` → block ink in reverse; ground tint = brand colour mixed 20–26% into white (`groundColor` to override), `paper` to override.
Still struggles: very fine detail under ~4 units gets eaten by the press roughness; reverse mode's far ground is an even dash field (reads as pattern); the thin-mode ground block is a square only (no circle/organic block); a dark brand ground (e.g. #141212) is not a built-in mode yet (pass inks by hand).
Field/iso-line code is original (Felzenszwalb EDT + marching squares written here).

## Occasion pieces (`blockprint-props.js`)
**Marks at thumbnail (`P.bold`, default 1; `P.mark(S)`):** the pieces follow the mark rule in `../README.md`: every gouge cut and the gap between cuts is about `mark(S)` = max(6, S/16) units wide (the fir is resampled so needle cuts sit 1.2 mark apart, needle cuts .85 mark wide; holly, leaf and star get 2–4 veins/ridges a side instead of 5–9; snow flakes ≥ 1.25 mark with fewer of them; key rims ≥ .6 mark). `BP.bough` takes `nw` (needle cut width) for this. `P.bold=0` = the old fine cutting, for a piece that fills the frame. Check with `scripts/thumb_check.py` (sheet 0.55 → 0.65).
Load after `blockprint.js`; every instance gets `BP.props`. All pieces are carved and printed with the kit's own marks: hand-cut outlines (wandering edge + chips), a key rim under the ink, gouge cuts for modelling and highlights, then the press roughens and misregisters them like the logo. No smooth fills, no gradients.
```js
const P=BP.props;            // every call: {seed, progress 0..1, ink:'key'|'a'|'b'|'c'|'paper'}
P.fir(pts,{len,width,shoots}); P.firTree(cx,baseY,h,{tiers,trunk});
P.hollyLeaf(cx,cy,ang,len); P.berries([[x,y]..],r); P.holly(cx,cy,{size,leaves:[angles],berries});
P.star(cx,cy,r,{points:5|8,inner}); P.rayStar(cx,cy,r,{rays});
P.snow([x0,y0,x1,y1],{count,size,clip:(x,y)=>bool}); P.drift(x0,x1,y,{depth,amp,shade});
P.cord(a,b,{w,sag}); P.ribbon(pts,{w}); P.bow(cx,cy,size); const {hook}=P.cap(cx,cy,w);
P.heart(cx,cy,size); P.leaf(cx,cy,ang,len); P.clover(cx,cy,size,{leaves:3|4});  P.quad(a,ctrl,b,n) → points
```
How they draw on (`progress`): the piece is **inked** first (a roller wipe across it, ~0–0.5), then the **gouge cuts go in** one after another (~0.35–1), each cut pushing in over its own moment. Boughs and cords instead grow along their path from the first point; berries are stamped (rim, ink, then the highlight crescent is cut); snow flakes are cut out one by one (paper shows through whatever is inked under them); the snow line clears the ground to paper left→right, then its shade cuts go in.
Details: holly = real spined outline, gouged midrib + veins, key shade cuts on one half; cord = keylined band with diagonal paper twist cuts (reads as rope at thumbnail, give it `w`≥3); fir tree = rough serrated tiers, white chevron cuts on the lit side, key cuts on the shade side; stars = ridge cut down each ray plus shade cuts on one half (faceted). Geometry is cached per params+seed, so animating progress is cheap; pieces follow the canvas transform (swing them with `g.rotate`).
Sheet: `props.html` (`window.__setT`, `?still`, each piece draws on in turn).
**Lunar New Year pieces** (same marks, same mark rule, same inked-then-cut draw-on; sheet: `props.html?sheet=lny`, `props-lny.png`, legibility 0.63 / texture 0.13 at 160 px):
```js
P.rope(pts,{w,ink,progress});                       // cord along any path (keylined band + paper twist cuts)
const {top,bottom}=P.knot(cx,cy,s,{ink,w,progress}); // pan-chang knot: 45° lattice of cord, three ear loops, hanging loop, tail
P.tassel(cx,cy,len,{w,ink,capInk,swing,progress});  // gold bead, bound neck, red skirt; thread cuts down it, ragged fringe
const {hook}=P.lantern(cx,cy,r,{ink,capInk,swing,tassel,tasselLen,progress});  // round palace lantern + tassel
P.blossom(cx,cy,s,{ink,heartInk,progress}); P.plum(pts,{flowers:[[u,size]..],size,width,twigs,ink,woodInk,progress});
P.firecrackers(a,b,{size,angle,ink,bandInk,lit,progress});   // herringbone string; lit 0..1 burns it from the foot up
P.coin(cx,cy,r,{ink,holeInk,progress});             // round cash coin, square hole cut through, raised rims, four stamped marks
P.doufang(cx,cy,s,{ink,borderInk,charInk,fu,upside,progress});  // diamond-set red square, gold border, 福 (fu:false = empty)
```
How they draw on: the knot is tied in a knotter's order (hanging loop and frame as one cord, then the lattice, then the ears); the tassel's bead stamps, the neck is bound, the skirt is inked downward and its threads are cut top to bottom; the lantern body is inked bottom-up, the gold caps wipe on, ribs are gouged along the meridians, then the highlight and shade cuts, then the tassel; plum wood grows from the base, buds stamp and flowers open as it passes; firecrackers stamp in along the fuse; the coin's rim is cut round, then the hole is punched; the doufang is inked on the diagonal, the gold border is cut round it and 福 is written stroke by stroke in order (relief strokes in `charInk`, ≥ 1.05 mark wide). `swing` (rad) bends a tassel's skirt only: lag it behind the canvas rotation you swing the thing with, for follow-through. Default inks follow the sheet (`b` red, `a` gold, `key`); remap with `ink`/`capInk` when `b` is a brand colour (the Whop piece keeps `b` = #FA4616 for the mark and puts red on `c`). With `kits/score.js`, wrap with `Score.wrap(BP.props,{kind:{knot:'stroke',coin:'stroke'}})`: score.js's name rule would otherwise call a knot and a coin taps, though each takes 0.4–0.7 s to make.
Still to do: the lantern is front-on only (no turn); the 福 strokes are a constructed regular-script skeleton, not a calligrapher's; firecracker `lit` draws a flash and chips but no smoke.
 Snow needs an inked ground under it to show (paper flakes on paper are invisible).

Files: `blockprint.js`, `blockprint-props.js`, `props.html` (`?sheet=lny`), `props-lny.png`, `demo-triangle.html` (a hand-built triangle, 6 s loop, `?still`, `window.__setT`), `demo-logo.html` (any logo: `demo-logo.html` shows the sample mark (`../sample/logo.js`); `demo-logo.html?logo=<name>` (or `#<name>`) shows `../logos/<name>/logo.js`, made with `python3 scripts/logo_prep.py logo.svg kits/logos/<name>`).
