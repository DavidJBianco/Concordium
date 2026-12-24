# Concordium agent guide

Concordium helps a GM prepare and run a game through an open Foundry VTT browser tab. Use this file as the shared source of project instructions for coding agents.

## Start of session

Check the working tree and preserve existing edits. Read the [development roadmap](docs/roadmap.md) for the current priority, completed work and deferred items. When asked to continue, pick up the next unchecked item in the active work unless the user directs otherwise.

Read the relevant workflow and tests before changing behavior. Use the [README](README.md) for GM setup and worked examples, and the [development checks](docs/desktop-checks.md#build-and-test) for build and test commands. Check the [module manifest](module/module.json) for supported Foundry versions. Before live work, call `describe_capabilities` to identify the connected world and game system.

## Choose the right tool

Add an MCP tool when an agent needs a capability the existing tools cannot provide. Build larger GM workflows as recipes that combine those tools. Before adding a tool, identify the missing operation and show how a GM would use it alongside the existing tools.

Prioritize GM tasks, then player benefit. A workflow can justify its own tool when the steps need a shared guarantee, such as resuming an interrupted encounter setup without duplicating tokens.

## Put code in the right layer

- `shared/` defines command schemas and types used on both sides of the bridge.
- `server/` handles the MCP interface, transport, and orchestration. The server runs locally on the GM’s computer and accepts the connection initiated by the GM tab.
- `module/` calls Foundry APIs through the GM session. Prefer documented APIs for the supported Foundry version. Guard system-specific behavior by the active game system and use its native rules for operations such as D&D5e damage and healing.

## Preserve GM intent

Return stable document UUIDs that later calls can use. Preserve the GM’s choice of target, including an individual token, journal page, or scene level. Keep private actions private by default. Make the audience explicit when sharing a handout or activating a scene for players.

Preserve native editable source, including journal Markdown. Check current values when applying a reviewed edit or undoing it so intervening changes survive. If a write was sent and its outcome is unconfirmed, report `unknown` and inspect the world before retrying.

## Verify through the real entry point

Build the affected components and run the relevant regression tests. For Foundry behavior, exercise the tool through MCP in the designated local test world and independently check the outcome. Reopen the journal editor to verify editable Markdown. To test selective undo, change one field after applying an update and check that undo preserves the later edit.

For player-visible behavior, check a player client when available and report which side you verified. Restore fixtures and scene state changed during testing. Use a hosted world only when hosted testing is in scope.

## Prepare and promote releases

Follow the [release procedure](docs/releases.md) for versioning, verification and distribution. Branch features from `dev` and merge them back there. Stabilize releases on `release/*` from `dev`. Branch urgent fixes from `main` on `hotfix/*`. Promote to `main` only through a reviewed pull request with passing release checks and explicit GM approval. Bring release and hotfix changes back to `dev`.

Use one product version and build number across the companion, server and module. Generate a four-part numeric Foundry version. Version the bridge protocol independently. Test the packaged downloads and record which installation and upgrade checks ran.

Keep the source repository private. Prepare prereleases privately by default. Obtain explicit GM approval before external distribution and settle licensing before the first such distribution. Publish only approved files to the separate distribution repository. Never replace published artifacts or point stable updates at a prerelease.

## Finish and hand off

Update the [roadmap](docs/roadmap.md) when work advances. Record verification, remaining limits and the next step there. Keep the README user-facing and update it when a public workflow changes. Keep development plans and test records in `docs/`.

Report what the GM can now do, what you verified, and any remaining limits. Specify whether you changed source, built a package, or installed and exercised that build. Keep session progress, local paths, fixture IDs, and tool counts out of these standing instructions.
