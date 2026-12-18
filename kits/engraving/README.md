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

Open-source: none used. Everything is written from scratch. The references are in `refs/` (public domain, Met Open
Access).
