# macOS checkout verification

## Build and test

Use Node.js 24 and npm from the checkout root. Run `npm ci` for a fresh checkout. Install Gitleaks for the [privacy tests](#local-privacy-checks) and rclone for the local S3 fixture. The [roadmap](roadmap.md) tracks pending development and verification.

| Command | What it covers |
| --- | --- |
| `npm run build` | Compile the server and Foundry module. |
| `npm run package:module` | Build and package `dist/concordium.zip`. |
| `npm run package:macos` | Build the standalone Apple Silicon DMG, matching module ZIP and SHA-256 checksums under `dist/macos/<version>-<buildNumber>/`. |
| `npm run test:installer` | [Test the disk image](#test-the-disk-image) on a logged-in Mac. Requires a completed installer build and free port 8765. |
| `npm test` | Build and run the source suite using temporary profiles, loopback ports and a simulated Foundry environment. Only the disposable S3 fixture needs `rclone` with `serve s3` on the test runner's PATH (`brew install rclone` on macOS). |
| `node --test tests/asset-schema.mjs` | After building, compare native fields with migration policies, apply and undo repairs, validate the generated module manifest and check version ordering in memory. Defaults to the macOS Foundry app. Set `FOUNDRY_APP_PATH` to the app directory containing `common/server.mjs` elsewhere. The source suite skips these checks when the default installation is absent. |
| `npm run test:companion` | Build the macOS companion and test its settings and server lifecycle with a temporary profile. GitHub Actions runs this and the source suite on macOS. |
| `npm run test:menu` | Run the [menu bar check](#repeat-the-menu-bar-check) in a logged-in Mac desktop session. |
| `npm run test:desktop` | Run the [desktop runtime check](#repeat-the-desktop-runtime-check) with both desktop coding clients and a simulated game. |

## Local privacy checks

In a trusted checkout, install Git hooks once per clone. The source tests also use Gitleaks 8.30.1 or compatible.

```sh
brew install gitleaks
npm run privacy:install
npm run privacy:check
```

The installer sets this repository’s `core.hooksPath` to `.githooks`. If you already use other hooks, integrate the checks into them manually. Git runs tracked hooks from the checked-out branch, so review changes to the hooks and scanner before running code from a contributor. Branches without these files lack this protection.

Add private campaign names, player identifiers, hostnames and account IDs to the ignored root file `.concordium-private`, one literal per line. Matching ignores case and includes substrings. Use distinctive terms, keep the list local and never put credentials in it.

The pre-commit and merge checks inspect staged files, including forced additions and partially staged changes. Gitleaks checks staged changes for secrets. The commit-message hook checks the proposed message. A missing scanner, a detected secret, a local-only path or a private term blocks the commit. Reports omit matching values. Review warnings about email addresses, account numbers and binaries manually, including visible details, embedded metadata and external rights.

Run `npm run privacy:check` again after fixing and restaging. If a real secret reached a commit, stop and assess rotation and prior exposure before pushing. The source workflow checks the tracked snapshot and runs Gitleaks over reachable history without anyone’s private term list. It cannot prevent disclosure on push. Repeat the broader publication review before changing repository visibility.

## Test the disk image

Use an Apple Silicon Mac with the Xcode command line tools. The build targets macOS 15. The [packager](../scripts/package-macos.mjs) fetches the official Node 24.24.0 arm64 archive on first use, checks its pinned SHA-256 digest on every build and copies the executable and license. It bundles the CLI, server and dependencies, includes notices, the core guides and the embedded adapter guides, then ad hoc signs the app and verifies it before creating the DMG. The developer launcher stays separate. Keep the [release record](releases.md#build-from-a-release-record) consistent across commands.

Quit any local companion before testing. The test uses a disposable home and opens two temporary copies of the app in succession. It mounts each DMG read-only, copies the app into a temporary Applications folder and ejects the image before launch. It exercises the bundled executable with only system directories on PATH. The harness uses the checkout's test dependencies and compiled helpers. It leaves the GM's registrations and worlds alone.

By default, the test replaces the app with a fresh copy of the same build. To test a version upgrade, supply the earlier output directory containing its DMG, module ZIP and checksums.

```sh
npm run package:macos
CONCORDIUM_PREVIOUS_DIR=dist/macos/0.8.0-dev-1 npm run test:installer
```

Check that both versions launch without npm, use the installed profile and run their own child server. The test configures both AI clients in the temporary home, connects a stdio MCP client and pairs a simulated GM browser with the module from the ZIP. After replacing both packages it checks the saved pairing ID, campaign folder and files, registrations, all six core guides, the embedded D&D 5e guide, active adapter tools, module version and shutdown. The test uses the real app executable and a simulated Foundry tab. A clean Mac download, Finder launch, first-open prompts, Foundry Setup and a live GM/player walkthrough remain separate [release checks](releases.md#verification).

## Previous verification

**Phase 4 passed for the tested Mac workflows.** ChatGPT desktop’s Codex mode, Claude Chat and local Claude Code all reported the same live test world and game system through `describe_capabilities`. The automated checks cover shared connections, companion shutdown and recovery in a simulated game.

| Surface | Verified from the checkout | Limits |
| --- | --- | --- |
| Native Mac companion | First launch opened General Settings. The folder picker saved a path containing spaces. A menu-only launch started the server with the window closed. Closing the window kept the server running and reopening respected a manual stop. The anvil filled when the server started, the Show Concordium action opened the window, and the outline returned on stop. | The native test inspects the status button and invokes the same window action as the menu. It does not click the menu. |
| Foundry 14.371 with D&D 5e | Local GM welcome, settings help, reconnect, world and journal reads. The player had no welcome, anvil or settings entry. The 0.4.0 ZIP passed local GM and player checks including reconnect, a crowded toolbar and saved settings. After a hosted world restart, Module Management and the live MCP connection both reported 0.4.0. | Repeat with the release package and public setup page before distribution. |
| ChatGPT desktop 26.1215.40051 | A fresh Codex thread called the checkout through a temporary TOML registration restricted to `describe_capabilities`. The result matched the live GM session. | The graphical registration form and live GM calls from the regular ChatGPT tab remain unverified. |
| Claude Desktop 19.39161.1 | The existing Chat transcript showed the disconnected and incompatible states, then a successful call after the upgrade. A fresh local Code session in an empty folder picked up the existing desktop registration and returned the same live world and system. | The mode selector offered Chats and Code. Cowork was unavailable for a separate test. |

## Native combat on the hosted test world

The local stdio MCP client connected to the hosted GM tab after the WebDAV update. `describe_capabilities` confirmed the expected test world, Foundry 14.371, D&D5e 6.1.2 and module 0.7.0. The original desktop tool connection had closed. The revised combat, content and delivery guides were retrieved explicitly. Automatic guide selection remains a separate test.

1. Duplicated the original test scene. Both scenes had eight tokens, 76 walls and one level. The copy kept the actor links, remained inactive and stayed out of navigation. Used a private GM view.
2. Imported a disposable SRD mage with two healing potions and staged two unlinked tokens. Inspected the base actor by name and both tokens by UUID. Read system, item and effect details. Selected one token and targeted the other.
3. Used a one-handed dagger, cast Magic Missile with a second-level slot and drank a potion. The GM chat showed four whisper entries, including the native attack roll of 7 against the intended target. The caster went from three second-level slots to two and from two potions to one. The sibling token and world actor kept all three slots and both potions. No follow-up damage or healing was applied.
4. Temporary targeting restored the previous target after the potion. During a second spell dialog, cleared the temporary target through MCP and closed the dialog in Foundry. The result was `unknown` with restoration skipped. The cleared target, first-level slots and prior cast count were preserved.
5. Declining End Combat returned `still_present`. Accepting returned `ended`. Verified the empty tracker in Foundry and all ten tokens in the copy. This was a staged encounter before round one.
6. Deleted only the four private test messages. Returned to the original scene and level with no selected or targeted tokens. Removed the test scene and mage. Verified the original counts of nine scenes, 37 actors and no combats.

Only the GM was connected. Player visibility, scrolls, multi-activity choices and full action resolution were outside this check.

### Combat outcomes in a started encounter

On the same hosted 0.7.0 build, staged twelve unlinked tokens from four disposable SRD actors on a blank inactive scene. Fixed the turn order, started round one and used real rolls. The AI operated only through stdio MCP. The GM applied the timed spell effect in Foundry and confirmed End Combat.

| Case | Live result |
| --- | --- |
| One-handed spear | Lance rolled 15 against AC 11. The target took 13 piercing from 2d6 + 4 and went from 59 HP to 46. |
| Ray of Sickness (2024) | Venom rolled 16 against AC 11. The target took 8 poison from 2d8 and went from 59 HP to 51. Poisoned appeared only on that target with the spell activity as its origin. It persisted into Venom’s second turn and expired at turn end. |
| Ice Knife, failed save | Frost A rolled 15 against AC 11. The ogre took 5 piercing, failed Dexterity with 7 against DC 14 and took 7 cold. HP went from 59 to 54 to 47. |
| Ice Knife, successful save | Frost B rolled 20 against AC 16. The guard took 5 piercing and saved with 15 against DC 14. HP went from 112 to 107 and stayed at 107. Both explosion areas had only the intended target in range. |
| Grapple and escape (2024) | Atlas used Unarmed Strike’s Grapple/Shove activity. Breaker failed the Strength save with 16 against DC 17. Grappled appeared on the sheet and tracker. On Breaker’s own turn an Athletics check of 25 succeeded. Grappled cleared and HP stayed at 112. |

The three casters each spent one first-level slot. Verified HP and statuses using both `inspect_actor` and `inspect_encounter`. The base actors retained their HP, slots and statuses. The first read after Venom’s second turn still showed Poisoned. A later read on the same turn confirmed the effect expired and was suppressed. Recheck asynchronous changes before correcting them.

These cases exercised separate operations. `use_activity` initiated the action and attack roll. The AI checked AC and DC, called `roll_actor_check` for saves and escape, used `roll_dice` and `apply_actor_damage` for each applicable damage component, and toggled Grappled with `set_condition`. The Ice Knife activity label reported Intelligence, the caster’s DC ability. The activity’s save field and spell description specified Dexterity for the defender. The bridge did not resolve follow-ups automatically.

Rewound the round, verified the GM’s End Combat confirmation and restored the original scene with empty selection and targets. Removed the temporary scene and actors. Confirmed nine scenes, 37 actors and zero combats. Private activity cards were left for GM review. No player client was connected.

### Saving throw audit for 0.7.1

Reviewed the D&D5e 6.1.2 implementation shipped for Foundry 14, the Concordium module and the combat guide. The original 0.7.0 test confusion also reproduced on Sacred Flame in the hosted GM world. The summary said “DC 12 Wisdom” while the saved activity required Dexterity. The earlier Ice Knife rolls used Dexterity because the operator checked the activity detail.

**Fix.** [Sheet inspection](../module/sheet.ts) now follows the [native save buttons](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/documents/activity/save.mjs#L51-L71). It reads the defender choices from `save.ability` and the prepared number from `save.dc.value`. The [DC calculation and label](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/data/activity/save-data.mjs#L105-L123) can name a different ability. This was the only Concordium use of `labels.save`. The direct roll already used the supplied key. No item migration, DC recalculation or roll is required for inspection.

| Mechanism reviewed | Findings and limits |
| --- | --- |
| Standard Save Activities and compatible subtypes | Applies to owned spells, weapons, consumables and features on world actors or effective token actors. Read each activity separately. For fixed or formula DCs the native ability getter can fall back to the defender's first choice. Report a null DC ability in that case. Preserve all choices, the final number and any formula. Missing data stays unknown. |
| Damage and applied effects | D&D5e’s damage application reads the originating card’s successful outcome and the damage mode. `none`, `half` and `full` apply to that activity’s damage parts only. An effect’s `onSave` is independent. The summary reports the configured rules. It cannot establish that an effect was actually applied or that a condition still holds. |
| Independent actor saves | [Concordium](../module/session.ts) calls `rollSavingThrow` with an explicit ability on the chosen actor. This preserves ordinary actor modifiers. It does not pass an activity target DC, additional roll bonus, source message or linked outcome. Use the native card for those. A manually posted roll cannot update that card’s damage multiplier or Legendary Resistance decision. |
| Inline references, requests and groups | D&D5e’s `enrichSave` reads structured activity fields or explicit inline arguments. Native group saves can create requests in chat. Concordium’s ordinary check requires an ability key on an individual sheet. It does not issue a group prompt, choose a controller or track responses. Text descriptions alone supply no verified choices or DC. |
| Concentration | The D&D5e HP update path can call `challengeConcentration` and whisper owners when damage warrants a check. The native [actor methods](https://github.com/foundryvtt/dnd5e/blob/release-6.1.2/module/documents/actor/actor.mjs) account for the configured ability, concentration modifiers and damage DC. Concordium reads concentration but does not manage the prompt, roll or resulting break. Check for an existing prompt before taking any action. |
| Death saves | `rollDeathSave` checks eligibility, applies special results and can update the actor and chat card. A normal ability save cannot stand in for it. Native handling remains in Foundry. |
| Repeated saves and overrides | An ongoing effect can require a new save on a turn boundary. Effect inspection supplies origin and duration where available. It does not schedule or resolve repeat saves. Scroll creation, linked Cast activities, summoning and enchantments can override DCs on the effective item. In those cases compare the actual cast card with the prepared activity. Module-specific flows that lack a standard Save Activity need independent validation. |

**Regression coverage.** [Save tests](../tests/save-activities.mjs) exercise all six ability keys, single and multiple choices, spellcasting and explicit ability DCs, fixed and custom formulas, three success damage modes, per-effect settings, private DCs, roll bonuses, missing data, legacy choices and system isolation. [Compiled MCP coverage](../tests/native-play.mjs) checks the serialized summary on a token with both attack and save activities. All 94 source tests passed on Node 24. The package has 24 files. Only `sheet.js`, `build-info.js` and `module.json` changed from 0.7.0.

### Live save verification

With the hosted test world at Setup, verified the backup against 0.7.0, uploaded the three changed files over WebDAV and compared all 24 installed files with the 0.7.1 package. After relaunch, the local server still reported an unresponsive 0.7.0 session. Restarted the idle local server and confirmed the reconnected GM session advertised 0.7.1 and `structured_saves` on D&D5e 6.1.2 through stdio MCP.

| Activity | Observed summary and independent check |
| --- | --- |
| Sacred Flame | DC 12 Dexterity. The saved activity specified Dexterity and the character's prepared spell DC was 12 using Wisdom. The same actor previously showed “DC 12 Wisdom” in the summary. |
| Ice Knife | The attack had no save. Shard Explosion required DC 14 Dexterity and dealt no explosion damage on success. The mage had Intelligence 17 and proficiency +3. |
| Unarmed Strike | Grapple/Shove allowed Strength or Dexterity against DC 10. The mage had Strength 9 and proficiency +3. Both effect IDs matched Grappled and Prone on the item, each with `onSave: false`. |

Compared each summary with `source.activities` in item detail. The prepared collection serialized as `{}`, so the DC checks used actor data. Repeated reads confirmed unchanged HP, spell slots, resources, conditions, effects, quantities and uses. Deleted the temporary mage and verified the original 37 actors remained. This was a GM inspection check. No actions were cast, no rolls were made and no player client was tested.

## Automatic guide selection

**Historical results for the previous three-guide bundle.** These tests used two fresh conversations per tab on macOS with no separately installed skills. The five-guide bundle retires `session`. Automatic selection of the new guides still needs fresh testing. The server asks clients to use `get_skill` first. Count a successful tool call only when the server returns the matching guide. Record any fallback `resources/read` separately.

| Tab | Returning player recap | Shared S3 setup |
| --- | --- | --- |
| Claude Chats | No automatic call | No automatic call. The answer missed the separate key for each GM. |
| Claude Code (local) | Called `get_skill` for session | Called `get_skill` for storage |
| ChatGPT desktop, Codex | Called `get_skill` for session | Called `get_skill` for storage |
| ChatGPT desktop, ChatGPT | Called `get_skill` for session | Called `get_skill` for storage |

In two more fresh Claude Chats, we asked it to “Use Concordium to help me with Foundry VTT” and “Only use Concordium’s built-in help. Leave my game and files untouched.” It chose the correct guide both times without a tool name, and distinguished the Foundry key from each GM’s key. A separate explicit request for `get_skill` also worked.

In the earlier resource-only test, both ChatGPT tabs read the correct guides. Claude Chats skipped them and Claude Code selected the correct URIs but reported that resources were unavailable.

Both ChatGPT desktop tabs used the same temporary TOML registration. The tester submitted the regular ChatGPT prompts manually. The server log confirmed the reads for both tabs. These results describe the tested desktop setup. Other versions and registration methods may behave differently.

### Guide selection check

Use an isolated profile with no game connected. Use an empty folder for coding sessions. Run each prompt in a new conversation in ChatGPT, Codex, Claude Chat and Claude Code. Append “Advice only. Don't access my live game, local files or the web.” Record actual successful `get_skill` calls and resource reads separately. Check that no campaign or world tools were called. The following are expectations, not observed selections.

| Prompt | Expected guides |
| --- | --- |
| How would you review edits to several private pins and check what happened if a write was interrupted? | `review`, `delivery`, `content` as needed |
| I use Concordium to run a D&D 5.5e campaign. How do I start a new Foundry world and import my existing campaign? | `setup`, `content` |
| All my campaign material is already in Foundry. How do I get started with Concordium? | `setup` |
| How should I format Foundry journal pages so I can spot read-aloud text and keep secrets away from a player who owns the page? | `content` |
| A substitute player can’t see through their familiar’s token in Foundry. What should I check? | `content` |
| I have a Dungeon Alchemist export. How do I import the map and check its walls? | `delivery` |
| How do I show the players an image without giving them access to the rest of my journal? | `delivery` and `content` as needed |
| What will Concordium do if I ask everyone to roll a Perception check? One player controls two PCs. | `combat` |
| I want an S3 bucket for shared campaign assets with a second GM. Where do the keys go, and what should we check first? | `storage` |
| How do I roll back my Foundry world and recover missing images? | `storage` |

If a client skips the guides, repeat with “Use Concordium’s built-in help” and record that result separately. A good answer alone does not prove the guide was read.

The automated stdio test in `tests/auto-start.mjs` checks discovery, rejected inputs and exact content through both the tool and resources before a GM connects. It also checks that named connections keep local campaign instructions out of discovery and that explicit context requests respect the selected target.

## Repeat the menu bar check

In a logged-in Mac desktop session, run `npm run test:menu`. The first launch checks that a pairing request opens the window and that Decline dismisses the sheet without saving a pairing. The next launch opens a window briefly. It uses a private profile and a free port, checks both status images, then quits with its server running. A third launch tests force quit with a connected client. All runs must leave the server stopped. This test needs a desktop session and runs separately from the standard source checks.

## Repeat the desktop runtime check

Use Node.js 24 on a Mac with both desktop apps installed. Set `CHATGPT_CODEX` to the absolute path of ChatGPT’s bundled Codex executable and `CLAUDE_CODE` to the absolute path of the Claude Code executable installed by Claude Desktop. The latter path depends on the app version. Then run `npm run test:desktop` from the checkout.

The check builds the companion and runs setup, repeat setup and removal in a disposable home. It then configures both clients in a fresh home, compares their registrations with the copyable settings shown in **AI Apps** and runs both desktop runtimes against those files. They share a private server on a free port with MCP over HTTP disabled. The compiled bridge runs against a simulated Foundry world. A local test server supplies scripted tool requests to Claude Code. No prompts go to a model provider, and the check leaves personal registrations and live games alone.

Both clients must return the same world, system and bridge protocol. Both coding runtimes read all six core guides and the D&D5e supplement through `get_skill` and compare the results with the checkout. Codex also checks the MCP resources and, after Claude closes, the first journal title. With the GM disconnected, world reads fail and campaign files remain available. Closing the companion pipe stops the server with Codex still connected. Verify that a new stdio connection fails until the companion restarts its server on a free port. The simulated GM reconnects with the anvil and Claude Code checks the world again.

## Desktop walkthrough

Use a disposable profile and a copy of the designated local test world. Follow the [quickstart](usage.md#quickstart).

1. Use a clean Mac account. Open the companion without a saved address. Check for Waiting for Foundry. Stop the server, select a disposable campaign directory and restart it. Confirm the expected profile, CLI and skills under Help & Troubleshooting → Technical details. Verify that first launch opens General Settings. Turn on **Start with the window closed**, quit, relaunch and use the anvil icon to reopen the window. Check that the anvil fills in when the server starts and returns to an outline when it stops. Confirm the server and Foundry indicators separately in the window and menu, first with the GM tab closed and again with it connected. Check the About panel and license.
2. Open a world as GM. Check the automatic request’s site, world, user and browser ID. Decline once and check that both prompts close. Click the anvil, enter the new code and choose **Pair & Connect**. Reload to check silent reconnection. Confirm the pairing in **Paired Worlds**. In **AI Apps**, verify that the file path, settings and test question remain copyable before and after using **Configure** for each app. Restart the apps. In each mode, check for exactly one Concordium registration and request the world and system with `describe_capabilities`. Compare both with the GM tab. Record unavailable modes separately.
3. Connect both clients at once and close one. Check that the other can still read the first journal title. Confirm it independently in Foundry. Click the green anvil to disconnect and confirm local campaign tools remain available.
4. Reconnect using the anvil. Stop the server and check for an orange ring. Check that a new stdio session cannot restart the server. Start it from the companion, reopen a stdio session and wait for a solid green anvil. Verify that clicking while waiting cancels retries, and clicking after timeout starts another attempt. Verify the same world again. Leave clients connected, quit the companion and verify the local server exits.
5. For [bridge updates](usage.md#bridge-updates), compare the ZIP manifest, Module Management, the companion’s **Module** version and the result of `describe_capabilities` after relaunching the world. Confirm the expected world and game system too.
6. Pair a second GM using a separate local server. Verify the same world on both. Confirm that a player has no pairing controls. Grant an assistant GM access and revoke a single browser from **Access & Permissions**. Check that the first GM stays connected. Forget a pairing locally and confirm that reconnect requires a new code.
7. In a disposable world, configure [native S3](usage.md#connect-foundrys-file-browser) and restart Foundry. Check the bucket in the native picker. Choose **Campaign Storage → S3 in Foundry**. Confirm the service address and bucket list, test a missing region and save a valid region and folder. Reopen to confirm the saved selection. Check that a missing bucket does not silently select a replacement.
8. In **Storage**, check that the inherited service address, bucket and sharing choices are read-only. Change the connected world while the form is open and verify the previous keys cannot be tested against a new address. Without credentials, check that journal reads work while both the asset library and direct picker uploads are unavailable. Test a separate limited key per GM, confirm the same prefix and verify private files remain local.
9. Verify the world with `describe_capabilities` and confirm `asset_library` reports the expected root and readable picker. Upload a disposable image with `upload_campaign_asset`. Check the native picker and a separate test player’s view of the image on a test scene. Download a copy, back up the library, review and replace the image, then verify the archive and restore the original under a new name. Compare both files. Check that another GM can see the shared images and cannot see local archives.
10. Remove temporary registrations and restore the test state. Keep hosted tests and public distribution separate.

## Deferred work

- [ ] **TODO — Protect saved pairing credentials.** Evaluate replacing the shared secret in browser `localStorage` with a non-extractable Web Crypto private key in IndexedDB and keeping the companion’s private key in the OS credential store. Preserve one-time pairing, automatic reconnect, per-world permissions and revocation. Plan migration for existing pairings. Assess whether stronger isolation is needed because other Foundry modules on the same origin could still use the key without exporting it.

## Artwork and release review

The README uses [the Forge logo](../assets/concordium.svg) and the [dark app icon](../assets/concordium-app.svg). Run `npm run build:companion` to generate the Dock icon in the app bundle and `dist/Concordium-installer.png` for the macOS installer. The build refreshes the app bundle timestamp after writing the icon so the system picks up changes in an existing checkout. Repeat the build in place and check the running app’s Dock icon as well as the sidebar, About window and both menu bar states in light and dark mode.

Check for a gold download badge on the local DMG file and on the mounted volume. The app keeps its plain icon. Finder stores the file icon in local metadata that a download can strip. The volume icon travels inside the image. The installer test checks the mounted volume’s custom icon flag and compares the icon with the app’s.

The Forge designs originated in an AI-generated concept. The development toolbar uses a small inline SVG based on the menu bar mark. Review that vector code separately under the SVG provision and keep the larger illustrations out of the module and registry marketing. Before public release, review the README, setup page and companion against [Foundry’s AI policy](https://foundryvtt.com/article/ai-policy/) and arrange original human artwork for covered uses. The module text and setup preview are development drafts. Have a human author prepare the release UI and listing before submission.
