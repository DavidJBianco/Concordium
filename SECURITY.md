# Concordium security policy

## Send a private report

Report vulnerabilities **only through GitHub’s private vulnerability reporting form**. Sign in to GitHub, open [Concordium’s security advisories](https://github.com/DavidJBianco/Concordium/security/advisories) and select **Report a vulnerability**. Keep the conversation in that private report.

## What to report

Concordium acts through a signed-in Foundry GM. We welcome good-faith reports about the companion, local server, Foundry module, adapters and bundled skills. The following are examples of security concerns.

- Unauthorized GM actions, privilege escalation or bypasses of pairing and authentication.
- Private GM material reaching a player or another unintended recipient.
- Reads or writes affecting the wrong world, actor or token.
- Unauthorized access to local files or cloud storage.
- Prompt injection that causes an unauthorized action.
- Exposure of credentials, campaign content or personal information.

## Research and reproduction

Use only installations you own or have permission to test. Work in an isolated test world with fictional data. Avoid accessing anyone else’s information. If you encounter unexpected private data, stop testing and describe the exposure without copying the data.

Include the following when safe to share.

- Companion and module versions, build or commit, operating system, Foundry build and game system version.
- The user’s role and permissions, the expected behavior, what happened and who could see the result.
- Minimal steps to reproduce the problem and whether a write may already have happened.

Omit pairing codes, browser storage, credentials, signed links, hostnames, campaign and player names, chat, journals, local paths and raw logs. Never attach a world backup. Inspect screenshots and metadata before sharing.

## Supported versions

| Version | Security support |
| --- | --- |
| Latest stable release | Supported |
| Current prerelease | Supported |
| Development branch (`dev`) | Reports welcome |
| Older builds | No guaranteed fixes or backports |

## What happens after you report

We aim to acknowledge a report within **7 calendar days** of submission and provide an initial assessment within **14 calendar days** of submission. These are response targets. The time needed to fix a vulnerability depends on its severity and complexity.

Please keep details private while we investigate and work on a fix. We’ll coordinate disclosure timing with you and offer public credit only with your permission. Concordium has no bug bounty program.

## Public disclosure

We publish a [GitHub security advisory](https://github.com/DavidJBianco/Concordium/security/advisories) for each confirmed vulnerability affecting a public release, including prereleases. This applies even if the affected version no longer receives fixes. For dependency vulnerabilities, we publish an advisory when the issue has a security impact on Concordium users.

We generally fix vulnerabilities confined to unreleased development code without issuing an advisory. Ordinary bugs and reports that turn out to be false positives do not receive advisories.

Once a fix is available, the maintainer reviews and approves publication. Each advisory explains the impact, affected and fixed versions, upgrade steps and any available workarounds. We link to the advisory from the [release notes](https://github.com/DavidJBianco/Concordium/releases). We keep private reports and sensitive reproduction details out of the public notice.

We request CVE identifiers for significant vulnerabilities in Concordium itself and consider other cases individually.

## If exposure may be ongoing

Stop the companion server. A full GM can revoke the affected browser in Foundry under **Game Settings → Concordium → Access & Permissions**. Rotate any exposed storage credentials separately with the provider. Inspect the affected world and permissions before reconnecting or retrying an interrupted change. See [pairing controls](docs/usage.md#4-connect-the-gm-tab) and [recovery](docs/usage.md#back-up-and-restore).
