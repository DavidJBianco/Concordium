---
name: advancement
description: Award loot, open boxes or resolve session and floor advancement.
---

# Manage rewards and advancement

Use with `dungeon-crawler-carl`. For advice stay offline. Confirm the active system and profile. Use the exact subject and current revision. Check the sheet and original card before resuming an uncertain step. Never replay to recover a result.

Build rewards from gear to box to achievement. Verify each UUID, name, art and access. Keep unrevealed rewards entirely GM-side. Players can inspect owned links before opening. Use a private notice until release. Then confirm releaseContents on create_carl_item or overrides.releaseContents on give_actor_item. Separately confirm eligibility and releaseContents for resolve_carl_reward claim, then confirm saferoom access for open. Named entries become plain gear. Inspect grants, claimed flag and removed box. Native clicks bypass reservations. Stop on unresolved grants.

Review advancement by base rank and due marks. Confirm each two hours of actual play before using advance_carl_actor session for independent crawlers. Even an empty checkpoint adds a pending level. Rank 4 and below are due then. Floor advances higher ranks and increments floor. Verify rolls, cleared marks even on failure and unconsumed marks. Review exceptions before advancing beyond 15. Keep quest and boss awards separate. Use native shared roster credits, saferoom level-up, allocation and undo. Check each owner's consumption and protect later edits before any reversal.

On interrupted advancement, check the exact checkpoint counter, ranks, marks and journal first. Use the returned summary `messageUuid` with `inspect_carl_card` if needed. If missing, follow `recovery` and look once for the right actor and checkpoint time, including summaries with no dice. Compare each named row and verify the actual sheet. Never advance again to recover a missing announcement.
