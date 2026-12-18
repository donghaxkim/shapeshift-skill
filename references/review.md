# Review

## Who approves
Approval is never the maker grading its own work. In order of preference:
1. **The person**, at the direction pick (SKILL.md step 5), when it is on. Their pick is the approval of the direction; the gates below still check the build.
2. **A fresh reviewer subagent** who has not seen the brief, for every gate.
3. **Only when neither is possible** (you are running as a subagent and the direction pick is off): the self-review protocol at the end, the hero frames saved in `review/` for the person to see, and the delivery note says plainly that nothing was independently approved.

If a direction fails approval, go to the next one; if all shape-led directions fail, try one classic look (`banned.md`); if that fails too, stop and show the person the frames rather than shipping.

You built it, so you know what happens. The viewer sees it once, muted, small, mid-scroll. Review is how you see it as they will. Four gates. Fresh subagents who have not seen the brief do them when you can start subagents; when you can't (for example when you are yourself a subagent), do them yourself with the protocol below and say in the delivery note that they were not independent.

## 1. Recognition gate (is the occasion nameable?)
- Frames: the original logo (t=0), one third, two thirds, and the hero. Make sheets with `scripts/gate_sheets.py`: 2×2 at 160 px, at 96 px, and at 160 px blurred 1.5 px.
- A fresh subagent with `assets/recognition-prompt.md`: unprompted, per sheet, "what holiday, event or occasion is this for, how sure, what decided it, what else could it be". Run at least two reviewers (or five calls) and pool the answers.
- Pass: ≥ 90 % name it at 160 px, ≥ 70 % at 96 px or blurred, ≤ 5 % name a confusable neighbour. Text in frame: pass only with it masked.
- Run it on the hero still before building the motion, and on the final frames.
- A model sees small detail better than people do; treat its pass as a ceiling. For a new occasion template, confirm with 10–15 people once (2 s look, unprompted; aim ≥ 80 %).

## 2. Brand and craft gate (is it still theirs, and does it look made?)
- Brand: show a reviewer the original logo (`original.png`) and the hero frame side by side, unlabelled. Ask: "Is the right image clearly a themed version of the left logo? What of the logo is still visible?" Fail if the silhouette or signature geometry is gone or reduced to a detail.
- Brand also fails if the mark's gaps are filled, its corners melted, its stroke weight changed, or its brand colour is gone in the hold.
- Craft: show the hero beside three images from `refs/`. Ask: "Does the new image belong with these, or does it look like clip-art (flat icon, glossy gradient vector, stock 3D render)?" Any authored style passes, sketch and paint included; fail on "icon", "clip-art", "stock" or "generic render". Prompt: `assets/brand-craft-prompt.md`.
- Run both on the hero still before building the motion, and again on the final.

## 3. The critic (is it good?)
- Film a contact sheet that brackets every risk moment: t=0, each handoff ±2 frames, the hero, the return, the seam (`scripts/shoot.mjs ... sheet`). Also a full-size hero still.
- A fresh subagent with `assets/critic-prompt.md`, seeing only the sheets (and allowed to render any moment). It describes each key frame as a stranger would (an object it would have to explain is a P0), checks the banned list, and writes one line per problem: `t=… · where · problem → exact change · what stays`, ranked P0 (breaks the read or looks cheap), P1 (weakens it), P2 (polish). No scores: a score finds nothing to fix.
- Comparing directions: the same critic may compare up to three and pick one, with the top five fixes for it.
- Fix every P0 and the P1s worth their time; re-shoot only what changed. A second critic pass only if a P0 is still open.

## 4. Measured checks
`scripts/check_loop.py`: first frame matches the original logo render; first and last frames identical (grain aside); nothing outside the frame at sampled times. Audio seam within ~2 dB.

## 5. Delivery note
In the reply (and `REVIEW.md` beside the files): the creative call and why; the directions not built; what was measured and what was only looked at (the sound was measured, not heard); the weakest moment and what you'd change with more time.

## Self-review protocol (when no fresh reviewer is available)
You know the brief, so your eye is biased. Reduce the bias: look at the sheets before rereading the SPEC; describe each frame in one sentence as a stranger would before judging; compare the hero with the reference images side by side, not from memory; check the banned list item by item; bracket every handoff with frames ±2 frames and look at each; and treat any "it's fine" as a P1 to look at again enlarged. State in the delivery note that the gates were self-reviewed.
