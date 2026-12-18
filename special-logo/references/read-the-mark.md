# Read the mark

Everything later is built from what you find here, so read it like a type designer, not a viewer.

## Get clean geometry

- **SVG given or on the site**: use it as is. On a site, the header logo is usually an inline `<svg>`; the favicon SVG is often a cleaner copy of the mark alone. Record the brand colours from the page (computed fills) and the /brand page if there is one.
- **Raster given**: trace to the simplest geometry that explains it, climbing one level at a time and stopping at the first that fits: primitives (circles, rects, arcs) → a few primitives combined → a few cubic curves → smoothed outlines → traced paths (measurement only, never final). Smoothness is a hard gate: a jagged trace fails even with a high pixel match. Overlay the render on the source to check centres, radii, ends, widths and negative space; budget about 10 fitting tries, then ship the best clean one and say what differs.
- Split into one element per part that will move, each with a stable id (`#bar-1`, `#dot`). Keep part-local coordinates simple so transforms compose.

## Read the brand world
From the website: the ground colour behind the logo (often not white: Mind Robotics is warm stone #DBD7CA, Whop is Midnight #141212), the type, the photography and illustration style, and the brief's register ("premium", "playful"). The opening and closing frames use this ground. The medium should feel like it belongs to this world.

## Read it

Write down:
- **Construction**: the parts; the shared dimension (a strip width, a radius, an angle) that recurs; how ends are cut (round, flat, pointed); the negative space and gaps; what is aligned with what.
- **What may never change**: the silhouette and proportions at rest, the brand colour on its brand background.
- **Where it runs and its smallest size**: favicon, avatar, feed thumbnail. Fine detail below ~200 px disappears.
- **Three observations true of no other logo.** If you can't find three, the mark is generic; say so and lean harder on the occasion's craft.

Example (Whop): three parallel strips at 45°, each 8 units wide with ~1.9-unit gaps, lengths graduated small→medium→large; every top end is the same arc over a horizontal cut (chord 11.34 = 8·√2); bottoms progress point → flat → round.

Example (Mind Robotics): two capsules with a ball held between them in a 1.6-unit gap, the ball raised above centre: it reads as two fingertips gripping a sphere, which is exactly what the company's robots do.

These observations are where the idea comes from: the Whop arc became a candy-cane hook; the Mind ball became a bauble the fingers twist.
