# Author a reviewed workflow

[Design and reuse decisions](reviewed-workflows.md) · [Review guide](../../skills/concordium-review/SKILL.md)

Start with the recipe. Use the developer template when the existing tools cannot provide a required guarantee. These examples describe how to write a workflow. They do not add an MCP tool, operation or executable framework.

## Recipe for a skill

Copy the relevant lines into a task guide, replace brackets and remove irrelevant branches. Keep the task’s special rules beside the recipe. Refer to the shared guide by its installed ID so the assistant can use it without repository access.

```text
Use the review guide with [task guide] for [trigger].
For advice only, use supplied details and bundled help.
For live work, confirm [world, system, capabilities] and bind [exact subjects].

Plan
Aim for [observable outcomes]. Preserve [values, privacy, exclusions].
Read [sources and current state]. Identify [dependencies and limits].
Use [supported preview] or label [estimate] and state what is unknown.

Review
Honor [existing authorization]. Reserve [choice] for [decision maker].
Explain [costs and audience]. Revisit [affected steps] after exclusions.
Stop at [requested boundary or mandatory decision].

Apply
Use [advertised writer] only for [authorized subset].
Recheck [revision, expected values, session and other prerequisites].
Keep [returned references and effects]. On pending work, wait for [owner].
On unknown effects, inspect [authoritative evidence] before any retry.

Verify
Reread [exact subjects]. Compare [each goal and protected value].
Distinguish [direct observation] from [prediction or unchecked condition].
Report [matched, different, unverified and next decision] to [audience].
```

### Example review note

> You asked to move three pins and keep their journal permissions unchanged. Two pins match the approved coordinates. The third changed after review, so it was skipped. The two linked journals still have the same readers. I haven’t checked the player canvas. I can prepare a fresh preview for the third pin.

This is a hypothetical report. Use evidence for each statement. An assistant may keep a compact private summary like the example below when combining multiple tool outputs. Never send it back as a command or treat it as proof of permission.

```json
{
  "intent": {"goal":"Move the selected pin", "preserve":["journal access"]},
  "plan": {"subject":"Scene.s.Note.n", "expectedX":450, "proposedX":650},
  "execution": {"operation":"use_update_preview", "field":"x", "status":"conflict"},
  "verification": [
    {"goal":"x = 650", "outcome":"different", "source":"read_document", "observed":500},
    {"goal":"journal access unchanged", "outcome":"unverified", "reason":"Access has not been reread"}
  ],
  "nextDecision": "Review the new position before proposing another change"
}
```

## Developer template

### Decide whether code is needed

1. Write the GM request, expected end state and one worked sequence of existing tools. Identify the specific missing operation or guarantee. A new recipe may be sufficient.
2. Choose the narrowest owner. General Foundry observations belong in core. A native mechanic belongs in its adapter. Coordinate tools in the server only when a shared guarantee requires it. Keep rules, calculations and system IDs out of the shared contract.
3. Name the exact identity, source revision or expected value, authorized audience, side effects, decision makers and stopping points. Document which parts the tool enforces and which remain with the GM or assistant.
4. Identify the independent evidence that can disprove success. State what to do when it is missing. Describe retry and undo only where actual operations support them.

### TypeScript sketch

This is a copyable design aid for a file at the checkout root. Adapt paths and types to the owning layer. Use the methods as responsibilities. An existing preview, query or writer may already implement one. A read-only workflow needs no `apply`. The types below do not enforce authority, authorize a write or define a wire schema.

```ts
import type { DecisionMaker, Progress } from "./shared/systems.js";

type Decision = { subject: string; owner: DecisionMaker; question: string };
type Review = { state: "ready" }
  | { state: "blocked"; reason: string }
  | { state: "needs_decision"; questions: readonly Decision[] };

type Evidence = { source: string; observation: string };
type Check = { goal: string } & (
  | { outcome: "matched" | "different"; evidence: Evidence }
  | { outcome: "unverified"; reason: string }
);

interface ReviewedOperation<Intent, Plan, Receipt> {
  // No writes. Keep original goals separate from a mutable world.
  plan(intent: Readonly<Intent>): Promise<Plan>;
  // Check the proposal and prerequisites. "ready" does not grant consent.
  validate(plan: Readonly<Plan>): Promise<Review>;
  // Recheck scope and current state inside the authorized writer.
  apply(plan: Readonly<Plan>): Promise<Receipt>;
  // Read fresh evidence even if the caller lost the receipt.
  verify(intent: Readonly<Intent>, plan: Readonly<Plan>,
    receipt: Readonly<Receipt> | undefined): Promise<readonly Check[]>;
}

// Only for an adapter that already exposes native progress.
type AdapterReceipt<Result> = { execution: Progress; result: Result };
```

- **Intent** holds independent goals and invariants. **Plan** identifies subjects, observations, operation revisions, steps, dependencies, expected effects and uncertainty. Keep the current session binding in the existing transport. Never copy credentials into a plan.
- **Review** describes prerequisites. A `ready` result is advisory. For an existing eligibility query preserve its native response, including uncertainty. Ask for only outstanding choices. If choices change what is proposed, review the resulting differences.
- **Receipt** preserves the operation’s actual result, including partial work. Core receipts keep their original field or row statuses. The illustrative adapter receipt captures part of a confirmed reply. Also inspect delivery and errors at the server boundary. An absent receipt after dispatch is an unknown outcome.
- **Check** compares a specific criterion with fresh evidence. Cover all required goals, including invariants. An empty list or a missing goal cannot establish success. If a later change obscures history, separate the current state from whether this operation caused it.
- For a new adapter operation, reuse the existing `Operation` schema and revision checks. Use `readOnly` for genuine reads. Declare eligibility only when implemented. Supply `progress` when success can leave outstanding work. No caller-supplied code, arbitrary field paths or generic plan execution.

## Test checklist

| Case | Required evidence |
| --- | --- |
| Plan only or excluded item | No mutation, targeting, chat, resource use or audience expansion. Excluded inputs cannot reappear through dependencies. |
| Delegation and late choice | Honor delegated scope once. Surface any newly required decision with the correct owner and original source. |
| Stale subject or context | A change between planning and writing blocks affected writes. Recheck after awaited native reads. |
| Interruption | Preserve known effects. Independently inspect an unconfirmed subject, prevent duplicate work and distinguish unattempted dependencies. |
| Wrong final result | Even with every command complete, a failed goal is reported. Missing or merely predictive evidence remains unverified. |
| Undo where supported | Check current saved values, preserve later edits and report unresolved fields. |
| Entry point | Exercise advertised MCP schemas and independently inspect saved state. For player claims check a separate client and report any untested audience. |

Keep fixtures disposable. Never use the prepared observer world for destructive or replay tests.
