---
name: spell-follow-up
description: Cast Hold Person or resolve its linked saves, paralysis and repeat saves.
---

# Follow Hold Person through its linked saves

Use with `dnd5e`. For advice stay offline. Confirm live capabilities and edition. Use only the original usage card. Keep ordinary saves and all other spells in the primary guide.

Before casting **Hold Person**, check sight, the 60-foot range, Humanoid type, available slot and concentration. A level 2 slot allows one target, plus one more for each slot level above 2. In 2024 play, check whether the caster already spent a slot to cast a spell this turn. The adapter does not track that limit. Review targets again after changing the slot in a native dialog.

For **Hold Person** only, when `inspect_save_card` and `resolve_save_step` are available, the GM can resume the original card after a pending `use_activity`.

1. Inspect with `messageUuid` from the original use. Check the recorded targets, audience, DC, resources, any automation and reaction choices. Never recast to resume.
2. Use the latest `result.expected` verbatim, the same `messageUuid`, one `targetUuid` and the offered `step`. Roll `initial` only for an authorized defender. Respect player rolls. Check each target’s `creatureType` and `paralysisImmune`. If the type is unknown or a custom rule applies, review the native sheet. Resolve the required saves before using `apply` once per eligible failed defender. Never apply paralysis to a successful defender.
3. For each affected defender use `repeat` only at that defender’s turn end. Check linked dice before advancing. On success use `release` for the specific effect and recheck everyone else. Avoid clearing an unrelated condition. If `canFinish` is true, the GM can end the remaining concentration with `finish` and no target. Neither a successful save nor an exit alone ends other targets’ effects.
4. Inspect again after each write or interruption. Stop on conflicting records, missing effects, no applicable next step, unsupported privacy, a pending resistance choice or a change outside this workflow. Use native controls for nonstandard modifiers, reactions, immunity, duration or other spells. Verify turn and effect ownership before resuming.
