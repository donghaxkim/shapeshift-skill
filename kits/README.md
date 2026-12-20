# Style kits

Each kit makes one art style look genuinely made: the style's real marks as drawing primitives, then one process pass (press, paper light, thread, ink soak, display) over everything, with `k` 0→1 going from the flat original logo into the medium. Every kit takes **any logo** through the shared loader and picks a treatment from the logo's stroke width (thin lines vs solid shapes) and colours (including a light mark on a coloured ground).

## Any logo: prepare it once
```
python3 scripts/logo_prep.py path/to/logo.svg kits/logos/<name>     # also accepts a PNG
```
This writes `logo.js` (`window.LOGO`): the mark's parts and holes in the kits' 500×500 space, its colour, its background colour if the SVG had one, and its typical stroke width. Pages load `kits/logo/logo.js` and that file, then call `Logo(window.LOGO)`. Each kit's `demo-logo.html` shows the plain logo in that style: with no query it uses the sample mark in `kits/sample/` (an original made-up logo, `logo.svg` prepared into `logo.js`), and `demo-logo.html?logo=<name>` (or `#<name>`) uses `kits/logos/<name>/logo.js`. `kits/logos/` is git-ignored: put your own logos there. The pages pick the logo with `kits/logo/pick.js`.

Try one: `node scripts/shoot.mjs kits/ink-brush/demo-logo.html still out.png 4.4 540` (or open the page in a browser).

## Kits
| Kit | Module | Status (tested on a solid triangle, a thin-line mark, a white mark on blue, a bold orange mark) | Best occasions |
|---|---|---|---|
| block-print (woodblock/linocut) | `BlockPrint` | ready; a light mark on colour (white-line print) reads a little like a pattern fill | Christmas, Halloween, Thanksgiving, St Patrick's |
| embroidery | `Embroidery` | ready; joins where 3+ strokes meet get small knots | St Patrick's, Valentine's, Diwali (zari), Christmas, Pride |
| pencil (graphite sketch) | `Pencil` | ready; very thin strokes read as outlined tubes | any, for editorial/design-led brands |
| dither (1-bit, ASCII, CRT/LCD/e-ink/thermal) | `Dither` | ready; very thin marks get little shading | New Year, Halloween; dev-tool brands |
| ink-brush (sumi-e, seal) | `InkBrush` | good after second pass; sharp corners round off | Lunar New Year, New Year, Halloween |
| cut-paper (layers, jianzhi, backlit) | `CutPaper` | improved after second pass, still a little "studio render"; open on the brand ground (the flat frame is white) | Lunar New Year, Halloween, Christmas, Valentine's, Easter |
| engraving (banknote line work) | `Engraving` | strong on the triangle and on thin-line marks; on thick or light marks it reads like layered outlines | New Year, Thanksgiving, Christmas, St Patrick's; fintech |

**Occasion pieces:** every kit has `<kit>-props.js` (fir bough and tree, holly and berries, stars, snow and drift, cord, ribbon, bow, bauble cap and hook, heart, leaf, clover), drawn with the kit's own marks and with a `progress` draw-on. Use these for every added piece; never draw a generic vector prop. Make them big and bold enough that their marks (cuts, stitches, dots, strokes) still show at thumbnail size, or they read as clip-art when small.

### Marks that hold at thumbnail (the mark rule)
Most people first see the animation at 96–200 px. At 160 px a 1080 frame shrinks 6.75×: a mark thinner than ~2 output px at 1080 is gone, and a piece's medium turns to mush (it then reads as a generic vector prop). So every props module follows one rule, in the kits' 500-unit space:

    mark(S) = bold × max(500/84, S/16)        S = the piece's size (longest side); 500/84 ≈ 6 units
            = 6 units for any piece up to ~96 units: 13 px at 1080, ~1.9 px at a 160 px thumbnail

- The smallest mark a piece draws (a gouge cut, the gap between cuts, a stitch's thread, a halftone dot cell, a hatch line and its gap, a burin line and its gap, a pixel, a brush flick) is about one `mark`; outlines, key rims and cut edges at least .6 mark (~1.2 px at 160) in a contrasting value.
- Fewer, bigger, more deliberate marks: the count follows from the size, about S / (2 mark) marks across a piece (≤ 8 for a 96-unit piece). Keep the value: when lines get fewer they get wider or pressed harder, so the piece does not go pale.
- A piece needs about 12 marks across to read as that object and as that medium: keep pieces ≥ 72 units (~15 % of the frame) where the medium matters; smaller ones become sprites/dots (fine for snow and confetti).
- Option: `props.bold` on each kit's props object (`BP.props`, `K.props`, `D.props`, `E.props`, `IB.props`), default **1**; `props.mark(S)` returns the rule in units. `bold:0` restores each kit's old fine marks (only for a piece that fills most of the frame, a close-up). Set it before drawing; geometry caches key on it.
- What the mark is, per kit (details in each README): block print = gouge cut width and spacing; cut paper = fold facets, creases and the shade a piece throws (plus `relief:P.relief()` at `K.light`); dither = pieces drawn on a coarser `P.block()` pixel grid (2 device px at res 270); embroidery = a heavier thread (≥ .6 mark) with stitch lengths and gaps grown to match; engraving = line families ≥ .85 mark apart, single lines ≥ .2 mark half-width; ink brush = no stroke under .5 mark, flicks ≥ .9 mark apart; pencil = hatching ≥ .75 mark apart with wider, firmer lines, no line under .3 mark.4 mark, and the sheet's halftone cell `R.print(t,{cell:Pr.cell()})` ≈ 7 units.

**Check it:** film the hero frame and run `python3 scripts/thumb_check.py hero.png`. It writes `hero_thumbs.png` (the frame at 200/160/96 px, the 160 px thumbnail at 3× and the same crop at full size; look at it) and prints `legibility` (share of the mark detail that survives at 160 px; PASS ≥ 0.60) and `texture` (mark contrast left at 160 px; PASS ≥ 0.07, guards against flat clip-art; cut paper is flat by nature, judge it by legibility and by eye). Calibration on the props sheets (640 px, before → after the rule): block print 0.55 → 0.65, cut paper 0.65 → 0.65 (texture 0.036 → 0.042), dither 0.69 → 0.75, embroidery 0.62 → 0.64, engraving 0.50 → 0.55, ink brush 0.69 → 0.69, pencil 0.60 → 0.63. If a frame fails, make the pieces bigger or raise `bold`, not the other way round.

Read a kit's README (including its "Any logo" and "Occasion pieces" sections) before using it; draw the occasion idea with its marks. Always put the finished hero beside real references before animating.

**One sheet per occasion.** At the thumbnail mark size a 500-unit sheet holds about 12–16 pieces, so each occasion's pieces get their own sheet: `props.html?set=lny` (Lunar New Year: lantern, tassel, plum blossom, firecrackers, coin, 福 doufang) beside the default Christmas sheet.

**Sound.** Load `kits/score.js` after the kit: it wraps every kit and its props, so each piece drawn with `progress` is recorded for the stroke-synced foley (`references/sound.md`).
