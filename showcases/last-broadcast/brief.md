# The Last Broadcast

A short Call of Cthulhu 7th Edition investigation for four investigators. Allow about twenty minutes at the table. This is the Keeper’s brief. Share only the tide chart and information the investigators earn. The opening is paused. Wait for separate permission to begin play.

## Opening at Greyhaven

**Wednesday, 19 October 1927, 18:30.** The launch *Wren* disappeared three days ago with three people aboard. In the customs office two portable receivers crackle in unison. A woman counts off three names. The harbormaster pulls the plug on his desk radio. The counting continues on the two battery sets.

Ask which investigator recognizes the voice and why. Show the port tide chart. Give the party time to read it. Do not read the station log aloud.

| Investigator | What they bring | Personal lead |
| --- | --- | --- |
| Eleanor Shaw, radio engineer, ES | Electrical Repair 60, Mechanical Repair 55, Listen 45, Sanity 55 | She installed the tower transmitter. It was never wired to receive. She carries one spare radio. |
| Ruth Bell, reporter, RB | Persuade 55, Psychology 50, Library Use 55 | Her editor has a signed statement that the *Wren* never sailed. She recognizes Cole’s signature. |
| Leon Price, medic, LP | First Aid 65, Medicine 50, Dodge 40 | The technician called him about a burn just before the line failed. He has no Locksmith skill. |
| Tomas Reed, surveyor, TR | Spot Hidden 50, Navigate 60, Listen 45 | He surveyed these steps. He carries the second spare radio. |

## What happened

Cole changed the posted tide time to keep the ferry service open. The *Wren* ran aground. The crew climbed into the upper gallery of the sea caves. Their voices are coming through a transmitter that repeats tomorrow’s rescue call. A fourth voice is learning their names. Anyone who answers it teaches it a voice it can use inland.

The chart says to leave the lower landing by 19:10. The actual cutoff is **18:50**. Track time privately. Allow five minutes to reach North Point, five to set up a rescue, and five for a costly failure or detour. Ordinary conversation costs no full interval. At 18:50 close the lower route. A line from the headland can still reach the upper gallery. Never make a single failed roll block the investigation.

## Scenes and choices

1. **Harbor office.** Prompt Tomas for Spot Hidden if he studies the correction strip. Success reveals the original cutoff. A Hard success also finds a pressure mark from Cole’s stamp. On failure he sees the tide over his survey mark outside. He can measure it at a cost of five minutes. Ruth can confront Cole. Use native opposed Persuade against Psychology if he resists. If she wins, he admits the alteration and hands over a route sketch. If he wins, he still sends them to the station to stop the signal. His motive remains uncertain.
2. **North Point Station.** Preview privately, then activate the station for everyone. Ada Marsh, the technician, has 7 of 11 HP. She has the service key and fears opening the way for the voice. Leon can tend her injury. A successful First Aid check earns her trust. On failure she still offers the key if someone stays with her. Listening to her account or warning Cole by radio is another way to earn it. Unlock and open the actual east door only after establishing access. If someone asks Leon to pick it, report his missing skill and offer another approach. Leave his inventory intact.
3. **Receiver and dynamo.** A repair separates three human voices from the fourth and gives the safe route. On failure the carrier fades. Eleanor can accept a delay and trace the aerial, spend Luck if allowed, or propose a push by bypassing the transformer. Before a push warn that a second failure cuts power. Ask the Keeper and player to decide. Use the original card. A dark station still has two battery sets. Ada resists by force only if someone tries to wrench the live switch from her. Give the defender a choice. Handle the exchange and any injuries natively.
4. **Cave steps.** Follow the east door onto the steps and take the high fork. Route each token through the open door before turning. Keep the crew hidden until a witness sees the upper gallery. Reveal Gus Pike, Ben Lee and Nell Ward there. Let the players establish any personal connection. The gap is six feet across with an iron ring on each side. The crew has a rope. Resolve the party’s plan and move each rescued sailor separately. Track the tide and note any imitating voice. Ask who goes and who stays. Only witnesses who see an extra shadow repeating their gestures face a private native Sanity check for 0/1d6. Use the reason *Fourth shadow at North Point*. Check prior loss before resolving each witness. Keep the identities and results private. Let the Keeper manage further checks and consequences. Never roll for a predetermined number of people simply to demonstrate a feature.

## Endings

- **Evacuate.** A warning gets the quay cleared. The lifeboat crew can attempt the upper rescue at slack water. The last call names someone in the crowd.
- **Cut power.** The station goes silent. A receiver still whispers on its batteries. A party that found the high route can guide a line rescue without replying.
- **Follow the signal.** Three survivors wait above the landing. If the investigators call back to the fourth voice, one survivor answers in the caller’s voice. Otherwise the extra shadow remains on the cave wall.

Combine plans when the players make them work. Close with the names of those rescued, the cost, and the unanswered question. Record actual decisions, who escaped, both power states and the last battery transmission (or silence) in the private journal after the final beat. Do not claim an ending until the party chooses it.

## Operator notes

Use a disposable copy of the verified opening. Connect the Keeper and Tomas’s player in front. Use [broadcastControls](../../tests/live/broadcast-controls.mjs) to sign in the other three owners in the background. Before a public contest verify Ruth is online. Start Cole’s roll with the Keeper, then resolve Ruth’s side as her player. Never substitute a Keeper answer if the player disconnects. Use the audited call helper for MCP operations and track native Keeper choices separately. For a solo rehearsal the operator can play those roles. Leave the sidebar on the observer’s chosen tab. Pause for decisions. Attribute spoken dialogue to the correct token and respect whispers. Wait for the screen before narrating a changed result. Use real rolls during play. At the start, explain that lower is better and introduce all four specialties. Offer one clear decision at a time and accept other plans. Avoid repeating a confirmation while a card is pending. Use frame for the shared map or a visible subject after a scene change. Follow the chosen speaker with say for public dialogue. Report only clues earned. Keep the witness cards private and let the Keeper choose what to disclose.

The [preparation script](../../tests/live/broadcast.mjs) builds the two illustrated scale plans, nine actors with [original generated portraits](cast.png) and visible nameplates, linked tokens, two radio Items, a locked door, the public chart and the private log. The cast has scenario-specific skills and characteristics. The transmitter and harbor loudspeaker indicators are separate Foundry tiles. Use powerOff only for the device that the party actually disconnected. Other equipment and furniture are illustrations. The service door is a Foundry wall. The radios are props. Neither the signal nor the clock runs automatically. See [local preparation](../README.md#the-last-broadcast) for the builder and rehearsal commands and [Milestone C](../../agents/system-adapters/milestone-c.md) for test scope and native handoffs.
