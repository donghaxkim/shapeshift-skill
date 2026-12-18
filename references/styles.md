# Art styles: how to make it look authored

Any art style is allowed: a made object (paper, glass, felt, clay), something drawn or painted (pencil sketch, ink, gouache, watercolour, charcoal), something printed (riso, linocut), or something filmed or rendered. The only thing never allowed is **clip-art**: generic vector shapes with flat fills or glossy gradients and an outer glow, the look of a stock icon or a stock 3D asset, where no hand, tool or material can be felt.

Clip-art comes from three missing things: no surface (paper, cloth, wall, glass), no consistent light or mark-making that follows a rule, and no motion that follows how the style is made. Every style below fixes all three in its own way. Pick one, write its rules into the SPEC, and make every element obey them, transitions included.

A sketch or paint style is just as valid as a photoreal one; it has its own rules. A pencil sketch has paper tooth, varied line weight, construction lines and smudges; it does not have glossy highlights. A gouache painting has brush marks and matte opaque paint; it does not have vector gradients.

## Rules for every style
- Everything is a function of the frame: `t = frame / fps`; seed all noise.
- Under everything, a substrate texture (paper fibre, felt, linen, wall, studio sweep), baked once to an offscreen canvas or PNG and reused. SVG filters (feTurbulence, feDisplacementMap) re-render every frame on CPU: keep their area small or pre-rasterise.
- Imperfection sells it: noise, wobble, slight misalignment, uneven ink.
- Light has one direction and every layer obeys it.
- Headless WebGL runs on a CPU fallback: about 1080 px, one pass where possible, at most one or two post passes.
- The brand mark keeps its silhouette in the medium (a paper W, a felt triangle, a glass ball between capsules).

## Drawn and painted
**Pencil / graphite sketch.** Paper with visible tooth; lines of varying weight and pressure, doubled and slightly overshooting at corners; light construction lines left in; hatching that follows the form; smudges. Code: draw each path several times with jitter (seeded), stroke width modulated along its length, multiply over a paper texture; hatching as clipped line fields; eraser = soft white mask. Moves: lines draw on (dashoffset) in the order an artist would (construction, outline, then shading), boiling every 2–3 frames like hand-drawn animation. Brand mark: drawn exactly on the mark's outline, its fill in tone or hatching.

**Ink / pen and brush.** Confident strokes that swell and taper, dry-brush breaks, occasional blots, one ink colour plus paper (maybe one spot colour). Code: variable-width strokes from the path's normals with pressure curves; dry-brush = stroke masked with streaky noise. Moves: strokes laid down one at a time with speed (fast in the middle, slow at the ends); ink soaks in slightly.

**Charcoal / pastel / crayon.** Grainy, soft-edged marks where the paper's texture breaks the pigment; smudged blending; bold and loose. Code: strokes masked by a high-frequency paper texture threshold; finger-smudge = directional blur in a mask. Moves: marks scribble in; smudges spread.

**Engraving / etching.** Fine parallel lines whose spacing and thickness model tone, cross-hatching in shadows, one ink. Code: a line field (sin of a rotated coordinate) thresholded by luminance. Moves: plate wiped and printed, or lines cut in sequence.

**Marker / editorial illustration.** Flat-ish colour with visible marker streaks and overlaps, an imperfect line, a confident hand. It differs from clip-art in the hand: uneven edges, overlaps, streaks, misalignment.

## The media
**Cut / layered paper.** 3–6 flat layers, matte palette; each layer a tight shadow that grows with depth (e.g. `drop-shadow(0 2px 1px rgba(0,0,0,.25)) drop-shadow(0 6px 8px rgba(0,0,0,.15))`, larger offsets per depth); slightly rough edges (feTurbulence ~0.04, 3 octaves → feDisplacementMap 2–4); fibre grain multiplied on top. Moves: layers lift with stagger, the shadow grows and softens as a layer rises, settles with a tiny overshoot; parallax per layer; never rubbery morphing. [Codrops feTurbulence](https://tympanus.net/codrops/2019/02/19/svg-filter-effects-creating-texture-with-feturbulence/), [Josh Comeau shadows](https://joshwcomeau.com/css/designing-shadows/)

**Risograph / screen print.** 2–3 spot inks (often fluorescent) on off-white; multiply overprint makes a third colour; plates misregistered 1–4 px; halftone dots and patchy coverage. Code: a fragment shader, one halftone grid per plate (rotated), each offset, multiplied over the paper; hash-noise grain. Moves: plates print in one by one and slide into near-register; offsets jitter at 8–12 fps. [Codrops riso WebGL](https://tympanus.net/codrops/2024/06/27/digital-meets-physical-risograph-printing-with-webgl/), [Maxime Heckel halftone](https://blog.maximeheckel.com/posts/shades-of-halftone/)

**Linocut / woodblock.** One or two inks; solid ink with carved white gouges; hatching that follows the form; speckled uneven ink; rough edges. Code: the logo as a mask filled with directional stripes whose width follows luminance; thresholded-noise speckle; fine edge displacement. Moves: a brayer or press reveal (a noisy-edged wipe), carving cut by cut, ink flicker once. [pmndrs linocut](https://deploy-preview-1259--postprocessing-tresjs.netlify.app/api/pmndrs/linocut)

**Claymation / stop-motion.** Soft rounded bevels, warm subsurface-like shading, fingerprints and bumps, a soft contact shadow, the "boil". Code: three.js `MeshMatcapMaterial` with a clay matcap on extruded geometry plus vertex noise; in 2D, radial gradient + inner shadow + noise bump. Boil: change the noise seed every 2 frames. Moves: quantise to 12 fps (`Math.floor(t*12)/12`); squash on landing; poses pop. [three.js matcap](https://threejs.org/docs/pages/MeshMatcapMaterial.html)

**Felt / embroidery.** Satin-stitch fills (parallel threads whose sheen shifts with angle), running-stitch outlines (`stroke-dasharray: 6 3`), puffy raised shadow, fabric weave ground; felt has fuzzy edges. Moves: stitches draw on in sequence (dashoffset) with a needle; felt pieces drop in and squash. [Hongkiat stitched](https://www.hongkiat.com/blog/css-stitched-effect/)

**Blown glass.** Refraction of what's behind, fresnel rim highlights, thick coloured edges, glints, trapped bubbles. Code: three.js `MeshPhysicalMaterial({transmission:1, thickness, ior:1.5})` with an environment (heavy on CPU); cheaper: an SDF fake (offset background samples along the gradient, fresnel `pow(1-dot(n,v),3)`, specular streaks). Moves: inflates from a molten glowing blob and cools to its tint; highlights sweep as it turns. [Codrops glass](https://tympanus.net/codrops/2021/10/27/creating-the-effect-of-transparent-glass-and-plastic-in-three-js/)

**Stained glass.** Thick dark lead lines, jewel-toned mottled panes, light coming through, coloured light cast on a surface. Code: Voronoi cells, lead where F2−F1 < width, per-cell colour × low-frequency noise, additive backlight. Moves: the backlight rises pane by pane; coloured light pans across the floor.

**Neon.** White-hot core, saturated halo, constant-width tubes with round caps, dark gaps where the tube passes behind, a wall that catches the glow. Code: stroke the paths 3–4 times with growing blur, core last; three.js TubeGeometry + bloom at half resolution. Moves: ignition flicker per segment over ~10 frames, then a ±3 % hum.

**Gouache / watercolour.** Transparent stacked washes, darker pooled edges, blooms, paper grain through the paint; gouache is opaque and matte with brush marks. Code: deform the polygon recursively, stack 30–60 layers at ~4 % with multiply, noise-masked; edge darkening = blurred alpha − alpha. Moves: pigment spreads out from a point; wet edges darken as they dry. [Tyler Hobbs](https://www.tylerxhobbs.com/words/a-guide-to-simulating-watercolor-paint-with-generative-art)

**Origami.** Flat facets shaded by their normal, crisp creases, a different colour on the back face, faint grain. Code: triangulate the silhouette, Lambert-shade each facet from one light; or three.js `flatShading`. Moves: unfold facet by facet about the shared edge; the shading change sells it.

**Ceramic / lacquer / enamel.** Gloss glaze with a sharp environment reflection, painted motif, glaze pooling in recesses, crackle; enamel pins have metal outlines and flat glossy fills. Code: clearcoat physical material or a glossy matcap; motif as texture. Moves: turntable, the highlight travels.

**Chrome / metal 3D.** Studio reflections (bright strips on black), bevels catching light. Code: three.js `ExtrudeGeometry` with bevel, `metalness 1, roughness .1`, RoomEnvironment; a chrome matcap is cheaper. Moves: slow rotation so reflections slide; one glint at the end.

**Isometric 3D.** 30° projection, three face tones from one light, precise grid. Code: orthographic camera or CSS transforms; fixed face values. Moves: blocks build from the grid with a small bounce.

**Photoreal (Blender).** When the brand or occasion asks for a filmed, physical look. Camera solved so the logo's silhouette is exact at rest; light for the material (strip softboxes for mirrors); AgX; denoise; motion blur; one finish over the whole frame. Needs a GPU for a fast turnaround (CPU: 20–45 s per 1080 frame).

## Cost on CPU (cheapest first)
SVG/Canvas with baked textures (paper, felt, watercolour, 2D origami) → matcap three.js (clay, chrome, ceramic) → one fullscreen shader (riso, linocut, stained glass) → bloom (neon) → transmission glass (fake with an SDF where you can).

## Matching style to brand
- Flat, geometric tech marks: cut paper with real depth, screen print/riso, enamel, felt, origami, chrome, isometric. The mark's flatness becomes the material's flatness.
- "Premium": light and material with restraint: lacquer, glass, metal, lit paper, photoreal; few colours, real shadows, slow settles.
- "Playful": felt, clay, stop-motion, paper with bounce, marker or crayon.
- "Editorial", "thoughtful", research or design-led brands: pencil sketch, ink, engraving, gouache.
- Hardware, robotics, automotive: photoreal or 3D materials; the product's own materials.
