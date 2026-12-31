---
name: adventure-publication
description: Prepare D&D 5e actor and item sources for a personal offline Foundry Adventure package.
---

# Adventure publication for dnd5e

Load only with `foundry-adventure-publication` for this system. Skip for live sheet edits and journal-only work.

Use the agreed 2014 or 2024 rules and target dnd5e version. The tested profile is 6.1.2 with 2024 sources. Use `dnd5e.mechanics-design` for new recommendations only. Preserve approved numbers. Verify differences for other versions against native examples.

- Map the six scores into `system.abilities` (lowercase abbreviations, numeric value and save proficiency). For NPCs supply `type: "npc"`, `system.details.type.value`, alignment, CR, `attributes.hp` with value/max/formula, AC calculation or override, movement speeds, hover and senses. Preserve traits, damage and condition immunities, languages and skills. Start at the agreed preparation values.
- Put approved art in `img` and `prototypeToken.texture.src`. Preserve size, disposition and sight. Link recurring individuals, keep independent opponents unlinked where intended and use the GM's chosen starting visibility. Never infer token placement from actor inclusion.
- Use embedded `items` with stable IDs. Include `system.source.rules`, native types and complete action entries in `system.activities` keyed by each literal 16-character activity ID. Use the same ID in `_id`. Separate saves, attacks, healing and optional damage rolls. Check activation, range, target, ability, proficiency, damage base, bonus, damage types, uses and consumption. A calculated modifier must only be added once. Include approved prose for conditional or manual effects.
- Check prepared AC, HP, saves, attack bonuses and damage formulas against the manuscript. Compare independent token state, resource use and item sheets on import. Flag any unverified activities. Confirm references to any compendium outside dnd5e with the GM.
