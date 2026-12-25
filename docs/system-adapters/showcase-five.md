# The Bell at Broken Watchtower · Two-scene build

[Adventure brief](bell-at-broken-watchtower.md) · [Earlier rehearsal](showcase-rebuild.md) · [Roadmap](../roadmap.md)

**Closed and ready for GM review.** The opening is paused at the Copper Kettle. The narrated adventure has not started. The previous world and its baseline remain separate.

## Build record

The operator paired a private companion with a fresh local Foundry 14.371 world running D&D5e 6.1.2, 2024 rules, adapter 1.4.0 and the extracted module package 0.8.0.4. All authoring and checks used a loopback connection. The first capability check confirmed the world and system. The only initial scene was Foundry’s welcome scene, now outside navigation. Initial actors, items, journal entries and combats were empty.

Reused the authoring and drawing code. Generated new assets and a new compendium index. Concordium created the world documents, equipped both heroes, uploaded nine files verified byte for byte, staged one encounter and set player access. The operator handled D&D’s native advancement choices in the GM client, including class, background, species, subclass, expertise, spell and ability choices. Both level-five heroes passed 23 goals each, including a repeat after restore. The spellbook item comes from the older equipment pack. The two linked heroes have one placement each per scene. The chamber and courtyard share a 31 by 12 grid, one functional arch, a locked cell, two independent guards, a hidden reserve and Orin.

## Verification on disposable copies

| Priority | Action | Result |
| --- | --- | --- |
| Active combat | Started the staged encounter via MCP. Displayed Foundry’s combat tracker on both clients. Applied paralysis as a test condition and moved the affected watchman through the arch to exercise token persistence. Advanced a turn. | The GM and player agreed on the active encounter, round and combatant. One token and one roster entry retained the effect. The other guard was unaffected. No guard copy was created. |
| Attribution | Published Nessa’s skill check, a named guard’s save and Ivo’s ability check. Compared the rendered sender, token, author and result on both clients. | The character or token is the speaker. The GM is still the author. A GM-only roll left the player a generic private-roll indicator with no speaker identity for the character or dice result. Omitting the audience created no message. |
| Lighting | Tested ordinary sight with zero unlit range, global light off, both lights and the door. Checked the player’s visibility separately from the GM’s. | The closed arch hid both guards. Extinguishing the lantern removed player sight of the drain. Near the open arch, either light could reveal the guards. With both off the guards disappeared. The reserve stayed hidden. All 20 initial path and visibility predictions matched. |
| Letter | Reopened the editable journal pages and delivered the seal and letter to the player. | Four separate paragraphs rendered at four different vertical positions. The initials spell BLUE. The captain’s pages remained private. This is an authoring change that preserves native Markdown. |
| Key | Created the illustrated loot item on Nessa, repeated the pickup check, then tested the lock in the copy. | Both clients saw the same item and artwork with quantity one. A check of the linked actor at the cell confirmed possession before the GM opened the door through Concordium. The key has no automatic unlock behavior. |

The source suite passed 169 tests. The independent packaged Watchtower live regression also passed. The showcase checks used headless GM and player clients. The first verification scripts needed adjustments for the new map names, Foundry’s separate speaker and author labels, private-roll placeholders, animated movement and light passing through the arch. Corrected checks passed on the local copies. There were no unresolved document writes.

## Handoff

Restoring the frozen world confirmed the paused inn, zero dice rolls, unrolled initiative, four combatants at round zero, 12 arrows, full spell slots and no key. The illustrated key is created only on discovery. Confirm the active encounter and open the tracker on both clients before combat. Keep private facts out of character narration. State who handles a dialog before it opens and verify outcomes before describing them.

The operator’s local folder contains the baseline, launch controls, media, manifest and test evidence. No hosted world was used. An end-to-end observed playthrough, including the alarm, rescue and ending, still awaits the GM. No automatic rules resolution or cross-scene combat support was added.
