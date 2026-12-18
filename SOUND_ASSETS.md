# Gameplay sound effects

[All effects and music prompts](AUDIO_PROMPTS.md) · [Sound Studio presets](AUDIO_PROMPTS.md#sound-studio-presets)

The [sample bank](sfx-samples.js) loads seven MP3s and eight WAVs. The main game and Flight School share the bank.

| Event | Active file |
| --- | --- |
| Armor hit · Heavy Slate | armor-hit-heavy-slate.wav |
| Core or attached part breaks | core-break.wav |
| Exposed core hit · Clear Quartz | core-hit-clear-quartz.wav |
| Delta activation · Depth Charge | delta-activation-depth-charge.wav |
| Force or Bit block | force-block-004.mp3 |
| Force Pod detaches · Deadbolt | pod-detach-deadbolt.wav |
| Force Pod recall · Deadbolt | pod-recall-deadbolt.wav |
| Force Pod locks onto the ship · Deadbolt | pod-attach-deadbolt.wav |
| Player loses hull | player-hull-damage-005.mp3 |
| Shield or guard absorbs damage | player-shield-hit-002.mp3 |
| Hold the cannon trigger | cannon-charging-004.mp3 |
| Release at 24% charge or higher | charged-cannon-discharge-005.mp3 |
| Elite, Apex or epic boss destroyed | boss-destruction-004.mp3 |
| Story completion after the ending | last-signal-003.mp3 |
| Gear received | pickup-confirm.wav |

[Asset hashes](artifacts/final-sfx-assets.json) record the current selections. The six new MP3s match the files marked `(pick)` byte for byte. The earlier hull, shield and break takes remain on disk.

The cannon reaches full charge in 1.25 seconds by default. After decoding take 004, the game crossfades short sections of the four-second recording into a rise of that length and loops a steady portion until release. Charge upgrades and speed bonuses adjust the rate. Taps keep the standard shot. The ending uses the combined radio exchange on **Last Signal Sent**. Story Theater keeps the individual taps in time with the captions.

## Compare effects

Run `python tools/build-sfx-audition.py` from the game folder and open `artifacts/Starfighter-Sound-Test.html` directly. To test the assets on [the local game server](README.md#start-the-game), open `/artifacts/installed-sfx-preview.html` on the same port as the game. Both previews use the game’s sound code without opening a pilot save.

- **Armor hit** plays Heavy Slate, the 175 ms stereo mix of stone contact, a low thud and a short steel ring. Try the sealed target in Flight School lesson 8.
- **Delta** plays Depth Charge, the 1.54 s stereo blast from round 2, option D. Press **Q** at 100% DOSE in Flight School lesson 7. Routine effects get quieter for the first 320 ms. Boss transitions keep their synthesized sound, which also serves as Delta’s fallback.
- **Core hit** plays Clear Quartz, the 185 ms stereo crystal tap from take A, when the exposed core survives damage. In Flight School lesson 8, wait for the target to open before firing.
- **Core break** plays the original `core-break.wav` through the main channel when the part breaks. Other routine sounds briefly get quieter. Both break methods use this same recording.
- **Charge and fire** demonstrates a full charge, a short hold and a charged shot. In the game, use Flight School lesson 2 to control the timing yourself.
- **Combat mix** plays a 17-second stereo sequence at the game defaults of 30% music and 82% effects. Choose **Galaxy Groove**, **Deep Space 808**, **Galactic House** or **Effects only** under **Soundtrack**. Each choice reuses the same combat sounds. **Download WAV** saves the selected mix.
- **Force Pod · Deadbolt** plays the detach and return sounds. The hiss lasts 320 ms on release and 205 ms on return. In play, the locking click follows contact with the ship.
- Open **Timing and sound check** for the cue list and render details. Listen for Heavy Slate at 1.0 s, Clear Quartz at 1.8 s, Deadbolt at 2.35 s and 3.60 s, and Delta at 10.3 s. Expect 24 sampled cues, zero fallbacks and zero clipped samples.
- The original clip players bypass the game mix and include earlier hull, shield and core hits.

Run `node tools/verify-sfx-samples.cjs` and `node tools/verify-sampled-sfx-integration.cjs` to check caching, file hashes, gameplay triggers and fallback. These tests use a simulated decoder. Use the browser preview to confirm decoding and listen to the mix.

## Earlier WAV preparation

The following v151 notes describe the original set. The game currently uses the core break and gear confirmation from this set. Rebuilding the WAVs leaves the MP3s intact.

<details>
<summary>Original edits and measurements</summary>

The v151 build used seven prepared WAVs. Downloads are unchanged; matching source masters are retained under `assets/audio/source/`. Playback uses prepared 48 kHz mono PCM16 WAVs under `assets/audio/sfx/`, with the existing SFX volume, mute and mix buses. No new sound generation was needed.

| Supplied file | Game event | Prepared length |
| --- | --- | ---: |
| exposed core hit.wav | Positive, nonlethal exposed-core damage | 0.214 s |
| armor hit.wav | A successful armor-chip transaction | 0.193 s |
| force bit block.wav | Force Pod or Defense Bit intercepts pink fire | 0.220 s |
| shield hit.wav | Shield/guard prevents hull damage | 0.281 s |
| hull hit.wav | Hull damage, including epic damage mechanics | 0.250 s |
| core weapon break.wav | A core or attached weapon assembly breaks | 0.589 s |
| A_tiny,_satisfying_J-1794956770209.wav | Actual gear receipt through `collectGear` | 0.094 s |

The favorite tiny sound is a gear confirmation, including field, elite and apex gear. It does not play on every shot, menu click or surplus combat pickup. Its original tonal character is retained; the long near-silent remainder is removed. Other supplied effects retain their source character without pitch shifting.

## Core break edit

The supplied two-second recording contains an initial decay, a long quiet valley, then a second louder cluster that ends abruptly. The live edit makes one event:

1. Use source 1.184–1.245 s for the immediate metal/crystal fracture.
2. Bring source 1.784–1.858 s forward for the low impact, at 0.85 gain.
3. Use source 0.130–0.620 s for the natural fading body, at 0.85 gain.
4. Join those pieces with 12 ms and 24 ms equal-power crossfades, then a 1 ms entrance and 55 ms exit fade.

This removes the long gap and abrupt loud ending. The strongest bass lands near the opening fracture instead of much later. The edited event ends cleanly at 0.589 seconds.

Other hit masters had their main attacks around 0.35 seconds into the file. Their silent lead-ins are removed; measured prepared attack onset is 2–8 ms. Shield uses the first impact/swell, omitting a separate later swell. All prepared clips have zero-valued endpoints, a peak of 0.8 before in-game gain, and no clipped samples. These are waveform measurements, not a claim that a speaker/headphone listening review has been completed.

## Runtime behavior

`sfx-samples.js` prefetches encoded bytes without opening an audio device. The game creates its usual gesture-authorized AudioContext; the bank then decodes each asset once for that context. A ready sample replaces its procedural cue. If loading, decoding or source creation fails, the original synthesis plays immediately. Missed samples are never queued for later replay.

Core, armor and block playback retain their existing cooldowns. Foreground hull, shield and part-break cues still reduce routine details briefly. Each sample has a fixed overlap limit; muting stops active sampled voices, and hidden pages cannot start new ones. Sample gains are staged separately from source normalization, before the shared limiter. Shots, charging, supplied intro music and the music-only boss transition retain their previous sound designs.

The original builder is `python tools/build-game-sfx.py`. It writes its local measurement report to `artifacts/game-sfx-assets-v151.json`.

</details>
