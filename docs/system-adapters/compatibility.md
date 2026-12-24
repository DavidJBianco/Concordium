# Compatibility and operation contracts

[Architecture](README.md) · [Roadmap](../roadmap.md#system-adapters) · [Original parity evidence](milestone-b.md)

## B.1 · Scope

Support Foundry generation 14 only. Use independent checks for the Foundry build, system family, world rules setting and document source. Keep bridge protocol, package fingerprint, permissions and world context checks mandatory. A GM can use core Foundry operations with an unsupported system. The manifest continues to limit installation to generation 14.

The [official system listing](https://foundryvtt.com/packages/dnd5e) lists Foundry 14.367 as the minimum for D&D5e 6.0.6 and 6.1.2. It also lists 5.3.3 as verified on Foundry 14. Assess 5.3 separately. Do not assume current activity semantics on older releases. No Foundry 13 work.

## B.2 · Capability policy

Use evidence for verified combinations, reviewed families for compatible operation, provisional restrictions on unfamiliar releases, partial support when individual checks fail and core-only fallback for unsupported models. Keep a reason with each limitation. Preserve the usable parts of a sheet, separate independent checks from linked procedures and block any unsupported operation on both sides of the bridge. Do not use a compatibility override to bypass checks.

## B.3 · Verification

Maintain isolated local test profiles, separate GM and player browsers, a real MCP client, independent state checks and fixture cleanup. Run the two editions and mixed sources. Separate live evidence from simulated version boundaries and missing APIs. Never point the harness at a hosted game.

## B.4 · Tester report

Expose the active build identities, system profile, supported operations and reasons to the GM and MCP client. Refresh only through read-only checks. Copy reports locally by explicit request. Exclude origin, world, account, paths, credentials, chat, actor data and context handles. Do not collect telemetry.

## B.5 · Contracts

Core owns identity and native inventory and roster references. Attach game interpretations under extensions keyed by exact system ID. Validate system overrides in the adapter. Keep transport state, progress and game result distinct. Report pending steps, partial work and unknown outcomes without automatic retries. Allow a read-only subject check and recheck eligibility at execution. Compare before and after state for inspections. No auto-resolution, CoC7 work or distribution in these milestones.
