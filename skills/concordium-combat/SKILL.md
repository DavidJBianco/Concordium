---
name: concordium-combat
description: Operate Foundry VTT encounters, initiative, targeting, saving throws, dice rolls, HP, damage, conditions, native actions, token movement and party transitions. Use for specific gameplay operations requested by the GM.
---

# Operate Foundry during play

For advice only, use built-in help without opening the game or files. For live work, start with `describe_capabilities`. Confirm world, system and supported actions. Keep answers short during play. Let Foundry apply its game mechanics. If unsupported, explain the limitation and offer a manual step or a specific edit for GM approval. Leave rules calculations to the GM and their AI.

## Resolve the subject

- Distinguish targeted creatures from selected tokens. Resolve the intended scene, level and token with `find_documents`, `read_document` or `inspect_encounter`. For a repeated name use a single matching GM target only if known. The current bridge cannot read live canvas selection or targeting. Ask which token when unclear. Do not guess from roster order.
- For one creature, pass the exact Token UUID as `subjectUuid` to operate on its effective actor. A linked token shares the actor's state. Inspect with `inspect_actor`. Never silently substitute a base actor or apply a change twice to one shared actor.
- If a native action requires temporary targeting, preserve the previous targets unless the GM changed them. Current tools cannot manage that lifecycle. Guide the GM through the native controls and leave dialogs and choices to them.

## Rolls and player requests

**GM rolls.** Default ordinary GM rolls to public using explicit `{"kind":"public"}` on `roll_dice` or `roll_actor_check`. Omission returns the result privately to MCP. Honor a private or narrower audience. Check whether the roll, actor name or label could expose a hidden creature. If so, warn and obtain confirmation before public dispatch. If visibility is uncertain, clarify first. Do not repeat a roll just to publish a result. Table draws via `use_roll_table` are private. Get approval for what to share from a table.

**PC actions.** A request to have PCs roll or use an item normally means prompting the people playing them. Never roll or act for a PC without explicit GM direction. Both roll tools execute immediately. Neither issues a native player prompt.

1. For a named group, resolve each PC independently. For “everyone,” include every actively controlled PC, including one explicitly played by a GM. Skip absent uncontrolled PCs in that collective request. For an explicitly named absent PC, ask what to do.
2. Use `list_chat_recipients` and `get_document_ownership` for availability and permissions. Prefer the assigned player, then a designated substitute. Ask about uncertain assignments. Ownership or GM privileges alone do not establish control. One person playing two PCs needs two prompts.
3. The bridge lacks verified character-specific prompts for checks, initiative and item use. Ask whether the GM wants to use the native interface or send a plain reminder via `post_chat` to identified recipients. A whisper is text only. Do not substitute an automated roll. Do not track responses or send follow-ups.
4. For an authorized D&D5e check or save, use the requested actor or token, `kind` and a supported `key` from its sheet. Weapon, spell and other item-use dialogs require the GM or player to operate Foundry. Do not simulate them with independent dice, damage or inventory edits.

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
| End combat | The instruction suffices. Native ending is unavailable through this bridge. Guide the GM to end combat in Foundry. Never substitute document deletion or additional cleanup. |

After a timeout or lost reply inspect the roster, turn and relevant documents before doing anything further. Report unknown outcomes. Never replay an uncertain roll, action or turn advance.

## Movement and transitions

Ordinary movement must respect walls and native restrictions. Coordinate edits do not establish reachability. Guide movement in Foundry when native path checks are unavailable. Only teleport or override restrictions on explicit instruction. For blocked movement leave the token in place and suggest verified alternatives when possible. Pause the entire group before moving anyone if a member is blocked or reachability cannot be established.

For an explicit transition between scenes:

- Confirm which companions, mounts and familiars accompany the party if unclear. Keep previous-scene tokens unless explicitly asked to remove them. Reuse destination tokens. Ask whether to preserve their positions or move them.
- Use a specified arrival point or one clearly designated entrance. Otherwise show `preview_scene_map` privately and ask the GM. Check level and coordinates. Use `place_actor_token` with a stable key only for missing placements. Existing positions need separate approval. Avoid duplicating independent actor state or assuming it transfers with a prototype.
- Verify every placement, control and vision requirement with the GM and `check_scene_readiness` before activation. On failure leave players on the current scene and offer a reviewed undo of changes made during this request. Never undo automatically. For requested activation follow the `delivery` guide.
