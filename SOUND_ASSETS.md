# Gameplay sound effects

[All effects and music prompts](AUDIO_PROMPTS.md) · [Sound Studio presets](AUDIO_PROMPTS.md#sound-studio-presets)

The [sample bank](sfx-samples.js) loads seven MP3s and twenty-six WAVs. The main game and Flight School share the bank.

| Event | Active file |
| --- | --- |
| Armor hit · Heavy Slate | armor-hit-heavy-slate.wav |
| Core or attached part breaks | core-break.wav |
| Core opens · Rotary Gate | core-open-rotary-gate.wav |
| Exposed core hit · Clear Quartz | core-hit-clear-quartz.wav |
| Delta activation · Depth Charge | delta-activation-depth-charge.wav |
| Force or Bit block | force-block-004.mp3 |
| Force Pod detaches · Deadbolt | pod-detach-deadbolt.wav |
| Force Pod recall · Deadbolt | pod-recall-deadbolt.wav |
| Force Pod locks onto the ship · Deadbolt | pod-attach-deadbolt.wav |
| Player loses hull | player-hull-damage-005.mp3 |
| Shield or guard absorbs damage | player-shield-hit-002.mp3 |
| Light enemy fire · Static Sting | enemy-shot-static-sting.wav |
| Heavy enemy fire · Leviathan | enemy-shot-heavy-leviathan.wav |
| Enemy hit · Carapace Crack | field-impact-carapace-crack.wav |
| Small enemy destroyed · Shell Burst | enemy-break-shell-burst.wav |
| Quick shot · Flux Pulse | primary-cannon-flux-pulse.wav |
| Hold the cannon trigger | cannon-charging-004.mp3 |
| Release at 24% charge or higher | charged-cannon-discharge-005.mp3 |
| Miniboss entrance · Red Alert | miniboss-entrance-red-alert.wav |
| Enemy laser sweep · Solar Lance | enemy-laser-sweep-solar-lance.wav |
| Bell Buoy pulse · Deep Current A (+2 dB) | bell-buoy-pulse-deep-current.wav |
| Stitchwing repair · Cure | stitchwing-repair-cure.wav |
| Peregrine launch · Twin Thunder (E) | peregrine-launch-twin-thunder.wav |
| Prism Beam · Gravity Well (F) | sustained-beam-gravity-well.wav |
| Beam overheat · Boiler Vent (F) | beam-overheat-boiler-vent.wav |
| Elite, Apex or epic boss destroyed | boss-destruction-004.mp3 |
| Small enemy dies, under its explosion · Small enemy pops | gore-small.mp3 |
| Medium enemy dies, under its explosion · Medium enemy bursts | gore-medium.mp3 |
| Elite or guardian dies, under its explosion · Big enemy torn open, guts brought forward | gore-large-002.mp3 |
| Boss dies, under its explosion · Boss blows apart, guts brought forward | gore-boss-002.mp3 |
| Now and then with a small or medium kill · Enemy’s last shriek | gore-shriek.mp3 |
| A bleeding part comes off an enemy or boss · Armor ripped off | gore-armor.mp3 |
| Story completion after the ending | last-signal-003.mp3 |
| Gear received | pickup-confirm.wav |
| Combat powerup · Bit Rush (D) | combat-powerup-bit-rush.wav |
| Recovery and upgrades · Level Up (D) | recovery-and-upgrades-level-up.wav |
| Skill or perk learned · Star Skill (B) | skill-or-perk-learned-star-skill.wav |
| Menu button | menu-button.wav |
| Game over · Continue (B) | game-over-continue.wav |

[Asset hashes](artifacts/final-sfx-assets.json) record the current selections. The six new MP3s match the files marked `(pick)` byte for byte. The earlier hull, shield and break takes remain on disk.

The cannon reaches full charge in 1.25 seconds by default. After decoding take 004, the game crossfades short sections of the four-second recording into a rise of that length and loops a steady portion until release. Charge upgrades and speed bonuses adjust the rate. Releasing below 24% plays Flux Pulse once for the whole volley. The ending uses the combined radio exchange on **Last Signal Sent**. Story Theater keeps the individual taps in time with the captions.

## Story Theater effects

Each story sound follows its shot. The files are in `assets/audio/story`, and [score.js](assets/story/score.js) lists the start times. The music under them is still played live.

| Sound | Cue | File |
| --- | --- | --- |
| Wind · Kite Station | `wind` | wind-kite-station.wav |
| Three taps · the question | `three` | three-taps-the-question.wav |
| Two taps · the reply | `two` | two-taps-the-reply.wav |
| Five taps · the greenhouse | `five` | five-taps-the-greenhouse.wav |
| Radio opens | `voice` | radio-opens.wav |
| Transmission cut | `cut` | transmission-cut.wav |
| Distant hull strain | `hull` | distant-hull-strain.wav |
| Emitter charge | `charge` | emitter-charge.wav |
| Launch bay evacuation | `alarm` | launch-bay-evacuation.wav |
| Engine burn | `burn` | engine-burn.wav |
| Water around the wreck | `water` | water-around-the-wreck.wav |
| Distress beacon | `beacon` | distress-beacon.wav |
| Final pulse | `pulse` | final-pulse.wav |
| Dawn air | `dawn` | dawn-air.wav |

The recordings load when Story Theater opens. A shot that ends before its sound does fades it over 150 ms. If a recording cannot load, the original synthesized effect plays instead.

## Story voices

Every spoken line is its own recording in `assets/audio/story/voices`, named after the line: `1-4.ogg` is line 4 of scene 1, `r-1.ogg` is a radio call and `b-1.ogg` is a line from the last boss fight. The other letters are `m` and `o` for lines in the missions, `c` for lines added to the films, and `e`, `k` and `s` for the six story levels. There are 209 lines, about 12 minutes and 6 MB in all.

| Character | ElevenLabs voice |
| --- | --- |
| Kira, the pilot | Kira |
| Mara, and the Conductor when it speaks through her | Jenna |
| Dr. Sen | Alexander |
| Coalition Flight Control | Jerry |

The ambassador and the flight computer each have their own voice too. The Conductor is Mara’s own acting, with a robot girl quietly saying the same words in step under her.

Speech follows the **SFX** slider. Music and effects step back while somebody talks. If a recording cannot load within three seconds, the caption plays on without it.

To rebuild the lines from the original recordings, run `node tools/build-story-voices.cjs 8899` and open `http://127.0.0.1:8899/`. [story-voice-cuts.json](tools/story-voice-cuts.json) lists where each line starts and ends. Lines with a `from` in [story-voice-assets.json](tools/story-voice-assets.json) were finished in `artifacts/story-voices` and are kept as they are.

## Compare effects

Run `python tools/build-sfx-audition.py` from the game folder and open `artifacts/Starfighter-Sound-Test.html` directly. To test the assets on [the local game server](README.md#start-the-game), open `/artifacts/installed-sfx-preview.html` on the same port as the game. Both previews use the game’s sound code without opening a pilot save.

- **Armor hit** plays Heavy Slate, the 175 ms stereo mix of stone contact, a low thud and a short steel ring. Try the sealed target in Flight School lesson 8.
- **Delta** plays Depth Charge, the 1.54 s stereo blast from round 2, option D. Press **Q** at 100% DOSE in Flight School lesson 7. Routine effects get quieter for the first 320 ms. Boss transitions keep their synthesized sound, which also serves as Delta’s fallback.
- **Core opens · Rotary Gate** plays the short 398 ms stereo mix of take I as the core becomes vulnerable. The metallic slide can overlap the first crystal tap.
- **Core hit** plays Clear Quartz, the 185 ms stereo crystal tap from take A, when the exposed core survives damage. In Flight School lesson 8, wait for the target to open before firing.
- **Core break** plays the original `core-break.wav` through the main channel when the part breaks. Other routine sounds briefly get quieter. Both break methods use this same recording.
- **Light enemy fire · Static Sting** plays the 92 ms stereo mix of take A. Light shots need 110 ms since the last enemy shot.
- **Heavy enemy fire · Leviathan** plays the 228 ms stereo mix of take C. Heavy shots need 75 ms since the last enemy shot, so up to four tails can overlap.
- **Enemy hit · Carapace Crack** plays the 74 ms stereo mix of take A when a shot hits a regular enemy or clears a Bell Buoy. Hits are spaced at least 45 ms apart.
- **Small enemy destroyed · Shell Burst** plays the 212 ms stereo mix of take A for small enemy kills and loose shards. A killing shot triggers it alongside Carapace Crack. Breaks are spaced at least 55 ms apart.
- **Miniboss entrance · Red Alert** plays the two rising siren calls of take G once per arrival. The 1.44 s stereo clip also plays in Flight School lesson 8. Apex and epic boss arrivals keep their music cues.
- **Enemy laser sweep · Solar Lance** plays the 600 ms stereo mix of take D once when Razorgill fires the Refraction Lance or Sunfang fires its phase-two beam. Disabling Sunfang’s emitter during the warning cancels the shot and its sound.
- **Bell Buoy pulse · Deep Current A** plays once when the expanding ring starts 0.9 seconds after release. Clearing the mine first cancels the pulse. The 280 ms stereo master keeps its original four layers. The game applies +2 dB to the original 0.153 playback gain.
- **Gravity Well** plays once per firing cycle in **Dev Lab → Weapon Bench → Test Prism Beam**. The 2.4-second stereo sound uses a gain of 0.204. Releasing Fire early fades the beam over 18 ms. Holding through the cooldown starts a new recording when the weapon can fire again.
- **Boiler Vent** plays once when the beam reaches its heat limit. The 0.88-second stereo hiss uses a gain of 0.13. An early release skips it.
- **Twin Thunder** plays once when you start a run or a flight test. Advancing to the next level skips the launch sound. Take E layers two staggered engines, low rumble, exhaust crackle and hot air in a 2.44-second stereo mix at a playback gain of 0.138.
- **Stitchwing Cure** plays once when the Mission 7 healer finishes its 1.1-second cast. Interrupting the cast cancels the sound. The 660 ms stereo mix layers soft air, a warm chord, a crystal harp and a fading shimmer at a playback gain of 0.14.
- **Combat powerup · Bit Rush** plays take D when you collect a missile, Defense Bit, shield, Force crystal or cannon upgrade, and when you win a ritual. The 312 ms stereo mix climbs five quick notes into a short echo at a playback gain of 0.13. Gear keeps its own confirmation.
- **Recovery and upgrades · Level Up** plays take D when the repair, upgrade and perk screens open and when you choose an upgrade. The 640 ms stereo mix climbs three arcade notes into a held chord at a playback gain of 0.119.
- **Skill or perk learned · Star Skill** plays take B when you choose a perk or unlock a skill. The 480 ms stereo mix follows one short note with a quick arcade twinkle at a playback gain of 0.121.
- **Menu button** plays a soft key press each time you press a button with a mouse, touch, keyboard or controller. The 62 ms stereo mix plays at a gain of 0.088. A press made before the sounds finish loading plays the original beep.
- **Game over · Continue** plays take B when your ship is destroyed. The 1.2 s stereo mix steps down four arcade notes into a low minor chord at a playback gain of 0.145. Other effects get quieter for the first 750 ms.
- **Victory** has no sound of its own. The boss destruction sound marks the win. A finished Story run still ends with the radio exchange.
- **Primary cannon · Flux Pulse** plays take C, a 146 ms stereo pulse. Tap Fire in Flight School lesson 2 to try it.
- **Charge and fire** demonstrates a full charge, a short hold and a charged shot. In the game, use Flight School lesson 2 to control the timing yourself.
- **Combat mix** plays a 19-second stereo sequence at the game defaults of 30% music and 82% effects. Choose **Galaxy Groove**, **Deep Space 808**, **Galactic House** or **Effects only** under **Soundtrack**. Each choice reuses the same combat sounds. **Download WAV** saves the selected mix.
- **Force Pod · Deadbolt** plays the detach and return sounds. The hiss lasts 320 ms on release and 205 ms on return. In play, the locking click follows contact with the ship.
- Open **Timing and sound check** for the cue list and render details. Listen for Twin Thunder at the start, Bit Rush at 0.62 s, Heavy Slate at 1.0 s, Rotary Gate at 1.50 s, Clear Quartz at 1.8 s, Deadbolt at 2.35 s and 3.60 s, Static Sting and Carapace Crack starting at 2.80 s, Gravity Well from 3.75 to 6.15 s, Boiler Vent at 6.15 s, Stitchwing Cure at 6.18 s, three Flux Pulse shots starting at 6.90 s with hits 110 ms later, Shell Burst on the last hit at 7.33 s, Red Alert at 9.76 s, Solar Lance at 11.34 s, Leviathan at 11.76 s and 12.02 s, Delta at 12.3 s, Deep Current at 13.94 s, Level Up at 15.30 s, Menu button at 18.10 s, Star Skill at 18.40 s and Continue at 19.30 s. Expect 115 sampled cues, zero fallbacks and zero clipped samples.
- The original clip players bypass the game mix and include earlier hull, shield and core hits.

Run `node tools/verify-sfx-samples.cjs` and `node tools/verify-sampled-sfx-integration.cjs` to check caching, file hashes, gameplay triggers and fallback. These tests use a simulated decoder. Use the browser preview to confirm decoding and listen to the mix.

## Music

The game shuffles three separate lists. Every song in a list plays once before any song repeats. The title screen uses `music/menu-intro.mp3`.

| List | Songs | Files |
| --- | ---: | --- |
| Levels | 23 | `music/level1.mp3` to `level10.mp3`, `level11.ogg` to `level16.ogg`, `galaxy-groove.ogg`, `starfighter-chase-1.ogg` to `starfighter-chase-3.ogg` and `hyperspace-dash-1.ogg` to `hyperspace-dash-3.ogg` |
| Bosses | 14 | `music/bosses/`: `boss1.mp3`, `boss3.mp3`, `boss4.mp3`, `boss11.mp3` to `boss14.mp3`, `boss15.ogg` to `boss19.ogg`, `deep-space-808.ogg` and `galactic-house.ogg` |
| Secret bosses | 6 | `music/epic/`: `epic1.mp3`, `epic2.mp3`, `epic4.mp3` to `epic6.mp3` and `epic7.ogg` |

`epic3.mp3` was the same recording as `epic1.mp3`, so it was deleted. The other songs keep their numbers.

### Songs added on January 1, 2027

| Supplied file | Game file | Length | Volume change |
| --- | --- | ---: | ---: |
| Starfighter Chase.wav | music/starfighter-chase-1.ogg | 1:32 | +1.8 dB |
| Starfighter Chase (1).wav | music/starfighter-chase-2.ogg | 1:23 | +1.3 dB |
| Starfighter Chase (2).wav | music/starfighter-chase-3.ogg | 1:36 | +1.5 dB |
| Hyperspace Dash.wav | music/hyperspace-dash-1.ogg | 2:20 | +1.5 dB |
| Hyperspace Dash (1).wav | music/hyperspace-dash-2.ogg | 1:06 | +1.9 dB |
| Hyperspace Dash (2).wav | music/hyperspace-dash-3.ogg | 1:22 | +1.8 dB |

### Songs added on December 24, 2026

| Supplied file | Game file | Length | Volume change |
| --- | --- | ---: | ---: |
| level.wav | music/level11.ogg | 1:31 | +1.9 dB |
| level2.wav | music/level12.ogg | 1:25 | +1.3 dB |
| level3.wav | music/level13.ogg | 1:30 | +1.4 dB |
| level4.wav | music/level14.ogg | 1:47 | +1.3 dB |
| level5.wav | music/level15.ogg | 1:04 | +1.6 dB |
| level6.wav | music/level16.ogg | 1:19 | +1.6 dB |
| boss.wav | music/bosses/boss15.ogg | 1:51 | +2.1 dB |
| boss2.wav | music/bosses/boss16.ogg | 1:30 | +2.4 dB |
| boss3.wav | music/bosses/boss17.ogg | 1:02 | +2.1 dB |
| boss4.wav | music/bosses/boss18.ogg | 1:10 | +2.1 dB |
| boss5.wav | music/bosses/boss19.ogg | 1:57 | +1.8 dB |
| epic boss.wav | music/epic/epic7.ogg | 1:59 | +1.8 dB |

- Each song keeps its full length, its stereo sound and its own mix. The only change is one steady volume change, so it is as loud as the older songs in its list.
- Loudness targets: −13.6 LUFS for levels, −13.3 for bosses and −12.9 for secret bosses. These are the middle values of the older songs. No new file peaks above −1.7 dB.
- The game files are stereo Ogg Opus at about 130 kbps. The WAV originals sit beside them with the same names. They are not in the repository. The Windows build skips every WAV in `music/`, because the game never plays them.
- Every new song has an ending, with up to 0.9 seconds of near silence. A song that is still playing when it ends starts again from the beginning.

To add more songs, place the WAV in its folder under a free name, list it in [music-songs.json](tools/music-songs.json), run `node tools/build-music.cjs` and open the printed page. Then add the name to its shuffle list in [game.js](game.js). `node tools/build-music.cjs --measure` reports the loudness of every song.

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

Core, armor and block playback retain their existing cooldowns. Foreground hull, shield and part-break cues still reduce routine details briefly. Each sample has a fixed overlap limit; muting stops active sampled voices, and hidden pages cannot start new ones. Sample gains are staged separately from source normalization, before the shared limiter. The primary cannon and charged shot have separate recordings. The charge loop, intro music and boss transition keep their existing levels.

The original builder is `python tools/build-game-sfx.py`. It writes its local measurement report to `artifacts/game-sfx-assets-v151.json`.

</details>
