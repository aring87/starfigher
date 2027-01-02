# Starfighter: Last Signal

The Coalition ordered a retreat. You turned around.

In this side-scrolling arcade shooter, you’re a Federation test pilot flying the only **Peregrine** with a prototype signal emitter. The **Dark Bestias** have stripped entire colonies of their technology. Fight through twenty missions, turn their technology against them and go after your sister Mara, who was inside Kite Station when they swallowed it.

[Cannon mix in v229](#cannon-mix-in-v229) · [Smoother bosses in v228](#smoother-bosses-in-v228) · [Play on Windows](#play-on-windows) · [Update](#update-the-game) · [Sound and music](#sound-and-music) · [Story Theater](#original-story-theater) · [First flight](#first-flight) · [Controls](#controls) · [Flight paths](#flight-paths-and-boss-damage) · [Enemy encounters](#enemy-encounters) · [Garage](PLAYER_GUIDE.md#your-ships-parts) · [Playtest feedback](#playtest-feedback)

![Starfighter title screen with Story Mode, Rush Mode, Garage and Options](docs/screenshots/v216/title-screen.jpg)

## Last Signal, the new story in v300

Story Mode tells a new story over twenty missions. Every mission has a film and talk over the radio, with 559 voiced lines and 34 new paintings. Near the end you make one choice, and it decides which of two endings you see. The story is dark and bloody. **Options → Combat Blood** takes out the blood and the sounds of people dying. [How the story works](PLAYER_GUIDE.md#the-story-last-signal).

## Cannon mix in v229

In **Flight School → Lesson 2**, hold fire to hear the quieter cannon charge. The charge is about 1.5 dB lower than in v228. The charged shot and music stay at their previous levels. The rising sound levels off at full power without an extra beep.

## Smoother bosses in v228

Bosses and elites now move more evenly and change shape more gently. How they fight has not changed: health, attacks and timing are the same as v227. Two deliberate exceptions, both about where weak points are: **Splitjaw’s weak points sit up to about 14 px away from where they were in v227**, because its two drawn poses are now lined up instead of jumping 16–29 px between flips; and **on Razorgill, Thornwheel, the five late bosses and both secret bosses, a weak point now glides from one pose’s spot to the next** over a few milliseconds at each pose change instead of jumping the whole gap (up to 53 px on Deathknell’s second phase). Aim at where the weak point is now; a shot at the old pose’s exact spot during that moment can miss.

- **Gentler pose changes.** A boss that flips between its drawn poses now blends into the next one over a few frames instead of snapping.
- **Phase changes dissolve.** When an Apex boss enters its second phase, the old body fades out over about four tenths of a second instead of swapping in one frame.
- **Splitjaw no longer lurches.** Its body, jaws and weak points stay put when it flips between poses.
- **Razorgill reads as one machine.** Faint energy links tie its four floating blades to the core, its phase change is a short soft hand-over, and its hops and Undertow’s lunge start smoothly (drawing only; the real positions are unchanged).
- **Weak points glide.** Hit position and glow travel together between poses (Deathknell’s worst one-step jump 53 px → 18 px). Switch it off in `game.js` (`WEAK_POINT_GLIDE`) to get the v227 positions back exactly.
- **No stray slivers under Undertow.** Small dark shards that used to flicker in below its body on some poses (they were baked into the edge of its sprite sheet) are no longer drawn.
- **Even motion on any monitor.** Bosses and elites are drawn between their last two positions, so they glide on 75, 100, 144 and 165 Hz screens instead of stuttering. Your fighter and the shots are unchanged.

Details, measurements and the open items (weak points that snap with the art on the bosses that swing hardest, small specks on some broken parts, smoothing the fighter and shots) are in the [boss presentation audit](BOSS_POLISH_AUDIT.md).

## Sound test in v219

Try **Flight School → Lesson 2** to hear the cannon charge and fire. The cannon charge is 2 dB quieter than in v218. The shot and music levels are unchanged. The build also includes new hull, shield, boss destruction and final radio sounds. Breaking off an individual part keeps the original recording. [Compare the sounds](SOUND_ASSETS.md#compare-effects) without opening a pilot save.

## What's new in v216

**See the shot that got you.** The flight report opens on the moment of impact. Choose **Replay** to watch up to two seconds at half speed, or drag the timeline to find the opening you missed. Cyan brackets follow the Peregrine. An amber line traces the exact projectile that hit you, even through a crossing volley.

**Retry Checkpoint** is available immediately. You can also check your loadout in the Garage and come back to the same frame. To try the recorder without risking your campaign checkpoint, open **Dev Lab**, pick a boss and let the encounter end in defeat.

| [Before impact](docs/screenshots/v216/scrub.jpg) | [Final hit](docs/screenshots/v216/record.jpg) |
| --- | --- |
| ![An incoming shot marked among four others in Helios Scar](docs/screenshots/v216/scrub.jpg) | ![The traced shot reaches the Peregrine and the report explains how to dodge it](docs/screenshots/v216/record.jpg) |

**In flight**, a brief flash shows which side a shot came from. The line under the hull plates shrinks as your protection runs out. **Reduced Motion** and **Clear Combat** keep the timer and suppress the flash.

**Between fights**, striped segments show how much each recovery choice would restore. After an Apex, check the next sector and hazard above the perk cards. When all three slots are full, compare what you’ll gain and give up side by side. Back out of the comparison to see the offers again.

| [Field recovery](docs/screenshots/v216/damaged.jpg) | [Run perks](docs/screenshots/v216/perks.jpg) |
| --- | --- |
| ![Three free services with the number of charges each would restore](docs/screenshots/v216/damaged.jpg) | ![Three perk choices before Cinder Rail](docs/screenshots/v216/perks.jpg) |

[Compare three possible swaps for Core Surge](docs/screenshots/v216/swap.jpg) · [Flight recorder controls](PLAYER_GUIDE.md#flight-recorder)

## What's new in v215

The Peregrine banks into climbs and dives, leaving a short engine trail. Fly along the ceiling and the instruments nearest your ship fade away. The opening transmission sits behind the action, so you can see incoming fire while Dr. Sen is still talking.

To see the new boss introductions, choose **Rush Mode → New Game → Depart**. Use a spare pilot slot if you want to keep your current checkpoint. Each scan shows the incoming ship and a tactic you can use in the fight. Pause to read that advice again. When you break the hull, the shockwave and secondary explosions play during the existing victory sequence.

| [Redlash on approach](docs/screenshots/v215/contact.jpg) | [Hull breakup](docs/screenshots/v215/shatter.jpg) |
| --- | --- |
| ![Redlash and a tip for opening gaps in its barrage](docs/screenshots/v215/contact.jpg) | ![The last pieces of Redlash separate around its core](docs/screenshots/v215/shatter.jpg) |
| [Helios Scar on pause](docs/screenshots/v215/boss-pause.jpg) | [The first refit](docs/screenshots/v215/debrief.jpg) |
| ![Helios Scar, current hull and how to break Deathknell’s chains](docs/screenshots/v215/boss-pause.jpg) | ![Recovered armor, its power gain and the next run perk button](docs/screenshots/v215/debrief.jpg) |

The Garage puts the part from the last fight first. Choose **Fit It** to fly with it. The next step stays at the bottom of the screen while you browse. Restarting an active run from Pause now asks for confirmation.

## Play on Windows

**Already downloaded the game?** Go straight to [Start the game](#start-the-game) or [Update the game](#update-the-game).

This guide covers **v219**. [Read the story](PLAYER_GUIDE.md#the-war-so-far) or [meet the bosses](#enemy-encounters). If your game looks different, [check your build number](#update-the-game) against the version published on [GitHub](https://github.com/aring87/starfigher).

### 1. Choose a folder

Create an empty folder anywhere you like, such as **Games\Starfighter**. Open it in File Explorer, click the address bar, type `powershell` and press **Enter**. PowerShell opens in that folder.

### 2. Install Git and Python once

Git downloads the game and its updates. Python 3 runs the local server. Run each line separately and skip any tool you already have.

```powershell
winget install --id Git.Git --exact --source winget
winget install --id Python.Python.3.13 --exact --source winget
```

After installing, close PowerShell and reopen it from the same folder's address bar.

### 3. Download the game once

```powershell
git clone https://github.com/aring87/starfigher.git .
```

Keep the spelling `starfigher` and the space before the final dot. The dot puts the files directly in the folder you opened.

## Start the game

Open PowerShell in the game folder and run this command. Wait for **Starfighter is ready**. The launcher starts a local server in the background or reuses the one already running.

```powershell
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File .\Start-Game.ps1
```

Choose **one** way to open the game.

**In your default browser**, open [the local game](http://127.0.0.1:8765/) or run the following command.

```powershell
Start-Process "http://127.0.0.1:8765/"
```

**In its own window**, launch Edge without tabs or an address bar. For Chrome, change `msedge.exe` to `chrome.exe`.

```powershell
Start-Process msedge.exe "--app=http://127.0.0.1:8765/"
```

You can close PowerShell once the game opens. **To keep your saves together, use the same browser, profile and local address each time.** Chrome and Edge keep separate sets of pilots.

The studio intro plays straight through. If the browser blocks the sound, click anywhere or press **Space** during the logo to hear it. Press **Esc** to skip. The Windows playtest launcher requests automatic playback in its own game profile and keeps separate saves.

<details>
<summary>Other systems or a manual launch</summary>

From the game folder, run `python3 -m http.server 8765 --bind 127.0.0.1` on macOS or Linux, or `python -m http.server 8765 --bind 127.0.0.1` on Windows. Open [the local game](http://127.0.0.1:8765/). Keep that terminal open while playing and press **Ctrl+C** there to stop the server.

</details>

## Update the game

Close the game, open PowerShell in the **existing game folder** and run one command.

```powershell
git pull
```

If Git says `Already up to date.`, you have the latest version on that branch. [Start the game](#start-the-game) again and press **Ctrl+F5** if the old menu still appears.

The title screen shows the loaded version beside **Signal Online**. To check your files on disk, run the command below and look for the number after `game.js?v=`.

```powershell
Select-String -Path .\index.html -SimpleMatch 'game.js?v='
```

## Sound and music

[Browse all audio prompts](AUDIO_PROMPTS.md) · [14 original effects](AUDIO_PROMPTS.md#original-effects) · [3 original music briefs](AUDIO_PROMPTS.md#original-music) · [6 Sound Studio presets](AUDIO_PROMPTS.md#sound-studio-presets)

The sound pack contains **56 ElevenLabs prompts and 36 Suno prompts**, including alternate takes. The game uses seven MP3s and twenty-six WAVs. Story Theater adds 14 recorded effects of its own. **Twin Thunder** plays when you start a run or a flight test. It stays silent between levels. In **Flight School → Lesson 2**, tap Fire to hear **Flux Pulse** and hold it for the charged shot. Shots that hit ordinary enemies play **Carapace Crack**. A killing shot adds **Shell Burst**. Listen for **Static Sting** when drones and turrets shoot back and **Leviathan** during heavy enemy volleys. Deploy and recall the Force Pod to hear **Deadbolt** release and lock back into place. In **Flight School → Lesson 7**, press **Q** at 100% DOSE to hear **Depth Charge** when Delta fires. In **Lesson 8**, listen for the two rising sirens of **Red Alert** as the miniboss arrives. Shoot the sealed target to hear **Heavy Slate**. Listen for **Rotary Gate** as the core opens, then hit it to hear **Clear Quartz**. **Solar Lance** plays when Razorgill fires its Refraction Lance or Sunfang fires its phase-two beam. **Deep Current A** plays at +2 dB when a Bell Buoy releases its ring. **Stitchwing Cure** plays when the Mission 8 healer completes its cast. **Bit Rush** plays when you collect a missile, Defense Bit, shield, Force crystal or cannon upgrade. **Level Up** plays when the repair, upgrade and perk screens open and when you choose an upgrade. **Star Skill** plays when you choose a perk or unlock a skill. Every menu button makes a soft key press. **Continue** plays when your ship is destroyed. Breaking parts and picking up gear still use their original recordings. In **Dev Lab → Weapon Bench → Test Prism Beam**, hold Fire to hear **Gravity Well** until you release it or the beam overheats at 2.4 seconds. **Boiler Vent** releases a short burst of steam only when the beam overheats. The game still synthesizes the 24% charge cue and menu clicks.

**Listen for the difference.** Striking an exposed core plays the core hit if it survives. Destroying the part plays the core break. If you had the game open before updating, press **Ctrl+F5** on the title screen. Use the audio mixer to turn down music while comparing. The [sound check](SOUND_ASSETS.md#compare-effects) lets you play the clips separately.

The title uses **Space Blaster**. The game shuffles 17 sector tracks, 14 Apex tracks and six epic tracks independently. Music continues through recovery. At an Apex arrival, the previous theme fades down for 4.2 seconds and the next fades in over 0.65 seconds.

## Original Story Theater

These scenes belong to the story told before v300.

Three knocks meant “You awake?” When they were children, Kira’s sister Mara always answered with two. Five years have gone by since the last reply from Kite Station.

Kira flies the Peregrine. On the radio, Flight Control and Dr. Sen call her by the ship’s name. Only Mara calls her Kira.

Open **Story Theater** at the lower right of the title screen. Choose **Play scene** for the prologue or **Storyboard** to jump to any shot. Every line is voiced and captioned. **Play all** runs for 9 minutes and 37 seconds and gives away the ending. Replays leave your pilot, equipment and checkpoint alone.

The [storyboard PDF](docs/Starfighter-Last-Signal-Storyboards.pdf) shows an earlier script with a different ending. Use the storyboard in the game for the current one.

With the game server running, [open Story Theater](http://127.0.0.1:8765/?v=216&theater) or [browse the storyboard](http://127.0.0.1:8765/?v=216&storyboards).

| [Story Theater](docs/screenshots/v214/theater.jpg) | [Night Shift storyboard](docs/screenshots/v214/storyboards.jpg) |
| --- | --- |
| ![Five campaign scenes with Mara at Kite Station](docs/screenshots/v214/theater.jpg) | ![The sisters’ radio code and the night the station fell](docs/screenshots/v214/storyboards.jpg) |

In a run saved before v300, the prologue plays at departure. Scenes follow Missions 4, 7, 10, 13 and 15. The game waits for the pilot at three moments. Press the gold button to act, or **Skip scene** to continue. [See the playback controls](PLAYER_GUIDE.md#original-story-theater).

| [The retreat order](docs/screenshots/v214/pilot.jpg) | [Shattered Meridian transmission](docs/screenshots/v215/launch.jpg) |
| --- | --- |
| ![The pilot has to decide when to turn toward the hive](docs/screenshots/v214/pilot.jpg) | ![Dr. Sen calls the Peregrine over Shattered Meridian](docs/screenshots/v215/launch.jpg) |

## The war so far

When the outer colonies of the Federation of Planets went dark, the first ships sent to reach them carried ambassadors. The Dark Bestias attacked every one. In the Triangulam galaxy, Coalition scientists found something in the interference that followed each attack. They could hear the hive giving orders.

Choose **Story Mode → New Game → Read Story** for the five illustrated entries in the flight archive, or open **Encyclopedia → Story** at any time from the menu. Closing the story returns you to your briefing without committing to a new run. Kira, Mara and Dr. Sen talk by radio during every mission. Pausing stops the voice and resuming picks it up again. The **SFX** slider sets how loud the voices are. The emitter fires automatically after the last Story fight.

| [Your briefing](docs/screenshots/v215/briefing.jpg) | [The war so far](PLAYER_GUIDE.md#the-war-so-far) |
| --- | --- |
| ![Peregrine test pilot’s account of the retreat order beside the Shattered Meridian briefing](docs/screenshots/v215/briefing.jpg) | ![Opening of the Coalition flight archive with images from the outer colonies](docs/screenshots/v213/story.jpg) |

## First flight

Choose **Story Mode → New Game → Fly First Flight** to learn the controls on a supply run to the Garage. Each radio tip advances when you complete the action. Choose **Skip Training → Depart** to skip training. Use **Skip scene** during the prologue to fly immediately. You can revisit any of the eleven **Flight School** lessons without changing your campaign.

| Mode | What you'll fly |
| --- | --- |
| **Story Mode** | Twenty missions, counted in story order. In ten of them you fight through the approach, defeat an elite, choose a recovery option and face the sector's apex boss. The other ten tell more of the story in their own way. Clear a mission to fly it again from **Mission Select**. |
| **Rush Mode** | Fight the ten apex bosses back to back. Start with a powered-up fighter and pick a perk between victories. |

| Shattered Meridian · Mission 2 | Redlash · First apex |
| --- | --- |
| ![Peregrine banking above the first formation with a charged shot ready](docs/screenshots/v215/flight.jpg) | ![Redlash facing the player with its phase health below the fight](docs/screenshots/v215/bloodstar.jpg) |
| The cyan arcs show your shields. The white pips beneath your fighter show your hull. | Watch for **Weakpoints Exposed** beneath the fight. Aim at a bright core. Armor takes a quarter of normal damage. |

To open a weak spot early, land four quick hits or one fully charged cannon shot on the same sealed spot. After a short flash, you have **1.8 seconds** to hit it for full damage.

The first five standard bosses in Story and Rush are **Redlash → Spindle → Razorgill → Thornwheel → Splitjaw**. See the [full mission roster](PLAYER_GUIDE.md#mission-and-enemy-roster) for all ten encounters.

**Load Game** resumes your pilot's last safe checkpoint. Starting a new run replaces that checkpoint when you confirm departure. If your Garage holds parts or Alloy, **New Game** asks whether to **Start Empty** or **Keep My Gear**. Starting empty can't be undone. Your pilot, unlocked missions, records and bay style stay either way.

## Controls

| Action | Keyboard or mouse | Xbox-style controller |
| --- | --- | --- |
| Move | WASD or arrows | Left stick or D-pad |
| Precision flight | Hold Shift | Hold LB or LT |
| Fire | Z, Space, X or left click | A or RT |
| Deploy or recall the Force Pod | C | X |
| Switch front and rear mounts | V | Y |
| Use Delta at 100% DOSE | Q | B |
| Inspect run perks | T | View |
| Toggle mouse flight | M | — |
| Pause | Esc or P | Menu |

Tap Fire for a quick shot. Hold and release for a charged shot. Your first colored crystal gives you a Force Pod. The pod and Defense Bits can block round pink bullets. Dodge angular amber shots. Kills, Force blocks and gear pickups fill **DOSE**, the Delta charge meter.

Use **Controls** to rebind actions or **Options** to turn on Clear Combat, Reduced Motion or the Collision Guide.

## Flight paths and boss damage

Watch the two green arrows at the edge of each passage. They mark the opening as it moves. In **Cinder Rail**, line up early with the next piston gap. In **Hollow Engine**, the jaws close around the middle of the passage. In **Helios Scar**, keep moving with the gap between the solar fronts. After the elite, the routes reverse vertically.

[See an older picture of ten sectors, from before they were rebuilt](docs/screenshots/v212/sector-hazards.jpg) or [read the flight tips](PLAYER_GUIDE.md#mission-and-enemy-roster).

When you break a boss part, follow the flash at the joint. The loose piece carries the boss's momentum and tumbles away. You can fly through it safely. Keep an eye on the surviving parts and their attack cues. **Reduced Motion** stops the spin, and **Clear Combat** cuts down on sparks and smoke.

![Five frames of a part breaking off Redlash, Thornwheel, Deathknell and Hound](docs/screenshots/v212/boss-breaks.jpg)

*Dev Lab captures, read left to right. [Watch Thornwheel's remaining hull come apart frame by frame](docs/screenshots/v212/iron-bloom.jpg).*

## Enemy encounters

Federation pilots give each Dark Bestia a callsign based on its shape or fighting style. **Encyclopedia → Bosses** pairs each mission’s elite and apex with portraits and tactics. Search for a former name like **Gravebell** to find **Deathknell**, or enter a mission number such as **Mission 11**. Secret encounters appear once unlocked.

![Boss portraits and tactics in mission order, starting with Scrapper and Redlash](docs/screenshots/v213/bosses.jpg)

Open **Encyclopedia → Dark Bestias** to match each ship to its callsign and learn how to counter it. Search also recognizes the previous names.

| Callsign | Role | First mission | What to watch for |
| --- | --- | --- | --- |
| **Needle** | Armor Piercer | 3 | Move when the muzzle lights up. The amber shot pierces your Force Pod. |
| **Backbite** | Flanking Predator | 3 | After the crossing shots, watch for a second pass from behind. |
| **Angler** | Area Denial | 4 | Shoot the buoy to break the pressure wave. |
| **Crosscut** | Interceptor | 4 | Change rows after the engine flash. It only turns once. |
| **Echoshell** | Armored Marksman | 6 | The barrel aims again after the first shot. Keep moving. |
| **Stitchwing** | Swarm Healer | 8 | Hit it when it stops to cancel the group heal. |

[View the illustrated roster](docs/screenshots/v213/dark-bestias.jpg)

To practice without changing your campaign, open **Dev Lab → Level Approaches** and choose a drill. These combat screenshots use Dev Lab loadouts, so your starting gear in Story may differ.

### Backbite · Mission 3, Cinder Rail

Two starter shots can stop the first Backbite before it fires. If it slips past you, watch for a flash at its nose. Change height and stay clear until the second spike passes.

| Solo Pass · Mission 3 | Same-Row Pair · Mission 5 |
| --- | --- |
| Watch both hooks for a pink flash. | ![The fighter fires a red Force shot at the Backbite behind it and a cannon shot at the escort ahead](docs/screenshots/v208/wake-jackal.jpg) |
| Change height as soon as the hooks light up. The two curved bolts cross at your old position. | Stay between the two ships. With a red Force Pod, press **V** to switch to the rear mount. Tap Fire to hit both ships. |

### Angler · Mission 4, Pelagic Trench

Start firing while the carrier approaches. It takes four starter hits to bring it down, or five from Mission 8 onward. Once the buoy drops, switch targets.

| Buoy drop | Pressure wave |
| --- | --- |
| ![Angler lowering a buoy into the fighter's path on a cable](docs/screenshots/v208/bell-tender.jpg) | ![Fighter outside the expanding orange ring around the anchored buoy](docs/screenshots/v208/bell-pulse.jpg) |
| The cable shows where the buoy will land. Three lights come on in sequence before the wave starts. | One shot on the buoy stops the wave, even as it expands. If you dodge instead, move beyond the four arc marks and avoid the open vanes until they fold. |

### Echoshell and Stitchwing

The Echoshell rewards a charged shot. One quick hit on the stationary Stitchwing can stop a whole group from healing.

| Echoshell · Mission 6, Iron Orchard | Stitchwing · Mission 8, Necropolis Relay |
| --- | --- |
| ![The Echoshell aims up toward the fighter as the first shot passes below](docs/screenshots/v209/scarab-follow.jpg) | ![Green crosses mark two drones healed by the Stitchwing’s pulse](docs/screenshots/v211/stitchwing-heal.jpg) |
| Start charging as it brakes. The petals stay open for **1.6 seconds**. The first shot comes after **0.5 seconds**. Watch the muzzle and keep moving as it aims the second shot at your new position. | When the Stitchwing stops, a [lavender circle](docs/screenshots/v211/stitchwing-charge.jpg) outlines its reach. Hit it within **1.1 seconds** or every wounded enemy inside recovers up to two hull points. The circle is safe to cross. |

### Razorgill · Mission 4 boss, Pelagic Trench

The **Refraction Lance** locks its aim as the muzzle starts to glow. It can fire diagonally. Change height during the **1.35-second charge** and stay clear for the **1.25-second blast**. The strip beneath the fight shows the attack, phase and remaining boss health.

| Charge | Refraction Lance |
| --- | --- |
| Watch the muzzle flash and the boss status strip. | ![The fighter has moved above the live beam](docs/screenshots/v213/refraction-lance.jpg) |

### Deathknell and gravity wells

| Deathknell · Mission 11, Helios Scar | Gravity wells · Mission 12, Eventide Engine |
| --- | --- |
| ![Pink and white arrows mark the next falling shots while the fighter slips between two drops](docs/screenshots/v213/deathknell.jpg) | ![Blue arrows point toward the black hole and its bright orange rim](docs/screenshots/v209/gravity-well.jpg) |
| Even the back edge gets rain. Slide sideways between the falling shots. Watch for waves from either side and a second beat that fills the gaps. Break the chain weights to clear lanes. | The right edge warns you where a well will enter. It travels all the way past the left edge. Steer against the blue arrows to resist the pull. Keep your hull clear of the bright circular rim. The thin outer disk is safe to cross. |

## Guns, pods and hulls

Your ship carries one gun, one pod and one hull. There are fifteen parts to find, and each one changes how you fly: shots that bounce, a pod that hunts, armor that grows back.

Bosses and elites always drop a part. The color tells you how many extras it has: none on grey, one on green, two on blue, three on purple, and a special one on gold. **Mission Select** shows what each mission drops and the best color you have found. Fly it again to find a better one.

The **Garage** shows all fifteen parts. A dark one is still missing and names its mission. After an apex victory the Garage opens by itself. Fit your new part there before you choose a run perk and depart.

See [Your ship's parts](PLAYER_GUIDE.md#your-ships-parts) for every part, mission and drop chance.

## Playtest feedback

1. Before flying, go to **Options → Playtest Diagnostics** and turn on **Diagnostics Log**.
2. Play until you see the issue. Note the mission, enemy and what happened.
3. Return to **Options** and select **Save Diagnostics File**. Share the `starfighter-diagnostics-*.json` file with your notes. For a visual issue, include a screenshot or a short recording if possible.

The log records performance, your fitted parts, shots, damage and encounter timing locally. It excludes pilot names and saves. You choose what to share. Record video separately.

![Options showing the Diagnostics Log switch and Save Diagnostics File button](docs/screenshots/v208/options.jpg)

<details>
<summary>Jump straight to an enemy or boss for a playtest</summary>

In **Dev Lab**, set the gun, pod and hull to **Plain**, and choose **Cannon level 1**. Set Force, missiles and Defense Bits to **Off**. Scroll to **Level Approaches** and try **Backbite / Solo Pass**. For **Same-Row Pair**, switch Force to **Red**.

Try **Echoshell / Armor Window** to practice the double shot or **Stitchwing / Repair Pulse** to interrupt a group heal. Under **Standard Apex Bosses**, choose **Test 03 / Razorgill** for the beam, **Test 05 / Splitjaw** for the jaw fans or **Test 08 / Deathknell** for the rain.

![Dev Lab showing the five enemy drills and the elite and apex encounter buttons](docs/screenshots/v213/level-approaches.jpg)

</details>

## More guides

- [Player guide](PLAYER_GUIDE.md) and [Flight School](TRAINING_GUIDE.md) cover weapons, pickups and practice.
- [Enemy encounters](ENEMY_ROADMAP.md) and [boss tactics](BOSS_TACTICS.md) explain attack cues and openings.
- [Balance and equipment builds](BALANCE_AND_BUILDS.md) describes the older gear, up to v250.
- [Development history through v187](DEVELOPMENT_HISTORY.md) preserves the earlier screenshots, release notes and verification instructions.
