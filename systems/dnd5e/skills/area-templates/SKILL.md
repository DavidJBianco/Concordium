---
name: area-templates
description: Place or optimize a spell area at a specified point, hit targets or spare allies.
---

# Place a D&D area template

Use with `dnd5e`. Confirm the caster, audience and intended targets. A preview never authorizes a cast.

## Area templates

1. Default to `use_activity` and the GM’s native placement for any template without a specified center or goal. Tell the GM to select **Place Measured Template** and click the canvas. Check `placement` and `templates`. Pre-cast targets can differ from the creatures inside. If placement is unconfirmed, inspect the actual map and use the existing card to place it if missing. Never spend another slot for the same cast.
2. For a directed sphere check for `preview_template` and `cast_template`. Resolve an exact caster token, owned spell, activity, slot and card audience. The map Region is public. Use the same scene and level. Resolve names and party membership explicitly. Include the caster in avoidance when appropriate. Clarify ambiguous numbering, facing or order.
3. Preview with those IDs and `placement`. For “five feet behind Guard #3” send `{"kind":"relative","tokenUuid":"<guard token UUID>","behindFeet":5}`. This extends the caster-to-guard line from the guard’s center. For exact map pixels use `{"kind":"point","x":1750,"y":1050}`. For tactical placement use `{"kind":"optimize"}`. Set `prefer` to the goblins to maximize, `require` to mandatory hits, `spare` to party members or others who must remain unharmed and `avoid` only to those required outside the area. These arrays contain token UUIDs. Search tests square centers and intersections. Never relax impossible constraints silently.
4. For “spare Mira” or “avoid harming our party” use `spare`. The preview automatically considers Sculpt Spells for eligible casters. No separate feature request is needed. Treat `avoid` as strictly outside, including when the GM declines shaping. Reserve `protect` for someone specifically required inside and protected. Sculpt Spells requires an eligible evocation, a source-verified feature and at most one plus the cast level in other visible creatures. Confirm actual caster sight with the GM, including darkness and special senses. Never infer it from GM vision. Use manual adjudication for other exceptions.
5. Review `inside`, `affected`, `protected`, `collateral`, slot, distance and center privately. Name everyone who would rely on Sculpt Spells in the preview. Confirm unexpected risks with the GM. After authorization pass `subjectUuid` and `planId` to `cast_template` once, adding `confirmSight: true` for confirmed protection. Plans expire after five minutes and must be refreshed after changes. Inspect chat, resources and Region on uncertainty. Do not replay.
6. Use the linked card and check every recipient. Sculpted creatures count as successful saves with zero damage for this supported spell class. They stay inside the Region and are omitted from card recipients. No immunity is installed. Avoid applying separate damage or effects to them. Check other modules and resolve the remaining saves and damage separately.
