# macOS checkout verification

Use a disposable profile and a copy of the designated local test world. Keep the real client registrations and campaign folders separate. The [quickstart](../README.md#quickstart) describes the setup.

| Surface | Verified from the checkout | Still to check before installers |
| --- | --- | --- |
| Native Mac companion | First launch opened General Settings. The Mac folder picker saved a folder with spaces in its name. The test app relaunched with the menu-only preference set. Native tests cover appearance, About, server start, release, idle countdown, stop and restart. | Reopen from the anvil and watch it change as the server starts and stops. The test Mac’s window automation could not reach the menu-only app. |
| Foundry 14.371 with D&D 5e | Local GM welcome, settings help, reconnect, world and journal reads. The player had no welcome, plug or settings entry. A hosted test world also connected over MCP after upgrading the bridge from 0.2.1 to 0.3.0. | Repeat from the public package and release setup page. |
| ChatGPT desktop | The bundled Codex app server read the companion’s TOML, checked the world, read the checkout’s session skill as an MCP resource and read a journal title after Claude disconnected. | Register from the GUI and check each intended chat mode. |
| Claude Desktop | The bundled Claude Code runtime connected using the companion’s JSON and discovered `describe_capabilities` while Codex shared the GM session. | Check automatic import and tool calls in the Code tab, Chat and Cowork separately. |

## Repeat the desktop runtime check

Use Node.js 24 on a Mac with both desktop apps installed. Set `CHATGPT_CODEX` to the absolute path of ChatGPT’s bundled Codex executable and `CLAUDE_CODE` to the absolute path of the Claude Code executable installed by Claude Desktop. The latter path depends on the app version. Then run `npm run test:desktop` from the checkout.

The check builds the companion, runs the native suite and loads the exact settings shown in **AI Apps** into disposable client homes. Both runtimes share a private server on a free port with HTTP disabled. The compiled bridge runs against a simulated Foundry world. The test closes Claude Code, reads the journal through Codex, disconnects the GM, checks local campaign access and waits for the two-second test idle timeout. It does not submit prompts, edit personal registrations or require a live game.

The runtime check uses the Codex app-server protocol and Claude Code’s streaming control interface. It verifies explicit registration and tool discovery. The walkthrough below covers the desktop apps’ automatic setup and individual chat modes.

## Desktop walkthrough

1. Use a clean Mac account. Follow setup from the module welcome link, select a disposable campaign directory, save the local origin, and start the companion. Confirm the expected profile, CLI and skills under Help & Troubleshooting → Technical details. Verify that first launch opens General Settings. Turn on Start in the menu bar, quit, relaunch and use the anvil icon to reopen the window. Check that the anvil fills in when the server starts and returns to an outline when it stops. Check the About panel and license.
2. Add one entry to each desktop app. Restart the apps. In each mode, check for exactly one Concordium registration and request the world and system with `describe_capabilities`. Compare both with the GM tab. Record unavailable modes separately.
3. Connect both clients at once and close one. Check that the other can still read the first journal title. Confirm it independently in Foundry. Disconnect the plug and confirm local campaign tools remain available.
4. Stop the server and verify the connection help in the GM tab. Reopen a stdio session and reconnect the plug. Verify the same world again. Close all clients, release the companion and verify idle shutdown.
5. Remove temporary registrations and restore the test state. Keep hosted tests and public distribution separate.

## Artwork and release review

The README uses [the Forge logo](../assets/concordium.svg) and the [dark app icon](../assets/concordium-app.svg). Run `npm run build:companion` to generate the Dock icon in the app bundle and `dist/Concordium-installer.png` for the macOS installer. Check the sidebar, About window and both menu bar states in light and dark mode.

The Forge designs originated in an AI-generated concept. Keep them out of the Foundry module and registry marketing. Before public release, review the README, setup page and companion against [Foundry’s AI policy](https://foundryvtt.com/article/ai-policy/) and arrange original human artwork for covered uses. The module text and setup preview are development drafts. Have a human author prepare the release UI and listing before submission.
