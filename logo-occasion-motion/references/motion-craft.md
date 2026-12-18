# Motion craft

## Loop structure
Original logo (0.5–0.8 s) → transform (lead actions staggered) → themed hold (the longest part) → return (mirror the way in, quieter) → rest on the original. The first and last frames are identical; measure it.

**Length is a decision, not a limit.** No fixed minimum or maximum; state the length and why. Starting points: short bursts around 3 s (Naver keeps special logos under 3 s; Netflix's ident is about 3 s); a set of Apple logo animations measured 3–7.5 s for 15 of 16. Ask: how soon can the occasion be named (aim ≤ 2 s), is every second earning its place, would you watch it a tenth time? Beside other content, motion over 5 s needs a pause control (WCAG 2.2.2), or play once and rest.

## Easing by role
- Arrive: fast out, long settle: `cubic-bezier(0.16, 1, 0.3, 1)` or a spring at damping 0.7–0.85 (premium), 0.45–0.6 (playful).
- Move between poses: ease both ways, `cubic-bezier(0.65, 0, 0.35, 1)`.
- Leave: accelerate, 40–50 % shorter than the entrance, `cubic-bezier(0.7, 0, 0.84, 0)`.
- Overshoot only on position and scale, never on colour or opacity.
- Write eases as literal values. In CSS, `var()` inside `@keyframes` timing functions is silently dropped in Chromium and becomes linear; in a `render(t)` page, compute easing in JS.

## Timing
- Overlap: the next part starts when the previous is 30–50 % done; stagger parts by 2–4 frames (at 24 fps, 0.08–0.17 s). Never start or stop all parts on the same frame.
- One lead action at a time; secondary moves travel 50–70 % as far and start 0.1–0.2 s later.
- Anticipation : action : follow-through ≈ 20 : 50 : 30 for each lead action.
- Heavier and larger parts move slower.
- Hold ≥ 0.3 s still after a payoff; a hold has quiet life (stripes drifting, lights twinkling), never drift of the whole.

## The 12 principles, for logos
Squash and stretch (only where the medium allows; 0 % for premium); anticipation (a tiny counter-move or a signal, e.g. a status light blinking); staging (one read at a time); pose to pose; follow-through and overlap; slow in/out; arcs (parts travel on curves, not straight lines, when they move far); secondary action (sparks, spray, a swing); timing; exaggeration (within the personality); solid drawing (connections that physically work); appeal.

## Transitions
A transition uses a part that exists in both shots (the logo's edges become a track's light strips; its rounded end becomes a cane's hook). A transition you can't explain that way is a dissolve, and reads as cheap. Shapes changing form should follow their own logic (a strip bends along its centreline; it doesn't stretch like rubber).

## Checking motion
Film deterministic frames (`scripts/shoot.mjs`), never wall-clock screenshots. Bracket every risk window (each handoff, crossing, the seam) with frames ±2 frames around it; an evenly spaced strip hides handoff defects. Watch it at real speed at full size before you deliver.
