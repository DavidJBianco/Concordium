# macOS checkout verification

**Phase 4 passed for the tested Mac workflows.** ChatGPT desktop’s Codex mode, Claude Chat and local Claude Code all reported the same live test world and game system through `describe_capabilities`. The automated checks cover shared connections, idle shutdown and recovery in a simulated game.

| Surface | Verified from the checkout | Limits |
| --- | --- | --- |
| Native Mac companion | First launch opened General Settings. The folder picker saved a path containing spaces. A menu-only launch started the server with the window closed. Closing the window kept the server running and reopening respected a manual stop. The anvil filled when the server started, the Show Concordium action opened the window, and the outline returned on stop. | The native test inspects the status button and invokes the same window action as the menu. It does not click the menu. |
| Foundry 14.371 with D&D 5e | Local GM welcome, settings help, reconnect, world and journal reads. The player had no welcome, anvil or settings entry. The 0.4.0 ZIP passed local GM and player checks including reconnect, a crowded toolbar and saved settings. After a hosted world restart, Module Management and the live MCP connection both reported 0.4.0. | Repeat with the release package and public setup page before distribution. |
| ChatGPT desktop 26.1215.40051 | A fresh Codex thread called the checkout through a temporary TOML registration restricted to `describe_capabilities`. The result matched the live GM session. | The graphical registration form and live GM calls from the regular ChatGPT tab remain unverified. |
| Claude Desktop 19.39161.1 | The existing Chat transcript showed the disconnected and incompatible states, then a successful call after the upgrade. A fresh local Code session in an empty folder picked up the existing desktop registration and returned the same live world and system. | The mode selector offered Chats and Code. Cowork was unavailable for a separate test. |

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

### Five-guide selection check

Use an isolated profile with no game connected. Use an empty folder for coding sessions. Run each prompt in a new conversation in ChatGPT, Codex, Claude Chat and Claude Code. Append “Advice only. Don't access my live game, local files or the web.” Record actual successful `get_skill` calls and resource reads separately. Check that no campaign or world tools were called. The following are expectations, not observed selections.

| Prompt | Expected guides |
| --- | --- |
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

In a logged-in Mac desktop session, run `npm run test:menu`. A temporary app opens a window briefly. It uses a private profile and a free port, checks both status images, then stops its own server and removes the test app and profile. This test needs a desktop session and runs separately from the standard source checks.

## Repeat the desktop runtime check

Use Node.js 24 on a Mac with both desktop apps installed. Set `CHATGPT_CODEX` to the absolute path of ChatGPT’s bundled Codex executable and `CLAUDE_CODE` to the absolute path of the Claude Code executable installed by Claude Desktop. The latter path depends on the app version. Then run `npm run test:desktop` from the checkout.

The check builds the companion and runs setup, repeat setup and removal in a disposable home. It then configures both clients in a fresh home, compares their registrations with the copyable settings shown in **AI Apps** and runs both desktop runtimes against those files. They share a private server on a free port with MCP over HTTP disabled. The compiled bridge runs against a simulated Foundry world. A local test server supplies scripted tool requests to Claude Code. No prompts go to a model provider, and the check leaves personal registrations and live games alone.

Both clients must return the same world, system and bridge protocol. Both coding runtimes read all five guides through `get_skill` and compare the results with the checkout. Codex also checks the MCP resources and, after Claude closes, the first journal title. With the GM disconnected, world reads fail and campaign files remain available. Once the two-second test idle timeout stops the server, a new Claude Code session starts it over stdio on a free port. The simulated GM reconnects with the anvil and Claude Code checks the world again.

## Desktop walkthrough

Use a disposable profile and a copy of the designated local test world. Follow the [quickstart](../README.md#quickstart).

1. Use a clean Mac account. Follow setup from the module welcome link, select a disposable campaign directory, save the local origin, and start the companion. Confirm the expected profile, CLI and skills under Help & Troubleshooting → Technical details. Verify that first launch opens General Settings. Turn on **Start with the window closed**, quit, relaunch and use the anvil icon to reopen the window. Check that the anvil fills in when the server starts and returns to an outline when it stops. Confirm the server and Foundry indicators separately in the window and menu, first with the GM tab closed and again with it connected. Check the About panel and license.
2. Pair the GM browser by entering the code in **Paired Worlds**. Check the site, world, user and browser ID. In **AI Apps**, verify that the file path, settings and test question remain copyable before and after using **Configure** for each app. Restart the apps. In each mode, check for exactly one Concordium registration and request the world and system with `describe_capabilities`. Compare both with the GM tab. Record unavailable modes separately.
3. Connect both clients at once and close one. Check that the other can still read the first journal title. Confirm it independently in Foundry. Click the green anvil to disconnect and confirm local campaign tools remain available.
4. Reconnect using the anvil. Stop the server and check for an orange ring. Reopen a stdio session and wait for a solid green anvil. Verify that clicking while waiting cancels retries, and clicking after timeout starts another attempt. Verify the same world again. Close all clients, release the companion and verify idle shutdown.
5. For [bridge updates](../README.md#bridge-updates), compare the ZIP manifest, Module Management, the companion’s **Module** version and the result of `describe_capabilities` after relaunching the world. Confirm the expected world and game system too.
6. Pair a second GM using a separate local server. Verify the same world on both. Confirm that a player has no pairing controls. Grant an assistant GM access and revoke a single browser from **Access & Permissions**. Check that the first GM stays connected. Forget a pairing locally and confirm that reconnect requires a new code.
7. In a disposable world, configure [native S3](../README.md#connect-foundrys-file-browser) and restart Foundry. Check the bucket in the native picker. Choose **Campaign Storage → S3 in Foundry**. Confirm the service address and bucket list, test a missing region and save a valid region and folder. Reopen to confirm the saved selection. Check that a missing bucket does not silently select a replacement.
8. In **Storage**, check that the inherited service address, bucket and sharing choices are read-only. Change the connected world while the form is open and verify the previous keys cannot be tested against a new address. Without credentials, check that journal reads work while both the asset library and direct picker uploads are unavailable. Test a separate limited key per GM, confirm the same prefix and verify private files remain local.
9. Verify the world with `describe_capabilities` and confirm `asset_library` reports the expected root and readable picker. Upload a disposable image with `upload_campaign_asset`. Check the native picker and a separate test player’s view of the image on a test scene. Download a copy, back up the library, review and replace the image, then verify the archive and restore the original under a new name. Compare both files. Check that another GM can see the shared images and cannot see local archives.
10. Remove temporary registrations and restore the test state. Keep hosted tests and public distribution separate.

## Deferred work

- [ ] **TODO — Protect saved pairing credentials.** Evaluate replacing the shared secret in browser `localStorage` with a non-extractable Web Crypto private key in IndexedDB and keeping the companion’s private key in the OS credential store. Preserve one-time pairing, automatic reconnect, per-world permissions and revocation. Plan migration for existing pairings. Assess whether stronger isolation is needed because other Foundry modules on the same origin could still use the key without exporting it.

## Artwork and release review

The README uses [the Forge logo](../assets/concordium.svg) and the [dark app icon](../assets/concordium-app.svg). Run `npm run build:companion` to generate the Dock icon in the app bundle and `dist/Concordium-installer.png` for the macOS installer. The build refreshes the app bundle timestamp after writing the icon so the system picks up changes in an existing checkout. Repeat the build in place and check the running app’s Dock icon as well as the sidebar, About window and both menu bar states in light and dark mode.

The Forge designs originated in an AI-generated concept. The development toolbar uses a small inline SVG based on the menu bar mark. Review that vector code separately under the SVG provision and keep the larger illustrations out of the module and registry marketing. Before public release, review the README, setup page and companion against [Foundry’s AI policy](https://foundryvtt.com/article/ai-policy/) and arrange original human artwork for covered uses. The module text and setup preview are development drafts. Have a human author prepare the release UI and listing before submission.
