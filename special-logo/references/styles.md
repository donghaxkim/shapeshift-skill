# Media: how to make it look made

The clip-art look comes from three missing things: no substrate (paper, cloth, glass, wall), no light that follows a physical rule, and no motion that follows the material. Every medium below fixes all three. Pick one, write its rules into the SPEC, and make every element obey them, transitions included.

## Rules for every medium
- Everything is a function of the frame: `t = frame / fps`; seed all noise.
- Under everything, a substrate texture (paper fibre, felt, linen, wall, studio sweep), baked once to an offscreen canvas or PNG and reused. SVG filters (feTurbulence, feDisplacementMap) re-render every frame on CPU: keep their area small or pre-rasterise.
- Imperfection sells it: noise, wobble, slight misalignment, uneven ink.
- Light has one direction and every layer obeys it.
- Headless WebGL runs on a CPU fallback: about 1080 px, one pass where possible, at most one or two post passes.
- The brand mark keeps its silhouette in the medium (a paper W, a felt triangle, a glass ball between capsules).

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

## Matching medium to brand
- Flat, geometric tech marks: cut paper with real depth, screen print/riso, enamel, felt, origami, chrome, isometric. The mark's flatness becomes the material's flatness.
- "Premium": light and material with restraint: lacquer, glass, metal, lit paper, photoreal; few colours, real shadows, slow settles.
- "Playful": felt, clay, stop-motion, paper with bounce.
- Hardware, robotics, automotive: photoreal or 3D materials; the product's own materials.
