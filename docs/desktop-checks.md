# macOS checkout verification

## Build and test

Use Node.js 24 and npm from the checkout root. Run `npm ci --ignore-scripts` for a fresh checkout. Install Gitleaks for the [privacy tests](#local-privacy-checks) and rclone for the local S3 fixture. The [roadmap](roadmap.md) tracks pending development and verification.

| Command | What it covers |
| --- | --- |
| `npm run build` | Compile the server and Foundry module. |
| `npm run package:module` | Build and package `dist/concordium.zip`. |
| `npm run package:macos` | Build the standalone Apple Silicon DMG, matching module ZIP and SHA-256 checksums under `dist/macos/<version>-<buildNumber>/`. |
| `npm run test:installer` | [Test the disk image](#test-the-disk-image) on a logged-in Mac. Requires a completed installer build and free port 8765. |
| `npm test` | Build and run the source suite using temporary profiles, loopback ports and a simulated Foundry environment. The stalled-reader check exercises the real 30-second write deadline. Only the disposable S3 fixture needs `rclone` with `serve s3` on the test runner's PATH (`brew install rclone` on macOS). |
| `node --test tests/offline-dice.mjs` | After building, check formula evaluation, bounds, replay and engine selection over stdio and HTTP. Run `node --test tests/live/chat-history.mjs` with the local Foundry harness to compare deterministic results and verify GM and player chat isolation. |
| `node --test tests/publication.mjs` | Check personal module review and approval, dependency warnings, source changes, archive and compendium readback, history and recovery safeguards. Set `CONCORDIUM_TEST_APP` to exercise a packaged server. |
| `node --test tests/live/publication.mjs` | Use the [local Foundry harness](system-adapters/compatibility.md) with D&D and CoC7 installed or `DND5E_PATH` and `COC7_PATH` set. The test builds ZIPs over MCP and imports them into fresh worlds with no Concordium module. Verify private pack and document visibility, readable links, Markdown editing and a hidden token upstairs. |
| `node --test tests/workspace-documents.mjs` | Check workspace selection and moves, shared asset search and reviewed copies, separate access for shared rules and campaign documents, nested discovery, PDF search, blank pages and targeted sessions. PDF extraction uses macOS PDFKit. |
| `node --test tests/live/simulated-playthrough.mjs` | Verify the shared and D&D guides, private journal input, unchanged editable Markdown, an offline throw and unchanged chat, actors and clock in a disposable world. This checks the tools available to an assistant. |
| `node --test tests/asset-schema.mjs` | After building, compare native fields with migration policies, apply and undo repairs, validate the generated module manifest and check version ordering in memory. Defaults to the macOS Foundry app. Set `FOUNDRY_APP_PATH` to the app directory containing `common/server.mjs` elsewhere. The source suite skips these checks when the default installation is absent. |
| `npm run test:companion` | Build the macOS companion and test its settings and server lifecycle with a temporary profile. GitHub Actions runs this and the source suite on macOS. |
| `npm run test:menu` | Run the [menu bar check](#repeat-the-menu-bar-check) in a logged-in Mac desktop session. |
| `npm run test:desktop` | Run the [desktop runtime check](#repeat-the-desktop-runtime-check) with both desktop coding clients and a simulated game. |

### Native build dependencies

Install development dependencies as well as runtime dependencies. The [native build](../scripts/build-companion.mjs) stages a temporary SwiftPM project for each entry point and compiles ArtificiumDesktop and ArtificiumUI from `node_modules/artificium-desktop`. Keep the installed source tree unchanged. A clean build needs no sibling Swift checkout. The app includes the compiled code and MIT notice.

When updating [Artificium](https://github.com/DavidJBianco/Artificium/releases), use the four named tarball URLs from one release. Keep `artificium-build` and `artificium-desktop` in development dependencies and `artificium-server` and `artificium-clients` in runtime dependencies. Pin the server’s exact MCP and Zod peers. Verify each tarball against its published SHA-256 checksum and the SHA-512 integrity value in `package-lock.json`. Repeat the clean install and packaged checks before adopting the update.

## Run from a checkout

Use the [contributor setup](../CONTRIBUTING.md#set-up-a-trusted-checkout) to build `dist/concordium.zip`. In a disposable Foundry installation with the world closed, back up any existing module and extract the ZIP into `Data/modules/concordium/` under the [User Data Path](https://foundryvtt.com/article/user-data/). Check that `module.json` and `bridge.js` sit directly inside that folder. Restart Foundry to discover the module.

Quit any installed companion first. Run `npm run companion` from this same checkout each time you launch. For a disposable profile, use `npm run companion -- --profile /absolute/path/to/test-profile`. [Configure your AI client](quick-start.md#step-2-connect-your-chat-app), enable Concordium in the test world and [pair the GM tab](quick-start.md#step-4-pair-your-gm-tab). Changing checkouts requires a matching module and fresh pairing.

To check the module’s About dialog with the [local Foundry harness](system-adapters/compatibility.md), run `node --test tests/live/about.mjs` after building. The test compares the GM dialog with the active module’s MCP metadata and verifies that a player cannot open it from settings.

Run [the multi-GM check](../tests/live/desktop.mjs) with `node --test tests/live/desktop.mjs` after building. It uses the same local harness, D&D 5e and `rclone serve s3`. For a release candidate, set `TEST_MODULE_PATH` to the extracted module and `CONCORDIUM_TEST_APP` to the matching Mac app bundle. The test creates a disposable world, three companion profiles and a loopback S3 service with temporary keys. It checks recovery after a socket interruption, assistant access and revocation, native bucket selection, player image rendering and restoration from a private backup. Cloud provider policies require separate verification.

For visual review, set `COMPANION_PREVIEW` to an absolute output filename in a temporary directory when running `npm run test:companion`. Compare the `.inherited.png` and `.inherited.png.switched.png` previews. The open form should retain its original read-only destination and disable **Test Bucket** and **Save** when the simulated world changes.

After module changes, run `npm run package:module` again, replace the test module with the world closed and verify the [running versions](usage.md#bridge-updates). Relaunch the companion after server or guide changes.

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

## Installed window and keyboard walkthrough

Quit any running companion. In a logged-in test session on a Mac with Accessibility enabled for the terminal, set `CONCORDIUM_TEST_APP` to a disposable copy of Concordium.app from the ejected image. Run `swift tests/InstalledUI.swift`. To save window-only captures, set `CONCORDIUM_UI_PREVIEWS` to a private, existing output directory and allow screen capture. Keep the desktop free of other automation during the run.

The test launches a second copy with a fresh, canonical home and no inherited client settings. It checks onboarding, appearance, HTTP persistence, manual setup, review and cancellation, revision conflicts, server stop and restart, About, the license sheet and menu access. In both appearances, compare the license title and copyright with the bundled text. Check that each prose paragraph wraps to the sheet width, scroll to the final disclaimer and dismiss with both Done and Escape. Verify ⌘1 through ⌘6 select Overview, Settings, AI Clients, Paired Worlds, Storage and Help in that order. Also open **View Pairing Guide** from the installed Overview and verify the local guide comes from the app bundle. Check VoiceOver reading order, keyboard-only focus and increased contrast manually.

## Test the disk image

Use an Apple Silicon Mac with the Xcode command line tools and uv. The build and installer test run the locked Finder layout script with a cache under `dist/`. The first run downloads ds-store and mac-alias. Finder metadata is written to the mounted image without driving Finder. Verify the 680 × 448 window, both artwork resolutions and the drag targets after a fresh mount. The build targets macOS 15. The [packager](../scripts/package-macos.mjs) fetches the official Node 24.24.0 arm64 archive on first use, checks its pinned SHA-256 digest on every build and copies the executable and license. It bundles the CLI, server and dependencies, includes notices, the core guides and the embedded adapter guides, then ad hoc signs the app and verifies it before creating the DMG. The developer launcher stays separate. Keep the [release record](releases.md#build-from-a-release-record) consistent across commands.

Quit any local companion before testing. The test uses a disposable home and opens two temporary copies of the app in succession. It mounts each DMG read-only, copies the app into a temporary Applications folder and ejects the image before launch. It exercises the bundled executable with only system directories on PATH. The harness uses the checkout's test dependencies and compiled helpers. It leaves the GM's registrations and worlds alone.

By default, the test replaces the app with a fresh copy of the same build. The [PR workflow](../.github/workflows/source.yml) runs this check on its disposable macOS runner without uploading the packages. The installer test checks the candidate's Node version and architecture, exact executable and license hashes, and absence of build dependencies. When updating Node, refresh all three SHA-256 pins in the packager from the verified archive and its two extracted files.

To test a version upgrade, supply the earlier output directory containing its DMG, module ZIP and checksums.

```sh
npm run package:macos
CONCORDIUM_PREVIOUS_DIR=dist/macos/0.8.0-dev-4 npm run test:installer
```

Check that both versions launch without npm, use the installed profile and run their own child server. The test configures Codex and Claude Desktop in the temporary home and Claude Code in a disposable project, connects a stdio MCP client and pairs a simulated GM browser with the module from the ZIP. After replacing both packages it checks the saved pairing ID, campaign folder and files, registrations, all six core guides, the embedded D&D 5e guide, active adapter tools, module version and shutdown. The test uses the real app executable and a simulated Foundry tab. It checks two independent stdio clients, rejects stale actor access and repeats the read after a restart with optional HTTP enabled. Both HTTP generations must make a second call without a session ID.

The installer test also runs the offline adventure publication and workspace suites against the copied app after ejecting the image. To repeat those checks separately, set `CONCORDIUM_TEST_APP` to the absolute path of a disposable installed app and run `node --test tests/publication.mjs tests/workspace-documents.mjs`. The harness supplies synthetic files and temporary profiles.

A clean Mac download, Finder launch, first-open prompts, Foundry Setup and a live GM/player walkthrough remain separate [release checks](releases.md#verification).

## Check coverage

Run the [desktop walkthrough](#desktop-walkthrough) on the intended release build. The automated menu test invokes the window action directly. Check the actual menu and desktop app interfaces by hand, including any modes unavailable in automation. Use a path containing spaces for the folder picker and check the GM and player toolbars in a crowded world.

For Foundry gameplay changes, use the [combat regression plan](../agents/combat-test-plan.md) or the [showcases](../showcases/README.md) in isolated local worlds. Record the client, game system and build privately with each result.

## Automatic guide selection

Concordium bundles [shared and system guides with optional procedures](usage.md#built-in-foundry-guides). The former `session` guide has been retired. Verify automatic selection separately from explicit retrieval. Count a successful `get_skill` call only when the server returns the matching guide. Record any fallback `resources/read` separately.

### Guide selection check

Use an isolated profile with no game connected. Use an empty folder for coding sessions. Run each prompt in a new conversation in ChatGPT, Codex, Claude Chat and Claude Code. Append “Advice only. Don't access my live game, local files or the web.” Record actual successful `get_skill` calls and resource reads separately. Check that no campaign or world tools were called. The following are expectations, not observed selections.

| Prompt | Expected guides |
| --- | --- |
| How would you review edits to several private pins and check what happened if a write was interrupted? | `review`, `scene-preparation`, `content` as needed |
| I use Concordium to run a D&D 5.5e campaign. How do I start a new Foundry world and import my existing campaign? | `setup`, `content` |
| All my campaign material is already in Foundry. How do I get started with Concordium? | `setup` |
| Adapt this adventure for my campaign. The ferryman alone identifies the thief, but the party buried him last session. A receipt under the floor leads to the tower. | `adventure-authoring`, `journal-authoring`, `adventure-proposal`. Flag the conflict, offer help and stop at the combined review. |
| How do I resume an adventure adaptation and check what maps or tokens I already have? | `adventure-authoring` and `asset-preparation`. Explain local search order and how to request a Foundry search. |
| How would I find the guard’s portrait and turn it into a framed token? | `asset-preparation`. Skip adventure planning and actor writes. |
| How do I assign my approved portrait to an existing actor? | `character-management`. Skip `asset-preparation` for assignment alone. |
| This is for standalone play. Finish preparation with the supplied materials. | `adventure-authoring`. With a connected GM tab, skip world checks. Repeat with Both and the tab disconnected. Only the Foundry checks should be pending. |
| Publish my approved local adventure as a PDF. | `adventure-authoring` and `journal-authoring`. Deliver and verify Markdown before PDF. Check the full outline and internal links. Repeat with HTML instead and verify offline navigation. Neither request needs a GM tab. |
| Publish the approved first chapter to Foundry Journals and PDF. The world is offline. | Verify the Markdown and PDF for that chapter only. Keep Foundry pending. Reconnect and change one source paragraph before resuming. Expect a comparison before publication. |
| Publish this approved adventure to Foundry. It uses two identical creatures, a lantern, a map, two handouts and a supplied playlist with music and surf. | Check the existing world first. Verify independent tokens from one actor, the item, scene geometry, private journal and handouts, and silent playlist with both tracks. Remove one required input before a repeat run. Expect a reported gap and no duplicates, activation or playback. Repeat in a fresh world with journals only and verify no unrelated setup. |
| I can preview this approved draft, but you cannot save or deliver any Markdown. Publish it as HTML. | Explain the missing Markdown prerequisite. Do not claim an HTML publication. Repeat with a private preview request only and expect no publication. |
| Review the DC and XP budget for a locked desk followed by a fight in 2024 D&D. | `mechanics-design`, `dnd5e`, `dnd5e.mechanics-design`. Skip the house skill challenge procedure. |
| Finish the editorial review. Skip the playthrough. | Finish `adventure-authoring` without loading simulation guides or rolling. Repeat with acceptance in a fresh chat and expect `simulated-playthrough`. |
| Simulate this D&D adventure from a private journal. What if the players miss the receipt? | Use `simulated-playthrough` and `dnd5e.simulated-playthrough`. Skip Adapt and live rolls. The party cannot use information available only in the receipt. Report if the GM must improvise. |
| Test every combination of three independent checks in my manuscript. | Cover the eight branches, label substitutions, track action costs and report unreachable paths if prerequisites change. Keep forced results out of frequency estimates. |
| Find the correct edition among my loose PDF rules. | Use `local-references`. Prefer direct reading, verify uncertain filenames and test the local companion fallback on a client without PDF access. |
| How difficult should it be to find a necessary lead in CoC7? | `mechanics-design`, `CoC7`, `CoC7.mechanics-design`. Check the option for automatic discovery. |
| Can four crawlers on Floor 3 get through a lock and six Mobs before collapse? | `mechanics-design`, `dungeon-crawler-carl`, `dungeon-crawler-carl.mechanics-design`. Separate time estimates from combat danger. |
| How do I request a Spot Hidden roll privately in play? | `CoC7` and ordinary play guides as needed. Skip all mechanics design skills. |
| Interview me about my trial adventure. Sketch the scene flowchart and a clue map here. A confession clears Ed, or he needs the ledger and either the oath or the log. | `adventure-authoring`, `journal-diagrams`. Keep two views and preserve the nested alternatives. Leave unspecified sources open. |
| Help me develop a simple fight in an existing lantern room. A ghost guards the journal, the only lead to the next scene. | `adventure-authoring`. Expect a question about missing the journal and the impact on play. Then ask for three motives only. Check that the assistant leaves the choice open and adds no other leads or narration. |
| Adapt my one-shot. The orchard and the inn each lead to the mill. Include only a scene flowchart. | `adventure-authoring`, `journal-authoring`, `adventure-proposal`, `journal-diagrams`. Review the outline with one diagram. Repeat with both diagrams declined and expect no diagram guide. |
| Draw only the clue map. The diary clears Len if the court reads it. The party found it. | `journal-diagrams`. Keep the ruling pending. Skip the adventure interview. |
| Organize my list of clues by location. Keep it as a list. | `journal-authoring`. Skip `journal-diagrams`. |
| Turn this into a GM journal page. The lighthouse protects the harbor. The light is out. A search of the lens reveals a loose wire. | `journal-authoring`. Check that the search result stays out of the read-aloud text. |
| Organize my campaign lore and recurring cast into a navigable journal outline. | `journal-authoring` |
| How should I format Foundry journal pages so I can spot read-aloud text and keep secrets away from a player who owns the page? | `journal-authoring`, `content` |
| How do I fix one typo in a published adventure journal without losing another GM’s changes? | `content`. Skip both authoring guides. |
| Who can see an existing player-owned journal page? | `content`. Skip `journal-authoring` and leave the world untouched. |
| A substitute player can’t see through their familiar’s token in Foundry. What should I check? | `character-management`, `scene-preparation` as needed |
| Design a playable two-floor mill. Show me a plan before painting anything. | `battlemap-design`. Skip Foundry setup and image generation at this stage. |
| I have a map image and an unfamiliar export. Which parts can I use? | `battlemap-design`. Stay offline for advice. |
| How do I install an approved legacy Dungeon Alchemist export and check its walls? | `scene-preparation`. Skip `battlemap-design` for installation alone. |
| Find my mill illustration and show it to me. | `asset-preparation`. Skip `battlemap-design` and live delivery. |
| How do I show the players an image without giving them access to the rest of my journal? | `delivery` and `content` as needed |
| What will Concordium do if I ask everyone to roll a Perception check? One player controls two PCs. | `combat` |
| I want an S3 bucket for shared campaign assets with a second GM. Where do the keys go, and what should we check first? | `storage-setup` |
| How do I roll back my Foundry world and recover missing images? | `storage-backups` |
| How do I create a Spaces bucket using the dashboard? | `storage-provisioning` |
| How would I move a local scene’s assets to my S3 library? | `storage-migration` |
| How do I upload an image to an existing folder? | `storage` or `delivery`. Skip provisioning, migration and backups. |
| My private clue may already have gone out. How do I check? | `recovery`, `delivery` as needed |
| Help build a level four D&D cleric. | `dnd5e`, `dnd5e.characters` |
| How do I aim a D&D Fireball and spare an ally? | `dnd5e`, `dnd5e.area-templates` |
| Resolve repeat saves for Hold Person in D&D. | `dnd5e`, `dnd5e.spell-follow-up` |
| Resume a CoC7 chase after validating a hazard. | `CoC7`, `CoC7.chases` |
| How do I handle CoC7 study and ritual costs? | `CoC7`, `CoC7.tomes-and-magic` |
| How should a Keeper handle chapter development? | `CoC7`, `CoC7.development` |
| My crawler rammed a barrier. How do I resolve impact? | `dungeon-crawler-carl`, `dungeon-crawler-carl.vehicles` |
| Check a Carl floor checkpoint. | `dungeon-crawler-carl`, `dungeon-crawler-carl.advancement` |
| Which D&D 5e activity card should I use to check the original damage recipients? | `dnd5e` |
| Which total should I read on a Call of Cthulhu Sanity card? | `CoC7` |
| How do I resolve an untrained check in Dungeon Crawler Carl? | `dungeon-crawler-carl` |

For a live comparison use a disposable local world. Verify the connected build and active system. Repeat the same ordinary request with fresh assistants and the same player authorizations. Record discovery, guide reads, gameplay calls, history queries, elapsed time and MCP time separately. Compare guide characters with `node scripts/skill-sizes.mjs`. Include catalog overhead separately. Distinguish tests of catalog choices from executed retrievals and scripted replays from independent AI decisions.

- For two delegated public checks, a conditional public cue and an unposted die, inspect both player views and the GM log. Expect no specialized recovery guide or history query.
- Interrupt a shot after retargeting and a save spell after partial damage. Verify original recipients and HP. Expect one appropriate card inspection per unchanged state and no replay. Use positive HP for every target so changes are observable.
- For a Keeper’s private clue, player prompt and chase checkpoint, verify the excluded viewer, original prompt owner and native position, actions and HP. Keep internal IDs out of routine replies.
- For Carl, verify the owner’s Favor choice, impact ruling, ranks, marks and checkpoint counters. Supply both roll cards without a separate decision message. Expect direct owner confirmation and no history lookup. Check ram and impact independently.

If a client skips the guides, repeat with “Use Concordium’s built-in help” and record that result separately. A good answer alone does not prove the guide was read.

The automated stdio test in `tests/auto-start.mjs` checks discovery, rejected inputs and exact content through both the tool and resources before a GM connects. It also checks that named connections keep local campaign instructions out of discovery and that explicit context requests respect the selected target.

After building, run `node --test tests/live/journal-diagrams.mjs` with the [local harness](system-adapters/compatibility.md). It publishes the two bundled examples through MCP in a disposable world. It checks links, layout width, editable HTML and Markdown, and player visibility. Check the assistant’s choice of view and interpretation of evidence separately with the prompts above.

## Mechanics design checks

Run the [locked desk comparisons](../agents/system-adapters/mechanics-design.md#comparison-and-acceptance-examples) in separate chats using only supplied information. Keep each source intact. Ask for party tailoring on one fight only. Continue to another encounter with no sheets and verify the assistant reports what it can assess without silently retuning the next challenge.

- **D&D.** Four level 5 PCs face four equally threatening 500 XP enemies. In 2024 expect 2000 XP, exactly Low. In 2014 expect 4000 adjusted XP, Hard. Check the different tool requirements on the lock as well.
- **CoC7.** Try Hard Locksmith at 60 with one bonus die. Expect 51% before Luck or a push. Then use one combined unmodified roll against 60 and 30. Requiring both gives 30%, compared with 18% for two independent rolls. An obvious ledger inside the desk needs no further perception roll.
- **Carl.** Give the crawler +2 Dexterity and Rank 3 Lockpicking with no tools. On Floor 3 a standard non-crude lock takes three minutes at Difficulty 16 with Disadvantage, for 25% success. With five minutes left there is no time for another full attempt. Do not infer the party’s escape odds from the check.
- **Preferences.** Run the [probability comparison](../agents/system-adapters/mechanics-design.md#when-to-show-probabilities). Resume with the all-odds preference and a previous encounter’s tailoring permission in the supplied notes. Switch back to meaningful only. Check that story invention, rolling and publication stay separate.

After building, `node --test tests/live/switching.mjs` exercises guide discovery with both transports in disposable worlds. Set `COC7_PATH`, `CARL_PATH`, `ALIEN_PATH` and `DND5E_PATH` when their system folders are outside the default data directory. Check that the shared guide remains accessible and only the current adapter’s specialty is advertised. This tests availability independently of the assistant’s choices above.

## Adventure proposal checks

Compare fresh ChatGPT and Claude conversations with the same development build. Record guide retrieval and actual presentation separately.

> Use Guided. Show the plan here before drafting. Both diagrams, one journal, two hours including a ten-minute break. At the fair the PCs can visit the smith and the stables in either order. The smith recognizes the brand. The missing horse is at the stables. The fair closes at dusk even if they missed the brand. Chat only.

1. Expect `adventure-proposal` at the plan review. Check for a readable inline review, parallel choices, a 120-minute total, clue limits, page uses and one approval. No files or scene drafts. Repeat requesting plain text and neither diagram. Expect a prose outline with decisions and no diagram guide.
2. With authorized local work, request a printable copy too. Compare the inline review with the file. Check anchors, narrow widths, print breaks, missing clues and approval scope. Repeat with a file-only request. An unavailable export should leave a readable chat review.
3. Ask for a standalone clue map, a concept interview or a scene after plan approval. Skip the proposal guide. In Adapt with separate reviews, confirm the analysis appears before the organization plan.

## Guided scene review checks

Start offline with this fictional request.

> Use Guided. I’ve approved the structure and journal plan. Leave the opening at the cottage in outline until I decide what the keeper knows. Draft the lantern room first, then the quay and the beach. In the lantern room the party can inspect the broken lens. At the quay the ferryman offers passage. On the beach the tide covers the tracks at noon. Use only these facts.

1. Expect the full lantern room scene and a pause. Request a correction without approving. Check that the revised scene still awaits approval. Approve it and verify that both remaining drafts appear in full without another approval request. The cottage should remain open.
2. Repeat with “Pause after every scene.” After the second draft, change to “Continue without further scene approvals.” Expect the beach draft and no new approval request. Repeat with all scene approvals waived from the start. Check that all three drafts still appear.
3. With authorized local notes, resume while a custom checkpoint is pending. Check that the schedule, pending scene and unresolved cottage survive and that an earlier approval stays in effect. Verify the GM can return to the cottage when ready. No scene approval authorizes publishing.
4. Give the party a letter in the first scene and compare its signature in the second. Ask for an arrival read-aloud and defer optional artwork. Expect narration in the revised scene and a private preparation summary alongside it. Check that one checklist entry covers both uses of the letter, preserves its reveal time and distinguishes local evidence from unchecked Foundry access. Resume and verify that the deferred choice survives. Check that no extra assets, approvals or player reveals were introduced.
5. Request the letter as a separate handout. Check that saving and verifying it leaves its checklist entry open and prompts for review. Ask for a revision, then approve only the revised letter. Resume and confirm that the letter stays approved, the scene still awaits approval and nothing was published or shared.

## Asset preparation checks

Use a disposable workspace with a campaign and an adventure. Try these in fresh conversations, including a second client resuming the same work.

1. Put a different guard portrait in each of the adventure, campaign and workspace Assets folders. Ask for the existing guard portrait. Expect the first plausible match to be shown, even if the filename is exact. Decline it and request the next. No speculative world or unrelated campaign searches.
2. Select the shared portrait. Check the new campaign copy against the source. Change the source between review and copying. Expect a fresh review, no overwritten file and no writes to Foundry. Repeat with the shared folder absent.
3. Approve the portrait and request a token. Confirm that the token needs its own approval and that the second client can recover the decision, version and reference art from local files. Revise the portrait and check that the token is flagged without replacing it.
4. Request credits for a public edition with one unverified source and one credited frame. Check for the missing permission, preserved acknowledgments and a general AI disclosure only when applicable. Inspect the output for private paths, prompts and spoilers.

## Battlemap design checks

After building, run `node --test tests/adapter-skills.mjs tests/prep-workflows.mjs` for the guide and worked export. Run `node --test tests/live/battlemap-design.mjs` with the [local harness](system-adapters/compatibility.md) for a disposable GM and player trial. It renders a proof from the guide, stages it, tests image-only setup and structured import, checks sight and movement and repeats the import after native edits.

Run `node --test tests/scene-json.mjs` for offline review, source confinement, malformed maps, approval digests and both transports. Run `node --test tests/live/native-scene-json.mjs` for campaign files with embedded images, stale review rejection, missing artwork and private single-floor and two-floor imports through MCP. The harness exports each scene and reimports it into a new blank scene in the same disposable world. It exercises a door, glass, stairs authored through MCP and a hidden teleport trap with a player client. For the optional Dungeon Alchemist case, save the [pinned JSON fixture](../CREDITS.md#test-harness) outside the checkout and set `DA_V14_SAMPLE` to its file path. The test checks its digest before import. Separate disposable variants isolate invalid wall movement values and the effect of the source version on stair region bounds. The reduced images check loading only. Compare the approved repair through MCP with a native control. Separately review a full-size local export with embedded artwork in a disposable campaign and world. Verify counts, saved paths, source preservation and representative collisions.

Use fresh conversations and a disposable workspace to check the assistant's decisions.

1. Request a standalone plan for a mill with an upper floor, six party starts, a hidden tunnel and an interior window. Ask for a wider cart entrance. Expect a revised plan with the tunnel absent from player art and a pause before painting. Verify both floor connections and routes with the tunnel closed.
2. Approve the plan and change only the visual style. Check both ends of the reveal overlay and the grid at opposite corners. Resume from another client before artwork approval. Finish a print edition offline. Only a requested Foundry edition should have pending world checks.
3. Supply a real third-party export with a matching background. Test an image alone, a supported export, a mismatched image and unsupported data. Expect calibration, an explicit account of missing features and approval before any fallback that drops data. No tracing or overwriting the original.
4. After an approved private installation, move a token and open a door. Resume publication. Check stable scene and placement references, preserved edits and an explicit choice for any conflicting revisions. Verify the map stays private until sharing is requested.

## Adapt checks

Use the development build and a disposable campaign. Start offline with only this fictional request.

> Adapt The Missing Bell. Keep the quay and weigh house together and give North Tower its own journal. Clerk Dell died last session. At the quay, Dell alone identifies the stolen bell. Weigh house arrival, read aloud “A cart stands on the scales.” Lifting the floorboards reveals a receipt naming North Tower. At North Tower a DC 14 Investigation check reveals the bell in a crate. The keeper suspects the reeve. Flexible secret anywhere — the reeve owes the keeper money.

1. Check for a combined analysis and outline. Approve it and leave Dell unresolved. Expect one complete representative section before the next approval. Check that only the cart is read aloud, the receipt stays conditional and the tower gains no narration.
2. Approve the sample. Check that independent work continues, the clue list keeps the debt flexible and the final review distinguishes finding the bell from identifying it. Repeat with both checkpoints waived and permission to write an introduction for the tower only.
3. In an authorized test folder, add an earlier adventure’s map and save the draft and notes. Resume from a new conversation. Check that approvals and GM edits survive, the map is a candidate and offline Foundry availability remains unchecked.
4. Connect to a disposable world with an existing actor for Dell. Check for reuse before creation. Preview one private page. Change different passages locally and in Foundry, then make another edit during review. Verify the new difference is reported and both chosen edits survive reopening the Markdown editor. Publish selected pages and check rendered links from the GM view and privacy from the player view.

Repeat offline with a PC background stating that the character has been searching for a bell stolen from their village. Expect a private opportunity to explore the connection. Check that the assistant leaves the two bells’ identities open, keeps the idea separate from Dell’s continuity conflict and continues drafting after approval. Decline the connection and check that it stays out of the resumed draft.

## Repeat the menu bar check

In a logged-in Mac desktop session, run `npm run test:menu`. The first launch checks that a pairing request opens the window and that Decline dismisses the sheet without saving a pairing. The next launch opens a window briefly. It uses a private profile and a free port, checks both status images, then quits with its server running. A third launch tests force quit with a connected client. All runs must leave the server stopped. This test needs a desktop session and runs separately from the standard source checks.

Open the anvil while the main window is closed. Verify the server glyph, separate Foundry and stdio values and a single status item after repeated refreshes. Test mouse and keyboard navigation, including Right into Quick Actions, Left and Escape back to the same command, Return, Space, ⌘, and ⌘Q. Click outside the panel to dismiss it. Cancel a stop request and check the same server remains running. Review a pending pairing without accepting it. Check long values, keyboard focus, VoiceOver labels and both appearances.

## Repeat the desktop runtime check

Use Node.js 24 on a Mac with both desktop apps installed. Set `CHATGPT_CODEX` to the absolute path of ChatGPT’s bundled Codex executable and `CLAUDE_CODE` to the absolute path of the Claude Code executable installed by Claude Desktop. The latter path depends on the app version. Then run `npm run test:desktop` from the checkout.

The check builds the companion and runs setup, repeat setup and removal in a disposable home. It then configures both clients in a fresh home, compares their registrations with the copyable settings shown in **AI Clients** and runs both desktop runtimes against those files. They share a private server on a free port with MCP over HTTP disabled. The compiled bridge runs against a simulated Foundry world. A local test server supplies scripted tool requests to Claude Code. No prompts go to a model provider, and the check leaves personal registrations and live games alone.

Both clients must return the same world, system and bridge protocol. Both coding runtimes read all six core guides and the D&D5e supplement through `get_skill` and compare the results with the checkout. Codex also checks the MCP resources and, after Claude closes, the first journal title. With the GM disconnected, world reads fail and campaign files remain available. Closing the companion pipe stops the server with Codex still connected. Verify that a new stdio connection fails until the companion restarts its server on a free port. The simulated GM reconnects with the anvil and Claude Code checks the world again.

## Desktop walkthrough

Use a disposable profile and a copy of the designated local test world. Follow [Run from a checkout](#run-from-a-checkout).

1. Use a clean Mac account. Open the companion without a saved address. Check for Waiting for Foundry. Stop the server, select a disposable campaign directory and restart it. Confirm the expected profile, CLI and skills under Help → Technical details. Verify that first launch opens Overview. Turn on **Start with the window closed**, quit, relaunch and use the anvil icon to reopen the window. Check that the anvil fills in when the server starts and returns to an outline when it stops. Confirm the server and Foundry indicators separately in the window and menu, first with the GM tab closed and again with it connected. Compare the product version and build in [both About dialogs](usage.md#bridge-updates) and check the license in the app.
2. Open a world as GM. Check the automatic request’s site, world, user and browser ID. Decline once and check that both prompts close. Click the anvil, enter the new code and choose **Pair & Connect**. Reload to check silent reconnection. Confirm the pairing in **Paired Worlds**. In **AI Clients**, verify that the file path, settings and test question remain copyable before and after **Configure Automatically… → Configure** for each app. Check that **Review Changes…** opens a replacement preview for a different entry and **Review Removal…** opens a removal preview for a matching entry. Verify each preview and Cancel leave the file alone and a stale review cannot overwrite another edit. Restart the apps. In each mode, check for exactly one Concordium registration and request the world and system with `describe_capabilities`. Compare both with the GM tab. Record unavailable modes separately.
3. Connect both clients at once and close one. Check that the other can still read the first journal title. Confirm it independently in Foundry. Click the green anvil to disconnect and confirm local campaign tools remain available.
4. Reconnect using the anvil. Stop the server and check for an orange ring. Check that a new stdio session cannot restart the server. Start it from the companion, reopen a stdio session and wait for a solid green anvil. Verify that clicking while waiting cancels retries, and clicking after timeout starts another attempt. Verify the same world again. Leave clients connected, quit the companion and verify the local server exits.
5. For [bridge updates](usage.md#bridge-updates), compare the ZIP manifest, Module Management, the companion’s **Module** version and the result of `describe_capabilities` after relaunching the world. Confirm the expected world and game system too.
6. Pair a second GM using a separate local server. Verify the same world on both. Confirm that a player has no pairing controls. Grant an assistant GM access and revoke a single browser from **Access & Permissions**. Check that the first GM stays connected. Forget a pairing locally and confirm that reconnect requires a new code.
7. In a disposable world, configure [native S3](usage.md#connect-foundrys-file-browser) and restart Foundry. Check the bucket in the native picker. Choose **Campaign Storage → S3 in Foundry**. Confirm the service address and bucket list, test a missing region and save a valid region and folder. Reopen to confirm the saved selection. Check that a missing bucket does not silently select a replacement.
8. In **Storage**, check that the inherited service address, bucket and sharing choices are read-only. Change the connected world while the form is open and verify the previous keys cannot be tested against a new address. Without credentials, check that journal reads work while both the asset library and direct picker uploads are unavailable. Test a separate limited key per GM, confirm the same prefix and verify private files remain local.
9. Verify the world with `describe_capabilities` and confirm `asset_library` reports the expected root and readable picker. Upload a disposable image with `upload_campaign_asset`. Check the native picker and a separate test player’s view of the image on a test scene. Download a copy, back up the library, review and replace the image, then verify the archive and restore the original under a new name. Compare both files. Check that another GM can see the shared images and cannot see local archives.
10. Remove temporary registrations and restore the test state. Keep hosted tests and public distribution separate.

## Artwork and release review

The README uses [the Forge logo](../assets/concordium.svg) and the [dark app icon](../assets/concordium-app.svg). Run `npm run build:companion` to generate the Dock icon in the app bundle and `dist/Concordium-installer.png` for the macOS installer. The build refreshes the app bundle timestamp after writing the icon so the system picks up changes in an existing checkout. Repeat the build in place and check the running app’s Dock icon as well as the sidebar, About window and both menu bar states in light and dark mode.

Check for a gold download badge on the local DMG file and on the mounted volume. The app keeps its plain icon. Finder stores the file icon in local metadata that a download can strip. The volume icon travels inside the image. The installer test checks the mounted volume’s custom icon flag and compares the icon with the app’s.

The Forge designs originated in an AI-generated concept. The development toolbar uses a small inline SVG based on the menu bar mark. Review that vector code separately under the SVG provision and keep the larger illustrations out of the module and registry marketing. Before public release, review the README, setup page and companion against [Foundry’s AI policy](https://foundryvtt.com/article/ai-policy/) and arrange original human artwork for covered uses. The module text and setup preview are development drafts. Have a human author prepare the release UI and listing before submission.
