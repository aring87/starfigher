# Final gameplay sound effects

[All effects and music prompts](AUDIO_PROMPTS.md) · [Sound Studio presets](AUDIO_PROMPTS.md#sound-studio-presets)

The [sample bank](sfx-samples.js) plays the six selected MP3s from Starfighter Sound Studio and the earlier gear confirmation. The same files serve both the main game and Flight School.

| Event | Final file |
| --- | --- |
| Armor hit | armor-hit-009.mp3 |
| Core break | core-break-004.mp3 |
| Core hit | core-hit-004.mp3 |
| Force block | force-block-004.mp3 |
| Hull hit | hull-hit-004.mp3 |
| Shield hit | shield-hit-003.mp3 |
| Gear received | pickup-confirm.wav |

[Final asset hashes](artifacts/final-sfx-assets.json) record the installed selections. The six MP3s are copied byte for byte, with no trimming, normalization or pitch changes. Web Audio decodes them through the existing sample bank, retaining volume, mute, cooldowns, voice limits and procedural fallback. Both game entry pages use this bank.

## Compare effects

Run `python tools/build-sfx-audition.py` from the game folder. With [the local game server](README.md#start-the-game) running, open `/artifacts/installed-sfx-preview.html` on the same port as the game. The preview uses the game’s sound code without opening a pilot save.

- **Core hit** plays `core-hit-004.mp3` through the quieter effects channel when the exposed core survives damage.
- **Core break** plays `core-break-004.mp3` through the main channel when the part breaks. Other routine sounds briefly get quieter. Both break methods use this same recording.
- The original clip players bypass the game mix. **Render 8.5 seconds** checks a combat sequence. Expect 16 sampled cues, zero fallbacks and zero clipped samples.

Run `node tools/verify-sfx-samples.cjs` and `node tools/verify-sampled-sfx-integration.cjs` to check caching, file hashes, gameplay triggers and fallback. These tests use a simulated decoder. Use the browser preview to confirm decoding and listen to the mix.

## Earlier WAV preparation

The following v151 notes describe the previous set. Only the gear confirmation WAV is still selected. Rebuilding the old WAVs does not replace the six MP3s.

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
