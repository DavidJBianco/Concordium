# Concordium agent guide

Concordium helps a GM prepare and run a game through an open Foundry VTT browser tab. Use this file as the shared source of project instructions for coding agents.

## Start of session

Check the working tree and preserve existing edits. Read the [development roadmap](docs/roadmap.md) for the current priority, completed work and deferred items. When asked to continue, pick up the next unchecked item in the active work unless the user directs otherwise.

Read the relevant workflow and tests before changing behavior. Use the [usage guide](docs/usage.md) for GM setup and worked examples, and the [development checks](docs/desktop-checks.md#build-and-test) for build and test commands. Check the [module manifest](module/module.json) for supported Foundry versions. Before live work, call `describe_capabilities` to identify the connected world and game system.

## Choose the right tool

Add an MCP tool when an agent needs a capability the existing tools cannot provide. Build larger GM workflows as recipes that combine those tools. Before adding a tool, identify the missing operation and show how a GM would use it alongside the existing tools.

Prioritize GM tasks, then player benefit. A workflow can justify its own tool when the steps need a shared guarantee, such as resuming an interrupted encounter setup without duplicating tokens.

Keep [selective skill loading](docs/architecture.md#selective-skill-loading) in mind when extending a workflow. Keep ordinary play and pre-action safeguards in the primary guide. Put substantial specialized procedures in discoverable skills and test when to load and skip them.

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

## Keep private material out of Git

Treat every commit as potentially public, including on private branches.

- Before staging, check `git status --short` and select only intended changes. Keep local configuration, Foundry data, backups, logs, transcripts and rulebooks out of Git. Verify new exclusions with `git check-ignore -v` and check `git ls-files` for already tracked copies. Ignore rules do not protect tracked files.
- Before committing or amending, review `git diff --cached --name-status` and `git diff --cached`, including docs, fixtures and generated files. Check the proposed commit message and author and committer identities for private information. Repeat after any staging change.
- Follow the [local privacy checks](docs/desktop-checks.md#local-privacy-checks). Run `npm run privacy:check` on staged changes and use the installed Git hooks. Resolve scanner errors before committing. Never upload private material to a scanner.
- Replace personal paths, email addresses, live hostnames, account identifiers and real campaign or player details with portable paths and fictional examples. Preserve required attribution. Inspect new images, archives and other binaries for private content, embedded metadata and redistribution rights.
- Resolve findings before committing. Preserve unrelated user edits. Report sensitive findings by type and location without quoting values. If a secret was already committed, flag it for rotation and review prior exposure before pushing. Do not rewrite shared history without approval.

## Prepare and promote releases

Credit outside artwork, assets and ideas in [CREDITS.md](CREDITS.md) when incorporating them. Distinguish companion and module dependencies from tools and assets used only in tests or showcases. For an article that informs a skill, include the author, original link, idea and affected skill under Further reading. Keep required license notices with distributed material. Omit self-generated work from the credits.

Follow the [release procedure](docs/releases.md) for versioning, verification and distribution. Branch features from `dev` and merge them back there. Stabilize releases on `release/*` from `dev`. Branch urgent fixes from `main` on `hotfix/*`. Promote to `main` only through a reviewed pull request with passing release checks and explicit GM approval. Bring release and hotfix changes back to `dev`.

Set the product version in `package.json` and keep the lockfile in sync. Let `scripts/release.mjs` derive the shared build number and four-part Foundry version. Never allocate build numbers manually. Version the bridge protocol independently. Test the packaged downloads and record which installation and upgrade checks ran.

The source repository is public under the MIT license. Allow only reviewed release candidates in short-lived GitHub Actions artifacts. Exclude private evidence, licensed test data and personal details from GitHub. Publishing a prerelease requires maintainer approval. Merging a qualified stable release PR authorizes publication of those exact files. Publishing each [security advisory](SECURITY.md#public-disclosure) requires separate approval. Publish approved release files through its GitHub Releases page using the tag for the tested commit. Never replace published artifacts or point stable updates at a prerelease.

Before release, repeat the review across all branches, tags, reachable history, deleted files and commit metadata. Check GitHub issues, pull requests, workflow logs, caches and artifacts for unintended disclosure. Verify the default branch, protections, dependency advisories, license notices and release contents. Report any inaccessible material and obtain explicit approval before changing visibility.

## Keep documentation separate from run output

- Write `docs/` for humans using, developing or releasing Concordium. Give each topic a primary guide and link to it from related pages.
- Keep shared coding rules in this file. Put task-specific procedures and implementation notes in [agents/](agents/README.md).
- Keep adventure briefs, operator instructions and reusable artwork together under [showcases/](showcases/README.md), one directory per adventure. Keep builders, automated checks, fixtures and harnesses in `tests/`. Resolve bundled inputs relative to the importing module.
- Keep runtime skills in `skills/` and adapters with their runtime guides in `systems/`.

Capture the lasting lesson from a run as a requirement, limitation or regression case. Keep individual run reports, logs, screenshots, generated packages and saved worlds out of Git, even when a report is Markdown. Use a temporary directory or the ignored `test-output/` directory for disposable results. Keep sensitive evidence, personal details and private game data outside the checkout.

## Finish and hand off

Update the [roadmap](docs/roadmap.md) when work advances. Summarize verification, remaining limits and the next step there. Keep the README user-facing and update it when a public workflow changes.

Report what the GM can now do, what you verified, and any remaining limits. Specify whether you changed source, built a package, or installed and exercised that build. Keep session progress, local paths, fixture IDs, and tool counts out of these standing instructions.
