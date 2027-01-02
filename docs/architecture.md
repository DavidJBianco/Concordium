# How Concordium works

[Usage guide](usage.md) · [Create an adapter](system-adapters/create-an-adapter.md) · [Source checks](desktop-checks.md#build-and-test)

A GM asks a chat client to inspect an actor. The client calls a Model Context Protocol (MCP) tool on the GM’s Mac. The local server routes the request to the paired GM browser tab. The module reads the actor through Foundry and sends the result back. The same route works when the Foundry server runs on a remote host.

~~~mermaid
flowchart LR
  Client["AI client"] <-->|"stdio via CLI or optional HTTP"| Server["Local MCP server"]
  App["Mac companion"] -->|starts and stops| Server
  Server <-->|"paired WebSocket"| Tab["Module in GM browser tab"]
  Tab <-->|"Foundry APIs"| Game["Foundry world"]
  Server <-->|"local file tools"| Files["Campaign folder"]
  Server <-->|"optional storage tools"| Storage["S3-compatible storage"]
~~~

## What runs where

| Location | Responsibility | Start reading |
| --- | --- | --- |
| Mac companion | Starts and stops the server, manages profiles and AI registrations, presents pairing decisions | [macOS sources](../companion/macos) · [CLI](../server/cli.ts) |
| Local MCP server | Registers tools, checks the requested target and session, routes calls, tracks pending work | [MCP entry point](../server/index.ts) · [bridge](../server/foundry-bridge.ts) |
| GM browser | Connects to the local server from Foundry, checks permissions and runs native operations | [browser bridge](../module/bridge.ts) · [session](../module/session.ts) |
| Shared code | Defines message shapes, protocol compatibility, core operations and system contracts | [protocol](../shared/bridge-protocol.ts) · [core](../shared/core.ts) · [systems](../shared/systems.ts) |
| Bundled adapters | Translate system-specific operations into native rules, sheets and prompts | [systems](../systems) · [adapter dispatcher](../module/adapters.ts) |
| Built-in guides | Teach the client which tools to combine, when to ask the GM and how to check the result | [core skills](../skills) · [system guides](usage.md#built-in-foundry-guides) |

The companion owns the server process. A stdio client connects through the [local CLI transport](../server/stdio.ts). Closing that client leaves the server available to other clients. The [optional HTTP transport](usage.md#optional-streamable-http) is off by default. A companion profile keeps configuration and credentials separate from campaign content. The [environment checks](../server/environment.ts) distinguish installed and checkout builds.

### Local transport and ownership

Concordium validates the CLI handshake before giving each stdio stream to Artificium. A quiet established stream stays open between turns. The companion owns the loopback listener and GM WebSocket upgrades. Enabling HTTP mounts Artificium’s MCP handler on that listener. Both older and modern HTTP requests are stateless. A named path selects a target but cannot identify a person.

The [tool catalog](../server/tool-catalog.ts) snapshots the selected target at dispatch. The default route follows the paired site. Each stdio stream contributes a distinct identity to its world context. HTTP requests to the same authorized route can reuse the current context. A GM session change invalidates prior contexts. The bridge still checks permissions and tracks dispatched work independently of the client.

The server and cooperating configuration writers share a per-account SQLite lock. Artificium claims the lock in the private run directory. Only the owner may remove a stale socket. Closing the server releases the lock even when the companion window remains open.

Tool arguments reject unknown top-level keys, including on empty discovery calls. [Result schemas](../server/tool-outputs.ts) describe stable fields and allow additions within nested objects and system-specific results. Concordium checks successful replies before SDK validation. A malformed write receipt returns `unknown` and requires inspection before retry. Existing error and partial results retain their evidence.

The `get_skill` tool returns the complete Markdown as text, just like its resource. It omits structured output because some clients forward only the structured fields and lose the instructions.

Artificium registers guides from Concordium’s ordered manifest, preserving empty descriptions for guides without front matter. Concordium supplies the guide text, IDs, discovery prose and fingerprints.

Artificium’s cooperative supervisor owns the child process and private pipes. Concordium checks the server PID, companion PID and build through its profile-specific status poll before reporting readiness. The companion discards child stderr and maps stable startup codes to local messages. Only an authorized CLI stop sends a receipt over the owned child’s private output pipe. The companion checks its launch generation and PID, acknowledges receipt before exit and consumes the evidence once. A clean exit without a stop request is unexpected.

On shutdown the server stops accepting new work and retains the GM socket and SQLite lease while tracked operations finish. After four seconds the companion reports a delay and keeps restart blocked. If the owner dies, the orphan has limited time to exit. A lost write reply always requires inspection before retrying.

## Follow a request

Consider a Keeper who asks for an investigator’s current Spot Hidden skill and then decides whether to ask for a roll.

1. **Connect.** The module in the GM tab initiates the connection. The GM approves a new pairing in the companion. [Negotiation](../server/negotiation.ts) checks the peer and establishes the session. A protocol or environment mismatch prevents live work. See [pairing and revocation](usage.md#4-connect-the-gm-tab).
2. **Discover.** The client calls `describe_capabilities`. It checks the world, system, available operations and permitted target. It passes the returned `worldContext` on subsequent live calls. The server checks that context against the current session and client scope. Discard it on reconnection, even when returning to the same world.
3. **Read.** `inspect_actor` reads the requested subject. Use the token UUID for a token-specific actor. The core returns common data and the active adapter can contribute system details. The client uses the existing skill’s identity when preparing the next request.
4. **Act with the intended audience.** If advertised, `check_coc7_skill` can request a native roll. Its tool alias resolves to a revisioned system operation. The same contract supports `query_system` for reads and `invoke_system` for writes. The module validates the request and invokes the [CoC7 adapter](../systems/CoC7/adapter.ts). The Keeper’s settings and player ownership affect who can answer.
5. **Verify.** A posted card can still be waiting for a player. Retain its message UUID and read it with `inspect_coc7_card`. Check the native result and whether any follow-up remains. For player-facing changes, verify visibility from the intended player’s client.

## Core and adapter boundaries

Keep reusable document operations in the core. A scene, journal page or token has an identity and permissions even when no adapter matches. Put native rules, such as percentile results or D&D activity consumption, in the adapter. A multi-step GM procedure often belongs in a guide. Add an operation when a native action or a guarantee such as duplicate prevention cannot be expressed with existing tools.

The [build](../scripts/build.mjs) generates the server contract catalog and browser adapter catalog from the same system directories. The peers compare fingerprints. Both filter operations by version and capabilities, and the browser checks the current session again when executing. An unsupported system or mismatched adapter can retain core functionality. Provisional support limits the adapter to inspection. Core restrictions can also disable actions a system handles differently.

## Outcomes and recovery

Inspect delivery, execution and the game result separately. A successful tool call can report a failed die roll. A lost connection can hide a successful write.

| Execution status | What the client should do |
| --- | --- |
| `not_started` | Resolve the missing prerequisite or stale context and review intent before trying again. |
| `pending` | Identify the decision maker and source document. Wait for that decision. |
| `partial` | Inspect completed steps and remaining work. Resume only verified outstanding steps. |
| `unknown` | Inspect the world before retrying. A timeout or disconnect may follow a committed change. |
| `complete` | Check the result against the GM’s request, including recipients and the specific target. |

On a world switch, the browser disposes of the previous adapter’s hooks and transient state. Refresh discovery and resolve references in the new world. The [switching tests](../tests/world-switching.mjs) and [live matrix](../agents/system-adapters/milestone-d.md) cover these boundaries.

### Chat evidence

[Exact chat reads](usage.md#recover-a-particular-action) resolve saved references in the active GM’s message collection. Always check both message visibility and content visibility before summarizing. Restrict links to readable cards and respect the requested audience. Treat content, flags and external automation as untrusted observations. Leave missing outcomes unknown.

For an optional posted operation, retain the random UUID v4 on the caller side before dispatch. Store only the opaque ID under `flags.concordium.operationId` at creation. Never use the bridge request ID as a durable key. Add no bookkeeping posts, rendered metadata or secret payloads. A tab indexes the current author’s loaded operation IDs lazily and updates the index from chat hooks. A synchronous reservation blocks overlapping requests in that tab. A fresh client inspects existing results, never reissues a write as a lookup. There is no cross-tab lock. Reload rebuilds only from messages still available.

Store current state on its owning document. For example, HP belongs to the actor, a damage attempt marker belongs to its original self-only damage card, and the Keeper can retain an earlier obstacle observation in a private journal. An attempt marker never proves the actor update completed.

## Data and trust

- The GM browser carries real Foundry privileges. Keep client registrations, pairing data and browser profiles private. Revoking a browser does not revoke a storage provider’s credentials.
- [Campaign file tools](../server/campaign-files.ts) can work without an open world. Reading a local draft, uploading its artwork and sharing a Foundry handout are separate actions. A private journal cannot make a publicly readable asset URL private.
- AI clients can send tool results to their providers. Limit reads to the requested material. Follow the [reporting guidance](../SECURITY.md) before sharing diagnostics.

## Selective skill loading

A routine turn should need no extra guide requests as specialties grow. Keep common actions, owner decisions, privacy, pre-action checks and unknown-write safeguards in the primary guides. Group substantial procedures by the GM’s intent. State the trigger and the skill ID where the assistant must decide to load it. Leave occasional short steps in place. Avoid speculative reads, chains of referrals and duplicate procedures. Reuse current guidance in a session. After a reconnect or world switch refresh discovery and check applicability again.

For a shared procedure create `skills/concordium-<id>/SKILL.md` with YAML `name: concordium-<id>`, a concise `description` stating when to use it and a Markdown body. The build validates directories, names and headers and generates the shared catalog used by the server and app packager. Rebuild and restart after edits. Keep system rules in [adapter skills](system-adapters/create-a-skill.md). Both kinds use `get_skill` and the existing MCP resources. Only system-specific extras belong in `adapter.skills`.

Run `npm run build` then `node scripts/skill-sizes.mjs` to compare guide bodies and discovery text. Test a request that should load each new procedure and an ordinary request that should skip it. Check actual calls, input volume and time separately. Discovery text is paid even when the skill stays closed.
