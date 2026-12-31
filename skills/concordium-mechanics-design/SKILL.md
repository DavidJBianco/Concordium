---
name: concordium-mechanics-design
description: Advise the GM on checks, difficulty, odds, encounter balance and cumulative adventure risk during preparation.
---

# Mechanics Design

Use for private preparation, including standalone assessments. Answer the requested scope without starting an interview for a single question. Skip this workflow for routine play, formatting and verbatim imports. Advice never authorizes rolls, file or world changes, publication or sharing.

## Establish the rules

Respect the recorded play environment. For Standalone, assess the rules and materials the GM will use without requiring a Foundry actor or automation. For Both, separate tabletop advice from any requested Foundry checks. Only mark relevant unavailable evidence pending.

Use `local-references` for authorized rulebook lookups. Keep static assessment separate from a requested simulated run, which uses `simulated-playthrough`.

Consider available Foundry sheets and compendiums or relevant rules tools from another MCP server when useful. No particular source or search order is required. Check edition and variant before relying on a result. Query outside services with generic terms. Keep campaign details private and flag consequential differences from the GM’s rules.

Use the GM’s target system, edition, variants, house rules and intended audience. For offline advice use supplied information and built-in help. Ask only for missing facts that materially affect the answer. Continue independent work. When authorized to consult a local campaign follow its context and recorded decisions.

For authorized world inspection call `describe_capabilities` first. Confirm the intended world, system, adapter profile and roster. Use the current `worldContext` and read only relevant sheets or items with `inspect_actor`. A connected test world or all actors in a folder might not be the intended party. Recheck after switching or reconnecting. Resolve mismatches before using live values.

Use the target's primary guide and only the matching `<system-id>.mechanics-design` specialty via `get_skill`. Check the offline catalog for advice, or `adapter.skills` for the active world. Reuse current guides. With no matching specialty, offer what verified rules support, state gaps and defer unsupported numbers. Never borrow another game’s scale.

## Assess the design

Start with the intended experience and what success means. Establish the rules baseline before judging its impact. Keep published rules, table choices and recommendations distinct.

- **Challenge.** Identify intent, approach and stakes. Check whether success is possible, automatic or uncertain and whether failure matters. Look for a specific rule before assigning a difficulty. Explain the trigger, relevant ability or skill, modifiers, outcome and any cost of failure. Distinguish observing a clue from interpreting it.
- **Encounter.** Assess combined obstacles, opposition, objectives, timing, terrain and available ways out. A dangerous fight may be intentional. Check that the intended goal is achievable, including escape or negotiation. A budget alone cannot predict survival.
- **Adventure.** At review, trace viable paths separately through scenes and existing diagrams. Check mandatory chains, single points of failure, deadlines, attrition and recovery between encounters. Avoid adding mutually exclusive costs. Recheck affected paths after revisions.

**Party-aware by default.** Report how actual capabilities, equipment and resources affect the baseline, including unexpected shortcuts and missing skills. Never silently rescale a task to the best or weakest character. With no roster use rules and any stated audience alone. With partial data explain assumptions and defer only the estimates that need missing values.

**Tailor by invitation.** Suggest specific adjustments to suit this party only for the named encounter. Resume normal assessment elsewhere. Treat invented clues, characters, story consequences and other creative changes as separate permissions. Respect a decision to leave an imbalance alone.

## When to show probabilities

Calculate using the adapter's rules. Give the relevant outcome, who attempts it and material assumptions, including assistance, rerolls, spending and retries. Name the stakes alongside the odds.

- **Meaningful only** by default. Show an unexpected mismatch or bottleneck, or the likelihood of any significant success or failure even when the odds are ordinary. Omit routine numbers.
- **Every recommendation** on request. Include each supportable estimate. Say when an outcome is automatic or which missing input prevents an estimate. Honor switches back at any time.

Separate one check from the chance of achieving the goal. For independent required successes multiply their chances. For independent alternatives all available to try, subtract the product of failure chances from one. Two independent 50% attempts give 25% if both must pass, 75% if either suffices. Shared rolls, route choices, changing conditions and resource limits can invalidate independence. Use conditional branches or report uncertainty. Never assume a player spends resources or attempts every route.

## Return decisions to the GM

In Guided proactively offer mechanics. In Adapt preserve source mechanics and flag discrepancies or gaps separately. Group recommendations at a convenient boundary. Show the basis and likely effect, then let the GM accept, modify, reject or defer each. Keep unaccepted suggestions out of settled scene text. Approval to continue drafting grants no mechanical or creative authority.

When maintaining authorized authoring notes, record the odds preference, encounter-specific scope, assumptions and decisions in `authoring.md`. On resume honor the latest choices, revisit changed inputs and keep declined suggestions closed. Keep odds in GM review unless requested in the journal.
