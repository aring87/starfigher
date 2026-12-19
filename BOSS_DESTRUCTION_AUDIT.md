# Boss destruction audit

**v228:** the boss presentation pass (pose snapping, phase hand-over, motion, floating specks in broken poses) is audited in [BOSS_POLISH_AUDIT.md](BOSS_POLISH_AUDIT.md). The small scraps listed as open below are still open; the new audit measured which bosses still show them.

## Current correction — November 26, 2026, v182

The owner's repeated outline report was reproducible. The older checks below proved intact reconstruction and reviewed all-parts-gone poses, but did not prove that each complete limb and its edge pixels belonged to the correct detachable layer. They also left several scraps explicitly open. This pass checks the actual native artwork and partial combinations rather than treating those earlier passes as a clean-art certificate.

Four confirmed causes are addressed:

- **Floating joint decorations:** prepared joint caps used source-over, so even a completely unsupported Rift Wraith mount could paint new pixels into empty space. Caps now shade only the surviving core alpha, before living parts are added. This preserves solid mounting material without drawing a replacement outline where a limb was.
- **Loaded poses being evicted:** speculative preloads could remove a current encounter's prepared sheets from the four-source cache. A later pose could then use intact fallback while its layers reloaded. Actual body painting now retains the encounter's reached sheets, within the same four-source/eight-composite limits. New stages and Dev Lab entry release the retention; fragment capture does not change the live owner.
- **Incorrect native ownership:** some complete tips, wires, blade glints and disconnected islands were classified as permanent hull. Exact intact source reconstruction did not catch that mistake. The prepared-art pass assigns the actual remaining material to its complete assembly while preserving native internal housings and living neighbors. Iron Bloom's front tips are a clear example; Rift's broad old core test also admitted unrelated blade material.
- **Bloodstar masks and resampling:** growing incomplete old masks still missed claw material and curled remnants. The v4 masks and matching falling fragments use exclusive native pixel ownership. Masks keep their source resolution, and subtraction occurs in a 627-pixel source cell before the final filtered world-size draw. Subtracting separately resized edge coverage can leave a translucent rim even when the mask is otherwise correct. Display-only fragment layers remain compact.

The private damage review now selects any individual or combined assembly break directly and exposes a read-only source-stamped report. The roster review still covers all 22 encounters / 38 phases. Final v182 pixel, runtime and browser evidence is stored under `artifacts/`; screenshots include native enlarged comparisons, so their scale is labeled. These checks establish specific ownership/rendering corrections, not a full natural-campaign, physical-device, audio or performance certification. The larger Bloodstar masks require more decoded-image memory than the old compact masks; target-device review remains open. The friend v177 ZIP is not rebuilt by this pass.

**Delivered with v183, November 27.** Twelve affected prepared source sets were promoted after native byte/ownership checks; prior files are preserved in `artifacts/break-cleanup-v182-before`. The final ownership suite covers 31 sheets, 388 source cells and 1,024 single-part states; specific probes cover every Iron Bloom front tip and Rift's missed glints. Seven Bloodstar groups cover matching fragments, 504 break combinations and actual native-mask loader dimensions. Caps add zero new-alpha samples across 2,044 transformed placements; 72 actual broken-body paints retain all four reached sheets under unrelated preloads. The native runtime suite passed, and animation checks passed 36 phases / 992 states / 31 sources. Main checks passed 156 with 240 asset references. Browser review rendered 38/38 phases, sampled individual/combined Iron Bloom and Bloodstar breaks in both phases plus Rift/Reaver/Miasma, and checked Miasma phase 4 motion without captured console issues. Final source matching is recorded in `artifacts/polish-v183-final-audit.json`; detailed browser reports and labeled screenshots use the v183 suffix. This delivery also includes the separately requested stronger beam and Quiet Range.

## Previous audit — November 20, 2026, v174–v175

The owner reported clipping on some bosses after their tentacles are destroyed and asked for every boss to be checked again. This is what was checked, what was found, what was fixed and what is still open.

## How it was checked

Every encounter was opened in the DEV Lab, put in the Art Inspector (F2), and captured in its **DAMAGED** and **DESTROYED** states for every phase, in a clean browser at 1600 by 900. That is 10 main bosses (2 phases each), 2 secret bosses (4 phases each) and 10 mini-bosses. The contact sheets are in [docs/boss-audit/](docs/boss-audit/) (`boss-*`, `epic-*`, `minibosses-*`, plus `before-01` and `after-01` for The Bloodstar).

**Limits.** The Inspector's DESTROYED state shows every part gone at once, so this finds what is left behind, not every in-between moment of a real fight. Scripted key presses were not accurate enough to destroy parts in live fights, so partly broken bosses were not captured in play. The owner has not said which boss and phase was seen; the list below is what the sweep found.

## Findings

| Boss | What is left after parts are destroyed | Status |
| --- | --- | --- |
| **The Bloodstar** (phases 1 and 2) | Faint dark ghost outlines of each claw, plus thin red slivers (claw tips) floating where the claws were | **Fixed in v174** (see below) |
| **Prism Warden** (both phases) | The body was a flat-topped, flat-bottomed slab, as if sliced by a ruler, with a few gold joint caps floating beside it | **Fixed in v175** (see below) |
| **Miasma Throne** (phases 3 and 4; it shares the Solar Hydra's art) | A D-shaped body with a flat vertical cut on one side and a smooth ellipse on the other; a flat-edged dark hole in the core | **Fixed in v175** (see below) |
| **Iron Bloom** (both phases) | Straight-edged corridor cut into the front petals, stranded petal stubs, and in phase 2 a hard-cornered black square on the core | **Fixed in v175** (see below) |
| Null Cathedral (phases 2 and 4) | Ragged scrap edge on one side | Minor, open |
| Void Leviathan, Gravebell, Solar Hydra, Omega Heart, Rift Wraith, Helix Crown | Small ragged scraps and stubs where limbs were (several are the intentional mounting-joint caps drawn over each severed joint, which look rough) | Minor, open |
| Twin Maw | Clean | Nothing to fix |
| Ten mini-bosses | Reduced to slim bodies with fins removed; no clipping visible at this size | Nothing found |

## What was fixed: The Bloodstar

**Cause.** The Bloodstar hides a destroyed claw with a removal mask. Two faults:

1. The game stores each mask at half the sprite's resolution (224 by 224 per pose) and blows it back up, so the mask's edge is soft and offset. The sprite's claw edge survives as a thin ghost outline, which is the arcs seen in the Inspector.
2. The thin tip of each claw was not in the mask at all, so it floated where the claw used to be.

**Fix.** `tools/build-bloodstar-masks.cjs` writes new `...-remove-mask-v3.png` files (12 of them; the v2 files stay in place). Each mask is grown by 6 pixels, but never into the solid body (pixels more than 4 pixels inside the sprite once every claw is gone); loose pieces that were already separate in the art beside a claw go with that claw; and then every piece that would be cut off from the hull is added. It tries all 63 combinations of destroyed claws in every pose of both phases. `game.js` now loads the v3 masks. Nothing about health, hits, drops or timing changed: the masks only decide what is drawn.

**Checked.** `tools/verify-bloodstar-masks.cjs` (6 checks): v3 still covers everything v2 did, grows each mask by at least a claw's margin, stays out of the solid body, and leaves no floating piece in any sampled combination; the build tool's own check of all 63 combinations in every pose reports 0 problems. In a real browser the destroyed Bloodstar no longer shows the ghost arcs or the big floating tips (compare `before-01` and `after-01`). A few small remnants remain where a thin spike of the hull itself was cut by the mask.

## What was fixed in v175: Prism Warden, Miasma Throne / Solar Hydra, Iron Bloom

**Cause.** These bosses do not cut their body at run time. `tools/build-destruction-sprites.cjs` splits the native art once into a hull ("core") and one sprite per breakable part; every pixel belongs to exactly one of them, so an unbroken boss is pixel-identical to the original (the existing `verify-destruction-sprites.cjs` proves that), and a broken part simply stops being drawn. The hull is whatever a hand-written shape keeps. For the Prism Warden that shape was a rectangular band (`|y| < 45`), for the hydras a smooth ellipse plus the straight root plane of each head's neck, and for the Iron Bloom three constant-width corridors. A straight-edged keep-shape leaves a straight cut.

**Fix (art, rebuilt; no balance or timing change).**

- **Torn edges.** A deterministic zigzag (`jag()`: the same inputs always give the same edge, so rebuilds do not change the art) roughens every one of those cuts. The Prism Warden's hull is now a tapering crystal nose plus a rounded body with faceted bites along its edge. The hydras' neck roots and the stumps where the spikes were are ragged. The Iron Bloom's corridors have uneven sides, roots and tips.
- **No stranded pieces.** A piece of petal or hull that the new cut leaves disconnected now goes with the part that was cut from it instead of floating next to the hull.
- **Joint caps on the hull.** On the Prism Warden a thin sliver of hull used to run past the end of the body and the broken-joint cap anchored to it, so the cap floated beside the hull. The sliver is gone, and a cap that would land in a notch of the torn edge, or on the faint glow around the lightning frames, moves to the nearest solid seam pixel.
- **Destroyed core socket.** `drawAnatomicalSocketSample` in `game.js` stamped the destroyed weak point as a hard-cornered dark tile (the black square on the Iron Bloom's core, the flat-bottomed hole on the hydras). It now fades out in a round, soft edge (`scorch` gradient). This also softens the same mark on every other boss that uses that drawing path.

**Measured.** Longest ruler-straight stretch of the leftover outline (a run on exactly one row or column), worst pose of each atlas, before to after. Prism Warden: horizontal 49 to 30 px (phase 1) and 49 to 34 px (phase 2). Iron Bloom: vertical 27 to 22 px (phase 1) and 27 to 18 px (phase 2); the 31 and 35 px horizontal runs did not change (they are in the native petals, not in the cut). Solar Hydra / Miasma: vertical 19 to 13 px (phase 1) and 22 to 14 px (phase 2). These are modest numbers on purpose: the cut now zigzags, which is what the pictures show, rather than being replaced by a smooth curve. Joint-cap support on the Prism Warden: the worst cap had 0 hull pixels within 10 px (floating), now 32. A full rebuild of all 31 atlases changed only these four bosses' files; the other 21 atlases came out byte-identical. The 156 game checks, the six destruction suites, the 9 new `tools/verify-torn-edges.cjs` checks and the rest all pass (details in `CHAT_HANDOFF.md`).

**Seen in the real Art Inspector** (`docs/boss-audit/after-05-iron-bloom.jpg`, `after-07-prism-warden.jpg`, `after-09-solar-hydra.jpg`, `after-epic-02-miasma-throne.jpg`): the Prism Warden is a jagged crystal hull with its caps on it; the Miasma Throne phases 3 and 4 and the Solar Hydra are broken discs with ragged edges and a soft scorch where the core was; the Iron Bloom keeps two broken petal stumps with ragged cuts and a round scorch on its core. These are better, not perfect: the joint caps are still the busy gold or green speckled sprites, and Iron Bloom phase 1 keeps one thin petal stub on one side.

## What is still open

- **Ragged scraps and stubs on the other bosses** (Null Cathedral, Void Leviathan, Gravebell, Omega Heart, Rift Wraith, Helix Crown). Mostly the joint caps (`assets/destruction/joint-caps.*`) and small separated pieces. They use the same build tool, so the same two tools (the tear and the stranded-piece rule) apply; each boss needs its own look.
- **Live-fight partial breaks.** All of the above was judged on the Inspector's all-parts-destroyed state and its damaged state; the in-between moments of a real fight were not captured.
- **The exact boss and phase you saw.** If it was none of the above, say which and I will look at it.
