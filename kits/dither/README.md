# Dither / ASCII kit (`window.Dither`, `dither.js`)

The "cyber / terminal" look for dev-tool brands: a fixed grid of device pixels carrying tone only through dither
patterns or glyph cells, shown on a real medium (CRT, LCD, e-ink, thermal paper). Classic Mac 1-bit, terminals,
Obra Dinn, Low-tech Magazine.

**Fits:** New Year (amber/green phosphor + firework bursts), Halloween (bat/pumpkin icons, green CRT), Christmas
(snowfall, snowflake/star), and any occasion for dev-tool brands (heart, clover, diya icons for Valentine's,
St Patrick's, Diwali). The occasion has to read through shapes and palette, never through added gradients.

## Pipeline (like the real thing)
1. **Source** (500×500, Canvas 2D): `D.begin()`, `D.fill(shape, ink|tone)`, `D.ramp(...)`, `D.radial(...)`. The source is
   only shown at `k=0` (the clean flat logo); everything else is turned into marks.
2. **Marks** on the device grid (`res`×`res`, default 270 → 4 output px per device px at 1080):
   - `D.dither({method:'atkinson'|'fs'|'bayer4'|'bayer8'|'threshold', block, noise, frame, rows})` — real serial error
     diffusion (serpentine Floyd–Steinberg, Atkinson 6/8) or ordered Bayer between the two bracketing palette colours.
     `block` = coarse resolution (8,4,2,1 for a resolve), `noise` = static that settles.
   - `D.ascii({cell:[5,8], ramp, edges, scramble:(col,row)=>p, frame, gamma})` — density picks the glyph, strong edges
     pick slope glyphs (`/ \ | _ -`) like a hand ASCII artist; glyphs are a monospace font thresholded to device pixels
     (a ROM-font look). `scramble` gives per-cell random glyphs until each cell locks.
   - `D.text`, `D.type(str,col,row,n,t)` (typing + block cursor), `D.line`/`D.outline` (Bresenham 1-px keylines),
     `D.pattern(shape,'gray'|'light'|'dark'|'diag'|'bricks'|'dots'|'weave'|'scales'|'stars'|'hlines'|'vlines')`
     (MacPaint-style 8×8 fills), `D.solid`, `D.sprite(rows,x,y)`, `D.icon(name,x,y,scale)` with hand-pixelled
     `heart, star, clover, bat, pumpkin, diya, snowflake`, `D.burst(x,y,u,{seed,ink})` (fireworks whose trails fade
     through a Bayer threshold), `D.snow(t,{n,speed,ink})`, and `D.get/D.set/D.screen()` for raw pixel work.
3. **Display** `D.display(t,{k, medium, wipe, flash, curvature, mask, bloom, glow})`, one WebGL pass:
   - `crt`: every device pixel is a gaussian beam spot; spots merge along the scanline, gaps between lines, beam
     widens with brightness (so black pixels on white round off and shrink), halation bloom, optional aperture grille,
     barrel curvature + vignette + bezel, faint glass reflection, flicker and a rolling refresh band. Scanline width
     adapts to output density to avoid moiré.
   - `lcd`: square cells with gap grid and a shadow cast on the backplane (Game Boy/early Mac LCD).
   - `eink`: reflective paper, mottled soft particle edges; `flash` = refresh inversion.
   - `thermal`: round heater dots, print-head banding, rare dead elements, warm paper, blue-black ink.
   `k` 0→1 crossfades the clean source into the medium and ramps every medium effect. `wipe` (0..1) draws the beam
   row for a scanline wipe. Low frame rate: everything keys off `floor(t*fps)` (default 12).

Colours: `palette:{bg, fg, a, b}` (brand + occasion accents; 2 colours = true 1-bit). Deterministic: no Math.random.

## How it should move
Coarse → fine resolve (block 8→4→2→1), static settling out, glyphs scramble then lock top-down, scanline wipes for mode
changes, a typed prompt, dither patterns crawling as the light moves (the pattern re-solves every frame — that shimmer
*is* the style). Step time at 8–12 fps; never tween smoothly between pixel positions.

## What makes it look fake (and what the kit does)
- A smooth vector with a pixel filter → the picture is re-solved on a fixed device grid every frame; edges are stairs.
- Flat square pixels with a scanline overlay → beam spots that bloom and merge, brightness-dependent beam width.
- Random sprinkled dots → only real algorithms (Bayer, F–S, Atkinson), and ordered dither never mixes unrelated colours.
- ASCII as a font at arbitrary size → glyphs live in a cell grid of device pixels, chosen by density *and* edge slope.
- Silhouette lost in light tones → 1-px Bresenham keyline around the logo (classic Mac drawing).

## Any logo
Pass a `Logo` object (`../logo/logo.js` + a `logo.js` from `logo_prep.py`): `const info = D.useLogo(L, {res:'auto'})`.
Or use the whole timeline: `DitherLogoDemo(canvas, L, {palette, medium, prompt})` from `logo-demo.js`
(`demo-logo.html?logo=mercury|exa|whop`, also `#name`; `test-<name>.html` are fixed wrappers for shoot.mjs).
- **Exact silhouette.** `useLogo` rasterises the evenodd path on the device grid and, with `res:'auto'`, picks the
  smallest grid of 270/360/540 (4/3/2 output px per device px at 1080) at which the pixel mark has the logo's exact
  topology (same part count, every hole open, 4-/8-connected check) and strokes ≥ 3 device px. After `D.dither`,
  `D.logoClip({moat})` re-imposes it: edge pixels become a 1-px keyline, holes and a moat around the mark are cleared,
  so shading never changes the outline and ground dither never fills a hole or bridges two parts.
- **Thin-stroke mode** (`info.thin`, strokes < 9 device px, e.g. Mercury at 4.7 px): the mark is drawn solid; the
  dither lives on the ground — a dithered shadow that swings with the light (`D.logoShadow`), sparse vignette dots,
  and in text mode an ASCII aura whose glyphs follow the logo's contours (`D.logoAura` + `D.logoAscii`). Thick marks
  (Exa 15 px, Whop 29 px) are also shaded inside by Atkinson dither (`D.logoShade(angle, lo, hi)`), and in text mode
  cells that fit fully inside get knocked-out glyphs.
- **Colour:** `Dither.logoPalette(L, ground)` → `{fg: L.color, bg: ground || L.background || neutral}`. The mark is
  always the ink/phosphor, the ground is the screen floor, so a light mark on a coloured ground (Exa white on #1018EB)
  and a bright mark on dark (Whop orange on #141212, an amber-monitor look) work as-is.
- **Vercel fix:** the old demo turned the triangle into a 3D pyramid; `demo-vercel.html` now runs the same pipeline,
  so the hold is the exact flat triangle, shaded only by dither inside a keyline.
- **Moiré:** CRT scanline depth is now a parameter (`scan`, default .45, mixed with a gap-free beam) and fades out
  below 3.2 output px per line, so frames shown at 1/2 or 1/3 size don't band.
- **Still struggles:** the coarse→fine resolve (block 8/4/2) necessarily breaks thin strokes for ~0.4 s each way;
  in ASCII mode a thin mark gets no glyphs of its own (only the aura) and hairline logos (< 3 device px even at 540)
  would need a bigger grid than the kit offers; a near-white mark on near-white ground has no tone room for shading.

## Occasion pieces (`dither-props.js`)
**Marks at thumbnail (`P.bold`, default 1; `P.mark(S)`, `P.block()`, `P.res()`):** in dither the mark is the pixel, so the pieces are drawn on a coarser grid of `P.block()` × `P.block()` device pixels, block = round(.6 × mark × res / 500) (2 at res 270, 4 at res 540); keylines, Bayer steps, highlight pixels and glyph strokes all grow with it, the logo keeps the device grid. Positions and sizes given with `device:true` (and bulb `size`) are in piece pixels (`P.res()` across). Labels that are not pieces: set `P.bold=0` while drawing them (see `props.html`). Pieces under ~12 piece pixels become sprites. `P.bold=0` = device pixels (old look). Sheet legibility 0.69 → 0.75.
Load after `dither.js`; every `Dither()` then has `D.props` (also `DitherProps(D)`). Each piece is drawn only with the
kit's marks: aliased raster on the device grid, tone by Bayer threshold (one half of a star arm, the far side of a
berry), 1-px Bresenham keylines/wires/needles, hand-set highlight pixels, ROM-font glyph cells (5-wide hand cells for
`* + o ^ '`, which a thresholded font turns into blobs). No smooth fills, no alpha. Positions/sizes in 500 units, or
device px with `device:true`. Inks are palette names. Common options: `ink, shade, hi, keyline, seed, progress, soft, mode`.
- `fir(pts)` bough: stem wire, side shoots, needles toward the tip (`mode:'glyph'` = `/ \` needles). `firTree(x,y,{h})`:
  stepped tiers with sawtooth hems, dithered shade side, trunk, `ornaments`, `star`; `mode:'glyph'` = ASCII tree.
- `holly(x,y,{size,leaves:2|3})` spiky leaves (real pointed outline + midrib) + `berries`; `berry/berries` dithered spheres.
- `bulb(x,y,{size,lit,glow})` C9 light: green socket, dithered body, highlight pixel, dithered halo (`glowSkip` clips it); off = dim checker.
- `star(x,y,{points:5|8|'rayed'|'glyph', twinkle, glow, facet})`.
- `snow(t,{box,n,mode:'pixel'|'glyph'|'mix',loop,avoid})` 1-px, checker 3×3, plus, 5×5 flakes / `* + . '` glyphs.
  `drift({y,x0,x1,depth,amp,taper})` crest keyline + Bayer stipple in the hollows (`mode:'glyph'`: `_ - / \` crest).
- `cord(a,b,{sag})` (returns `at(u)` to hang bulbs), `ribbon(pts,{w})` twist bands + sheen pixels, `bow(x,y,{size})`.
- `cap(x,y)` ribbed cap + wire hook, `bauble(x,y,{r,band})`; `heart`, `leaf` (`clover:3|4`); helpers `glyph`, `halo`, `line`, `lock`.

**How they draw on (`progress` 0..1):** pixel pieces *resolve*: every pixel has an order along the piece's growth
(bough base → tip and shoots after their joint, star/berry centre → out, tree top-down, cord from its anchor, bow knot →
loops → tails) and appears when a front passes it; the front is a Bayer threshold, so the leading edge is an
ordered-dither dissolve. Glyph pieces *build up*: each cell is typed `.` → `:` → glyph (`P.lock`). Snow `progress` =
density (flakes join one by one); drift `progress` = build-up (the crest rises and its keyline settles in through Bayer).
Sheet: `props.html` (`?still`, `window.__setT`, staggered draw-on sweep), `props.png`.
Weak spots: glyph-mode fir bough reads as grass at small size; glyph drift is faint; pieces under ~5 device px are
pixel sprites more than shapes (that is the medium, but they read less clearly than a clean dot at thumbnail).

Files: `dither.js`, `dither-props.js`, `props.html` + `props.png`, `logo-demo.js`, `demo-logo.html`, `test-mercury|exa|whop.html` + `.png`, `tests.png`,
`demo-vercel.html` (6 s loop, `?still`, `?medium=crt|lcd|eink|thermal`, `window.__setT`),
`occasions-test.html` (amber CRT New Year: Bayer triangle, bursts, snow, icon set), `hero.png`, `sheet.png`,
`compare.png`, `occasions.png`, `refs/` (`sheet.png`/`compare.png` predate the any-logo pass; `hero.png` is the fixed Vercel hold). No third-party code.
