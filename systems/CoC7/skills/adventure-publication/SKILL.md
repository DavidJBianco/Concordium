---
name: adventure-publication
description: Prepare Call of Cthulhu 7e NPCs, creatures and items for an offline Foundry Adventure package.
---

# Adventure publication for CoC7

Load only with `foundry-adventure-publication` for this system. Skip for live sheet edits and journal-only work.

Identify era, system version, language and Classic or Pulp choices. The offline trial covered CoC7 9.2. Use `CoC7.mechanics-design` for proposed difficulty or threat changes only. Seek Keeper approval for conversions, Sanity loss, vulnerabilities and encounter balance. Never silently translate another game's DCs or damage.

- Choose `npc`, `creature` or `character`. Map approved `system.characteristics` entries str, con, siz, dex, app, int, pow and edu to numeric `value`. Check `system.attribs` HP, MP, SAN, Luck, armor, movement, build and damage bonus with the target sheet's automatic calculations.
- Embed `skill` items with stable IDs and the approved base and value. Check specialization, combat and push properties. Investigator creation adjustments differ from NPC skills. For `weapon` items set `system.skill.main.id` and name to the matching embedded skill. Preserve range bands, damage expressions, ammunition and damage bonus switches. Cross-check all links after import. Set appropriate `item` descriptions and quantities for ordinary gear.
- Preserve native descriptions, tokens, portraits, privacy and approved starting state. Separate GM-only threat details from handouts. Verify skill percentages, linked attacks, derived values and Keeper-only content in a clean world. Flag external compendiums, unknown settings and any untested effects.
