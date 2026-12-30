---
name: concordium-combat
description: Run encounters, inspect sheets, manage initiative, targets and movement, request player decisions and roll dice.
---

# Operate Foundry during play

For preparation advice about encounter balance or check difficulty use `mechanics-design`. Skip it for routine play.

For authorized local rulebook lookups use `local-references`. A request to simulate an adventure or test an alternate outcome uses `simulated-playthrough`. Keep those rolls offline.

Check `actions` and `core.checks` before changing initiative, conditions or turn order. Use the active system's procedure when a generic action is restricted. Resolve `execution.pendingSteps` manually with the indicated person and source. Check for native automation and existing outcomes before applying damage or effects.

For advice only, use built-in help without opening the game or files. For live work, start with `describe_capabilities`. Confirm world, system and supported actions. Pass the returned `worldContext` with live calls. Refresh after reconnecting. Keep answers short during play. Let Foundry apply its game mechanics. If unsupported, explain the limitation and offer a manual step or a specific edit for GM approval. Leave rules calculations to the GM and their AI.

For an interrupted encounter setup or a change involving several dependent steps, use the `review` guide. Keep ordinary turns brief.

For authorized in-character speech, use `post_chat` once with the exact `speakerUuid` and an explicit audience. Prefer the scene token for its name. The GM remains the author. Keep private plans, whispers and narration out of public chat. Do not invent dialogue for a player.

## Before and after an action

With `chat_recovery`, retain a fresh random UUID v4 privately as `operationId` before a recoverable `post_chat`, posted `roll_dice` or supported system roll. Never publish an unposted roll for recovery.

Skip history on ordinary turns and whenever existing evidence suffices. Never poll. For an interrupted action check the original native card and relevant state first. Read `recovery` for missing references, conflicting evidence or an explicit history request. Never repeat an uncertain action to investigate.

Use an advertised system check for a named skill or save. A generic dice roll with a copied bonus can lose the skill identity. For an interrupted token move, read the batch status and movement evidence. On `partial` or `unknown`, recheck the live position, movement history, costs and pending operations. Distance to the destination does not establish remaining speed. Never replay a move blindly.

When someone joins a fight, reconcile the exact token and roll only missing initiative. When someone leaves, check the GM’s intent, current turn, effects and dependencies before changing the roster or map. A token may own its own actor state. Do not delete an unlinked token to clean up a view.

## Resolve the subject

- Use `inspect_token_selection` to distinguish selected (controlled) tokens from targets on the GM canvas. Check scene, level, UUID and hidden state. Use `find_documents`, `read_document` and `inspect_encounter` for other creatures. For a repeated name use the single matching GM target if there is one. Ask when unclear.
- Pass the exact Token UUID as `subjectUuid` to `inspect_actor` for a placed creature. Linked tokens share actor state. Never silently substitute a base actor or apply a change twice to a shared actor. For an off-map actor supply a unique exact world actor `name` or a world Actor UUID. Resolve duplicate names with the GM.
- Check the active adapter guide and sheet summary before acting. Use `detail` of `system`, `effects` or `item` with the owned `itemUuid` for more. Continue large JSON responses with `nextOffset`. Keep GM-only details private.
- For a requested lasting change, use `set_token_selection` on the viewed `sceneUuid` with `kind` of `selected` or `targeted` and the complete `tokenUuids` list. An empty list clears only that set. Check for existing choices before replacing them. Even temporary targets are broadcast to other clients. Warn and confirm before exposing hidden creatures.
- Check live capabilities. On older bridges use UUID lookup and guide the GM through missing canvas controls. Never guess selection or targets.

## Rolls and player requests

**Offline practice.** For a requested offline roll or private simulation, use `roll_dice` with `engine: "offline"` and a self-contained formula. Skip live discovery, chat audience and operation ID. Use `repeat` for independent rolls in one request. Omit `seed` for fresh dice. Reuse the returned seed only for deliberate replay. Explain unsupported syntax or limits without silently changing the formula or engine. Never switch a live roll to offline because of a disconnect.

**GM rolls.** Default ordinary GM rolls to public using explicit `{"kind":"public"}` on `roll_dice`. Omission returns the result privately to MCP. Honor a private or narrower audience. Check whether the roll, actor name or label could expose a hidden creature. If so, warn and obtain confirmation before public dispatch. If visibility is uncertain, clarify first. Do not repeat a roll just to publish a result. Table draws via `use_roll_table` are private. Get approval for what to share from a table.

**PC actions.** A request to have PCs roll or use an item normally means prompting the people playing them. Never roll or act for a PC without explicit GM direction. Rolling dice executes immediately without prompting a player.

1. For a named group, resolve each PC independently. For “everyone,” include every actively controlled PC, including one explicitly played by a GM. Skip absent uncontrolled PCs in that collective request. For an explicitly named absent PC, ask what to do.
2. Use `list_chat_recipients` and `get_document_ownership` for availability and permissions. Prefer the assigned player, then a designated substitute. Ask about uncertain assignments. Ownership or GM privileges alone do not establish control. One person playing two PCs needs two prompts.
3. Check the active adapter guide for a verified character-specific prompt. When available, confirm the recipient and audience, follow that procedure and wait for the player to answer on the original card. Otherwise ask whether the GM wants to use the native interface or send a plain reminder via `post_chat` to identified recipients. A whisper is text only. Do not substitute an automated roll. For plain reminders, do not track responses or send follow-ups.

## Area placement

Default to GM placement when no location or tactical goal was given. Consult the active adapter guide for directed placement. Resolve exact tokens, identities and allies first. Review the area, bystanders and any rule-based protections privately. A private chat card can still place a public map object. Treat card creation, template placement and effect resolution as separate outcomes. Check the existing card and map before taking further action.

## Combat lifecycle

| GM request | Operation |
| --- | --- |
| Start combat | Prepare the roster from selected tokens, then initiate missing initiatives as below. Ask for participants when selection is empty or unavailable. Never include the whole scene by inference. Check for an existing encounter first. Clarify whether to join or create one if unclear. Preserve existing participants. Add only missing tokens to the roster via `apply_document_batch`. Use `stage_encounter` only for requested new placements with a stable key. |
| Initiative during setup or for newcomers | Inspect the roster. Use `invoke_action` with `combat.roll_initiative` and only the explicit IDs of unrolled NPCs. Skip if none. Omitted IDs can roll for PCs too. Apply the hidden-creature safeguard. Prompt for PC initiative as above. Reroll only when asked. |
| Begin round one | Wait for this separate instruction even if everyone rolled. View the intended scene and confirm token UUIDs. Use `combat.start` to activate the encounter and begin play. Check `started`, `active`, `viewed`, the scene and first turn with `inspect_encounter`. Verify the player tracker separately when available. Reconcile discrepancies before advancing. |
| Next turn | Use `combat.next_turn` and let Foundry advance rounds and apply encounter settings. |
| Join mid-encounter | Preserve the active combatant and round. If this cannot be ensured, pause and guide the GM in Foundry. Check order after changes. |
| End combat | Use `invoke_action` with `combat.end` and the exact `combatUuid`. The request suffices. Foundry asks the GM to confirm. Check for `ended` vs `still_present`. On older bridges guide the GM through End Combat. Never substitute deletion or additional cleanup. |

After a timeout or lost reply inspect the roster, turn and relevant documents before doing anything further. Report unknown outcomes. Never replay an uncertain roll, action or turn advance.

## Movement and transitions

For a selected token, `movement.recordedCost` in `inspect_token_selection` sums Foundry's recorded waypoint costs when history exists. Compare before and after each step. The GM can move beyond speed. Track the legal allowance separately using the turn, movement mode, speed, terrain and other exceptions. Missing history means unknown. For ordinary combat movement stop at the allowance unless the GM authorizes an exception.

Check the active game guide for reactions and other interruptions before moving.

Ordinary movement must respect walls and native restrictions. Coordinate edits do not establish reachability. Guide movement in Foundry when native path checks are unavailable. Only teleport or override restrictions on explicit instruction. For blocked movement leave the token in place and suggest verified alternatives when possible. Pause the entire group before moving anyone if a member is blocked or reachability cannot be established.

For map imports, scene cloning or coordinated scene preparation use `scene-preparation`. For an explicit transition between scenes:

- Confirm which companions, mounts and familiars accompany the party if unclear. Keep previous-scene tokens unless explicitly asked to remove them. Reuse destination tokens. Ask whether to preserve their positions or move them.
- Use a specified arrival point or one clearly designated entrance. Otherwise show `preview_scene_map` privately and ask the GM. Check level and coordinates. Use `place_actor_token` with a stable key only for missing placements. Existing positions need separate approval. Avoid duplicating independent actor state or assuming it transfers with a prototype.
- Verify every placement, control and vision requirement with the GM and `check_scene_readiness` before activation. On failure leave players on the current scene and offer a reviewed undo of changes made during this request. Never undo automatically. For requested activation follow the `delivery` guide.
