# Starfighter enemy sprite prompts

Attach the game's combat atlas to the art AI and paste **one enemy prompt at a time**. The magenta wings and orange drones in row three show the ship angle and metal finish. The first two cells of the bottom row show how an enemy's mechanism changes when it prepares to attack. [Combat sprite atlas](assets/combat-sprite-atlas.png)

## Wake Jackal

> Create one gameplay sprite of the Wake Jackal, a fast enemy raider in the side-scrolling arcade shooter *Starfighter: Last Signal*. Imagine a foundry courier stripped down to a needle nose and two oversized engines. Both engines curl back toward the nose like fishhooks. Leave a bold gap between the hooks so the ship is recognizable at 56 pixels wide, even in silhouette. Point the nose left and the exhaust right. Show a little upper armor, matching the third row of the attached atlas. Use charcoal gunmetal, chipped silver leading edges and one hot-magenta exhaust slit inside each hook. Give the metal crisp pixel clusters and a few bright bevels. Draw the neutral cruising pose with the hooks tucked close and their tips visible. Center the whole craft on a square, genuinely transparent PNG with clear space on every edge.

**Second pose.** Attach the approved sprite. Keep the nose and center hull fixed. Swing the two hooked engines outward so the tips clear the body and the space between them widens. This silhouette warns the player the Jackal is about to fire from behind. The game can mirror both poses for its return pass.

## Bell Tender

> Create one gameplay sprite of the Bell Tender, an unmanned minelayer from the flooded Pelagic Trench in *Starfighter: Last Signal*. Build it like a squat deep-sea diving bell with a blunt bow pointing left, one small exhaust pointing right, and a heavy ceramic dome above a dark open cradle. Two thick claws suspend a single ribbed iron buoy below the belly. Leave daylight between the buoy and the belly except where the claw tips grip it. Make that hanging weight the first thing a player sees at 60 pixels wide. Use worn ivory ceramic, dark teal steel and a small coral running light. Match the attached atlas's slightly elevated side view, hard pixel edges and top-left metal highlights. Show the neutral carrying pose, centered and fully visible in a square transparent PNG.

**Second pose and prop.** Lower the claws and spread their tips around the buoy, ready to let go. For the game export, provide the hull and jaws in both poses, plus the buoy as a separate transparent sprite. The game can attach that same buoy at the claw tips and detach it on release. Give the loose buoy folded and spread three-vane poses so the edge of its hazard is readable.

## Iris Scarab

> Create one gameplay sprite of the Iris Scarab, an armored machine grown in the Iron Orchard in *Starfighter: Last Signal*. Shape the hull like a heavy horizontal seedpod. Two thick shell petals, one above and one below, meet at the left-facing nose along a deep seam. Give each petal a blunt overlapping lip and a visible hinge near the tail on the right. The closed shell should have a compact oval silhouette that reads at 60 pixels wide. Use dark olive enamel, pale worn edges, plum-colored joints and a thumbnail of bare copper at each hinge. Follow the attached enemy atlas for the slight view of the top plating, clustered pixel shading and bright metal bevels. Draw the closed cruising pose, centered and fully visible in a square transparent PNG.

**Second pose.** Keep both hinge pins and the middle of the hull in place. Lift the upper petal and drop the lower one far enough to reveal a broad band of pale ribbed machinery and a small forward muzzle. The opening should read through shape at game size. The game supplies the shot and impact effects.

## Splice Moth

> Create one gameplay sprite of the Splice Moth, a repair craft scavenged from a dead communications array in *Starfighter: Last Signal*. Give it a thin left-facing fuselage and two oversized dish-shaped antenna wings. Mount one high and one low so their outer rims form a broad tuning-fork silhouette with a clear gap in the middle. Run a short exposed coil along its back. Use tarnished silver dishes, soot-violet housings and a narrow lavender light at each dish tip. Make the dishes large enough that their orientation reads at 60 pixels wide. Match the attached atlas's side-on flight angle, visible upper surfaces and crisp, shaded pixel metal. Show the neutral pose with the dishes spread apart. Center the complete ship on a square transparent PNG.

**Second pose.** Turn both dishes toward the same point ahead of the ship. Bring their tips visibly closer and expose the pale coil between them. The game draws the repair link to whichever ally the Moth chooses. Deliver the ship on its own.

## From approved art to a game sheet

Ask for one neutral PNG first. Give that exact image back to the AI for the second pose so it preserves the hull, camera, lighting and scale.

> Use the attached approved sprite as the model for both frames. Pack the neutral pose on the left and the warning pose on the right in a transparent 512 × 256 PNG. Each cell is 256 × 256. Anchor the same fixed point at the center of each cell, preferably the cockpit housing or main chassis joint. Preserve identical scale, leave clear margins around the moving parts, and keep every pixel outside the sprite transparent. The game adds projectiles, links and hit effects separately.

These are proposed per-enemy sheets. The existing atlas is the visual reference. Review each pair at its intended play size over the destination level before commissioning the next enemy. [Enemy roster roadmap](ENEMY_ROADMAP.md)
