# B.8.6 · Native advancement decision

[Workflow](../../docs/system-adapters/reviewed-workflows.md) · [Character review](character-review.md) · [Initial research](../../showcases/watchtower/showcase-checks.md#what-advancement-does-today)

**Keep ability choices in Foundry.** For the proposed “put both points into Intelligence at wizard level four,” Concordium can show the expected score, start authorized advancement, report a pending decision and verify what was saved. The GM or designated player should make the choice in the native flow. The D&D system can continue to apply its own automatic steps. This evaluation changes no production code, permissions, adapter version or compatibility tier.

## What the source permits

- The [manager](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/applications/advancement/advancement-manager.mjs#L241-L313) can start a new item or reopen existing choices. It also supports [level changes](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/applications/advancement/advancement-manager.mjs#L386-L405). Reopening can reverse and restore other steps. It does not simply answer the pending question.
- With automatic application enabled, [render](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/applications/advancement/advancement-manager.mjs#L531-L568) asks the [flow](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/applications/advancement/advancement-flow-v2.mjs#L238-L243) for native data. The [base advancement](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/documents/advancement/advancement.mjs#L336-L348) returns false. The ability improvement inherits this behavior. A render hook can stop processing but supplies no documented answer channel.
- The [ability form](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/applications/advancement/ability-score-improvement-flow.mjs#L235-L269) considers available points, per-ability limits, fixed increases, locks and existing assignments. The lower-level [apply method](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/documents/advancement/ability-score-improvement.mjs#L176-L220) changes working data. Calling it alone would bypass parts of the form’s checks and would leave the manager’s progression unresolved.
- [Forward processing and step synthesis](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/applications/advancement/advancement-manager.mjs#L676-L780) are private. Grants can introduce steps after review. The [completion hook](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/applications/advancement/advancement-manager.mjs#L893-L940) permits a veto before saving. A veto closes the flow. The post-save hook signals completion. Neither hook offers a supported way to answer a particular step, wait for newly generated choices and resume.

## Release comparison

Reviewed tagged upstream manager, base advancement, V2 flow, ability improvement document and form, and actor implementations. These are source observations. Only **6.1.2 with 2024 content on Foundry 14.371** was exercised live for this decision.

| Release | Findings relevant to automation |
| --- | --- |
| [5.3.3](https://github.com/foundryvtt/dnd5e/blob/release-5.3.3/module/applications/advancement/advancement-manager.mjs#L880-L927) | Separate actor and embedded item writes run together. Its [ability form](https://github.com/foundryvtt/dnd5e/blob/release-5.3.3/module/applications/advancement/ability-score-improvement-flow.mjs) uses the older feat prerequisite check. Concordium withholds advancement on this family. |
| [6.0.6](https://github.com/foundryvtt/dnd5e/blob/release-6.0.6/module/applications/advancement/advancement-manager.mjs#L893-L938) | Uses [batch modification](https://github.com/foundryvtt/dnd5e/blob/release-6.0.6/module/documents/actor/actor.mjs#L3736-L3759) and the [updated prerequisite check](https://github.com/foundryvtt/dnd5e/blob/release-6.0.6/module/applications/advancement/ability-score-improvement-flow.mjs). The ability document matches both sampled 6.1 releases. |
| [6.1.0](https://github.com/foundryvtt/dnd5e/blob/release-6.1.0/module/applications/advancement/advancement-manager.mjs) and [6.1.2](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/applications/advancement/advancement-manager.mjs) | Identical manager, ability document, ability form and V2 flow between these two tags. The [6.1 actor batch](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/documents/actor/actor.mjs#L3814-L3834) handles parent context differently from 6.0.6. Keep the existing world-character scope. |

None of these four tags exposed a supported manager operation for submitting the proposed allocation. Do not infer support from a method name, a successful click in a test, or batch persistence. No conclusion about later releases or third-party automation.

## Live evidence and recovery

The packaged module and matching local MCP server ran against isolated worlds. Test-only browser interactions stood in for a GM. No observed demonstration or hosted session was involved.

- [Normal progression](../../tests/live/characters.mjs) completed the rogue and wizard, including ability choices. A first-run tour once covered the Next button. The test now exits that tour in the temporary GM client. Browser selectors stay in the test.
- [Cancellation](../../tests/live/character-review.mjs) left the earlier score of 16 intact and saved no wizard level. Verification stayed unresolved while the manager was open.
- [Stale completion](../../tests/live/characters.mjs) started a fifth-level wizard through MCP. A native rename after the dialog opened invalidated the working copy. The manager’s step array grew from 21 to 23, including synthetic steps. The displayed count grew from 20 to 22. The test operator chose a subclass and ability increase and tried to finish. Concordium’s warning appeared, the native completion hook never fired, the dialog closed and the entire saved actor matched the renamed snapshot. A new eligibility query rejected the stale request.

The [guard](../../systems/dnd5e/character.ts) covers managers Concordium started while the adapter hook remains active. It checks the actor and session at pre-completion. It cannot lock the world, prevent writes after the check or guarantee rollback. If the session changes during an open dialog, stop and reconcile the actual actor, owned items and pending UI before proceeding. After cancellation or veto, preserve saved work and plan remaining goals from fresh evidence. If completion is uncertain, report unknown and never replay to find out.

## Reconsider only with new evidence

Require a supported version-specific way to identify the current choice and submit validated data. Recheck authority, actor, source, costs and available options before each step. Stop for a new choice, changed dependency or uncertain result. Test late grants, going back, cancellation, session loss, stale actors and failed persistence independently on each supported family and content edition. A production change needs separate approval.

## Repeat the checks

Use the [local harness prerequisites](../../docs/system-adapters/compatibility.md) with Node 24, the installed 6.1.2 system, 2024 defaults and a clean temporary directory for the extracted module. The scene test creates its own minimal system. The tests use separate temporary profiles and worlds.

```sh
npm test
npm run package:module
export TEST_MODULE_PATH="$(mktemp -d)"
unzip -q dist/concordium.zip -d "$TEST_MODULE_PATH"
diff -qr dist/module "$TEST_MODULE_PATH"
node --test --test-concurrency=1 tests/live/scene-review.mjs tests/live/character-review.mjs tests/live/characters.mjs
```
