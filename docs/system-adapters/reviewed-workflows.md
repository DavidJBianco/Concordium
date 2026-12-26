# B.8 · Reviewed workflows

[Architecture](README.md) · [Author templates](review-template.md) · [Built-in Review guide](../../skills/concordium-review/SKILL.md) · [Roadmap](../roadmap.md#system-adapters)

**B.8 complete.** Use the shared review guide and templates with the existing contracts. The [character pilot](../../agents/system-adapters/character-review.md) and [core scene exercise](../../agents/system-adapters/scene-review.md) have different conflict and recovery rules. Keep enforcement with the operation that understands the data. [Native choices](../../agents/system-adapters/native-advancement.md) stay with the GM or designated player.

## B.8.1 · When to use review

Use this pattern when success depends on several operations, the GM can exclude parts, a change has a significant side effect, or the final goal differs from an individual tool’s result. A straightforward read or an explicit single action can stay short. A review need only involve the GM when decisions remain or the task requires explicit confirmation.

The [showcase](../../showcases/watchtower/showcase-checks.md) exposed the distinction. Each increase to Ivo’s Intelligence succeeded. The resulting 20 missed the requested 18. Even a verified write can leave the overall request unsatisfied.

| Record | Question | Retain |
| --- | --- | --- |
| Intent | What would satisfy the GM? | Required outcomes, protected values, audience, exclusions, delegated choices and stopping point. Preserve this independently of the plan. |
| Plan | What do we propose given current evidence? | Exact subjects and sources, observed state, dependencies, expected effects and costs, decisions and their owners, limits and verification method. |
| Execution | What actually happened? | Each dispatch and its returned references, confirmed effects, pending decisions, failures, skipped work and any uncertainty. Never replace observed results with expected ones. |
| Verification | Does fresh evidence meet the intent? | Per-goal comparison, source and scope of the observation, mismatches and remaining uncertainty. Include protected values. |

### Decision rules

1. **Plan.** Start from the GM’s outcome. Advice uses supplied facts and bundled help only. Authorized live work begins with capabilities and fresh subject reads. A proposal can be an assistant estimate or a supported native preview. Label the difference. Some effects are only knowable after an action.
2. **Review.** Separate approval of the proposal from eligibility to perform it. Apply existing delegation within its scope. A plan-only request stops before writing. Show unresolved choices, costs and audience changes. Recompute dependent steps after exclusions. Never infer permission to reveal, grant access, spend another resource or make a player’s choice.
3. **Apply.** Check the session, exact subjects, operation revision, current values and authorization as close as possible to each mutation. Use native guards. Keep receipts by step. If new choices appear, preserve completed work, return to review for the affected steps and stop their dependents. A missing reply after dispatch takes precedence over a convenient failure label.
4. **Verify.** Reread the same subjects independently of the write response. Compare against the original goals. Report **matched**, **different** or **unverified** for each required condition. An excluded change stays excluded. Its protected values may still need checking. A difference or unknown blocks a claim of full success. A proposed repair has its own scope and authority.

These are logical stages. Review can happen more than once. A new session invalidates live handles. Re-establish the intended world, reconcile any effects already made and reconstruct only the remaining proposal. Keep review records private and transient by default. Never put session credentials, private GM notes or raw error data in player messages.

## B.8.2 · Responsibilities

| Layer | What it should own | Where to start |
| --- | --- | --- |
| Assistant and skills | Preserve intent, choose the relevant procedure, surface tradeoffs, ask for unresolved decisions and report evidence. | [Review](../../skills/concordium-review/SKILL.md) plus a [task-specific recipe](review-template.md#recipe-for-a-skill). |
| MCP server and shared contracts | Authenticate the current context, advertise operations and schemas, validate inputs and outputs, distinguish delivery from execution. | [Existing contract mapping](#mcp-contract-mapping) and [developer template](review-template.md#developer-template). |
| GM module | Enforce permissions, inspect current state, protect supported writes from stale values and verify saved records. | Existing document previews, command handlers and adapter dispatch. |
| Game adapter | Interpret native mechanics, applicable versions, legal choices, costs, native effects and the meaning of evidence. | Existing adapter hooks and typed operation schemas. Keep system-specific terms here. |

The guide is available offline through `get_skill` with `{"skill":"review"}` and `concordium://skills/concordium-review/SKILL.md`. B.8.2 registered it in [the bundle](../../server/environment.ts). Existing task guides refer to it where applicable. Loading a guide never grants live authority.

### MCP contract mapping

Use the following conventions across skills. Today these are a **mapping of existing responses**, with a proposed reporting format in the template. There is no universal plan endpoint, automatic conversational approval record or required new response envelope.

| Signal | Read today | Interpretation |
| --- | --- | --- |
| Capability | `describe_capabilities` and the advertised core actions, adapter operations, revisions and schemas | Bind calls to the returned context. A capability says the operation is available in this session. |
| Proposed change | Existing preview rows and `previewId` where supported, otherwise a clearly labeled estimate | A preview ID refers to specific proposed document fields. It carries no approval. |
| Eligibility | For an advertised write with eligibility support, `query_system` with `eligibility: true` and the exact operation, revision and input | Read `result.eligible` and `result.status`. An eligibility query can complete successfully and return `requires_decision`, `ineligible` or `unknown`. A positive result reserves nothing. |
| System action | Advertised alias or `invoke_system` for a write. Check errors, `delivery`, `execution` and `result`. | A confirmed delivery may leave work pending. Use the actual native source, decision maker and instruction. Reinspect after resolution or cancellation. |
| Core action | Operation-specific fields, including preview field results and batch `results` by index | Preserve each native status. Batch `completed` describes one row. An error response can include earlier successes. Do not expect adapter fields on core replies. |
| Outcome | Fresh document, item, token or other supported observations | Check the intended subject and audience. A collision prediction cannot establish what a player saw. Limit each claim to its evidence. |

Use [existing execution semantics](README.md#execution-and-recovery). A refusal before dispatch permits reconsideration. A pending decision pauses its branch. Known partial work permits only safe, independent authorized work. Unknown effects require inspection before retry or undo. `retrySafe` is a transport or operation hint, never authorization. Keep **review needed** as a planning decision and **different** as a comparison outcome. Neither is a new execution status.

## B.8.3 Reuse and gaps

| Existing implementation | Guarantee worth reusing | Boundary or missing piece |
| --- | --- | --- |
| [Bridge context](../../server/foundry-bridge.ts), [live entry points](../../server/index.ts) and [selection tests](../../tests/adapters.mjs) | Bind calls to the client target and current GM session. Check access mode and advertised revision. | No evidence of GM approval or continuing validity of an earlier sheet. |
| [Adapter dispatch](../../module/adapters.ts), [contracts](../../shared/systems.ts) and [hardening tests](../../tests/adapter-hardening.mjs) | Distinguish preflight decisions from execution. Recheck session and subject after awaited eligibility. Use typed progress and native pending references. | A pending reference describes manual work. It cannot resume a native dialog or prove completion. |
| [Preview implementation](../../module/update-preview.ts), [teardown](../../module/bridge.ts) and [tests](../../tests/campaign-workflows.mjs) | Session-local proposals for existing supported fields, selected apply, stale conflicts, saved-value comparison and conditional undo. | No arbitrary new fields, character progression or cross-document transaction. Partial application and selective undo require per-field state. A globally single-use preview ID would break these semantics. |
| [Batches](../../server/index.ts), [staging and locks](../../module/session.ts) and [recovery tests](../../tests/session-workflows.mjs) | Batches stop and report unattempted rows. Encounter staging can reconcile a matching key. Local locks serialize or reject competing work on a key. | Keys protect only the operations that define them. Local locks do not exclude independent Foundry edits. A lost reply does not make an ordinary create safe to repeat. |
| [Character adapter](../../systems/dnd5e/character.ts) and [tests](../../tests/dnd5e-characters.mjs) | Expected revisions, base-value checks, native manager guard and saved progression evidence for the covered cases. | B.8.4 adds a bounded forecast and independent comparison of supplied goals. Other choices can still emerge. A changed dependency can invalidate assumptions even when a single field still matches. |
| [Scene checks](../../module/scene-paths.ts) and [tests](../../tests/scene-expectations.mjs) | Compare explicit expectations with bounded evidence and report unknowns even without an adapter. | The semantics are specific to visibility and geometry. General verification needs a reader appropriate to each goal. |

### Minimum shared change

**Through B.8.3.** Register the reusable guide through existing discovery. Keep protocol 5, adapter API 2, operation revisions, tool list, campaign storage and the Foundry module unchanged. The review and comparison vocabulary can be used in an assistant’s private work summary. A guide cannot lock a subject or enforce approval.

**B.8.4.** Existing sheet inspection covers much of the saved state but omits the proposed compendium choices and costs. A [single read-only D&D operation](../../agents/system-adapters/character-review.md) supplies native configuration and compares supplied goals. It reuses the operation catalog and typed outputs. The assistant retains the intent and checks the actual result. Existing writes and native decision handling remain unchanged.

**B.8.5.** The [core scene exercise](../../agents/system-adapters/scene-review.md) reused previews, selective apply and undo, document reads and scene checks. A stale selected field blocked its document. An independent edit succeeded. Shared intent and reporting guidance fits both workflows. Neither case requires a shared implementation. An excluded field needs a fresh check, and prerequisites spanning documents need explicit sequencing. A new privilege, durable plan, approval token or resumable write would require separate design and tests.

**B.8.6.** The [native evaluation](../../agents/system-adapters/native-advancement.md) found no supported path for submitting a chosen allocation and progressing through new decisions on the sampled releases. Keep the native prompts and existing guard. Browser interaction remains test-only.

## Checkpoint evidence

The Node 24 build and all 157 source tests passed, including offline tool and resource discovery, stale preview and eligibility checks, uncertain updates and selective undo. The TypeScript template type-checked, the JSON example parsed and the macOS companion checks passed. The [desktop runtime test](../../tests/desktop-clients.js) used temporary profiles and a simulated GM. Both Codex and Claude Code read the seven bundled guides through MCP, including Review. Codex also compared the resources. This tests explicit retrieval. [Automatic guide selection](../desktop-checks.md#guide-selection-check) in fresh conversations remains unverified.

[B.8.4](../../agents/system-adapters/character-review.md#verification) added read-only forecasts and saved goal comparisons. [B.8.5](../../agents/system-adapters/scene-review.md#observed-results) ran in a world with no adapter. [B.8.6](../../agents/system-adapters/native-advancement.md#live-evidence-and-recovery) covered normal progression, cancellation, late steps and a stale completion attempt. The final run passed all 162 source tests and four live tests with the extracted package. All 32 module files matched. No hosted world or observed demonstration was used.
