# Ink brush kit (sumi-e / brush calligraphy)

Black sumi ink on cream xuan (rice) paper, with an optional red carved seal. This is the look of Zen ink painting and East Asian brush calligraphy: loaded strokes that swell and taper, dry-brush "flying white" (飛白), wet ends that pool, and ink that wicks into the paper fibres. It also covers Western brush-pen lettering when you use the strokes alone.

**Fits:** Lunar New Year (with a 福 / 春 seal), New Year (an enso, a 新年快樂 seal), Halloween (bone-dry black strokes, no seal or an orange-red one). It can also work for Christmas or Thanksgiving if the client wants something austere and minimal.

## Use
```js
const IB = InkBrush(canvas, {paper:'#efe7d4', ink:'#1b1917', seal:'#c3361e', fibre:1});
IB.resize(1080); IB.begin();
IB.clip(IB.rough(logoPts,.7));                       // keep the logo silhouette, with a hand-cut edge
IB.stroke(pts,{w:46, p:IB.brushT(t,1.2,1.7), start:'blunt', end:'taper', dry:.6, water:.5, seed:11});
IB.unclip();
IB.seal(x,y,46,{text:'福', p:stampT});                // or carve:(g,s)=>{…} to carve your own mark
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
- **`rough(poly)`** turns a polygon into a hand-cut edge. Use it as a clip so the brand silhouette stays exact but organic.
- **`brushT(t,t0,t1)`** gives progress at brush speed: slow entry, fast middle, slow exit.

## Soak (process pass, one WebGL shader)
- **Paper:** cloudy pulp formation, long wandering fibres in clumps, and short hairs.
- **Bleed:** wet ink nearby only darkens pixels that lie on a fibre, so the halo is a set of feathered tendrils, not a blur. `soak` animates its reach.
- **Edges and tone:** marks are slightly displaced along the fibre noise. Diluted ink pushes pigment to a darker drying rim, granulates and mottles. Fibres resist the ink a little.
- **Colour:** loaded ink goes near-black with a faint dried sheen. Dilute ink reads warm-grey.
- **Seal paste:** rough-edged, and patchy where the paper's tooth didn't take it.
- **`k`:** fades all of the above back to a flat black on white.

## How it moves
Strokes land one at a time in stroke order (for a triangle: left fall 丿, right fall 乀, broad dry sweeps, then the base last). Each one moves at brush speed, never at linear speed. Ink then soaks outward over about 1–2 s (animate `soak`). The seal presses last: it scales down 6% and the paste comes up. To return, cross-fade the strokes back to the flat fill and take `k` to 0. The demo also goes flat logo → pale wet ghost wash → painted back.

## What makes it look fake (and what the kit does)
- **Gaussian-blurred edges and uniform grey halos.** Here the bleed follows paper fibres only, and marks get a sub-unit fibre displacement.
- **Flying white as random holes or dashes.** Here the gaps are correlated across neighbouring bristles and are long in the stroke direction, with hairlines inside.
- **Bristles compressing into a dark ball at a rounded head.** The head drops outer hairs instead.
- **Pure black ink on pure white paper.** Here the ink is a warm near-black, the paper is cream with pulp, and dilute ink is warm-grey.
- **Perfectly straight clipped edges.** Use `rough()` for the clip.
- **Even, mechanical stroke spacing** (rows of fill strokes read as a ladder). Vary width, tilt and dryness per stroke. The demo still shows a little of this.

## Files
`inkbrush.js` (the kit), `demo-vercel.html` (6 s loop, `__setT`, `?still`; hold frame t = 4.4), `hero.png`, `sheet.png` (t = 0, .9, 1.5, 2, 2.6, 3, 3.4, 3.8, 4.4, 5.4), `compare.png` (hero beside Sengai, Jakugon and Seisetsu details), `refs/` (Met Open Access, see `refs/SOURCES.md`).
No third-party code is used. p5.brush was not used. The bristle model and shader are original.
