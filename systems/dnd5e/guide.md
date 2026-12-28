---
name: concordium-dnd5e
description: D&D 5e sheets, checks, combat, spells, saves, damage and movement.
---

# D&D 5e in Foundry

Use with the combat guide for D&D 5e. For offline advice use the supplied edition and facts. For live work check `describe_capabilities` and the adapter profile. Confirm the world uses `dnd5e`. Check each actor and item's `rules` as well as the world default. Mixed 2014 and 2024 content is possible. Ask about unresolved choices. Use only advertised operations with the current `worldContext`. Never automatically resolve a follow-up.

Read sheet and roster data under `extensions.dnd5e`, including each inventory item's own extension. System operation replies have `delivery`, `execution` and `result`. The roll, card or HP data is under `result`. For an operation advertising eligibility, send its exact arguments to `query_system` with `eligibility: true` first when uncertain. Continue only on an eligible subject. For `requires_decision` ask the indicated person and check again. For `unknown` inspect Foundry. A positive check reserves nothing. Check again after changes. Treat `execution.pendingSteps` as manual. Use the specified card, decision maker and instruction. Never infer permission from a pending step. Reconcile partial and unknown outcomes before proceeding. On 5.3.x use Foundry itself for activities and linked damage cards.

- Inspect D&D5e spell slots (including pact slots), preparation, uses, recovery, defenses, concentration, effects and inventory activities before acting. Request `detail` of `system`, `effects` or `item` with its owned `itemUuid` for more. Join large JSON fragments using `nextOffset` as the next `offset`. Keep GM-only data private.
- When an activity has `type: "forward"`, use `forwardsTo` and `effectiveActivityId` to identify its mechanics. A free casting can still cost a limited use. `canUse` describes Foundry. For `requiresNative`, use the native sheet and verify resources afterward. Select a standard activity by ID only when its cost is intended. Check `extensionIssues` on the item for the affected activity index and inspect incomplete entries before acting.
- For an authorized D&D5e check or save, use the requested actor or token, `kind` and a supported `key` from its sheet.

For player character planning, creation, verification or advancement load `dnd5e.characters` before configuring or advancing. Keep ordinary sheet checks here. A plan alone never authorizes creation.

## Recover an interrupted turn

Use the original usage `messageUuid`. Choose **one** inspection. For a saving throw or spell requiring saves use `inspect_save_card` alone. For other activities use `inspect_activity_card`. Do not request both for the same evidence. Check caster, item, targets, linked attacks, saves, damage and effects. Resolve missing links, changed targets, repeats, resistance and `unmatchedSaves` with the DM. An `inspectionOnly` result authorizes no write. Only Hold Person supports `resolve_save_step`.

Verify actual ammunition, slots, uses, HP, placement and reactions separately as relevant. Never repeat a use or infer application from a roll. Stop when evidence suffices. For missing references or conflicting records read `recovery`.

For a disputed concentration or death save, check the relevant damage event, native sheet and automation first. If unresolved, follow `recovery` for one narrow history read. Look for prompts as well as rolls. A Constitution check alone cannot establish a concentration save. Reconcile later healing, stabilization, concentration changes and other damage before deciding what remains. Never request an extra save from silence.

## Ordinary checks and spell follow-up

Use `roll_actor_check` for authorized rolls. With `chat_recovery`, the combat guide’s optional `operationId` also works for posted checks and saves. For example, a rogue listening through a door makes a skill check with `kind: "skill"` and `key: "prc"`. Use `ste` for Stealth and `inv` for Investigation. Supply the exact token UUID as `subjectUuid` and choose the authorized audience. Let the system roll and post the named skill. Never substitute generic dice plus a copied modifier.

For a skill, pass an alternate `ability` only when the DM calls for it. For Strength (Intimidation) use `key: "itm"` and `ability: "str"`. Pass situational `advantage` and `disadvantage` independently so the system can cancel opposing sources. Use `modifier` only for a separate flat adjustment. Read the native `mode`, kept `d20` and total. A missing die or mode means it could not be identified. Never spend Heroic Inspiration automatically.

After changing Exhaustion, wait for the level and effects on the sheet to agree before rolling. Use Foundry for rests and confirm the resulting HP, spell slots and Exhaustion with `inspect_actor`. Check Hit Dice and feature recovery on the native sheet. A rest announcement alone changes nothing.

Before casting **Hold Person**, check sight, the 60-foot range, Humanoid type, available slot and concentration. A level 2 slot allows one target, plus one more for each slot level above 2. In 2024 play, check whether the caster already spent a slot to cast a spell this turn. The adapter does not track that limit. Review targets again after changing the slot in a native dialog.

For **Hold Person** only, when `inspect_save_card` and `resolve_save_step` are available, the GM can resume the original card after a pending `use_activity`.

1. Inspect with `messageUuid` from the original use. Check the recorded targets, audience, DC, resources, any automation and reaction choices. Never recast to resume.
2. Use the latest `result.expected` verbatim, the same `messageUuid`, one `targetUuid` and the offered `step`. Roll `initial` only for an authorized defender. Respect player rolls. Check each target’s `creatureType` and `paralysisImmune`. If the type is unknown or a custom rule applies, review the native sheet. Resolve the required saves before using `apply` once per eligible failed defender. Never apply paralysis to a successful defender.
3. For each affected defender use `repeat` only at that defender’s turn end. Check linked dice before advancing. On success use `release` for the specific effect and recheck everyone else. Avoid clearing an unrelated condition. If `canFinish` is true, the GM can end the remaining concentration with `finish` and no target. Neither a successful save nor an exit alone ends other targets’ effects.
4. Inspect again after each write or interruption. Stop on conflicting records, missing effects, no applicable next step, unsupported privacy, a pending resistance choice or a change outside this workflow. Use native controls for nonstandard modifiers, reactions, immunity, duration or other spells. Verify turn and effect ownership before resuming.

## Saving throws

- On a bridge with `structured_saves`, inspect the specific activity that calls for the save. For Ice Knife that is Shard Explosion. Use `save.abilities` for the defender’s permitted choices and `save.dc` for the target number. Ask which ability to use when the choice matters. `save.dcAbility` describes the source of the DC. Never infer the defender’s ability from it or from an older text label.
- For older summaries, inspect the item detail and check the activity’s `save.ability` and prepared DC against the native card. If the ability or DC is missing, check Foundry before rolling. Keep hidden DCs private.
- For an authorized ordinary save use `roll_actor_check` with the defender’s UUID, `kind: "save"` and the chosen ability key. This independent roll has no link to the activity card. Use the native card for an activity-specific `rollBonus`, linked outcomes or Legendary Resistance. Check for earlier rolls and prompts first. Use Foundry’s dedicated concentration and death save controls.
- Wait for every relevant save before applying damage. A pending preview can show full damage. Compare the linked results and final preview with the original defenders by token UUID, especially after retargeting. Apply `save.damageOnSuccess` only to that activity’s damage. Account for prior attack damage, rounding, defenses and any application already made.
- **Check effect recipients separately.** D&D5e 6.1.2 can leave successful defenders checked on the spell card. For each effect, check its `onSave`, the spell text and eligibility. In Targeted mode, leave only eligible recipients checked on the card itself. For Hold Person, uncheck everyone who saved. Changing canvas targets alone is insufficient. Skip Apply if nobody qualifies. If recipients cannot be verified, guide the GM through the card. Apply different recipient groups separately and verify each token's status and effect origin afterward. For repeat saves verify timing, remaining effects and the original activity.

## Weapons, spells, features and consumables

On a bridge with `attack_details`, use the chosen attack's `range.reach` for melee and `range.normal` and `range.long` for ranged or thrown attacks. Check units and any activity override. In older versions inspect the weapon source because the activity can show maximum range in both fields. Measure from the actual token. Check for nearby enemies, conditions, cover, range and exceptions. Decline an out-of-range shot before spending ammunition. Supply `advantage` and/or `disadvantage` for established situational sources. Both can be true. Ask the GM or open the native dialog when uncertain.

Read each `attackRolls` entry for the kept d20, actual mode, critical and fumble flags, linked message and target outcomes. A total of 20 alone tells you nothing about a critical. Recheck reactions before damage. Missing data or `attack: "not_confirmed"` requires checking the card. Never repeat a use just to get a roll.

Roll follow-up damage from the same usage card. For targeted Concordium attacks the linked damage card uses the latest associated attack's recipients. If no linked attack remains, Concordium cancels the damage card. Stop and inspect the original cards, ammunition and HP with the GM before continuing. Verify exact token UUIDs, HP and the damage preview before Apply, particularly after retargeting or changing scenes. If the preview differs, stop. Use the confirmed roll once against the intended token only after checking nothing has been applied. A save card, manual roll or changed selection may have different recipients.

1. For an authorized use on D&D5e, prefer `use_activity` when available. Inspect the subject and choose its own `itemUuid` and `activityId`. Ask about meaningful choices such as which weapon, target or slot. Pass a slot key like `spell3` or `pact`, or the listed `attackMode` and `ammunitionId` for a weapon. Never guess which resource to spend.
2. Omit `targetUuids` to use the current GM targets after checking them. For temporary targets pass exact token UUIDs on the viewed canvas. Check the result for restoration. Preserve intervening changes. Use `audience` of `public` for ordinary public GM rolls, `gm` for all GMs or `self` for the acting GM. This affects the usage card and supported attack roll. Check visibility before any follow-up.
3. Use `mode` of `auto` when choices are clear. Use `dialog` for GM configuration. Even auto can require native input. Tell the GM to watch Foundry for choices, templates or confirmation. A confirmed use may spend resources and still leave a roll, save, damage or effect on the card. Check chat and the sheet before continuing. If the outcome is unknown, never repeat the action to find out.
4. When native use is unavailable or incomplete, explain what remains and offer a manual fallback. With GM direction use `roll_dice`, compare against the target’s AC, roll damage and apply the agreed result. Account for anything Foundry already rolled, consumed or applied. Confirm manual edits before changing resources.

## Area templates

Default to `use_activity` and the GM’s native placement for any template without a specified center or goal. Tell the GM to select **Place Measured Template** and click the canvas. Check `placement` and `templates`. Pre-cast targets can differ from the creatures inside. If placement is unconfirmed, inspect the actual map and use the existing card to place it if missing. Never spend another slot for the same cast.

For a specified center, tactical goal or protected targets load `dnd5e.area-templates` before previewing or casting. Map Regions are public.

## Damage and corrections

For characters, read `zeroHP` even if HP did not move. `droppedToZero` calls for checking Unconscious and any exception. With `damageAtZero`, verify stability and record one failed death save, or two for a critical hit, only if still owed. For `massiveDamage`, have the DM check instant death first. Concordium uses the effective maximum and native damage before HP clamping. It does not declare death, change the tracker or clear conditions itself. Compare `deathSaves` on the sheet with existing rolls. Use the native sheet for maximum HP changes.

When `concentrationDC` is present, check whether Foundry has already prompted or rolled for that damage source. Damage absorbed by temporary HP still counts. In 2024 play the DC ranges from 10 to 30. On `checkConcentrationEnd`, check incapacitation and linked effects before requesting another save.

Read `result.evidence` after typed damage or healing. A confirmed `no_change` can reflect immunity or full HP. An `unconfirmed` result means check the sheet, chat and any native automation before deciding how to proceed. Do not repeat an uncertain operation. Where automation modules are active, verify what they have already applied before using a follow-up.

- “Deal 12 fire damage” means `apply_actor_damage` with the original amount, type and supplied properties for D&D5e. Use native handling for resistance, immunity, temporary HP and supported healing. Do not apply them twice.
- “Subtract 12 regular HP directly” means a GM-specified adjustment. Check current HP and use `set_actor_hp` with the observed `expectedHP` and intended final `hp`. Clarify ambiguous or already mitigated amounts. Never silently substitute direct edits for damage.
- Use `set_condition` for a supported status. Confirm resulting state. For undo, inspect for intervening changes, including later healing, and ask before overwriting anything changed. Preview undo applies only to recorded document fields. Restoring an HP number may leave other effects in place.

For a GM-approved single damage roll on the acting GM’s own self-only card with one active GM, `apply_actor_damage.source` can reserve the exact recipient. Verify the usage and linked damage card, amount, type, unchanged targets, reactions and automation first. Pass the damage `messageUuid`, current `expectedHP`, `expectedTemp` and `confirmedUnused: true` only after establishing it remains unpaid. A reservation records an attempt. Reconcile actual HP and effects after interruption, even if HP appears unchanged. Never bypass an existing reservation or retry an uncertain application. Use native resolution for complex packets and coordinate multiple GMs.

## Movement

**D&D5e opportunity attacks.** Check the path before moving. Do not rely on a Foundry prompt. Follow the table's edition and specific features.

1. For each potential attacker, pause at the last square in its melee reach before a visible foe leaves. Check sight, actual weapon reach, ability to react and any reaction already spent. Entering or moving within reach alone normally does not trigger an attack. Check Disengage, teleportation and movement imposed without the mover spending movement, an action, a bonus action or a reaction. A compelled move using the mover's reaction can still provoke.
2. Offer the choice to the GM for an NPC or to the PC's controller through the GM. Name the attacker, mover and available attack privately. For example, “The scout is about to leave the guard’s reach. Spend the guard’s reaction on a spear attack?” Carry out an NPC reaction directly when covered by GM instructions. Acting for a PC requires explicit GM direction. Check for existing automation or a roll first.
3. Before the exit, resolve one authorized melee weapon attack or Unarmed Strike against the moving token, subject to specific exceptions. Track the spent reaction even on a miss, normally until the start of that attacker's next turn. Declining leaves the reaction available. Recheck damage, conditions and remaining movement before continuing. If the move already happened, flag the missed decision for the GM without rewinding or rolling automatically.
