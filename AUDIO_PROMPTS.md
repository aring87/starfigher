# Starfighter audio prompts

**[14 earlier effect prompts](#original-effects) · [3 earlier music prompts](#original-music) · [6 Sound Studio presets](#sound-studio-presets)**

Copy one block at a time. Each prompt stands on its own. The 92 entries include alternatives for the same events. You can play the game with the audio already installed.

- **ElevenLabs** · 56 effects prompts. All fit the local Sound Studio limit of 450 characters, including punctuation and spaces. Sound Studio 4.0 includes all 56 effect prompts. The six presets from version 3.1 are preserved below. Treat the timings as editing targets.
- **Suno** · 36 instrumental prompts. The three earlier ideas are preserved below. The remaining music briefs are new suggestions for the current track list and story. The exact generation text for the existing recordings was unavailable.
- **Where to start** · For a new set, try the primary cannon, charged shot and Force Pod recall. For a clearer contrast between hits, keep the armor tap dull, let the exposed core chirp upward, and save the low falling fracture for a break. The pilot and Mara share a musical idea throughout the story. Three notes ask a question and two answer.

| More effects | Music |
| --- | --- |
| [Flight and combat](#flight-and-combat) | [Studio and title](#studio-and-title) |
| [Pickups and menus](#pickups-and-menus) | [Sector music](#sector-music) |
| [Story Theater effects](#story-theater-effects) | [Apex music](#apex-music) |
| [Installed sounds and playback](SOUND_ASSETS.md) | [Epic music](#epic-music) |
| [Earlier short variants](AUDIO_PROMPTS_SHORT.md) | [Story Theater music](#story-theater-music) |

**How the game uses audio.** Thirty-three recorded effects play through the [sample bank](sfx-samples.js). The [game](game.js) synthesizes the remaining gameplay cues, including the 24% charge cue and automatic evade. Installing recordings for those cues needs a code change. Missiles and Force laser colors have no separate firing samples. The menu, sectors, bosses and epic encounters use 29 music files. The studio logo and Story Theater are separate. Titles, instruments and tempos in the new briefs are creative suggestions.

## Original effects

These 14 earlier prompts include the new cannon, player damage, boss destruction and final radio recordings. The six earlier Sound Studio presets are below.

### Primary cannon

**ElevenLabs · 0.12–0.18 s** · Installed as **Flux Pulse** (take C). The 146 ms stereo mix uses a short attack, a low pulse and a descending tone.

```text
One isolated compact starfighter cannon shot. An immediate precise electromagnetic snap, a tight mechanical punch and a brief descending plasma hiss. Powerful through texture rather than booming bass. Smooth treble, dry close perspective, centered attack and very short decay. Designed for comfortable rapid repetition. No firing burst, impact, shell casing, echo, music or voice.
```

### Cannon charging

**ElevenLabs · 3–5 s source** · Installed · `cannon-charging-004.mp3` rises with the charge meter and sustains until release.

```text
A compact starfighter electromagnetic cannon charging. Begin with a restrained low electrical vibration, steadily tightening into a dense focused harmonic whine with fine mechanical tension. Increasing stored energy, controlled and precise. Smooth continuous rise with no rhythmic pulses or sudden jumps. Isolated dry sound. End under tension without firing. No music, voice, alarm or explosion.
```

### Full charge ready

**Archived prompt · 0.15–0.25 s** · The existing cue marks the first usable charged shot at 24%. The steady charge sound signals full power. No extra tone is planned.

```text
One short confirmation that a starfighter cannon has reached full charge. A tiny magnetic latch click followed by a clear two-tone electrical glint, confidently settling into readiness. Precise, restrained and instantly recognizable beneath combat. Smooth high frequencies and minimal bass. Immediate onset, dry short decay. No alarm, melody, voice, music or weapon discharge.
```

### Charged cannon discharge

**ElevenLabs · 0.5–0.8 s** · Installed · `charged-cannon-discharge-005.mp3` plays when you release a charged shot.

```text
One fully charged starfighter cannon discharge. Immediate heavy electromagnetic crack, dense compressed energy punch and a descending ionized-air tear. A brief mechanical recoil gives physical weight. Clearly stronger than ordinary gunfire, with controlled bass and a clean short tail. Centered attack with slight stereo expansion in the decay. No charging lead-in, target impact, repeated shots, music or voice.
```

### Force Pod deployment

**ElevenLabs · 0.4–0.6 s** · The installed Deadbolt mix uses a metal click and a short air release. On recall, the locking click plays when the pod reaches its mount.

```text
One advanced starfighter defense pod detaching from its magnetic mount. A tactile alloy latch releases, followed by a compact pneumatic push and a smooth energized glide outward. Finish with a subtle stable electrical hum that quickly fades. Precise, expensive machinery with satisfying physical movement. Dry close perspective. No explosion, alarm, music, voice or repeated mechanism.
```

### Force Pod bullet interception

**ElevenLabs · 0.1–0.2 s** · Installed · `force-block-004.mp3`

```text
One tiny projectile intercepted by a compact energy defense pod. A soft precise electrical tick, a fleeting plasma fizz and a light outward flick of air. Agile and protective. Very short dry decay, gentle treble and almost no bass. Comfortable when repeated frequently beneath gunfire. No large shield swell, ringing, explosion, music, voice or additional impacts.
```

### Armor hit

**ElevenLabs · 0.1–0.2 s** · Earlier prompt. The game now plays **Heavy Slate** (`armor-hit-heavy-slate.wav`), a 175 ms mix of stone contact, a low thud and a short steel ring.

```text
One small projectile striking thick alien armor. A muted dense metal tick with a gritty ceramic scrape and an extremely short dull decay. Suggest resistant layered plating that absorbs most of the attack. Compact and understated, clearly less rewarding than hitting exposed machinery. Immediate onset, dry close perspective. No ricochet whistle, musical tone, explosion, voice or repeated impacts.
```

### Exposed core hit

**ElevenLabs · 0.1–0.2 s** · Earlier prompt. The game now plays **A — Clear Quartz** (`core-hit-clear-quartz.wav`), a 185 ms crystal tap with a short ring, when an exposed core survives a hit.

```text
One projectile striking an exposed alien reactor. A crisp conductive crack with a tiny bright energy chirp and a brief sizzling fracture. Viscerally satisfying confirmation of effective damage. Brighter and more responsive than an armor hit, with smooth treble and restrained bass. Immediate onset, compact dry decay. No reward melody, explosion, alarm, music, voice or repeated hits.
```

### Player shield hit

**ElevenLabs · 0.25–0.35 s** · Installed · `player-shield-hit-002.mp3`

```text
One starfighter energy shield absorbing a dangerous impact. A rounded electrical punch followed by a luminous glassy ripple that rapidly contracts. Protective but strained, with a clear immediate attack and a short smooth decay. Fuller than a tiny projectile interception. Centered and dry, controlled bass. No glass breaking, metal damage, alarm, music, voice or second impact.
```

### Player hull damage

**ElevenLabs · 0.3–0.45 s** · Installed · `player-hull-damage-005.mp3`

```text
One damaging impact on a small starfighter hull. A sharp close alloy crack, a dense low mechanical thud and a brief strained structural vibration. Urgent and physical, immediately distinguishable from a shield impact. The ship remains intact. Fast attack, controlled bass and short dry decay. No complete explosion, prolonged debris, alarm, music, voice or repeated hits.
```

### Boss weapon severed

**ElevenLabs · 0.5–0.8 s** · The original `core-break.wav` plays when a core or attached part breaks.

```text
One large alien weapon assembly tearing free at its joint. An immediate brittle mineral-metal fracture, a thick cable snap and a brief pressurized reactor vent, followed by a heavy descending resonance. A decisive structural failure while the main creature survives. Keep the opening crack clear and the tail compact. No full ship explosion, repeated impacts, music, voice or long reverb.
```

### Delta activation

**ElevenLabs · 1.5–2 s** · Earlier prompt. The game now plays **D — Depth Charge** (`delta-activation-depth-charge.wav`), a 1.54 s stereo blast that spreads outward.

```text
One overwhelming starfighter energy release. An immediate magnetic snap opens into a massive outward plasma shockwave, with a dense electrical roar and a deep controlled pressure hit. Fine crystalline energy tears spread outward as the body rapidly decays. Precise and triumphant through physical force. No charging lead-in, musical chord, choir, voice, alarm or repeated explosions.
```

### Boss destruction

**ElevenLabs · 1–1.5 s** · Installed · `boss-destruction-004.mp3` plays for elites and bosses. There is no separate victory sound.

```text
One colossal alien warship reactor rupture. Immediate catastrophic mineral-metal crack layered with a dense low pressure impact, followed by tearing internal machinery and a broad turbulent energy decay. Enormous scale with a readable initial transient and controlled sub bass. One main event, ending naturally. No preliminary warning, explosion sequence, music, voice or cinematic brass.
```

### Last Signal

**ElevenLabs · 2–3 s** · Installed · `last-signal-003.mp3` plays on the Story completion screen. Story Theater keeps its separately timed taps.

```text
One intimate radio signal in deep space. Three soft tactile electronic pulses, a brief pause, then two answering pulses with a warmer fragile tone. Narrow-band transmission texture, faint electrical instability and delicate decaying resonance. The answer feels distant but unmistakably present. Sparse and emotionally restrained. No Morse message, speech, music, alarm or heavy static.
```

## Original music

These are the three earlier Suno prompts. The first two can guide a replacement in the corresponding shuffle pool. The garage idea has no dedicated track in this build.

### Against the Retreat

**Suno · Sector combat · 138 BPM** · Suggested for `music/level1.mp3`.

```text
Instrumental science-fiction arcade combat score, 138 BPM. Driving analog synth bass, tight breakbeat percussion, restrained orchestral strings and cold metallic textures. A short three-note rising motif answered by two warmer notes. Determination, speed and loneliness against overwhelming odds. Establish momentum quickly, maintain a steady playable middle with subtle evolving layers and restrained lead melody. Controlled bass, clear percussion, space for weapon effects and radio dialogue. No vocals, choir or giant trailer drops.
```

### The Hive Turns

**Suno · Apex combat · 150 BPM** · Suggested for `music/bosses/boss1.mp3`.

```text
Instrumental biomechanical space-boss score, 150 BPM. Asymmetric industrial percussion over a steady driving pulse, distorted low synths, bowed-metal textures and tense low strings. An enormous intelligent organism waking inside stolen machinery. Short recurring figures, mounting pressure and brief gaps between phrases. Escalate through added rhythmic layers while preserving clarity for combat effects. No vocals, choir, alarm sirens, long ambient introduction or repeated trailer impacts.
```

### Still Flying

**Suno · Garage and recovery · 82 BPM** · Optional. Recovery keeps the current track playing.

```text
Instrumental science-fiction hangar music, 82 BPM. Warm restrained analog synthesizers, soft electric piano, distant machinery-like percussion and spacious sustained strings. Exhaustion giving way to quiet resolve as a lone pilot repairs a battered ship. A delicate three-note phrase answered by two notes, recurring sparingly. Gentle forward motion, intimate melody and subtle evolving texture. Spacious arrangement suitable for extended menu listening. No vocals, choir, dramatic drops or grand finale.
```

## Sound Studio presets

These are the six prompts in Starfighter Sound Studio 3.1. Version 3.1 requested 0.5 seconds per take and accepted up to 450 characters. The selected files are in `assets/audio/sfx/`. The numbers in their filenames are take numbers.

### Hull hit

**ElevenLabs · 0.5 s** · Earlier take · `hull-hit-004.mp3`

```text
One starfighter hull impact. Start instantly with a sharp metal crack, then a low descending thud and a short alloy vibration. Close, dry, heavy and controlled. The ship stays intact. No voices, music, alarms, explosion or echo.
```

### Shield hit

**ElevenLabs · 0.5 s** · Earlier take · `shield-hit-003.mp3`

```text
One energy shield catching a hit. A rounded electric pop blooms into a bright glassy shimmer, then fades quickly into silence. Soft, protective and centered. No metal, glass breaking, music, alarms or extra hits.
```

### Force / Bit block

**ElevenLabs · 0.5 s** · Installed · `force-block-004.mp3`

```text
One tiny defensive shield block, a crisp synthetic tick followed by an airy flick. Catch the hit immediately, then silence. Soft enough for frequent repetition. No ringing, bass, explosions, voices or music.
```

### Armor hit

**ElevenLabs · 0.5 s** · Earlier preset. The game now plays **Heavy Slate** (`armor-hit-heavy-slate.wav`).

```text
A single glancing impact on dense alien armor. A very short muted metal tap with a gritty mineral scrape, then silence. Close and understated. No bright ring, heavy bass, voices, melody or explosion.
```

### Exposed core hit

**ElevenLabs · 0.5 s** · Earlier preset. The game now plays **Clear Quartz** (`core-hit-clear-quartz.wav`).

```text
One precise strike on an exposed alien reactor. A small bright electronic click with an upward energy glint and fast dry decay. Smooth treble, minimal bass. No reward melody, explosion, echo, repeated hits or voice.
```

### Core / weapon break

**ElevenLabs · 0.5 s** · Alternate take · `core-break-004.mp3` is saved for comparison. The game uses `core-break.wav`.

```text
One alien machine part snapping away. A crisp metal fracture, crystalline snap, brief pressurized hiss and falling resonance. Strong attack with a short dry finish. No full explosion, music, voice or debris cascade.
```

## Flight and combat

These briefs cover recorded effects and sounds the game still builds with Web Audio. A loop should start and end on the same texture so the player can hold it for as long as needed.

### Peregrine launch

**Installed · Twin Thunder · Take E · 2.44 s** · The left engine spools up first, then the right joins it. This plays once when you start a run or flight test and stays silent between levels. The original ElevenLabs prompt below supplied one layer.

```text
One small spacecraft pulling free of a magnetic launch rail. A low catch lets go, a turbine climbs rapidly through two harmonics and a puff of pressure trails behind it. Put the climb in the first third of a second. Firm, centered, clean finish. No countdown, speech, music or sonic boom.
```

### Force Pod recall

**ElevenLabs · 0.25–0.4 s** · Return the pod or change its mount.

```text
One compact magnetic flight pod returning to its cradle. Start with a thin, fast inward whistle that falls in pitch and narrows to a soft double contact inside a padded metal socket. The last latch closes firmly. Keep the pitch moving down throughout. Dry, quiet, no warning beep, voices or music.
```

### Sustained beam

**Installed · Gravity Well · Take F · 2.4 s** · Hold Fire in Dev Lab’s Prism Beam test. The opening blast tightens into a rising whine before the beam cuts out. Releasing Fire fades the sound early. The original ElevenLabs loop below is one of the sources for the four layers.

```text
Seamless steady loop of a narrow ion beam held open. A smooth low electrical reed with a thin upper harmonic and a trace of warm granular fizz. Stable pitch and level, comfortable behind repeated impacts. Clean matching ends. No attack, shutdown, rhythmic pulse, siren, music or voices.
```

### Beam overheat

**Installed · Boiler Vent · Take F · 0.88 s** · The steam hiss starts when the Prism Beam overheats. Releasing Fire early skips it. The four layers combine the original beam overheat and dawn air recordings.

**ElevenLabs · 0.07–0.14 s** · One short interruption as the beam cuts out.

```text
A tiny power dropout in a hot electrical coil. Begin with a dry pinched buzz, bend the note down a third and cut to silence as if a contact opened. One brief sputter with an unmistakable end. Soft upper range, no tail, alarm, explosion, voices or music.
```

### Automatic evade

**ElevenLabs · 0.12–0.2 s** · A successful evade prevents damage.

```text
One quick evasive slip by a small spacecraft. A soft rush of displaced air rises through a hollow flute-like electronic overtone and vanishes while still moving upward. Light, nimble, close. Leave a clean gap after the sweep. No contact sound, chime, bass hit, engine bed, music or speech.
```

### Light enemy fire

**ElevenLabs · 0.08–0.12 s** · Installed as **Static Sting** (take A). The 92 ms stereo mix layers short electrical crackles over a damped pulse.

```text
One small alien pulse leaving a flexible ceramic tube. A hollow wet pop bends downward into a short grainy vowel. Muted low mids, rounded leading edge and almost no tail. It should sit behind the player cannon in a crowd. No rapid burst, impact, echo, music or voice.
```

### Heavy enemy fire

**ElevenLabs · 0.15–0.23 s** · Installed as **Leviathan** (take C) for heavy elite and boss volleys. The 228 ms stereo mix layers a jaw snap, a low growl and a breath.

```text
A single heavy discharge from a living starship. A thick membrane flexes with a low woody knock, then a coarse descending electrical growl collapses into a short breath. Compact and ominous, low mids forward, tightly damped bass. No impact at a distance, repeated shots, sustained roar, voice or music.
```

### Field impact

**ElevenLabs · 0.05–0.09 s** · Installed as **Carapace Crack** (take A). This 74 ms stereo snap plays when a shot hits an ordinary enemy or clears a Bell Buoy.

```text
One tiny impact on a brittle alien carapace. A dry seedpod crack with a quick dusty puff and a soft descending tick underneath. Keep the transient light so a fast series stays clear. No metallic scrape, bright reactor chirp, shell shatter, echo, voice or music.
```

### Small enemy destroyed

**ElevenLabs · 0.12–0.22 s** · Installed as **Shell Burst** (take A). The 212 ms stereo mix plays when a small enemy is destroyed or loose shards break away.

```text
One small biomechanical drone breaking up. A hollow shell splits, a pinched electrical buzz collapses and a handful of grains scatter in a single short breath. A little weight in the middle, very little sub bass. Fast clean tail for groups of enemies. No second blast, long debris, voice or music.
```

### Core opens

**ElevenLabs · 0.4 s** · The game plays the 398 ms cut of **I — Rotary Gate** (`core-open-rotary-gate.wav`) when the core opens.

```text
A compact sci-fi hangar door opening like a steel iris. A metal catch releases, then segmented plates rotate apart in one smooth mechanical slide. A short puff of air under the motion and a soft stop as the plates seat. Keep it low and clean so a crystal tap can ring above it. No gunshot, alarm, voice or music.
```

### Elite entrance

**ElevenLabs · 1.44 s** · The game plays **G — Red Alert** (`miniboss-entrance-red-alert.wav`) on miniboss arrivals. Apex arrivals use the music fade.

```text
Two rising warning sirens from the bridge speakers of a sci-fi fighter. A small relay clicks, then a rounded low tone rises quickly, dips and cuts off. Repeat once after a short gap. A faint engine rumble and a short metallic echo give the alarm weight. Keep both calls clear through combat music. No voice, gunshots, explosion or music.
```

### Enemy laser sweep

**ElevenLabs · 0.6 s** · The game plays **D — Solar Lance** when Razorgill or Sunfang fires a beam. The mix layers Enemy laser sweep 001 with Sustained beam 001 and Heavy enemy fire 001.

```text
One enemy energy lance opening into a continuous sweep. A narrow electric whine dives from a high pitch into a coarse low sawtooth, with a thin rush of air peeling off as it travels. Sharp onset and a firm cutoff at half a second. No aim alarm, target impact, repeated firing, voice or music.
```

### Boss phase change

**ElevenLabs · 0.8–1 s** · Also used for epic ritual transitions. Delta uses the phase sound only if Depth Charge is unavailable.

```text
One huge alien mechanism changing state. A low joint shifts, a rising band of rough harmonic energy opens up, then the shell clamps shut on a descending pressure wave. Make the two motions read as a single transformation. Clear middle frequencies, contained low end. No siren, countdown, voice, music or debris barrage.
```

### Bell Buoy pulse

**ElevenLabs · 0.2–0.28 s** · Installed as **Deep Current A** at +2 dB. The 280 ms pulse starts with the expanding ring. Its four layers use the Bell Buoy, recovery, combat powerup and wreck water recordings.

```text
One submerged pressure pulse. A rounded low sonar note drops swiftly in pitch as a soft ripple expands outward. Dark, hollow, immediately audible and short, with a trace of water in the tail. No metallic bell ringing, repeated pings, alarm, music or voice.
```

### Stitchwing repair

**Installed · Stitchwing Cure · 0.66 s** · The completed group heal combines the original repair, victory, recovery and skill recordings into a warm chord with crystal harp notes and a soft shimmer. The original ElevenLabs prompt below supplied the air layer.

```text
Two soft, interlocking electronic threads knitting a damaged alien shell together. A rounded low note slides upward, a thinner note follows a fraction later and both seal with a tiny wet click. Compact and slightly uncanny. No shiny reward chime, spray of sparks, impact, voices or music.
```

## Pickups and menus

Gear has one installed confirmation for every rarity, combat powerups play **Bit Rush**, the upgrade screens play **Level Up**, new skills and perks play **Star Skill**, menu buttons have their own key press, and losing your ship plays **Continue**. There is no victory sound. The prompts below are optional new takes.

### Gear confirmed

**ElevenLabs · 0.09–0.14 s** · Installed · `pickup-confirm.wav` · The original generation text was unavailable. This is an alternate brief.

```text
One tiny satisfying equipment receipt. A polished metal catch clicks into place and a bright rounded electronic bead springs up a fifth, then stops cleanly. Keep everything inside a tenth of a second. Intimate, tactile, light. No coin cascade, long chime, applause, voice or music.
```

### Combat powerup

**Installed · Bit Rush · Take D · 0.31 s** · Supplies such as missiles, Bits or shields. Also plays on ritual success. The four layers combine the original powerup, victory and recovery recordings.

```text
One quick power transfer into a starfighter. A soft square-edged electric note zips upward through an octave and a half, then closes with a smooth rubbery pop. Compact, cheerful and easy to hear during combat. No metal latch, extra notes, fanfare, music or speech.
```

### Recovery and upgrades

**Installed · Level Up · Take D · 0.64 s** · Recovery, modules and refit choices. The four layers combine the original recovery, victory and distress beacon recordings.

```text
One short service confirmation from a spacecraft console. A warm low oscillator glides upward while a quieter tone a fifth above comes into focus. Finish with a soft mechanical seat as the repair locks. Calm, stable, moderate brightness. No coin sounds, speech, alarm, long reverb or background music.
```

### Skill or perk learned

**Installed · Star Skill · Take B · 0.48 s** · A perk selection or a skill unlock. The four layers combine the original skill, victory and distress beacon recordings.

```text
One short two-part unlock cue. A clear crystalline tone rises, followed a moment later by a higher, smoother glass overtone that opens into air. Articulate, quick and lightly celebratory, like a new circuit coming online. No sweeping bass, coin rattle, extended tune, music or voice.
```

### Victory

**Not used** · The game has no victory sound. The boss destruction sound marks the win. This recording supplied layers for Stitchwing Cure, Bit Rush, Level Up and Star Skill.

```text
Four clean rounded synth notes rising through C, E, G and high C. Even spacing, soft triangle-wave edges, a tiny breath between notes and a slightly longer final note. Make it easy to recognize through a fading battle. One short arcade victory flourish. No drums, brass, crowd, speech or backing track.
```

### Game over

**Installed · Continue · Take B · 1.2 s** · The flight ends. The four layers combine the original game over, launch bay evacuation and powerup recordings.

```text
One small spacecraft losing power. A low buzzy fundamental drops from a steady hum toward a slow flutter as a clear higher harmonic bends down beside it. Both run out of energy and disappear into silence. Heavy and final, no explosion, failure buzzer, voice, melody or ambient bed.
```

### Menu button

**Installed · 0.06 s** · A button press in the game menus, with a mouse, keyboard or controller. The four layers combine the original menu button, recovery and three taps recordings.

```text
One small dry spacecraft console key press. A soft plastic stop with a very short muted digital tick falling slightly in pitch. Close, centered, quiet enough for a rapid series of choices. Single contact only. No spring return, room tone, ringing, speech or music.
```

## Story Theater effects

All 14 effects are installed. [score.js](assets/story/score.js) plays them on time with each shot. To replace one, record a single tap for each pattern and place copies at the listed times, measured from the start of the shot. The five knocks are intentionally uneven. The silent radio pause needs no file. These story details include ending spoilers.

### Wind · Kite Station

**Installed · 5 s** · `wind` · Station exterior.

```text
An almost still night outside a suspended space station. Soft filtered air moves across a long ventilation grille, shifting slowly from a thin upper whisper toward a deeper breeze. Fade at both ends. No weather gusts, engine thumps, voices, music or radio.
```

### Three taps · the question

**Installed · 0.25 s per tap** · `three` · Place at 0.34, 0.68 and 1.02 s.

```text
One intimate fingertip knock on a thin cabin partition, heard through a narrow radio channel. A dry wooden contact and a rounded body near 510 Hz that falls away gently. Slight texture of a loose panel. One isolated tap only. No additional knocks, reverb, speech, static bed or music.
```

### Two taps · the reply

**Installed · 0.25 s per tap** · `two` · Place at 0.46 and 0.92 s.

```text
One answering tap from a distant receiver. Softer attack with a warm hollow center, a clear short ring near 710 Hz and a tiny grain of radio drift. A single touch that feels human even through the equipment. No other taps, echo, background hiss, speech or music.
```

### Five taps · the greenhouse

**Installed · 0.25 s per tap** · `five` · Place at 0.38, 0.70, 1.13, 1.48 and 2.19 s.

```text
One slightly impatient tap on a worn radio switch. A firm fingertip contact makes a warm, high, hollow knock with a faint spring sound underneath. Close and dry, the pitch drops quickly. Supply one clean tap for hand timing. No repeat, static bed, music or voice.
```

### Radio opens

**Installed · 0.18–0.22 s** · `voice` · The line itself appears as text.

```text
One radio channel opening. A faint bright contact pip, then a short breath of grainy static that loses its high end as the signal clears. Precise, gentle, close. Leave the channel silent at the end. No intelligible words, radio chatter, additional beeps or music.
```

### Transmission cut

**Installed · 0.8 s** · `cut` · An interrupted transmission.

```text
One radio connection dropping out. A thin carrier blips once, gives way to a brief splash of band-limited interference, then collapses downward into dead silence. Leave a definite empty space at the end. No voice fragments, Morse pattern, reconnect beep, alarm or music.
```

### Distant hull strain

**Installed · 3.5–4 s** · `hull` · The shadow, wreck and living ship.

```text
One enormous pressure shift heard from inside a spacecraft. A slow low metal groan around 80 Hz falls toward 32 Hz as air moves through the structure. Add a quiet second vibration through a bulkhead. No collision transient, explosion, alarm, voice or music.
```

### Emitter charge

**Installed · 4.5–6.4 s** · `charge` · The prototype powers up.

```text
An experimental signal emitter waking slowly. A low motor hum lifts by an octave as a soft stream of air brightens into fine electrical filaments. Let tension build at an even pace, then hold just before release. No blast, rhythmic knocks, warning tone, speech or music.
```

### Launch bay evacuation

**Installed · 3.8 s** · `alarm` · Prologue only. Place three rises at 0, 1.45 and 2.90 s.

```text
One muted evacuation tone heard through two hangar walls. A soft triangular synth tone rises from about 300 to 450 Hz over just under a second, with a little filtered room return. Restrained and distant. One isolated rise, no repeated cycle, announcement, music or harsh siren.
```

### Engine burn

**Installed · 3.3–3.6 s** · `burn` · The pilot commits to the turn.

```text
A prototype flight engine taking thrust. A low vibration builds beneath the seat, gathers a bright rushing edge and pulls forward into a steady narrow roar. Keep it compact enough to end on a scene cut. No explosive ignition, flyby, music or voice.
```

### Water around the wreck

**Installed · 4.8 s** · `water` · Pelagic Trench.

```text
A deep submerged wreck in near stillness. Low filtered currents roll gently past a metal panel. One faint high locator ping at about four tenths of a second bends slightly downward and dissolves into the water. No bubbles in clusters, animals, voices or music.
```

### Distress beacon

**Installed · 3.5–5.2 s** · `beacon` · The return signal.

```text
One lonely locator ping over a nearly silent low current. A clear soft tone around 860 Hz slips slightly lower over two seconds, leaving a thin reflection in the distance. Allow air and silence around the ping. No regular pulse train, warning, speech or score.
```

### Final pulse

**Installed · 4–4.7 s** · `pulse` · The transmission and its aftermath.

```text
One vast signal spreading through a fleet. A focused low tone near 155 Hz drops rapidly into a deep soft wave, carrying a wash of air that loses brightness as it expands. Let the machinery settle to stillness over four seconds. No detonation, repeated pulses, speech or music.
```

### Dawn air

**Installed · 5.8 s** · `dawn` · The last shot. The five melodic notes belong to the score.

```text
A gentle morning draft passing through an open station vent after a long silence. Start almost inaudibly, swell to a warm airy wash, then relax into a soft low breeze. Leave open space for a final melody. No birds, electronic pings, speech or music.
```

## Studio and title

The four-second One Ring Productions sting and the supplied Space Blaster menu theme are already installed. These are optional new compositions. The logo sting follows the effects volume.

### One Ring Productions

**Suno · 4 s** · `assets/studio/sting_one_ring.ogg`

```text
Instrumental four-second studio ident. A soft low piano strike sets a single suspended metal ring vibrating. Let its upper partials turn into a warm open fifth as the wordmark settles, then leave a clean pocket of silence before the title. One gesture, no percussion bed, vocals, slogan or trailer boom.
```

### Space Blaster · title alternative

**Suno · About 90 s** · `music/menu-intro.mp3` · The current theme repeats in full.

```text
Instrumental retro-futurist title theme, 108 BPM, D major with a shadow of B minor. Start with a soft low synth and a distant bell playing A, D, E, answered by F-sharp and high A. Bring in wide electric piano chords, a springy bass and restrained live drums as the violet eclipse opens up. Let the melody return on a singing analog lead before a gentle full ending. Keep the menu calm and clear. No vocals or spoken intro.
```

## Sector music

The 23 level tracks shuffle. These names are writing ideas inspired by the sectors, not fixed mission assignments. Use [Against the Retreat](#against-the-retreat) for `music/level1.mp3`. Ten more slots follow. The six songs `music/level11.ogg` to `music/level16.ogg` and the six added on January 1, 2027 are finished and have no prompt here. See [music files](SOUND_ASSETS.md#music).

### Cinder Rail

**Suno · 144 BPM** · `music/level2.mp3`

```text
Instrumental industrial electro for an arcade flight through a moving foundry. 144 BPM. Knock a syncopated rhythm out of tuned steel and dry kick drums. A rubbery octave bass dodges between the hits. Every eight bars, three rising muted synth notes get a two-note brass answer. Start in motion, vary the machinery beneath a constant pulse and circle back to the opening groove. Leave room for impact sounds. No vocals.
```

### Pelagic Trench

**Suno · 128 BPM** · `music/level3.mp3`

```text
Instrumental underwater science-fiction chase, 128 BPM. Rolling sixteenth-note bass beneath slow, displaced electric piano chords. Fine brushed breaks move twice as fast as the submerged melody. A distant glass marimba asks a three-note question, a warm pad replies with two. Keep the low end clean and the percussion light. Move from open water into darker harmony and return to the same opening bar. No vocals or literal sonar.
```

### Crystal Vesper

**Suno · 136 BPM** · `music/level4.mp3`

```text
Instrumental crystalline progressive trance, 136 BPM. A narrow plucked synth splits into a stereo canon one beat apart over a steady kick and round offbeat bass. Build a chord from three climbing notes and let a soft bowed vibraphone answer with two. Change the harmony every eight bars while the rhythm stays airborne. Gentle highs, no glass crashes, spoken samples or big breakdown. Loop into the first arpeggio.
```

### Iron Orchard

**Suno · 132 BPM** · `music/level5.mp3`

```text
Instrumental kinetic sci-fi funk, 132 BPM. Muted electric bass and clipped clavinet weave around a precise drum-machine groove. A woody pluck plays a three-note call, answered by two notes on a mellow synth horn. Let the parts interlock like vines closing and opening around the ship. Small syncopated surprises, steady forward speed, dry snare and a clean turnaround. No vocals or game sound effects.
```

### Hollow Engine

**Suno · 134 BPM** · `music/level6.mp3`

```text
Instrumental biomechanical breakbeat, 134 BPM. A breathing low-pass filter opens every four beats over a taut kick, muted toms and a close bass clarinet doubled by synth. Three short string notes reach upward, two bass notes pull them back. Keep an urgent pulse even as the harmony constricts. Build density by adding counter-rhythms, then pull back to the opening pattern. No voice, growls or cinematic booms.
```

### Necropolis Relay

**Suno · 140 BPM** · `music/level7.mp3`

```text
Instrumental ghostly electro, 140 BPM. A clipped two-step break carries a lonely electric piano through a dark grid of muted tape echoes. Let the three-note signal fragment drop out halfway through its repeat, then answer from the opposite side with two clear warm notes. Keep the kick anchored and the center open. Rejoin the first phrase cleanly. No speech, sampled radio chatter, alarms or sung parts.
```

### Helios Scar

**Suno · 152 BPM** · `music/level8.mp3`

```text
Instrumental solar arcade chase, 152 BPM. Start with nimble live drums and a bright octave synth bass. Alternate hot bursts of palm-muted guitar with cool sustained string chords every four bars. A three-note ascending hook leaps across the gap and two broad notes bring it home. Energetic, smooth treble with no wall of distortion. Finish on the pickup into beat one. No vocals or sound effects.
```

### Eventide Engine

**Suno · 126 BPM** · `music/level9.mp3`

```text
Instrumental orbital techno, 126 BPM. Keep a straight four-beat floor while a five-step modular sequence slowly changes its alignment above it. Rounded sub bass, rim clicks, slow pitch bends in distant strings. The top line leans up three notes, hangs for a breath and answers with two. A sense of gravity bending around a fixed pulse. Resolve the rhythmic cycle into a clean loop. No vocals or long riser.
```

### Last Signal · sector

**Suno · 146 BPM** · `music/level10.mp3`

```text
Instrumental sci-fi arcade anthem, 146 BPM. Establish a running bass and crisp breaks immediately. Let a clear analog lead play A, D, E, rest, F-sharp, high A. Repeat the phrase on violas over changing minor chords as the drums grow more urgent. Keep hope audible beneath the pressure. Leave space between lead phrases for combat. End on an unresolved pickup into the first groove, no victory cadence or vocals.
```

### Galaxy Groove

**Suno · 124 BPM** · `music/galaxy-groove.ogg`

```text
Instrumental cosmic disco house, 124 BPM. Elastic syncopated bass, dry four-on-the-floor kick, muted guitar scratches and warm electric piano. A tiny three-note synth hook trades with a relaxed two-note answer. Give the track a weightless confident swing while keeping the attack clear. Rotate short instrumental solos over the same pocket and turn back to the start. No vocals, counts, lasers or crowd noise.
```

## Apex music

The 14 Apex tracks shuffle separately. Use [The Hive Turns](#the-hive-turns) for `music/bosses/boss1.mp3`. The remaining numbers follow the shipped files. The prompts for `boss9` and `boss10` stay here, but those two songs are no longer in the game. The five newest songs, `music/bosses/boss15.ogg` to `music/bosses/boss19.ogg`, are finished and have no prompt here. The game fades the previous music down over 4.2 seconds and the incoming theme up over 0.65 seconds. Start with momentum and leave out the arrival alarm.

### Double Jaw

**Suno · 154 BPM** · `music/bosses/boss3.mp3`

```text
Instrumental mechanical duel, 154 BPM. Two detuned bass synths take alternating bars as if a huge jaw were closing from opposite sides. A tight kick anchors the downbeat while dry toms group in three, three, two. High muted strings cut short holes in the rhythm. Open on the main riff and keep it turning through the loop. No voices, countdown, siren or long intro.
```

### Shear Line

**Suno · 148 BPM** · `music/bosses/boss4.mp3`

```text
Instrumental pursuit score, 148 BPM. Begin with a clipped descending cello figure, answered immediately by a rising acid synth. Snare accents slide across a steady broken beat as the two lines pass closer together. Use a short silence in the lead every fourth bar to let combat through. Repeat the opening bass figure under a new harmony, then reset. No vocals, alarms or sampled battle sounds.
```

### Pendulum

**Suno · 132 BPM** · `music/bosses/boss9.mp3`

```text
Instrumental dark industrial swing, 132 BPM. One broad struck-metal note on alternating downbeats, a heavy half-time snare and restless triplet bass. A distant minor-third figure hangs above the groove, slowly moving from strings to a hollow synth. Suggest the size of a swinging mass without literal bell effects. Preserve the subdivision through every turn. No voice, warning tones or hard stop.
```

### Solar Crown

**Suno · 158 BPM** · `music/bosses/boss10.mp3`

```text
Instrumental arcade boss rock, 158 BPM. Tight muted guitar sixteenths, rapid kick patterns and a hot brass-like synth melody in short, separated phrases. Every sixteen bars let the guitars fall back while the bass carries a two-note warning figure. Keep cymbals soft, drums crisp and the lead away from the center. Move straight back into the main riff. No vocals, alarms or applause.
```

### Folded Orbit

**Suno · 144 BPM** · `music/bosses/boss11.mp3`

```text
Instrumental dark progressive techno at 144 BPM. A fixed kick and pulsing low octave hold steady while three arpeggiators of different lengths seem to orbit the bass. Thin the texture at each alignment and let two round horn notes answer from far away. Menacing, precise, slightly disorienting. Loop without a pause or dramatic finish. No vocals, sirens or impact effects.
```

### Black Coolant

**Suno · 150 BPM** · `music/bosses/boss12.mp3`

```text
Instrumental liquid drum and bass boss fight, 150 BPM. Start with a tightly edited breakbeat and a low reedy synth that swells between the kicks. Bowed glass chords squeeze closer together as a small, jagged melody tries to escape. Let the drums continue under a brief open chord, then dive back to the opening. Smooth highs, controlled bass, no vocals, bubbles or warning effects.
```

### Borrowed Metal

**Suno · 142 BPM** · `music/bosses/boss13.mp3`

```text
Instrumental industrial orchestral battle, 142 BPM. A dry marching snare fights an uneven pattern of prepared piano and plucked cello. A human-sounding three-note phrase returns warped and low in a granular synth, with only two clear notes surviving above it. Keep the rhythm taut through a seamless turnaround. No voices, choir, alarms or giant trailer hits.
```

### Command Spine

**Suno · 156 BPM** · `music/bosses/boss14.mp3`

```text
Instrumental high-speed sci-fi confrontation, 156 BPM. Open on a jagged octave bass and relentless short string strokes. A five-note melody breaks into three urgent notes and a two-note low reply, passed between horn and analog lead. Increase pressure by shortening the replies, never by flattening the mix. A brief suspension leads back into the opening bar. No vocals, siren or victory ending.
```

### Deep Space 808

**Suno · 146 BPM** · `music/bosses/deep-space-808.ogg`

```text
Instrumental space trap boss theme, 146 BPM with a huge half-time pocket. A short tuned 808 bends down under a dry clap, with fine hats and a brittle three-note pluck. Answer it with two low synth brass notes. Trade bass slides for tight rests so impacts stay audible. Start inside the beat, build tension through changing syncopation and loop cleanly. No vocals, producer tags, sirens or drops to silence.
```

### Galactic House

**Suno · 130 BPM** · `music/bosses/galactic-house.ogg`

```text
Instrumental dark electro house at 130 BPM. Firm four-on-the-floor pulse, offbeat growling bass, short organ stabs and wide suspended chords. A three-beat question and two-beat answer keep shifting against the bar. Add a new percussion layer every eight bars, then strip back while the kick keeps moving. Return to the first bass hook without a festival breakdown. No vocals, sirens or crowd.
```

## Epic music

The six secret encounter songs shuffle. The newest, `music/epic/epic7.ogg`, is a finished song and has no prompt here. `epic3.mp3` contained the same audio as `epic1.mp3`, confirmed by matching SHA-256 hashes, so it was deleted and slot 3 is empty. If you want one new track for slot 3, start with **Broken Constellation**.

### The Last Stand · opening

**Suno · 150 BPM** · `music/epic/epic1.mp3`

```text
Instrumental space opera battle, 150 BPM. A low string orchestra and a precise electronic drum line state a three-note rising phrase in unison. Let two warm horn notes answer over the next driving bar. Broaden the harmony with each return while the bass pulses steadily. Heroism under enormous pressure. Start immediately and leave an open turn into the repeat. No vocals, choir or alarms.
```

### The Last Stand · countercurrent

**Suno · 160 BPM** · `music/epic/epic2.mp3`

```text
Instrumental high-speed symphonic breaks, 160 BPM. Interlock a fast snare pattern with short spiccato violin phrases, then let a low synth sing a long counterline across them. Halfway through, trade the melody from the strings to a clear square-wave lead for eight bars. Keep the downbeat unwavering, the top end soft and the loop continuous. No voices, trailer hits or sirens.
```

### Broken Constellation

**Suno · 138 BPM** · `music/epic/epic3.mp3` · Suggested new song for the unused slot 3.

```text
Instrumental cosmic ritual in 6/8, dotted-quarter pulse at 138 BPM. Open with deep frame drums and a bowed bass circling one unresolved note. A fragile celesta plays three isolated rising notes, answered by two low distorted horn tones. Add a restless rolling synth pattern underneath. Preserve the swaying pulse through the loop, with silence between melodic phrases. No choir, words, alarms or sound effects.
```

### A Living Eclipse

**Suno · 144 BPM** · `music/epic/epic4.mp3`

```text
Instrumental orchestral techno, 144 BPM. A repeating low piano note feeds a slowly opening analog bass while a string cluster moves down by semitones. Keep a dry kick underneath. At the darkest point, a clean three-note call cuts through and two warmer notes echo beneath it. Let tension return in waves, with a clear loop back to the first beat. No vocals, sirens or climactic stop.
```

### Nerve Storm

**Suno · 164 BPM** · `music/epic/epic5.mp3`

```text
Instrumental biomechanical drum and bass, 164 BPM. Tight syncopated drums, clipped electric cello attacks and a snarling but controlled mid bass. A short five-note synth figure darts between the parts, moving from bright to distorted and back. Give the drums one bar alone every sixteen bars. Immediate entry and a natural loop. No voices, choir, alerts or explosive effects.
```

### The Last Stand · return signal

**Suno · 152 BPM** · `music/epic/epic6.mp3`

```text
Instrumental final encounter music, 152 BPM. Start with a relentless low octave and a clear melodic question on analog brass. Three ascending notes receive a two-note reply from a warm solo cello. The reply slowly takes over the rhythm while drums and electric bass keep driving. Let the harmony approach a major resolution, then turn back into the opening minor chord. No singing, choir, fanfare ending or alarm.
```

## Story Theater music

These five optional scene scores follow the timing in [scenes.js](assets/story/scenes.js). The current game assembles its music shot by shot with six chord colors, silence and a dawn melody. A rendered track would need editing and playback support for pauses, skipped shots and choices. Keep effects on a separate layer.

### Night Shift

**Suno · 54.5 s** · Prologue · Kite Station. Leave the first knocks clear. The radio drops out at 20.2 s.

```text
Instrumental cinematic miniature for a late call home, about 55 seconds. Begin with two warm, almost detuned synth pads and a quiet three-note piano question. Thin the chords between seconds five and thirteen. At twenty seconds break to silence, return with low uneasy strings, then let a rising pulse carry a test pilot into flight. End on a small clear chord. No voices, taps, alarms, engine sounds or percussion hits.
```

### Open Channel

**Suno · 24.1 s** · After Mission 3 · Pelagic Trench.

```text
Instrumental underwater suspense cue, about 24 seconds. A low suspended A minor color sways under two widely spaced piano notes. Gently bend a second pad against the first as a signal surfaces from a wreck. Let a higher string enter in the last five seconds, leaving the question unanswered. Sparse and intimate. No beat, vocals, radio static, sonar or sound effects.
```

### The Greenhouse

**Suno · 25.8 s** · After Mission 6 · Hollow Engine. Leave 14.6–18.3 s empty for the five knocks.

```text
Instrumental 26-second chamber sci-fi cue. Low bowed strings and cold glass tones circle a familiar three-note memory. Slowly bring a soft upright piano into focus. Drop the score to complete silence from about 15 to 18 seconds for a reply. Return on a hesitant minor chord, warming into a close, tender ending. No percussion, knocking, radio noise or voice.
```

### Borrowed Wings

**Suno · 24.8 s** · After Mission 9 · Beacon Zero.

```text
Instrumental 25-second decision cue. Start on a low dissonant string chord pulsing gently against a muted analog synth. Let the two rhythms gradually lock together. Halfway through, give a lone piano the three-note family theme. Answer with two rising viola notes and build a short restrained lift into the cut. No dialogue, alarms, engines, pounding drums or choir.
```

### Two Back

**Suno · 33.9 s** · Epilogue · Leave 4.7–15.9 s silent in the score. Start the dawn phrase at 28.1 s.

```text
Instrumental 34-second epilogue. A bright suspended chord falls away in the first five seconds. Leave silence until second sixteen. Return almost imperceptibly on warm soft strings and close piano, as if someone finally answered. At second twenty-eight let a clear bell play A4, D5, E5, F-sharp5, A5 with a breath before the last two notes. Let the light linger. No voice, knocks, radio effects, drums or victory fanfare.
```
