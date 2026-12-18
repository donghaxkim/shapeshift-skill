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

Files: `dither.js`, `demo-vercel.html` (6 s loop, `?still`, `?medium=crt|lcd|eink|thermal`, `window.__setT`),
`occasions-test.html` (amber CRT New Year: Bayer triangle, bursts, snow, icon set), `hero.png`, `sheet.png`,
`compare.png`, `occasions.png`, `refs/`. No third-party code.
