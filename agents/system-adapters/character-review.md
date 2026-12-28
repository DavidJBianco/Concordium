# B.8.4 · D&D5e character review

[Workflow design](../../docs/system-adapters/reviewed-workflows.md) · [Built-in D&D guide](../../systems/dnd5e/skills/characters/SKILL.md#plan-and-verify-a-character) · [Roadmap](../../docs/roadmap.md#system-adapters)

## Why a read operation

“Plan this wizard with Sage and two Intelligence increases. Will the final score be 18? Leave the character unchanged.”

`inspect_actor` gives us the saved character. `search_compendium` locates the exact background and class. Neither exposes the proposed source’s advancement IDs, point budget, locked abilities or automatic item grants. Starting the advancement manager can change the actor. A single D&D5e query fills that gap and reuses the same goal vocabulary for independent verification.

The [contract](../../systems/dnd5e/review-contract.ts) and [implementation](../../systems/dnd5e/review.ts) belong to the D&D5e adapter, version 1.4.0. Protocol 5, adapter API 2, the generic editor, current writes and native choice handling remain unchanged. The `character_review` check requires native source lookup, compendium access and visibility into active applications. It is independent of the write and manager-start probes. Check discovery on 6.0.x and 6.1.x. The operation is withheld on 5.3 and provisional families.

## One intention, two reads

1. For an authorized live review, call `describe_capabilities` and check for `dnd5e.review_character` revision 1. Pass the current `worldContext` to each live tool. Choose an existing world PC, including an already created blank one. Read `extensions.dnd5e.character.revision` with `inspect_actor`. Preserve the original goals independently of the estimates. An offline outline requires no world or actor creation.
2. Locate exact visible compendium Item UUIDs for the proposed additions. Send the input below to `review_character`. For clients without the alias, send that input to `query_system` with the advertised operation and revision. Omit `eligibility`. The example omits transport context and uses illustrative UUIDs.
3. Initially omit `choices`. Read each returned source’s steps and use the actual improvement IDs to model the proposed allocations. This second plan illustrates the original overshoot.

```json
{
  "phase": "plan",
  "subjectUuid": "Actor.draft",
  "expectedRevision": 5,
  "goals": [
    {"kind":"ability","key":"int","value":18},
    {"kind":"level","value":5}
  ],
  "proposal": {
    "baseScores": [{"key":"int","value":16}],
    "sources": [
      {"sourceUuid":"Compendium.example.origins.Item.sage",
       "choices":[{"advancementId":"sageChoice","increases":[{"key":"int","amount":2},{"key":"con","amount":1}]}]},
      {"sourceUuid":"Compendium.example.classes.Item.wizard","levels":5,
       "choices":[{"advancementId":"classChoice","increases":[{"key":"int","amount":2}]}]}
    ]
  }
}
```

4. Read `result.checks`. The estimate of 20 is a `predicted_difference`. Starting at 14 with those same increases gives a `predicted_match` of 18. Both plans have `verified: false`. A plan-only request stops here. Neither authorizes a base score change. The native choice belongs to the GM or designated player.
5. After separately authorized work or a cancellation, inspect the same PC again. Pass the latest revision, the same goals, `phase: "verify"` and **no proposal**. Verification compares fresh values with the supplied goals. It does not fetch a previous plan, so the assistant must keep the intended criteria and report any explicitly approved changes. Only a nonempty set of entirely matched checks returns `verified: true`.

## Evidence and limits

| Goal | How it is evaluated |
| --- | --- |
| Ability | Plan starts with the proposed or saved base and adds the listed fixed and proposed increases. Remaining points that can affect this score, unavailable source details, a material base/effective difference or an exceeded maximum leave the forecast unverified. Verify reads the current effective score. |
| Level | Plan uses the proposed new class target or current level. Verify reads total level. Include a separate class Item goal for class identity and levels. |
| Maximum HP and AC | Compare the current sheet with the exact requested value during verification. |
| Skills and slots | Compare rank or available standard slot count with the requested minimum. Verify resource availability separately from capacity. |
| Item | Supply an exact owned UUID or one unambiguous compendium reference. Optionally compare levels, quantity, equipped state or preparation. Always prepared counts as prepared. A missing owned item differs. A missing or ambiguous source link stays unverified. |

Source inspection covers new class, background and species entries only. Do not add an already owned progression category again. The forecast reads top-level configuration. `automatic_grant` marks an unconditional item grant in that configuration. `ability_choice` exposes the assignment data. `native_review` covers remaining steps, including optional grants, subclasses and other mechanics. The list cannot predict every nested grant, feat, roll or module effect. The read does not establish rules legality. Unknown fields cannot establish a match.

A changed actor revision, replacement actor or expired session invalidates the request. An open advancement leaves goals unverified. A closed dialog can also mean cancellation. Verify the saved state independently. No plan store, automatic correction, effect application, hidden advancement run or permission to replay is involved.

## Verification

- All 162 automated source tests passed. [Pilot tests](../../tests/character-review.mjs) include the read channel, invalid inputs, exact item references, optional grants, a newly introduced choice, stale session and actor, missing data and a throwing field. All 32 files in the extracted module ZIP matched the build output.
- The [isolated native test](../../tests/live/character-review.mjs) used loopback MCP on Foundry 14.371 and D&D5e 6.1.2 with 2024 sources. It saw the unresolved Intelligence allocation, projected 20 from base 16 and 18 from base 14, and confirmed the actual sheet still differed. Snapshots included the actor, dialog count and chat count. An explicit setup edit invalidated the initial revision. The test started a separate native wizard advancement, checked that verification stayed unresolved, then cancelled it. The prior score of 16 remained and no class level was saved.
- On an isolated copy of the [Watchtower adventure](../../showcases/watchtower/brief.md), all 23 goals per PC matched, including ability scores, level, maximum HP, AC, skill ranks, progression and gear. Ivo’s prepared spells and available third-level slot and Nessa’s equipped gear and ammunition were checked. Deliberately wrong and missing goals returned different and unverified. Both native actor records, scene, pause state, chat and dialog counts remained unchanged.
- The packaged two-character and original combat regressions ran on separate fixtures. The new review operation has live evidence only on the pair above. Other versions, 2014 source choices and third-party automation remain unverified. No hosted server or observed demonstration was used.

The subsequent [independent core exercise](scene-review.md) retained separate implementations. See the [native advancement decision](native-advancement.md) for the limits on automating choices.
