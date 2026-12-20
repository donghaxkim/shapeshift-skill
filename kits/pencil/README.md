# Pencil kit

Graphite pencil on toothy drawing paper: a designer's sketchbook study. Light construction left in (optionally in
one coloured pencil, e.g. non-photo blue), a searching outline with crossed, overshooting corners, hatching that
follows the form, tone built in layers, stumped (finger-blended) shadow, eraser lifts for highlights.

**Occasions**: any, for a thoughtful or editorial brand. It's a good fit for "how we made it" or "designer's sketch"
pieces. Make the coloured pencil the occasion colour: red for Christmas or Valentine's, green for St Patrick's, orange for
Halloween or Thanksgiving, gold or saffron for Diwali, and the rainbow (one pencil per element) for Pride. The subject
should be an object drawn as a *study* (an ornament, a lantern or diya, a clover, a pumpkin), not a cartoon.

## How it works (`pencil.js`, `window.Pencil(canvas, opts)`)
Marks write **pressure** into an offscreen canvas, never colour: R = graphite, G = stumped graphite, B = coloured pencil.
They add up ('lighter'), so layered hatching builds tone the way it does on paper. `K.process(t,{k})` is one WebGL pass
that lays the pressure onto paper:
- **Tooth**: a tileable 1024² paper height field made once (value noise at 4 scales, elongated felt pits, embossed
  fibres), rank-normalised so pressure *p* catches about the top *p* of the paper. Light strokes only touch the peaks
  and break up. Heavy strokes fill down into the valleys, and the pits stay as white flecks.
- **Stump** (G) settles into the valleys too: smooth tone, little tooth. It also softens any lines it is rubbed over.
- **Sheen**: the heaviest graphite turns silvery grey where the tooth faces the light. It never goes black (max ≈ 84%).
- **Coloured pencil**: the same tooth model, waxy, never dark.
- **Paper**: warm off-white with faint large-scale formation. Raking-light relief is kept tiny.
- `k = 0` shows the pressure as flat ink: the clean original logo (fill it with pressure 1). `k = 1` is full pencil.

## Marks
| call | what |
|---|---|
| `K.begin(t)` | clear. It also picks which of the `boilDrawings` (3) "redrawings" is shown, at `boilFps` (8). |
| `K.stroke(pts,{p,w,grade,grow,ch,id,taper,pfn})` | the primitive: a stroke that lands light, presses with a wandering hand, and flicks off. Three striated sub-lines (the tip's facets) plus a soft shoulder. `grow` 0..1 draws it on. |
| `K.line(a,b,{over:[before,after],bow,jitter})` | freehand straight line: slight arc, overshoot, endpoints that boil |
| `K.construct(a,b)` | 2H construction line with long overshoot |
| `K.circle(c,r,{start,sweep})` | a circle drawn in one go. Its ends overlap. |
| `K.outline(pts,{restate})` | edge by edge, crossing at corners, then a heavier restated pass a hair off the first one |
| `K.hatch(shape,{angle,spacing}` or `{from:[p,q],to:[r,s],n}`, `tone,grow,ragged,zig,clip})` | hatching that is parallel, or that follows the form (rules between two edges). The spacing, angle and length are irregular, and some strokes stop short. |
| `K.smudge(shape,{p,blur,smear,from,to,fade})` | stump: several offset passes dragged along `smear` |
| `K.erase(pts,{w,strength,soft})` | eraser lift along a path. It leaves a ghost on the peaks, so use it for highlights and for the exit. |
| `K.fill(shape,p,ch)` | flat pressure (the logo at k=0, an underlay) |
| `K.grades` | `2H`, `HB`, `2B`, `6B`: width and pressure presets |

## How it should move
Lines draw on in the order an artist works: construction, then outline, then hatching from light to dark, then
smudge, then eraser highlight, then a last accent. The drawing is shown **on twos** (12 fps) and **boils** (3 redrawings at 8 fps), so the
wobble, endpoints and pressure change slightly while it holds. Paper never moves. To leave: scrub it out with the
eraser (ghosts remain), then scribble the logo back in with a soft 6B and settle to flat (`k → 0`).
The demo: 0–0.5 s flat logo. The logo sinks into the paper as a rubbed underlay. Blue-pencil construction goes on
(circumscribed circle, axis, measuring ticks), then the outline, then the pyramid's faces hatched and stumped, then
an eraser-lifted ridge. It holds and boils from 3.8 to 4.5 s, the eraser scrub runs from 4.55 to 5.25 s, the 6B
scribble-in from 5.05 to 5.5 s, and it is flat again from 5.85 s.

## What makes pencil look fake (and what the kit does)
- **Uniform vector lines**: every stroke has pressure along it, tapers, facet striations and hand wobble.
- **Tooth as screen noise**: deposit is gated by a paper height field with structure (pits, fibres, multi-scale
  grain), not per-pixel noise. A pixel-hash only nudges it by ±2.5%.
- **Black darks**: tone is capped and turns silvery (sheen).
- **Grey wash for tone**: tone comes from layered hatching. Only the stump channel gives smooth tone.
- **Clean ruled hatching**: spacing, angle and length are jittered, some strokes stop short, and the direction zig-zags.
- **Perfect corners**: edges overshoot and cross, and get restated.
- **Static drawing**: boiling on twos.

Open-source: none used. gszep/pencil-shader (MIT) was not needed.

## Any logo
`demo-logo.html` shows the sample mark (`../sample/logo.js`); `demo-logo.html?logo=<name>` (or `#<name>`) shows `../logos/<name>/logo.js`, made with `python3 scripts/logo_prep.py logo.svg kits/logos/<name>`.
Load `../logos/<name>/logo.js` (from `logo_prep.py`) and `logo.js`, then `const P = K.prep(Logo(window.LOGO))` once. `P`
caches each ring sampled every 2 units with inward normals, its corners and which way each edge faces the light
(`cfg.light`, default upper-left), each part's long axis, a raster inside test and the block-in geometry. Then:

| call | what |
|---|---|
| `K.constructLogo(P,o)` | block-in: circle (round marks) or box lines, centre axes, ruled convex-hull edges, each elongated part's axis, ticks under the base |
| `K.outlineLogo(P,o)` | every ring, outer edges **and holes**, as overlapping freehand arcs. Curves are split into arcs of about 55–75 units that overlap. At sharp corners the lines run straight on and cross. Some arcs are restated a hair off the first line. Pressure is heavier on shadow-facing edges. |
| `K.alongLogo(P,o)` | thin-stroke mode: lines run along each stroke, offset from both edges in to the centre line. They drift so neighbouring lines cross at shallow angles, and they lift off where an offset leaves the mark (caps, crossings). |
| `K.hatch(P or P.parts[i], o)` | hatching clipped to the real shape: each scan line is cut into its inside spans (evenodd, so holes stay holes). `o.rel` sets the angle relative to the part's axis, and pressure follows `o.tone` along each stroke. |
| `K.shadeLogo(P,o)` | thick parts: a light layer along each part's axis (optionally coloured pencil), a cross layer and 6B accents on the side away from the light, and a stump clipped to the part |
| `K.highlightLogo`, `K.restateLogo`, `K.scribbleLogo` | soft eraser lift inside each lit edge, the last soft-pencil accent on shadow edges, and the 6B scribble-in used for the exit |

**Thin-stroke mode** is chosen automatically when `L.strokeWidth < cfg.thinBelow` (36 units). Those marks get construction
underneath, then outline arcs, then lines along the strokes. They get no hatched fill, because hatching can't hold a
9-unit strand. Line marks of 9 and 28 units use it; a bold mark (54, or the sample mark at ~56) is hatched and stumped per part.

**Colour.** `cfg.flatInk` / `cfg.flatGround` set the flat (k=0) frame. They default to black on white, so `demo-triangle.html` is unchanged. The demo
derives the rest from `LOGO.color` / `background`:
- dark mark: graphite in the mark's colour on a paper close to the brand ground (e.g. #272735 on cool white)
- light mark on a coloured ground: white pencil on paper of that colour, with construction in faint white pencil, because coloured pencil multiplies and disappears on dark paper (e.g. white on #1018EB)
- saturated mark: coloured pencil in the brand colour does the colouring, graphite only models the shadow side, the construction is in the brand colour, and the flat logo sinks into and returns from the coloured pencil, not graphite (e.g. an orange #E8501C)

Small tweaks for one logo go in the `BRAND` object in the demo.

**Also changed for every logo:** `K.fill` uses evenodd, hatch spacing clusters (slow noise on top of per-line jitter),
and `K.erase` is soft by default (a wide faint halo, then three nested passes trimmed at the ends so the lift fades in and
out; pass `hard:true` for the exit scrub).

**Still struggles:**
- Very thin strokes come out as an outlined tube with a lighter centre, not a solid strand. It reads as pencil, but it is lighter than the brand mark at small sizes.
- Lines along a stroke follow the edges, not a true centre line. At T-junctions and sharp inner corners they lift off early, which leaves small paler patches.
- Construction is generic (box, circle, hull, axes), not a designer's real proportion grid.
- Part shading treats each part as one cylinder-like form along its long axis, so compact, complex parts get a plain diagonal hatch.
- A frame of a thin-line mark takes about 0.3 s to draw, so live playback stutters on slow machines. Stills are deterministic.

## Occasion pieces (`pencil-props.js`)
**Marks at thumbnail (`R.bold`, default 1; `R.mark(S)`):** hatching (`hatch`, `hatchRings`, `from/to` courses) is laid at least .75 mark apart; each line stands for k old ones, so it is drawn wider (×.75k) and pressed harder (+20 % per k) to keep the value; no line (outline, accent, hatch) is under .3 mark wide and outlines are pressed 15 % firmer; eraser lifts ≥ .6 mark. The module wraps `K` for its own drawing only; the kit's API is unchanged. `R.bold=0` = the old fine drawing. Sheet legibility 0.60 → 0.63.
Load after `pencil.js`; every kit then has `K.props` (or call `PencilProps(K)`). All pieces are drawn with the kit's
own marks: freehand outlines that cross at corners, form-following hatching, a shadow-side cross layer, stump,
eraser lifts and a last 6B accent. No fills or gradients. Each takes `progress` (0..1, draws on in that artist's order),
`seed`, `ch` (`'g'` graphite or `'c'` the kit's coloured pencil, i.e. `cfg.accent`) and `p` (pressure scale).
Sheet: `props.html` (`__setT`, `?still`, progress sweep 0–3.4 s).

| call | piece · how it draws on |
|---|---|
| `hollyLeaf(base,tip,{width,spikes,spike,dip})` | real holly outline with spikes · outline → hatch → shadow half crossed (leaf folds on its midrib) → 6B on the shadow half → stump → midrib + sheen lifted with the eraser → each spike tip flicked with a 6B |
| `berry([x,y,r])`, `berries(list)` | red pencil · circle → two red hatch layers → graphite shadow crescent → blossom-end dot → crisp eraser glint; berries one after another |
| `holly(node,{leaves:[[angle,len,width]..],berries:[[dx,dy,r]..],gap})` | sprig: leaves fan out of the node one after another, graphite under the berries is lifted, then the berries |
| `fir(pts,{needle,step,shoots})` | bough: stem → needles swept forward, both sides, darker on the shadow side, growing along the stem → side shoots → stump |
| `firTree(base,h,{tiers,ratio})` | trunk + 2H axis → drooping tiers of needles top-down → shadow-side hatch and stump |
| `star(c,r,{points:5|8,inner})`, `star(c,r,{rayed:true,rays})` | 2H circle → outline → facets hatched (dark and light side of each point) → spines → stump → eraser glint; rayed: small core, rays of 3 lengths |
| `snow(box,{mode:'drawn'|'lift',n,size,t})` | drawn asterisk flakes on white paper, or eraser lifts on tone; `t` makes them fall |
| `drift(pts,{depth})` | snow line: the snow is the paper; the lip is shaded and stumped under the line, a few lifts sparkle |
| `cord(a,b,{w,sag})` | twisted cord: two edges then twist ticks from a downwards |
| `ribbon(pts,{w,folds})`, `bow(c,s)` | band edges → hatched along (in `ch`, default red) → folds crossed in graphite → edge lift; bow: loops, tails, knot |
| `cap(c,w,{angle,hook})` | bauble cap: box → fluting lines → shadow hatch → lift → wire hook; returns the hook point for a cord |
| `heart(c,s)`, `leaf(base,tip)`, `clover(c,s)` | the shared `solid()` treatment; leaf/clover get eraser-lifted veins / stem |

`R.solid(poly,o)` is the general treatment for any closed shape (outline, tone, shadow cross, stump, lift, accent).
Holly/star shapes are exposed as `hollyShape`, `starShape`, `heartShape`, `leafShape` for clipping or placement.
Known weak spots: the bauble cap is plain; the bow's loops are simple teardrops; very small pieces (<30 units) lose their hatching.
