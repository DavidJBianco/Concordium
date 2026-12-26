# System adapters • Milestones B.1–E

[Architecture overview](../architecture.md) · [Create an adapter](create-an-adapter.md)

**Milestone E** adds [Dungeon Crawler Carl](milestone-e.md) as the third bundled adapter. The [GM brief](prize.md) doubles as a build input. The remaining review is the observed playthrough.

**B.9** adds [reviewed area templates](templates.md) before the next showcase.

**B.8 review point.** See the [core scene review](scene-review.md), [D&D5e character pilot](character-review.md) and [native advancement decision](native-advancement.md). The foundation, fictional test package and D&D5e adapter are implemented. CoC7 is the second bundled adapter in C. The full switching matrix passed in D.

- [Roadmap](../roadmap.md#system-adapters) · [Four-system study](study.md) · [Acceptance scenarios](scenarios.md)
- [Milestone B](milestone-b.md) · [Compatibility](compatibility.md) · [Hardening](hardening.md)
- [Demonstration design](demonstration.md) · [The Bell at Broken Watchtower](bell-at-broken-watchtower.md) · [Paused showcase](showcase-rebuild.md)

## C · Call of Cthulhu proof of concept

**Implemented.** See [C results and operation boundaries](milestone-c.md) and the [Keeper brief](last-broadcast.md). No shared runtime changes were needed. The shared combat guide checks for native prompts in the active adapter. The CoC7 adapter uses `check_coc7_skill`, `inspect_coc7_card`, `start_coc7_opposed` and `apply_coc7_first_aid`. Native Sanity interpretation, contest setup and treatment safeguards stay in CoC7. Rehearsal clients and camera cues stay in the test harness. A standard result, an outstanding player prompt and a revised roll have different meanings. Preserve that distinction across client reconnects.

Use the existing contract, module adapter and system guide boundary with the exact ID `CoC7`. A single registration should serve both games. Keep investigator resources, embedded skills, percentile difficulty, degrees of success and Keeper decisions in CoC7. Share only operations with the same meaning across systems. Record each necessary shared change.

A Keeper needs to locate an existing skill, call for a roll or authorize it directly, and inspect the revised result on the same chat card. Use `inspect_actor` and the existing inventory with adapter extensions for discovery. Add typed operations for missing rules procedures. Never create a missing skill during a read. Check the actor, owned item, current value, audience and roll settings before spending a roll. Read outcomes through native APIs and re-read after native intervention. Preserve visibility, stop on ambiguity and never replay a roll after reconnecting.

Exercise the [C1–C7 cases](scenarios.md#call-of-cthulhu--the-last-broadcast) on disposable local clients. A documented native handoff is acceptable for opposition, pushes, Luck, combat and Sanity. Test a second version before claiming compatibility. Prepare the untouched adventure separately for review and leave it closed.

## Agreed constraints

- Concordium is unreleased. Replace internal contracts in a coordinated build. There is no old-wire support, schema migration or need to keep old callers working. Preserve the GM's D&D workflows, outcomes, audiences and manual safeguards.
- Keep the same module ID, world settings, flags, links, campaign folder layout, native library roots and S3 paths. Separate worktrees have independent build products and development profiles. Both can select the same campaign folder. Use one matching module/companion pair at a time and avoid concurrent writes to shared materials. Pair again when a build identity changes.
- Read the D&D world default and relevant Actor and Item source editions independently. Test 2014, 2024 and mixed content. Native rules remain authoritative. Do not change an edition setting on behalf of the GM.
- Keep Level 2 operation. A requested use may spend resources and roll the initial attack. Tracking progress never authorizes automatically resolving saves, follow-up damage, effects or reactions.
- Use disposable **local** Foundry worlds and agent-controlled GM and player clients. No hosted access without explicit GM authorization. Human usability testing is optional. Milestone C used the locally supplied Keeper Rulebook.

## Design decisions

Keep one module, one companion, one local MCP server and one active GM world. Bundle D&D 5e, Call of Cthulhu and Dungeon Crawler Carl as peers. [Milestone D](milestone-d.md) tested Carl and Alien as core-only. [Milestone E](milestone-e.md) switches into the Carl adapter and retains Alien as core-only. Use a fictional system as a test of unforeseen mechanics. No preference setting chooses the active ruleset.

A GM switching worlds keeps the same client registration. Once the next GM tab connects, a fresh capability read identifies the world, system, versions, available actions and limitations. A GM can use journals and maps even when Concordium has no rules expertise for that world.

| Review question | Recommendation | Cost or alternative |
| --- | --- | --- |
| What stays common? | Document identity, permissions, native Foundry operations, review, transport and delivery status. Each adapter owns rule interpretation. | Duplicating a small amount of system logic is preferable to a universal character, attack or resource model. |
| How do we add a new mechanic? | Bundled, namespaced operation descriptors with validated inputs, results, eligibility and guides. | New mechanics require a coordinated build of both halves. No runtime plugin loader. |
| What should clients see? | A stable core, session-filtered tools for clients proven to refresh, and a stable catalog/invocation path for clients that cache. | A catalog adds a lookup. A stale client must still be safe even if it never refreshes. |
| How much compatibility do we promise? | Exact tested combinations plus narrowly declared compatible paths with probes. Unsupported mutations stay unavailable. | A new game release may initially offer fewer operations. |
| What happens after a world switch? | Require explicit session binding for live operations. Keep offline guides and permitted local files accessible. | Existing callers must learn to pass a context from discovery. Install the matching builds together. |

### Why these decisions

- **D&D** can spend a slot before an attack is confirmed. Track execution steps separately from the rules outcome.
- **CoC7** can change the result on the same card. Bind a decision to a specific revision. Some skill lookups can create an Item.
- **Alien** can create several combatants for one token. Keep combatant identities and preserve native order even in core-only mode.
- **Carl** can represent shared progress with a GM screen Actor that the Create Actor dialog hides. Distinguish registration, world configuration, actual availability and subject eligibility.

## Responsibilities and packaging

| Location | Responsibilities |
| --- | --- |
| `shared/` | Stable command envelope, session and revision types, operation descriptor format, validation rules and result states. No list of every game's mechanics. |
| `module/` | Read active GM/world identity, resolve exact Foundry documents, provide core handlers, register at most one adapter, validate again at execution, enforce authority, manage hooks and report evidence. |
| `server/` | Negotiate each connection, serve locally bundled MCP schemas and skills, bind clients to sessions, validate requests and results, coordinate review and dispatch. |
| `companion/` | Display world, system and adapter versions, support status and understandable reasons. No rules logic, system switch or second daemon. |
| `skills/` | Five core guides for setup, content, delivery, play and storage. Keep targeting, PC authority, privacy, verification, generic rolls and encounter operation here. |
| `systems/<id>/` | Manifest, shared schemas, server descriptions and recipes, module handlers/readers/hooks, supplemental skills and tests. Only this directory should need edits for a new mechanic within the supported contract. |

[TypeScript](../../tsconfig.json) builds four source roots. The [builder](../../scripts/build.mjs) discovers exact system directories and generates a registry for each side. A package provides `contract.ts`, `adapter.ts` and `guide.md`. [D&D5e](../../systems/dnd5e/contract.ts) is the sole production package. Imports are local and static. Registration has no Foundry side effects. Browser handlers share core module instances. The server bundles the guide and contract for [build identity and offline help](../../server/environment.ts). The [fictional package](../../tests/fixtures/bellkeepers/) enters a temporary checkout only.

The builder checks directory names, contract identity, API, guide, operation namespace, revisions and duplicate bindings. The two registries include a fingerprint of the package sources. Protocol 5 carries the Foundry version, native core and adapter checks, selected active module versions and offer inside authenticated confirmation. A fingerprint disagreement disables the **whole package**, a conservative choice while both sides ship together. Per-operation probes can still produce partial support with a matching package. Never load code or schemas supplied by a world.

## Session and activation

```text
Offline help → authenticated GM → verify world and native versions → probe locally
                                                                     │
                            core only ← no match or unsupported ─────┤
                                                                     ↓
                                               negotiate common operations
                                                                     ↓
                                                 active or partial support
                                                                     │
               disconnect, replacement, changed user or rules context ↓
                         expire previous context → rediscover before dispatch
```

1. **Identify.** Use the existing [paired connection](../../server/negotiation.ts) and single-responsive-tab protection. The authenticated GM module reports origin binding, world ID, GM identity, exact system ID and version, Foundry build and module version. Treat origin, world and GM as separate checks. Respect named targets and existing campaign scope. The adapter never launches a world or logs in.
2. **Select.** Both halves perform exact, case-sensitive lookup (`CoC7` matters). Select a version implementation from the bundled registry. Probe without rolls, writes, imports, dialogs, broadcasts or changed settings. Probe errors disable affected capabilities. Install hooks once, after successful selection and negotiation. Never initialize inactive systems. Register a disposer for every hook or observer and undo partial activation on failure.
3. **Negotiate.** Compare the bundled package fingerprints and available operation IDs after authentication. Both halves have the versioned schemas locally. Effective operations are the intersection of bundled server definitions, module handlers, compatible versions, world prerequisites and GM permissions. An unknown operation reported by one side stays unavailable. The current build treats a package mismatch as core-only. Incompatible adapter APIs disable that adapter. Reject incompatible bridge protocols through the existing update path.
4. **Bind.** Issue an opaque live context to the requesting MCP client through `describe_capabilities`. Bind it to the server instance, client/target scope, authenticated GM tab, world, system, game epoch and adapter generation. Require the caller to echo it on world-bound calls, including generic writes, live asset access, previews and continuations. A server silently attaching its latest context to a stale request would permit a wrong-world write. A matching document UUID proves nothing about its world.
5. **Execute.** Check context on both sides, then re-resolve subject, ownership, available resources, settings, target list and reviewed values. Repeat checks after a dialog or wait before any further write Concordium controls. Global support never guarantees a given subject is eligible. If the native procedure itself controls the remaining steps, report that boundary and inspect uncertain outcomes.
6. **Expire.** Stop new dispatch before replacing an adapter. Dispose hooks, observers and temporary references. Expire pending choices, history, previews, selection plans and cached capabilities. Clear world-specific guidance for future reads. Restore temporary canvas state only in the same valid session if it still matches what we set. Never apply restoration against a replacement world.
7. **Reconnect.** Preserve MCP and offline help during an outage. Re-negotiate even with the same tab or same world name. Issue fresh contexts and reject old replies. A changed rules setting that changes the operation list also rotates the capability generation. Recheck rapidly changing values per call. A supported adapter failure can fall back to the independently verified core only after safe teardown. If session identity is uncertain, block live dispatch.

Build on [bridge session and game epoch](../../server/foundry-bridge.ts) and [module queue checks](../../module/bridge.ts). These protect requests already in flight. They cannot identify a stale plan first submitted after a switch. Reuse [asset review scoping](../../server/asset-tools.ts) where applicable. Keep authentication separate from context freshness.

**Coordinated change.** Protocol 5 and adapter API 2 replace protocol 4 and adapter API 1 on this branch. Install the matching module and companion together. Context, negotiated checks, namespaced fields and the operation envelope are mandatory for the new contract. No campaign migration is required. A protocol mismatch stops live work and leaves offline help available.

### One client across three worlds

| Event | What the GM can do | What the server must reject |
| --- | --- | --- |
| Open a D&D world and inspect a token | Receive context A, read the D&D sheet and review an activity | A CoC7 operation or one aimed at a different registered target |
| Load a CoC7 world on the same site | Receive context B, inspect an investigator and an existing check | A delayed D&D request carrying A, including a generic edit with an identical Actor UUID |
| Load Alien with only the first two adapters bundled | Receive context C, work on a map or read a roster | Both previous contexts, all game-specific actions and misleading D&D fields |
| Return to the first world | Receive context D and inspect what actually happened | Any attempt to resume A solely because the world ID matches |

[Stdio](../../server/stdio.ts) binds the context to a client connection. [HTTP](../../server/index.ts) is stateless and uses the authenticated target scope. Clients sharing one HTTP credential and endpoint share a scope. A keyed digest binds the handle to a server instance, scope and live session counter. The counter advances on connection and game loss. The module independently checks the authenticated channel, game epoch, live identity, profile and active operations. A profile change blocks further dispatch and requires reconnecting. The opaque client handle never acts as a Foundry credential.

## Implemented through B.6

- Foundry 14 has a separate [core policy](../../shared/core.ts). An adapter can narrow status and combat actions. The command must pass both peers. The [effective checks](../../shared/systems.ts) also resolve each game capability's prerequisites. Diagnostics distinguish version evidence from individual availability.
- Subject checks can await native data. After a wait the session and observed subject revisions must still match. Uncertainty and human decisions prevent dispatch. Structured pending steps refer back to the native source and do not authorize replay. See [B.6](hardening.md) for the API, evidence and scope limits.

- Discovery returns the authenticated context and the intersection of system, build, probe and package support. [Compatibility](compatibility.md) distinguishes tested builds from reviewed families and restricted sessions. The report and its refresh are local. Guard a live request by its current context even when tool names are cached.
- Keep actor, item and encounter identity in core. Place interpretations in `extensions[systemId]` on the relevant object. The adapter validates optional copy overrides and contributes supported document paths. No system can replace core identity with its own data.
- Use `query_system` for an advertised read or an explicit eligibility check. That path never invokes the action being checked. `invoke_system` and named aliases share input validation, the subject check, execution and result validation. Each operation describes its own `result` schema. The server adds the common delivery and execution envelope.
- The D&D 5e package supplies a guide, probes, subject checks, progress and handlers. Bellkeepers remains a test-only package. All bundled guides remain available for explicit offline advice. Persisted continuations and automatic resolution remain outside this build.

## Extensible operations

Declare a small set of optional shared contracts for genuinely equivalent operations. Give each adapter its own namespace for everything else. Core defines how an operation is handled. It has no enum of all possible rule concepts.

For a future linked procedure, consider these additional descriptor fields.

- A stable qualified ID and schema revision, GM-facing description, applicable subject roles, validated input and output schemas, guide references and an optional MCP binding.
- Whether it reads, rolls, prompts, publishes or writes, including indirect effects. Declare allowed audiences, whether a native dialog is possible, timeout class, expected evidence and how to inspect interrupted work.
- A pure compatibility and eligibility check, required document identities, dependency revisions and a list of affected resources to serialize locally. Lock overlapping operations in deterministic order. Other users can still edit in Foundry, so recheck observed values.
- A module handler, optional system-specific inspection and continuation handlers, and tests. Default to private results, no replay and no unsupported writes. A descriptor cannot broaden GM authority or bypass core validation.

For example, the following abbreviated **proposal** describes a mechanic the core need never recognize. These labels are illustrative, not shipped tools.

```json
{
  "id": "CoC7.sanity.resolve",
  "revision": 1,
  "roles": ["investigator", "source"],
  "effects": ["prompt", "roll", "chat", "actor_update"],
  "inputSchema": "sanityRequest.v1",
  "outputSchema": "sanityResult.v1",
  "guide": "CoC7/sanity",
  "replay": "never",
  "requires": ["nativeSanityCard", "audienceControl", "outcomeReader"]
}
```

The schema names refer to bundled validators. The request would carry an exact investigator UUID, source or reason, permitted loss expressions and explicit audience. The response would preserve rolled loss, applied loss, reason, card reference and any pending decision. If a trustworthy outcome reader is missing, the catalog explains the manual procedure. It must not claim automatic resolution. An adapter may add any typed result or subject role within the envelope. An operation requiring a new kind of authority or unverified side effect still warrants core design review.

### Discovery, tools and skills

- `describe_capabilities` distinguishes transport features from actual world operations, returns context, active profile, versions, support reasons, available actions and guide IDs. A second, subject-specific read can narrow these to eligible, blocked, unknown or manual and name missing prerequisites. For example, “Stress response unavailable for this synthetic” differs from “the world lacks the required table.”
- Keep stable tools such as `inspect_actor` and `inspect_encounter`. Return identity, native inventory references, combatant UUIDs and order in the core. Keep interpretation in the selected adapter. Scope detail reads to explicit requests and retain pagination. Missing, unsupported, zero, false and private are different results. Preserve useful D&D result fields in the D&D adapter.
- Use optional common contracts where units and semantics match. Keep independent checks separate from linked card decisions. Never coerce percentile grades to d20 totals, slots to HP, or valued conditions to booleans. Use native toggles only for applicable binary conditions. Offer direct initiative editing only where native ordering and constraints are understood.
- Expose individual typed tools for the active profile when the client supports reliable updates. Advertise changes on switch and refresh resources. For clients caching schemas, use a stable read-only operation catalog and bounded invocation by exact advertised ID and revision. Validate the payload against the same bundled schema. Separate reads from effectful invocation for accurate tool hints. Never expose arbitrary API paths or client-supplied code. Keep the stable path available even when the desktop client supports refresh.
- Extend `get_skill` and resource discovery with namespaced supplements. Core play guides cover selection and player authority. D&D adds linked attacks, saves and tactical reactions. CoC7 adds percentile grades, push eligibility and Sanity. A generic map request loads neither. A system-specific request loads only its applicable supplements. Allow explicit, clearly labeled offline advice about any bundled game without changing activation. Previous chat text cannot be recalled, so every live call still enforces the current contract.
- Prefer recipes. Giving a prepared Item and placing a token already compose. A separate native operation is warranted when identity, consumption or linked results must stay together. For example, inspect the investigator and original failed check, resolve a GM-approved push against that exact revision, then inspect the same message. A new independent dice roll cannot preserve that relationship. Never automate the push until a safe native route is established.

**Why two stable tools are needed.** Discovery includes the effective operation list, descriptions and schemas. The existing `invoke_action` accepts only [five combat actions](../../shared/world.ts). It cannot call a newly defined, typed procedure against an arbitrary subject. Use a stable read-only adapter query and a separate effectful adapter invocation. Both take context, operation ID, revision and a validated payload. The server and module look up the same operation locally and reject a write through the query path. For “What happened on Ruth's opposed check?”, the GM would inspect Ruth with `inspect_actor`, supply the exact card reference to a CoC7 result query and get one record per participant. This requires no new core tool per card type. If the card cannot be identified, ask the GM to select it. Never use the latest unrelated message.

### Execution and recovery

Keep transport delivery, native progress and the game result separate. A missed attack can be a successful operation. A visible usage card can coexist with unconfirmed damage.

| Report | Required evidence | Next action |
| --- | --- | --- |
| `not_started` | Rejected before dispatch, or authoritative proof that no side effect started | Explain the blocker and recheck context before a new request. |
| `pending` | Known native step and a stable origin with outstanding choices | Report completed steps, intended decision maker, allowed choices and expiry. Do not repeat the initial step. |
| `complete` | Confirmed native result or verified final state for the requested scope | Return stable references and observed changes. A confirmed cancellation with no effects is a distinct outcome. |
| `partial` | Known completed and failed or unattempted steps | Enumerate them by recipient and document. Reconcile before proposing repairs. |
| `unknown` | Dispatch occurred and any material outcome remains unconfirmed | Preserve known facts, inspect independently and never retry automatically. Unknown takes precedence over a clean failure or partial label. |

For future multi-step adapters, consider short-lived opaque continuation references tied to context, operation revision, actor/token, originating card and observed revision, exact recipients, decision maker and audience. Consume once, including across concurrent clients. Check that the native state is still eligible and the player or GM made the decision. A missing card, changed roll, unexpected actor, unverified audience, expired context or ambiguous identity stops execution. After an interruption, a fresh inspection may identify an existing native step. Never rebuild a missing card or repeat a roll to obtain evidence. No durable workflow engine is proposed.

For each step return intended and confirmed recipients separately, native document references, observed before/after values when available, pending human actions and limitations. A roll or chat message already sent is a side effect. Preserve a narrower requested audience even if the system defaults to public. When that cannot be guaranteed, guide the GM in Foundry. Apply the same rule to temporary targets and hidden tokens. Never promise atomic multi-document writes or a universal undo. Prefer verified native recovery. Undo recorded fields only when unchanged since review.

## Compatibility policy

Record Foundry build, system ID and version, adapter implementation and API version, bridge protocol, supported operation revisions and relevant settings independently. Editions, item provenance and optional rules may vary within one installation. Adapters own version parsing and disjoint ranges. Reject ambiguous mappings. Share readers and handlers across versions unless evidence calls for a variant. Do not assume all version strings follow semantic versioning.

| State | Decision |
| --- | --- |
| Verified | Exact combination exercised through MCP. Consult the [coverage table](compatibility.md) for actions, settings and audiences exercised. This label covers the tested scenarios only. |
| Compatible | Within a declared, reviewed range, with matching schemas and successful non-mutating probes. Mark the untested combination. Allow writes only within an expressly supported write range. |
| Partial | Some verified or compatible operations remain. Disable failing ones with reasons, including missing content, settings, authority or native API. |
| Provisional | An unfamiliar release in a known family. Permit adapter inspection and core work. Withhold adapter writes, overrides and lifecycle hooks. |
| Core only | No bundled match, unknown incompatible release, required probe failure or unusable adapter. Keep verified core functions. Never guess by label or substitute another system. |
| Offline or bridge mismatch | No live operations. Preserve local help and permitted local work, explain how to reconnect or update. |

A prototype does not earn a verified label from source review. Start with narrow candidates from the [study](study.md). On an upgrade, rerun the affected operation tests, including side effects, visibility and delayed outcomes. Never invoke a write as a compatibility probe.

## Extraction map

| Existing boundary | Keep in core | Adapter responsibilities and shared checks |
| --- | --- | --- |
| [Session](../../module/session.ts) and [sheet](../../module/sheet.ts) | Effective subject resolution, detail access, inventory identity, copying, dice, chat, placement | D&D sheet summaries, check methods, quantity/equipped interpretation and overrides, HP writes. Suppress generic assumptions about attribute paths. |
| [Campaign](../../module/campaign.ts) and [staging](../../module/session.ts) | Roster, status IDs, native order, history and stable placement keys | D&D HP, concentration, damage and healing types. Include every combatant per placement, distinguish roster entries from distinct recipients, pause ambiguous recovery. |
| [Play](../../module/play.ts) and [hook registration](../../module/bridge.ts) | Canvas selection, targeting, scene clone, movement history and guarded restoration | Activity plans, range, slots, attack interpretation and targeted damage hook with explicit teardown. |
| [Documents](../../module/documents.ts), [reviews](../../module/update-preview.ts) and [references](../../module/references.ts) | Base field policy, schema-driven references, reviewed writes and conflict checks | Contribute Item paths per supported subtype to description, find/read, batches and preview/apply/undo consistently. Classify system description/biography fallbacks by schema or adapter. Preserve ambiguous paths for review, including backups. |
| [Protocol](../../shared/bridge-protocol.ts), [commands](../../shared/journal.ts), [dispatch](../../module/bridge.ts) and [timeouts](../../server/foundry-bridge.ts) | Authentication, versioning, delivery guarantees, core command validation | Introduce one typed adapter dispatch envelope. Replace hardcoded gameplay flags, switch cases and per-game timeout selection with negotiated descriptors and bounded core timeout classes. |
| [MCP registration](../../server/index.ts), [guide list](../../server/environment.ts) and [current discovery tests](../../tests/auto-start.mjs) | Stable core tools, offline guidance, per-client sessions | Remove unconditional D&D schemas and guide expectations from core. Relocate D&D examples, saves and manual AC fallback. Keep existing D&D names on active D&D paths. Test guide selection and stale calls in real clients. |

## Baseline and stop point

Branch `feature/system-adapters` starts at `dev` commit `0b5528eb7f740aec87b5756d3ad3ec672fb76008`. Module 0.7.6, Foundry 14, server package 0.2.0, bridge protocol 2. The only initial untracked material was the local rules directory.

- `npm test` on Node 24.24.0 with npm 11.21.3 rebuilt the unchanged server and module. **126 passed, 0 failed, 0 skipped**, including the installed in-memory schema checks (45 native fields), simulated GM, MCP, reconnect and disposable S3 tests. Initial sandbox run blocked loopback listeners. The unrestricted rerun passed.
- `npm run test:companion` passed for a clean archive of the same commit under an isolated build directory with the local dependencies. The first runs encountered a restricted Swift cache and a temporary-path registration mismatch. The final run built the unmodified app and passed lifecycle, preferences and simulated storage checks.
- The original Phase 2 review included no live verification or deployment. See [Milestone B](milestone-b.md) for new checks. Historical live results cover only their recorded builds.

## B.7 · Observed play

Reuse local test provisioning for a separate, operator-paced demonstration. A game fixture owns its content, system checks and expected outcomes. Presentation code owns the GM and player clients, timing and narration cues. Recording mode keeps the player client in the background. Use bounded, verified transitions with explicit human pauses. Keep narrative delivery independent of input control and never give the narrator a write capability. Keep private facts out of the player view. The [checkpoint](demonstration.md) precedes full adventure production.

The observed checkpoint exposed a separate preparation need. The D&D adapter owns the typed sheet changes, native advancement manager and skill instructions. Shared Foundry operations still create the actor record, assign ownership, transfer equipment and place linked tokens. Native choices remain visible to the GM. See the [test record](demonstration.md#character-authoring) and [standalone build and play brief](bell-at-broken-watchtower.md).

The [showcase checks and advancement review](showcase-checks.md) place scene predictions in Foundry core, partial interpretation diagnostics at the adapter boundary and forwarded activities in D&D5e. Player-side verification is deferred. B.8 describes the shared review pattern. Advancement behavior is unchanged.

### Rescue follow-up

The [observed rescue](demonstration.md#after-the-observed-rescue) exposed three separate responsibilities.

- Foundry core provides movement evidence from the saved token, scene Tile edits and an optional speaker for explicitly addressed dialogue. A partial or unconfirmed move stops its batch. Preserve the remaining requests for review and never infer speed spent from displacement.
- The D&D5e adapter supplies skill and save card metadata. Its optional `save_followup` capability depends on linked card, structured save and actor roll support. The missing operation was resuming a spent Hold Person without recasting or removing every effect with the same condition. Use `inspect_save_card` on the original message after `use_activity`. The reviewed state includes the native targets, roll records, turn, concentration clock and effect identities. `resolve_save_step` validates that state, performs one requested step and reads back the result. Use only an eligible step. A capability probe checks the system’s version-sensitive native effect helper. Missing support, nonstandard effects and unresolved reactions go to the GM. Other spells keep their native workflows.
- The showcase owns the local carousel, illumination and artwork pairing, exit policy and camera. It verifies both clients independently. A GM may use the same underlying tools without opting into any display behavior or token retirement policy.

## B.8 · Reviewed workflows

Use [Plan, Review, Apply, Verify](reviewed-workflows.md) for work with dependencies, important choices or outcomes that need separate evidence. The [Review skill](../../skills/concordium-review/SKILL.md) guides the assistant. The [developer template](review-template.md) describes how to use existing operation and preview contracts. The GM module and adapter remain responsible for enforcement and native behavior. A successfully delivered operation can still leave the requested goal unresolved.

B.8.4 uses the existing read-only adapter contract. [Character review](character-review.md) compares proposed allocations with ability goals and independently checks saved values. An estimate has no authority to write. B.8.5 exercised a [reviewed scene change](scene-review.md) without an adapter. Keep a common workflow in the guides and separate implementations. Core previews check selected fields per document. Character verification compares saved goals after native decisions. Split dependent writes and recheck protected values. B.8.6 [retains native decisions](native-advancement.md) after reviewing four D&D5e releases. No new shared executor, approval store or choice automation.

## Remaining gates

Review the prepared adventure before an observed run. Later phases must pass the [remaining gates](scenarios.md#release-gates) before merging. Defer community adapters, independent downloads and installers, third-party automation integrations, house-rule overlays and a public extension ecosystem.
