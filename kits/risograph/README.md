# Risograph kit

Riso / screen-print zine printing: 2–4 translucent spot inks (fluoro pink, yellow, blue, teal, black, or the brand
colour) printed one drum at a time onto off-white or coloured stock. Tone is never a colour gradient — it is dots,
lines or grain. Overprints multiply into new colours; each plate lands a little off.
`riso.js` → `window.Riso(canvas, opts)`. Canvas 2D for plates + one WebGL pass for the print. No third-party code.

**Fits:** Pride (many inks, rainbow overprints), Easter (pastel fluoro + yellow), Valentine's (fluoro pink + red/blue),
New Year (gold-yellow + black, grain sparkle), Thanksgiving (orange/yellow on kraft stock). Works for any occasion that
wants "indie, printed, warm" over "luxurious".

## Marks (you separate, like a riso designer)
Each plate is a grey density map (0 no ink … 1 solid). Draw it with:
- `R.fill(shape, plate, d=1, screen)` — flat ink shape. Solids are the main mark: use them, overprint them.
- `R.knock(shape, plate)` — knock a shape out (so a later ink prints on paper, not over this one).
- `R.ramp(shape, plate, [x0,y0,d0], [x1,y1,d1], screen)` / `R.pool(shape, plate, [cx,cy,r0,d0], [r1,d1], screen)` — tone,
  which print turns into a screen. `screen`: `'dot'` (AM halftone, rosettes from per-plate angles), `'line'` (line
  screen, hand-wobbled), `'grain'` (stochastic — riso's "grain touch" setting).
- `R.stroke(pts, w, plate, d)`, `R.marks(plate)` (corner registration crosses), `R.ctx(plate)` for raw 2D drawing
  (paint `rgb(density*255, screen, 0)`; screen 0 dot / 128 line / 255 grain).

## Print — `R.print(t, {k, wipe, slide, jitterFps, cell})`
Per plate: own screen angle (default 15/75/0/45°, or `opts.angles`), fixed misregistration (±2 units ≈ 1–4 px at 1080,
scaled by `opts.registration`) plus a hair of rotation, per-sheet jitter at `jitterFps` (10), stencil edge wander,
mushy rough dots, dot gain uneven over the sheet, patchy coverage, drum streaks along the feed (vertical), mottling,
speckle and pinholes where ink skipped. Inks multiply onto paper in the order given (lightest first). Paper: fibre,
tooth, recycled flecks. `k` 0 → clean digital separations on white in `opts.flat` colours (e.g. `flat:{key:'#000'}`,
so the piece opens on the exact flat logo), 1 → full print. `cell` = screen size in units (default 5 ≈ 11 px at 1080;
coarse on purpose — riso screens are visible).

## How it moves
- Plates print one at a time: `wipe[plate]` 0→1 feeds the plate through the drum top→bottom with a ragged leading
  edge and starved (lighter) ink near it; `slide[plate]` brings it in off-register and lets it settle.
- Held frames are "different sheets": registration, coverage and grain re-roll at 8–12 fps (`jitterFps`) — the stop-
  motion boil of riso animation. Keep it; don't animate smoothly at 60 fps.
- Sound: the page URL flag `?noboil` freezes the per-sheet re-roll so `scripts/foley_score.py "piece.html?noboil"` reads
  only real printing. Even then the pixel scorer reads a riso piece's sway/drift as strokes and the riso voice starts a
  motor per event; for a clean result score the machine from the page's own print windows (one motor run, one sheet
  per plate: fwip, drum clack, ink hiss as long as the plate's feed, eject slap). (A `foley.py` riso voice that does this from a page-exported score is the proper fix.)
- Tone changes by dots growing/shrinking (animate a plate's density), never by colour fades.
- Demo loop: flat logo → riso black on cream → yellow sun, fluoro pink, blue print in one by one while the black's top
  dissolves into grain → hold (pink face; blue overprinting purple on the right face) → black grains back in over the
  colour, the sun's dots shrink away → flat logo.

## What makes riso look fake (and what the kit does)
- Colour gradients → all tone goes through a screen. - Perfect register → every plate offset + rotated, jitters.
- Opaque inks → multiply overprint; mixed colours come only from overlap. - Even flat ink → patches, streaks, mottle,
  pinholes. - Crisp vector edges → stencil wander + rough dot thresholds. - Pure white paper → fibre, flecks, warm stock.
- Too many screens at once reads as a "halftone filter": lean on flat solids + one or two screened areas (see demo).

## Any logo
`riso-logo.js` (load after `riso.js` and `../logo/logo.js`) separates any logo into plates from its brand colours:
`const P = Riso.logo(canvas, Logo(window.LOGO), {mark, ground, paper, accent, shadow, thin})`, then
`P.draw(t, {k, enter, leave})` (k flat→print; `enter` feeds the accent plates in; `leave` shrinks their dots away);
`P.R` is the Riso underneath, `P.plan` says what it chose. The core API also takes logos directly: `fill/ramp/pool/knock`
accept a Path2D and fill **evenodd** (holes stay holes, parts stay separate); `R.knock(shape, plate, choke)` can trap wider.
- **Dark or coloured mark** (Mercury, Whop): the mark is one solid plate in `L.color` on stock (the brand's light ground
  warmed toward cream); a light accent (cornflower for neutral marks, yellow for warm, fluoro pink otherwise) prints a
  halftone pool behind it; a thick mark also gets an off-set line-screen shadow in a second ink, knocked out of the mark.
- **Light mark on a coloured ground** (Exa): the ground colour is the plate, the mark is knocked out and is bare paper.
  It prints inside a paper margin with dots opening at the foot. One plate defines the mark, so register slips can't
  close a thin white stroke.
- **Thin strokes** (`L.strokeWidth < 40`): the mark is never screened (always solid), its drum sits nearly in register
  (`reg:{mark:.25}` — new per-plate `opts.reg`/`print({reg})`), no shadow; tone lives only around it.
- Print got blotchier starvation islands (`opts.blotch`), drum ghosting (`opts.ghost`: solids lower on the sheet print
  a touch lighter in the shape one drum-turn above, plus a faint trace on bare paper), and ragged/missing small dots in
  pale tone.
- Still struggles: the knockout mode is one ink only (a second ink over a dark ground barely shows); the warm-mark shadow
  overprints the yellow pool as a muddy teal; very thin strokes (< ~5 units) would need `registration` lowered further.
`demo-logo.html?logo=mercury|exa|whop` (or `#exa`), `test-*.html`, `test-*.png` (t=3.4, 1080), `tests.png`.

Files: `riso.js`, `riso-logo.js`, `demo-logo.html`/`demo-logo.js`, `demo-vercel.html` (`window.__setT`, `?still`), `hero.png` (t=3.6), `sheet.png`, `compare.png`, `refs/`.

## Occasion pieces (`riso-props.js`, load after `riso.js`)
**Marks at thumbnail (`Pr.bold`, default 1; `Pr.mark(S)`, `Pr.cell()`):** misregistration slivers ≥ .45 mark, every band/rib/vein/needle/paper knockout ≥ .4 mark at its widest (tapers kept), needles ≥ .9 mark apart and 2.2 marks long, fewer leaf veins on small leaves. The halftone cell is the sheet's: print a sheet that carries pieces with `R.print(t,{cell:Pr.cell()})` (1.15 mark ≈ 7 units) so dots and lines stay dots and lines at 160 px. `Pr.bold=0` = the old fine plates. Sheet legibility 0.58 → 0.63.
`const Pr = Riso.props(R)` draws seasonal pieces **as plates**, never as vector art: a solid ink shape, a second ink as an
off-set line/dot screen for shade (it overprints), and paper knocked out for highlights, veins, creases and snow.
Common opts: `ink`, `shade`, `knock:[plates]` (print on paper inside a ground, trapped by `choke`), `mis:[dx,dy]` (the
ink lands off its knockout: paper sliver one side, overprint the other; seeded default ≈2.5u), `seed`, `d`, `screen`,
`progress` 0..1.
- `fir(pts)` bough with side shoots and needles · `tree(x,yBase,h,{snow, trunk})` 3-tier fir with paper snow caps
- `holly(x,y,s,ang,{flip})` real spiked leaf, paper midrib · `berries(x,y,r,n)` paper highlight + shade crescent
- `star(x,y,r,{points:5|8|'rays', rays:[[ang,len]..], halo:{r,d}, open:{plates,r}})` (5/8 get a folded half in `shade`)
- `snow(t,{area,n,size,speed,avoid,knock})` paper flakes, re-cut every sheet (10 fps stop-motion fall) → Path2D
- `drift({x0,x1,y,h,band,knock})` paper snow bank with a tight stepped dot band where the plate opens into it
- `cord(a,b,{sag,w})` twisted (paper ticks) · `ribbon(pts,{w})` · `bow(x,y,s)` · `cap(x,y,s)` → `{hang}` bauble cap+hook
- `heart(x,y,s)` · `leaf(x,y,s,ang)` paper veins · `clover(x,y,s,{leaves:3|4})`; low-level `put/knock` for your own shapes.
**Lunar New Year** (sheet: `props.html?lny`, still `props-lny.png` at t=3.4, inks yellow, fluoro pink, bright red, black; legibility 0.655, texture 0.099 at 640):
- `lantern(x,y,s,{ink,shade,trim,ang,tassel,tasselLen,tasselInk})` → `{path,hang,foot}` round palace lantern: red body,
  paper ribs (meridians, 3–8 by the mark rule), screened shade crescent clipped to the body, `trim` caps with paper
  grooves and a hanging loop, a tassel at the foot; `ang` swings it about its centre (tassel swings 1.6× as far).
  Hang it with `cord(a, lantern.hang, {sag:0})`.
- `tassel(x,y,len,{ink,bead,shade,ang})` bead, bound head, flared skirt; threads and binding are paper gaps.
- `plum(pts,{ink,flower,flowerShade,stamen,w,flowers:[[u,r]..],buds,twigs})` angular tapered branch + twigs, 5-petal
  flowers with a paper eye and a stamen dot.
- `firecrackers(x,y,n,{ink,shade,trim,len,ang})` a cord with n pairs of crackers (gold end band, paper wrapper seam).
- `coin(x,y,r,{ink,shade,hole})` round with a square hole (paper), raised rims and four blocky character marks as
  paper; `hole:[plates]` also knocks the hole out of a ground.
- `fu(x,y,s,{ink,glyph,upside,glyphSize})` → `{path,glyph}` doufang: a red square on its point (s point to point),
  inset paper border, 福 in the `glyph` ink; `upside:true` hangs 福 upside down, the custom (倒 "upside down" ≈ 到
  "arrived"). `fuPath(x,y,size,rot)` gives the bare 福 outline (Noto Serif CJK Bold, SIL OFL) for your own panels,
  e.g. a mark's own square. In riso, print 福 in black over the red: it multiplies near-black, as on real doufang.
**How they draw on:** `progress` feeds the piece through the drum top→bottom of its own box (ragged leading edge, ink
starved into dots near the front) while its ink slides into register; snow flakes grow as the stencil opens; the drift's
bank rises and its dots open. `props.html` (sweep, `__setT`, `?still`), `props.png` (t=3.4, 1080).

## Added in the Raycast LNY fix round
- `opts.dense:{plate:0..1}` (or `print(t,{dense})`): a brand solid printed double-hit, so the starved patches, streaks and
  blotch islands don't lift it toward a paler, pinker colour (brand_check reads that as lost mark). Pinholes and edge
  wander stay. Use `dense:{<mark plate>:1}` for a brand mark, and on a dark brand ground while it is a full-bleed solid
  (else it prints as a streaky grey wash).
- `riso-glyphs.js` (load after `riso.js`): `Riso.glyph(ch, x, y, size, rot)` → Path2D for 福 春 回 大 地 满 人 间 吉 祥 如 意 新
  年 快 乐 万 象 更 喜 (Noto Serif CJK SC Bold, OFL; 100-unit box centred on 0). Generator:
  `python3 kits/risograph/make-glyphs.py kits/risograph/riso-glyphs.js` (fontTools; edit its `chars`). Spring couplets (春联) as red
  strips with the characters reserved in the red and printed gold are a strong LNY cue *beside* a mark.
