# Boss presentation audit — v228

December 19, 2026. This pass looked at all 22 encounters (10 elites, 10 apex bosses, 2 secret bosses; 38 phases) for parts that look disconnected, animation that looks off, and rough movement. **It is a presentation pass: health, damage, gear, attack patterns, projectile timing, difficulty and hit-box sizes are unchanged.** One deliberate exception, approved by the owner on December 19: **Splitjaw's weak-point positions moved** (by at most 13.7 px, see below). The proof is in the checks below: a new test replays all 22 encounters against the frozen v227 build and requires every step to match, with that one named exception.

Nothing is committed or published. What is still open is listed under **Decisions and open items**.

## Short version

| Rank | What I found | What happened |
| --- | --- | --- |
| 1 | **Pose snapping.** Every animated boss flips between a few hand-drawn poses with no blending. The biggest flips are Splitjaw (both poses sit about 15 px apart, 5–6 times a second), Deathknell, Sunfang, Conductor, Spindle phase 2 and Razorgill phase 2, where chains, claws and blades jump 15–30 px per flip. | **Fixed for Splitjaw, softened elsewhere.** Splitjaw's two poses are now lined up about their midpoint, so its flip is clean and its weak points no longer jump. Every other flip blends over at most 45 ms. |
| 2 | **Phase changes swap the whole body in one frame.** The silhouette changes by up to 53 px (Razorgill grows to 1.7× its size). | **Fixed.** The old phase's body now fades out over 0.4 s on the ten apex bosses (Razorgill's is shorter, 0.2 s, and fainter, because its small first body sat visibly inside its large second one). Secret bosses already leave the screen during their rituals. |
| 3 | **Uneven motion on monitors that are not exactly 60 or 120 Hz.** The game draws the latest 120 Hz simulation step, so on 75, 100, 144 and 165 Hz screens a boss repeats positions and judders. | **Fixed for bosses and elites** (they are drawn between their last two simulation positions). The fighter and shots still step; see open item 1. |
| 4 | **Razorgill phase 1 reads as disconnected.** Four blades float apart from the core. This is how the art is drawn, not a rendering fault. | **Fixed (drawing only, no new art).** Four faint energy links with a travelling bead tie the blades to the core; a broken blade loses its link. |
| 5 | **Splitjaw's weak points jump with the art** (16–20 px in phase 1 and 25–29 px in phase 2, 5–6.5 times a second), and **Razorgill and Undertow begin hops and lunges at full speed from a standstill.** | **Fixed.** Splitjaw's weak points now jump 1–4 px between poses instead of 16–29 (so they moved by up to 13.7 px compared with v227, on purpose). Hop and lunge starts are eased in the drawing only: the real position is exactly as before. |
| 6 | **Small floating specks (about 13 px) at certain poses when parts are broken:** Undertow, Conductor, Spindle and Razorgill phase 2, Requiem phases 3–4. | **Open.** Art-level; the earlier note about small scraps on these bosses still stands. |
| — | Every other boss, in every phase and pose I sampled, stayed one connected piece: intact, with any single part broken, and with every part broken (38 phases, plus the 10 elites). | Nothing to fix. |

## Decisions and open items

Done, with the owner's go-ahead on December 19:

1. **Splitjaw's two poses are lined up about their midpoint.** Its weak points moved by half the old jump (9 px in phase 1, up to 13.7 px in phase 2) on purpose, and now move only 1–4 px between poses (was 16–29). Sizes, health, damage and attack timing did not change. The parity check names this one exception (Splitjaw weak-point position only, at most 15 px).
2. **Razorgill phase 1 links** (drawing only) and a **shorter, fainter phase hand-over** for Razorgill.
3. **Razorgill hop and Undertow lunge starts are eased in the drawing only.** The real position never changes. The drawn body takes about 0.06 s to reach full speed and trails the real position by at most about 13 px (4–5 px in a scripted 12-second run), only during a hop, so the glow on its weak point can sit a few pixels behind where a shot lands while it is hopping.

Still open:

1. **Smooth the fighter, shots and field enemies the same way.** Only bosses and elites are interpolated. On a 144 Hz monitor the fighter and bullets still step at 120 Hz. A game-wide version is a larger render change.
2. **Pose blending look.** If you dislike the brief double edge on fast flips of the other bosses, set `POSE_BLEND_GHOST_SECONDS` in `game.js` to `0`. That turns every blend off and nothing else changes.
3. **Small floating specks** (about 13 px) when parts are broken on Undertow, Conductor, Spindle and Razorgill phase 2 and Requiem phases 3–4. They are in v227 too and need art-level cleanup.

## What changed (all drawing only)

- **Pose blending** (`poseBlendMix`, `poseBlendFade`, and the `*Blend` helpers in `game.js`). The next authored pose fades in over the last part of each pose while the old pose stays solid until the new one is half in, so the body never goes see-through (never below 87% opaque). Applied to Splitjaw, Spindle (both their whole-body and broken-part drawing), Razorgill, Thornwheel, the five 32-pose apex bosses, both secret bosses and the ten elites. Redlash (Bloodstar) already blended and is unchanged. Not used for falling fragments, part captures or the Art Inspector, so exact poses stay exact.
- **Phase hand-over** (`capturePhaseGhost`, `drawPhaseGhost`, `phaseGhostProfile`). The old phase's body is captured once, through the normal broken-part painter so lost limbs stay lost, and fades over 0.4 s (Razorgill: 0.2 s at half strength).
- **Splitjaw alignment** (`twinMawFrameOffsets`). Both sheet poses are registered about their midpoint (±26.5 sheet px in phase 1, ±38 in phase 2). The drawn body, jaw pivots, socket glow, weak-point positions and prepared joint caps all use the same offsets.
- **Razorgill links** (`drawRiftTethers`, `riftBladeOffsets`). Four faint cyan links with a slow sway and a travelling bead, drawn under the body in phase 1. Offsets come from measuring the blade positions in each of the eight poses of the existing art. Reduced Motion keeps them still; Clear Combat halves them. Never drawn into fragment or phase captures.
- **Hop and lunge ease** (`updateVisualEase`, `easeX`, `easeY`). A drawn-position follower for Razorgill and Undertow: limited acceleration (7,000 px/s²) with a quick catch-up. It runs after the movement and never writes to the position; it is only applied while drawing.
- **Smooth drawn position** (`interpolatedPlacement`, `renderBlend`). While drawing, a boss or elite sits between its previous and current 120 Hz position. Hit tests, weak points, attacks and debris use the exact simulation position. A step over 12 px (arrival, ritual) is never smoothed. It is off outside the playing state.
- Cache tags are 228 for the 15 files the UI polish check names; `flight-school.html` was regenerated.

## How it was checked

- `tools/verify-boss-polish-v228.cjs` (new, 12 groups, all pass). Group 1 runs every encounter for 20 simulated seconds in both the frozen v227 build (`tools/fixtures/boss-polish-v227-game.js.gz`) and the current build, drawing every other step in both, and requires every step's boss position, phase, health, attack timer, projectile count and positions, and weak-point positions to match exactly (32 encounter-phases, 2,400 steps each, main-boss phase changes included). The single named exception is Splitjaw's weak-point position (not its health or anything else), allowed to differ by at most 15 px; the largest difference seen is 13.7 px, and the test fails if the allowance is unused. While writing it I confirmed it catches a real difference: the first version drew in only one build, the random numbers used for screen shake drifted apart, and it reported the divergence at step 438.
- The other groups cover the blend length (at most 45 ms), monotone fade, no see-through dip, the neighbouring pose for every animated boss, captures and the Art Inspector staying exact, the hand-over lengths (0.4 s; Razorgill 0.2 s at half strength), Splitjaw's weak-point jump per step against v227 (20.6 and 29.3 px before, 3.0 and 4.1 px now; the offsets must equal half the measured gap between the poses), Razorgill's links (eight extra strokes in phase 1, six or four when blades are broken, none in phase 2, hidden or in captures), the hop and lunge ease (lag at most 14 px, drawn acceleration at most 7,000 px/s², first drawn step at 20% of the real one, no ease on any other boss), interpolation staying between two simulation positions, the real game loop at 144 Hz, and a speed limit of about 420 px/s on every boss in the first 15 seconds.
- `tools/audit-boss-motion.cjs` records every boss's drawn pose per frame in the Node harness. `tools/build-boss-polish-review.py` builds a private stepped browser page (before = committed v227, after = current) and `tools/boss-polish-review-helpers.js` measures the drawn silhouette: how far its centre jumps each frame, and how many separate pieces it is made of, with nothing broken, with each part broken alone and with all parts broken. Raw results: `artifacts/boss-polish-v228-browser-before.json` and `...-after.json`.
- Evidence strips (same frames, before and after) are in `docs/boss-polish/`.
- **Every `tools/verify-*.cjs` suite was run, one at a time, on December 19 (102 suites): 89 pass, 13 fail.** All 13 fail identically on an untouched extraction of the committed v227 sources, with the same messages, so none was caused by this pass and none was repaired or counted as passing: `verify-bloodstar-motion-candidate-v153`, `verify-campaign-challenge`, `verify-campaign-session-v156`, `verify-core-approach-v186` (retired for v188+ by the packager), `verify-effect-drag-v164`, `verify-epic-guardian-projectiles-v154`, `verify-field-rhythm-v155`, `verify-guidance-eligibility-v155`, `verify-intro-launch-v157`, `verify-onboarding-integration`, `verify-readable-mirrors-v165`, `verify-severed-remnants` (all 772 of its render checks fail the same way), `verify-story-exposure-v185` (retired for v188+ by the packager). That includes `verify-game` (203 checks, 258 asset references) and `verify-ui-polish`.
- A short real-game check in the browser (scratch origin `localhost:8771`, fresh storage, Splitjaw in the Dev Lab) ran the real loop with the new code and logged no console errors. Your own saves (`127.0.0.1:8765`) were never opened.

## Per-encounter results

Biggest one-frame jump of the drawn body's centre, in logical pixels of the 1024 × 576 canvas, over 5 seconds of play at 60 frames per second. Lower is smoother. A real move (a swing, a lunge) also counts, so these numbers show where to look rather than what is wrong. Before = v227, after = this pass.

| Encounter | Phase | Biggest one-frame jump of the drawn body (px) | Typical big jump, 95th percentile (px) | Separate pieces, intact (min–max over time) | Most separate pieces with any part(s) broken |
| --- | --- | --- | --- | --- | --- |
| Elite · Scrapper | 1 | 3.1 → 2.2 | 1.5 → 1.7 | 1–1 → 1–1 | 1 → 1 |
| Elite · Smelter | 1 | 6.8 → 4.6 | 5.8 → 3.0 | 1–1 → 1–1 | 1 → 1 |
| Elite · Hound | 1 | 3.3 → 3.9 | 2.0 → 2.3 | 1–1 → 1–1 | 1 → 1 |
| Elite · Splinter | 1 | 2.0 → 1.8 | 1.8 → 1.3 | 1–1 → 1–1 | 1 → 1 |
| Elite · Briar | 1 | 6.6 → 6.8 | 3.9 → 3.3 | 1–1 → 1–1 | 1 → 1 |
| Elite · Gullet | 1 | 4.6 → 3.2 | 3.0 → 2.4 | 1–1 → 1–1 | 1 → 1 |
| Elite · Static | 1 | 4.4 → 3.0 | 2.7 → 2.3 | 1–1 → 1–1 | 1 → 1 |
| Elite · Torch | 1 | 7.7 → 8.5 | 6.7 → 5.6 | 1–1 → 1–1 | 1 → 1 |
| Elite · Slingshot | 1 | 14.4 → 7.7 | 1.1 → 2.9 | 1–1 → 1–1 | 1 → 1 |
| Elite · Blackout | 1 | 5.6 → 6.2 | 3.6 → 3.2 | 1–1 → 1–1 | 1 → 1 |
| Apex · Redlash (Bloodstar art) | 1 | 5.9 → 5.9 | 4.0 → 4.0 | 1–1 → 1–1 | 1 → 1 |
| Apex · Redlash (Bloodstar art) | 2 | 13.7 → 11.4 | 7.4 → 7.4 | 1–1 → 1–1 | 1 → 1 |
| Apex · Splitjaw (Twin Maw art) | 1 | 20.7 → 5.1 | 16.3 → 3.0 | 1–1 → 1–1 | 1 → 1 |
| Apex · Splitjaw (Twin Maw art) | 2 | 21.2 → 9.4 | 16.7 → 6.7 | 1–1 → 1–1 | 1 → 1 |
| Apex · Spindle (Helix Crown art) | 1 | 2.3 → 2.2 | 0.2 → 0.2 | 1–1 → 1–1 | 1 → 1 |
| Apex · Spindle (Helix Crown art) | 2 | 21.4 → 14.6 | 2.2 → 1.9 | 1–1 → 1–1 | 3 → 3 |
| Apex · Razorgill (Rift Wraith art) | 1 | 7.7 → 6.8 | 5.9 → 3.8 | 2–5 → 1–2 | 5 → 2 |
| Apex · Razorgill (Rift Wraith art) | 2 | 23.4 → 19.1 | 0.1 → 2.1 | 1–1 → 1–1 | 2 → 2 |
| Apex · Thornwheel (Iron Bloom art) | 1 | 3.6 → 3.4 | 1.8 → 1.7 | 1–1 → 1–1 | 1 → 1 |
| Apex · Thornwheel (Iron Bloom art) | 2 | 3.2 → 3.2 | 2.6 → 1.7 | 1–1 → 1–1 | 2 → 1 |
| Apex · Undertow (Void Leviathan art) | 1 | 4.4 → 4.5 | 1.7 → 1.6 | 1–1 → 1–1 | 1 → 1 |
| Apex · Undertow (Void Leviathan art) | 2 | 7.2 → 4.2 | 1.5 → 1.4 | 1–1 → 1–1 | 2 → 2 |
| Apex · Shatterwing (Prism Warden art) | 1 | 7.7 → 6.0 | 3.8 → 3.4 | 1–1 → 1–1 | 1 → 1 |
| Apex · Shatterwing (Prism Warden art) | 2 | 8.7 → 7.1 | 5.1 → 4.0 | 1–1 → 1–1 | 1 → 1 |
| Apex · Deathknell (Gravebell art) | 1 | 20.4 → 17.1 | 5.5 → 6.2 | 1–1 → 1–1 | 1 → 1 |
| Apex · Deathknell (Gravebell art) | 2 | 31.2 → 23.4 | 5.9 → 5.3 | 1–1 → 1–1 | 1 → 1 |
| Apex · Sunfang (Solar Hydra art) | 1 | 20.4 → 15.5 | 5.9 → 4.1 | 1–1 → 1–1 | 1 → 1 |
| Apex · Sunfang (Solar Hydra art) | 2 | 21.0 → 12.7 | 5.2 → 4.6 | 1–1 → 1–1 | 1 → 1 |
| Apex · Conductor (Omega Heart art) | 1 | 19.3 → 12.6 | 6.5 → 6.3 | 1–1 → 1–1 | 1 → 1 |
| Apex · Conductor (Omega Heart art) | 2 | 18.0 → 12.1 | 3.1 → 2.6 | 1–1 → 1–1 | 2 → 2 |
| Secret · Requiem (Null Cathedral) | 1 | 18.4 → 12.3 | 6.1 → 7.3 | 1–1 → 1–1 | 1 → 1 |
| Secret · Requiem (Null Cathedral) | 2 | 18.4 → 15.0 | 6.2 → 6.4 | 1–1 → 1–1 | 1 → 1 |
| Secret · Requiem (Null Cathedral) | 3 | 5.4 → 4.1 | 1.7 → 2.0 | 1–1 → 1–1 | 2 → 2 |
| Secret · Requiem (Null Cathedral) | 4 | 5.4 → 4.1 | 2.8 → 1.8 | 1–1 → 1–1 | 2 → 2 |
| Secret · Blight (Miasma Throne) | 1 | 19.8 → 14.8 | 5.7 → 4.0 | 1–1 → 1–1 | 1 → 1 |
| Secret · Blight (Miasma Throne) | 2 | 19.8 → 13.3 | 5.7 → 4.4 | 1–1 → 1–1 | 1 → 1 |
| Secret · Blight (Miasma Throne) | 3 | 20.5 → 17.5 | 5.9 → 4.4 | 1–1 → 1–1 | 1 → 1 |
| Secret · Blight (Miasma Throne) | 4 | 20.5 → 17.4 | 5.9 → 4.2 | 1–1 → 1–1 | 1 → 1 |

The two right-hand columns are the same before and after, with two exceptions: Razorgill phase 1 (the new links join its blades into one machine, so its piece count falls from 2–5 to 1–2) and Thornwheel phase 2 (one speck seen once in v227 was not seen again; the sampling is by pose and time, so small specks come and go). The separate pieces seen when parts are broken (Spindle phase 2, Razorgill phase 2, Undertow phase 2, Conductor phase 2, Requiem phases 3–4) exist in v227 too; this pass did not cause or fix them. The piece count measures the drawn image, so the links count as joining the pieces.

Movement paths (from `tools/audit-boss-motion.cjs`, drawn pose per 1/60 s frame): 20 of the 22 encounters change speed by at most about 15 px/s from one frame to the next, so their paths are already smooth. **Razorgill** (hops) and **Undertow** (lunge) change speed by about 420 and 210 px/s in one frame, which is the instant start in decision 2. Elites top out at 342 px/s and apex bosses at 420 px/s. Arrivals start at 200–420 px/s while still off screen or just entering, then ease out; nothing visible snaps. The one visible hard start is the Dev Lab shortcut, which places the boss just at the screen edge.

## Limits

- Nothing here measures taste. The strips in `docs/boss-polish/` show Splitjaw's flip (before and after), Razorgill's links and its phase hand-over; whether the links read as "connected", whether the phase hand-over looks right and how the hop ease feels have to be judged in the game. The links are faint on purpose.
- I could not test on a real 144 Hz monitor. The 75–165 Hz result is an emulation of the game's own loop at those rates with timing jitter.
- Draw cost: synchronous canvas submission, averaged over 300 frames on twelve encounters, was 0.91 ms before and 0.90 ms after. GPU time was not measured.
- Pieces are counted from the drawn alpha with a 40-pixel (half-resolution) floor, so very small scraps are not counted.
- The browser audits use a seeded random generator; before and after follow the same paths.
- Old suites that already failed before this pass still fail the same way (listed in `CHAT_HANDOFF.md`).
- `verify-severed-remnants` fails all 772 of its render checks on v227 and still does. The only difference is that a few frames report one more unmasked draw, because pose blending draws the neighbouring pose; if that old check is ever repaired, pin exact poses in its `forceRemnantFrame` by disabling `poseBlendMix`.
- The second full run (after the Splitjaw, Razorgill and ease changes) was done one suite at a time at below-normal priority: 102 suites, 89 pass, the same 13 fail.
