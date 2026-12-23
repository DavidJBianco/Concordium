---
name: concordium-combat
description: Operate Foundry VTT encounters, initiative, actor sheets, spell slots, selection, targeting, attacks, spellcasting, consumables, saving throws, dice rolls, HP, damage, conditions, native actions, token movement and party transitions. Use for specific gameplay operations requested by the GM.
---

# Operate Foundry during play

For advice only, use built-in help without opening the game or files. For live work, start with `describe_capabilities`. Confirm world, system and supported actions. Keep answers short during play. Let Foundry apply its game mechanics. If unsupported, explain the limitation and offer a manual step or a specific edit for GM approval. Leave rules calculations to the GM and their AI.

## Resolve the subject

- Use `inspect_token_selection` to distinguish selected (controlled) tokens from targets on the GM canvas. Check scene, level, UUID and hidden state. Use `find_documents`, `read_document` and `inspect_encounter` for other creatures. For a repeated name use the single matching GM target if there is one. Ask when unclear.
- Pass the exact Token UUID as `subjectUuid` to `inspect_actor` for a placed creature. Linked tokens share actor state. Never silently substitute a base actor or apply a change twice to a shared actor. For an off-map actor supply a unique exact world actor `name` or a world Actor UUID. Resolve duplicate names with the GM.
- Inspect D&D5e spell slots (including pact slots), preparation, uses, recovery, defenses, concentration, effects and inventory activities before acting. Request `detail` of `system`, `effects` or `item` with its owned `itemUuid` for more. Join large JSON fragments using `nextOffset` as the next `offset`. Keep GM-only data private.
- For a requested lasting change, use `set_token_selection` on the viewed `sceneUuid` with `kind` of `selected` or `targeted` and the complete `tokenUuids` list. An empty list clears only that set. Check for existing choices before replacing them. Even temporary targets are broadcast to other clients. Warn and confirm before exposing hidden creatures.
- Check live capabilities. On older bridges use UUID lookup and guide the GM through missing canvas controls. Never guess selection or targets.

## Rolls and player requests

**GM rolls.** Default ordinary GM rolls to public using explicit `{"kind":"public"}` on `roll_dice` or `roll_actor_check`. Omission returns the result privately to MCP. Honor a private or narrower audience. Check whether the roll, actor name or label could expose a hidden creature. If so, warn and obtain confirmation before public dispatch. If visibility is uncertain, clarify first. Do not repeat a roll just to publish a result. Table draws via `use_roll_table` are private. Get approval for what to share from a table.

**PC actions.** A request to have PCs roll or use an item normally means prompting the people playing them. Never roll or act for a PC without explicit GM direction. Both roll tools execute immediately. Neither issues a native player prompt.

1. For a named group, resolve each PC independently. For “everyone,” include every actively controlled PC, including one explicitly played by a GM. Skip absent uncontrolled PCs in that collective request. For an explicitly named absent PC, ask what to do.
2. Use `list_chat_recipients` and `get_document_ownership` for availability and permissions. Prefer the assigned player, then a designated substitute. Ask about uncertain assignments. Ownership or GM privileges alone do not establish control. One person playing two PCs needs two prompts.
3. The bridge lacks verified character-specific prompts for checks, initiative and item use. Ask whether the GM wants to use the native interface or send a plain reminder via `post_chat` to identified recipients. A whisper is text only. Do not substitute an automated roll. Do not track responses or send follow-ups.
4. For an authorized D&D5e check or save, use the requested actor or token, `kind` and a supported `key` from its sheet.

## Saving throws

- On a bridge with `structured_saves`, inspect the specific activity that calls for the save. For Ice Knife that is Shard Explosion. Use `save.abilities` for the defender’s permitted choices and `save.dc` for the target number. Ask which ability to use when the choice matters. `save.dcAbility` describes the source of the DC. Never infer the defender’s ability from it or from an older text label.
- For older summaries, inspect the item detail and check the activity’s `save.ability` and prepared DC against the native card. If the ability or DC is missing, check Foundry before rolling. Keep hidden DCs private.
- For an authorized ordinary save use `roll_actor_check` with the defender’s UUID, `kind: "save"` and the chosen ability key. This independent roll has no link to the activity card. Use the native card for an activity-specific `rollBonus`, linked outcomes or Legendary Resistance. Check for earlier rolls and prompts first. Use Foundry’s dedicated concentration and death save controls.
- Wait for every relevant save before applying damage. A pending preview can show full damage. Compare the linked results and final preview with the original defenders by token UUID, especially after retargeting. Apply `save.damageOnSuccess` only to that activity’s damage. Account for prior attack damage, rounding, defenses and any application already made.
- **Check effect recipients separately.** D&D5e 6.1.2 can leave successful defenders checked on the spell card. For each effect, check its `onSave`, the spell text and eligibility. In Targeted mode, leave only eligible recipients checked on the card itself. For Hold Person, uncheck everyone who saved. Changing canvas targets alone is insufficient. Skip Apply if nobody qualifies. If recipients cannot be verified, guide the GM through the card. Apply different recipient groups separately and verify each token's status and effect origin afterward. For repeat saves verify timing, remaining effects and the original activity.

## Weapons, spells, features and consumables

On a bridge with `attack_details`, use the chosen attack's `range.reach` for melee and `range.normal` and `range.long` for ranged or thrown attacks. Check units and any activity override. In older versions inspect the weapon source because the activity can show maximum range in both fields. Measure from the actual token. Check for nearby enemies, conditions, cover, range and exceptions. Decline an out-of-range shot before spending ammunition. Supply `advantage` and/or `disadvantage` for established situational sources. Both can be true. Ask the GM or open the native dialog when uncertain.

Read each `attackRolls` entry for the kept d20, actual mode, critical and fumble flags, linked message and target outcomes. A total of 20 alone tells you nothing about a critical. Recheck reactions before damage. Missing data or `attack: "not_confirmed"` requires checking the card. Never repeat a use just to get a roll.

Roll follow-up damage from the same usage card. For targeted Concordium attacks the linked damage card uses the latest associated attack's recipients. Verify exact token UUIDs, HP and the damage preview before Apply, particularly after retargeting or changing scenes. If the preview differs, stop. Use the confirmed roll once against the intended token only after checking nothing has been applied. A save card, manual roll or changed selection may have different recipients.

1. For an authorized use on D&D5e, prefer `use_activity` when available. Inspect the subject and choose its own `itemUuid` and `activityId`. Ask about meaningful choices such as which weapon, target or slot. Pass a slot key like `spell3` or `pact`, or the listed `attackMode` and `ammunitionId` for a weapon. Never guess which resource to spend.
2. Omit `targetUuids` to use the current GM targets after checking them. For temporary targets pass exact token UUIDs on the viewed canvas. Check the result for restoration. Preserve intervening changes. Use `audience` of `public` for ordinary public GM rolls, `gm` for all GMs or `self` for the acting GM. This affects the usage card and supported attack roll. Check visibility before any follow-up.
3. Use `mode` of `auto` when choices are clear. Use `dialog` for GM configuration. Even auto can require native input. Tell the GM to watch Foundry for choices, templates or confirmation. A confirmed use may spend resources and still leave a roll, save, damage or effect on the card. Check chat and the sheet before continuing. If the outcome is unknown, never repeat the action to find out.
4. When native use is unavailable or incomplete, explain what remains and offer a manual fallback. With GM direction use `roll_dice`, compare against the target’s AC, roll damage and apply the agreed result. Account for anything Foundry already rolled, consumed or applied. Confirm manual edits before changing resources.

## Damage and corrections

- “Deal 12 fire damage” means `apply_actor_damage` with the original amount, type and supplied properties for D&D5e. Use native handling for resistance, immunity, temporary HP and supported healing. Do not apply them twice.
- “Subtract 12 regular HP directly” means a GM-specified adjustment. Check current HP and use `set_actor_hp` with the observed `expectedHP` and intended final `hp`. Clarify ambiguous or already mitigated amounts. Never silently substitute direct edits for damage.
- Use `set_condition` for a supported status. Confirm resulting state. For undo, inspect for intervening changes, including later healing, and ask before overwriting anything changed. Preview undo applies only to recorded document fields. Restoring an HP number may leave other effects in place.

## Combat lifecycle

| GM request | Operation |
| --- | --- |
| Start combat | Prepare the roster from selected tokens, then initiate missing initiatives as below. Ask for participants when selection is empty or unavailable. Never include the whole scene by inference. Check for an existing encounter first. Clarify whether to join or create one if unclear. Preserve existing participants. Add only missing tokens to the roster via `apply_document_batch`. Use `stage_encounter` only for requested new placements with a stable key. |
| Initiative during setup or for newcomers | Inspect the roster. Use `invoke_action` with `combat.roll_initiative` and only the explicit IDs of unrolled NPCs. Skip if none. Omitted IDs can roll for PCs too. Apply the hidden-creature safeguard. Prompt for PC initiative as above. Reroll only when asked. |
| Begin round one | Wait for this separate instruction even if everyone rolled. Then use `combat.start`. |
| Next turn | Use `combat.next_turn` and let Foundry advance rounds and apply encounter settings. |
| Join mid-encounter | Preserve the active combatant and round. If this cannot be ensured, pause and guide the GM in Foundry. Check order after changes. |
| End combat | Use `invoke_action` with `combat.end` and the exact `combatUuid`. The request suffices. Foundry asks the GM to confirm. Check for `ended` vs `still_present`. On older bridges guide the GM through End Combat. Never substitute deletion or additional cleanup. |

After a timeout or lost reply inspect the roster, turn and relevant documents before doing anything further. Report unknown outcomes. Never replay an uncertain roll, action or turn advance.

## Movement and transitions

For a selected token, `movement.recordedCost` in `inspect_token_selection` sums Foundry's recorded waypoint costs when history exists. Compare before and after each step. The GM can move beyond speed. Track the legal allowance separately using the turn, movement mode, speed, terrain, Dash and other exceptions. Missing history means unknown. For ordinary combat movement stop at the allowance unless the GM authorizes an exception.

**D&D5e opportunity attacks.** Check the path before moving. Do not rely on a Foundry prompt. Follow the table's edition and specific features.

1. For each potential attacker, pause at the last square in its melee reach before a visible foe leaves. Check sight, actual weapon reach, ability to react and any reaction already spent. Entering or moving within reach alone normally does not trigger an attack. Check Disengage, teleportation and movement imposed without the mover spending movement, an action, a bonus action or a reaction. A compelled move using the mover's reaction can still provoke.
2. Offer the choice to the GM for an NPC or to the PC's controller through the GM. Name the attacker, mover and available attack privately. For example, “The scout is about to leave the guard’s reach. Spend the guard’s reaction on a spear attack?” Carry out an NPC reaction directly when covered by GM instructions. Acting for a PC requires explicit GM direction. Check for existing automation or a roll first.
3. Before the exit, resolve one authorized melee weapon attack or Unarmed Strike against the moving token, subject to specific exceptions. Track the spent reaction even on a miss, normally until the start of that attacker's next turn. Declining leaves the reaction available. Recheck damage, conditions and remaining movement before continuing. If the move already happened, flag the missed decision for the GM without rewinding or rolling automatically.

Ordinary movement must respect walls and native restrictions. Coordinate edits do not establish reachability. Guide movement in Foundry when native path checks are unavailable. Only teleport or override restrictions on explicit instruction. For blocked movement leave the token in place and suggest verified alternatives when possible. Pause the entire group before moving anyone if a member is blocked or reachability cannot be established.

For an explicit transition between scenes:

- Confirm which companions, mounts and familiars accompany the party if unclear. Keep previous-scene tokens unless explicitly asked to remove them. Reuse destination tokens. Ask whether to preserve their positions or move them.
- Use a specified arrival point or one clearly designated entrance. Otherwise show `preview_scene_map` privately and ask the GM. Check level and coordinates. Use `place_actor_token` with a stable key only for missing placements. Existing positions need separate approval. Avoid duplicating independent actor state or assuming it transfers with a prototype.
- Verify every placement, control and vision requirement with the GM and `check_scene_readiness` before activation. On failure leave players on the current scene and offer a reviewed undo of changes made during this request. Never undo automatically. For requested activation follow the `delivery` guide.
