# Block print kit (woodblock / linocut)

Use for: Christmas, Halloween, Thanksgiving, St Patrick's (and any occasion where a carved, printed, folk-craft look fits). Premium and calm; works on light paper or on a night-black block.

## How it works
Like the real craft, two parts:
1. **Marks**: you carve. Draw onto flat ink separations (up to four inks plus paper) with the kit's marks: `cut` (one gouge push: thin, swell, lift), `carve` (rows of cuts that clear ink to make tone and texture inside a shape), `edge`, `rod` (stalks, straw, branches with highlight and shading cuts), `bough` (fir), `line` (cord, ribbon). Never draw smooth vector shading or gradients; tone comes only from how much is carved away.
2. **Press**: `BP.press(t, {k})` prints the separations onto paper: each ink slightly out of register, patchy coverage, flecks, rough edges, paper fibre, inks multiplying where they overlap. Animate `k` from 0 to 1 to go from the flat original logo into print, and back.

## Use
```html
<canvas id="c"></canvas><script src="blockprint.js"></script>
<script>
const BP = BlockPrint(canvas, {paper:'#f2ede3', inks:{key:'#141315', a:'#dba040', b:'#dc3321', c:'#4f8066'}});
function draw(t){ BP.begin('paper'); BP.fill(logoPts,'key'); BP.carve(logoPts,{angle:1.05, spacing:4.6, tone:()=>.5}); BP.press(t,{k}); }
</script>
```
- Drawing space is 500×500; `BP.resize(px)` sets the output size. Everything must be a pure function of `t` (marks are seeded by `id`/`seed`).
- Inks: `key` (usually the brand's dark), `a`, `b`, `c`; `'paper'` = no ink. Pick inks from the brand palette plus the occasion's accents. Keep to 2–4.
- `jitterFps` (default 8): the press texture re-rolls 8 times a second, which gives the hand-printed boil. Use 0 for a still.
- Motion that suits the medium: ink pressing in (k), cuts appearing in carving order, layers printing one ink at a time, a dark block "spreading" into a night, things hanging and swaying on cord.

## Examples
- `demo-vercel.html`: the triangle pressed and carved into a three-faced pyramid (kit test).
- The "Winter block" piece (Vercel × Christmas: straw himmeli ornament on a fir branch in a night block) was the source of these marks and the press.
