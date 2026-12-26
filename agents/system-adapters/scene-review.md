# B.8.5 · Review a scene without a game adapter

[Workflow](../../docs/system-adapters/reviewed-workflows.md) · [D&D5e comparison](character-review.md) · [Live test](../../tests/live/scene-review.mjs)

## Request and review

“Let the lookout see through the north window and south gate. Keep both impassable. The gate must stay locked. If the gate has changed, finish the window separately and hold the southern reveal.”

The GM reviewed two independent sets of edits. The window would transmit sight and light. The gate would transmit sight and sound. An earlier proposal also opened the gate. The GM excluded that field. A reveal through the gate depends on a clear southern sightline. The window has no such dependency.

1. Confirm the world, GM session and capabilities. Record the scene, level, observer and target UUIDs. Use `read_document` to check the exact walls, level membership, coordinates, door type, state and restrictions. Establish both sightlines and movement paths with `check_scene_readiness` from the observer.
2. Use `preview_document_updates`. Check the proposed fields against the goals. Pass an explicit selection to `use_update_preview` with the same ID. Select only `sight` and `sound` on the gate and `sight` and `light` on the window. Omit `ds` from apply and undo. Omitting the entire selection would include all proposed fields.
3. Recheck protected values and prerequisites before each dependent write. A selected field can still change after the last read. In this test a native edit changed gate sound to limited just before apply. The [preview implementation](../../module/update-preview.ts) reported a conflict on sound and skipped gate sight. The window edits both applied.
4. Read both walls again and repeat the original path checks. Hold the southern reveal. Keep the window result. Ask for a new decision if the GM wants to reconcile the gate. Never retry the old selection as a repair.
5. In the separate undo exercise, the GM changed the window’s light restriction to limited. Undo targeted only the two applied fields. It restored sight, reported a conflict on light and preserved both native edits.

## Observed results

The [loopback harness](../../tests/live/harness.mjs) started a disposable Foundry 14.371 world with a manifest-only test system. The first MCP call returned `core_only` and zero adapter operations. The test created the scene, level-specific walls, actor, ownership and tokens through MCP. Only the disposable fixture was activated for both clients. Both clients and the temporary world were removed after the run.

| Evidence | Before | After apply | After selective undo |
| --- | --- | --- | --- |
| Saved gate | Locked, opaque | Locked, opaque, sound limited | Same |
| Saved window | Opaque | Passes sight and light | Opaque, light limited |
| GM sight prediction, north / south | Blocked / blocked | Clear / blocked | Blocked / blocked |
| GM movement prediction, both direct segments | Blocked | Blocked | Blocked |
| Independent player client, visible targets | Neither | North only | Neither |

**The test passed with a deliberately partial edit.** The original request for clear sight through both openings remained unmet. The GM report identified the south mismatch and kept `playerViewVerified: false` throughout. The test separately observed the active vision source and target visibility on the player canvas. It did not attempt actual movement, test routes around walls or measure sound or light propagation. No player component was added.

## What to share

| Guarantee | Scene review | Character review |
| --- | --- | --- |
| Subject and intent | Scene, level, wall and token UUIDs plus the GM’s field selection and path goals | Actor, source UUIDs, level and score goals, allocated points |
| Forecast | Proposed field values. Check geometry separately on the current canvas. | Advancement configuration and proposed allocations. Further choices can appear. |
| Conflict boundary | Selected fields on one document. Other documents can still apply. | Actor and session guards. The native manager has a working copy. |
| Recovery | Undo applied fields only while saved values match. | Inspect actual actor and items after completion, cancellation or interruption. No generic undo. |
| Verification | Fresh documents, directed collision predictions and independent player evidence | Fresh revision and supplied goals, with explicit unknowns |

Keep the [skill and developer templates](../../docs/system-adapters/review-template.md). Both cases need exact subjects, explicit authority and a fresh comparison with the original intent. They use different evidence, conflict scope and recovery. A common executor or reusable approval token would add no tested protection. The assistant must still track dependencies. When edits depend on one another, split the calls and verify the prerequisite first. A preview cannot lock an excluded field or prevent another user’s subsequent edit. Recheck the lock before a reveal and stop if its state is unknown.
