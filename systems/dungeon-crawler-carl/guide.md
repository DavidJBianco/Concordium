---
name: concordium-dungeon-crawler-carl
description: Prepare crawlers, mobs, vehicles and rewards. Run native action cards, Health Bar changes and advancement.
---

# Dungeon Crawler Carl

Use describe_capabilities and confirm the world, system, current worldContext and available operations. Use the content and combat guides for shared tasks. Read inspect_actor extensions["dungeon-crawler-carl"] on the exact subject and its inventory. Supply revision as expectedRevision, then inspect again after each change. Never substitute a base actor for a placed mob.

1. Prepare world actors (pc, mob or vehicle) with apply_document_batch. Use configure_carl_actor for reviewed starting stats or a driver on an empty vehicle. Use create_carl_item with suitable uploaded art for active skills, standalone attacks or gear. Omit owner for a world template. Build linked rewards from the inside out, gear first, then the box, then the achievement. Verify each UUID, name and image. Keep unrevealed rewards away from player-owned sheets.
2. For roll_carl_action check audience, message mode, driver and targets first. Use the native sheet for linked attacks, spells, passive checks and target choices. Read the actual card. Agree on stakes and defending stat before rolling. The GM resolves hits, critical effects and collisions. Damage rolls do not change health. Use change_carl_health once per confirmed hit in raw points including damage before resistance, or heal whole slots. Verify slots on the exact token.
3. Award an earned achievement separately. Check all linked contents. Obtain GM confirmation before resolve_carl_reward claim and again before open in a saferoom. Named entries become plain gear. Inspect grants and the claimed flag or removed box. A reserved unresolved reward needs manual reconciliation.
4. Review marked skills and counters with the GM. Use advance_carl_actor only on a confirmed independent session or floor checkpoint. Session grants a pending level even with no marks. Floor increments floor. Review native rolls, counters and cleared marks. Leave screen credits, safehouse level-up, allocations and undo to Foundry.
5. On any interrupted write, inspect chat, counters, inventory and current sheet before doing anything else. Never blindly repeat a roll, grant, health change or checkpoint.

## Choosing a check

Use one roll_carl_action per attempt. Confirm the exact subject, audience and revisions first.

- For raw ability use `kind: stat` with `stat`. For an untrained active skill use `kind: untrained` with its name and stat. The latter keeps the lower of two d20s. Neither requires a new inventory item. Use `kind: skill` with the owned itemUuid for training. Check the skill definition first and leave passive abilities and spells on their native sheets.
- For an opposed check inspect both participants. Pass `opponent` with the exact defending subjectUuid, expectedRevision and stat, even if the rolling skill normally says unopposed. Only the crawler rolls. Verify the returned difficulty against 10 plus the defender’s modifier plus the crawler’s floor. Public cards show the difficulty. Use GM mode for private opposition.
- Without opposition, a stat defaults to 10 plus the floor and an active skill to 10 plus twice the floor. Supply `difficulty` for a GM ruling without opposition. Read the kept die and native degree from `check`. Evade uses the sheet procedure.
- For `kind: drive`, inspect speed, drivingTarget, drivingMode and driverUuid. Supply the reviewed driverUuid and explicitly choose `maneuver` as `accelerate`, `stop` or `longhaul`. Verify the returned driving mode and difficulty. Older requests without a maneuver use the inspected mode. A roll leaves the sheet, speed, scene controls and tokens unchanged.
