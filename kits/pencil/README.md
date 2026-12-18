# Pencil kit

Graphite pencil on toothy drawing paper: a designer's sketchbook study. Light construction left in (optionally in
one coloured pencil, e.g. non-photo blue), a searching outline with crossed, overshooting corners, hatching that
follows the form, tone built in layers, stumped (finger-blended) shadow, eraser lifts for highlights.

**Occasions**: any, for a thoughtful or editorial brand. It's a good fit for "how we made it" or "designer's sketch"
pieces. Make the coloured pencil the occasion colour: red for Christmas or Valentine's, green for St Patrick's, orange for
Halloween or Thanksgiving, gold or saffron for Diwali, and the rainbow (one pencil per element) for Pride. The subject
should be an object drawn as a *study* (an ornament, a lantern or diya, a clover, a pumpkin), not a cartoon.

## How it works (`pencil.js`, `window.Pencil(canvas, opts)`)
Marks write **pressure** into an offscreen canvas, never colour: R = graphite, G = stumped graphite, B = coloured pencil.
They add up ('lighter'), so layered hatching builds tone the way it does on paper. `K.process(t,{k})` is one WebGL pass
that lays the pressure onto paper:
- **Tooth**: a tileable 1024² paper height field made once (value noise at 4 scales, elongated felt pits, embossed
  fibres), rank-normalised so pressure *p* catches about the top *p* of the paper. Light strokes only touch the peaks
  and break up. Heavy strokes fill down into the valleys, and the pits stay as white flecks.
- **Stump** (G) settles into the valleys too: smooth tone, little tooth. It also softens any lines it is rubbed over.
- **Sheen**: the heaviest graphite turns silvery grey where the tooth faces the light. It never goes black (max ≈ 84%).
- **Coloured pencil**: the same tooth model, waxy, never dark.
- **Paper**: warm off-white with faint large-scale formation. Raking-light relief is kept tiny.
- `k = 0` shows the pressure as flat ink: the clean original logo (fill it with pressure 1). `k = 1` is full pencil.

## Marks
| call | what |
|---|---|
| `K.begin(t)` | clear. It also picks which of the `boilDrawings` (3) "redrawings" is shown, at `boilFps` (8). |
| `K.stroke(pts,{p,w,grade,grow,ch,id,taper,pfn})` | the primitive: a stroke that lands light, presses with a wandering hand, and flicks off. Three striated sub-lines (the tip's facets) plus a soft shoulder. `grow` 0..1 draws it on. |
| `K.line(a,b,{over:[before,after],bow,jitter})` | freehand straight line: slight arc, overshoot, endpoints that boil |
| `K.construct(a,b)` | 2H construction line with long overshoot |
| `K.circle(c,r,{start,sweep})` | a circle drawn in one go. Its ends overlap. |
| `K.outline(pts,{restate})` | edge by edge, crossing at corners, then a heavier restated pass a hair off the first one |
| `K.hatch(shape,{angle,spacing}` or `{from:[p,q],to:[r,s],n}`, `tone,grow,ragged,zig,clip})` | hatching that is parallel, or that follows the form (rules between two edges). The spacing, angle and length are irregular, and some strokes stop short. |
| `K.smudge(shape,{p,blur,smear,from,to,fade})` | stump: several offset passes dragged along `smear` |
| `K.erase(pts,{w,strength,soft})` | eraser lift along a path. It leaves a ghost on the peaks, so use it for highlights and for the exit. |
| `K.fill(shape,p,ch)` | flat pressure (the logo at k=0, an underlay) |
| `K.grades` | `2H`, `HB`, `2B`, `6B`: width and pressure presets |

## How it should move
Lines draw on in the order an artist works: construction, then outline, then hatching from light to dark, then
smudge, then eraser highlight, then a last accent. The drawing is shown **on twos** (12 fps) and **boils** (3 redrawings at 8 fps), so the
wobble, endpoints and pressure change slightly while it holds. Paper never moves. To leave: scrub it out with the
eraser (ghosts remain), then scribble the logo back in with a soft 6B and settle to flat (`k → 0`).
The demo: 0–0.5 s flat logo. The logo sinks into the paper as a rubbed underlay. Blue-pencil construction goes on
(circumscribed circle, axis, measuring ticks), then the outline, then the pyramid's faces hatched and stumped, then
an eraser-lifted ridge. It holds and boils from 3.8 to 4.5 s, the eraser scrub runs from 4.55 to 5.25 s, the 6B
scribble-in from 5.05 to 5.5 s, and it is flat again from 5.85 s.

## What makes pencil look fake (and what the kit does)
- **Uniform vector lines**: every stroke has pressure along it, tapers, facet striations and hand wobble.
- **Tooth as screen noise**: deposit is gated by a paper height field with structure (pits, fibres, multi-scale
  grain), not per-pixel noise. A pixel-hash only nudges it by ±2.5%.
- **Black darks**: tone is capped and turns silvery (sheen).
- **Grey wash for tone**: tone comes from layered hatching. Only the stump channel gives smooth tone.
- **Clean ruled hatching**: spacing, angle and length are jittered, some strokes stop short, and the direction zig-zags.
- **Perfect corners**: edges overshoot and cross, and get restated.
- **Static drawing**: boiling on twos.

Open-source: none used. gszep/pencil-shader (MIT) was not needed.
