# B.9 · Area templates

## GM workflow

With no location, use the existing native activity dialog. The GM places the shape on the canvas. Record the card and returned Regions independently. If the card exists without a Region, inspect it and use its placement control. Never recast to repair placement.

For a specified location or tactical goal, use two adapter operations. A read-only preview needs the caster token, owned activity, slot and exact token identities. The GM or authorized operator reviews the center, range, collateral, protected creatures, visibility and recipients. Apply the one-use plan only while the same scene, targets and resources remain current. A changed scene needs a fresh preview. After native use, verify the card, slot and persisted Region. Stop on uncertainty. There is no rollback claim across separate Foundry writes.

## Boundaries

- Shared Foundry geometry handles coordinates, candidate points and native Region membership. Evaluate square centers and intersections within a bounded search. Define behind as farther from the caster through the anchor. Hard inclusion and avoidance always win. Maximize requested hits, then minimize collateral, the number of creatures relying on protection and finally casting distance. Report the search domain. No claim of continuous optimality.
- D&D5e owns the spell shape, scaling, range, cast, feature checks and target descriptors. Start with single fixed Fireball-style spheres on a flat square grid. Leave unsupported shapes and special rules to the GM. A Region is visible on the map regardless of card audience.
- Keep creatures required outside the area distinct from creatures protected inside it. For Sculpt Spells verify the owned feature, eligible evocation, spell level, number of other creatures and caster sight. Report successful saves and zero damage where applicable. Preserve geometrical membership. Never grant persistent immunity or silently drop a target.
- The skill resolves names, party membership, intended viewpoint and ambiguous choices. Treat previews as private GM information. No automatic saves, HP changes or unattended combat. The MCP transport and other systems need no D&D rules.

## Implementation

- `use_activity` retains the native dialog. It returns `placement` plus the returned Region UUIDs, shapes and `inside` token UUIDs. A used card without confirmed placement leaves a GM review step. Never use the pre-cast selection as coverage evidence.
- `preview_template` returns the center in scene pixels, distances in feet, search size, token names and UUIDs, collateral, protected and affected sets. Placement accepts a point, a relative anchor with an optional offset, or optimization. The agent translates names to UUIDs before the call. Provide `require` for mandatory hits, `prefer` for desired hits, `spare` for creatures who must stay unharmed and `avoid` for strict physical exclusion. Include allies explicitly. A desired group with zero hits yields no plan.
- `cast_template` accepts the caster and plan ID. Up to 32 plans live in the GM session for five minutes. Recheck prepared activity, source, level, available slot, token identities and positions, walls and constrained coverage. A plan is consumed on the first native attempt. Recheck the reviewed point without rerunning the optimizer. Changes or vetoes after use are uncertain outcomes requiring inspection. Keep the GM’s current selection intact.
- The adapter sends affected descriptors directly to the native card, suppresses its interactive placement for directed use, and creates the visible Region with D&D origin, dimensions and slot-level flags. It respects placement hooks. The GM-side linked damage handler refuses stale or edited target lists. This does not constrain unrelated cards, other modules or manual HP edits.
- Shared `module/area.ts` supplies the search and coverage helpers. Foundry computes unsaved Region shape constraints before each membership test. Saved coordinates and a movement check prevent interpolation from moving the center. Shared `give_actor_item` retains the original compendium UUID so any adapter can verify provenance. No new transport or campaign schema.
- Only the D&D5e adapter interprets evocation, spell slots, the 2014 Fireball entry’s blank recipient type and the two recognized Sculpt Spells sources. For each candidate the adapter automatically considers Sculpt Spells for any `spare` creatures inside. No feature request or additional resource is required. Keep `protect` for mandatory inclusion with protection. Reject a candidate if even one creature needing protection is ineligible or the combined allowance is exceeded. The caster cannot protect themselves. Show the resulting protected set in the preview and recheck it on apply. Block hidden, invisible or obstructed choices and blinded casters. Require `confirmSight` from the GM for lighting, senses and exceptional cases. Do not infer those from the GM view.

## Verification and limits

Run `npm run test:templates` with the [local harness](../../tests/live/harness.mjs) prerequisites. Set `DND5E_EDITION=legacy` to use the 2014 entries. The [test](../../tests/live/templates.mjs) starts a fresh world, connects through MCP, calls `describe_capabilities` and checks the GM and player clients independently. The packaged module passed both editions on Foundry 14.371 with D&D5e 6.1.2.

| Case | Observation |
| --- | --- |
| Manual | The harness operated the native GM dialog and map. Both clients showed a 20-foot circle. Canceling placement after the cast spent one slot and posted a card without adding a Region. |
| Relative | Five feet beyond Guard #3 yielded the expected center. The preview flagged Mira as collateral. |
| Search | All three goblins were caught with no collateral. A separate search covered all three guards while keeping Mira outside. |
| Sculpt Spells | With Mira between two guards, the ordinary caster could only hit a subset safely. The eligible caster automatically protected her while hitting all three. Strict exclusion still blocked that shot. Both clients’ cards named only the guards. With Mira currently targeted the GM rolled linked damage through the native activity and verified all three retained recipients. No damage was applied. |
| Refusals | Impossible avoidance, a wall, a moved anchor, replay, missing feature, too many choices, self-protection and missing sight confirmation all stopped before spending. |
| Interruption | A placement hook veto after usage left the card and cost intact. The result was unknown and replay was refused. |

Directed use requires compatible D&D5e 6.1 APIs, one fixed save-for-half sphere without extra costs, effects or concentration, an active square grid in feet, one elevation on the viewed level and at most 100 tokens there. The scan stops at 8,192 points. Use native placement for other shapes, hidden recipients, shared actors inside, unusual targeting and special line-of-effect rulings. Creature coverage follows Foundry’s movement-restricted Region. No around-corner simulation, third-party automation validation, private map overlay or automatic application of saves and damage. The showcase and hosted server remained closed.
