# Concordium releases

[Concordium 0.8.0-alpha.1](https://github.com/DavidJBianco/Concordium/releases/tag/v0.8.0-alpha.1) is the first public prerelease. The stable target is **0.8.0** for D&D 5e on Foundry v14, with a macOS companion for Apple Silicon. A GM should be able to install the app from a DMG and the module from a manifest URL without a development checkout.

**Status.** The [source checks](../.github/workflows/source.yml) run on pushes and PRs. Release operations use separate workflows. Publication requires a successful manual qualification run and the repository owner’s approval of the exact archive. [PR #2](https://github.com/DavidJBianco/Concordium/pull/2) installed the workflow definitions on the default branch without publishing a release. See the [roadmap](roadmap.md#release-preparation) for remaining qualification work.

## Branches and approval

`main` remains the default branch. Develop on `dev`. Both branches prohibit deletion and force pushes. A pull request into `main` must be up to date, pass the GitHub Actions `source` check and resolve review threads. While there is one maintainer, GitHub requires no independent approval. The GM still reviews and approves the candidate. Release tags matching `v*` cannot be updated or deleted.

Dependabot alerts monitor the default branch. Run `npm audit` against the development lockfile too, and review open alerts again after promotion.

| Branch | Role | Destination |
| --- | --- | --- |
| `feature/*` | Develop a change from `dev`. | `dev` |
| `dev` | Integrate tested work and publish approved alphas. | Cut `release/*` when the scope is ready. |
| `release/*` | Cut one temporary branch per base version from `dev` at beta. Publish betas and release candidates here. Limit changes to fixes, packaging and documentation. | Reviewed pull request to `main`, then bring fixes back to `dev`. |
| `hotfix/*` | Fix an urgent issue from `main`. Use a new patch version and the stable checks. | Reviewed pull request to `main`, then bring the fix back to `dev`. |
| `main` | Keep the latest stable software, with narrow documentation exceptions. Protect against direct development pushes and force pushes. | Publish the qualified files automatically on merge. |

Fix alpha issues on `dev`. During stabilization, fix issues on `release/<base>` and bring each fix back to `dev`. Do the same for `hotfix/<base>` from `main`. Avoid pulling new development into a frozen release. After publication, reconcile the branches and retire the temporary branch. Protected tags preserve every published version, including prereleases.

The GM explicitly initiates prerelease publication. Approving and merging a qualified stable PR authorizes automatic publication of those exact files. Further software promotions must wait for successful publication. Do not merge a release through a documentation exception.

## Versions and builds

Set the product version once in [package.json](../package.json). Use `npm version 0.8.0-alpha.2 --no-git-tag-version` for the next alpha, for example. This also updates the lockfile. Review both files together. The [build script](../scripts/release.mjs) derives the companion, server and module build number from the version. Never supply a separate `buildNumber`.

Use `MAJOR.MINOR.PATCH` for stable releases. Use patch releases for fixes, minor releases for features and major releases for breaking changes. For prereleases, append a stage and a sequence number from 1 through 99 without leading zeros. Each stage can start at 1 or be skipped. Reserve `dev.N` for local development. Named trials and dated nightlies have no assigned build range.

| Stage | Product version | Derived build | Foundry module version |
| --- | --- | --- | --- |
| Development | `0.8.0-dev.1` | 1 | `0.8.0.1` |
| Alpha | `0.8.0-alpha.1` | 100 + 1 = 101 | `0.8.0.101` |
| Alpha | `0.8.0-alpha.2` | 100 + 2 = 102 | `0.8.0.102` |
| Beta | `0.8.0-beta.1` | 200 + 1 = 201 | `0.8.0.201` |
| Release candidate | `0.8.0-rc.1` | 300 + 1 = 301 | `0.8.0.301` |
| Stable | `0.8.0` | 400 | `0.8.0.400` |
| Patch | `0.8.1` | 400 | `0.8.1.400` |

The first three numbers determine the base version. Within a base, compare the derived build. After stable, move to a higher base version. Foundry 14.371's [version comparator](https://foundryvtt.com/api/v14/functions/foundry.utils.isNewerVersion.html) sorted `0.8.0-rc.4` above `0.8.0`. The four-part numeric versions sort correctly in the [local comparator test](../tests/asset-schema.mjs). The local upgrade check passed with test manifests. Verify the public update path after a stable release.

Rebuilding a version preserves its number. Record the source commit and artifact checksums to distinguish local rebuilds. For publication, prefix the product version with `v` for the Git tag, such as `v0.8.0-alpha.1`. Never replace a published build. If the files change after publication, advance the product version.

### Build from a release record

Ordinary builds use the checkout version. The [module template](../module/module.json) supplies compatibility and entry points. The generated `dist/module/module.json` carries the installable version.

To rehearse a later version without editing tracked files, create `dist/candidate.json` with the candidate version and optionally the last published version. The candidate must advance beyond both the checkout and any supplied `previous`. The script does not query GitHub for existing tags.

```json
{
  "version": "0.8.0-beta.1",
  "previous": { "version": "0.8.0-alpha.2" }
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

Check the product version and build in [both About dialogs](usage.md#bridge-updates). macOS uses the numeric base for `CFBundleShortVersionString`, the derived build for `CFBundleVersion` and the full product label for About. The [bridge](../shared/bridge-protocol.ts) carries the product version in the greeting and the four-part module version in the authenticated confirmation. Version the bridge protocol independently when peers could interpret a request or reply differently. Both peers must agree on the protocol. Check the module's `productVersion`, `buildNumber` and `moduleVersion` through `describe_capabilities`.

## Source publication

Concordium’s source is public under the [MIT license](../LICENSE). Promotion to `main`, external distribution and [security advisory publication](../SECURITY.md#public-disclosure) each require separate maintainer approval.

1. Record the candidate commit and review the default branch, every advertised branch and tag, reachable commits, deleted files and author metadata. Run the [privacy checks](desktop-checks.md#local-privacy-checks) and a redacted history scan. Retain the accepted historical campaign references. Continue to use generic examples for new work.
2. Review issues, pull requests, comments, wiki, releases, attachments, workflow logs, artifacts and caches. Document anything inaccessible. [Workflow logs become public](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility) and [readers can download retained artifacts](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts). Keep the private audit record outside the repository.
3. Check the MIT notice, [credits](../CREDITS.md), third-party terms and the actual files in scope. Check branch and tag rules, Dependabot alerts, read-only workflow permissions and the allowed actions. Pin each external action to a verified full upstream commit. Source CI uses synthetic fixtures and no publication credentials. Disable dependency caching and keep unreleased candidate builds in an isolated environment.
4. Review the new README, [security policy](../SECURITY.md) and [contributor instructions](../CONTRIBUTING.md) on the candidate. After an approved promotion, recheck the merged tree, changes since review, Actions results and default-branch alerts.
5. Enable [GitHub private vulnerability reporting](https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository). Follow the [reporting instructions](../SECURITY.md#send-a-private-report) as a signed-in reader to verify the form opens. Confirm the maintainer watches security alerts and has email notifications enabled for watched repositories. Recheck rules, workflow permissions and public downloads. Record the outcome.

## Prepare a release candidate

1. Choose the next stage and review the version on the candidate branch. Keep the checkout and lockfile in sync. A new stable version requires its own build even if the last RC passed.
2. Run source CI, including privacy checks, dependency audit, compilation, source tests, development ZIP and companion checks. A red run blocks packaging.
3. Build the distribution files once on a fresh Apple Silicon runner. Retain only the DMG, module ZIP, matching standalone manifest and checksums as a seven-day GitHub Actions artifact. Bind the file set to the exact commit and checksum digest.
4. On a separate fresh Mac runner, verify the downloads and run the installer from a disposable profile. Exercise an upgrade when an earlier release exists. On the trusted Mac, qualify the same files against local licensed Foundry. Never connect a persistent local runner to public pull requests. Review the files, notices and results before approving the archive.
5. For a failing candidate, fix the source on its branch and repeat qualification. A changed commit invalidates the previous approval. Only the reviewed files may be published.

### Run the workflows

The [manual workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_dispatch) become available from Actions after bootstrap. The only elevated publication job runs after the read-only checks. Keep `actions/checkout`, `actions/setup-node` and `actions/upload-artifact` on approved full commit pins.

1. **Prepare release** runs from `main`. Select the [source and stage](../.github/workflows/prepare.yml). From `dev`, choose `alpha` to increment, `beta` to open the release line, or `major`, `minor` or `patch` to begin the next base at alpha 1. From `release/X.Y.Z`, choose `beta`, `rc` or `stable`. Choose `hotfix` from stable `main` for an urgent patch. Stable and hotfix preparations open a draft PR. Review the resulting commit before qualification.
   To publish an RC as the first prerelease after an alpha, prepare `beta` from `dev` to create the release branch. Verify the prepared commit and its source checks. Then prepare `rc` from that release branch. The intermediate beta needs no tag, draft or publication.
2. **Qualify release** runs on the candidate branch. Select the exact branch in Actions. The [workflow](../.github/workflows/qualify.yml) runs the shared source suite and dependency audit before packaging. The installer job downloads the same archive to a fresh runner. Use **Re-run all jobs** for a fresh attempt. Review the four files in the artifact and record the run ID. An explicit `[rehearse release]` marker in a push commit on `dev` exercises the hosted jobs without qualifying for publication.
3. **Local qualification** runs in a clean, reviewed checkout of that exact commit. Follow the [Foundry harness setup](system-adapters/compatibility.md) and authenticate GitHub CLI as the repository owner. Use a trusted Mac with Node 24, Xcode tools and the licensed local test installation. Run the commands below with the numeric run ID. Without `--approve`, no status is posted. Review the remaining [manual checks](#verification) before repeating with approval.
4. **Review the [GitHub release draft](#release-notes)** separately. Save the reviewed text before dispatching publication or merging a stable or hotfix PR.
5. **Publish release** runs [manually for prereleases](../.github/workflows/publish.yml) on the same branch. Confirm the exact version without `v`. For stable or hotfix candidates, rerun the PR’s `source` job after local approval and follow [stable promotion](#stable-promotion). Only a merge to `main` triggers stable publication. A Markdown-only change in `docs/` or to the root README, contribution guide, credits, security policy or agent guide skips publication.

```sh
npm ci --ignore-scripts
npm run build
node scripts/release/verify.mjs local "$RUN_ID"
# After completing the manual checks and reviewing the candidate
node scripts/release/verify.mjs local "$RUN_ID" --approve
```

The [local check](../scripts/release/verify.mjs) compares the archive digest with GitHub, verifies each file, installs from the DMG, tests the packaged server and module through MCP, and runs the About and Watchtower tests with GM and player clients. It records only the run link, artifact ID and digest in a commit status. Keep local evidence private. If the archive expires, requalify before merging. Avoid merging near expiry. After a failed publication, check the draft and retained files before retrying. Never substitute a fresh build for an already approved archive.

Keep the `release-preparation` environment restricted to `main`, default workflow permissions read-only and Actions PR creation enabled. Only the `prepare` job in this workflow gets Contents and Pull requests write access through GitHub’s built-in `GITHUB_TOKEN`. It never approves or merges PRs. If opening a draft fails after the push, open it from the prepared branch without bumping again.

GitHub [suppresses push workflows for this token](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow#triggering-a-workflow-from-a-workflow). Check the read-only `prepared-source` job in **Prepare release** for the full source suite on the exact pushed commit. The required PR check, `source`, also verifies promotion eligibility. If the draft shows **Approve workflows to run**, a maintainer can start that check after local qualification. This authorizes the checks only.

### Release notes

Keep the notes on the [GitHub release page](https://github.com/DavidJBianco/Concordium/releases). The Actions archive is for qualification and transfer between jobs. The publisher uploads its four files separately. Users download the DMG and copy the manifest URL. Foundry downloads the module ZIP.

1. [Draft a new release](https://github.com/DavidJBianco/Concordium/releases/new) or edit the existing draft for this version. Choose the new tag with the `v` prefix, for example `v0.8.0-alpha.1`. Leave tag creation to publication.
2. For a prerelease, target the qualified branch (`dev` for Alpha 1) and check **This is a pre-release**. For a stable or hotfix release, target `main` and leave that box clear. The workflow pins the tag to the exact commit at publication.
3. Title the release `Concordium <version>`. Summarize changes for GMs, requirements, upgrade steps and known issues. Include the version-specific manifest URL and link to the [Quick Start](quick-start.md) at the release tag. Check links and remove private details. Leave the assets empty and choose **Save draft**. See [GitHub’s release instructions](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository).
4. Have the maintainer review the final text before authorizing publication. Editing the draft needs a fresh editorial review only. Changing the candidate commit or files requires fresh qualification. Never publish by hand.

The publisher needs exactly one draft for the tag with nonempty notes, the correct target and the correct prerelease setting. It checks the draft again after uploading. If it changed, review the draft before retrying the workflow. Retries verify existing assets and upload only missing files. After publication, correct wording on the release page without changing the tag, downloads or release channel.

### Companion

Ship an Apple Silicon DMG containing a drag-to-Applications app with its own Node.js runtime, server, CLI, production dependencies, shared code, core and adapter guides and resources. The GM supplies Foundry and an AI client. Installation must work without a checkout, system Node.js, npm, Homebrew or Xcode.

Keep a permanent installed app identity and persistent user data outside the bundle. Configure AI clients against the installed CLI and runtime. Keep development profiles distinct and document migration from a checkout. Routine replacements must preserve settings, campaign data, registrations and pairings. Update by replacing the app initially.

Distribute without Developer ID signing or notarization for now. Retain the [ad hoc signatures required on Apple Silicon](https://developer.apple.com/documentation/xcode/embedding-a-helper-tool-in-a-sandboxed-app). Document the expected [macOS first-open warning](https://support.apple.com/en-us/102445). Windows and Linux follow later.

### Foundry module

Keep the module ID `concordium`. Put `module.json` at the ZIP root and publish the matching file separately. Declare supported Foundry versions and record only verified compatibility. The GM pastes the manifest URL into **Setup → Add-on Modules → Install Module**, then enables Concordium in the world. See [Foundry installation](https://foundryvtt.com/article/modules/) and [manifest fields](https://foundryvtt.com/article/module-development/).

| URL | Purpose |
| --- | --- |
| Version-specific `module.json` | Install a particular published build. Prereleases point their `manifest` back to that fixed URL. |
| Stable `module.json` | The moving URL is `https://github.com/DavidJBianco/Concordium/releases/latest/download/module.json`. Stable builds use it as their `manifest` so Foundry's Update action follows stable releases. |
| Version-specific `concordium.zip` | The manifest's `download` always identifies the exact ZIP for its build. |

Reserve moving alpha, beta and nightly URLs for later. Switching from a pinned prerelease to stable is explicit. Document backup and reinstall steps when switching would downgrade the module. Test channel changes before recommending them.

## Verification

| When | Required evidence |
| --- | --- |
| Every release build | Run applicable [source and companion tests](desktop-checks.md#build-and-test). Verify checksums, versions, manifests, ZIP layout, referenced assets, protocol compatibility, simulated GM connection and update ordering. Confirm a prerelease cannot move stable. |
| Every installer build | On a [fresh hosted runner](https://docs.github.com/en/actions/reference/runners/github-hosted-runners), use the checkout only for test tooling. Install the finished artifact into a disposable profile and launch outside the checkout. On macOS, mount, copy and eject the DMG before launch. Restrict PATH and verify the bundled runtime and resources. Check MCP, guides, settings, quit and relaunch. Upgrade from the prior release when available and verify retained data. |
| First release on each platform and material installer, OS, runtime or startup changes | Manually qualify a clean machine. Download the installer, verify first launch and OS prompts, then exercise the desktop walkthrough. Routine releases need no dedicated physical test host. |
| Initial module distribution and material packaging, install, compatibility or update changes | Exercise real Foundry installation and upgrade locally. Repeat on routine releases when practical. Hosted servers are optional. |

For the local test, use a separate [Foundry data directory and port](https://foundryvtt.com/article/configuration/) and a disposable D&D 5e world. Serve candidate artifacts locally with test copies of the manifests pointing at the staged files. Record any URL substitutions and keep the release ZIP unchanged. Automate Setup in a browser, install by URL, enable the module and check the version. Exercise Update from a previous build when available. Keep Foundry software, license keys, worlds and credentials out of distribution artifacts.

Pair the GM browser with the installed companion, connect the AI client and confirm the world and system through `describe_capabilities`. Test reconnection after restart. Check journal editing, scene preparation and combat through MCP. Independently verify the results and confirm GM-only controls stay hidden from players. Record which sides were checked, restore fixtures and stop the isolated instance.

## Stable promotion

1. Review the PR into `main`, test evidence, release notes and recovery plan. Resolve outstanding risks of data loss, unintended disclosure or unsafe writes. Verify GM workflows and player privacy.
2. Require passing source checks and completed qualification for the exact PR head. Verify that the proposed merge leaves the candidate tree unchanged. If the base diverges, reconcile it on the candidate branch and qualify again.
3. Obtain GM approval and merge. The publication workflow compares the merged tree with the qualified head and verifies the retained artifacts before publishing. It never recompiles. If publication fails, stop further software promotions and retry the same run after inspection.
4. Bring fixes back to `dev` and update the [roadmap](roadmap.md).

## External distribution

The [build script](../scripts/build.mjs) copies the MIT [license](../LICENSE) into both packages. Review what recipients will receive, third-party notices, [artwork and setup material](desktop-checks.md#artwork-and-release-review) and GM instructions. An official Foundry listing is a separate, deferred decision.

### Public GitHub release

1. Publish approved builds through [GitHub Releases in this repository](https://github.com/DavidJBianco/Concordium/releases) after the [public repository checks](#source-publication). Grant publishing permissions only to the approved release job. Keep source checks read-only.
2. Match the internal build record and checksums to the approval. Use the [reviewed draft](#release-notes) for that version. The workflow attaches only the approved DMG, `concordium.zip`, `module.json` and `SHA256SUMS.txt`. Notices ship inside the packages. Inspect nested contents for credentials, private paths, source maps, fixtures and campaign data.
3. Let the workflow publish the draft with the correct release designation. Confirm the tag points to the tested commit. Fetch the manifest and downloads anonymously, verify checksums and check the manifest's download target. For stable only, update the moving manifest last and verify it. Record the public URLs with the source commit and private test results.
4. Keep published tags and files immutable. If publication is interrupted, inspect existing files and channel state before resuming. If verification fails, keep or restore the last known good stable pointer. Users who already installed a faulty build need a corrected newer release or explicit recovery instructions.
