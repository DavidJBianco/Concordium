# Reporting a security problem

Concordium acts through a signed-in Foundry GM. A report about unexpected access, a pairing problem, a write to the wrong world or a private handout shown to the wrong player can contain sensitive material.

## Send a private report

Use **Security → Report a vulnerability** on [the repository’s Security page](https://github.com/DavidJBianco/Concordium/security) when the button is available. GitHub explains [how private reporting works](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately).

During private testing, contact the maintainer through the private channel used to arrange access. If neither route is available, request a private reporting channel from the maintainer without disclosing the issue. Keep sensitive details out of public issues, comments, pull requests and CI logs.

Include the following when safe to share.

- Companion and module versions, operating system, Foundry build and game system version.
- What access the user had, what you expected, what happened and whether anyone else could see the result.
- Minimal reproduction steps with fictional actors and an isolated test world. State whether a write may already have happened.

Omit pairing codes, browser storage, credentials, signed links, hostnames, campaign and player names, chat, journals, local paths and raw logs. Never attach a world backup. Inspect screenshots and metadata before sharing.

## If exposure may be ongoing

Stop the companion server. A full GM can revoke the affected browser in Foundry under **Game Settings → Concordium → Access & Permissions**. Rotate any exposed storage credentials separately with the provider. Inspect the affected world and permissions before reconnecting or retrying an interrupted change. See [pairing controls](docs/usage.md#4-connect-the-gm-tab) and [recovery](docs/usage.md#back-up-and-restore).

## Supported builds

Concordium is in prerelease development. Include the exact build or commit if known. The maintainer can triage reports against `dev` and current test builds. There is no published maintenance schedule for older builds.
