# Original polish roadmap

The v216 campaign follows a Peregrine test pilot into the Dark Bestia hive. [Read the flight archive](PLAYER_GUIDE.md#the-war-so-far) or [review the mission roster](PLAYER_GUIDE.md#mission-and-enemy-roster). The campaign features six specialist enemies. Open **Encyclopedia → Dark Bestias** to see each ship, its role and how to counter it. [Enemy roster roadmap](ENEMY_ROADMAP.md) · [Enemy sprite prompts](ENEMY_ART_PROMPTS.md)

Veteran Campaign is deferred until this roadmap is finished. Gear levels, additional modes and elemental status effects are not part of the current readability pass.

## v216 · Flight recorder and recovery

The [flight recorder](README.md#whats-new-in-v216) preserves up to two seconds of the playfield, identifies the final projectile and opens paused at impact. A hit indicator and protection timer use the existing collision and damage rules. Recovery cards show how much each service restores, and perk swaps show both sides of the trade. Checkpoint retry stays immediate. Restarting from the report takes a second press.

Next playtest focus is whether pilots can identify a missed dodge in Helios Scar and predict when the fighter is vulnerable again. Check the recorder’s frame pacing on lower-powered hardware during heavy volleys.

## v215 · Flight and encounters

The [five illustrated chapters](README.md#original-story-theater) now lead into a [clearer flight display](README.md#whats-new-in-v215). Players can see an incoming boss and its tactic, review it on Pause and compare the drop during their refit. The victory sequence uses the existing delay, and the sensor display follows the same charge thresholds as the controls.

## Previous checkpoint — v187, November 27, 2026

Local development **v187** adds authored **relay → different core** circuits to Story, replay, Rush and normal boss practice across all 22 encounters and 38 phases. Read the boss’s named route, hit its warm relay with four spaced quick shots or one full charged fighter shot, then switch aim to the different core it opens. A 0.32-second tell leads to a 1.8-second local opening. Bloodstar’s upper face relay opens its lower face core; miniboss upper weapon relays open their reactor cores. Other cores keep their normal cycles. Only one forced window runs per enemy, with recovery before another attempt. Arrivals, phase transitions and secret guardian rituals remain protected.

Aligned player shots now register the relay at the enclosing armor surface instead of being consumed before reaching its embedded socket. The initial hit keeps armor chip damage; the receiving core takes full damage only while exposed. Native material cues distinguish relay pressure from the linked core’s opening and exposure. The boss readout names both locations. The older explicit Iron Bloom precision study retains its single-beak experiment; normal Iron Bloom uses a distinct relay and core.

The Garage route stays **main boss → automatic Garage → run perk/depart; miniboss → recovery**, with optional Garage access. [Play local v187](http://127.0.0.1:8765/?v=187). The previous friend ZIP is v177; a v185 candidate EXE was built but no v185 ZIP was delivered. Focused v186 checks now cover all 38 phase approaches and follow-up hits through actual projectile travel. The v187 Windows ZIP is complete: all 28 suites / 482 checks and the EXE self-test passed. See FRIEND_PLAYTEST.md for the package and checksums. Natural balance and new-player understanding still need playtesting.

The current validation gate uses actual fired projectiles advancing through normal movement and armor collisions, including off-axis misses and phase-specific relay/core routes. Direct-at-socket fixtures remain useful for material and local model checks, but cannot certify reach. Confirmed focused results are nine distinct-route groups, six real-trajectory groups covering all 38 phase approaches and follow-up hits, and 12 maintained Iron Bloom integration groups. Final Windows package checks and packaged-source hashes are recorded separately at the release gate.

## Previous checkpoint — v185, November 27, 2026

**Evidence correction for v185:** that experiment pressured the same core it opened. Its staged tests placed projectiles at sockets; they did not establish that ordinary fired shots could reach them. The follow-up trajectory audit found 32 of 38 phase paths blocked by the approximate body collider. Treat the v185 staged results as local model/material evidence, not proof of playable shot reach. The v185 candidate did not become a delivered friend ZIP.

Local development **v185** expands precision breaches into Story, replay, Rush and native boss practice across all 22 encounters and 38 phases. Aim at a forward emitter: four spaced quick hits or one full charged fighter hit start a 0.32-second tell, then expose only that core for 1.8 seconds. Its native material warms and brightens independently, including Bloodstar’s red-to-yellow palette. One forced window runs at a time per enemy, including its 0.75-second recovery; normal opening cycles and armor damage remain. Rear/internal cores never become required breach targets. Entries, transitions and secret guardian rituals remain protected. Gear rolls do not reduce the hit count. The Flight Manual, Encyclopedia and intro tips explain the option.

The owner’s Garage correction is retained: **main boss → automatic Garage → run perk/depart; miniboss → recovery**, with optional Garage access. [Play local v185](http://127.0.0.1:8765/?v=185). Optional diagnostics now record bounded priming/opening events by encounter, phase and part. Windows friend playtest target: v185; the previous v177 package stays frozen for comparison. Natural difficulty and new-player comprehension still need playtesting.

The Story expansion uses the same bounded hit-gate model as the precision study. Target eligibility follows authored forward anatomy and stays fixed when limbs break. Native emitters show per-core pressure, tell, exposure and damage without external target markers. One projectile affects one selected emitter; its priming impact still deals armor chip damage. Practice/Inspector isolation, spent resources and saved-run rules remain. Local windows are transient and do not survive a restart or phase change.

Validation evidence: `artifacts/story-exposure-v185-verification.json` (nine focused groups, including 22 encounters/38 phases), `artifacts/story-exposure-v185-browser-review.json` (four staged native renders plus recovery), and `artifacts/polish-v185-final-audit.json`. Automated contracts and staged native rendering do not establish natural campaign balance. Next: playtest aimed openings, ordinary enemy kill times and build choices using real Story diagnostics before adding systems.

## Previous checkpoint — v184, November 27, 2026

The current clarity step makes the Garage the automatic first stop after main/apex and epic clears in Story, Rush and Mission Replay. Loaded pending apex rewards take the same route; final victories review equipment before the final build and results. Minibosses go directly to recovery, with an optional Garage visit. The next button applies selected equipment and returns to the appropriate reward or final build. Bay cosmetics are hidden only during between-round reviews. Classic checkpoints retain their recorded Module/Doctrine rules.

The Garage now shows **SELECTED LOADOUT** totals and explicit **COMPARE** previews before equipping. Both use the real equipment compiler, including multiplicative rolls, intrinsic effects, set/pair changes, Signal Power and stat caps. Previews never equip, save, consume randomness or refill resources. A live refit keeps hull, shields, collected kit, perks and spent protection. Intro, first-earned notes and the Encyclopedia explain this sequence.

Validation: 156 main checks; eight automatic-flow and eight compiled-build checks; 11 retry/refit checks; Field Guide 17 + integration 4; onboarding 8 + integration 6; training 25 + practice integration 31. These are automated checks. Nine staged browser checks passed before the main-boss-only routing correction, covering Garage layout, comparison, refit, reload, recovery, final departure and larger text; the correction has focused lifecycle checks. Evidence: `artifacts/garage-flow-v184-browser-review.json` and `artifacts/polish-v184-final-audit.json`. Natural campaign balance, weapon feel and new-player comprehension still need playtesting. [Play local v184](http://127.0.0.1:8765/?v=184). The friend EXE/ZIP remains frozen at v177; no replacement package was created.

**Next:** review this route with a new player, collect normal campaign diagnostics, and assess the existing beam, Force colors, enemy roles and boss visuals before adding systems. Individual core cues and unique attacks are already live; targeted early exposure is still confined to the Iron Bloom Dev Lab study. Veteran Campaign, gear levels, elements and further archetypes remain deferred.

## Previous checkpoint — v183, November 27, 2026

The owner's beam feedback is implemented: hold contact on one target to ramp from 8 to 24 DPS over 1.6 seconds, with 2.4 seconds of heat capacity and a mandatory 1.6-second full-overheat recovery. The native damage integral is independent of update rate; a fully connected burst deals 44.8 base damage, averaging 11.2 DPS over repeated complete four-second cycles. Misses, release and target changes reset contact power; missed fire still costs heat. Native armor/core/protection rules remain. This is an intentional prototype buff, with human balance review still open.

The default Quiet Range isolates one 100-HP native-art target at a time. It has no return fire, player contact damage, waves, hazards, support damage, drops or progression; replacements wait 1.5 seconds after destruction. The cannon uses the same range. Normal field and boss tests remain available. Automated checks cover 60-second beam/cannon range sessions, rate-independent ramp/lockout and the existing weapon contracts. Browser review confirms the default menu entry, actual range launch, 300% power at 1.6 seconds, 44.8 damage at overheat and the full recovery interval. The Encyclopedia and diagnostics describe the revised weapon.

The v182 native part cleanup is included: 12 affected prepared source atlases, new complete Bloodstar masks/fragments, hull-confined joint caps and bounded live-source retention. Review sampled single-part and combined breaks as well as the all-parts-gone roster. Collect feel and natural-play feedback on these existing experiments before further archetypes or progression systems. No new friend package is built.

## Previous checkpoint — v182, November 26, 2026

The owner's renewed report of outlines after broken limbs takes priority over new systems. This pass addresses joint-cap pixels painted outside the surviving hull, eviction of a live encounter's prepared layers, and actual limb pixels misclassified as permanent body art. Review both single-part and combined breaks through native poses; an all-parts-gone Inspector view and exact intact reconstruction alone cannot certify clean partial destruction. Bloodstar removal must happen on the native pixel grid before final scaling. Preserve its material palette, native solid housings, attack rules and all v181 weapon work. Evidence and validation limits are recorded in `BOSS_DESTRUCTION_AUDIT.md` and the v182 reports under `artifacts/`.

After this correction, the next roadmap step remains hands-on comparison and measured feedback on the existing core, Force, enemy-role and beam experiments. No new friend package, gear levels, Veteran Campaign or elemental systems are part of this fix.

## Previous checkpoint — v181, November 26, 2026

One alternative weapon is now implemented as a Dev Lab experiment: **WEAPON BENCH → PRISM BEAM**. Holding the current Fire binding sustains a narrow beam; releasing cools it and never launches a charged shot. It hits the first target within 560 logical pixels. Neutral output is 7.5 damage per active second, with 1.6 seconds of heat capacity and 0.8 seconds of forced cooling, for a maximum uninterrupted average of 5 damage per second. Fighter damage and average critical output scale the beam; charge speed shortens cooling. Native armor, exposed cores, protection, debris and ritual guardians keep their damage rules. The beam draws below hostile shots and stops when input is cleared, paused, hidden or inspected.

All 32 native test encounters can be selected. **COMPARE STANDARD CANNON** uses the same neutral fighter: eight hull, three shields and defensive Force, without equipped bonuses, run perks, support fire or pickups. Neither test changes the Garage, normal drop identities or progression. This is a contained archetype study; it is not a new permanent item or a Story balance release. The Encyclopedia has 64 topics and explains the controls and trade-offs.

Verification: 17 focused beam groups and 156 main checks / 238 asset references passed. Practice integration 31, controls 15, Field Guide 17, core integration 12, Force identity 14, enemy roles 15, combat diagnostics 24 and gear-set groups 5 also passed. The focused suite includes native animated targets at 30/60/120 Hz, all 22 encounters / 38 phases, nearest-target budgets, pause/focus/Inspector/audio cleanup and unchanged permanent gear generation. Staged browser review confirmed target/debris blocking, armor/core/protection/guardian behavior, overheating, recovery and release, the standard cannon packet, actual Dev Lab launch and Encyclopedia search, with no captured console issues. Reports: `artifacts/beam-weapon-v181-verification.json` and `artifacts/beam-weapon-v181-browser-review.json`. These checks do not establish natural campaign balance, weapon appeal, physical-controller feel, listening quality or device performance.

**Next: review and measure the experiments before adding more systems.** Try the beam and cannon against the same level and boss; judge whether holding a firing lane and managing heat offers a useful choice. Review Force colors, the two ordinary-enemy roles and the Iron Bloom precision study alongside normal Story feedback. Use the friend's frozen v177 diagnostics separately; Dev Lab timing and neutral kits are not Story difficulty evidence. Decide what earns campaign adoption, then address observed clarity and balance issues before preparing another friend build. No v181 replacement EXE/ZIP was created. Veteran Campaign, gear levels, elements and additional modes remain deferred.

## Previous checkpoint — v180, November 26, 2026

Ordinary fields now mix two specialist roles into existing native slots. **Amber Sentry** starts in mission 2: a selected turret charges its native muzzle for 0.65 seconds, then sends one amber lance toward the saved player position, replacing its ordinary shot and every-third bonus. Destroying the carrier cancels the pending warning; released shots finish normally. Its minimum cycle is 1.8 seconds. **Interceptor Wing** starts in mission 3: formation wing index 3 signals for 0.55 seconds, then makes one 0.8-second lane change of at most 96 pixels toward its saved lane. It keeps its existing horizontal speed and adds no projectiles. The support-drop leader remains intact.

Admission occurs only in active pressure/test beats. Mission 1, quiet windows, Flight School, Rush and direct boss studies do not gain specialists. Missions 2–3 allow one live specialist, later missions two, with at most one of each role. Specialist tells do not overlap or start underneath a pending amber warning. Native health, enemy counts, contact damage, support metadata, mission clocks, boss mechanics and gear power remain unchanged. Native spawn RNG draws are identical at admission; changed combat behavior can change later shared random consumption and outcomes. Local muzzle/engine cues and restrained banking accompany 63-topic Field Guide explanations and role-separated diagnostics.

Validation: 156 main checks during the pass, 15 new native role groups, 31 practice integration checks, 16 guide checks, six enemy-presentation checks and the relevant diagnostics/Force/core regressions passed. The new groups cover 960 seeded spawn batches, all 20 native 48/36-second field sections, caps, saved aim/lane, 30/60/120 Hz commitments, cancellation, pause and local cues. Staged browser review exercised eight role/mission combinations, saved commitment after dodges, Sentry destruction and both guide entries with no captured console issues. This is not a human difficulty or hardware/performance certification. Evidence: `artifacts/enemy-roles-v180-verification.json` and `artifacts/enemy-roles-v180-browser-review.json`.

Keep the friend on the frozen v177 diagnostics ZIP. v180 is local development, with no replacement package. Next: prototype **one alternative weapon archetype with a clear trade-off**, then review it alongside natural campaign feedback. The Iron Bloom precision study still awaits feel/readability review before campaign adoption. Veteran Campaign, gear levels, elemental effects and new modes remain deferred.

## Previous checkpoint — v179, November 26, 2026

The Force-color pass gives the existing weapons clear roles from level 1: red for concentrated straight hits, blue for banked lane coverage, yellow for guided damage while repositioning. Blue level 1 now splits its existing 0.34 volley damage into two 0.17 angled shots, each able to bounce once; level 2 retains 0.60 total and level 3 retains 0.87 with a center lane and two-bounce allowance. Wider angles make arena banking practical. Red and yellow retain their existing damage and steering rules. Distinct small projectile shapes, pickup role labels, Flight School, Encyclopedia, manual and Loot Guide explain the same behavior.

Reflection preserves the remaining travel distance and collision tests follow both legs of the path, including against moving exposed cores. Force shots have a three-second lifetime; fighter, Bit and missile lifetimes are unchanged. This prevents guided rays circling indefinitely. Charge scaling, shared cadence/queued charge, gear rolls and sets, mission caps, enemy health, attacks, and the optional Iron Bloom study retain their rules. Emitted damage totals are preserved; blue's changed hit coverage still requires human balance review.

The 156-check main suite and 14 new Force groups passed, along with relevant training, Encyclopedia, diagnostics, target-cache and core-exposure checks. The Force groups cover exact emitted budgets, real gear pairs, cadence, 30/60/120 Hz reflected paths, both collision segments, moving cores, shot expiry, guardian selection and drawing-state isolation. Staged browser QA exercised all 27 color/level/mount combinations with no captured errors or warnings; representative level-one patterns and banked shots were visually reviewed. Evidence: `artifacts/force-identity-v179-verification.json` and `artifacts/force-identity-v179-browser-review.json`. These checks do not establish human campaign balance, physical-controller feel, audio quality or target-device performance.

This is a local browser update. The friend ZIP was rehashed unchanged as v177; collect its diagnostics separately. Next: distinct ordinary-enemy roles through selected spawn replacements, followed by one alternative weapon archetype. Human review of the core-opening experiment remains open before campaign adoption.

## Previous checkpoint — v178, November 25, 2026

The core-feedback pass is implemented in local development. Individual damage remains visible in native emitter material across the 21 non-Bloodstar encounters, 36 phases and 136 inspected core draws. Sealed cores scorch and dim according to their own HP, while pressure, opening, exposed and destroyed states remain distinct inside existing source alpha. Bloodstar's approved palette, prepared limb destruction, palette-cache policy, health, normal opening windows, attacks and Story balance stay intact.

The **DEV LAB → PRECISION BREACH TEST / IRON BLOOM** study prototypes targeted exposure on the accessible forward beak in both phases. Four spaced quick hits or one full charged fighter hit prime a 0.32-second tell and an extra 1.8-second local opening, then 0.75 seconds of recovery. Other cores retain their normal windows. Force packets cannot steal charge priority; per-node collisions, moving-core sweeps, smoke clearance and cues use the same exposure state. The prototype is disabled in Story, unsupported encounters, Flight School and Art Inspector.

The existing 156-check main suite, 19 model checks, 12 native integration groups and seven material checks have passed during this work. Staged browser review rendered all 22 encounters across 38 phases, verified the independent beak warning/opening and the real Dev Lab entry, and captured no errors or warnings. These cover simulated/staged behavior and source pixels, not a complete human campaign or a judgment of the mechanic's feel. Final source hashes and limits are recorded in `artifacts/core-feedback-v178-browser-review.json` and the focused verification reports. The **v177 friend ZIP was rechecked and remains fixed**; continue collecting its build/combat diagnostics. v178 has no replacement package.

Next work, in order:

1. Review v178's native cues and Iron Bloom study locally while the friend continues normal v177 Story play. Decide whether targeted exposure feels clear and useful before adopting it in campaign encounters or extending it to other bosses.
2. Differentiate the existing Force colors from their first level, preserving meaningful strengths and trade-offs.
3. Add distinct ordinary-enemy roles by replacing some repeated spawns, rather than increasing projectile counts alone.
4. Prototype one new weapon archetype, such as a beam or explosive weapon, then measure its trade-offs with the existing build systems.

Human campaign balance, physical controller, audio, target-hardware performance and release-readiness gates remain open. Veteran Campaign, gear levels and elemental resistances remain deferred.

## Friend feedback follow-up — v177, November 25, 2026

The first v168 friend report identifies real comprehension and variety gaps. v177 implements the first clarity pass: a searchable 61-topic Encyclopedia; consistent Delta-charge wording and earlier guidance; current fighter statistics on recovery/perk screens; exact effect gains and losses when replacing a perk. Permanent equipment is explicitly distinguished from temporary run rewards. Gameplay balance is unchanged.

The expanded opt-in diagnostics export records applied builds, weapon use, actual HP removed versus attempted damage, armor/core/protected hits, first-damaging-hit and seen-to-clear timing, escapes, player damage, shields, blocks, Delta use, pickups, rewards and retries. It separates Dev Lab and mixed-build timing and marks unknown historical checkpoint equipment honestly. The frozen friend package is v177; keep earlier packages fixed. [Instructions and limits](FRIEND_PLAYTEST.md).

Steps recorded at the v177 checkpoint, in order:

1. Have the friend review the Encyclopedia and reward comparisons, then play normally with the expanded log enabled. Use the returned data plus their observations to identify slow targets and confusing choices; no balance conclusions can be recovered from the old performance-only log.
2. Improve native per-core damage/opening feedback and prototype targeted exposure on one later boss. Implemented in local v178 above; human review is still required before adopting the prototype across the roster. Preserve authored limb destruction, armor chip damage and accessible hit locations.
3. Differentiate existing Force colors from the first level and add distinct ordinary-enemy roles by replacing some existing spawns. More bullet counts alone do not supply variety.
4. Prototype one alternative weapon archetype with a trade-off, then measure it. Poison, elemental resistances, gear levels and Veteran Campaign remain deferred.

The broader hardware, controller, audio, save lifecycle and release-readiness gates below remain open.

## Updated roadmap — as of v167 (November 20, 2026)

All six original polish priorities (table below) are implemented. What remains is validation with real people and devices, then release readiness. Since the last roadmap: v160–v161 clarified gear rolls and owned builds; v162–v167 reduced part-break and effect costs, with bosses 3–10 now batching their first-use material readbacks (Bloodstar and minibosses are not batched); and the project is on GitHub.

**Performance work is paused after v167.** A boss part break now costs one slow frame (about 30–40 ms, roughly two dropped frames at 60 fps) the first time a part breaks in a fight. Most of what remains is unattributed and probably first-use GPU work. Removing it would mean pre-warming, which moves cost rather than removing it, and everything so far was measured on one machine. Resume only if Phase 1 shows stutter, starting with measurement and no behavior change. See [Performance evidence](PART_BREAK_PERFORMANCE.md#earlier-boss-readback-batching--v167).

### Phase 1: human feedback (needs you or friends; no code)

1. **Friend playtest of the v168 ZIP** (turn on the performance log and send the saved file). Ask for a fresh Story pilot, the intro without coaching, missions 1–3, the Garage, Menu/Load, and closing and reopening the EXE. Ask friends to report the mission or boss, kit and build, input device, screen size, and reproduction steps. See [Friend playtest](FRIEND_PLAYTEST.md).
2. **Your own Story playthrough** of early, middle and final missions using only earned gear. Note where it is too easy or too hard, how clear each boss is, and how quickly gear drops. See [Campaign playtesting](CAMPAIGN_PLAYTEST.md).
3. **Physical controller test:** menus, remapping, disconnects, and whether intro text shows the real bindings.
4. **Speaker and headphone listening:** the mix, the critical cues, and the music fade into boss music.
5. **Older-PC test:** watch boss part breaks for stutter (the real performance test), memory over 30+ minutes, and window resize and fullscreen.

### Phase 2: fixes from that feedback

- Fix blockers, save and load problems, and first-run confusion. **Save/load audit done in v169 and v170** (thousands of deliberately damaged saves; eight defects fixed, damaged saves now shown and clearable in Profiles, nine regression tests; see [SAVE_LOAD_AUDIT.md](SAVE_LOAD_AUDIT.md)). Real friend-reported blockers and first-run confusion are still to come from Phase 1.
- Tune difficulty only from human data, not before.
- Fix controller and audio issues. New sounds come with ready-to-use ElevenLabs and Suno prompts.
- Resume performance work only if Phase 1 shows stutter.
- A new friend build (v168) was cut on November 20, 2026 with everything since v159 and the performance log. Keep it fixed while feedback comes in; cut another only after fixes.

### Phase 3: release readiness (later)

- **Windows distribution:** the unsigned EXE will trigger SmartScreen and antivirus warnings; consider code signing, install and uninstall behavior, and Windows 10/11 with Edge or Chrome.
- **Rights check** on the supplied `Space Blaster.wav`, the menu art and any AI-generated audio (the One Ring Productions sting in `assets/studio/` is a Suno take; check Suno's terms for the owner's plan), before the repository goes public or the game goes to a store.
- **Spotify option (v171) must stay out of any sold build.** Spotify's Developer Policy restricts games and commercial use (see [SPOTIFY.md](SPOTIFY.md)); the default Windows build already leaves it out. Keep it that way for a store release.
- **Final art and audio review,** then store or platform requirements. A price around $5 has been discussed; there is no store-ready claim.

### Deferred until this roadmap is complete

Veteran Campaign, gear levels, elemental damage and resistances, and additional modes.

### Housekeeping, any time

- Commit and push documentation updates, including the v168 changes (the friend ZIP itself stays out of the repository).
- Decide whether the GitHub repository is public or private.
- README and performance-note links into `artifacts/` do not resolve on GitHub (that folder is not in the repository); relink them or include a few key reports.
- `git gc --prune=now` would reclaim about 3.7 GB of unreachable local objects.
- The friend ZIP can be attached to a GitHub Release (the file limit there is 2 GB).

## Original priorities

The original priorities remain in this order:

The **v168 Windows friend playtest** (with an opt-in performance log; the earlier v159 package stays frozen) is the next review checkpoint. [Friend playtest and next roadmap](FRIEND_PLAYTEST.md) records the handoff, remaining validation and feedback priorities. Development continues separately; keep the friend build fixed.

| Priority | Work | Status |
| --- | --- | --- |
| 1 | Short first flight; explain advanced systems when earned | Shipped: five essential intro drills, optional full Flight School, contextual guidance. |
| 2 | Clear build choices with useful comparisons and trade-offs | Shipped: optional item details, set progress, readable replacement costs, three-slot run perks and miniboss recovery. Random rolls and gear sets remain. |
| 3 | Combat visual hierarchy | Shipped in v147: scenery behind gameplay, stronger hostile-shot separation, visible fighter and smoke that yields around exposed cores. All ten environments reviewed in normal and Clear Combat views. |
| 4 | Distinct boss tactics and strategically useful part breaks | Shipped in v148: authored weapon supports across all 22 encounters; destroyed assemblies remove assigned salvos or lanes. Arrival hints and brief disable feedback explain the effect. |
| 5 | Encounter rhythm and measured difficulty | Implemented in v149; v153 begins the fairness follow-up with steadier Bloodstar exposure and first-support drought protection. Fresh-player campaign validation remains open. |
| 6 | Sound, controls, text size and fast retry | Implemented in v150: critical-cue priority, distinct armor/core feedback, Standard/Large UI text and explained checkpoint retry. Controller/remapping already shipped. Human audio audition and physical-controller validation remain open. |

## Completed pass: combat readability

- Keep the existing round blockable bullets and angular piercing shots recognizable by shape as well as color.
- Put scenery and cosmetic dressing beneath live hazards, actors and bullets. Keep HUD and encounter notices above gameplay.
- Preserve attached native boss materials, including animation registration and destroyed parts. Readability changes must not add floating weak-point markers or a ship charge circle.
- Thin decorative smoke around the fighter and exposed intact cores; keep damage smoke visible elsewhere, with its existing emission and attachment behavior.
- Preserve enemy health, shot timing, collisions, loot, gear and saved builds.
- Verify all ten environments, the full boss roster's moving core coordinates, normal/Clear Combat/Reduced Motion settings and isolated Art Inspector previews.

Automated checks establish ordering, geometry and compatibility. Human playtesting remains necessary to judge first-run understanding, overall difficulty and whether each boss teaches its intended response.

## Completed pass: boss tactical identities

Each encounter has a concise arrival hint and explicit support groups for its outer weapons. Paired side cannons stop their own salvo; other assemblies remove assigned packets from existing fans, rings, homing groups, walls or rain. Surviving shots keep their original trajectories and attack cadence. Shared assemblies wait for every support to break. Hydra's middle head controls its beam, including an already charging or active beam. Existing launched projectiles remain active.

See [Boss tactics](BOSS_TACTICS.md) for the roster and validation boundary.

The v154 fairness review corrects phase-finish contact ordering, ritual homing ownership, repeated guardian piercing hits and fast-core temporal misses. All 22 encounters and 38 phases are covered by guarded moving-core regressions. The current native poses, hit radii, health and attack budgets stay in place. A private Story-rules review now includes both secret bosses and direct ritual starts; see [Encounter review](ENCOUNTER_REVIEW.md). This does not close fresh-player fairness or real-device performance validation.

v155 extends interaction fairness into field flight: shot/Force destruction resolves before spent-debris contact, and delayed readiness help waits for an actual shield or full Delta meter. Native and browser cases verify both while preserving field clocks and progression. See [Field clarity](FIELD_CLARITY.md). Human campaign and device validation remain open.

v156 secures pending field gear on menu/restart/page exits and clarifies pause actions. Native session checks cover repeated Story/Rush/Replay, Garage, reload, capacity and reward ownership; a 14.5-minute simulated soak checks finite arrays and bounded effects/caches. Browser reload confirms equipment retention without checkpoint advancement. See [Session reliability](SESSION_RELIABILITY.md). These scripted/mock-render checks do not close human campaign, controller, listening or target-device performance validation.

## Current pass: encounter rhythm and difficulty evidence

v149 preserves Mission 1 and the fixed 48-second approach / 36-second post-elite field in every mission. Missions 2–10 now alternate attack groups, eight-second repositioning windows and a final test, followed by quieter boss approaches. Only new wave/hazard admission changes; existing dangers finish normally. Active groups arrive faster than the former continuous cadence. Absolute simulation clocks preserve pause, service, Garage and checkpoint behavior without missed-wave bursts.

Across 36 paired seeded field probes, live enemy occupancy fell 23% and hostile-shot occupancy fell 19.7%, while the largest observed enemy crest stayed close (43 before, 42 after). Every regroup tail was quieter than its preceding pressure. Eighty native boss/build snapshots compare empty Garage, focused Rare builds, mixed gear and a valid maximum-roll Exotic ceiling, with separate normal-hull and earned-perk cases. These establish bounded behavior, not human success rates.

See [Encounter pacing](ENCOUNTER_PACING.md) for timings, reproducible evidence and the fresh-player checklist. Priority 5's **human fairness validation remains open**. Veteran Campaign remains deferred.

v153 reviews all ten sectors' boss pressure and models pickup acquisition using native field budgets. Bloodstar's exposed-core movement now runs at half its ordinary pendulum rate while attack, opening and animation clocks keep running. Later formation leaders can supply a missing first missile from Mission 2 or first Bit from Mission 3, without extra upgrades, new counters or save fields. The strongest existing kit and gear budgets stay unchanged. The final boss remains a combined-pattern playtest target; the scripted pressure results do not justify a blanket nerf or damage increase. [Campaign playtesting](CAMPAIGN_PLAYTEST.md) gives exact fixture limits and the private Story-rules comparison page.

## Current pass: sound, text and retry

v150 routes routine fire, impacts, blocks and charge through a quieter detail bus. Hull hits, shield hits and part breaks briefly lower those details while keeping their own cues clear. Repeated minor contacts have bounded playback; armor chips and exposed-core hits have distinct short cues. The supplied intro and music-only boss transition remain intact. [Sound prompts](AUDIO_PROMPTS.md) records the user's standing preference: include ready-to-use ElevenLabs/Suno briefs with each sound pass. Six proposed effects are documented for audition; no external generation has been installed.

v151 installs the seven WAVs subsequently supplied by the user, with immediate synthesis fallback. Hit files lose their delayed lead-ins, the core break becomes one fracture/impact/decay event, and the favorite tiny clip confirms actual gear receipt. Native browser checks decode all seven samples and render a mix with zero clipped samples. Source masters remain intact. See [Sound assets](SOUND_ASSETS.md) for edits and playback checks; a speaker/headphone listening judgment remains open.

Flight Manual now offers Standard / Large text. Large enlarges UI copy and DOM HUD labels by 20% without enlarging the canvas or collision geometry. Responsive text declarations and newly mounted practice panels retain their authored relationships. Garage columns and compact screens remain scrollable. The independent browser preference also travels into isolated Flight School; accepted child changes are saved by the parent without touching pilot data.

The loss screen identifies the final hull-damaging source and gives one actionable response. A direct retry restores the recorded checkpoint build, perks, arsenal, hull and consumed guards. Story/Replay apex arrivals save the existing post-elite checkpoint at its completed field clock, allowing immediate boss retry. Failed-attempt loot stays banked. Attempt score and counters restart to avoid booking earlier stages into lifetime totals twice. Full campaign restart remains an explicit separate action. Session retry is scoped to its pilot, slot and run epoch; DEV data cannot replace a campaign checkpoint.

v152 connects the loss-screen Garage to that retry. **Apply & Retry Checkpoint** compiles equipped gear against a private checkpoint copy before committing it, preserving resources and consumed guards. **Back to Flight Report** keeps the original retry available. Controller navigation now follows visible controls, reveals deeper rows in the current gear column, restores binding-row focus after capture and repairs focus after modal and screen changes. Keyboard Escape returns from name fields without repeated presses toggling Pause. Native browser fixtures verify layout/focus behavior; simulated pad input verifies integration. Physical-controller play remains open.

Implementation of all six original priorities is now present. Remaining validation is **fresh-player difficulty/pickup pacing, listening on real speakers/headphones, physical-controller play and longer-session performance**. Do not treat automated graph/collision tests as those human outcomes or start Veteran Campaign before reviewing them.

Development v160 continues build clarity and reward correctness while the friend checkpoint stays frozen. New gear uses unbiased distinct-stat selection and uniform integer rolls; authored ranges and saved items remain intact. Perk cards/inspection now identify missing Bits, next-apex healing and ready/spent mission protection. Gear descriptions match existing Surge and Force handling behavior. [Build context review](BUILD_CONTEXT.md) records the distribution and lifecycle evidence. This does not close fresh-player difficulty validation.

Development v161 measures actual guaranteed rewards from 64 private campaigns and makes owned pair opportunities visible in the Garage without changing reward strength. It also fixes camera jitter behind frozen Pause/recovery/perk/loss screens. [Earned builds review](OWNED_BUILDS.md) records evidence and limits. Real combat with field-acquired kit and earned perks, human difficulty and measured target-device performance remain open.

Development v162 reduces the synchronous native fragment readback/scan workload by 72.167% across a real-browser 8,448-case comparison. The repeat preserves exact debris pixels, crop, placement and motion; full-canvas fallback protects unsupported paint. [Part-break performance](PART_BREAK_PERFORMANCE.md) includes the first-run discrepancy and complete follow-up evidence. Sustained target-device performance and the other human gates remain open.

Development v163 reuses six exact regular-enemy endpoint poses, removing about 66% of repeated offscreen atlas painting in mixed 32/64-enemy batches. All 1,776 native-art pixel cases and three atlas controls pass; continuous blends, firing tells, hit effects and combat rules retain their existing behavior. [Enemy-wave performance](ENEMY_WAVE_PERFORMANCE.md) records both timing runs and their limits. This reduces demonstrated rendering work without closing sustained target-device performance or the other human validation gates. The v159 friend package remains frozen.

Development v164 shares particle/debris drag calculations within each simulation step, preserving the existing motion, lifetime and seeded smoke-emission sequence. [Effects performance](EFFECTS_PERFORMANCE.md) records exact baseline comparisons and the removed arithmetic. This continues performance work without changing cosmetic budgets, gameplay or the frozen v159 package; target-device frame times remain an open validation gate.

Development v165 completes a staged continuous browser review of all 38 encounter phases, representative display settings, repeated effect bursts and cleanup. The review stays within effect/cache limits and drains transient arrays, while exposing first-use material readback stalls after armor breaks. Production only takes the exact-byte palette-loop improvement: fewer temporary arrays and zero-weight calculations, about 10% faster in the isolated CPU benchmark. Rendering-backend and mirror trials remain private because their art or timing evidence did not justify installation. [Performance follow-up](PART_BREAK_PERFORMANCE.md#sustained-browser-follow-up--v165) records the scope. The first-use hitch and sustained performance on other computers remain open; gameplay and the v159 friend package stay intact.

Development v166 addresses the first-use material readback stall found in v165 by batching a body paint's missing socket samples into one strip read, keeping each tile's raster identical to the original single sampler. Two earlier layouts were rejected after exact comparison exposed palette-input differences. The installed version leaves all 3,282 compared palette builds byte-identical and about halves first-visit post-break draw time in matched runs; the strict world-pixel matrix is exact in four of four runs with every 2D canvas CPU-backed, while default GPU-backed canvases show 1–3 single-byte, one-level differences in 1,342 rows that v165 also shows against its own repeat. [Performance evidence](PART_BREAK_PERFORMANCE.md#first-use-palette-readback-batching--v166) records the limits and a revert path. Human difficulty, controller, audio and target-device validation remain open.

Development v167 applies the same batching to the earlier main bosses after a ten-boss survey showed they still paid 3–4 separate readbacks per first paint. Palette data stays byte-identical, the strict pixel matrix is exact in five of five all-CPU runs, and total post-break palette-miss frame time falls 31–37% in matched runs, though the hitch is reduced rather than removed and about 15–20 ms of non-palette break-frame cost remains. [Performance evidence](PART_BREAK_PERFORMANCE.md#earlier-boss-readback-batching--v167). Human difficulty, controller, audio and target-device validation remain open.

## Build foundation boundary

The reward portion of the revised foundation is live. The broader gear/compiler/typed-damage proposal in [FOUNDATION_DESIGN.md](FOUNDATION_DESIGN.md) remains staged. It must preserve distinct rolled items, locks and recorded checkpoints when integrated. That proposal does not replace this polish roadmap or authorize additional progression systems.
