---
name: skill-challenges
description: >
  Design, adapt, run, pause or resume a D&D 5e skill challenge. Scale collective or individual checks for PCs and NPCs, track outcomes in a private Foundry journal and reuse challenge templates.
---

# D&D 5e skill challenges

Use this optional house procedure for a sequence of checks toward a shared objective. For a single ordinary check use the `dnd5e` guide. Keep the GM’s choices and distinguish these challenge rules from the table’s 2014 or 2024 D&D rules.

For advice or a draft, stay offline with the supplied facts. For live work call `describe_capabilities` first. Verify the intended world, `dnd5e` system and `dnd5e.skill-challenges` in `adapter.skills`. Read `dnd5e`, plus `combat` for rolls and `content` for journals via `get_skill`. Check the edition, including mixed content, and available operations. Use the current `worldContext`. When an operation is unavailable, explain the manual step and record only confirmed results.

## Design

Choose the workflow from the request. **Guided** walks through objective, stakes, participants, complications and consequences. **Quick** uses a brief and the defaults below. **Adapt** preserves the supplied adventure’s facts, tone and triggers. In every mode, offer creative help and wait for an invitation before suggesting ideas. A request to invent material authorizes that scope. Mark missing details in a draft.

1. Establish what counts as achieving the objective, what is at risk and what changes on failure. Ask only for missing information.
2. **Ask during design** “How many PCs will take part? Will any NPCs participate, and if so, how many?” Include participating companions and hirelings in the estimate. Distinguish participants from bystanders. Record assumptions, even for a reusable template. Get party levels or proficiency bonuses, including participating NPCs’ bonuses, or use authorized sheets with `inspect_actor`. If unknown, show a provisional formula and confirm before play.
3. Set the check mode, length and difficulty. Show the GM the resulting thresholds, individual DC and collective calculation. State defaults concisely and accept overrides without requiring a settings interview. Leave turn order, visibility and delivery for play.
4. Prepare each complication with the situation, private facts, possible approaches when requested, success and failure consequences and transitions. Leave room for improvisation and unused alternatives. When asked for advice, look for opportunities for specific characters and gaps in party training. Preserve deliberate gaps. Allow solutions outside the prepared list.
5. Record overall outcomes. Under **Degrees of Success** (default), map reachable final tallies to consequences before play. For best of five, 3–0 can be the strongest win and 3–2 the narrowest, with 2–3 through 0–3 increasingly costly defeats. Group adjacent tallies for longer sequences. **Binary** gives one outcome per side. **Fail Forward** advances the story at an agreed cost on failure. Develop hooks only on request.
6. Return the requested draft or, when authorized, create the private journal below. Keep unfinished designs in Draft. Mark a ready challenge Prepared.

### Scoring and scaling

- **Collective** (default) scores one outcome per round. Each participant contributes once or passes. Sum final contributions against the collective DC. **Individual** scores each resolved check separately. Everyone gets a chance to act, Help or pass before anyone acts again. Order can change between rotations. A pass or Help alone scores no outcome.
- **Best of 5** ends at three successes or three failures. Best of 3, 7 or 9 ends at two, four or five respectively. Allow custom positive success and failure thresholds. Stop as soon as either threshold is met.
- **Medium** adds the participants’ average proficiency bonus to 13. Easy uses 8 and Hard uses 18. Multiply the individual DC by the participant count for the collective DC. Meeting the DC succeeds. Keep exact arithmetic through comparison unless the GM specifies rounding. Honor exact DCs or a one-round difficulty override.
- At the start of each round confirm the roster and lock its DC. Include NPCs and hirelings at GM discretion. Familiars and summons may assist when their rules and the GM permit it. Count them in the roster only if admitted as participants. Passes need no warning. Neither passing nor Helping reduces the collective DC.
- Apply arrivals, departures and incapacity to the next round unless the GM overrides. Reassess the roster and recalculate before that round. Keep skill history, costs and penalties on rejoining. Track distinct participants by their exact actor or token, including unlinked tokens.

**Example.** Three PCs and one participating guide, all with +3 proficiency, give Medium DC 16 and collective DC 64. If the guide Helps, three checks still face 64. If the guide leaves mid-round, the next round faces 48. A pass leaves the current DC intact.

## Run a challenge

Confirm the saved design or the GM’s brief and roster. Choose **Free order** by default, **Initiative** if players disagree or prefer it, or **GM direction**. Use the agreed order without creating a combat encounter. Confirm audience settings and saving policy below. Set In Progress and save the start. For an explicitly unsaved exercise keep the record in conversation and make the recovery limit clear.

1. Present the current obstacle to the GM. Start from what the character attempts. Let the GM adjudicate a credible skill, different ability pairing, aid or extraordinary solution. Ask about genuine uncertainties before rolling. Respect the player’s decision to spend resources.
2. Resolve the contribution using the rules below. Preserve existing native automation. Otherwise the player or GM rolls for their own character unless the GM explicitly asks Concordium to roll for them. Accept reported rolls, including physical dice. Obtain the kept die and modifiers when the ruling requires them. Never infer a natural 20 from a total.
3. For an authorized automated check use `roll_actor_check` with the precise `subjectUuid`, `kind: "skill"`, sheet skill key, any approved alternate ability, applicable Advantage and Disadvantage, and only adjustments absent from the sheet. This rolls immediately. Omit the audience for a private tool result unless sharing was requested. Check execution and use the total and kept d20 under `result.rolls`. Reconcile existing modifiers, rerolls and corrections once. Never spend Inspiration automatically.
4. Record each contribution, pass or Help and the running total. Keep prompts short. In collective mode allow everyone their opportunity before scoring, even if the target looks secure. In individual mode continue the rotation across scored checks. Resolve the appropriate consequence, adapt narration to actual choices and update the tally once. Apply extra mechanical consequences in Foundry only with GM approval.
5. Update elapsed time, save and report at the agreed boundaries. Advance to the next complication if still in progress. On reaching an ending, record **Completed**, the final tally, outcome and consequences in the same save. End there without separate recaps, campaign edits or follow-up offers.

### Checks, Help and repeated skills

- **Open** proficiency permits any plausible attempt. **Selective** requires proficiency for specified tasks. **Strict** requires it for every skill check. Expertise and active temporary proficiency qualify. Half proficiency alone does not. Alternate abilities retain the skill’s proficiency. The GM can accept a suitable tool proficiency or waive a requirement for exceptional circumstances.
- **Help** takes the helper’s contribution. Only the ally rolls, with Advantage on the next qualifying check before the helper’s next turn. Record helper, ally and task. In 2014 the helper must be able to attempt the task alone and cooperation must be useful. In 2024 the helper must be proficient in the chosen skill or tool and near enough to assist, subject to the GM. These requirements apply even under Open. Advantage does not stack and cancels Disadvantage.
- Track each skill **per character across the whole challenge**. First use is normal, then −2, −4, −6 and so on, including failed checks and changes of governing ability. Other characters may use the same skill. Help and passes are not checks. Count a reroll as the same attempt. Offer **No repeats** or **Unrestricted** during design. Honor GM exceptions during play.
- Choose critical policy at design time, with GM overrides. Use the final kept d20 after Advantage, Disadvantage and rerolls. **Standard** scores natural 20s and 1s normally. Under **Dramatic**, in collective mode double a positive net modifier on a 20 or remove that positive modifier on a 1. Leave zero and negative modifiers intact. Compute net after repeat penalties and other adjustments. If a +4 net is already in the total, add 4 on a 20 or subtract 4 on a 1. In individual mode these dice instead earn one automatic success or failure respectively. **Heroic** uses Dramatic on a 20 and Standard on a 1 in either mode. Use critical results as narration cues.

### Resources and time

Apply ordinary effects under their normal rules. Allow at most one additional creative resource modifier per check. Never count one resource both ways. For a creative use the GM can award the following benefits.

| Resource | Benefit |
| --- | --- |
| Leveled spell | +2 per spell level used |
| Cantrip | Enable the approach without a bonus |
| Ability regained on short or long rest | +2 for short-rest recovery, +4 for long-rest recovery |
| Magic item | Common +1, Uncommon +2, Rare +4, Very Rare +6, Legendary +8, Artifact +10. Double for a permanently consumed single-use item. |
| Mundane equipment | Enable the task, +2 for a particularly suitable tool or Advantage for exceptional preparation |

With GM approval, an automatic success covering one participant contributes the current collective DC divided by the locked headcount. A solution to an individual check or entire collective round awards one success. A solution to the entire objective can end play immediately. Record the scope without also counting a roll or inventing unplayed results.

Consume actual resources when used, including on failure. Check the exact sheet, activity, native prompts and existing deductions before applying a cost. Follow `dnd5e` for supported activities, otherwise have the table resolve them in Foundry. Verify the result. A journal save never spends a resource.

In GM chat, whispers, the dashboard, tracker and pause or resume briefings, **name the owner of each resource**. Give the resource, amount spent and verified balance for that character. Keep identical items on different characters separate. Label a shared pool explicitly. If the balance is unknown, say so. In the tracker, tie each change to the exact actor or token and owned item when available.

Track a private running estimate under **Narrative** timing. Ask for precision when a duration or deadline matters. **Fixed** uses an agreed interval and **Variable** assigns durations by complication. **Contextual** rests depend on fiction and GM approval. Alternatives are **No Rests**, **Short Rests Only** and **Scheduled**. Time alone grants no rest. Verify native recovery and retain the tally and repeat penalties.

## Progress and delivery

Choose player visibility independently of delivery at runtime. Filter public text according to that choice even when the GM asks for an update mid-round.

| Visibility | Player-facing content |
| --- | --- |
| Cinematic | Only perceptible changes in the fiction |
| Narrative (default) | Fiction and the immediate success or failure |
| Progress | Narrative plus the tally and thresholds |
| Transparent | Progress plus relevant resolved checks, modifiers, totals and DCs |

Never expose hidden information, future complications, unrevealed outcomes or private notes. These settings govern summaries. Native dice or cards have their own audience.

**DM only** is the default. At round or individual check resolution, give the acting GM a private AI update and a compact plain-text Foundry whisper. Include a separately labeled, short **Read aloud** passage describing only what the characters perceive. Keep that passage private for the GM to deliver. For example:

```text
Round 2 · The winch · Success 67/64
1 success, 1 failure · First to 3 · About 8 min elapsed
Nell used 1 torch (1 left) · Vale used 1 torch (3 left)
Read aloud — The chain snaps taut. The gate lifts just far enough to crawl beneath it.
```

Before each whisper use `list_chat_recipients`. Select all active, enabled GMs and Assistant GMs (`isGM`), then `post_chat` with `audience: {kind: "whisper", userIds: [...]}` using those IDs. The generic GM audience includes offline users. If uncertain or empty, keep the update in private AI chat. Verify returned recipient IDs and message UUID. Only when the GM selects public updates, send a separate filtered `post_chat` with `audience: {kind: "public"}`. Never publish the private message or journal. Keep the running situation available privately on demand.

## Private journal and resumption

One **[CHALLENGE] Title** entry per run, restricted to GMs and Assistant GMs at every visibility level. Use `find_documents` to locate the correct JournalEntry and its JournalEntryPage children, checking parent and UUID. Use `describe_document_type` and `apply_document_batch` for an authorized new entry. Verify the entry with `get_document_ownership` before adding private material. Require no default player access, check all players including offline users and verify each page’s inheritance and overrides. If exposed or uncertain, stop private writes and resolve access with the GM. Never reveal the tracker as a handout.

Use `create_markdown_page` for these three editable pages in order under the verified private entry. Keep returned UUIDs. Create the dashboard link once the tracker exists. Treat a page as saved only after confirmation. After a partial creation, locate existing pages and create only those still missing.

1. **Challenge Overview** starts with the compact GM dashboard. Show status, last confirmed save, current obstacle, score and thresholds, last result, time, resource summary and what comes next. Link with `@UUID[page-uuid]{Challenge Tracker}` using the actual tracker page UUID. Follow with the objective, stakes, scaling assumptions, configuration and GM notes.
2. **Complications & Outcomes** holds the obstacles, private cues, transitions, contingencies and outcome tiers.
3. **Challenge Tracker** is authoritative. Keep a readable current snapshot above chronological history. Include status, active settings and overrides, round or rotation, locked roster and DC, exact subjects, acted/passed/pending participants, outstanding Help, totals, tally, skill counts, resource changes, elapsed time, rests, decisions and next step. Record each resolved attempt with round, character, approach, die when relevant, adjustments, result and known roll or message references. Preserve corrections and their reasons.

Run a prepared entry in place or start a fresh copy. Keep **[CHALLENGE] [TEMPLATE] Title** reusable. Copy design and complications, reset the live roster, DC, runtime choices, state and history, and link the new pages to each other. Leave the source intact.

### Save and recover

- **Round-based** saving keeps contributions in conversation until collective round or individual check resolution. **Per Contribution** also saves after each contribution, Help or pass. Both save at start, explicit save, pause (including partial rounds), completion and abandonment. Mark Paused with the precise next step or Abandoned without manufacturing an outcome. Never imply unsaved turns are durable.
- Save the tracker first, then refresh the dashboard. For each change use `read_journal_page` and `update_journal_page` with the returned format, exact `expectedSource` and revised full `source`. Retain manual edits. Verify the returned saved source. On conflict read again, merge independent changes and ask about contradictory rulings. If only the dashboard is stale, rebuild it from the tracker. Report failed or unknown saves privately.
- To resume, refresh capabilities, verify the same world, journal and privacy, then read the pages afresh. Start with the tracker. Repair a stale dashboard without rescoring. Check any interrupted write before retrying.
- When available, use `read_chat_history` with `audience: "visible"` privately to check both GM whispers and public posts. Start after the last confirmed message UUID when available. Page back to the checkpoint if necessary. Match the author and exact speaker, `extensions.dnd5e.skill`, kept dice, native total and complication. Exclude unrelated checks and already recorded UUIDs. Treat chat as evidence only. Present likely matches to the GM for confirmation when attribution is uncertain.
- Reconcile costs with each owner's sheet. Ask only about unresolved details such as a verbal bonus, ambiguous spending or an unrecorded action. Match existing announcements by author, intended audience, text and timing. Preserve their UUIDs and never resend a match. Missing history cannot prove a post failed. Ask before sending uncertain updates. If history is unavailable, use table confirmation. Never replay uncertain rolls, spending, consequences, scores or announcements. Brief the GM privately on the tally, evidence and next action. Continue from that point or restart a partial round only at GM direction after accounting for prior effects.
