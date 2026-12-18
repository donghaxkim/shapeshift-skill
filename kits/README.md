# Style kits

Each kit makes one art style look genuinely made: the style's real marks as drawing primitives, then one process pass (press, paper light, thread, ink soak, display) over everything, with `k` 0→1 going from the flat original logo into the medium. Every kit takes **any logo** through the shared loader and picks a treatment from the logo's stroke width (thin lines vs solid shapes) and colours (including a light mark on a coloured ground).

## Any logo: prepare it once
```
python3 scripts/logo_prep.py path/to/logo.svg kits/logos/<name>     # also accepts a PNG
```
This writes `logo.js` (`window.LOGO`): the mark's parts and holes in the kits' 500×500 space, its colour, its background colour if the SVG had one, and its typical stroke width. Pages load `kits/logo/logo.js` and that file, then call `Logo(window.LOGO)`. Each kit's `demo-logo.html?logo=<name>` shows the plain logo in that style (it expects `kits/logos/<name>/logo.js`). Test logos are not shipped in this repo.

## Kits
| Kit | Module | Status (tested on Vercel, Mercury, Exa, Whop) | Best occasions |
|---|---|---|---|
| block-print (woodblock/linocut) | `BlockPrint` | ready; a light mark on colour (white-line print) reads a little like a pattern fill | Christmas, Halloween, Thanksgiving, St Patrick's |
| risograph | `Riso` | ready | Pride, Easter, Valentine's, New Year, Thanksgiving |
| embroidery | `Embroidery` | ready; joins where 3+ strokes meet get small knots | St Patrick's, Valentine's, Diwali (zari), Christmas, Pride |
| pencil (graphite sketch) | `Pencil` | ready; very thin strokes read as outlined tubes | any, for editorial/design-led brands |
| dither (1-bit, ASCII, CRT/LCD/e-ink/thermal) | `Dither` | ready; very thin marks get little shading | New Year, Halloween; dev-tool brands |
| ink-brush (sumi-e, seal) | `InkBrush` | good after second pass; sharp corners round off | Lunar New Year, New Year, Halloween |
| cut-paper (layers, jianzhi, backlit) | `CutPaper` | improved after second pass, still a little "studio render"; open on the brand ground (the flat frame is white) | Lunar New Year, Halloween, Christmas, Valentine's, Easter |
| engraving (banknote line work) | `Engraving` | strong on the triangle and on thin marks (Mercury); on thick or light marks it reads like layered outlines | New Year, Thanksgiving, Christmas, St Patrick's; fintech |

**Occasion pieces:** every kit has `<kit>-props.js` (fir bough and tree, holly and berries, stars, snow and drift, cord, ribbon, bow, bauble cap and hook, heart, leaf, clover), drawn with the kit's own marks and with a `progress` draw-on. Use these for every added piece; never draw a generic vector prop. Make them big and bold enough that their marks (cuts, stitches, dots, strokes) still show at thumbnail size, or they read as clip-art when small.

Read a kit's README (including its "Any logo" and "Occasion pieces" sections) before using it; draw the occasion idea with its marks. Always put the finished hero beside real references before animating.
