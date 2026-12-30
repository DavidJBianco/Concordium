---
name: concordium-simulated-playthrough
description: Privately test an adventure, encounter or specific path with simulated players, dice and alternate outcomes. Load on request or acceptance of the final review offer.
---

# Simulated Playthrough

Run for a direct request or an accepted offer. Skip for editorial review alone, a declined offer, rules advice, ordinary play or testing Concordium itself. A standalone simulation never starts Adapt. Use only the requested scope. No publication, document edits, real resource changes, live rolls, chat or player contact. Keep all outcomes hypothetical and out of campaign canon.

## Analyze before playing

- Reuse the adventure’s play environment. A Standalone run can finish without any Foundry checks. For Both, distinguish tabletop findings from requested world verification. Mark only relevant unavailable evidence pending. A request for a particular publication format does not change the play environment.

- Identify the adventure revision, desired experience, session length, system, edition, party, focus and requested tests from the supplied material. Prefer the actual party when authorized. Otherwise state representative assumptions. For authorized local work use `campaign_context` and `local-references` as needed. Check approved decisions and distinguish planned events from played history.
- Foundry is optional. For requested world evidence call `describe_capabilities` first. Verify world, system, current context and roster. Read only needed journals, actors, scene data or items. Stop using stale data after a switch. Report any unverified map distances, visibility or automation. Keep copied state entirely in the simulation.
- Read the adventure as GM. Trace openings, clocks, clue dependencies, optional routes, objectives, opposition, failure consequences and endings. Identify contradictions and missing material. Report blockers early and continue independent branches. Plan tests for fragile requirements and surprising approaches. Keep the plan, GM notes, solution and unearned handouts away from players.
- Use `mechanics-design`, the system guide and matching mechanics specialty for consequential judgments. Use a matching simulation specialty if available, e.g. `dnd5e.simulated-playthrough`. A missing specialty allows supported rulings and analytical walkthroughs. Mark unsupported procedures, branch around material uncertainties and never borrow mechanics from another system.

## Play independent runs

Standard review starts with **three fresh runs**. Begin with an undirected representative party, then vary player priorities and tactics to expose other approaches. For example, favor investigation in one run and direct action in another. Keep character abilities distinct from player preferences. Use one run for a quick test and five to ten for an extended review unless the GM specifies otherwise. A focused question needs only the relevant setup, sequence and consequences.

- Where supported and authorized, use isolated fresh contexts for a GM, a player per character and an observer. Give each player only their own sheet, preferences, public situation and earned discoveries. Route private observations only to witnesses. Players choose actions before the GM resolves them. The observer records divergences without coaching. With fewer contexts, track separate knowledge explicitly and disclose the limitation. Never claim independent players where the same context saw the solution.
- Reset knowledge, resources, time and encounter state between runs. At each choice record what each player observed, what they inferred or shared, what they want to do and why. Allow wrong theories and disagreement. Never use a fact solely because it is in the GM material. Record if progress required a hint or consequential GM improvisation. Do not quietly repair the adventure.
- Maintain a private timeline of location, distance, elapsed game time, estimated table time, action costs, resources, conditions, clues, enemies, NPC reactions and imminent events. Advance independent threats. Count recurring actors only once. Stop at a credible resolution, genuine stall or the requested boundary. Record unresolved objectives separately.
- **Adaptive detail** is the default. Abstract uneventful travel and routine actions. Resolve consequential checks, combat, time pressure and linked obstacles step by step. Honor requests for abstract or full detail. Estimate table time separately from game time and disclose the basis.
- Set stakes, difficulty, applicable resources and fallback before rolling. For actual chance use `roll_dice` with `engine: "offline"`, never a live engine. Record formula, returned seed, individual dice, modifiers, outcome and resulting state. Use fresh seeds by default. Reuse a seed only to replay the same formula and batch. Never invent rolls. On errors report the limitation and continue through explicit hypothetical branches where possible.

## Test missed paths

Revisit a saved decision point with exactly the resources, knowledge and time available there. Cover consequential misses, failed rolls, recovery, plausible shortcuts and the GM's named tests. Keep targeted tests separate from fresh runs.

- **Directed** means ensuring the party attempts the specified action or sequence. Use ordinary resolution.
- **Forced** means substituting a specified success, failure or system-specific degree at a named step. Record it explicitly without rolling or changing dice. Keep all other checks natural unless specified. Carry costs, side effects, spent obstacles, retries and later choices forward.
- **Exhaustive** means exercising every reachable combination in a requested bounded sequence. Identify automatic results, prerequisites, unreachable combinations and omitted paths. If the set is too large, give the GM a coverage estimate and report a clearly labeled sample. Never force a check where the rules grant automatic success.
- Mark results as rolled, automatic, forced or GM-adjudicated. Never use forced outcomes as evidence of frequency or derive reliable survival odds from a few playthroughs.

## Report privately

Lead with the answer to the GM’s question. Summarize each run’s party, choices, mistaken beliefs, decisive evidence, costs, estimated pace, objectives and ending. Include a coverage table distinguishing natural runs, directed attempts, forced outcomes and untested branches. Give mechanical confidence with sources, assumptions and provisional rulings. Flag when results rely on missing evidence or shared context.

Separate recurring findings from isolated risks. For each blocking, significant or minor issue cite the scene, show the triggering decision and impact, then offer help. Record what worked and what to protect. Offer the detailed trace separately. Fold findings into an ongoing authoring review only within its agreed scope. Wait for GM approval before repairs.
