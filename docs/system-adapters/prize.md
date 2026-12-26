# The Prize Is Probably Safe

Build an original 45–60 minute Dungeon Crawler Carl adventure in a blank local Foundry 14 world with Concordium. Use the independent 2.0.0 system and no premium packs. This is a GM brief. Share only the two player pages. Prepare and verify, then stop paused on the first map before the first line. Play copies only.

## Premise

The last two shoppers in Hush Department Store have won an emergency evacuation. Unfortunately the store classifies one of them as a return. Courier Mira Lane knows the delivery routes. Mechanic Kit Rusk can stop a two-ton press with a butter knife if someone can keep the cashier talking. Their rival Jo Pike, who left them behind upstairs, is the person in the press. The players can save her, beat the closing bell, or turn the entire promotion against the store.

## Preparation

Call describe_capabilities, get the Carl, content and combat guides and check bounds before writing. Use a fresh world named prize-floor. Stop on ambiguity, reconcile from stable IDs after interruptions. Keep an ID manifest and archive the closed, verified world and its campaign assets together. Never archive credentials.

Use the following build data. Cast order matches the nine square icons in a three-by-three atlas, read left to right. Indices 7 and 8 depict the bronze box and medal. Use distinctive original portraits with brass rims, a red register robot, a red porcelain host, a green clerk and a teal parcel van. Upload the icons, a ticket, wrench and two switch states. Reuse matching art on sheets, tokens and owned items. Each player owns just their crawler. Only the GM controls the supporting cast and vehicle. Link placed actors, show token names, enable PC vision and global light. Keep hidden actors and private notes out of player view. Record any native setup.

```json
{
 "cast":[["Mira Lane","pc"],["Kit Rusk","pc"],["Jo Pike","mob"],["Till 9","mob"],["Velvet","mob"],["Pip","mob"],["Dispatch","vehicle"]],
 "maps":[
  ["The Lost & Found",{"0":[2,5],"1":[2,7],"4":[10,5],"5":[6,7]},[7,4],[]],
  ["Oversize Returns",{"0":[2,5],"1":[3,6],"2":[10,6],"3":[15,5]},[5,5],[2,3]],
  ["Express Delivery",{"0":[3,4],"1":[3,7],"2":[4,7],"3":[15,6],"6":[4,5]},[11,4],[2,3]],
  ["The Quiet Counter",{"0":[3,5],"1":[3,7],"2":[5,7],"5":[9,5]},[10,4],[2]]
 ]
}
```

The maps are 20 by 12 squares, 100 pixels and 5 feet per square, no padding. Coordinates denote zero-based top-left squares. Each map lists positions keyed by cast index, then the switch position and hidden indices. Use original overhead illustrations of a claims lobby, two parcel conveyors with a central press, loading road with finish line and velvet saferoom with stairs. Keep the title and footer strips outside play with horizontal walls at y=1 and 11. Install a sight-blocking divider at x=13 from y=1 to 11 with a working closed gate between y=5 and 7. Switch the red LIVE tile to green SAFE and extinguish its red light when a gate is released. Initially lock the press and stair gates. Only activate the next map after the party crosses. Follow what the players actually see.

Use base stats 5/5/6/6/4 in Strength, Intelligence, Constitution, Dexterity, Charisma order. Raise Mira's Dexterity to 8, Kit's Intelligence to 8. Level and floor 1, armor 2. Use public mob cards. Set Mira as Dispatch's driver, speed 2, armor 1 and driving target 2. Equip Mira with Driving 5 and Fast Talk 4, Kit with Repair 5 and Appraisal 4, high skills using Dexterity and Intelligence respectively, low skills using Charisma and Intelligence. Mark these as prior training for the checkpoint comparison. Use unopposed checks. Give Kit a ratchet and Till a receipt cutter as rank 2 Strength attacks, 1d6 plus 3 for impact. Give Mira ticket 007. Prepare these unowned world Items in order, leaving all three hidden from players.

- Passenger Pass, gear with ticket art.
- Bronze Parcel, bronze loot box with the linked Passenger Pass and a named Emergency Mint.
- No One Left on the Shelf, achievement linked to Bronze Parcel.

## Player pages

Create separate observer journals with editable Markdown from the next two blocks. Show the first on arrival. The second is available for inspection at the dock.

```md
# Receipt 007

One free trip downstairs. Offer expires at closing.

**Every item must be accounted for.** Passengers ride free.

If the register starts asking personal questions, ask for Pip.
```

```md
# Dispatch docket

Follow the center lane. Stop at the stripe until the gate turns green.

A signature from a live witness counts as proof of delivery. Merchandise cannot sign.

Returns travel by belt. People travel by van.
```

## Private floor manager log

Create a private editable GM journal from this section. Record decisions, time, hit receipts, passenger status and grant IDs separately. Start six chimes from closing. Announce a tick on entering each of the next three locations and for each costly mistake or deliberate delay. At zero the clerk pulls the express lever. The rescue route now requires a witness or the players must give up the prize. This changes the ending without blocking the stairs. Explain native checks and stakes first, let players decide, roll once, then inspect the card. Use GM-adjudicated difficulty, opposition and damage. These clocks and costs are scenario rulings.

### 1 · Claims, 8–10 minutes

Velvet announces, “Number seven! Congratulations. Please identify which one of you is merchandise.” Ask who takes the receipt. Pip keeps trying to turn it over. A careful reader spots a second signature line without rolling. Fast Talk can convince Velvet to stamp a blank witness line. Appraisal can expose the dotted outline of a person on the reverse. A failed attempt costs a chime and Pip whispers the same clue. Accept drawing or folding a convincing duplicate as another route. Pip opens the east gate. Ask which promise they intend to keep when time runs short.

### 2 · Returns, 12–15 minutes

Reveal Jo when someone calls out or studies the central belt. Her sleeve is trapped under the rollers. She offers to sign if freed. Turning off the red switch releases the belt but also opens the guard shutter. A careful Repair attempt suppresses the alarm. Failure still stops the press but the operator takes nine incoming points, before resistance. A wrench jam always works for a chime. Reveal Till on noise. It wants a stamped receipt. Let the players distract, negotiate, fight or drive past it. A direct rush under the raised shutter can leave Jo behind. Record who was rescued. Never make rescue conditional on one roll. A player who treats Jo as a passenger earns the achievement at the counter.

### 3 · Dispatch, 12–18 minutes

Show the docket. Reveal Jo here only if aboard. Reveal Till only if still in pursuit. Mira drives while Kit chooses to scramble the register, negotiate or use the ratchet. Move Dispatch along the center lane. Resolve Driving at the striped gate. Race the closing shutter or Ram an obstruction with separate native cards. Ask about braking before any collision. A failed maneuver costs a chime or an agreed hit. Resolve resistance and Health Bar per target and keep any ram aftermath a separate native decision. A negotiated delivery can bypass a fight entirely. For combat, use this active scene's actual tokens, adjudicate attack before damage and end combat here. If they abandon the van, honor a crossing on foot for a chime. The gate closes behind them.

### 4 · Saferoom, 13–17 minutes

Pip asks for a signature. Jo can sign as witness. Without her, surrender the ticket or persuade Pip to sign in exchange for reporting the press. A forged signature can earn passage but no rescue achievement. Check the GM's award choice. Copy the achievement to the rescuer once, claim the linked box, confirm saferoom access separately, then open it. Verify medal, pass and mint, no box and no duplicates. A mint may restore one slot only if the GM approves and consumes it. Record whether the pass leaves room for someone else. Release the gate and descend. Ask which name to leave on the claim slip.

Verify the independent floor checkpoint for each exiting PC only after confirmation. A short demo alone does not justify a two-hour check or grant a level. Rehearse the session button separately in a disposable test. Record counters and marks. End on Pip sorting a fresh receipt printed with the players' own names.

### Review before play

Check all links, image loads, aliases, walls and both permissions. Reopen every journal editor. Save paused. From separate copies rehearse a rescue with the van and a shortcut without Jo. Compare grants, marks, counters, token visibility and gate state on both owners' clients. Do not promote a played copy to the opening.
