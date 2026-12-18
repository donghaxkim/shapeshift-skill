# Embroidery kit

Satin and fill stitch on linen: the premium embroidered-patch look (Apple's embroidered logo, Google's stitched St Patrick's Doodle), plus hand stitches: running, stem, split, French knots, and a cross-stitch mode. `embroidery.js` exposes `window.Embroidery(canvas, opts)`.

**Fits:** St Patrick's (green satin shamrock), Valentine's (red satin heart), Pride (one colour per satin band), Christmas (red/green/white, gold border), Diwali (zari: set `metal:'gold'` and gold thread renders metallic), Lunar New Year (red and gold). It suits warm, handmade occasions. Avoid it for Halloween unless the brief asks for a patch.

## How it works (two parts, like the craft)
1. **Marks.** Every mark is a list of individual **stitches**: a straight piece of thread between two needle holes. Marks are queued in stitching order.
   - `E.stitch(x0,y0,x1,y1,{c,w})` is the primitive.
   - `E.satin(railIn, railOut, o)` lays a satin column. Stitch direction follows the column, and needle holes wander slightly, which leaves gaps and overlaps.
   - `E.border(pts, width, o)` is a padded satin border around a polygon. The outer edge stays exact (the silhouette is kept) and the corners are mitred, so stitch direction turns at each corner.
   - `E.fill(pts, {angle, len, spacing, stagger})` is fill (tatami) stitch: staggered rows sewn back and forth, so the needle holes form the faint diagonals you see on real patches.
   - `E.satinFill(pts, {angle})` is satin across a small shape, for petals, hearts and leaves.
   - `E.run`, `E.stem`, `E.split` sew along polylines. `E.knot(x,y,r)` makes a French knot. `E.cross(pts,{cell})` is cross-stitch.
   - `E.pad(pts, amount)` adds hidden padding that raises satin.
   - `E.flat(shape, colour, alpha)` and `E.ink(pts, colour, w, alpha, dash)` print flat ink on the cloth. Use them for the clean logo at k=0 and for blue transfer lines.
2. **Sew** (`E.sew(t, {k, progress, needle, holes})`) is the process pass. It lays the first `progress` of the queue into a thread G-buffer: albedo, stitch direction (axial, cos2θ/sin2θ), a thread height profile that dips at each needle hole, a per-stitch twist phase, and two blurred reliefs. One WebGL pass then renders:
   - **Thread:** Kajiya–Kay anisotropic sheen along each stitch's tangent, so every satin section catches the light differently by its angle. It also adds twisted-ply ridges (phase is random per stitch), per-stitch sheen variance, dark valleys between stitches, unlit needle pits, padded dome relief and metallic tint for `metal` thread.
   - **Cloth:** slubby plain-weave linen with per-thread colour. The stitching casts a shadow and darkens on contact, the weave is pulled slightly toward dense stitching, and soft folds radiate from the edges (pucker).
   - `k`: 0 shows the clean flat digital image (white ground, flat colour), and 1 shows full embroidery.

Options: `fabric`, `threads:{name:hex}`, `thread` (default stitch width in units; 2–2.5 reads well at 1080), `metal`, `sheen`, `pucker`, `weave`, `fuzz`, `light:[x,y,z]`. All randomness is seeded hashing, so `sew(t)` is a pure function of t and the queue. 500×500 units, `E.resize(px)`.

## How it should move
- **Sew in, in stitching order.** Animate `progress`. The partial stitch grows, and with `needle:true` a steel needle rides the sewing point, trailing thread from its eye that sags and then pulls taut as each stitch completes. Sew fills first and borders last, as a machine does.
- **Open** on the flat logo (`k` 0→1). The logo becomes a transfer print and dashed pattern line on the linen, then thread covers it.
- **Unpick to return.** Run `progress` backward. `holes` (0..1) shows needle holes where stitches were, and they fade. Then `k` goes 1→0.
- In the hold the light is fixed. Don't rotate the sheen unless the camera moves.

## What makes embroidery look fake (and what the kit does)
- **Smooth shading or gradients over a shape.** The kit has none. All tone comes from stitch angle against the light, valleys and relief.
- **One uniform texture** (carbon fibre or "woven" look). Twist phase and sheen are random per stitch, needle holes are dark pits that don't sparkle, and fill rows are staggered with jitter.
- **Threads too fine to resolve.** At 1080 keep `thread` at 2 or more. Sub-pixel stitches alias into moiré.
- **Floating on the cloth.** The kit adds a cast shadow, contact darkening and pucker. Linen weave shows between hand stitches.
- **Cross-stitch kitsch.** Cross-stitch exists as a mode, but use satin and fill for brands.

## Any logo
Load the shared loader and a prepared logo, then hand the `Logo` to the kit:
```html
<script src="../logos/exa/logo.js"></script><script src="../logo/logo.js"></script><script src="embroidery.js"></script>
<script>const L=Logo(window.LOGO);const E=Embroidery(canvas,{fabric,ground,threads:{key:L.color}});
E.begin();E.logo(L,{c:'key'});E.sew(t,{k,progress});</script>
```
`E.logo(L,o)` digitises the mark the way a machine embroiderer would and returns the mode it chose:
- **Bold marks** (`L.strokeWidth` ≥ 36, e.g. Whop): per part, a tatami fill (`E.fill` now takes a list of rings, even-odd, so holes stay holes), then a padded satin border along every ring, outer edges and holes alike (`E.edgeBorder`). Border width is clipped where the shape narrows, so small parts don't fill in.
- **Thin marks** (< 36, e.g. Mercury, Exa): a low tatami underlay, then **satin along the strokes** (`E.strokeSatin`). Every edge point sends a stitch across the stroke to the opposite edge (found by ray-casting a raster mask of the mark), so the stitch direction follows the stroke and turns at bends. Where a ray finds no clean opposite edge (corners, joins) it stops at the medial line (a distance transform tells it when another edge is nearer), so strokes meet on a mitre with a small fill knot under it, like a digitised join.
- Options: `mode:'satin'|'fill'`, `thinBelow`, `angle` (fill angle), `border`, `len`, `spacing`, `satin:{spacing,slant,maxSpan,fanReach}`. Lower-level: `E.mask(L)`, `E.dist(L)`, `E.edge(L,ring,sp)`, `E.cast(L,p,n,max)`.
- Any `{path:Path2D(evenodd), polys(), parts, strokeWidth}` works, not only the loader's.

**Colour.** Thread = `L.color`; `ground` (new option) is the flat brand ground shown at k=0 (`L.background` or the brand's ground); `fabric` is the cloth at k=1. `demo-logo.html` uses natural linen leaning toward the ground for light grounds, and cloth dyed in the ground colour for dark or coloured grounds (Exa blue, Whop #141212). Ink on the cloth is relative to the ground, so a light transfer (chalk) on a dark or coloured cloth works; the demo uses blue pen on light cloth and chalk on dark. Pure white marks are sewn in off-white thread.

**Fill no longer reads as carbon fibre.** Fill stitch lengths vary ±28 % (`vary`), rows drift with thread tension and each stitch tilts slightly (`wobble`), so the sheen breaks up stitch by stitch; sheen also varies per thread and in soft bundles, per-stitch albedo varies more, and loose fibres (fuzz) stray off ~40 % of stitches.

**What still struggles.** Joins where three or more strokes meet (Exa's apex and side vertices) are a fill knot with a few stray fan stitches from the concave corners: it reads as embroidery, but a human digitiser would lay one deliberate turning satin there. Bold fills (Whop) read as a grainy, dashed texture at 1080 rather than smooth tatami. Very thin strokes (< ~5 units) give satin only a couple of threads wide: raise to 1080+ or use `E.run`/`E.stem` along the rings instead. Stroke detection is by `L.strokeWidth`, one number per logo; a logo mixing a thick body with hairlines gets one mode for all of it.

`demo-logo.html?logo=mercury|exa|whop` (or `#exa`), `test-*.html` wrappers, `test-mercury.png`, `test-exa.png`, `test-whop.png` (1080 holds), `tests.png` (flat above, embroidered below).

## Occasion pieces (`embroidery-props.js`)
**Marks at thumbnail (`E.props.bold`, default 1; `.mark(S)`, `.thread()`):** in embroidery the mark is the stitch, so the pieces are sewn in a heavier thread: width = max(cfg.thread, .6 mark) (3.6 units, crewel wool rather than stranded cotton), and stitch lengths, satin spacing, stem/run/split lengths, knot sizes and fly-stitch needle spacing grow with it (fewer, fatter stitches). Set `bold` before queueing the pieces. `bold 0` = the kit thread. Still the weakest at 160 px: satin blends into a band, only the stitch-direction sheen and the needles read (legibility 0.62 → 0.64).
Load after `embroidery.js`; every `Embroidery(canvas,opts)` then has `E.props`. Every piece is real stitches, never a flat fill: needles are fly stitches, leaves fishbone satin, berries and baubles padded satin, snow French knots and seed stitch, cords couched metal thread. Each call returns `{group, from, to}`.
- `fir(path,{shoots,shootLen,shootDown,len,spacing,angle,snow})`: a bough along a polyline or `u→[x,y]`. Stem-stitch twig, two flat combs of needles (three greens, silver-green underside glints, pale new growth at the tips), side shoots, brown bud knots; `snow:true` heaps French-knot snow on top. `firTree(cx,baseY,h,{star,rows})`: drooping tiers on a satin trunk with a star.
- `hollyLeaf(x,y,angle,len,{spines})`, `holly(x,y,{size,angle,berries})`, `berries(x,y,{n,r})`: spined leaves in fishbone satin with split-stitch outline and pale vein; padded berries with a seed-stitch highlight and a dark eye knot.
- `star(x,y,r,{points:5|8,inner,type:'rays'})`: padded satin facets (stitches from the axis to the edge, so the halves of each ray catch the light differently), or straight-stitch rays round a knot.
- `snow({x,y,w,h,n},{avoid,minGap,r})` (falling, sewn top to bottom), `snowflake(x,y,r)`, `snowOn(path,{clumps})` (snow resting on a line), `drift(crestPath,bottomY)` (white tatami under a knotted crest).
- `cord(path,{lay,gap,couch})` (laid metal thread that follows curves, tied down by small couching stitches), `hanger(top,bottom,{loopR})` (cord knotted at the object and looped over the branch), `ribbon(path,width)` (satin band, running-stitch edges), `bow(x,y,size)`.
- `bauble(x,y,r,{c,bandC,capC,cap})` (padded satin ball, stem-stitch bands, highlight stitch and knot, cap), `baubleCap(x,y,w)` (vertical satin cap + stem-stitch hook).
- Other occasions: `heart(x,y,size)` (two padded satin halves), `leaf(x,y,angle,len)` (fishbone), `clover(x,y,size)` (three heart leaflets + stem).
Colours: `opts.c` or a palette key (`fir`, `fir2`, `firdk`, `tip`, `silver`, `bark`, `holly`, `holly2`, `vein`, `red`, `redhi`, `redsh`, `gold`, `star`, `couch`, `snow`, `snow2`, `ribbon`, `clover`, `clover2`); a thread of that name in `opts.threads` overrides the kit default. Pass `seed` to vary.

**How they draw on.** Each piece is queued in real sewing order (twig before needles, base to tip; pad, fill, outline, vein; snow top to bottom). Either sew everything in queue order with `E.sew(t,{count})` (`E.props.count(handle,p)` gives the count for a piece at progress p), or give each piece a group (`{group:'fir'}`, default = its own name; nested parts inherit it) and call `E.sew(t,{groups:{fir:p1,snow:p2}})`, so each piece is sewn (or unpicked, running p back to 0) on its own clock with the needle riding the active stitch. `E.group(name)` tags any other stitches, e.g. the logo. New in core: `groups`, `needleLen`, `needleAng`. `props.html` (sweep, `?still`, `window.__setT`) and `props.png`.

## Files
`embroidery.js` (module) · `embroidery-props.js` + `props.html`/`props.png` (occasion pieces) · `demo-vercel.html` (6 s loop, `?still`, `window.__setT`) · `marks.html`/`marks.png` (every mark once: satin heart, shamrock, zari gold border and stem, running/split, French knots, cross-stitch) · `hero.png` (t=3.8) · `sheet.png` · `compare.png` (hero beside Met/AIC pieces) · `refs/` + `refs/SOURCES.md`.

No third-party code. Ink/Stitch was not used (GPL). pyembroidery (MIT) was not needed. The stitch layouts are original.
