# Game system adapters

Concordium selects a bundled adapter from the connected world. The core provides shared Foundry operations. Each adapter supplies native rules, eligibility checks and guidance for one system.

- [Architecture](../architecture.md) · [Create an adapter](create-an-adapter.md) · [Compatibility and operation contracts](compatibility.md)
- [Create a system-specific skill](create-a-skill.md) · [Adapter maturity model](maturity.md) · [Adapter priorities](../roadmap.md#adapter-priorities)
- [Acceptance scenarios](../../agents/system-adapters/scenarios.md) · [World switching](../../agents/system-adapters/milestone-d.md) · [Design study](../../agents/system-adapters/study.md) · [Roadmap](../roadmap.md#system-adapters)
- [Review design](reviewed-workflows.md) · [Workflow template](review-template.md) · [Scene review](../../agents/system-adapters/scene-review.md)

| System | Developer references | Adventure brief |
| --- | --- | --- |
| D&D 5e | [Character review](../../agents/system-adapters/character-review.md), [native advancement](../../agents/system-adapters/native-advancement.md), [area templates](templates.md), [demonstration](../../showcases/watchtower/demonstration.md) | [The Bell at Broken Watchtower](../../showcases/watchtower/brief.md) |
| Call of Cthulhu 7th Edition | [Native cards, opposed checks and First Aid](../../agents/system-adapters/milestone-c.md) | [The Last Broadcast](../../showcases/last-broadcast/brief.md) |
| Dungeon Crawler Carl | [Actions, vehicles, rewards and progression](../../agents/system-adapters/milestone-e.md) | [The Prize Is Probably Safe](../../showcases/prize/brief.md) |

See the [GM guide](../usage.md#game-systems-and-switching-worlds) for the support available in a specific world. The earlier [extraction](../../agents/system-adapters/milestone-b.md) and [hardening](../../agents/system-adapters/hardening.md) records describe decisions at particular points in development.

## Agreed constraints

- Concordium is unreleased. Replace internal contracts in a coordinated build. There is no old-wire support, schema migration or need to keep old callers working. Preserve the GM's D&D workflows, outcomes, audiences and manual safeguards.
- Keep the same module ID, world settings, flags, links, campaign folder layout, native library roots and S3 paths. Separate worktrees have independent build products and development profiles. Both can select the same campaign folder. Use one matching module/companion pair at a time and avoid concurrent writes to shared materials. Pair again when a build identity changes.
- Read the D&D world default and relevant Actor and Item source editions independently. Test 2014, 2024 and mixed content. Native rules remain authoritative. Do not change an edition setting on behalf of the GM.
- Keep Level 2 operation. A requested use may spend resources and roll the initial attack. Tracking progress never authorizes automatically resolving saves, follow-up damage, effects or reactions.
- Use disposable **local** Foundry worlds and agent-controlled GM and player clients. No hosted access without explicit GM authorization. Human usability testing is optional. Milestone C used the locally supplied Keeper Rulebook.

## Design decisions

Keep one module, one companion, one local MCP server and one active GM world. Bundle D&D 5e, Call of Cthulhu and Dungeon Crawler Carl as peers. [Milestone D](../../agents/system-adapters/milestone-d.md) tested Carl and Alien as core-only. [Milestone E](../../agents/system-adapters/milestone-e.md) switches into the Carl adapter and retains Alien as core-only. Use a fictional system as a test of unforeseen mechanics. No preference setting chooses the active ruleset.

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
| `skills/` | Shared guides cover setup, content, delivery, combat, storage and review. Follow [selective loading](../architecture.md#selective-skill-loading) for optional procedures. Keep targeting, PC authority, privacy, verification, generic rolls and encounter operation here. |
| `systems/<id>/` | Operation contracts, validation, native handlers, probes, hooks and supplemental guidance. Add regression coverage under `tests/`. |

[TypeScript](../../tsconfig.json) builds four source roots. The [builder](../../scripts/build.mjs) discovers exact system directories and generates a registry for each side. A package provides `contract.ts`, `adapter.ts` and `guide.md`. The production registry includes [D&D 5e](../../systems/dnd5e/contract.ts), [CoC7](../../systems/CoC7/contract.ts) and [Dungeon Crawler Carl](../../systems/dungeon-crawler-carl/contract.ts). Imports are local and static. Registration has no Foundry side effects. Browser handlers share core module instances. The server bundles the guide and contract for [build identity and offline help](../../server/environment.ts). The [fictional package](../../tests/fixtures/bellkeepers/) enters a temporary checkout only.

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

**Coordinated builds.** Both peers must agree on the [bridge protocol and adapter API](compatibility.md). Install the matching module and companion together. Context, negotiated checks, namespaced fields and the operation envelope are mandatory for the new contract. No campaign migration is required. A protocol mismatch stops live work and leaves offline help available.

### One client across three worlds

| Event | What the GM can do | What the server must reject |
| --- | --- | --- |
| Open a D&D world and inspect a token | Receive context A, read the D&D sheet and review an activity | A CoC7 operation or one aimed at a different registered target |
| Load a CoC7 world on the same site | Receive context B, inspect an investigator and an existing check | A delayed D&D request carrying A, including a generic edit with an identical Actor UUID |
| Load Alien with no matching adapter | Receive context C, work on a map or read a roster | Both previous contexts, all game-specific actions and misleading D&D fields |
| Return to the first world | Receive context D and inspect what actually happened | Any attempt to resume A solely because the world ID matches |

[Stdio](../../server/stdio.ts) binds the context to a client connection. [HTTP](../../server/index.ts) is stateless and uses the authenticated target scope. Clients sharing one HTTP credential and endpoint share a scope. A keyed digest binds the handle to a server instance, scope and live session counter. The counter advances on connection and game loss. The module independently checks the authenticated channel, game epoch, live identity, profile and active operations. A profile change blocks further dispatch and requires reconnecting. The opaque client handle never acts as a Foundry credential.

## Operations

Use the [current compatibility contract](compatibility.md) to determine the callable operations. Namespaced fields live under `extensions[systemId]`. Core document identities, references and permissions survive an unavailable adapter. The server and module validate each advertised operation against the same bundled schema.

### Discovery, tools and skills

- `describe_capabilities` distinguishes transport features from actual world operations, returns context, active profile, versions, support reasons, available actions and guide IDs. A second, subject-specific read can narrow these to eligible, blocked, unknown or manual and name missing prerequisites. For example, “Stress response unavailable for this synthetic” differs from “the world lacks the required table.”
- Keep stable tools such as `inspect_actor` and `inspect_encounter`. Return identity, native inventory references, combatant UUIDs and order in the core. Keep interpretation in the selected adapter. Scope detail reads to explicit requests and retain pagination. Missing, unsupported, zero, false and private are different results. Preserve useful D&D result fields in the D&D adapter.
- Use optional common contracts where units and semantics match. Keep independent checks separate from linked card decisions. Never coerce percentile grades to d20 totals, slots to HP, or valued conditions to booleans. Use native toggles only for applicable binary conditions. Offer direct initiative editing only where native ordering and constraints are understood.
- Expose individual typed tools for the active profile when the client supports reliable updates. Advertise changes on switch and refresh resources. For clients caching schemas, use a stable read-only operation catalog and bounded invocation by exact advertised ID and revision. Validate the payload against the same bundled schema. Separate reads from effectful invocation for accurate tool hints. Never expose arbitrary API paths or client-supplied code. Keep the stable path available even when the desktop client supports refresh.
- The offline `get_skill` and resource catalogs include all primary guides and [optional system skills](create-a-skill.md). For live mechanics, `describe_capabilities` returns the active `adapter.guide` and the IDs and descriptions in `adapter.skills`. Clients select relevant procedures from that list. Every live call still enforces the current contract after a world switch.
- Prefer recipes. Giving a prepared Item and placing a token already compose. A separate native operation is warranted when identity, consumption or linked results must stay together. For example, inspect the investigator and original failed check, resolve a GM-approved push against that exact revision, then inspect the same message. A new independent dice roll cannot preserve that relationship. Never automate the push until a safe native route is established.

**Why two stable tools are needed.** Discovery includes the effective operation list, descriptions and schemas. The core `invoke_action` handles a [fixed set of combat actions](../../shared/world.ts). It cannot call a newly defined, typed procedure against an arbitrary subject. Use a stable read-only adapter query and a separate effectful adapter invocation. Both take context, operation ID, revision and a validated payload. The server and module look up the same operation locally and reject a write through the query path. For “What happened on Ruth's opposed check?”, the GM would inspect Ruth with `inspect_actor`, supply the exact card reference to a CoC7 result query and get one record per participant. This requires no new core tool per card type. If the card cannot be identified, ask the GM to select it. Never use the latest unrelated message.

### Execution and recovery

Keep transport delivery, native progress and the game result separate. A missed attack can be a successful operation. A visible usage card can coexist with unconfirmed damage.

| Report | Required evidence | Next action |
| --- | --- | --- |
| `not_started` | Rejected before dispatch, or authoritative proof that no side effect started | Explain the blocker and recheck context before a new request. |
| `pending` | Known native step and a stable origin with outstanding choices | Report the source UUID, decision maker and instruction for each pending step. Do not repeat the initial step. |
| `complete` | Confirmed native result or verified final state for the requested scope | Return stable references and observed changes. A confirmed cancellation with no effects is a distinct outcome. |
| `partial` | Known completed and failed or unattempted steps | Enumerate them by recipient and document. Reconcile before proposing repairs. |
| `unknown` | Dispatch occurred and any material outcome remains unconfirmed | Preserve known facts, inspect independently and never retry automatically. Unknown takes precedence over a clean failure or partial label. |

For future multi-step adapters, consider short-lived opaque continuation references tied to context, operation revision, actor/token, originating card and observed revision, exact recipients, decision maker and audience. Consume once, including across concurrent clients. Check that the native state is still eligible and the player or GM made the decision. A missing card, changed roll, unexpected actor, unverified audience, expired context or ambiguous identity stops execution. After an interruption, a fresh inspection may identify an existing native step. Never rebuild a missing card or repeat a roll to obtain evidence. No durable workflow engine is proposed.

For each step return intended and confirmed recipients separately, native document references, observed before/after values when available, pending human actions and limitations. A roll or chat message already sent is a side effect. Preserve a narrower requested audience even if the system defaults to public. When that cannot be guaranteed, guide the GM in Foundry. Apply the same rule to temporary targets and hidden tokens. Never promise atomic multi-document writes or a universal undo. Prefer verified native recovery. Undo recorded fields only when unchanged since review.

## Extraction map

| Existing boundary | Keep in core | Adapter responsibilities and shared checks |
| --- | --- | --- |
| [Session](../../module/session.ts) and [sheet](../../module/sheet.ts) | Effective subject resolution, detail access, inventory identity, copying, dice, chat, placement | D&D sheet summaries, check methods, quantity/equipped interpretation and overrides, HP writes. Suppress generic assumptions about attribute paths. |
| [Campaign](../../module/campaign.ts) and [staging](../../module/session.ts) | Roster, status IDs, native order, history and stable placement keys | D&D HP, concentration, damage and healing types. Include every combatant per placement, distinguish roster entries from distinct recipients, pause ambiguous recovery. |
| [Play](../../module/play.ts) and [hook registration](../../module/bridge.ts) | Canvas selection, targeting, scene clone, movement history and guarded restoration | Activity plans, range, slots, attack interpretation and targeted damage hook with explicit teardown. |
| [Documents](../../module/documents.ts), [reviews](../../module/update-preview.ts) and [references](../../module/references.ts) | Base field policy, schema-driven references, reviewed writes and conflict checks | Contribute Item paths per supported subtype to description, find/read, batches and preview/apply/undo consistently. Classify system description/biography fallbacks by schema or adapter. Preserve ambiguous paths for review, including backups. |
| [Protocol](../../shared/bridge-protocol.ts), [commands](../../shared/journal.ts), [dispatch](../../module/bridge.ts) and [timeouts](../../server/foundry-bridge.ts) | Authentication, versioning, delivery guarantees, core command validation | Introduce one typed adapter dispatch envelope. Replace hardcoded gameplay flags, switch cases and per-game timeout selection with negotiated descriptors and bounded core timeout classes. |
| [MCP registration](../../server/index.ts), [guide list](../../server/environment.ts) and [current discovery tests](../../tests/auto-start.mjs) | Stable core tools, offline guidance, per-client sessions | Remove unconditional D&D schemas and guide expectations from core. Relocate D&D examples, saves and manual AC fallback. Keep existing D&D names on active D&D paths. Test guide selection and stale calls in real clients. |

## Rescue example

The [observed rescue](../../showcases/watchtower/demonstration.md#after-the-observed-rescue) exposed three separate responsibilities.

- Foundry core provides movement evidence from the saved token, scene Tile edits and an optional speaker for explicitly addressed dialogue. A partial or unconfirmed move stops its batch. Preserve the remaining requests for review and never infer speed spent from displacement.
- The D&D5e adapter supplies skill and save card metadata. Its optional `save_followup` capability depends on linked card, structured save and actor roll support. The missing operation was resuming a spent Hold Person without recasting or removing every effect with the same condition. Use `inspect_save_card` on the original message after `use_activity`. The reviewed state includes the native targets, roll records, turn, concentration clock and effect identities. `resolve_save_step` validates that state, performs one requested step and reads back the result. Use only an eligible step. A capability probe checks the system’s version-sensitive native effect helper. Missing support, nonstandard effects and unresolved reactions go to the GM. Other spells keep their native workflows.
- The showcase owns the local carousel, illumination and artwork pairing, exit policy and camera. It verifies both clients independently. A GM may use the same underlying tools without opting into any display behavior or token retirement policy.

## Reviewed workflows

Use [Plan, Review, Apply, Verify](reviewed-workflows.md) for work with dependencies, important choices or outcomes that need separate evidence. The [Review skill](../../skills/concordium-review/SKILL.md) guides the assistant. The [developer template](review-template.md) describes how to use existing operation and preview contracts. The GM module and adapter remain responsible for enforcement and native behavior. A successfully delivered operation can still leave the requested goal unresolved.

B.8.4 uses the existing read-only adapter contract. [Character review](../../agents/system-adapters/character-review.md) compares proposed allocations with ability goals and independently checks saved values. An estimate has no authority to write. B.8.5 exercised a [reviewed scene change](../../agents/system-adapters/scene-review.md) without an adapter. Keep a common workflow in the guides and separate implementations. Core previews check selected fields per document. Character verification compares saved goals after native decisions. Split dependent writes and recheck protected values. B.8.6 [retains native decisions](../../agents/system-adapters/native-advancement.md) after reviewing four D&D5e releases. No new shared executor, approval store or choice automation.
