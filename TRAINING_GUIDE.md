# Flight School

Story **New Game → Fly First Flight** launches a continuous supply run to the Garage. Range control introduces each mechanic alongside a pickup, incoming shot or target. The ship, music, equipment and meters carry through to the hangar. Completing the current instruction brings up the next transmission immediately. The radio bar tracks completed sections. A missed action advances after a short stretch of active flight. Pause holds the transmission for reading. On approach, tap fire to dock or open the weapon guide before landing.

The route starts with steering and cannon fire. A red crystal introduces the Force Pod, followed by pink-shot interception, rear fire, blue ricochets and yellow guidance. A missile rack, Bit, shield and trial Arc Splitter arrive before the Delta range. A gear crate demonstrates DOSE gain, then the range tops up the meter so every pilot can try Delta. An armored target demonstrates timed and pilot-triggered openings before the Garage. The radio’s Field guide opens the reference for the current topic. Its Weapon guide groups all five Story gun traits.

The [current game](http://127.0.0.1:8765/) teaches permanent rolled Garage gear, miniboss recovery and the small run-perk track. New campaigns use `streamlined-v1`: up to three unique active perks from six, with replacement or keep-current-build choices after nonfinal apexes. Classic loaded checkpoints retain their earlier Module/Doctrine rules.

The radio displays the active keyboard or controller binding. The optional drills also list alternate bindings and individual movement directions. Changing a binding updates the current prompt in place. Practice uses its own pilot and equipment. The child can share control preferences with its parent through a source-checked, same-origin message.

The main-menu **Flight School** opens the eleven optional lessons below. A pilot can replay, retry or skip these drills. Completing their objectives earns Flight School graduation.

Every new Story run offers First Flight or Skip Intro. Arriving at the end of First Flight opens the actual Garage. Four concise steps highlight permanent slots, item effects/random rolls/equipping, set and named-pair synergies, and inventory protection/dismantling. A reading example is shown only when there is no owned gear; it is never added to inventory. Finish, Skip Guide, Back or Escape returns to the exact pending briefing, where **Depart** starts Story after the ordinary checkpoint confirmation. Aborted practice and the optional full school keep their existing return paths. Short-intro completion (`introComplete`) and full-school completion (`trainingComplete`) are separate. The simulator owns temporary storage, rewards and equipment; parent checkpoints and equipment remain outside it.

## Lessons

| Lesson ID | Practice evidence |
| --- | --- |
| `move` | Travel 80 pixels, including 30 while using precision flight |
| `fire` | Release a quick shot, then a charge of at least 70% |
| `force` | Collect a red Force crystal |
| `mount` | Deploy, block a pink shot, dock at the rear, then dock at the front |
| `spectrum` | Collect blue, fire blue, collect yellow, then fire yellow |
| `support` | Collect and fire missiles, collect a Bit and block a shot, collect a shield and absorb a hit |
| `delta` | Fill the practice meter from 80% and activate Delta |
| `cores` | Hit armor, then an exposed core |
| `salvage` | Collect a practice Asterprint |
| `synergy` | Select Siege Coil and Capacitor Plating to assemble Charged Bastion |
| `progression` | Route permanent equipment to Garage, miniboss rewards to recovery, and nonfinal apex rewards to run perks |

The workshop uses real equipped-slot requirements from `game.js`: the Siege Coil weapon intrinsic plus the Capacitor Plating armor intrinsic activate **Charged Bastion**, adding 6% charged fighter-shot damage while a shield remains. Selecting a different real intrinsic demonstrates why power or rarity alone cannot activate that pair. These cards only change the local workbench.

The reward lesson distinguishes a one-time recovery service from a run perk. Miniboss recovery offers repair one hull, one shield up to four, or up to 12% DOSE up to 100%; it can be skipped. Apex perks occupy at most three slots, with no ranks or prerequisites. The six are Precision Relay, Core Surge, Bit Reclaimer, Second Chance, Field Nanites and Delta Reserve; the [Player Guide](PLAYER_GUIDE.md) lists their exact effects. Random gear affixes, Signal Power calibration, current two-/four-piece sets and intrinsic pairs stay in the live game. The full foundation workbench and elemental combat remain separate future work.

## Controller bridge

`training.js` injects its own scoped CSS and exports `window.StarfighterTraining`. It does not access storage or modify game objects.

```js
const school = StarfighterTraining.create({
  root: gameShell,
  begin: () => beginPractice(),
  setupLesson: id => preparePracticeScene(id),
  enterFlightCue: cue => sendRangeSuppliesAndTargets(cue),
  flightBinding: action => displayBinding(action),
  drawFlightPreview: (canvas, cue) => drawRadioArt(canvas, cue),
  openFlightGuide: id => openTopicReference(id),
  finish: result => returnFromPractice(result),
  pauseToggle: () => togglePracticePause(),
  isPaused: () => practiceIsPaused(),
  isPractice: () => practiceSceneIsActive(),
});

school.start({course: 'intro', continueStory: false}); // Start the continuous First Flight route.
// Omit course, or use course: 'full', for all eleven optional lessons.
school.note(type, payload);
school.tick(dt, state);
school.close();                   // Remove UI silently; no finish callback.
school.retry();                   // Restart First Flight or retry the current optional drill.
```

`active` reports whether the controller shows the offer or school. `lessonId` identifies the current practice lesson, or is `null` outside practice. `StarfighterTraining.lessonIds` contains the stable eleven full-course IDs; `introLessonIds` contains the ordered First Flight transmission IDs. The controller exposes its selected `course`.

The parent owns the Story intro choice and iframe lifecycle; it never creates a lesson controller. Only the private practice document creates this module. A refused `begin` or false `isPractice` gate leaves no lesson UI, and leaving practice closes it. Pause → Restart invokes `retry`; Pause → Main Menu exits practice. The legacy `school.offer({onTrain, onSkip})` interface remains available to callers, but the shipping parent uses its own briefing choice to avoid a second offer at departure.

Supported gameplay notes are `shot({charge,color})`, `pickup({type,color})`, `podBlock`, `bitBlock`, `shieldHit`, `delta`, `armorHit`, `weakHit`, and `gear`. Relevant pickup types are `crystal`, `missile`, `bit`, `shield`, and `gear`. Notes must come from successful gameplay actions, not attempted button presses.

The state snapshot supplies `x`, `y`, `precision` (or `focus`), `podMode`, `dockSide`, `dose`, and optionally `paused`. Nested `pod.mode` / `pod.dockSide` are accepted too. Paused evidence is ignored. The module owns the workshop and reward-routing interactions.

During First Flight the radio sits above the playfield and HUD in both portrait and landscape. In the optional school, lesson cards occupy the right 32% of the flight area below the HUD. Keep practice objects in the left two-thirds. The workshop and final reward exercise use a wider centered card. Ensure each gameplay scene replenishes missed pickups and useful practice shots until the pilot completes or skips it.

## First-earned guidance

`onboarding.js` exports `StarfighterOnboarding.create({root,getScope,getSeen,remember,isAllowed,getAnchor})`. The game supplies profile persistence, Story/context gating and decision-screen anchors. The controller owns only presentation; it never reads storage or changes combat.

`show(id)` queues an unseen catalogue hint. `tick(dt)` advances visible time, `dismiss()` acknowledges a visible note, `close()` clears pending UI, and `dispose()` removes the controller. `activeId` and `queuedIds` expose presentation state. The original persisted IDs include missile, bit, shield, delta, gear, module, doctrine and synergy; classic decision guidance stays compatible with older pilot records. New recovery/perk screens explain their own exact effects.

Floating Story notes wait until a safe field interval and last nine visible seconds or until acknowledged. Decision notes mount in normal flow and remain until acknowledged or committed, so timed collapse cannot move a choice beneath the pointer. Gear waits for the Garage; synergy waits for a real equipped pair. One hint appears at a time. Pause/help/training hide and freeze notes, and changing profile scopes clears old queues. Learned IDs are normalized and saved in `progress.onboardingSeen`; full-school graduates already know the advanced guidance.

## Verification

- `node tools/verify-training.cjs`: full and intro routes, evidence gates, replay, pause/retry, skip safety, completion and cleanup.
- `node tools/verify-training-integration.cjs`: continuous flight, automatic supply collection, both firing directions, a real Delta discharge, practice core damage, passive arrival, URL validation and parent save isolation.
- `node tools/verify-onboarding.cjs`: bounded queues, visible dwell, decision anchors, pause, scope isolation and cleanup.
- `node tools/verify-onboarding-integration.cjs`: pickup/threshold hooks, boss/pause gates, classic decision commits, Garage pairs, per-pilot persistence and developer/Rush exclusions.
- `node tools/verify-streamlined-integration.cjs`: the live recovery/perk route, checkpoint continuity and the new-run ruleset boundary.

Browser review should fly the supply route, spend Delta, visit the Garage and return to the briefing, access optional advanced lessons, assemble a real equipment pair and inspect recovery/perk instructions. Also check pickup-tip pause/resume and classic decision guidance when loading an older checkpoint. Private review pilots must not import or change the real pilot's equipment or checkpoint.
