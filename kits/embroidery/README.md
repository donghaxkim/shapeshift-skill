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
<script src="../logos/<name>/logo.js"></script><script src="../logo/logo.js"></script><script src="embroidery.js"></script>
<script>const L=Logo(window.LOGO);const E=Embroidery(canvas,{fabric,ground,threads:{key:L.color}});
E.begin();E.logo(L,{c:'key'});E.sew(t,{k,progress});</script>
```
`E.logo(L,o)` digitises the mark the way a machine embroiderer would and returns the mode it chose:
- **Bold marks** (`L.strokeWidth` ≥ 36, e.g. the sample mark): per part, a tatami fill (`E.fill` now takes a list of rings, even-odd, so holes stay holes), then a padded satin border along every ring, outer edges and holes alike (`E.edgeBorder`). Border width is clipped where the shape narrows, so small parts don't fill in.
- **Thin marks** (< 36, e.g. a 9-unit line mark): a low tatami underlay, then **satin along the strokes** (`E.strokeSatin`). Every edge point sends a stitch across the stroke to the opposite edge (found by ray-casting a raster mask of the mark), so the stitch direction follows the stroke and turns at bends. Where a ray finds no clean opposite edge (corners, joins) it stops at the medial line (a distance transform tells it when another edge is nearer), so strokes meet on a mitre with a small fill knot under it, like a digitised join.
- Options: `mode:'satin'|'fill'`, `thinBelow`, `angle` (fill angle), `border`, `len`, `spacing`, `satin:{spacing,slant,maxSpan,fanReach}`. Lower-level: `E.mask(L)`, `E.dist(L)`, `E.edge(L,ring,sp)`, `E.cast(L,p,n,max)`.
- Any `{path:Path2D(evenodd), polys(), parts, strokeWidth}` works, not only the loader's.

**Colour.** Thread = `L.color`; `ground` (new option) is the flat brand ground shown at k=0 (`L.background` or the brand's ground); `fabric` is the cloth at k=1. `demo-logo.html` uses natural linen leaning toward the ground for light grounds, and cloth dyed in the ground colour for dark or coloured grounds (a saturated blue, #141212). Ink on the cloth is relative to the ground, so a light transfer (chalk) on a dark or coloured cloth works; the demo uses blue pen on light cloth and chalk on dark. Pure white marks are sewn in off-white thread.

**Fill no longer reads as carbon fibre.** Fill stitch lengths vary ±28 % (`vary`), rows drift with thread tension and each stitch tilts slightly (`wobble`), so the sheen breaks up stitch by stitch; sheen also varies per thread and in soft bundles, per-stitch albedo varies more, and loose fibres (fuzz) stray off ~40 % of stitches.

**What still struggles.** Joins where three or more strokes meet (the apex of a line-drawn pyramid) are a fill knot with a few stray fan stitches from the concave corners: it reads as embroidery, but a human digitiser would lay one deliberate turning satin there. Bold fills read as a grainy, dashed texture at 1080 rather than smooth tatami. Very thin strokes (< ~5 units) give satin only a couple of threads wide: raise to 1080+ or use `E.run`/`E.stem` along the rings instead. Stroke detection is by `L.strokeWidth`, one number per logo; a logo mixing a thick body with hairlines gets one mode for all of it.

`demo-logo.html` shows the sample mark (`../sample/logo.js`); `demo-logo.html?logo=<name>` (or `#<name>`) shows `../logos/<name>/logo.js`, made with `python3 scripts/logo_prep.py logo.svg kits/logos/<name>`.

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
- **Lunar New Year** (silk red and gold zari, the Suzhou/Xiang way; `props.html?lny`, `?lny&dark` on dyed dark cloth; `props-lny.png`):
  - `lantern(x,y,r,{ribs,squash,cordLen,tasselLen,tassel,cord,sway})`: round palace lantern: padded satin gores between meridian ribs, alternate gores in a second red at the opposite slant (so they catch the light differently), gold stem-stitch ribs and rim, vertical-satin gold caps, couched cord above, tassel below. Sewn cord, cap, gores left to right, ribs, bottom cap, tassel.
  - `tassel(x,y,len,{n,spread,sway,capC})`: French-knot head, padded gold binding with a stem band, then long straight silk strands fanning out (three stitches each, so they can bend). `sway` (units, or a function of depth 0..1) bends the strands; for a moving tassel keep the handle and displace its stitches per frame (see below).
  - `plum(path,{flowers:[u..],buds:[u..],knots,size})`, `plumFlower(x,y,size)`: an angular winter-plum branch in three stem-stitch lines with bark knots; five-petal flowers in padded satin (petals stitched across, two pinks), a dark knot centre and gold straight-stitch stamens tipped with knots; dark-pink bud knots.
  - `firecrackers(x,y,{n,len,size,curve,aspect,droop,spark,look})`: a bianpao string: couched gold cord with n pairs of red paper tubes stacked almost level (`droop` .16 rad) into a dense red braid, each a satin column (`aspect` 2.6:1) with ONE gold label band, a dark twisted-paper end knot and a stem-stitch fuse; the end of the string is lit (a downward spray of yellow/orange/red straight stitches, `spark:false` to drop it). Blind-tested: the old look (short fat tubes with gold bands at both ends, angled well down, `look:'spool'`) read as **thread spools**, and steeply angled tubes read as a **fir branch** at 96 px.
  - `couchedBorder(pts,width,{rows,c,couchC,gap})`: metal-thread couching inside a convex polygon: `rows` pairs of gold thread laid round the border, tied down by small red silk stitches staggered row to row (brick pattern). Use it instead of `E.border` for a gold frame: a reviewer called the padded satin gold border "flat, template patch"; couched rows read as raised metallic thread. `P.cord` gained `gap0` (couching start offset).
  - `coin(x,y,r,{hole})`: round cash coin, gold satin stitched radially between the square hole and the rim (the light turns round it), stem-stitch rim and hole outline; the hole stays open cloth.
  - `fu(x,y,size,{c,rotate})`: 福 sewn as satin columns along its 13 strokes (礻 + 畐), stroke width ≥ .5 mark.
  - `doufang(x,y,size,{corners,holes,border,fu,fuC,borderC,angle})`: a diamond-set square: red tatami ground, padded gold satin border mitred at the corners, gold 福 in the middle. `corners` takes any four points (a mark's own extremes), `holes` leaves rings open in the fill (a logo sewn on its own), `border:false` leaves the border out (sew it as its own group).
  - Palette keys added: `red2`, `lantern`, `plum`, `plum2`, `plumdk`, `branch`, `stamen`, `paper`, `fu`.
  - Thumbnail check (`scripts/thumb_check.py`, 640 px sheet): on linen PASS (legibility 0.65, texture 0.073); on dark dyed cloth the same sheet is 0.56 / 0.044 (FAIL): red and gold satin on near-black loses mark contrast at 160 px. On a dark brand ground, make the pieces bigger and let the gold carry the edges.
  - **A moving hanging piece** (tassel, firecracker string, lantern): the queue is static, so keep the handle `{from,to}`, store each stitch's rest x0,y0,x1,y1 once, and per frame offset x by `sway(t)·depth` (depth² for a soft tassel, linear for a stiff string) before `E.sew`. Nothing is re-queued, so groups and ranks stay valid. Used in `out/lny/supabase/piece.html`.
Colours: `opts.c` or a palette key (`fir`, `fir2`, `firdk`, `tip`, `silver`, `bark`, `holly`, `holly2`, `vein`, `red`, `redhi`, `redsh`, `gold`, `star`, `couch`, `snow`, `snow2`, `ribbon`, `clover`, `clover2`); a thread of that name in `opts.threads` overrides the kit default. Pass `seed` to vary.

**Sound (kits/score.js).** With `score.js` loaded and `Score.on`, `E.sew` records itself: in `groups` mode one stroke per group (`sew:<group>`, progress = that group's p, x/y = the needle's actual stitch), otherwise one `sew` stroke at the active stitch. `foley_score.py` then voices every group exactly when and where it is sewn or unpicked (no pixel guessing). Pass `silent:true` to `E.sew` to keep a call out of the record.

**Ground for Lunar New Year.** Red + gold on near-black dyed cloth with a green mark read as Christmas in a blind test; cream silk (`fabric:'#efe3c8'`) with the brand's dark ground kept only for the opening (`ground`) fixed the read and lifted thumb texture from 0.046 to 0.070.

**How they draw on.** Each piece is queued in real sewing order (twig before needles, base to tip; pad, fill, outline, vein; snow top to bottom). Either sew everything in queue order with `E.sew(t,{count})` (`E.props.count(handle,p)` gives the count for a piece at progress p), or give each piece a group (`{group:'fir'}`, default = its own name; nested parts inherit it) and call `E.sew(t,{groups:{fir:p1,snow:p2}})`, so each piece is sewn (or unpicked, running p back to 0) on its own clock with the needle riding the active stitch. `E.group(name)` tags any other stitches, e.g. the logo. New in core: `groups`, `needleLen`, `needleAng`. `props.html` (sweep, `?still`, `window.__setT`).

## Files
`embroidery.js` (module) · `embroidery-props.js` + `props.html` (occasion pieces; `props.html?lny` / `props-lny.png` for Lunar New Year) · `demo-triangle.html` (a hand-built triangle, 6 s loop, `?still`, `window.__setT`) · `marks.html` (every mark once: satin heart, shamrock, zari gold border and stem, running/split, French knots, cross-stitch) · `demo-logo.html` (any logo; no query = the sample mark; hold t=3.8). References: Met/AIC pieces (not shipped).

No third-party code. Ink/Stitch was not used (GPL). pyembroidery (MIT) was not needed. The stitch layouts are original.
