# Engraving kit

Copperplate and steel engraving: the line work on banknotes, stamps, share certificates and Dürer prints. It carries all
tone with line width and spacing, in one ink (warm black, or banknote green/blue) on cream laid paper, plus an optional
second ink for a lathe-work underprint. It reads as serious, trusted, made by hand, so it suits fintech, infra and other
serious brands.

**Occasions:** New Year (a banknote "issue" of the logo), Thanksgiving, Christmas (a steel-engraved card or seal),
St Patrick's (one green ink, a rosette). It can also do anniversaries, launches and "Series A" posts. It is a poor fit
for Pride, Halloween or Holi, which need many colours or a loose hand.

## Use
```js
const E = Engraving(canvas, {paper:'#f1e6cc', inks:{key:'#1c1916', a:'#3d5e50'}, plate:[24,24,476,476]});
E.resize(1080);
// each frame:
E.begin();
E.courses([A,O],[A,D], {n:92, spacing:2.6, tone:(x,y,s,u)=>.25+.45*u, cut:s=>progress});  // contour hatching
E.fan(A,[O,B], {n:40, spacing:2.9, tone:(x,y,s,u)=>.4*u});                                // cross-hatch pass
E.stipple(shape, {tone:(x,y)=>.3});                                                         // flick work
E.lathe(cx,cy, {r0:30, r1:180, rings:150, petals:90, wave:3.2, ink:'a'});                   // lace ground
E.guilloche(cx,cy, {r0:186, r1:206, strands:20, petals:30});                                // rosette band
E.outline(tri, .75);                                                                        // keyline holds the silhouette
E.print(t, {k, wipe});
```
Everything works in a 500×500 space and is deterministic: the marks are seeded by `hash`, and `print` jitters only by
`floor(t·jitterFps)`.

## Marks (the plate)
- `burin(pts, w, ink)` is one line. Its half-width follows `w(u)`, and both ends close to a point (the lozenge left by a
  burin that enters at an angle, swells to full depth and lifts out).
- `engrave(fam, o)` is the core primitive: a family of lines `fam(s,u)`. Each line's half-width is `tone·spacing/2`, so
  tone sets the coverage. Where tone drops below a hairline the line breaks and each piece tapers. `cut(s)` moves the
  burin along line `s` and makes the line cut in. `pressure` adds the hand's slow swell. At tone 1 neighbouring lines
  merge into solid, which is how the kit gets in and out of the flat logo.
- `courses(railA, railB)` hatches along a form by stringing lines between two rails, for example the edges of a face.
  `bow` curves the lines. `fan(apex, rail)` draws radiating hatching, typically as the cross-hatch pass.
- `rule(shape, {angle, wave})` is a ruling-machine tint (straight or wavy) and also a third diagonal pass for the
  deepest shadow.
- `stipple(shape, {tone, angle})` draws dot-and-flick work: small lozenges on a jittered grid that soften transitions.
- `guilloche(cx,cy,{r0,r1,strands,petals})` is a rose-engine braid band. These are machine lines, so their width is
  uniform. `sweep` draws the ring on.
- `lathe(cx,cy,{rings,petals,amp,wave,waves,twist,weight})` is the lathe-work lace ground: wavy rings crossing their
  neighbours, with a slow swirl.
- `circle`, `outline`, `fill`, `clip`, `cached(key, fn)`. Use `cached` to stamp a finished ornament, which keeps loops
  fast. The current clip still applies, so a cached ornament can be wiped.

## Print (`E.print(t,{k,wipe})`, one WebGL pass)
The ink spreads a hair into the damp sheet. Edges are slightly ragged. Thin lines hold less ink and print greyer than
wide ones. The ink colour varies a little with the load. Plate tone is a faint wiped film, swirled and streaked, heavier
toward the plate edge. The bevel leaves a fine inked line and is embossed into the paper with light from the upper left
(shadow on the top and left, highlight on the bottom and right). The pressed paper is smoother. The paper is laid paper
with chain lines, fibre and a few inclusions. `wipe` (0..1) sweeps a band of smeared tarlatan film diagonally across the
plate. At `k = 0` you get the clean drawing: pure ink on white with no paper effects.

## How it moves
- **In:** the flat logo becomes damp paper (k), and the burin then opens the solid into contour lines, course by course,
  from the apex down (tone goes from 1 to the target, with the cutting front tapered).
- **Build:** a second pass cuts the cross-hatching line by line, then a third diagonal pass in the deepest shadow, then
  flicks. The lathe ground and rosette are turned around it (an angular `sweep`).
- **Hold:** at least 1 s.
- **Out:** a tarlatan wipe sweeps diagonally. The ornament wipes off behind it and the lines swell back into the solid
  logo (tone goes back to 1). Then `k` goes to 0.
- Keep `jitterFps` low (6). Engravings are crisp, so only the paper should shimmer, never the lines.

## What makes engraving look fake, and how the kit avoids it
- Lines of constant width, or tone made with grey fills. Here every mark is a swelling, tapering burin polygon and tone
  comes only from line width.
- Straight screen lines across a form. Here courses run between the form's own edges and cross-hatching fans with the
  form.
- Hatching that tapers to nothing at a silhouette and loses the brand shape. Here a fine keyline from `outline` holds
  the exact silhouette, and the solid underlay fills any region whose lines are meant to be merged, so no seams show.
- Perfectly black, perfectly sharp lines on a flat colour. Here the print pass adds ink spread, lighter thin lines,
  plate tone, the embossed plate mark and laid paper.
- A tidy fishnet ground. Here the lathe has a swirl (`wave`, `twist`) and is weighted toward the rim, like the security
  lace on 19th-century notes.

Open-source: none used. Everything is written from scratch. The references used were public-domain Met Open
Access prints (not shipped).

## Any logo
`demo-logo.html` engraves a plain mark with no occasion: with no query the sample mark (`../sample/logo.js`), with
`?logo=<name>` (or `#<name>`) `../logos/<name>/logo.js` from `logo_prep.py`. `demo-triangle.html` is a hand-built triangle.

**Passing a logo.** Load `../logo/logo.js` and a `logo.js` from `logo_prep.py`, then build the form once:
```js
const L = Logo(window.LOGO), F = Engraving.form(L);             // distance field of the mark, ~0.25 s at load
const FO = Engraving.form(L, {outer:true, res:1});              // silhouette only (holes filled), for grounds
E.contours(F, {from:-90, to:0, spacing:2.3, tone:(x,y,d,nx,ny)=>.55-.34*(nx*-.62+ny*-.78)});  // inside, parallel to the edges
E.contours(F, {levels:[2,4.3,6.6], tone:...});                  // outside: echo lines round the mark and into every hole
E.keyline(F, .55);                                               // burin line round every ring (outers and holes)
```
`F.d(x,y)` is the signed distance (<0 inside), `F.normal(x,y)` the outward normal (for light), and `F.iso(d)` the
contour at distance `d` as closed polylines (cached). `E.lines(polys, o)` engraves any polylines with tone-by-width, so
`courses`/`fan` (two rails, a triangle's faces) are only needed for hand-built forms. Contour hatching is lit like a
raised relief: the face of each stroke that turns toward the light gets thin lines, the face that turns away gets
heavy ones. The vignette ground is a ruled tint whose tone is knocked out by `FO.d`, so the lines break and taper an
even distance from the silhouette.

**Thin strokes** (`L.strokeWidth < 16`, e.g. a 9-unit line mark): there's no room for hatching inside, so the strokes stay solid
ink and the engraving goes round them. Echo contours fill the counters and holes, heavier on the side away from the
light, so an interlace reads as a relief. Strokes from ~16 to 30 units get 5–7 lines across.

**Colour.** `Engraving(canvas, {paper, inks:{key, a}, flat:{paper, key}})`: `flat` is what k=0 shows (the brand
ground and the mark colour), `paper`/`key` are the print. An ink lighter than the paper (white on blue) is printed
opaque instead of multiplied, and the demo swaps the light: for a light ink, ink marks light, so lit faces and
the glow side carry the heavy lines. The demo takes the colours from the logo (`L.color`, `L.background`); the `BR` object in `demo-logo.js` overrides
them for one logo, e.g. an orange key with #141212 as the second ink for the ground and border.

**What still struggles.** Sharp inner corners and T-junctions (the top of a line-drawn pyramid) make tight, wiggly little
contours where the distance field has a ridge. The lit/shaded split along a thick bar's centre line is a hard step
(faceted, like the pyramid's ridge), not a smooth roll. Light ink on a dark ground looks more like a reversed
banknote than a classic engraving, and the lit-side lines make light strokes read a little thinner than the flat mark.
The distance field is a 1000² raster, so features under ~1 unit are softened. Under ~400 px the fine ground aliases
into dashes.

## Third ink
`inks:{key, a, b}`: `b` (default `#9b2a2a`, a red) is a third plate channel printed exactly like `a` (multiplied, or
opaque if lighter than the paper). Use it for cords, berries, bows, hearts. Draw with `ink:'b'`.

## Occasion pieces (`engraving-props.js`)
**Marks at thumbnail (`P.bold`, default 1; `P.mark(S)`):** every line family (courses, contours, rules, `E.lines`) is laid at least .85 mark apart, measured over the family's real extent, with fewer lines each swelling wider so the tone (width/spacing) is kept; single lines (keylines, outlines, flicks, needles, rays) are at least .2 mark half-width; fir needles ≥ 2 marks long and .9 mark apart. `P.bold=0` = the fine banknote spacing (only for a piece that fills the frame). Sheet legibility 0.50 → 0.55: the fir tree's needle mass still reads as tone at 160 px.
Load it after `engraving.js`; every instance then has `E.props`. Every piece is cut with the kit's own marks (swelling,
tapering burin lines, tone by line width, flicks, keylines) and printed by `E.print`: no fills, no gradients. Sheet:
`props.html` (`?still`, `window.__setT`, staggered draw-on sweep then a tarlatan wipe).
```js
const P = E.props;            // all take {progress 0..1, seed, ink:'key'|'a'|'b', light:[lx,ly]}
P.fir(pathOrFn, {needle, w, stem, shoots, shootAt:[[u,side,len],..]})  // bough: stem, drooping side shoots, needles
P.firTree(cx, baseY, h, {tiers, width, star})                          // small whole fir
P.holly(cx, cy, len, angle, {spikes, breadth}) · P.leaf(...)            // spiked leaf, vein-hatched halves
P.berries(cx, cy, r, {n}) · P.berry(cx, cy, r)                          // engraved spheres, highlight = bare paper
P.star(cx, cy, r, {points:5|8, inner, rot}) · P.star(cx,cy,r,{rayed:true, rays})
P.flake(x, y, r) · P.snowfall([[x,y,r],..], {avoid}) · P.falling(t, T, {n, box, rmin, rmax})  // seamless loop
P.drift(topPathOrFn, {bottom, depth})                                   // snow line: bare paper over ruled shadow
P.cord(a, b, {sag, w}) · P.ribbon(path, {width}) · P.bow(cx, cy, size)
P.cap(cx, topY, w, {h}) → {hook:[x,y]}                                 // fluted bauble cap + wire hook
P.heart(cx, cy, size) · P.clover(cx, cy, size)                         // contour relief, same lighting as logos
```
**How they draw on (`progress`).** The burin's order: fir — the stem is cut left→right along its path, needles open
behind the cutting front, each side shoot starts when the front passes its root; tree — trunk, leader, then tiers top
down; holly/leaf — keyline, midrib, then each half's vein hatching; berries — one after another, courses top down;
star — keyline, then each facet's courses; rayed star — boss, rays one by one, flicks; flake — arms grow out (crystals,
r ≥ 3.5) or flicks appear (tufts); drift — the broken edge line, then the shadow rules from the top; cord — grows from
`a` to `b`; ribbon/bow — edges then courses; bow — tails, loops, knot; cap — box, flutes, crimped rim, hook; heart/clover
— keyline, then contours from the edge inward. The tarlatan wipe takes them off like anything else (they honour the
current clip and transform). Pieces are deterministic; fir and relief forms are cached by their arguments
(`Engraving.form` at res 1, ~50 ms the first time). Snow is engraved, never discs: crystals are broken six-armed lines
with barbs, small flakes are tufts of flicks. Weakest: the ribbon reads more as a stranded band than a folded silk.
