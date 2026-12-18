# Ink brush kit (sumi-e / brush calligraphy)

Black sumi ink on cream xuan (rice) paper, with an optional red carved seal. This is the look of Zen ink painting and East Asian brush calligraphy: loaded strokes that swell and taper, dry-brush "flying white" (飛白), wet ends that pool, and ink that wicks into the paper fibres. It also covers Western brush-pen lettering when you use the strokes alone.

**Fits:** Lunar New Year (with a 福 / 春 seal), New Year (an enso, a 新年快樂 seal), Halloween (bone-dry black strokes, no seal or an orange-red one). It can also work for Christmas or Thanksgiving if the client wants something austere and minimal.

## Use
```js
const IB = InkBrush(canvas, {paper:'#efe7d4', ink:'#1b1917', seal:'#c3361e', fibre:1});
IB.resize(1080); IB.begin();
IB.trim(logoPath, 1.5, ()=>{                         // paint freely; only overshoot >1.5 units outside the logo is shaved
  IB.stroke(edgePts,{w:66, side:-1, p:IB.brushT(t,1.2,1.6), start:'sharp', end:'blunt', dry:.58, seed:11}); // belly on the edge
  IB.stroke(pts,{w:78, tone:.45, water:.85, body:1, dry:.15});                                             // mid-grey wet sweep
});
IB.seal(x,y,58,{text:'福', p:stampT});                // a carved character (or the brand initial), never a pictogram
IB.soak(t,{k, soak});                                // k 0 = flat digital logo, 1 = ink on paper
```
The ink map has three channels: R = sumi, G = water (wetness: drives bleed and rims), B = seal paste. Marks add to it.

## Marks
- **`stroke(pts,o)`** is the primitive. A spline spine with N bristles (about 1.6 per unit of width). Each bristle carries its own ink load, which runs down along the stroke. It runs down faster at the edges and in the fast middle. A bristle that runs dry first scratches a hairline and then lifts. That gives flying white as long streaks in the stroke direction, with dry hairs inside them.
  - `start`: `blunt` gives a pressed, rounded start that pools ink. `sharp` lands on the tip.
  - `end`: `taper`, `flick`, or `blunt` (stops and pools).
  - `dry` runs from 0 (wet) to 1 (bone-dry). `tone` sets ink concentration, so a grey wash stroke is about .4. `water` sets wetness. `load` sets the ink on the brush. `side` sets whether pts is an edge or the centre line. `press(u)` is a custom pressure curve.
  - `p` controls draw-on: the head stays rounded while the brush is still moving.
- **`wash(shape)`** lays diluted, very wet ink unevenly. It dries with a darker rim and granulates.
- **`dot`** is a single pressed dab.
- **`enso`** is the zen circle in one stroke: it starts blunt, runs dry and releases sharp.
- **`seal(x,y,s,{text|carve, style:'baiwen'|'zhuwen', p})`** is a carved red stamp with chipped corners. For 2–4 characters it lays out right-to-left columns, using Noto Serif CJK.
- **`side:±1`** lays `pts` as the stroke's *edge*: the brush belly presses on that edge (firm, it carries the silhouette) and the far side frays into dry hairs. This is how a logo outline is painted without a clip.
- **`body`** (default from `water` and `dry`) is the wet film between the hair tracks: wet grey strokes read as tone, dry strokes have none. **`streak`** (0..1) sets how visible each bristle track is. **`pressMin`** keeps the stroke from tapering to nothing (use for logo strokes). `pts` may carry a width per point (`[x,y,w]`).
- **`trim(shape, d, fn)`** paints `fn()` on its own layer and removes only what lies more than `d` units outside the shape (evenodd). Unlike the old clip, the strokes' own edges stay visible; it just shaves overshoot at corners and holes.
- **`rough(poly)`** turns a polygon into a hand-cut edge (kept for washes).
- **`brushT(t,t0,t1)`** gives progress at brush speed: slow entry, fast middle, slow exit.

## Soak (process pass, one WebGL shader)
- **Paper:** cloudy pulp formation, long wandering fibres in clumps, and short hairs.
- **Bleed:** wet ink nearby only darkens pixels that lie on a fibre, so the halo is a set of feathered tendrils, not a blur. `soak` animates its reach.
- **Edges and tone:** marks are slightly displaced along the fibre noise. Diluted ink pushes pigment to a darker drying rim, granulates and mottles. Fibres resist the ink a little.
- **Colour:** loaded ink goes near-black with a faint dried sheen. Dilute ink reads warm-grey.
- **Seal paste:** rough-edged, and patchy where the paper's tooth didn't take it.
- **`k`:** fades all of the above back to a flat black on white.

## How it moves
Strokes land one at a time in stroke order (for the triangle: left fall 丿 and right fall 乀 lay the two sides, the dry base stroke makes the corners, then a grey sweep and a pale wash inside). Each one moves at brush speed, never at linear speed. Ink then soaks outward over about 1–2 s (animate `soak`). The seal presses last: it scales down 6% and the paste comes up. To return, cross-fade the strokes back to the flat fill and take `k` to 0. The demo also goes flat logo → pale wet ghost wash → painted back.

## What makes it look fake (and what the kit does)
- **Gaussian-blurred edges and uniform grey halos.** Here the bleed follows paper fibres only, and marks get a sub-unit fibre displacement.
- **Flying white as random holes or dashes.** Here the gaps are correlated across neighbouring bristles and are long in the stroke direction, with hairlines inside.
- **Bristles compressing into a dark ball at a rounded head.** The head drops outer hairs instead.
- **Pure black ink on pure white paper.** Here the ink is a warm near-black, the paper is cream with pulp, and dilute ink is warm-grey.
- **A black logo-shaped fill with a few streaks on top** (the first version of this kit). Now nothing fills the logo: two or three loaded strokes lay its edges (side mode), a grey wet sweep and a pale wash sit inside, and the paper shows between them. Overlaps are darker, because ink adds.
- **A pictogram in the seal** reads as a road sign. Seals carry a character (福, 春) or the brand initial.
- **Even, mechanical stroke spacing** (rows of fill strokes read as a ladder). Vary width, tilt and dryness per stroke. The demo still shows a little of this.

## Any logo
```js
const L = Logo(window.LOGO);                       // ../logo/logo.js + ../logos/<name>/logo.js
const IB = InkBrush(canvas,{paper, ink:L.color, flatPaper:L.background||'#fff', flatInk:L.color});
const plan = IB.plan(L);                           // once: the strokes a painter would use (cached by you)
IB.paintPlan(L, plan, t, {t0:1.2, t1:3.45, fade, dry:.55});   // inside: IB.trim(L.path, ~0.12·strokeWidth, …)
IB.soak(t,{k, soak, reach:Math.min(1,Math.max(.3,L.strokeWidth/28))});
```
- **How the plan is made.** The mark is rasterised and its medial axis found: an exact distance transform, Zhang–Suen thinning, then a trace into paths. Junction pixels are clustered, short spurs pruned, and paths joined straight through junctions. Each stroke runs along a centre line whose points carry the local width, so **one stroke paints one strut, ring or band**. Closed rings go round once and overlap their own start. Hole-free parts that are roughly bar-shaped (Whop) become one broad stroke along their thinnest axis that follows the local width. Very wide solid marks (over 110 units) switch to *mass* mode: side strokes along the outline plus grey sweeps inside. That mode is untested on a real logo.
- **Thin strokes** (strokeWidth under 16, Mercury): fewer bristles, a high pressure floor (strokes stay full width so the knot reads), and the bleed reach shrunk with `reach` so halos don't grey the gaps.
- **Colour.** `ink`/`paper` are the k=1 medium, `flatInk`/`flatPaper` the k=0 logo. A light ink on a darker paper (Exa: white on blue) is laid as body colour (gofun on dyed paper) instead of multiplying. Whop paints in vermilion on cream with a black seal. The seal takes the brand initial (`style:'baiwen'`, any font).
- **Still struggles.** Sharp mitred corners get rounded or slightly blobby where strokes overlap (Exa's chamfered bottom corners). The pointed tips of tapering wedges are not fully reached (Whop's left bar). Stroke order is simply top to bottom, not true calligraphic order. The thin-line mode is legible but less painterly than a broad mark: at 9 units there is little room for flying white. Mass mode is a fallback, not tuned.
- `demo-logo.html?logo=mercury|exa|whop` (or `#exa`). `test-*.html` are fixed wrappers used for filming.

## Occasion pieces (`inkbrush-props.js`)
**Marks at thumbnail (`IB.props.bold`, default 1; `.mark(S)`):** no stroke is narrower than .5 mark (needle flicks, veins, cords, hooks), bough flicks are ≥ .9 mark apart and ≥ 2.2 marks long, lifted snow ≥ .45 mark across: fewer, fuller strokes, the way a painter simplifies a small motif. `bold 0` = the old fine brushwork. This kit already held at 160 px (0.69).
Load it after `inkbrush.js`; every `InkBrush(...)` then has `IB.props`. Every piece is painted with the kit's own marks only (loaded strokes, dabs, washes) plus one new core mark, **`IB.lift(draw, amt)`**: it takes ink back off the sheet (blotted paper, white spatter). In sumi-e, snow is the paper left bare, so lifts only show where there is ink or wash under them.
```js
const P = IB.props;                       // all take {p (0..1 draw-on), seed, tone, ink:'sumi'|'seal', fade}
P.fir(pts,{size:12, shoots:2})            // bough: stem stroke, side shoots, then needles flicked either side, base to tip
P.firTree(x, baseY, h,{width, tiers:6, lean, snow:1, star:{r}})  // wash body, trunk, tiers top-down, needle flicks, snow caps lifted
P.holly(x,y,len,{leaves:3, berries:3})    // each leaf = two side-loaded strokes on a spiky edge, paper midrib left between
P.berries(x,y,n,r)                        // vermilion dabs (dot + a turned blunt stroke) with a blotted highlight
P.star(x,y,r,{points:5|8, style:'solid'|'rayed'})  // solid: pressed petals from the centre; rayed: flicked rays round a dot
P.sky(box,{tone:.3, shape:'cloud'|'band'})// wet wash + broad strokes darkening to the ground line
P.snow(box,{count, r, t, fall, avoid})    // spatter lifted out of the ink in 3 flicks; t/fall make it drift
P.drift(pts)                              // a wet grey stroke whose firm belly is the drift edge
P.cord(a,b) · P.ribbon(pts) · P.bow(x,y,s) · P.bauble(x,y,r,{ball:true})
P.heart(x,y,s) · P.leaf(x,y,len,ang) · P.clover(x,y,s)
P.lantern · P.tassel · P.plum · P.firecrackers · P.coin · P.doufang   // Lunar New Year, below
```
**How they draw on:** `p` runs the strokes in painting order at brush speed (`brushT`): stem before needles, trunk then tiers from the top, one leaf half then the other, star petals round the centre, dabs one by one. Lifts come last (snow caps at p > .82, highlights when the dab lands, spatter in three bursts). Use `fade` (0..1) to take a piece back out with the rest of the ink. `props.html` shows all pieces on one sheet with a progress sweep (`__setT`, `?still`, hold at t = 6); `props.png` is the 1080 still.
**Lunar New Year pieces** (`props.html?set=lny`, `props-lny.png`; 160 px check on the sheet: legibility 0.69, texture 0.095 PASS):
```js
P.lantern(x,y,r,{rot, swing, cord, tassel, ribs:5, squash:.9, only:['cord','body','ribs','caps','tassel'], body:false})
P.tassel(x,y,len,{swing, strands, ink:'seal'})            // knot dab, binding band, strands flicked down; swing bends them with lag
P.plum(pts,{flowers, r, w, twigs:2})                       // dry old branch, twigs, 5-petal boneless red dabs with a sumi heart, buds
P.firecrackers(x,y,len,{size, rot})                        // sumi cord, red paper cylinders angled down in pairs, sumi end caps
P.coin(x,y,r,{ink})                                        // wash disc, rim in one closed stroke, square rim in 4 strokes, hole lifted
P.doufang(x,y,s,{text:'福', upsideDown, glyph:.62, font})  // diamond-set red square (wash + 3 side-loaded strokes), character in sumi
```
- Painting order (`p`): lantern = cord → pale red wash → body segments between the ribs (each one stroke whose width follows the lantern's girth) → sumi ribs on the meridians → top and bottom caps → tassel. Plum = branch → twigs → flowers petal by petal → hearts and stamens. Crackers top to bottom.
- **A hanging piece sways**: `rot` turns it about its hang point and `swing` trails the tassel; drive both from `sin(t)` for a live hold (a long cord and ±0.01 rad keeps a logo circle where it was).
- **On a logo**: when the mark has a circle, paint the lantern's `only:['body','ribs']` inside `IB.trim(circle.path, ~1.2, …)` (the silhouette stays exact) and `only:['cord','caps','tassel']` outside it. To keep the dot in brand ink (brand_check), paint its edge first as a thick sumi ring (`IB.enso`, w ≈ .34 r), then the lantern at ~.84 r with `segW:.78, bodyWash:false, ribW:2.2` (paper between red segments so the sumi ribs stay black: the shader lays seal paste over sumi) and `cap:.5`; keep `rot` ≤ .006 so the circle does not move, and put the hold's swing on a pendant (`P.doufang` + `P.tassel`) instead. Mind Robotics LNY: covered .29 → .13.
- The 福 is set from a CJK serif and roughened by the soak pass, not brushed stroke by stroke (there is no brush-script CJK font here); the red paste is cleared under it first, because the shader lays seal paste over sumi. This uses one new core hook, **`IB.raw(fn)`** (draw on the current layer with the ink-map colour `col(ink,water,ch)`), meant for written characters only.

**Limits:** red is the seal-paste channel, so berries/stars/bows print with a slightly patchy paste texture; there is no third colour (no gold). Lifts inside `IB.trim` only take off ink painted in that trim layer.

## Files
`inkbrush.js` (the kit), `inkbrush-props.js` + `props.html` / `props.png` (occasion pieces; `props.html?set=lny` / `props-lny.png` for Lunar New Year), `demo-vercel.html` (6 s loop, `__setT`, `?still`; hold frame t = 4.4), `demo-logo.html` and `test-{mercury,exa,whop}.html` (any logo), `hero.png`, `sheet.png` (t = 0, .9, 1.4, 1.9, 2.4, 2.9, 3.4, 3.8, 4.4, 5.4), `compare.png` (hero beside Sengai, Jakugon and Hakuin details), `test-{mercury,exa,whop}.png` and `tests.png` (flat above, painted below), `refs/` (Met Open Access, see `refs/SOURCES.md`).
No third-party code is used. p5.brush was not used. The bristle model and shader are original.
