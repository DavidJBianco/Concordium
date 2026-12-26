# Contributing to Concordium

Start with a concrete task a GM wants to accomplish. Say who should see the result and how the GM can confirm it in Foundry. For private or security-sensitive reports, use [Security](SECURITY.md).

## Set up a trusted checkout

Use Git, Node.js 24 and npm. The full Mac workflow uses Apple Silicon, macOS 15 or later, Xcode command line tools, rclone and Gitleaks. Use a feature branch based on `dev`. Substitute the name of your own change.

~~~sh
git fetch origin
git switch -c feature/handout-preview origin/dev
brew install gitleaks rclone
npm ci --ignore-scripts
npm run privacy:install
npm run package:module
npm test
~~~

Review the [hook installation](docs/desktop-checks.md#local-privacy-checks) first. If you already use hooks, integrate these checks with them. Review code from unfamiliar branches before executing hooks, builds or tests. The [usage guide](docs/usage.md#development-checkout) covers running the companion from source.

## Choose a layer and test it

- Read the [architecture](docs/architecture.md) and [roadmap](docs/roadmap.md). A procedure that combines existing tools usually belongs in a guide. Keep native game rules in a [system adapter](docs/system-adapters/create-an-adapter.md).
- Add a regression test for the user-visible outcome. Include a refusal or interruption case when changing permissions, shared state or recovery. Run the [relevant checks](docs/desktop-checks.md#build-and-test). Use `npm run test:companion` for Mac changes.
- Test live behavior in a disposable, licensed local world. Verify changes through MCP and independently in Foundry. For a reveal, check one intended recipient and one excluded player. Record skipped checks and restore the fixtures.
- Update the usage guide for workflow changes. Add [credits](CREDITS.md) for external sources and keep redistribution notices with the relevant package.

## Before opening a pull request

1. Check `git status --short` and stage only intended files. Review `git diff --cached` and `git diff --cached --check`. Run `npm run privacy:check`. Inspect binaries and commit metadata manually.
2. Use synthetic examples. Leave credentials, local paths, logs, game data, proprietary books and private names out of files, commit messages, screenshots and reports. Keep private terms in the ignored file described in the [privacy guide](docs/desktop-checks.md#local-privacy-checks).
3. Target **`dev`** explicitly. GitHub defaults to `main`, which is reserved for [reviewed releases](docs/releases.md). Explain the GM workflow, tests run, any player verification and remaining limits. Keep tester packages and live-world evidence private.
