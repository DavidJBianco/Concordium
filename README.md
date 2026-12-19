<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/concordium-app.svg">
    <img src="assets/concordium.svg" alt="" width="64" height="64" align="center">
  </picture>
  Concordium
</h1>

Concordium connects an AI client to your open Foundry VTT v14 GM tab. The native MCP server runs on the computer where you open the game, even when Foundry is hosted elsewhere. Connected clients can act with your GM permissions. Only connect clients you trust.

## Quickstart

This development checkout targets macOS with Node.js 24 and npm. Windows and Linux support is planned. If you used an earlier installation, [recover your private backups](docs/recover-backups.md) before removing it. Stop the previous service to free port 8765.

### 1. Build from the repository root

```sh
npm ci
npm run package:module
```

### 2. Install the module where Foundry runs

Unzip `dist/concordium.zip` into a folder named `concordium` under `Data/modules` in the [Foundry User Data Path](https://foundryvtt.com/article/user-data/). Check that `Data/modules/concordium/module.json` and `bridge.js` are side by side. For a hosted game, upload that folder using SFTP or the host’s file manager. This development build requires manual installation on a host that allows file access. For an existing installation, follow [Bridge updates](#bridge-updates) before replacing files.

### 3. Start the companion and connect an AI client

From the checkout that produced the module, run the following with the Xcode command line tools installed.

```sh
npm run companion
```

This builds and launches a development app. Use this command each time you launch it so the app receives the matching Node executable, CLI and profile. For a disposable profile, run `npm run companion -- --profile /absolute/path/to/test-profile`. The desktop app uses the same CLI as stdio. No installer is needed.

The first launch opens **General Settings**. Turn on **Start with the window closed** to launch in the background next time. Click the Concordium icon and choose **Show Concordium** to reopen it. Choose **System Default**, **Light** or **Dark** under **Appearance**. System Default follows your computer’s appearance. Appearance and startup preferences save immediately for this copy and profile. Hover over or click any info icon for a tip.

1. In **General Settings**, review **Campaign folder**. The standard profile uses `~/Documents/Concordium/Campaigns`. **Choose Folder** switches folders immediately and leaves files in place. The **…** menu lets you choose **Show Folder Location**, move campaigns or use the default folder. Close editors before moving. Concordium verifies the copy before removing originals.
2. Paste the address from your Foundry game tab. The app saves only the site address, such as `https://game.example.com` or `http://127.0.0.1:30000`. Choose how long to wait before stopping an idle server and click **Save Changes**. **Start server automatically** is on by default. The companion starts the server when you first save the address and on later launches. Your AI app can also start it independently.
3. In **AI Apps**, select your app. Copy **File to edit** and **Settings** separately using their copy icons, or select just the text you need. Keep the absolute command and all arguments, including `--environment`. Moving or replacing a checkout requires updating the existing entry.
   - [ChatGPT desktop and Codex](https://learn.chatgpt.com/docs/extend/mcp?surface=app) share `~/.codex/config.toml` by default. Open the file shown in **AI Apps** in a text editor. Add the settings at the end or replace the existing `[mcp_servers.concordium]` section. Alternatively, use **Settings → MCP servers → Add server** in ChatGPT. Name it `concordium`, select STDIO and enter the command and individual arguments. Restart ChatGPT.
   - In [Claude Desktop](https://modelcontextprotocol.io/docs/develop/connect-local-servers), use **Settings → Developer → Edit Config** to open `~/Library/Application Support/Claude/claude_desktop_config.json`. Paste the full settings into an empty file. Otherwise, add or update `concordium` under `mcpServers`, preserving the other entries. Quit and reopen Claude. [Local Code sessions](https://code.claude.com/docs/en/desktop#mcp-servers-from-the-claude-desktop-chat-app) can load this entry too.
4. Optionally, use **Storage** to [connect a DigitalOcean bucket](#guided-digitalocean-spaces-setup) for campaign assets.
5. Open **Help & Troubleshooting** for setup, updates and connection fixes. **Open Server Log** opens the log file for this profile once the server has started from the companion or an AI app. Expand **Technical details** for the CLI, skills, profile, protocol and connections. **About Concordium** shows version, compatibility, copyright and the MIT license. See the [desktop verification record](docs/desktop-checks.md) for tested modes and remaining checks.

For CLI-only setup, the equivalent is

```sh
node dist/server/cli.js configure --origin http://127.0.0.1:30000 --idle-timeout 5m --no-http
node dist/server/cli.js settings
node dist/server/cli.js client-config
```

The client runs `node dist/server/cli.js stdio` with those arguments. **The first connection starts the server automatically.** Other sessions share the same GM connection. No terminal needs to stay open. Reserve stdout for MCP traffic and use the direct Node command in the client. The server checks `--origin` first, then the saved profile origin, then `FOUNDRY_ORIGIN` in the environment or checkout’s `.env`. Concordium creates a private [campaign workspace](#manage-campaign-files) on first startup. Every connected client can use its local files. S3 is optional.

### 4. Connect the GM tab

Restart Foundry after installing the module. Open the world as GM and enable **Concordium** under **Settings → Module Management**. Allow local network access if prompted and keep the tab open. Foundry tries to connect automatically. Load a scene to see the anvil at the bottom of the leftmost toolbar. Scroll down that column if needed. [Foundry module installation](https://foundryvtt.com/article/modules/)

| Anvil | Status | Click to |
| --- | --- | --- |
| Outline | Off | Try connecting, including after a timeout |
| Orange ring | Waiting for Concordium | Stop trying |
| Solid green | Connected | Disconnect |

Under **Settings → Game Settings → Concordium**, each GM can change **Connect when I open this world** and **Keep trying to connect** for that world. By default the bridge starts automatically and retries for five minutes after opening the world or losing a connection. After 30 seconds it shows a reminder and retries less often. Choose no retries, 1, 5, 15 or 30 minutes, or keep trying until you turn it off. A timeout ends the current attempt. Clicking to turn the anvil off also disables automatic connection for this GM and world in this browser until you turn it back on. Compatibility problems stop retries and open connection help. Reconnecting never repeats an interrupted command.

The welcome and connection settings are GM-only. Open **Settings → Game Settings → Concordium** to revisit the [setup guide](module/setup.html) included in the ZIP. Check the world and system in the companion and confirm them in a new MCP session before editing.

The companion displays two separate indicators in every tab and in the Concordium menu. **Server running** means the local server is available. **Foundry connected** means the GM tab has connected and passed the compatibility checks. Confirm the world and game system shown alongside it. If the server is running but Foundry is disconnected, check the anvil in the GM tab. Local campaign files remain available while Foundry is disconnected.

In **AI Apps**, click the copy icon beside **Test question** and paste the question into your AI app.

> Use Concordium to call `describe_capabilities` and report the connected world and game system.

### Manage the local server

The server shuts down after **five continuous minutes idle**. A connected stdio client, the GM tab, a companion connection or an unfinished operation keeps it running. Streamable HTTP is stateless, so each authenticated request or open stream counts while active. An idle HTTP client between requests cannot keep the server running. When activity resumes, the countdown resets.

Use `status` to see the profile, campaign root, active connections, operation count, effective `idleTimeoutMs` and scheduled `idleShutdownAt` time. Checking status leaves the timer alone. Use `stop` for immediate shutdown from the same checkout and profile.

```sh
node dist/server/cli.js status
node dist/server/cli.js stop
```

To change the timeout for this profile, set `"idleTimeout": "15m"` in `config.json`, stop the server and reconnect. Use positive whole seconds (`30s`), minutes (`5m`) or hours (`1h`). Profiles without the setting default to `5m`. Override it for a launch with `serve --idle-timeout 10m` or generate a pinned registration with `client-config --idle-timeout 10m`. A launch override leaves the saved setting unchanged. The next stdio connection starts an idle server again. HTTP by itself requires a running server.

Closing the window leaves the companion running in the background. Its anvil is solid when the server is running and outlined when stopped. Quitting releases its `keep-alive` connection. Once all clients disconnect, including Foundry, the idle timer starts. This timer is independent of Foundry’s reconnect limit.

**Stop Server** immediately disconnects all clients and the GM. Finish writes first. The companion leaves the server stopped until you start it manually or relaunch the app with automatic startup enabled. Close AI clients that might start it independently before changing settings. Use **Help & Troubleshooting → Start Server** to start it again. If an AI client started the server, **Keep Running** holds it open until you stop it or quit the companion.

Only one environment can run per user. Before switching, disable or close clients that might reconnect, stop the current server and open the new client registration. A client from a different checkout or profile cannot join, replace or stop the active server. Explicit startup options that conflict with a running server are rejected. For foreground debugging use `npm start` or `node dist/server/cli.js serve`, then Ctrl+C to stop. A client that connects afterwards can start the server again.

The server offers the session and storage skills and delivery reference as MCP resources under `concordium://skills/`. It reads them from its own tree at startup. Changes to compiled server code or skills require a restart. A separate installation of a skill in an AI client is outside Concordium’s control.

**Optional Streamable HTTP.** Off by default. Save a preference in the companion or with `configure --http` or `configure --no-http`. Use `client-config --http` for automatic startup with HTTP, or `serve --http` to start it manually. Configure `http://127.0.0.1:8765/mcp` with `Authorization: Bearer <token>`. Read the token from the private file named by `tokenFile` in `status`. Each checkout and profile has a separate credential. If upgrading from a build that used `http.token`, update the client with the new credential. Keep it out of chat, URLs and version control. To rotate, stop the server, remove that credential file and restart with `--http`. The Foundry module uses a separate WebSocket on the same loopback port in both modes.

## Journal pages

Use `create_journal_page` with a world journal's `journalUuid`, a page `title`, a `format` (`plain`, `html`, or `markdown`), and the `source`. Foundry stores plain text as an escaped HTML code block so literal markup, indentation, and blank lines survive. HTML and Markdown pages use their respective built-in source editors.

`read_journal_page` returns the saved `format` and `source` for a `pageUuid`. Pass those back to `update_journal_page` as `format` and `expectedSource`, along with the revised `source`. If a GM changes a plain page into rich content, read it as HTML to retain its formatting. Foundry may normalize submitted HTML.

The first tool, `read_journal_title`, returns the world ID, Foundry version, and the title and UUID of the first entry in the world's journal collection. An empty collection returns `journal: null`.

Use `create_markdown_page` with a world journal's `journalUuid`, a `title`, and the `markdown` source to create a native Markdown page. It opens in Foundry's Markdown editor. After saving an edit there, pass the returned `pageUuid` to `read_markdown_page` to retrieve the current source.

To edit that page through MCP, call `update_markdown_page` with the same `pageUuid`, the source you just read as `expectedMarkdown`, and the revised source as `markdown`. The GM tab checks the expected source before submitting the update to Foundry.

## Show a handout to selected players

Find the journal or page UUID with `find_documents`, then call `list_handout_recipients` with that `handoutUuid`. It returns connected players, their IDs, and whether each can already observe the handout. Pass the UUID and your selected `userIds` to `show_handout`. Use a page UUID to reveal one clue from a larger journal.

By default, every selected player must already have Observer access. To reveal a private clue, set `temporaryReveal: true`. Foundry opens the handout on the selected clients and preserves the saved ownership settings. The response confirms Foundry accepted the request. [Foundry v14 Journal.show](https://foundryvtt.com/api/v14/classes/foundry.documents.collections.Journal.html#show)

## Prepare a scene and run an encounter

Call `describe_capabilities` to identify the connected world and game system. Use `describe_document_type` to see supported fields, their live Foundry types, and the required parent. `find_documents` searches by name and returns UUIDs with pagination. For example, search for a `JournalEntry` by name, then list its `JournalEntryPage` children using the entry's UUID as `parentUuid`. Use `read_document` to fetch selected fields.

1. Create a `Scene` with `apply_document_batch`. Pass the returned scene UUID as `parentUuid` to create `Token`, `Wall`, and `AmbientLight` documents. Use `find_documents` with type `Level` to get the scene's level IDs.
2. Update a token by UUID. For example, pass `{"sight.enabled":true,"sight.range":60}` as the update's `data`. Dotted paths allow edits to individual settings.
3. Create a `Combat` using the scene ID, then create `Combatant` documents under its UUID. Each linked participant takes the actor ID, token ID, and scene ID. Use `invoke_action` on the combat UUID to roll initiative, start combat, or advance one turn. Foundry and the installed game system handle the rolls and turn transitions.
4. A batch runs in input order and stops at the first error. Its indexed results identify completed operations and their UUIDs, failures, and operations that never started. If the GM tab disconnects or times out during a write, that operation is marked `unknown`. Inspect the world before retrying. A new GM connection requires a new request.

## Light a multi-level scene

Create a scene and use its UUID to list its default level or create additional `Level` documents. Set the elevation bounds on a level with `elevation.bottom` and `elevation.top`. Use a level ID in a token’s `level` or in a light or region’s `levels` array. Scene fields include darkness, global illumination, weather, fog mode, and explored and unexplored colors. `describe_capabilities` reports the world’s fog and vision modes. `describe_document_type` for `Token` lists the detection modes registered by the game system and modules. Change one range with a dotted field such as `detectionModes.feelTremor.range`.

Create a `Region` under the scene with a `shapes` array. For example, `[{"type":"cone","x":1100,"y":1200,"radius":300,"angle":60,"rotation":90}]` defines a cone in canvas pixels. Set `highlightMode` to `coverage` and `displayMeasurements` to `true` for a measured area. Updating `shapes` replaces the array. To link two regions, create a `RegionBehavior` under the origin region with `type` set to `teleportToken` and `system.destinations` set to an array of destination region UUIDs.

`reset_scene_fog` requests a reset of all players’ exploration for the specified scene. The GM must be viewing that scene. Its response confirms dispatch. Foundry displays a notification when it handles the reset.

## Prepare and draw a weighted roll table

Create a `RollTable` and add `TableResult` children using its UUID. A text result takes a name, a description and a positive integer weight. A document result uses `type` set to `document` and a `documentUuid`. When you omit a result’s `range`, the bridge appends a range of the requested weight after the last occupied number.

Call `use_roll_table` with the table UUID and operation `normalize` to rebuild all ranges and the dice formula. Weights of 3, 2 and 1 give consecutive ranges covering 1d6. Use `draw` for one result or supply a `count` for multiple draws. Draws are private and return direct results. A table with `replacement` set to `false` tracks drawn entries. Use `reset` to make them available again.

## Use assets and compendium content

For individual transfers and backups, start with [Manage the asset library](#manage-the-asset-library). The following low-level tools still work with Foundry directly.

- `browse_assets` lists a Foundry `public` or `data` directory with pagination. Use its returned paths directly in document fields.
- `create_asset_folder` with an empty directory creates `campaign-assets-<world-id>` under the data source. Create child directories with paths relative to that root. `upload_asset` accepts base64 image, audio, or video data up to 16 MiB. It returns the stored path with a unique filename. Larger existing files can still be selected through browsing.
- `list_compendiums` lists visible packs and the types available for single-document import. `search_compendium` returns matching entry IDs and UUIDs. Pass a pack ID, entry ID and optional matching world folder UUID to `import_compendium_entry` to create a new world copy. Repeated imports produce additional copies.
- Use `get_document_ownership` to inspect a scene, actor, item, roll table, journal or journal page. It lists players, including offline users, with their overrides and effective levels. `set_document_ownership` changes one player or the default. Set a player’s level to `default` to remove that override. A journal page can also `inherit` from its journal.

## Stage a playable encounter

1. **Pin a clue.** Create a `Note` through `apply_document_batch` with the scene UUID as its parent. Set `x`, `y`, `entryId`, and optionally `pageId`, `text`, and `levels`. The link takes the journal and page **IDs**. A page must belong to the selected journal. Search notes by their displayed label with `find_documents`.
2. **Equip an actor.** Use `give_actor_item` with a world actor UUID and a world or compendium item UUID to make an inventory copy. Each call creates one item. List/edit that inventory with the document tools using type `Item` and the actor UUID as its parent. In D&D5e you can set quantity and equipped state on item types that support them. `inspect_actor` returns the carried items, current HP, AC and available check keys. A scene token UUID selects that token’s effective actor.
3. **Place and register the participants.** Call `stage_encounter` with the scene UUID, name, stable key, and an ordered array of placements. Each placement needs a world actor UUID and scene pixel coordinates. Optional fields include `name`, `levelId`, `hidden`, and `actorLink`. Omitted settings come from the actor prototype and Foundry defaults. Set `actorLink: false` for independently woundable scouts. The response pairs each token UUID with its combatant UUID. The encounter waits for the GM to start it. If staging is interrupted, retry the same key with the original placements. The module finds completed placements and fills in the missing tokens or roster entries.
4. **Check the scene.** `check_scene_readiness` inspects journal and page targets, enabled teleport behaviors, and combatant references. Add `readers: [{noteUuid, userIds}]` to check who can open a particular clue. Results identify the affected document and the missing reference, disabled player, or permission. Run it again after a fix. Use a canvas playtest to verify token travel, walls, lighting and line of sight.
5. **Roll and share.** `roll_dice` takes a Foundry formula. `roll_actor_check` takes a D&D5e actor or token UUID, a kind (`skill`, `ability`, or `save`), and a key such as `prc` or `wis`. Both return privately to MCP by default. To share a roll, supply an explicit `audience`. To share only a clue from a private table draw, pass the selected text to `post_chat`. Use `{"kind":"public"}`, `{"kind":"gm"}`, or `{"kind":"whisper","userIds":["…"]}`. `list_chat_recipients` returns user IDs and connection status. Foundry’s chat history retains whispers for offline players.

For example, stage three placements with the same `actorUuid`, distinct coordinates, `hidden: true` and `actorLink: false`. Inspect the first returned token and pass its `subjectUuid`, observed `expectedHP`, and desired `hp` to `set_actor_hp`. A linked token shares the world actor’s HP.

## Find and reposition a clue

1. Call `search_campaign` with `{"query":"three lantern flashes","match":"any"}`. The results rank journal pages by the number of matching terms and include excerpts, document links, and separate lists of page pins and journal pins. Use `match: "all"` to require every term. Supply `readerIds` to check who can open the page and read the excerpt.
2. Select a pin and pass its scene UUID and level ID to `preview_scene_map`. Add `proposals: [{uuid, x, y}]` to see a proposed placement alongside the original. The GM receives a PNG and exact scene coordinates. Hidden tokens are included. Rendering a proposal changes nothing in the world.
3. Call `preview_document_updates` with `updates: [{uuid, data: {x: 1450, y: 1250}}]` to see the old and proposed values. Pass its `previewId` to `use_update_preview` with `operation: "apply"`. If a selected field changed in the meantime, apply skips that document and reports the conflict.
4. Use the same ID with `operation: "undo"`. Each field is restored only if its current value still matches the applied value. Supply `fields: [{uuid, path: "x"}]` to undo a selection. Preview records cover updates to existing fields and last for the GM browser tab's session, including reloads. An `unknown` result means the write could not be confirmed. Read the document before making a fresh preview. These checks use the values visible to the GM tab immediately before each write.

## Run a combat round

Call `inspect_encounter` with a combat UUID to see turn order, initiative, HP, temporary HP, conditions and D&D5e concentration. The first inspection starts tracking changes in this GM tab. Later inspections show up to 250 changes observed during the current round.

Use `set_initiative` to correct a combatant’s initiative, or `invoke_action` with `combat.previous_turn` to step back. Use `set_condition` with an actor or token UUID and a condition ID from the overview. In D&D5e, `apply_actor_damage` takes a positive amount and a damage or healing type from the overview. The system applies resistance, temporary HP and healing rules. Pass the token UUID when two unlinked tokens represent separate creatures.

## Cue a scene for the table

Use `switch_scene` with `operation: "view"` to inspect a scene or level privately as GM. When the players should move, use `operation: "activate"`. Find a `Playlist` by name and list its `PlaylistSound` children with `find_documents`. Call `control_playlist` with a playlist UUID, an optional sound UUID and `operation: "play"` or `"stop"`. To reveal a clue at the same moment, follow with `show_handout` for the intended players. Scene lighting changes use the existing document tools.

## Bridge updates

The server and module have separate release numbers. Each connection checks the bridge protocol and development checkout before allowing Foundry commands. Compatible UI fixes can ship independently. Change the protocol in [the shared contract](shared/bridge-protocol.ts) when an older peer could misinterpret an operation. Missing optional capabilities leave other operations available.

### Update a development installation

1. Run `npm run package:module` in the same checkout as the companion. Back up the installed module folder. A module built by a different checkout will be rejected even if its release number matches.
2. Finish pending writes and tell players before restarting. In Foundry, choose **Settings → Return to Setup**. This signs everyone out. Have administrator access ready to launch the world again.
3. With the world closed, use the host’s file manager to replace the contents of `Data/modules/concordium` with the contents of `dist/concordium.zip`. Check that `module.json` sits directly in that folder. If you already verified the upload, skip this step.
4. In **Setup → Game Worlds**, launch the same world and sign back in as GM. If the local server or bundled skills changed, stop the local server, quit the old companion and run `npm run companion` from the same checkout. Reconnect your AI app.
5. Verify the version in **Settings → Module Management** and compare it with **Module** under **Help & Troubleshooting → Technical details** in the connected companion. Both should match the version in the uploaded `module.json`. Ask your client to call `describe_capabilities` and confirm the world, system and `moduleVersion` before editing.

**If the versions disagree**, check the host and the module folder first. Module Management shows the version Foundry loaded. The companion reports the code running in the connected GM tab. Uploading the files alone can leave both showing earlier versions. If Module Management still shows an old version after relaunch, restart Foundry through the host’s controls and open the world again. If only the GM tab is stale, reload it without using cached files.

**If compatibility checks fail**, follow the companion’s update guidance. Replace older modules such as 0.2.1 that predate the protocol check. An older GM module may show only a generic warning. Inspect the world before retrying any unconfirmed write. Concordium does not replace files automatically. Keep development builds separate from registry installations.

## Troubleshoot the connection

Run `node dist/server/cli.js status` with the same `--profile` as the client. It reports the profile path even if the server is stopped. Check `server.log` there for background startup errors. For a stale registration, run `client-config` again in the intended checkout. For HTTP, check `--http` and the current profile’s credential. Stop the server after editing settings, then reconnect the client and GM tab. After source changes, rebuild and restart, then reinstall the module if its files changed.

If the client lists tools but reports a disconnected GM, check the anvil in Foundry. Click it if it’s outlined without a ring. The server accepts one GM tab at a time. If the connection fails, check the exact game origin, browser local-network permission, and the browser console for WebSocket or content-security-policy errors. [Chrome local network access guide](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access)

## Build and test

Run `npm run build` to compile the server and module, or `npm run package:module` to also produce `dist/concordium.zip`. For the full source suite, install `rclone` with `serve s3` on the test runner’s PATH (on macOS, `brew install rclone`), then run `npm test`. Only the disposable S3 test fixture needs this program. Tests use temporary profiles, loopback ports and simulated Foundry globals. No live game or cloud account is required. Run `npm run test:companion` on macOS to compile the SwiftUI app and exercise its settings and server lifecycle with a temporary profile. The macOS GitHub Actions workflow runs both suites.

Run `npm run test:menu` in a logged-in Mac session to check menu-only launch, both anvil icons and reopening the window. A temporary app window appears during the test.

On a Mac with ChatGPT and Claude Desktop installed, the optional [desktop runtime check](docs/desktop-checks.md#repeat-the-desktop-runtime-check) runs both coding clients against the compiled bridge with a simulated game. Set the two executable paths as described there and run `npm run test:desktop`. Both clients check the world and system. Claude Code also restarts the server after idle shutdown. The test uses temporary settings and a local simulated model, leaving your existing connections alone.

## Prepare or resume a session

The [Concordium session skill](skills/concordium-session/SKILL.md) includes recipes for a private pickup note, a returning player's recap, party-specific prep, roster checks, and timed reveals. Use the skill from the same checkout as the CLI. Give it the notes you use at your table. For example, “Use these notes and tonight's roster to get the inn ready. Draft a private opening for me and a catch-up for the returning player.”

`check_scene_readiness` accepts an optional `levelId` and `roster`. Each entry pairs a `userId` with a `subjectUuid` for a PC or companion. An actor UUID considers all copies in the scene. A token UUID checks exactly that copy. Set `needsControl` or `needsVision` to false for an NPC or prop when appropriate. Inspect each candidate's issues and the player's connection state. Place a missing PC or familiar with `place_actor_token` using the scene UUID, actor UUID, coordinates, optional level and a stable key. A retry with the original arguments returns that same token, including any later GM movement. A ready candidate meets the requested document checks. Confirm actual lighting and sight on a player canvas. In D&D5e, `inspect_actor` also reports effective passive scores, senses and spells with the system's preparation value and casting method.

## Manage the asset library

Connect the GM module from this checkout and check `describe_capabilities` for the expected world, `assetProtocol: 1` and `assetInventory: true`. If the bridge needs an update, follow [Bridge updates](#bridge-updates). Call `asset_library` with `{"operation":"capabilities"}` to see the provider, managed root and limits. The default [Foundry FilePicker](https://foundryvtt.com/api/v14/classes/foundry.applications.apps.FilePicker.html) uses `campaign-assets-<world-id>/` in Foundry Data. You can leave the local workspace empty. No cloud account or sync is required.

### Upload a scene background

1. Call `upload_campaign_asset` with `{"destination":"s01/vtt/scenes/oar.png"}`. Select the file in the GM tab. Poll the same tool with `{"requestId":"<returned ID>"}`. Keep the same campaign and GM tab. To cancel, include `"cancel":true`. Requests expire after ten minutes.
2. With a [local workspace](#manage-campaign-files), you can instead send `{"campaign":"Harbor","localPath":"s01/vtt/scenes/oar.png"}`. This reads `Harbor/s01/vtt/scenes/oar.png` under the campaign root, preserving the relative path unless you set `destination`. Keep drafts in a local `working/` subdirectory. Only selected files are transferred.
3. Use the returned `reference` for the scene background. Use the relative `path` with `asset_library`. For example, `{"operation":"list","path":"s01","query":"oar"}` searches recursively. Use `stat` for size and SHA-256, or `download` with the file path for a GM browser download. Set a new workspace `destination` to save there instead.

The chooser supports images, audio, video, PDFs, models, fonts and selected text formats. Match the destination extension to the selected type. Host limits still apply. The bridge transfers chunks without putting file contents in chat. Allow space for temporary files and a full browser blob. Set optional per-campaign `warnBytes` for transfer review and `maxBytes` for a hard file limit.

Identical uploads reuse the existing file. On a conflict, show the GM the current and proposed versions. Skip, choose another name, or repeat the same request with the returned `review` after approval. S3 uses a conditional write and reports native version IDs when available. Without confirmed versioning, review the rollback warning before overwriting. FilePicker requires a different name. If a write returns `unknown`, inspect the destination before retrying.

### Use S3 for a campaign

#### Guided DigitalOcean Spaces setup

For instructions and your copyable Foundry origin, open **Help & Troubleshooting → Set up DigitalOcean Spaces**. You can also ask your AI app to read `concordium://skills/concordium-storage/SKILL.md` and walk you through the steps. Keep your keys out of chat.

1. In the intended team and project, [create a Standard Storage bucket](https://docs.digitalocean.com/products/spaces/how-to/create/). Choose a nearby region and a unique name. For a test, leave the CDN off and keep file listing restricted. Review [pricing](https://docs.digitalocean.com/products/spaces/details/pricing/) before creating it.
2. In the bucket’s [CORS settings](https://docs.digitalocean.com/products/spaces/how-to/configure-cors/), add the **Origin** copied from Concordium and allow GET and HEAD. This lets browsers request assets from your Foundry site. Save your Foundry address under **General Settings** if the origin is missing.
3. [Create a limited access key](https://docs.digitalocean.com/products/spaces/how-to/manage-access/) with **Read/Write/Delete** for this bucket alone. Keep the page open. DigitalOcean shows the secret once.
4. Open **Storage**. The first time, the form opens directly. If you already have a saved bucket, choose **Enter Bucket Details** to add another campaign. Enter your campaign folder name, bucket name, region code (such as `nyc3`) and both parts of the key. Click an eye to review one field at a time. Both keys hide when you switch apps, test or save. Uploads default to private. For player-facing assets, turn on link sharing only if anyone with a link may view them. A GM-only journal does not protect a linked public image.
5. Select **Test Bucket**. Concordium checks that the key can list files and anonymous visitors cannot. Editing any detail requires a new test. After a successful test, finish pending work and stop the server if it is running. Choose **Save**. Concordium repeats the checks before saving the key in your private profile’s owner-only settings file, outside the campaign folder. It leaves existing mappings intact and makes no changes to the bucket. Leave [object versioning](https://docs.digitalocean.com/products/spaces/how-to/enable-versioning/) off for a disposable test. For a real campaign, consider enabling it separately through the Spaces API so you can recover overwritten or deleted assets.
6. **Storage** now shows a read-only summary for each saved campaign. Both keys appear as `<configured>`. Use **Test Bucket** to retest a saved connection while the server is running. Reconnect your AI app or choose **Help & Troubleshooting → Start Server**. Wait for a solid green anvil. If it’s outlined without a ring, click it. Ask the app to verify the intended world and check the campaign’s asset library. With a non-sensitive test image, verify uploads and, if sharing is on, player access. The initial check cannot verify write access, the key’s complete permissions or browser delivery.

The companion uses `storage test CAMPAIGN` for saved connections. For new connections it runs `storage test-spaces` to test and `storage connect-spaces` to verify and save, each with a JSON object on standard input containing `campaign`, `bucket`, `region`, `accessKeyId`, `secretAccessKey` and a Boolean `publicUploads`. Keep credentials out of command arguments and shell history. No administrative key or API token is needed.

#### Manual configuration

Run `node dist/server/cli.js setup` and add a top-level `storage` entry to the printed `config.json`. Preserve `campaignRoot` and `targets`. Keep this file owner-only (0600) outside the workspace. For example, the following entry uses DigitalOcean Spaces.

```json
{
  "storage": {
    "Harbor": {
      "provider": "s3",
      "region": "us-east-1",
      "endpoint": "https://nyc3.digitaloceanspaces.com",
      "bucket": "example-harbor",
      "objectPublicRead": true,
      "accessKeyId": "BUCKET_SCOPED_ID",
      "secretAccessKey": "BUCKET_SCOPED_SECRET"
    }
  }
}
```

For Spaces, the endpoint selects the datacenter. The [JavaScript SDK](https://docs.digitalocean.com/products/spaces/how-to/use-aws-sdks/) uses `us-east-1` for signing in this example. For AWS, omit `endpoint` and `objectPublicRead`, set the AWS region and grant public object reads through a scoped policy. Prefer one bucket per campaign. A shared bucket requires disjoint `prefix` values. Optional `publicBaseUrl` is the bucket URL before that prefix. Strongly restrict each application's credentials to its required bucket or prefix. Deny anonymous listing and writing. **Anyone who knows or guesses an asset URL can read it**, even when its Foundry document is GM-only. Keep confidential files and backups elsewhere.

Every startup loads the profile’s storage configuration alongside its campaign workspace. Restart after config changes. Specify `campaign` on calls when using multiple libraries. Direct S3 works independently of the GM picker. If the picker can access the same location, both see current objects on the next listing. There is no resync step.

The [storage setup and maintenance skill](skills/concordium-storage/SKILL.md) covers provisioning, checking access and rotating keys with the native CLI. Run `node dist/server/cli.js storage check Harbor` to audit a configured library. Neither cloud CLI is required.

With the GM connected, `asset_library` capabilities uses [FilePicker.browse](https://foundryvtt.com/api/v14/classes/foundry.applications.apps.FilePicker.html) on the configured S3 bucket and prefix. `pickerAccess` reports `readable` for a successful listing, `unavailable` for a failed listing, or `unverified` without a compatible GM connection. This checks browsing only. Direct S3 access works independently.

The read-only audit compares anonymous listing, a sample asset read and optional versioning expectations. Review `differences` and `unverified` separately. Guided setup records your sharing choice. Manual configurations expect anonymous reads by default. Set `expectedPublicRead` or `expectedVersioning` in the campaign storage settings to customize the audit. The audit tests the configured delivery URL and reports a separate origin read when using a custom hostname. Results cover only the tested requests and sample object.

Only with approval to test writes, run `node dist/server/cli.js storage check-write Harbor`. This also attempts an unsigned, create-only PUT of a unique empty object at the bucket endpoint. If accepted, it checks the object's identity before conditional cleanup. Check `writeProbe.cleanup` for any object requiring inspection. A versioned bucket may retain the probe version. The default `check` never attempts a write.

### Move assets and repair links

Use `asset_library` with `folder` to create a directory or `copy` to duplicate a file without editing documents. For `move` or `rename`, provide `path` and `destination`, review uses and repeat with `review` to copy and verify. To migrate Foundry assets to S3, use `migrate_assets` with a `scene` UUID or explicit Foundry Data `paths`. Review the transfer before copying.

Clients requesting MCP progress receive updates as files are checked and copied. An interrupted `migrate_assets` operation can return `incomplete` with a phase, verified results, the failed path and any files still waiting. If the client loses the entire response or a write is uncertain, inspect the destination with `stat`. Repeat the original preview without `review`. A fresh preview compares hashes, reuses identical copies and stops on different content. Approve the new plan before continuing. Document edits have their own review after the copies pass verification.

Use the resulting `references.review` with `asset_references` and `operation: "apply"` after reviewing all changes. To repair an existing broken link, start with `preview`, supplying the original full Foundry path or URL as `source` and a library-relative `destination`. Use `scan` for inspection alone. Repairs cover confirmed uses across the connected world, including embedded documents and editable journal source. Review expires after 30 minutes or a session change. Use `undo` with the same review ID to revert fields that still match the applied edit.

Inspect possible matches, errors and skipped compendiums. Specify `packs` for additional scans. Dynamic paths, scripts, inaccessible content and arbitrary module data can escape detection. Originals remain available. S3 `delete` requires a separate scan and approval and blocks on detected uses or scan errors. FilePicker cleanup is manual.

### Back up and restore

Call `asset_backup` with `{"operation":"create"}` to capture the managed library, including unused assets. Pause editing during capture and allow disk space for staging, the ZIP and verification. Check both `verified` (hashes passed) and `complete` (no reported omissions). Use `list`, then `verify` or `download` with the returned `archive` filename. Optional `includeWorkspace:true` keeps the ZIP local. Treat it as sensitive.

Concordium rechecks the source inventory after capture. It reads FilePicker files a second time to compare SHA-256, checks S3 object metadata when available, and rechecks local file hashes. Review `consistency.changed` and `consistency.unreadable` if a capture is incomplete. Files that fail verification are omitted. This is a best-effort check. Editing can still race the final pass. Pause writes and repeat an incomplete backup.

A complete library can still leave references uncovered. Inspect `dependencies.findings` in the result or verified manifest. Each finding includes a document UUID, field, path and reason. `external` identifies a file outside the library, `not_archived` identifies a missing or omitted managed file, and `pattern` flags a wildcard. External files are never fetched by this scan. Pass `packs` to include specific compendiums. Check `unchecked`, `errors` and `truncated` for partial coverage. Standalone S3 backups report `unavailable` when the GM cannot be scanned. Computed paths and unrecognized markup may be missed. Keep the ZIP private because its manifest can include GM-only filenames.

The server stores ZIPs in `backups/<campaign>/` inside the private profile it prints on startup. Keep an off-machine copy. To reimport an archive, place the trusted ZIP in the matching campaign backup directory and verify it. See [recovery from an earlier installation](docs/recover-backups.md).

Preview `restore_assets` with `{"archive":"<filename>.zip","directory":"s01"}`. Use `file` for one file, or omit both selectors for the complete library. Set `destination` to restore beneath another folder. Use `scope:"workspace"` separately for local files. After review, repeat with the returned `review`. Missing files are restored, identical files reused and different files recovered under a hash-suffixed name. Extra files stay in place. Review link repairs separately.

**World state is separate.** In [Foundry Setup](https://foundryvtt.com/article/backups/), right-click the world and choose **Take Backup**. Save a private off-server copy if your installation grants file access. To roll back gameplay, preserve the current world first, then use **Restore Latest** or **Manage Backups**. Reconnect and check the world before repairing links. Asset recovery alone leaves token positions and other gameplay state intact.

## Stage art, handouts and maps

Preview the media inventory from the repository root with the GM tab connected. The helper uses stdio. Pass `--target harbor-live` to select a configured target and the same `--profile` if you chose a custom profile. Create the destination in the world's campaign asset root first. Supply the world ID from `describe_capabilities`.

```sh
node scripts/stage-media.mjs --world my-world --directory props seal.png "Inn at Night.mp3"
```

Add `--upload` to stage missing files. The helper prints their Foundry paths, reuses files previously staged by content in that directory, and flags unsupported files or files above 16 MiB. Inspect the destination after an interrupted upload. For media already on the host, use its path from `browse_assets`.

- Use `create_image_page` with `journalUuid`, `title`, `src`, and `caption` to make a native image page. Check the parent journal's audience first. Read back `src` and `image.caption` with `read_document`. The [delivery recipe](skills/concordium-session/references/delivery.md) covers temporary reveals, persistent references, and private messages.
- Preview an actor update to `prototypeToken.texture.src` for future tokens or a token update to `texture.src` for that placement. Set the actor's portrait separately with `img`.
- Pass `import_dungeon_alchemist_map` a stable `key`, the staged `background` path and the export object as `map`. It supports the single-level, square-grid legacy Foundry export with numeric grid size, zero padding, wall segments, doors, and point lights. It creates an inactive scene with one level in one write. Inspect the resulting scene and use its UUID and level ID for a map preview. Repeating the original arguments returns the existing scene and preserves later GM edits. A different export under the same key reports a conflict. Use the native importer for other export formats.

## Manage campaign files

The default campaign folder on macOS is `~/Documents/Concordium/Campaigns/`. Keep work in progress and campaigns already in play together there. The Git checkout stays separate. You can leave this folder empty if you only use Foundry.

Each checkout keeps its own settings under `~/Library/Application Support/Concordium/development/`. A fresh checkout and the planned installed app use the same default campaign location, so they can access the same files. The choice of folder is saved per profile. A checkout’s folder selection never changes another profile’s settings. Existing selections are preserved on upgrade.

Run `node dist/server/cli.js workspace show` to inspect the configured and default paths. To keep software tests away from your regular games, set a custom folder before the first server startup. The following command creates the folder if needed.

```sh
node dist/server/cli.js setup --root "$HOME/Concordium Test Campaigns"
```

### Change the campaign folder

Close clients that might reconnect, then stop the server with `node dist/server/cli.js stop`. Choose one of the following commands and reconnect afterwards. Your registration, credentials, targets, logs and private backups stay with the profile.

| Goal | Command |
|---|---|
| Use an existing collection in place | `node dist/server/cli.js workspace use "$HOME/Documents/Concordium/Campaigns"` |
| Move the current collection to a new folder | `node dist/server/cli.js workspace move "/Volumes/Games/Campaigns"` |
| Switch back to the profile default | `node dist/server/cli.js workspace reset` |

`use` and `reset` leave the original files in place. Each connected client can access the selected folder, so choose a directory dedicated to campaigns. If a drive becomes unavailable, reconnect it or use `workspace use` to switch to another collection.

Before a move, back up the collection and pause other edits and sync. The parent folder must exist and the destination must be new. Concordium checks the file list, empty directories and SHA-256 hashes before switching the configuration and removing verified originals. Links and special files block the move. If copying or verification fails, the original stays selected. Inspect any partial destination before retrying.

Older `--workspace` registrations keep working. Old `--storage-only` registrations stop with a migration message. Review the folder first, then regenerate the registration with `client-config`. Use an empty campaign folder if you want to keep existing local files separate.

For a disposable environment, pass the same `--profile /absolute/private/path` to setup, client-config, serve, status, stop and any storage commands. A custom profile has its own settings, backups and logs. Its default campaign folder is a sibling named `<profile>-campaigns`, so disposable tests stay out of Documents. To reuse only an existing campaign folder, use `workspace use`. To reuse only a storage connection, copy the selected `storage` entry into this profile’s private config. Keep the profile directory owner-only (0700), config and credentials owner-only (0600), and campaign files outside the profile.

### Named targets

Named targets are optional. For a live world, add a target to the config, preserving your actual campaign root and any storage settings.

```json
{
  "campaignRoot": "/Users/gm/Documents/Concordium/Campaigns",
  "idleTimeout": "5m",
  "targets": {
    "harbor-live": {
      "campaign": "Harbor",
      "origin": "https://game.example.com",
      "world": "harbor"
    }
  }
}
```

**Select a campaign.** As soon as the GM selects or switches campaigns, use
`campaign_context` with its directory name. It reads the current root `AGENTS.md`
and returns the campaign’s targets and layout defaults. A named endpoint also
includes that campaign’s instructions in MCP discovery. Apply them from the
first task, including questions, recaps and live play. For example, they might
identify the source of canon or which players know a secret. Replace the
previous campaign’s guidance on a switch. A missing `AGENTS.md` is normal.
The GM’s current instructions take precedence.

**Prepare locally.** Local prep works without a target or an open GM tab. Use the call’s `path` for a one-off location. Save a standing exception in the campaign instructions when requested.

| Content kind | Directory inside the selected scope |
|---|---|
| note, session | `notes/`, or `notes/sessions/<subject>/` for one play date |
| recording, transcript | `notes/sessions/<play-date>/recordings/` and `notes/sessions/<play-date>/transcripts/` (local only) |
| character, item, map, handout | `characters/<subject>/`, `items/<subject>/`, `maps/<subject>/`, `handouts/<subject>/` |
| backdrop, audio, table | `backdrops/`, `audio/`, `tables/` |
| deck, macro, export, extra | `decks/<subject>/`, `macros/`, `exports/`, `extras/` |
| source | Add `source: true` to keep originals beside their subject. Use kind `source` for a general generator or master reference. |

Keep an NPC’s portrait, token art and character notes in the same character
folder. A map folder holds the background, scene JSON, tile art and optional
`source/` project. Put a playlist definition beside its music or ambience in
`audio/`, a card deck beside its faces and backs in `decks/<subject>/`, and
journal artwork beside its handout. Use `exports/` for portable Foundry documents
or compendium exports that span subjects, and `extras/` for unfamiliar content.
Foundry continues to own its world databases and installed systems and modules.

The scope is `adventures/<adventure>/` when an adventure is supplied and
`campaign/` otherwise. Variants stay together. A new adventure starts with its
first file. A returning character keeps the same token path.
For example, `locate_campaign_file` with
`{"campaign":"Harbor","adventure":"first-job","kind":"character","subject":"bricks","filename":"token.webp"}`
returns `adventures/first-job/characters/bricks/token.webp`.
Use that same placement with `write_campaign_text` for text, or use `path` to
select a campaign-relative file directly. New text files are create-only. To revise one, pass the exact `expectedText` from `read_campaign_text`.
`list_campaign_files` inventories one campaign, with optional directory and name
filters. Binary authoring tools can save to the host path returned by the locator.

Session recordings and transcripts are optional. Use the table date (for example,
`2026-12-01`) as the subject in the adventure or campaign scope. Keep these
sources local, including excerpts, caption files and copies. Never stage them or
paste them into Foundry journals, chat or playlists. A player recap can be written
separately from what that audience knows. For a custom layout, retain a directory
named `recordings` or `transcripts` in the path. Concordium rejects an entire
upload selection containing either directory before contacting the target. The local
media staging script also checks the selected files and their resolved paths.

**Stage selected files.** Inspect the destination with `asset_library` and use `upload_campaign_asset` for each approved file. Review conflicts before replacing anything. See [upload a scene background](#upload-a-scene-background).

**Publish and rehearse.** Generate a separate registration with `node dist/server/cli.js client-config --target harbor-live`. Give each registration a distinct name in the client. Named stdio sessions share one server while keeping their campaign instructions and target checks separate. With optional HTTP enabled, use `http://127.0.0.1:8765/mcp/harbor-live` with the same environment’s bearer credential. Named endpoints
verify the GM tab's server origin and world before dispatch. One GM tab can
connect at a time. Disconnect it before connecting a different server or world. The original
`/mcp` endpoint remains available for the configured `FOUNDRY_ORIGIN`.
Stage a selected image, then use its returned Foundry path to prepare a private
journal or map. Verify the destination's effective permissions before writing,
including inherited journal access. File placement and upload confer no
document permissions. Treat uploaded media URLs as separate from document access.

Use the adventure prep and tonight's roster to identify required NPCs, scenes,
documents and files. Report **content ready**, **permissions checked** and
**player view rehearsed** independently. Inspect each intended player's effective
access, including negative checks on unrevealed clues. For a visual rehearsal
use a designated ordinary test account in a separate client. Create one only at
the GM's request. Record the account, scene and observations. A permissions
inspection alone leaves player view untested. A rehearsal on one target never
authorizes a reveal or activation on another.
