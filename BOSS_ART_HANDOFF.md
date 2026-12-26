# Boss art polish: handoff for ChatGPT

Written December 26, 2026, for game version **v300**. The game is **Starfighter: Last Signal**, a side-scrolling space shooter. The player flies in from the left, so every boss faces **left**.

**The job:** repaint the boss and elite pictures to a top commercial quality. **Pictures only.** Another assistant (Claude) puts them into the game and tests them there.

What the bosses look like today: [the ten main bosses, both phases](docs/boss-art/bosses-now.jpg) and [the ten elites](docs/boss-art/elites-now.jpg).

## Start with one: Scrapper

Do **only Scrapper** first, then stop and hand it over. It has one sheet, so it is the quickest way to find out whether new art fits the game.

- File: `assets/minibosses/elite-01-shattered-meridian-atlas-alpha-v2.png`
- 1536 × 1024 pixels, transparent, 4 columns × 4 rows, 16 poses, each in a box of 384 × 256
- Fix while you are there: a white leftover patch between the upper fin and the body in most poses, loose bits in poses 7, 11, 13 and 15, and the rough, noisy outline

Go on with the others only after the owner has seen Scrapper in the game and said yes.

## Rules that keep the fight working

The weak spots, hit areas and break-off parts are tied to exact places on these pictures. If a shape moves, shots miss and the wrong pieces fall off.

1. **Same size.** Exactly the pixel size in the table. No cropping, no padding.
2. **Same grid.** The same number of poses, in the same order, each in its own box. Poses are counted left to right, then top to bottom.
3. **Same outline.** Every fin, jaw, claw, tail and nose stays where it is, within about 2 pixels. Repaint the surface and clean the edge. Do not redesign, turn, shrink or re-center the body.
4. **Same weak spots.** The glowing cores, vents, eyes and power seams stay in the same places and stay the brightest part. Keep the rest darker, so the player can see where to shoot.
5. **Same boss in every pose.** Plates, bolts, scratches and colors must not change from pose to pose. The game flips through them quickly, so any difference flickers.
6. **Real transparency.** A see-through background with clean edges. No black or white backing, halo, glow box, floor shadow, text, numbers or grid lines.
7. **Nothing cut off.** If a tip is cut flat at the edge of its box today, finish that tip a few pixels inside the box. Do not move the body to make room.
8. **No loose bits** floating beside the body, unless they are part of the design (Razorgill's blades in phase 1).

If a boss really needs a new shape, write that down as a suggestion. Do not slip it into the sheet.

## What "polished" means here

- Dark alien machinery: heavy armor plates, worn edges, cables and glowing insides. Keep each boss's own color.
- They are small on screen: elites about 190 pixels wide, bosses about 220 to 290. Big clear shapes, strong light and dark, and a clean outline matter more than tiny detail.
- One light direction for the whole sheet, the same in every pose.
- Phase 2 is the same machine, angrier: hotter light, more open, more damaged.
- All twenty should look as if one artist painted them. Today the elites are rougher and noisier than the main bosses, so bring them up to the main bosses' level.
- Light belongs to the machine itself: circuits, vents, eyes and organs. No stickers, target circles or round glow patches on top. Redlash heats up from red to yellow to bright yellow.

## How to work on a sheet

1. Give the image tool the **current sheet** and edit it. Do not paint a new one from a description.
2. Lay the result over the old sheet and compare every box. If the poses moved or changed shape, try again.
3. If a sheet of 16 will not stay consistent, paint one pose well, then carry the same surface over to the other fifteen.
4. Do **all sheets of a boss together**. The poses of the "in-between" sheets are shown between the poses of the main sheets, so one new sheet beside an old one will flicker.

## All the sheets

Elites are in `assets/minibosses/`. Each has one sheet of 1536 × 1024 with 4 × 4 poses.

| Mission | Elite | File | Known flaws to fix |
| --- | --- | --- | --- |
| 2 | Scrapper | `elite-01-shattered-meridian-atlas-alpha-v2.png` | white patches, loose bits |
| 3 | Smelter | `elite-02-cinder-rail-atlas-alpha-v2.png` | rough outline |
| 4 | Hound | `elite-03-pelagic-trench-atlas-alpha-v2.png` | touches the box edge in 13 poses, loose bits in 9 |
| 5 | Splinter | `elite-04-crystal-vesper-atlas-alpha-v2.png` | touches the box edge in 12 poses |
| 6 | Briar | `elite-05-iron-orchard-atlas-alpha-v2.png` | touches the box edge in 8 poses |
| 7 | Gullet | `elite-06-hollow-engine-atlas-alpha-v2.png` | rough outline |
| 8 | Static | `elite-07-necropolis-relay-atlas-alpha-v2.png` | touches the box edge in poses 13 and 14 |
| 11 | Torch | `elite-08-helios-scar-atlas-alpha-v2.png` | touches the box edge in poses 9 to 16, loose bits in 7 |
| 12 | Slingshot | `elite-09-eventide-engine-atlas-alpha-v2.png` | touches the box edge in all 16 poses, lower fins cut flat |
| 15 | Blackout | `elite-10-last-signal-atlas-alpha-v2.png` | touches the box edge in poses 9 to 16, loose bits in 7 |

Main bosses are in `assets/bosses/`.

| Mission | Boss | Files | Size | Poses | Known flaws to fix |
| --- | --- | --- | --- | --- | --- |
| 3 | Spindle | `boss-03-helix-crown-alpha-v2.png` (both phases) | 1254 × 1254 | 2 × 2 | touches the box edge in all 4 poses |
| 4 | Razorgill | `boss-04-rift-wraith-phase1-4frame-alpha-v5.png`<br>`boss-04-rift-wraith-phase1-inbetweens-4frame-alpha-v2.png`<br>`boss-04-rift-wraith-phase2-4frame-alpha-v3.png` | 1536 × 1024 | 2 × 2 | phase 2: stray slivers in poses 1, 3 and 4 |
| 5 | Thornwheel | `boss-05-iron-bloom-phase1-4frame-alpha-v2.png`<br>`boss-05-iron-bloom-phase1-inbetweens-4frame-alpha-v1.png`<br>`boss-05-iron-bloom-phase2-4frame-alpha-v2.png`<br>`boss-05-iron-bloom-phase2-inbetweens-4frame-alpha-v1.png` | 1254 × 1254 | 2 × 2 | none measured |
| 6 | Splitjaw | `boss-02-twin-maw-alpha-v2.png` (both phases) | 1254 × 1254 | 2 × 2 | none measured |
| 7 | Undertow | `boss-06-void-leviathan-phase1-granular-16frame-alpha-v3.png`<br>`boss-06-void-leviathan-phase1-inbetweens-16frame-alpha-v1.png`<br>`boss-06-void-leviathan-phase2-granular-16frame-alpha-v3.png`<br>`boss-06-void-leviathan-phase2-inbetweens-16frame-alpha-v1.png` | 1254 × 1254<br>1261 × 1247<br>1254 × 1254<br>1271 × 1238 | 4 × 4 | many poses cut at the box edge, slivers of the next pose |
| 8 | Shatterwing | `boss-07-prism-warden-phase1-granular-16frame-alpha-v3.png`<br>`boss-07-prism-warden-phase1-inbetweens-16frame-alpha-v1.png`<br>`boss-07-prism-warden-phase2-granular-16frame-alpha-v3.png`<br>`boss-07-prism-warden-phase2-inbetweens-16frame-alpha-v1.png` | 1536 × 1024<br>1539 × 1022<br>1536 × 1024<br>1537 × 1023 | 4 × 4 | in-betweens still have a black background |
| 11 | Deathknell | `boss-08-gravebell-phase1-granular-16frame-alpha-v1.png`<br>`boss-08-gravebell-phase1-inbetweens-16frame-alpha-v1.png`<br>`boss-08-gravebell-phase2-granular-16frame-alpha-v1.png`<br>`boss-08-gravebell-phase2-inbetweens-16frame-alpha-v1.png` | 1280 × 1280<br>1254 × 1254<br>1280 × 1280<br>1274 × 1235 | 4 × 4 | phase 1 in-betweens still have a black background |
| 12 | Sunfang | `boss-09-solar-hydra-phase1-granular-16frame-alpha-v1.png`<br>`boss-09-solar-hydra-phase1-inbetweens-16frame-alpha-v1.png`<br>`boss-09-solar-hydra-phase2-granular-16frame-alpha-v1.png`<br>`boss-09-solar-hydra-phase2-inbetweens-16frame-alpha-v1.png` | 1280 × 1280<br>1254 × 1254<br>1280 × 1280<br>1254 × 1254 | 4 × 4 | in-betweens still have a black background and loose bits |
| 15 | Conductor | `boss-10-omega-heart-phase1-granular-16frame-alpha-v1.png`<br>`boss-10-omega-heart-phase1-inbetweens-16frame-alpha-v1.png`<br>`boss-10-omega-heart-phase2-granular-16frame-alpha-v1.png`<br>`boss-10-omega-heart-phase2-inbetweens-16frame-alpha-v1.png` | 1280 × 1280<br>1254 × 1254<br>1280 × 1280<br>1254 × 1254 | 4 × 4 | in-betweens still have a black background and loose bits |
| 2 | Redlash, **last** | `boss-01-bloodstar-phase1-4frame-alpha-v4.png`<br>`boss-01-bloodstar-phase2-4frame-alpha-v4.png` | 1254 × 1254 | 2 × 2 | loose bits in all poses |

- **Keep the odd sizes** such as 1261 × 1247. Give the sheets with a black background a transparent one.
- **The two secret bosses use the same sheets:** Blight uses Sunfang's and Requiem uses the Conductor's. They need no art of their own.
- **The Conductor is the final boss** and the most important picture in the game. In the story, the machines have taken over Mara, a person the pilot knows.
- **Redlash comes last** because 40 extra mask files follow its exact outline. The smallest shift shows.

## Handing it over

- Save new sheets in a new folder, `art-drop/boss-polish/<boss name>/`, with **the same file names** as the originals.
- **Do not change** any game file: nothing in `assets/`, no `.js`, `.html` or `.css`, and none of the files with `mask`, `weakpoint` or `fragment` in the name. Claude makes the break-off parts and masks again from the new art.
- If you can push to GitHub, use a branch called `boss-art`. Never push to `main` or `gh-pages`.
- With each boss, say in one or two sentences what changed and which poses you are unsure about.

## For the assistant that installs the art

- Give the new sheet a new version number in its name, change the reference in `game.js`, then rebuild its parts with `node tools/build-destruction-sprites.cjs --match=<part of the file name>`. It writes the body and part sheets, `assets/destruction/manifest.json` and `manifest.js`.
- Redlash is not in that tool. Its parts are in `assets/bosses/weakpoint-atlases/`.
- The glow masks of Undertow, Shatterwing, Deathknell and the Conductor, and the Encyclopedia portraits in `assets/bosses/field-guide-portraits.png`, have to match the new art too.
- Checks: `tools/verify-destruction-sprites.cjs`, `verify-destruction-runtime.cjs`, `verify-detachable-parts.cjs`, `verify-boss-polish-v228.cjs`, `verify-touch-controls.cjs` and `verify-game.cjs`. Then look at every pose, whole and with each part broken off, on the computer and on the tablet.
