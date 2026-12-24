# The Bell at Broken Watchtower · Local build record

[Adventure brief](bell-at-broken-watchtower.md) · [Roadmap](../roadmap.md#system-adapters)

**First build.** For the current paused world use the [rebuild after B.8](showcase-rebuild.md). The local authoring session and separate restore check both ended cleanly. The game is paused at the Copper Kettle. No public demonstration, handout delivery, initiative roll, spell use, combat, healing or reward transfer has taken place. No hosted server was contacted. The local world and its private manifest are separate from version control.

The build used Foundry 14.371, D&D 5e 6.1.2 with 2024 defaults, Concordium module 0.8.0.1 and adapter 1.3.0. The server listened on loopback. Both the GM and one independent test player ran headlessly. Each session identified the disposable world through `describe_capabilities` before authoring or inspection. The normal Concordium companion server, built-in guides, MCP tools and module were used. No existing campaign or actor data was imported as a finished adventure.

## Preparation evidence

| Step | How it was done | Verified result |
| --- | --- | --- |
| Character setup | Concordium created both blank character records, set scores, started advancement, granted inventory, prepared spells and allocated starting slots. The operator answered choices in native D&D dialogs. | Both humans reached fifth level. The player could select each linked PC in all three scenes. |
| Nessa Vale | Criminal, rogue, Thief, Human with Skilled. Took average HP. | 38 HP, AC 16, Dexterity 18, Stealth +10, Investigation +8, shortbow +7, 12 arrows, dagger, studded leather, thieves’ tools and a healing potion. |
| Ivo Ash | Sage, wizard, Evoker, Human with Skilled. Intelligence reached 20 after both increases. A reviewed character update corrected it to the specified 18. | 32 HP, AC 12, Arcana +10, Investigation +7, spell DC 15, two available third-level slots, prepared Hold Person, Fire Bolt and Minor Illusion. Crystal focus and a legacy Spellbook from the installed items pack. |
| Artwork | Original vector artwork rendered locally. Uploaded and browsed with Concordium. Used the returned paths on levels, actors, token placements and an image page. | Ten PNGs compared byte for byte, including three 1800 × 1200 maps, three portraits, three shield emblems and the seal. All token textures loaded. |
| Access and journals | Native Markdown, image page, ownership and map note operations. Reopened the three editable pages and compared their source. | The player has Observer on the letter and seal, can see the pin, and lacks access to the captain’s orders and private debrief. No permanent default access was granted. |
| Scenes | Used document batches for scenes, levels, lights, walls and doors. Used exact token and level references for readiness. | Private GM previews left the player at the inn. Both clients then inspected each map for setup. All three readiness reports had zero findings. The courtyard door is closed. The cell door is locked. |
| Encounter | Staged both PCs and two unlinked copies of one humanoid Guard. Placed Orin and the hidden reserve outside combat. | Four participants, no initiative, round zero. Guards have 11 HP each, AC 16, Wisdom save +0, passive Perception 12 and a spear. The player sees both guards and Orin, while only the GM can see the reserve. Silk is the pending trade-good reward. |
| Restore | Shut down first, saved an offline copy, then started a separate headless server from the copy. | Same references, owners, asset bytes, encounter, starting HP, slots, door states and selected scene. Neither hero is targeted or selected. Both clients and servers closed. |

## Limitations and operator decisions

These observations describe the initial build. The [follow-up checks](showcase-checks.md) verified the Feather Fall and scene readiness fixes on separate copies and document which native choices remain.

- No extra GM clarifications were required. The brief delegated ordinary character choices. Native advancement choices included the backgrounds, class skills, expertise, languages, weapon mastery, average HP, subclasses, ability improvements, Human traits and Sage spells. These remain interactive. The preparation test did not bypass MCP by writing Foundry documents from browser scripts.
- The inventory extension for **Feather Fall** returned an interpretation error. Its owned item detail and native sheet independently confirmed a first-level, always-prepared spell. Its activities were present. No cast was attempted. The other required spells and the third-level Hold Person setup were verified.
- Scene readiness alone missed the opaque cell. The original walls hid Orin. Concordium updates made the bars transparent to sight and light while preserving movement blocking and the lock. Rechecked both views.
- The player control check selected tokens without moving them. Door interaction, actual movement, handout presentation, combat outcomes, narration and end-of-session cleanup remain for the observed run. Restore the paused baseline for a repeat. Keep native GM decisions and observed outcomes separate from automation.
