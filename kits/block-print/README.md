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
- Shapes everywhere: a `Logo`, a Path2D (evenodd), one ring `[[x,y]..]`, or a list of rings.

## Motion
Open on the flat logo, press texture comes in, the ground block is inked (a wipe), the gouge cuts in row by row,
hold, reverse. Jitter the press at ~8 fps (`jitterFps`) so it boils like a stop-motion print run, not a video filter.

## What makes it look fake (and what the kit does)
Even tone and identical cuts (cuts vary in length/width/bow by seed, rows fade and break up with distance);
clean vector edges (press roughens every edge and misregisters each ink); flat ink (patchy coverage, flecks, fibre).

## Any logo
```html
<script src="../logo/logo.js"></script><script src="../logos/mercury/logo.js"></script><script src="blockprint.js"></script>
const L=Logo(window.LOGO), BP=BlockPrint(canvas, BlockPrint.forLogo(L));   // inks, paper, mode from the logo
BP.logo(L,{ink,carve}); BP.press(t,{k});                                    // ink: ground block 0..1, carve 0..1
```
`BlockPrint.mode(L)` picks one of three treatments (override with `forLogo(L,{mode})`):
- **thick** (`strokeWidth ≥ 36`, e.g. Whop): the mark is its own block in the brand ink; tone cuts carved inside each part along its long axis, lit-to-shaded across it, plus an edge keyline. A dark mark prints in key; a coloured mark in its own colour.
- **thin** (thin strokes, e.g. Mercury): carving inside 9-unit strokes can't read, so the mark prints solid and a ground block in a tint of the brand colour is carved around it: a clear channel frees the mark, then echo cuts follow every stroke, hole and part outward, thinning with distance.
- **reverse** (light mark on a coloured ground, e.g. Exa): white-line print. The brand ground is the block; the mark is carved out of it to paper; echo cuts ring the mark (kept a solid channel away so the mark doesn't thicken) and sparse tone cuts open the far ground. At k=0 the whole frame is the flat brand ground.
Colours: `L.color` → key ink (dark) or ink b (coloured); `L.background` → block ink in reverse; ground tint = brand colour mixed 20–26% into white (`groundColor` to override), `paper` to override.
Still struggles: very fine detail under ~4 units gets eaten by the press roughness; reverse mode's far ground is an even dash field (reads as pattern); the thin-mode ground block is a square only (no circle/organic block); a dark brand ground (Mercury #171721 / Whop #141212) is not a built-in mode yet (pass inks by hand).
Field/iso-line code is original (Felzenszwalb EDT + marching squares written here).

Files: `blockprint.js`, `demo-vercel.html`, `demo-logo.html?logo=mercury|exa|whop` (or `#exa`), `test-*.html` wrappers, `test-*.png`, `tests.png`, `hero.png`, `winter-block-reference.html`.
