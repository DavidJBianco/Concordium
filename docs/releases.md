# Concordium releases

The first stable target is **0.8.0** for D&D 5e on Foundry v14, with a macOS companion for Apple Silicon. A GM should be able to install the app from a DMG and the module from a manifest URL without a development checkout.

**Status.** This document records the agreed procedure. The [current workflow](../.github/workflows/source.yml) runs source checks, builds a development module ZIP and tests the checkout-based companion. The [local installer build](desktop-checks.md#test-the-disk-image) produces a self-contained Apple Silicon DMG, its matching manual-install module ZIP and checksums. Private release jobs, public hosting and URL installation are pending. Track implementation in the [roadmap](roadmap.md#release-preparation).

## Branches and approval

`main` remains the default branch. Develop on `dev`. Both branches prohibit deletion and force pushes. A pull request into `main` must be up to date, pass the GitHub Actions `source` check and resolve review threads. While there is one maintainer, GitHub requires no independent approval. The GM still reviews and approves the candidate. Release tags matching `v*` cannot be updated or deleted.

Dependabot alerts monitor the default branch. Run `npm audit` against the development lockfile too, and review open alerts again after promotion.

| Branch | Role | Destination |
| --- | --- | --- |
| `feature/*` | Develop a change from `dev`. An approved feature branch can produce a named trial. | `dev` |
| `dev` | Integrate tested work and prepare private prereleases. | Cut `release/*` when the scope is ready. |
| `release/*` | Stabilize a version from `dev`. Limit changes to fixes, packaging and documentation. | Reviewed pull request to `main`, then bring fixes back to `dev`. |
| `hotfix/*` | Fix an urgent issue from `main`. Use a new patch version and the stable checks. | Reviewed pull request to `main`, then bring the fix back to `dev`. |
| `main` | Keep the approved stable source. Protect against direct development pushes and force pushes. | Tag each stable release. |

Pushes and pull requests run checks. Preparing a release, promoting to `main` and distributing externally require deliberate actions. The GM approves the specific candidate for stable promotion and the intended audience for distribution. Passing CI alone grants neither approval.

## Versions and builds

Record the source commit, product version, numeric build, bridge protocol, target platform and intended audience together. Generate the companion, server and module metadata from that record. Show the same product version and build in the companion and module. Change the [bridge protocol](../shared/bridge-protocol.ts) independently when peers could interpret an operation or reply differently.

Use `MAJOR.MINOR.PATCH` for the product, with a suffix for prereleases and a `v` prefix for Git tags. Use patch releases for fixes, minor releases for features and major releases for breaking changes. Prerelease stages are optional. A trial can come directly from a feature branch.

| Release | Example product tag | Example Foundry `version` |
| --- | --- | --- |
| Alpha 1 | `v0.8.0-alpha.1` | `0.8.0.1` |
| Beta 3 | `v0.8.0-beta.3` | `0.8.0.2` |
| Release candidate 4 | `v0.8.0-rc.4` | `0.8.0.3` |
| Stable | `v0.8.0` | `0.8.0.4` |
| Patch | `v0.8.1` | `0.8.1.1` |
| Feature trial | `v3.1.0-trial.game-system-support.1` | `3.1.0.1` |
| Nightly (reserved) | `v3.1.0-nightly.20261224.1` | `3.1.0.2` |

The fourth component counts distinct builds of the same base version, including private builds. Allocate it once across branches and release types, starting at 1. Never reuse a number for changed files. A stable build must sort after its prereleases. Target a later base version for further experiments once stable ships.

Foundry 14.371's [version comparator](https://foundryvtt.com/api/v14/functions/foundry.utils.isNewerVersion.html) considered `0.8.0-rc.4` newer than `0.8.0`. A GM on the RC could miss the final update. Four numeric parts sorted correctly in memory. The actual Setup update path still needs verification.

### Build from a release record

The [checkout defaults](../package.json) are `version` and `buildNumber`. Local development currently uses `0.8.0-dev` build 4. Recompiling the checkout keeps this identity. Allocate a distinct number before sharing a build. The [module template](../module/module.json) supplies compatibility and entry points. Only the generated `dist/module/module.json` carries the installable version.

To test a candidate without editing tracked files, put a JSON record like this in `dist/candidate.json` after creating `dist/`. The values are examples.

```json
{
  "version": "0.8.0-rc.4",
  "buildNumber": 9,
  "previous": { "version": "0.8.0-beta.3", "buildNumber": 8 }
}
```

Use the same record for every build and test command. A subshell keeps the selection local to this run.

```sh
(
  export CONCORDIUM_RELEASE_FILE="$PWD/dist/candidate.json"
  npm run package:macos && npm run test:installer && npm run test:companion && npm test
)
```

Use the matched artifacts under `dist/macos/<version>-<buildNumber>/`. The ordinary `npm run package:module` command builds a separate development ZIP with a checkout-specific browser identity.

The [version checks](../scripts/release.mjs) compare the candidate with the checkout and, when supplied, `previous`. Include the last allocated build for the target base version when one exists. These checks catch a reused or smaller number and further builds of an already stable base. They cannot discover allocations in other branches or jobs. The future release workflow must serialize allocations and keep a private record of the source commit, build, audience and verification. An ordinary build without the variable regenerates development metadata.

The generated server and module share the same product version and build number. macOS uses the numeric base for `CFBundleShortVersionString`, the build for `CFBundleVersion` and the full product label for About. Protocol 2 keeps the product version in the greeting. The module sends its four-part version in the authenticated confirmation. Older peers can omit that field. Check the module's `productVersion`, `buildNumber` and `moduleVersion` through `describe_capabilities`.

## Source publication

Concordium uses the [MIT license](../LICENSE). Source visibility, promotion to `main` and external distribution are three separate decisions. A successful workflow or an approved code review alone authorizes none of them.

1. Record the candidate commit and review the default branch, every advertised branch and tag, reachable commits, deleted files and author metadata. Run the [privacy checks](desktop-checks.md#local-privacy-checks) and a redacted history scan. Retain the accepted historical campaign references. Continue to use generic examples for new work.
2. Review issues, pull requests, comments, wiki, releases, attachments, workflow logs, artifacts and caches. Document anything inaccessible. [Workflow logs become public](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility) and [readers can download retained artifacts](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts). Keep the private audit record outside the repository.
3. Check the MIT notice, [credits](../CREDITS.md), third-party terms and the actual files in scope. Check branch and tag rules, Dependabot alerts, read-only workflow permissions and the allowed actions. Pin each external action to a verified full upstream commit. Source CI uses synthetic fixtures and no publication credentials. Disable dependency caching and keep private build jobs elsewhere.
4. Review the new README, [security policy](../SECURITY.md) and [contributor instructions](../CONTRIBUTING.md) on the candidate. After an approved promotion, recheck the merged tree, changes since review, Actions results and default-branch alerts. Stop for explicit GM approval before changing visibility.
5. When the repository is public, enable [private vulnerability reporting](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/report-privately), verify the reporting button as a reader and recheck rules, workflow permissions and public downloads. Record the outcome.

## Prepare a private build

1. Select the reviewed commit, product version, unused build number, release type and optional trial name. Build from a clean checkout on a trusted Mac using the [release record](#build-from-a-release-record). Keep build records, logs and tester details in access-controlled storage outside the source tree.
2. Use the local packager for the DMG, matching `concordium.zip` and `SHA256SUMS.txt`. For URL testing, stage a matching standalone `module.json` and verify its links before handoff. Public builds require final URLs before packaging. Include licenses, notices, compatibility notes, workarounds and upgrade instructions.
3. Retain private files locally under owner-only access or transfer them through restricted storage accessible only to approved testers. Verify checksums after transfer and remove access when the trial ends. Never use this repository’s Actions artifacts, caches, logs, issues or releases for private builds. Future automated private builds belong in a separate access-controlled build repository with restricted runners and an explicit retention policy.
4. Run the [verification checks](#verification). Record the platform, system versions, skipped checks and GM assessment privately. Keep the build private until the GM approves the specific files and audience. A [direct tester handoff](#direct-handoff-to-a-tester) changes neither the default branch nor the stable update URL.

### Companion

Ship an Apple Silicon DMG containing a drag-to-Applications app with its own Node.js runtime, server, CLI, production dependencies, shared code, core and adapter guides and resources. The GM supplies Foundry and an AI client. Installation must work without a checkout, system Node.js, npm, Homebrew or Xcode.

Keep a permanent installed app identity and persistent user data outside the bundle. Configure AI clients against the installed CLI and runtime. Keep development profiles distinct and document migration from a checkout. Routine replacements must preserve settings, campaign data, registrations and pairings. Update by replacing the app initially.

Distribute without Developer ID signing or notarization for now. Retain the [ad hoc signatures required on Apple Silicon](https://developer.apple.com/documentation/xcode/embedding-a-helper-tool-in-a-sandboxed-app). Document the expected [macOS first-open warning](https://support.apple.com/en-us/102445). Windows and Linux follow later.

### Foundry module

Keep the module ID `concordium`. Put `module.json` at the ZIP root and publish the matching file separately. Declare supported Foundry versions and record only verified compatibility. The GM pastes the manifest URL into **Setup → Add-on Modules → Install Module**, then enables Concordium in the world. See [Foundry installation](https://foundryvtt.com/article/modules/) and [manifest fields](https://foundryvtt.com/article/module-development/).

| URL | Purpose |
| --- | --- |
| Version-specific `module.json` | Install a particular published build. Prereleases and trials point their `manifest` back to that fixed URL. |
| Stable `module.json` | The only moving URL initially. Stable builds use it as their `manifest` so Foundry's Update action follows stable releases. |
| Version-specific `concordium.zip` | The manifest's `download` always identifies the exact ZIP for its build. |

Reserve moving alpha, beta and nightly URLs for later. Switching from a pinned trial to stable is explicit. Document backup and reinstall steps when switching would downgrade the module. Test channel changes before recommending them.

## Verification

| When | Required evidence |
| --- | --- |
| Every release build | Run applicable [source and companion tests](desktop-checks.md#build-and-test). Verify checksums, versions, manifests, ZIP layout, referenced assets, protocol compatibility, simulated GM connection and update ordering. Confirm a prerelease cannot move stable. |
| Every installer build | In a separate [fresh hosted runner](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) job, install from the finished artifact with a disposable profile and no checkout. On macOS, mount, copy and eject the DMG before launch. Restrict PATH and verify the bundled runtime and resources. Check MCP, guides, settings, quit and relaunch. Upgrade from the prior release when available and verify retained data. |
| First release on each platform and material installer, OS, runtime or startup changes | Manually qualify a clean machine. Download the installer, verify first launch and OS prompts, then exercise the desktop walkthrough. Routine releases need no dedicated physical test host. |
| Initial module distribution and material packaging, install, compatibility or update changes | Exercise real Foundry installation and upgrade locally. Repeat on routine releases when practical. Hosted servers are optional. |

For the local test, use a separate [Foundry data directory and port](https://foundryvtt.com/article/configuration/) and a disposable D&D 5e world. Serve private artifacts locally with test copies of the manifests pointing at the staged files. Record any URL substitutions and keep the release ZIP unchanged. Automate Setup in a browser, install by URL, enable the module and check the version. Exercise Update from a previous build when available. Keep Foundry software, license keys, worlds and credentials out of distribution artifacts.

Pair the GM browser with the installed companion, connect the AI client and confirm the world and system through `describe_capabilities`. Test reconnection after restart. Check journal editing, scene preparation and combat through MCP. Independently verify the results and confirm GM-only controls stay hidden from players. Record which sides were checked, restore fixtures and stop the isolated instance.

## Stable promotion

1. Review the release or hotfix pull request, test evidence and release notes. Resolve outstanding risks of data loss, unintended disclosure or unsafe writes. Document minor limitations and workarounds. Review representative GM workflows and player privacy with the GM.
2. Prepare the final stable version privately. Moving from a prerelease to stable changes the version and manifest, so allocate a new build and rerun the applicable [verification checks](#verification) on the final DMG, ZIP and manifest. Reuse those exact files for publication.
3. Obtain explicit GM approval for the tested source and artifacts. Merge through the protected `main` pull request. Confirm the merged source matches what passed, then tag the stable commit. If the source or packages change, repeat the affected checks and obtain approval for the revised candidate.
4. Follow the publication steps below for an approved external release. Bring stabilization fixes back to `dev` and record the release, verification and remaining limits in the [roadmap](roadmap.md).

## External distribution

The [build script](../scripts/build.mjs) copies the MIT [license](../LICENSE) into both packages. Review what recipients will receive, third-party notices, [artwork and setup material](desktop-checks.md#artwork-and-release-review) and GM instructions. An official Foundry listing is a separate, deferred decision.

### Direct handoff to a tester

The GM can share an approved, verified DMG and matching module ZIP directly with a tester. Include checksums, notices, build details and installation instructions. The tester copies the app into Applications and follows the [manual module installation steps](usage.md#2-install-the-module-where-foundry-runs) on a host with file access. Record the build and recipient privately. This route needs no public repository or moving URL. A manual install tests the packages separately from Foundry's URL installer.

### Public GitHub release

1. Use a separate public distribution repository with its own history. Keep the destination configurable. Use a [GitHub App](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/making-authenticated-api-requests-with-a-github-app-in-a-github-actions-workflow) scoped to that repository with only the publishing permissions required. Keep credentials confined to the approved publishing job.
2. Match the private build record and checksums to the approval. Create a draft release in the distribution repository. Allow only the DMG, ZIP, manifest, checksums, notices and approved public documentation. Inspect nested contents for credentials, private paths, source maps, fixtures and campaign data. Never mirror the development tree or history.
3. Publish the draft with the correct release designation. Fetch the manifest and downloads anonymously, verify checksums and check the manifest's download target. For stable only, update the moving manifest last and verify it. Record the public URLs with the source commit and private test results.
4. Keep published tags and files immutable. If publication is interrupted, inspect existing files and channel state before resuming. If verification fails, keep or restore the last known good stable pointer. Users who already installed a faulty build need a corrected newer release or explicit recovery instructions.
