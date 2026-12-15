# Starfighter enemy roster roadmap

The **Dark Bestias** are living organisms that absorb technology from the worlds they attack. Give each regular enemy a short callsign that describes its silhouette or its signature move. Pair it with a role in the Field Guide so pilots can look it up by either name or behavior.

Needle (Armor Piercer) and Crosscut (Interceptor) use the existing turret and wing sprites. The four enemies below have their own sprite sheets and Dev Lab drills.

Start with **Backbite**. First Flight teaches the pilot to fire forward while the Force Pod covers the rear. A raider that visibly flies past and comes back gives that skill a purpose in an ordinary wave. Its first pass also gives a pilot with only the starter cannon a clean shot.

[Current enemy roles](PLAYER_GUIDE.md) · [Sprite poses](ART_HANDOFF.md)

## Production order and first encounters

| Order | Enemy and Story debut | What the pilot sees | What the pilot can do |
| --- | --- | --- | --- |
| 1 | **Backbite** · Mission 2, Cinder Rail | The hooks launch two curved bolts at a marked spot. The courier boosts past, banks and fires two spikes down one row. At the left wall it sets up in front. | Shoot it as it brakes, dodge the marked spot, then flip the Force Pod toward the nose flash or stay off the burst row. |
| 2 | **Angler** · Mission 3, Pelagic Trench | A carrier pays out a spined buoy on a winch. Three lights on the anchored buoy count up to one expanding pressure wave. Four arc marks show its reach. | Kill the carrier before release, shoot the buoy to break the wave, or move past its reach and steer around the open vanes. |
| 3 | **Echoshell** · Mission 5, Iron Orchard | The petals spread before a straight shot. The muzzle then turns toward your new position for a second shot. | Keep moving or block both shots. Charge as the Echoshell brakes and release into the exposed body for full damage. |
| 4 | **Stitchwing** · Mission 7, Necropolis Relay | The Stitchwing flies ahead of the pack, stops and charges for 1.1 seconds. One pulse heals every wounded ship within 180 pixels by up to two hull points. | Land a hit on the stationary Stitchwing to stop the entire heal. You can fly through the circle safely. |

## Backbite playtest

The solo pass is playable after the Cinder Rail elite. The paired pass debuts after the Crystal Vesper elite in Mission 4. Both have shortcuts under **Dev Lab → Level Approaches**. For a clean comparison, select the standard cannon at level 1, turn missiles and Bits off, and set Force to Off for the first-pass test or Red for the paired test.

1. **Read the first pass.** Land two starter hits on the tucked-hook silhouette before the volley. On the next attempt, wait for the pink brackets, then move to watch the Hook Volley cross at your old position.
2. **Read the return.** Follow the bank and flip the pod toward the three dashes at the nose. The Wake Burst fires two blockable spikes 0.2 seconds apart after a half-second warning. Try a one-row dodge, then hold the left edge on a separate pass to see it set up in front.
3. **Try the pair.** In Crystal Vesper, stay between the ships and tap Fire with Red mounted at the rear. Both ships should take damage on the same trigger pull.
4. **Watch a fresh pilot.** Can they tell the hooks charging from the nose charging and stay clear for the second spike?

After the first pass, Backbites recur in ordinary pressure and test waves. The next Backbite gets a random delay of 5.5–8.5 seconds of eligible combat after its predecessor leaves. Once it is due, the wave reserves the next available specialist slot until a nonleader wing or independent drone can bring it in. Recovery windows, elites and bosses keep their own pacing.

## Angler playtest

The first Pelagic Trench pressure wave introduces the carrier. Under **Dev Lab → Level Approaches → Angler / Buoy Drop**, start firing on approach and land four starter hits before the 0.6-second drop ends. On the next pass, let the three lights fill and shoot the anchored buoy as the ring travels. For the dodge, move beyond the four arc marks, then fly back through the space the ring has passed. The three vanes remain dangerous until they fold.

After the introduction, an Angler can replace a lone drone or the last wing in a formation during pressure and test waves. Allow at least four seconds between arrivals and wait for the previous carrier and buoy to clear. Each carrier lays one buoy. The vanes open after 0.4 seconds, the three lights fill in 0.5 seconds, and the ring takes another 0.5 seconds to travel 128 pixels.

## Echoshell playtest

The Echoshell takes the first turret slot after the Iron Orchard elite. Under **Dev Lab → Level Approaches → Echoshell / Armor Window**, use the level 1 cannon and turn off Force, missiles and Bits. Tap through the closed petals and watch for silver chips. On a second pass, start charging as the Echoshell brakes and release into the open petals. A full starter charge deals eight damage. The Echoshell has seven hull points, rising to eight in Mission 7.

The petals open for 1.6 seconds. The first shot flies straight at 720 pixels per second after 0.5 seconds. At 0.6 seconds the Echoshell aims at the ship and holds that angle. At 0.9 seconds the second shot leaves at 760 pixels per second. Try a single early dodge, then keep moving on another pass. A front Force Pod can block both shots.

After the debut, ordinary pressure and test waves can replace a turret with another Echoshell. If the pilot crowds the entry edge, it takes an adjacent row and withdraws when it lacks room to fire. It skips the follow-up if the fighter is less than 220 pixels ahead when it takes aim. Only one Echoshell can occupy a specialist slot at a time.

## Stitchwing playtest

Select **Dev Lab / Level Approaches / Stitchwing / Repair Pulse** to replay the Mission 7 introduction with two drones at two of four hull. Let the Stitchwing stop and finish charging. Both drones should show a green cross and full hull. On a second pass, hit the Stitchwing while the small ring fills. Both drones should remain wounded.

Later Stitchwings replace an independent drone and fly ahead of a group, favoring wounded ships. They stop after 1.25 seconds. The dashed circle stays fixed during the charge. Only live enemy ships inside at release receive repairs. The Stitchwing cannot heal itself.

Use the existing pressure and test waves for introductions and rotate which specialist gets the slot. Reserve the formation leader for its support drop and give pilots room to regroup before each boss. The current specialist budget is one at a time in missions 2–3 and two from mission 4 onward. When two roles overlap, stagger damaging attacks. A Stitchwing can repair a ship during another enemy's warning. [Campaign wave schedule](stage-rhythm.js)
