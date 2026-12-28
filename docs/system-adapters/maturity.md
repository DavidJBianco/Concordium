# Adapter maturity model

**How far can Concordium take a GM request, and what evidence supports that claim?** Assess one workflow at a time. A GM may want help designing a challenge, running it at the table or resuming it after a disconnect. Each request has a different finish line.

Use this rubric when [designing an adapter](create-an-adapter.md), reviewing a skill or comparing systems. The [compatibility guide](compatibility.md) answers a separate question about which operations a particular installation can offer. A verified version pairing carries no automatic maturity rating.

## Request an assessment

In a trusted Concordium checkout, use the [Codex developer skill](../../.agents/skills/concordium-assess-adapter/SKILL.md) to apply this rubric. Try one of these prompts.

- “Use `$concordium-assess-adapter` to tell me how mature our CoC7 adapter is.”
- “Compare all bundled adapters for character preparation. Which gaps need implementation and which need better evidence?”
- “What would it take for D&D 5e character advancement to reach Level 5?”

The skill reviews local source and recorded results by default. It reports in chat and identifies which claims still need testing. Ask separately for live verification. This developer skill stays outside the GM’s MCP catalog.

## Choose the workflow and target

Write the GM request in plain language. Define the intended result, what must stay unchanged, who makes each decision and which parts Concordium should handle. Set the **target** before reviewing the implementation. Choose the level that serves the GM’s goal. A guided procedure can meet its target in full.

Include the complete path through shared guides, system guidance, tools and native Foundry controls. Split requests when they have independently useful outcomes. For example, prompting an investigator to roll and resolving the consequences of a failed roll are separate tasks. If both are required for the stated goal, the rating must cover both.

## Maturity levels

Award the highest level supported by evidence for the stated scope. Each level includes the preceding requirements. Record the **demonstrated level** separately from the target. A workflow meets its target when it demonstrates that level or higher across the agreed scope and has no unresolved safety failure.

| Level | What the GM can rely on | Evidence needed |
| --- | --- | --- |
| 1 · Aware | Concordium explains the mechanic, when it applies and its limits. | Identify the relevant guidance and check an example against the applicable rules, system behavior or GM-supplied procedure. Distinguish optional and house rules. |
| 2 · Guided | The GM can follow the procedure through to the intended result. The guide identifies choices, handoffs and when to stop. | Walk through a representative request and an exception using the guide. Check prerequisites, decision makers, audience and how the GM recognizes completion. Advice-only tasks can use a worked example without a world. |
| 3 · Operational | Concordium performs the requested operation through MCP, including any agreed native handoffs. | Exercise the supported path in Foundry. Compare the actual subject, result and side effects with the request. Verify a relevant refusal or boundary, such as withholding an unauthorized roll. A read-only goal can qualify. |
| 4 · Verified | The workflow itself checks the outcome against the original goal and reports differences or missing evidence. | Demonstrate a fresh, independent observation of the relevant sheet, card, document or player view. Exercise a mismatch or inconclusive result and show that Concordium withholds a success claim. |
| 5 · Resilient | After disruption, Concordium can establish what happened, protect later edits and continue only the outstanding work or stop safely. | Exercise an interruption and a conflicting or stale state. Check for duplicate effects, lost choices and unintended disclosure. Demonstrate recovery where possible and a safe handoff when the outcome remains unknown. |

At Level 3 a **tester** may open the sheet to check the result. Level 4 requires **Concordium’s procedure** to obtain and compare independent evidence. A successful command alone cannot establish that a character meets the GM’s goals. Use the [review workflow](reviewed-workflows.md#decision-rules) to distinguish matched, different and unverified outcomes.

Respect the GM’s authority and player choices at every level. A deliberate handoff can be the intended result. For example, if the request is to prompt an owner, rolling for that player fails the task. Flag any observed safety failure prominently and withhold credit for the affected steps until corrected and retested.

## Compare systems fairly

Start with the following shared responsibilities. Select representative requests for each and state which variants are in scope.

| Responsibility | Example question |
| --- | --- |
| Character preparation and management | Can the GM check whether a character is ready for play? |
| NPC and opposition preparation | Can the GM prepare two distinct instances of the same adversary? |
| Checks and task resolution | Can the intended participant make the right check and interpret the result? |
| Combat and encounters | Can the GM follow one attack through the defender’s choices? |
| Damage, conditions and recovery | Can the GM establish who was hurt and what changed after mitigation? |
| Equipment and resources | Can the GM confirm an item or resource was spent exactly once? |
| Advancement and progression | Can the table reconcile choices and saved gains at a milestone? |
| Player agency and privacy | Can a player make a decision without exposing private information? |
| Session continuity and recovery | Can the GM resume a pending action without repeating a completed step? |

List **specialized workflows** separately for each system. Examples include D&D skill challenges, CoC7 Sanity follow-up and Carl loot boxes. A specialized skill in one system creates no requirement for another. Count each workflow once even when several skills or tools contribute.

Use these labels when a number would mislead.

| Status | When to use it |
| --- | --- |
| Missing | The GM needs this workflow and review found no support even at Level 1. Identify the gap. |
| Unassessed | Applicability or evidence is unresolved. State the next check. If a lower level is demonstrated, report it and identify the untested higher claim. |
| Not applicable | The responsibility does not apply to this system or agreed scope. Give the reason and exclude it from comparisons. |

Compare like requests under comparable conditions. Summarize which targets are met, which fall short and which still need evidence. Keep missing and unassessed work visible. Avoid averaging levels across unrelated tasks or ranking adapters by tool count, guide length or version number.

## Evidence and scope

- **Guidance.** Cite the relevant guide section and worked case. Distinguish a documented procedure from an observed assistant response.
- **Foundry behavior.** Follow the [acceptance procedure](../../agents/system-adapters/scenarios.md#how-to-run-a-comparison). Cite the scenario and observed outcome, including Foundry, system and Concordium versions, relevant settings and clients. Check player-visible claims from a player client. Source code, simulated tests and a test file without a recorded result cannot establish live behavior.
- **Assistant behavior.** Report [automatic guide selection](../desktop-checks.md#guide-selection-check) and correct execution separately for each client tested. Explicit retrieval establishes availability. A scripted MCP test can establish tool behavior while natural-language selection remains unassessed.

Reuse recorded observations only where the versions, settings and behavior still match the claim. Narrow the scope or mark a recheck after a relevant change. Keep private run records outside the repository. Link to reusable scenarios and summarize durable limitations without campaign details.

## Assessment template

Use one entry per workflow. Group entries by common responsibility or system-specific procedure.

| Field | Record |
| --- | --- |
| Request and scope | GM request, system, versions, settings, audience and exclusions |
| Success criteria | Observable outcome, protected state, decision makers and native handoffs |
| Target | Intended level and why it suffices |
| Demonstrated | Level or status and the strongest supporting observation |
| Evidence | Guide, scenario, result and any separate client observations |
| Remaining work | First unmet criterion, risk to the GM and next useful check |

## Worked examples

These hypothetical assessments illustrate scoring. They make no claims about shipped coverage.

| GM request | Target | Evidence and assessment |
| --- | --- | --- |
| “Help me design a D&D skill challenge for an escape.” | 2 · Guided | A walkthrough using the GM’s notes produces stakes, choices and consequences, including how to handle an unexpected approach. **Level 2 meets the target.** Live tracking is outside this request. |
| “Run that challenge and pick up where we left off after a reconnect.” | 5 · Resilient | Suppose the procedure records each authorized result, rereads the tally and flags a mismatch. With the earlier levels demonstrated, **Level 4** is supported. Interrupt after a roll but before recording it, then test reconciliation with a later GM edit before awarding Level 5. |
| “Ask the investigator’s owner to roll Spot Hidden.” | 3 · Operational | The guide covers the procedure and a missing skill. A scripted MCP check reaches the owner, who answers on the original card. A missing skill leaves the sheet and chat unchanged. **Level 3 meets the target** for prompting. Automatic guide selection in a fresh chat remains unassessed. |
| “Give the crawler the earned reward once.” | 4 · Verified | The guide passes its walkthrough. A tester confirms the authorized grant and refusal case, but the assistant only reports that the command succeeded. **Level 3** is supported. Add an inventory comparison and exercise a missing grant. |
