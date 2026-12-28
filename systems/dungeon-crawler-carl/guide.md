---
name: concordium-dungeon-crawler-carl
description: Prepare crawlers, mobs and vehicles. Run checks, combat, Health Bar changes, timed scenes, rewards and advancement.
---

# Dungeon Crawler Carl

Call describe_capabilities. Confirm world, system, worldContext and operations. Use inspect_actor on the exact actor or token and read extensions["dungeon-crawler-carl"] and inventory. Pass revision as expectedRevision. Reinspect after every change. For uncertain writes, check chat, counters, inventory, effects and the current sheet before proceeding. Never replay an ambiguous roll, grant or checkpoint.

Use the published core rules by default. Tell the GM about material differences before acting. Confirm any alternate rule. The GM chooses stakes, eligible participants, recipients and consequences. Preserve private identities, clues and rewards in GM-only notes until their release. Verify actual recipients before posting recaps.

## Prepare and review

Create pc, mob or vehicle actors with apply_document_batch. Use configure_carl_actor for starting stats or assigning a driver to an empty vehicle. Use create_carl_item with suitable art for active skills, standalone attacks or gear. Omit owner for a world template. Set player ownership only after checking the sheet.

Use native Race and Class selections. Review prerequisites, available choices, earned stat points and duplicate grants with the owner. Read base and enhanced scores, effective ranks, linked attacks, Mana and DR again. During selection, review creationRankReview against the permanent skill and actual benefits, excluding equipment. Cap selection gains at rank 10, reducing only excess grants. Later ranks can exceed 10. After a failed drop or missing pack, reconcile effects, size, attacks and granted skills before retrying.

## Resume a paused check

Record the original message UUID, exact actor or token, player, audience, declared stakes, private difficulty, available Favor, mark and unresolved choice in a GM-only note. Preserve unrevealed facts and public aliases. On reconnect compare the same chat card and current sheet. An ai_favor pending step prompts a decision only if eligible. Never solicit a reroll on a natural 1. Record any spend and replacement card once. The tool result describes the original call and cannot track later native decisions.

Use `inspect_carl_card` when available for the exact `subjectUuid` and original `messageUuid`. Include a GM-identified `replacementUuid` in that same read if applicable. Compare visible dice with the recorded stakes, current Favor and skill mark. Carl does not reliably link rerolls. Confirm the replacement and spend with the owner. A later roll or changed balance alone proves neither. Keep withheld outcomes private.

If references are missing, follow the combat guide for one narrow history window. Reuse it across a party check or race. Match each contribution or leg to the correct actor, round and audience against the GM record. Keep ambiguous attempts open. Never poll or reread a confirmed turn.

## Decide before rolling

Use roll_carl_action for one authorized roll. This posts a card immediately. For a player's own roll, wait for the owner on the sheet. Confirm message mode, hidden tokens, mobility and audience. Clear selected targets before standalone cards. A public card can expose difficulty. Use GM mode for concealed opposition.

- Choose stat for raw ability, untrained for an eligible unknown active skill or skill with its owned itemUuid. Untrained includes one disadvantage. Do not invent missing skills, roll passive abilities, or cast unknown spells without a scroll. Resolve rank-zero records with the GM first.
- Unopposed defaults are 10 plus floor for stats and 10 plus twice floor for skills. Set difficulty for a GM ruling. For opposition supply opponent with exact subjectUuid, expectedRevision and defending stat. Only the crawler rolls against 10 plus defending modifier plus floor. For regular mobs inspect mobToHit and mobEvade, then roll the crawler’s response. Use the native sheet for exceptional mob procedures.
- Count external advantage and disadvantage sources. Include Help before a noncombat skill check and other flat adjustments in modifier. No assistance on stats. Read the kept die and grade. Critical results take precedence. On party checks count everyone separately without Help, apply exceptional success and failure conversions, and require at least half to succeed. For layered clues use one total against all tiers. Avoid same-scene retries after major or critical failure.
- Set withholdOutcome to true on supported checks when AI Favor is possible. Dice and total remain visible. Keep difficulty, defense, grade and hints about success out of public narration until the decision. The GM result still includes the grade. Allow one eligible reroll before announcing the outcome, never on a natural 1. Verify the owner's native spend. Announce the grade, flag a near miss and allow an eligible ally to Intervene after announcement. Record the final result once.
- Public trained active skill rolls can mark the sheet even on failure. Check advancementMark. If advancementMark is unknown, the roll posted but the mark was not confirmed. Inspect the skill and original card without repeating the roll. For review, private rolls, vehicle use, linked attacks or native rolls, reconcile with the owner at an appropriate time. Never duplicate a mark or disclose a secret roll by marking it publicly. For hand-to-hand attacks choose between eligible skill and damage effect.

## Resolve combat

Resolve surprise once. Declare all mob actions and targets before reactions. Track each crawler's two actions, Steps and spent interrupts. Honor boss action counts. A single Evade action covers separate checks against each incoming attack. Apply mob advantage or disadvantage to static difficulty by ±5. A disadvantaged mob attack allows a free Evade before a paid retry. Resolve Taunt redirects, Catcher without evading that hit, and interrupt healing before damage. Resolve mob actions, remaining crawler actions in the players' order, then cleanup. A Favor action is once per round and cannot attack. Preserve open decisions in a GM journal across interruptions.

Use native targeting, linked attacks, spells and Evade. Check linkedItemIds even when the primary skill is blank. Rolling a spell-linked attack can spend Mana. Check range, reach, cover, shooter in melee, actual defense and affected allies. Preserve original targets and cards through retargeting. Double base dice only on critical hits. For amazing hits add floor instead. Call a Play can add to damage if the attack already succeeds. Apply one area roll to each eligible recipient, checking scatter, splash and evasion individually. A damage card alone does not change slots.

For ordinary damage, change_carl_health takes incoming points before DR per hit. Healing takes whole slots. For complex damage:

1. Use preview_carl_damage with preview.kind hit or debuff, points, equal portions with GM-confirmed type defenses and optional divisor 2 or 4. Review absorbed DR, effective points, parts and remaining slots. Resolve uneven splits manually. Immunity also prevents associated effects of that type.
2. A damaging debuff bypasses ordinary DR. If needsConCheck, resolve the free Constitution check before damage. Success ends that debuff. On failure set failedConCheck true.
3. Reuse the exact subject, revision and packet as change with expectedAfter and a fresh random UUID eventId for this occurrence. Recheck the sheet. recentHitIds covers the last 100 reviewed events per subject. Never substitute a new ID to retry an uncertain write.
4. At zero distinguish a defeated ordinary mob from a Dying crawler. Track Constitution modifier rounds, decrement for additional damage and cleanup, suspend actions and HUD access, and restore only unspent actions on timely rescue. Record delayed injuries from poor Evades and longer recovery after repeat injuries. The GM tracks durations and effects.

## Inventory, spells and time

Inspect hotlistCount, slot, quantity, effectiveRank, spellReview and cooldowns. nativeCost and nativeAffordable reflect the sheet. When reviewClassCost is set, check the favored class and any existing cost modifiers. Add one Mana for a nonfavored class only if still owed. Confirm preparation, final cost and timing before using the native sheet. An unaffordable spell can still post dice or enable an item. A missing card can follow a Mana spend. Reconcile both before continuing. Scrolls and passive spells have separate consumption and mark rules. Check equipment bonuses on removal and transfer. A full Hotlist requires a swap. Retrieving a stored item costs an action before use.

Keep a GM-only Markdown record of the floor deadline, round, decisions, scene effects, quests and cooldowns. Re-read saved source before updating. Separate ten-second rounds, 30-hour dungeon days and real play time. Track which crawlers actually descend. Use one appropriate specialist for a trap and resolve disarming separately. Let the GM choose which boss clues and bargains to release. Rest in a saferoom restores health and Mana according to elapsed time. Distinguish 2, 8 and 30 hours for injuries.

For mundane crafting use Engineering for moving parts and Fabricate otherwise. Time is size squared in hours. For enchantments verify Floor 4 or later, personal space, materials and suitable table. Include table tier, resolve salvage by failure margin and record inventory once. Track training, grinding hours per skill, level hours, fatigue and daily attempts separately. Check command costs and remaining actions for each companion. Pets need appropriate carriers. Mounts and minions have separate rules.

## Vehicles and pursuits

On Carl 2.0.0 the native sheet uses a different Speed scale, ram dice and Health Bar. Confirm driverUuid, actual Move in feet and crew. For drive specify maneuver. Use stop for consequential braking and provide move. Other consequential maneuvers use an unopposed Driving check with optional GM difficulty. Supply external advantage and disadvantage counts on core vehicle checks. The driver’s untrained penalty is automatic. For race provide move, track placements across legs and use final-leg placement to break total ties. For an opposed foot chase use chase true with opponent. Use the same stat for the quarry and the chaser’s skill. Both Move bonuses are included. Track Ground separately from race placement.

For ram confirm targetEvade and move. Only after a hit use ramDamage with confirmedHit true and the same Move, driver and vehicle. When available pass the original core `ramMessageUuid` on `ramDamage`. Check the exact vehicle and audience. The title and die cannot prove the hit, Move or driver. Record both message references privately. Resolve size, self damage, passenger DR, direction, speed loss and explosion separately. Track ten slots at size points per slot in a GM record. Vehicle cards do not move tokens or change health. Only when the GM explicitly chooses sheet conventions use nativeRules true on vehicle rolls or nativeVehicle true on ordinary vehicle health changes. Never apply both paths.

## Rewards and advancement

Declare playing to the cameras before the important check, once per two hours of play. Apply disadvantage, resolve the action, then adjudicate the chosen audience, AI or sponsor consequence. Track Popularity, Favor, obligations, votes and awards independently.

Build rewards from gear to box to achievement. Verify each UUID, name, art and access. Keep unrevealed rewards entirely GM-side. Players can inspect owned links before opening. Use a private notice until release. Then confirm releaseContents on create_carl_item or overrides.releaseContents on give_actor_item. Separately confirm eligibility and releaseContents for resolve_carl_reward claim, then confirm saferoom access for open. Named entries become plain gear. Inspect grants, claimed flag and removed box. Native clicks bypass reservations. Stop on unresolved grants.

Review advancement by base rank and due marks. Confirm each two hours of actual play before using advance_carl_actor session for independent crawlers. Even an empty checkpoint adds a pending level. Rank 4 and below are due then. Floor advances higher ranks and increments floor. Verify rolls, cleared marks even on failure and unconsumed marks. Review exceptions before advancing beyond 15. Keep quest and boss awards separate. Use native shared roster credits, saferoom level-up, allocation and undo. Check each owner's consumption and protect later edits before any reversal.

On interrupted advancement, check the exact checkpoint counter, ranks, marks and journal first. Use the returned summary `messageUuid` with `inspect_carl_card` if needed. If missing, look once for the right actor and checkpoint time, including summaries with no dice. Compare each named row and verify the actual sheet. Never advance again to recover a missing announcement.
