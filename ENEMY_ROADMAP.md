# Starfighter enemy roster roadmap

Start with the **Wake Jackal**. First Flight teaches the pilot to fire forward while the Force Pod covers the rear. A raider that visibly flies past and comes back gives that skill a purpose in an ordinary wave. Its first pass also gives a pilot with only the starter cannon a clean shot.

All four enemies are playable in the campaign and Dev Lab. [Current enemy roles](PLAYER_GUIDE.md) · [Sprite poses](ART_HANDOFF.md)

## Production order and first encounters

| Order | Enemy and Story debut | What the pilot sees | What the pilot can do |
| --- | --- | --- | --- |
| 1 | **Wake Jackal** · Mission 2, Cinder Rail | The hooks launch two curved bolts at a marked spot. The courier boosts past, banks and fires two spikes down one row. At the left wall it sets up in front. | Shoot it as it brakes, dodge the marked spot, then flip the Force Pod toward the nose flash or stay off the burst row. |
| 2 | **Bell Tender** · Mission 3, Pelagic Trench | A carrier pays out a spined buoy on a winch. Three lights on the anchored buoy count up to one expanding pressure wave. Four arc marks show its reach. | Kill the carrier before release, shoot the buoy to break the wave, or move past its reach and steer around the open vanes. |
| 3 | **Iris Scarab** · Mission 5, Iron Orchard | The petals spread before a straight shot. The muzzle then turns toward your new position for a second shot. | Keep moving or block both shots. Charge as the Scarab brakes and release into the exposed body for full damage. |
| 4 | **Splice Moth** · Mission 7, Necropolis Relay | The Moth trails a damaged ordinary ship and turns both dishes toward it. A short dashed link gathers between them for 1.1 seconds before the Moth restores up to two missing hull points. Each Moth gets one repair attempt. | Tap the Moth with the cannon to interrupt the repair, or finish its ally before the pulse lands. The space between the two ships is safe to cross. |

## Wake Jackal playtest

The solo pass is playable after the Cinder Rail elite. The paired pass debuts after the Crystal Vesper elite in Mission 4. Both have shortcuts under **Dev Lab → Level Approaches**. For a clean comparison, select the standard cannon at level 1, turn missiles and Bits off, and set Force to Off for the first-pass test or Red for the paired test.

1. **Read the first pass.** Land two starter hits on the tucked-hook silhouette before the volley. On the next attempt, wait for the pink brackets, then move to watch the Hook Volley cross at your old position.
2. **Read the return.** Follow the bank and flip the pod toward the three dashes at the nose. The Wake Burst fires two blockable spikes 0.2 seconds apart after a half-second warning. Try a one-row dodge, then hold the left edge on a separate pass to see it set up in front.
3. **Try the pair.** In Crystal Vesper, stay between the ships and tap Fire with Red mounted at the rear. Both ships should take damage on the same trigger pull.
4. **Watch a fresh pilot.** Can they tell the hooks charging from the nose charging and stay clear for the second spike?

After the first pass, Jackals recur in ordinary pressure and test waves. The next Jackal gets a random delay of 5.5–8.5 seconds of eligible combat after its predecessor leaves. Once it is due, the wave reserves the next available specialist slot until a nonleader wing or independent drone can bring it in. Recovery windows, elites and bosses keep their own pacing.

## Bell Tender playtest

The first Pelagic Trench pressure wave introduces the carrier. Under **Dev Lab → Level Approaches → Bell Tender / Buoy Drop**, start firing on approach and land four starter hits before the 0.6-second drop ends. On the next pass, let the three lights fill and shoot the anchored buoy as the ring travels. For the dodge, move beyond the four arc marks, then fly back through the space the ring has passed. The three vanes remain dangerous until they fold.

After the introduction, a Tender can replace a lone drone or the last wing in a formation during pressure and test waves. Allow at least four seconds between arrivals and wait for the previous carrier and buoy to clear. Each carrier lays one buoy. The vanes open after 0.4 seconds, the three lights fill in 0.5 seconds, and the ring takes another 0.5 seconds to travel 128 pixels.

## Iris Scarab playtest

The Scarab takes the first turret slot after the Iron Orchard elite. Under **Dev Lab → Level Approaches → Iris Scarab / Armor Window**, use the level 1 cannon and turn off Force, missiles and Bits. Tap through the closed petals and watch for silver chips. On a second pass, start charging as the Scarab brakes and release into the open petals. A full starter charge deals eight damage. The Scarab has seven hull points, rising to eight in Mission 7.

The petals open for 1.6 seconds. The first shot flies straight at 720 pixels per second after 0.5 seconds. At 0.6 seconds the Scarab aims at the ship and holds that angle. At 0.9 seconds the second shot leaves at 760 pixels per second. Try a single early dodge, then keep moving on another pass. A front Force Pod can block both shots.

After the debut, ordinary pressure and test waves can replace a turret with another Scarab. If the pilot crowds the entry edge, it takes an adjacent row and withdraws when it lacks room to fire. It skips the follow-up if the fighter is less than 220 pixels ahead when it takes aim. Only one Scarab can occupy a specialist slot at a time.

## Splice Moth playtest

- **Splice Moth** replaces an independent drone alongside a regular escort. The first Moth enters with a drone at two of four hull after the Mission 7 elite. Later Moths prioritize wounded ships and can switch targets until the link forms. Select **Dev Lab / Level Approaches / Splice Moth / Repair Pulse** to replay the pair. Land a cannon hit during the windup and check that the link breaks. Fly through the link in a separate pass to check that it reads as a repair effect.

Use the existing pressure and test waves for introductions and rotate which specialist gets the slot. Reserve the formation leader for its support drop and give pilots room to regroup before each boss. The current specialist budget is one at a time in missions 2–3 and two from mission 4 onward. When two roles overlap, stagger damaging attacks. A Moth can repair a ship during another enemy's warning. [Campaign wave schedule](stage-rhythm.js)
