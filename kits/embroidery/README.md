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

## Files
`embroidery.js` (module) · `demo-vercel.html` (6 s loop, `?still`, `window.__setT`) · `marks.html`/`marks.png` (every mark once: satin heart, shamrock, zari gold border and stem, running/split, French knots, cross-stitch) · `hero.png` (t=3.8) · `sheet.png` · `compare.png` (hero beside Met/AIC pieces) · `refs/` + `refs/SOURCES.md`.

No third-party code. Ink/Stitch was not used (GPL). pyembroidery (MIT) was not needed. The stitch layouts are original.
