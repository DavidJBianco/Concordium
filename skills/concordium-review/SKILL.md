---
name: concordium-review
description: Plan, review, apply and verify related changes. Use with the relevant task guide for dependencies, exclusions, delegated choices or recovery after interruption.
---

# Review a multi-step change

Use this with the relevant task guide when the GM needs to review related changes, compare a result against a goal or reconcile interrupted work. Keep a straightforward read or single unambiguous action brief. The stages can fit in one answer. They do not require four MCP calls.

For advice only, use supplied details and built-in help. Leave the game and personal files untouched. For live work, start with `describe_capabilities`, confirm the intended world and system, and use its current `worldContext`. For rules, read the active adapter guide. Use only advertised operations. Preserve the task guide’s specific approval and audience requirements.

## Plan

- Record the intended outcome in the GM’s terms. Identify what must stay unchanged, the exact subjects, audience, decisions already delegated and the evidence that could establish success.
- Inspect only the necessary current state. Retain exact UUIDs, scene levels, observed versions or expected values and relevant source references. Separate supported changes, possible side effects, dependencies, unresolved choices and exclusions. Mark anything that cannot be predicted.
- Use a supported preview when available. Otherwise label the proposal as the assistant’s estimate. A preview, a positive eligibility check and a plan identifier each leave authorization with the GM.

## Review

- Show what would change, for whom, and any costs or irreversible effects. Offer exclusions or revisions where supported. A request for a plan ends here.
- Proceed within explicit instructions and delegated choices. Ask only about outstanding decisions, including any confirmation the task guide requires. Preserve decisions reserved for a player, GM or other participant. Never infer approval from silence.
- Revisit affected steps if the audience, subjects, costs, assumptions or dependencies change. Respect earlier authorization where it still applies. Do not silently substitute another subject or expand the scope.

## Apply

- Recheck context and the affected state immediately before writing. Pass the observed revision, expected values or exact preview selection where supported. Use the operation’s own safeguards. If anything is stale, inspect again before applying that part.
- Record returned references and known effects. For system operations, read `delivery`, `execution.status` and `result` separately. A completed eligibility query can still say `eligible: false`. For core tools inspect their actual document, field or batch results.
- At `pending`, preserve the original source and decision maker. Let them finish or cancel in Foundry. Never repeat the operation to reopen a choice. On partial completion, retain successes and stop dependent work. Continue only independent authorized steps when safe.
- If a write may have been sent and its effect is unconfirmed, report `unknown`. Inspect the exact saved records, card or other evidence before considering any retry. After a disconnect, refresh capabilities and confirm intent. Never reuse a stale preview or assume a missing reply means nothing happened.

## Verify

- Reread the actual subjects independently. Compare each goal and each protected value with fresh evidence. Distinguish a saved change, a prediction and a confirmed player observation. Missing evidence stays unverified.
- Report what matched, what differed, unresolved or skipped work, and who acts next. A completed operation can still miss the goal. Keep the report private unless sharing is authorized.
- Offer a scoped repair or supported undo only when requested or appropriate. Preserve intervening edits. Verification alone never authorizes corrective writes.

## Example

“Move these three pins, leave the others alone, and keep the notes private.” Resolve the exact scene, level and pins. Use `preview_document_updates` for the requested coordinates. If the GM excludes one, pass only the remaining approved fields to `use_update_preview`. Inspect field results, reread placement and check journal access. Report any changed or unverified access without granting new permissions. Never activate a scene to check a private edit.
