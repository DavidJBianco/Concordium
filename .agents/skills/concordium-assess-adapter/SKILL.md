---
name: concordium-assess-adapter
description: Assess how mature a Concordium game system adapter, system-specific skill or GM workflow is. Use for evidence-backed baselines, cross-system comparisons, gaps and what it would take to reach a target level. For developers working in the Concordium checkout. Skip ordinary play and setup requests.
---

# Assess Concordium adapter maturity

Read [the maturity model](../../../docs/system-adapters/maturity.md) first. Use its current levels, status labels, evidence requirements and assessment template. Its worked examples are hypothetical. Resolve the paths below from the Concordium repository root.

Default to a read-only review of the checkout and existing evidence. Report in chat unless asked to save results. A maturity question alone gives no reason to open a world, access private campaign material, change code or start a playtest. When live verification is requested, follow `AGENTS.md` and the [acceptance procedure](../../../agents/system-adapters/scenarios.md#how-to-run-a-comparison).

## Set the scope before scoring

- For one workflow or skill, use the GM’s requested finish line. Separate advice, execution and recovery when the user needs independent judgements. For “what would it take to reach Level 5?” address that target explicitly.
- For an adapter baseline, cover each shared responsibility in the model with a representative request or a justified status. Group distinctive mechanics separately. Indicate what the sample leaves out.
- For comparisons, use the same GM intent, audience and success criteria across systems where possible. Adapt the procedure to the rules of each game. Count a workflow once. A unique procedure in one system creates no obligation for peers.

Use stated targets where available. Otherwise propose and label a target based on what the GM needs, before looking for proof. Specify the expected result, protected state, decision maker and acceptable native handoff. If the request is to prompt a player, sending the prompt and rolling on their behalf have different outcomes.

## Trace each claim

1. Identify the checkout revision and relevant local changes. Find bundled systems under `systems/` by exact ID. Use the [adapter index](../../../docs/system-adapters/README.md) and [compatibility guide](../../../docs/system-adapters/compatibility.md) to locate supported combinations. Separate current source from installed or historical releases. Exclude test-only adapters unless requested.
2. Read the relevant `systems/<id>/guide.md`, optional `skills/<name>/SKILL.md` under that system, and shared guides under `skills/`. Walk through a normal request and an exception. Trace the steps through `contract.ts`, imported operations, the browser handlers and any shared tools they rely on. Check version gates, settings, ownership and audience. A recipe can use several tools or none.
3. Match the workflow to [acceptance scenarios](../../../agents/system-adapters/scenarios.md), tests in `tests/` and `tests/live/`, and recorded outcomes in the [roadmap](../../../docs/roadmap.md#coverage-and-remaining-checks) and `agents/system-adapters/`. Check what ran, on which versions and clients, who made each decision and who checked the result. Cite the observed result alongside the test. A test definition or historical milestone alone cannot establish current behavior.
4. When a run lacks an exact build, use scoped Git history and diffs to check for changes to the tested path. A documentation commit dates the record only. Label unknown versions and separate historical results from current claims when the evidence cannot be carried forward.
5. Apply the rubric cumulatively. Explain the first unsupported requirement. Distinguish a tester’s observation from Concordium comparing the result itself. Check whether recovery evidence covers the same interrupted action and conflicting state. Keep narrower proven results when evidence for a broader claim is uncertain. Flag safety failures prominently.
6. Report guide quality, MCP behavior and assistant behavior separately. Only credit automatic selection or correct execution for a client with corresponding [observations](../../../docs/desktop-checks.md#guide-selection-check). An explicit guide read does not establish automatic selection.

## Present the assessment

Lead with what the GM can rely on and the most consequential limitation. State scope, assumptions, versions, clients and evidence gaps once where shared. For multiple workflows, use a comparison table with the GM request, target, demonstrated level or status, supporting observation with a source link, and first gap. Expand only where needed to cover the assessment template.

Distinguish met targets, capability gaps and missing proof. Avoid aggregate scores. Prioritize the next checks or improvements by risk to players and GM impact. For each recommendation, name a concrete scenario and observable pass condition. When evidence is the gap, recommend a check before proposing new automation.
