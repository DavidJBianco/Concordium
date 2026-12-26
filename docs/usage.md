# Concordium usage guide

[Overview](../README.md) · [Installer quick start](quick-start.md) · [Connection troubleshooting](#troubleshoot-the-connection)

Use the examples as prompts for your AI client. Start in a test world with a current backup. For a first check, ask which world, GM and system are connected and request a read-only inspection. Confirm the world and intended audience before allowing changes.

| What do you want to do? | Start here |
| --- | --- |
| Connect | [Mac installer](#install-from-a-private-mac-build) · [Source checkout](#development-checkout) · [AI apps](#first-launch) · [Pair the GM tab](#4-connect-the-gm-tab) · [Server controls](#manage-the-local-server) |
| Learn what works in your world | [Game systems](#game-systems-and-switching-worlds) · [CoC7](#call-of-cthulhu-7th-edition) · [Dungeon Crawler Carl](#dungeon-crawler-carl) · [Built-in guides](#built-in-foundry-guides) |
| Prepare an adventure | [Journals](#journal-pages) · [D&D characters](#build-a-dd-5e-character) · [Scenes](#prepare-a-scene-and-run-an-encounter) · [Lighting](#light-a-multi-level-scene) · [Roll tables](#prepare-and-draw-a-weighted-roll-table) |
| Check the players’ experience | [Roster and sight lines](#check-a-scene-or-roster) · [Handouts](#show-a-handout-to-selected-players) · [Scene transitions](#duplicate-or-cue-a-scene) |
| Run an encounter | [Stage the encounter](#stage-a-playable-encounter) · [Move a clue](#find-and-reposition-a-clue) · [Run combat](#run-a-combat-round) |
| Organize campaign files | [Campaign folders](#manage-campaign-files) · [Named targets](#named-targets) · [Media](#stage-art-handouts-and-maps) · [S3](#use-s3-for-a-campaign) · [Link repairs](#move-assets-and-repair-links) · [Backups](#back-up-and-restore) |
| Update or reconnect | [Bridge updates](#bridge-updates) · [Connection problems](#troubleshoot-the-connection) |

## Quickstart

If you have the Mac installer and Foundry module ZIP, follow the [Concordium Quick Start](quick-start.md) to connect your chat app, pair your GM tab, and try a few sample prompts.

Choose the instructions for the files you have. If you used an earlier installation, [recover your private backups](recover-backups.md) before removing it. Quit the previous companion from the menu bar to free port 8765.

### Install from a private Mac build

Use the DMG and `concordium.zip` supplied together. The app targets Apple Silicon and macOS 15 or later. It includes Node.js, the local server, six core guides and supplements for D&D 5e, CoC7 and Dungeon Crawler Carl. You still need an AI client and access to a Foundry v14 world.

1. Open the DMG, drag **Concordium** to **Applications**, then eject the disk image. Open the copy in Applications. This build has no Developer ID signature or notarization. If macOS blocks the first launch, verify the source and follow [Apple's guidance](https://support.apple.com/en-us/102445) only if you trust the download.
2. With the world closed, [install the matching ZIP](#2-install-the-module-where-foundry-runs) on the Foundry host. Use the ZIP beside the DMG. This private build requires file access to the host.
3. Continue with [General Settings and AI Apps](#first-launch), then [connect the GM tab](#4-connect-the-gm-tab). Skip the checkout commands below.

**Upgrading the installed app.** Finish pending edits, quit Concordium and replace it in the same location. Update the module with the new matching ZIP. The private profile stays in `~/Library/Application Support/Concordium/installed`. Reopen the app and check the world and versions before editing. If you move the app, configure your AI clients again and pair the browser at the new location.

**Moving from a checkout.** The app starts with separate preferences and credentials. Note your campaign folder before quitting the development companion. If you use a custom folder, stop the installed server, choose that folder in General Settings and start the server again. Reconfigure each AI client and pair once with the installed module. Reconnect any storage accounts. Keep the old profile and backups until you verify the new setup. Both copies can use the same campaign files, so avoid editing from both at once.

### Development checkout

Building from source requires macOS, Node.js 24, npm and the Xcode command line tools. See [Contributing](../CONTRIBUTING.md) for the additional test tools and privacy checks.

### 1. Build from the repository root

```sh
npm ci
npm run package:module
```

### 2. Install the module where Foundry runs

Unzip `concordium.zip` (from `dist/` for a checkout) into a folder named `concordium` under `Data/modules` in the [Foundry User Data Path](https://foundryvtt.com/article/user-data/). Check that `Data/modules/concordium/module.json` and `bridge.js` are side by side. For a hosted game, upload that folder using SFTP or the host’s file manager. For an existing installation, finish all writes and back up the module before replacing its files. See [Bridge updates](#bridge-updates).

### 3. Start the companion and connect an AI client

From your compatible checkout, run the following with the Xcode command line tools installed.

```sh
npm run companion
```

This builds and launches a development app. Use this command each time you launch it so the app receives the matching Node executable, CLI and profile. For a disposable profile, run `npm run companion -- --profile /absolute/path/to/test-profile`. The desktop app uses the same CLI as stdio. No installer is needed.

### First launch

The first launch opens **General Settings**. Turn on **Start with the window closed** to launch in the background next time. Click the Concordium icon and choose **Show Concordium** to reopen it. Choose **System Default**, **Light** or **Dark** under **Appearance**. System Default follows your computer’s appearance. Appearance and startup preferences save immediately for this copy and profile. Hover over or click any info icon for a tip.

1. Look for **Server running** and **Waiting for Foundry**. The companion starts the server automatically by default. If you turned that off, choose **Start Server**. Keep the companion running while you use Concordium.
2. In **General Settings**, review **Campaign folder**. The standard profile uses `~/Documents/Concordium/Campaigns`. To change it, stop the server first. **Choose Folder** switches folders immediately and leaves files in place. The **…** menu lets you show the folder, move campaigns or use the default folder. Close editors before moving. Restart the server after changing the folder.
3. In **AI Apps**, choose ChatGPT or Claude Desktop and click **Configure**. Quit and reopen that AI app. Repeat for the other app if you use both. **Needs updating** means the saved registration differs from the settings shown. **Configure** replaces the complete Concordium entry with this copy’s settings, even if it points to another checkout or profile. **Remove Configuration** removes only that entry. Neither action stops a running server.

   For manual setup, **File to edit**, **Settings** and **Test question** stay visible and copyable. Keep the absolute command and all arguments, including `--environment`. After manual edits, use the refresh button to check your settings.
   - [ChatGPT desktop and Codex](https://learn.chatgpt.com/docs/extend/mcp?surface=app) share `~/.codex/config.toml` by default. Open the file shown in **AI Apps** in a text editor. Add the settings at the end or replace the existing `[mcp_servers.concordium]` section. Alternatively, use **Settings → MCP servers → Add server** in ChatGPT. Name it `concordium`, select STDIO and enter the command and individual arguments. Restart ChatGPT.
   - In Claude Desktop, use **Settings → Developer → Edit Config** to open `~/Library/Application Support/Claude/claude_desktop_config.json`. Paste the full settings into an empty file. Otherwise, add or update `concordium` under `mcpServers`, preserving the other entries. Quit and reopen Claude. [Local Code sessions](https://code.claude.com/docs/en/desktop#mcp-servers-from-the-claude-desktop-chat-app) can load this entry too.
4. Open the world as GM with Concordium enabled. [Approve the pairing request](#4-connect-the-gm-tab) in the companion. If the world uses S3, open **Storage** to [connect your own key](#use-s3-for-a-campaign).
5. Open **Help & Troubleshooting** for setup, updates and connection fixes. **Open Server Log** opens the log file for this profile once the companion has started the server. Expand **Technical details** for the CLI, skills, profile, protocol and connections. **About Concordium** shows version, compatibility, copyright and the MIT license.

You can also configure the profile and client registrations from the command line. Open the companion afterwards to run the server.

```sh
node dist/server/cli.js settings
node dist/server/cli.js client-config configure chatgpt
node dist/server/cli.js client-config configure claude
```

Run only the line for each AI app you use. Replace `configure` with `status` to check the registration or `remove` to remove it. For a custom ChatGPT settings folder, launch Concordium with the same absolute `CODEX_HOME` as ChatGPT. The plain `client-config` command still prints the registration for manual setup.

Concordium checks the entire JSON or TOML file before saving. It leaves matching registrations alone. Before replacing an existing file it keeps a private copy under `client-backups` in the profile shown in **Help & Troubleshooting → Technical details**. Treat these backups as sensitive because they can contain other apps’ credentials. If the settings are invalid or change during the check, review the file and retry.

The installed app configures the client with absolute paths to its bundled Node and CLI. The development client runs `node dist/server/cli.js stdio` with those arguments. **Open the companion first.** AI apps share the running server and its GM connection. Reserve stdout for MCP traffic and use the direct Node command in the client. The active paired GM tab supplies the Foundry site. Concordium creates a private [campaign workspace](#manage-campaign-files) on first startup. Every connected client can use its local files. S3 is optional.

### 4. Connect the GM tab

~~~mermaid
flowchart LR
  AI["AI app"] <-->|MCP| C["Concordium companion"]
  C <-->|Local bridge| GM["GM tab with Concordium"]
  GM <-->|Game connection| F["Foundry server"]
~~~

Restart Foundry after installing the module. Open the world as GM and enable **Concordium** under **Settings → Module Management**. Allow local network access if prompted and keep the tab open. Load a scene to see the anvil at the bottom of the leftmost toolbar. Scroll down that column if needed. [Foundry module installation](https://foundryvtt.com/article/modules/)

**Pair once per site, world, GM and browser.** Open Concordium on the same computer and sign in as GM. Use HTTPS or a local loopback address. Allow local network access if the browser asks. The module contacts the companion automatically. A paired browser reconnects silently.

For a new pairing, Foundry shows a six-digit code. The companion opens a request even if its window was closed. Verify the **site**, **world** and **GM** against the game tab before entering the code and choosing **Pair & Connect**. Never send the code to an AI app. The code expires after five minutes or one attempt. Decline unexpected requests. **Cancel** in Foundry and **Decline** in Concordium stop prompts for this tab session. Click the outlined anvil to try again.

**Multiple GMs** can use the same world at once. Each GM uses their own computer, companion and GM login. One local server accepts one GM tab at a time. All AI apps using that server act through the same GM session. Another profile, browser, site, world or user requires a new pairing.

**Settings → Game Settings → Concordium → Access & Permissions** lets full GMs grant or remove access and revoke a saved browser. Full GMs have access by default. Assistant GMs need explicit permission. Players and trusted players cannot connect. Online means signed into Foundry. Match the browser identifier and last connection time to **Paired Worlds**. In the companion, **Forget** ends access on that computer. Revoking a browser in Foundry disconnects it. Disable a GM to prevent new pairings. To start over, use **Setup and connection help → Pair this browser**.

The browser and server use SRP-6a to prove both sides know the code, then a derived secret for future sessions. Commands and replies are encrypted and authenticated. The world stores permissions, browser identifiers, last connection times and library settings. Protect your browser profile and private server directory. Pairing trusts Foundry, other code running on its site, full GMs and the local account. It cannot protect against a compromised GM session. Revoking access leaves local files and independent S3 keys intact. Revoke those keys with the storage provider separately.

For CLI use, inspect `status` for `bridge.pending` and `bridge.paired`. Supply a JSON object with the pending `id` and six-digit string `code` to `pair` via standard input, or only the saved `id` to `forget`. Keep codes out of arguments and shell history. Check `status` again for the authenticated connection. These controls are unavailable to MCP tools.

| Anvil | Status | Click to |
| --- | --- | --- |
| Outline | Off | Try connecting, including after a timeout |
| Orange ring | Waiting for Concordium or Foundry | Stop trying |
| Solid green | Connected | Disconnect |

Under **Settings → Game Settings → Concordium**, each GM can change **Connect when I open this world** and **Keep trying to connect** for that world. The bridge starts automatically by default, including before pairing, and retries for five minutes after opening the world or losing a connection. After 30 seconds it shows a reminder and retries less often. Choose no retries, 1, 5, 15 or 30 minutes, or keep trying until you turn it off. A timeout ends the current attempt. Clicking to turn the anvil off also disables automatic connection for this GM and world in this browser until you turn it back on. Compatibility problems stop retries and open connection help. Reconnecting never repeats an interrupted command.

**When Foundry restarts**, leave the companion and AI app open. Local help and campaign files stay available. Game requests report **Foundry disconnected** until the GM signs back in or the game connection recovers. The anvil turns green again automatically for a paired GM with auto-connect enabled. A reload opens a fresh bridge connection. A brief game outage can recover on the existing connection. If a request was interrupted, check what was saved before retrying and preview any pending document changes or asset repairs again.

Connection settings are GM-only. Open **Settings → Game Settings → Concordium** to revisit the [setup guide](../module/setup.html) included in the ZIP. Check the world and system in the companion and confirm them in a new MCP session before editing.

The companion displays two separate indicators in every tab and in the Concordium menu. **Server running** means the local server is available. **Foundry connected** means the GM tab has connected and passed the compatibility checks. Confirm the world and game system shown alongside it. If the server is running but Foundry is disconnected, check the anvil in the GM tab. Local campaign files remain available while Foundry is disconnected.

In **AI Apps**, click the copy icon beside **Test question** and paste the question into your AI app.

> Use Concordium to call `describe_capabilities` and report the connected world and game system.

### Manage the local server

**The server runs only while the companion is open.** Closing the window leaves Concordium in the menu bar. Its anvil is solid when the server is running and outlined when stopped. Choose **Show Concordium** to reopen the window.

- **Stop Server** disconnects the GM tab and AI clients. It stays stopped until you choose **Start Server** at the top of any panel or relaunch the companion with automatic startup enabled.
- **Quit Concordium** also stops the server, even with Foundry, Claude or Codex connected. Finish ongoing work first. The server also shuts down if the app crashes.
- **To reconnect**, open the companion and check for **Server running**. If Foundry’s anvil is outlined, click it. If your AI app missed the connection, reopen it. AI clients cannot start the server.

After upgrading from a version with a background server, stop that server once and choose **Start Server** in the updated companion. Saved profiles and AI registrations still work. The former idle timeout has no effect.

Use `status` to check the profile, campaign root, connections and operation count. Use `stop` to stop the current server from the matching checkout and profile.

```sh
node dist/server/cli.js status
node dist/server/cli.js stop
```

Only one environment can run per user. Quit the old companion before switching to a different checkout or profile. Clients cannot join, replace or stop a different environment. `npm start` launches the companion. The standalone `serve` command has been retired.

### Game systems and switching worlds

Open one world and connect its GM tab. Concordium selects the bundled adapter from Foundry’s exact system ID and version. There is no system picker. In **Help & Troubleshooting**, check the system version and adapter status. With core-only support you can still work with journals, scenes, ordinary dice and basic actor or roster data.

This build targets **Foundry 14 only**. The D&D 5e adapter requires 14.367 or later in that generation. The [local test record](system-adapters/hardening.md) covers 14.371. Check what is enabled in your world before using a tool.

| D&D 5e release | What to expect |
| --- | --- |
| Stable 6.0.x and 6.1.x | Native operations that pass the session checks. Tested with 6.0.6, 6.1.0 and 6.1.2. |
| Stable 5.3.x | Partial support. Use Foundry for character setup, advancement, item activities and linked damage cards. Independent rolls, HP edits and typed damage remain available when their checks pass. Tested with 5.3.3. |
| Later stable 6.x minors | Provisional. Inspect the sheet and use core tools. No adapter actions or item overrides. |
| Other versions, including previews | Core tools only, provided Foundry can run the world and connect. |

For troubleshooting, open **Help & Troubleshooting → Technical details → Compatibility report**. Choose **Run compatibility checks** with your GM tab connected. **Copy report** includes build versions, rules profile, checks, available operations and selected active module IDs and versions. Review the report before sharing it. A listed module may affect play. Check what it already did before applying damage or effects. You can also ask the AI to return just `compatibilityReport` from `describe_capabilities`. Keep the full status and discovery responses private.

Foundry and game support are reported separately. Check `actions` and `core.checks` before changing initiative, status effects or turn order. Some systems have their own procedures and can restrict those commands.

In D&D 5e the world default can be 2014 or 2024. Check individual actor and item sources too, especially with imported material. Native Foundry rules control play. You still decide whether to roll saves, spend reactions, apply damage or select recipients for effects.

When changing worlds, disconnect the previous GM tab, open the next world and confirm its identity. Keep the same AI client registration. For live work, call `describe_capabilities` first and pass its `worldContext` on every subsequent game or live asset call. After any reconnect, get a fresh context and review the current world before continuing. The example inputs below omit that common argument. Local campaign tools and built-in help work offline.

Use the named tools shown for the current session. If the client cached its tool list, `adapter.operations` in discovery describes the same actions, schemas, revisions and audiences. Use `query_system` for a read or `invoke_system` for an action, with the advertised `operation` ID, `revision`, `input` and current `worldContext`. For a listed action with `eligibility: true`, use `query_system` with the same arguments and `eligibility: true` to check the specific subject without acting. For example, ask “Check whether this sentry can use the shortbow against the gate guard without firing it.” Read `result.status`. An `ineligible` subject has a reason. For `unknown`, inspect the current state. For `requires_decision`, consult the indicated person. Only `eligible` lets the operation proceed. A check reserves nothing. Concordium checks again when you authorize the action.

System replies separate `delivery`, `execution.status` and `result`. A confirmed reply can still report an unknown outcome. For `pending`, read `execution.pendingSteps` to find the original card, decision maker and manual instructions. After D&D damage or healing, `result.evidence` separates a confirmed HP change from a completed operation with no change and an unconfirmed outcome. For `partial` or `unknown`, inspect chat and resources before deciding what remains. Never repeat an unconfirmed use. An independent check does not fulfill a save on an existing card.

### Call of Cthulhu 7th Edition

The [CoC7 guide](../systems/CoC7/guide.md) covers the proof of concept tested on Foundry 14.371 with CoC7 9.2 and 8.18. Other stable 8.x and 9.x versions keep sheet inspection, with native check tools withheld. Check the reported era, Pulp and standby settings. The tests used the standard era with Pulp off.

> Ask Tomas’s player for a public Spot Hidden check. Wait for the player to roll, then tell me the degree of success.

Concordium uses `inspect_actor` to locate an existing skill, then `check_coc7_skill` to post a native standby card when player ownership and the Keeper’s settings allow it. To roll immediately instead, give explicit permission and use a compatible Keeper setting. The requested audience must match the Keeper’s chat mode. Resolve a missing skill on the sheet before proceeding.

> Eleanor has pushed her check in Foundry. Read the original card again and tell me what changed.

Use `inspect_coc7_card` with the original message UUID. A roll can achieve a regular success and still miss a Hard requirement. For Sanity, use the CoC7 percentile result on the witness’s card. The generic dice total can differ. The Keeper controls exposure, loss and further consequences in Foundry. Pushes, optional Luck and melee also stay in native controls.

> Ask Ruth to contest the harbormaster’s story, using Persuade against Psychology. Wait for each side and report their degrees of success.

With both skills verified, `start_coc7_opposed` posts one public card. Confirm the player is online before starting the dice in Foundry. CoC7 can roll for an absent owner. Review both results on that card and let the Keeper adjudicate.

> Leon’s First Aid succeeded. I confirm Ada’s burn qualifies and hasn’t been treated. Restore one hit point and verify it.

For an injured patient with positive HP and no active conditions, `apply_coc7_first_aid` checks the successful card, healer, revision and current HP. It reserves the card before healing. If interrupted, inspect the card and patient before doing anything else. The reservation prevents a second application through Concordium even when the outcome is uncertain.

### Dungeon Crawler Carl

Use the [Carl guide](../systems/dungeon-crawler-carl/guide.md) for independent worlds. Concordium has been tested with Carl 2.0.0 on Foundry 14.371. Other stable 2.x versions offer inspection only. Check the current operations when connecting.

> Prepare a delivery van with Mira as driver. Show me who is at the wheel before we roll a public Driving check to stop.

Use `inspect_actor` for the current sheet and revision. The adapter can set starting stats, create skills and attacks, assign a driver to an empty vehicle and roll native action cards. You decide hits and consequences. Give damage in points before resistance, one hit at a time. Give healing in whole Health Bar slots.

> Have Mira use Strength against Jo’s Strength. Show me how Jo sets the difficulty.

Carl handles raw stats, untrained skills and trained skills separately. Untrained checks keep the lower of two dice without adding a skill to the sheet. For an opposed check, only the crawler rolls. The card shows the difficulty. You can also choose acceleration, stopping or long-distance driving for one check without changing the vehicle’s settings.

> Kit earned the rescue achievement. Check the prepared rewards and claim the box. Leave it closed until I confirm the party is in a saferoom.

Award, claim and opening are separate decisions. After an interruption, inspect the achievement, box and inventory before proceeding. A reserved reward requires manual review. Check marked skills before an independent session or floor checkpoint. Ending a session adds a pending level. Use the native sheet for level-up and GM-screen progression.

### Built-in Foundry guides

Your AI app can read six core guides and three game supplements before you connect to Foundry. No separate skill installation is needed. For example, try “Use Concordium’s built-in help. I already wrote my campaign. How do I start a new Foundry world and import my notes? Advice only. Leave my game and files untouched.”

| Guide | Use it for |
| --- | --- |
| **Review** | Planning related changes, checking results against your instructions and recovering after an interruption |
| **Setup** | Starting or adopting a world, pairing a GM browser and assessing existing content |
| **Content Management** | Imports, concise journals, read-aloud text, private notes, actors, items and permissions |
| **Maps, Media & Handouts** | Maps, handouts, player access, scene activation and audio |
| **Combat & Gameplay** | Initiative, player requests, targeting, token placement and scene transitions |
| **D&D 5e** | Character planning, verification, setup and advancement, sheet details, checks, attacks, linked saves, spells, damage, HP and reactions |
| **Dungeon Crawler Carl** | Crawler, mob and vehicle sheets, action cards, Health Bar, achievements, loot and independent advancement |
| **CoC7** | Investigator skills, native player prompts, percentile checks, revised cards and Keeper decisions |
| **Storage, Backup & Recovery** | Shared libraries, asset changes, S3 setup, backups and recovery |

Your AI app can use several guides together. The example above uses Setup and Content Management. For a change involving several steps, try “Use Review and Content to plan these updates. Show me which entries conflict and how you would check them. Stop before applying anything.” Review is guidance for using existing tools. It does not create a saved plan or guarantee rollback. Reading a guide leaves your world and campaign files alone. If your app skips a guide, ask it to use Concordium’s built-in help.

The guides explain what the tools support and when a step needs the GM in Foundry. For example, the combat guide distinguishes a request for a player to roll from an instruction to roll on their behalf. Native prompts depend on the active adapter and the particular check.

The server loads these files from the app bundle or its own development checkout at startup. Restart it and reconnect your AI app after changing the compiled server or guides. Concordium leaves any skills installed separately in the AI app untouched.

### Optional Streamable HTTP

Off by default. Save a preference in the companion or with `configure --http` or `configure --no-http`. Start the server in the companion after saving. Configure `http://127.0.0.1:8765/mcp` with `Authorization: Bearer <token>`. Read the token from the private file named by `tokenFile` in `status`. Each checkout and profile has a separate credential. If upgrading from a build that used `http.token`, update the client with the new credential. Keep it out of chat, URLs and version control. To rotate, stop the server, remove that credential file and start the server again with HTTP enabled. The Foundry module uses a separate WebSocket on the same loopback port in both modes.

## Journal pages

Use `create_journal_page` with a world journal's `journalUuid`, a page `title`, a `format` (`plain`, `html`, or `markdown`), and the `source`. Foundry stores plain text as an escaped HTML code block so literal markup, indentation, and blank lines survive. HTML and Markdown pages use their respective built-in source editors.

`read_journal_page` returns the saved `format` and `source` for a `pageUuid`. Pass those back to `update_journal_page` as `format` and `expectedSource`, along with the revised `source`. If a GM changes a plain page into rich content, read it as HTML to retain its formatting. Foundry may normalize submitted HTML.

The first tool, `read_journal_title`, returns the world ID, Foundry version, and the title and UUID of the first entry in the world's journal collection. An empty collection returns `journal: null`.

Use `create_markdown_page` with a world journal's `journalUuid`, a `title`, and the `markdown` source to create a native Markdown page. It opens in Foundry's Markdown editor. After saving an edit there, pass the returned `pageUuid` to `read_markdown_page` to retrieve the current source.

To edit that page through MCP, call `update_markdown_page` with the same `pageUuid`, the source you just read as `expectedMarkdown`, and the revised source as `markdown`. The GM tab checks the expected source before submitting the update to Foundry.

## Show a handout to selected players

The delivery guide recommends lasting access for all campaign players unless you specify otherwise. For a single image, use a dedicated player-safe entry. Review its audience, including offline players, before approving any permission changes. The display operation below only contacts connected players. It never grants lasting access.

Find the journal or page UUID with `find_documents`, then call `list_handout_recipients` with that `handoutUuid`. It returns connected players, their IDs, and whether each can already observe the handout. Pass the UUID and your selected `userIds` to `show_handout`. Use a page UUID to reveal one clue from a larger journal.

By default, every selected player must already have Observer access. To reveal a private clue, set `temporaryReveal: true`. Foundry opens the handout on the selected clients and preserves the saved ownership settings. The response confirms Foundry accepted the request.

## Build a D&D 5e character

On supported D&D 5e 6.x worlds, try asking “Create a rogue named Nessa. Start with Dexterity 16 and Constitution 14. Use the Rogue class from the 2024 compendium. Bring her to level five, let me pick her skills and subclass, then check her HP and shortbow attack.”

The assistant creates a character and uses `inspect_actor` and `configure_character` for reviewed scores and proficiencies. `advance_character` starts the system’s native process. Finish any choices in the GM window before editing the sheet again. Ask the assistant to verify the saved class, level, features, equipment and spells. It can also prepare a leveled spell or set an agreed starting number of available spell slots within the sheet maximum. Handle multiclassing and level decreases in Foundry. Check available operations before starting. See the [D&D 5e guide](../systems/dnd5e/guide.md#build-a-player-character).

### Review a build without editing it

For an existing blank character, try “I want a fifth-level wizard with Intelligence 18. Check the Sage background and Wizard class. What would happen if I started at 16 and put two points into Intelligence from each source? Plan only.”

When advertised, `review_character` reads the proposed sources and flags the predicted 20. Unresolved choices stay visible. It never starts advancement or applies a correction. After the GM completes or cancels a build, ask “Check the saved sheet against my original goals, including prepared Hold Person and at least one available third-level slot. Report any differences without changing anything.”

Verification covers the supplied criteria. It cannot certify rules legality or predict every nested feature. See the [D&D workflow](../systems/dnd5e/guide.md#plan-and-verify-a-character).

## Prepare a scene and run an encounter

Call `describe_capabilities` to identify the connected world and game system. Use `describe_document_type` to see supported fields, their live Foundry types, and the required parent. `find_documents` searches by name and returns UUIDs with pagination. For example, search for a `JournalEntry` by name, then list its `JournalEntryPage` children using the entry's UUID as `parentUuid`. Use `read_document` to fetch selected fields.

1. Create a `Scene` with `apply_document_batch`. Pass the returned scene UUID as `parentUuid` to create `Token`, `Wall`, and `AmbientLight` documents. Use `find_documents` with type `Level` to get the scene's level IDs.
2. Update a token by UUID. For example, pass `{"sight.enabled":true,"sight.range":60}` as the update's `data`. Dotted paths allow edits to individual settings.
3. Create a `Combat` using the scene ID, then create `Combatant` documents under its UUID. Each linked participant takes the actor ID, token ID, and scene ID. Use `invoke_action` on the combat UUID to roll initiative, start combat, or advance one turn. Foundry and the installed game system handle the rolls and turn transitions.
4. A batch runs in input order and stops at the first error. Its indexed results identify completed operations and their UUIDs, failures, and operations that never started. If the GM tab disconnects or times out during a write, that operation is marked `unknown`. Inspect the world before retrying. A new GM connection requires a new request.

If a token stops partway, the batch can report `partial` with the observed position and, on the viewed grid, distance to the requested destination. Verify movement spent before continuing. A rejected move may already have changed the map.

For visible props like a lantern, create a scene `Tile` with `texture.src`, position, dimensions and level IDs. Pair a change to the light with an update of the tile image. Check both results if the batch stops.

For character dialogue, ask “Have Nessa say ‘Hurry, Orin!’ in public chat.” The assistant can use `post_chat` with her token as `speakerUuid`. The GM remains the author. D&D skill rolls can show the named skill and character together.

After a D&D Hold Person cast, ask “Check the original card and show who still needs a save.” Where available, `inspect_save_card` reads each target’s progress. The GM can authorize one `resolve_save_step` at a time, including a repeat save and removal of the matching paralysis. Confirm each result before advancing.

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
2. **Equip an actor.** Use `give_actor_item` with a world actor UUID and a world or compendium item UUID to make an inventory copy. Each call creates one item. List/edit that inventory with the document tools using type `Item` and the actor UUID as its parent. When `adapter.itemOptions` is advertised, include supported fields in `overrides`. For example, give a stack of arrows with `"overrides": {"quantity": 12}`. Use `equipped` only on item types that support it. `inspect_actor` returns the carried items, current HP, AC and available check keys. A scene token UUID selects that token’s effective actor. If a system field cannot be read, look for `extensionIssues` on the affected record. Use the subject UUID, field, zero-based index when present and suggested next step. In D&D 5e, a spell like Feather Fall can have a standard slot option and a separate limited use. Choose the standard activity explicitly to spend a slot or handle an option marked `requiresNative` on the sheet.
3. **Place and register the participants.** Call `stage_encounter` with the scene UUID, name, stable key, and an ordered array of placements. Each placement needs a world actor UUID and scene pixel coordinates. Optional fields include `name`, `levelId`, `hidden`, and `actorLink`. Omitted settings come from the actor prototype and Foundry defaults. Set `actorLink: false` for independently woundable scouts. The response pairs each token UUID with its combatant UUID. The encounter waits for the GM to start it. If staging is interrupted, retry the same key with the original placements. The module finds completed placements and fills in the missing tokens or roster entries.
4. **Check the scene.** `check_scene_readiness` inspects journal and page targets, enabled teleport behaviors, and combatant references. Add `readers: [{noteUuid, userIds}]` to check who can open a particular clue. Results identify the affected document and the missing reference, disabled player, or permission. Run it again after a fix. Add [scene expectations](#check-sight-and-movement) to catch blocked sight or unexpected gaps before a player playtest.
5. **Roll and share.** `roll_dice` takes a Foundry formula. `roll_actor_check` takes a D&D5e actor or token UUID, a kind (`skill`, `ability`, or `save`), and a key such as `prc` or `wis`. The combat guide recommends an explicit public audience for ordinary GM rolls and confirmation before revealing hidden creatures. Shared D&D checks show the chosen token or character as speaker and keep the GM as author. Both tools roll immediately and return privately to MCP if the caller omits `audience`. To share only a clue from a private table draw, pass the selected text to `post_chat`. Use `{"kind":"public"}`, `{"kind":"gm"}`, or `{"kind":"whisper","userIds":["…"]}`. `list_chat_recipients` returns user IDs and connection status. Foundry’s chat history retains whispers for offline players.

For example, stage three placements with the same `actorUuid`, distinct coordinates, `hidden: true` and `actorLink: false`. Inspect the first returned token and pass its `subjectUuid`, observed `expectedHP`, and desired `hp` to `set_actor_hp`. A linked token shares the world actor’s HP.

## Find and reposition a clue

1. Call `search_campaign` with `{"query":"three lantern flashes","match":"any"}`. The results rank journal pages by the number of matching terms and include excerpts, document links, and separate lists of page pins and journal pins. Use `match: "all"` to require every term. Supply `readerIds` to check who can open the page and read the excerpt.
2. Select a pin and pass its scene UUID and level ID to `preview_scene_map`. Add `proposals: [{uuid, x, y}]` to see a proposed placement alongside the original. The GM receives a PNG and exact scene coordinates. Hidden tokens are included. Rendering a proposal changes nothing in the world.
3. Call `preview_document_updates` with `updates: [{uuid, data: {x: 1450, y: 1250}}]` to see the old and proposed values. Pass its `previewId` to `use_update_preview` with `operation: "apply"`. If a selected field changed in the meantime, apply skips that document and reports the conflict.
4. Use the same ID with `operation: "undo"`. Each field is restored only if its current value still matches the applied value. Supply `fields: [{uuid, path: "x"}]` to undo a selection. Document previews cover existing fields in the current GM session. After a reload or reconnect, inspect the saved state and preview any remaining edits again. An `unknown` result means the write could not be confirmed. Read the document before making a fresh preview. These checks use the values visible to the GM tab immediately before each write.

For a locked gate and a separate window, ask “Let the lookout see through both, keep movement blocked and leave the gate locked. Show me the proposed edits first.” Apply only the approved fields. A conflict on the gate can leave the window updated. Check each result, reread the lock and test both sightlines with `check_scene_readiness`. Hold any reveal that depends on a failed check. A GM prediction alone cannot confirm the player’s view.

## Run a combat round

Module 0.7.0 and the matching server add native combat controls. Check `describe_capabilities` for `native_play`. The combat guide prefers native activities and keeps manual rolls available for unsupported steps.

**Choose the creature.** Ask “What spell slots does Mara have left?” Pass `{"name":"Mara"}` to `inspect_actor` for a unique world actor, even off the map. If names repeat, use `find_documents` and pass the chosen `subjectUuid`. For a specific creature on the map, pass its Token UUID so you see its own items, HP, effects and slots. Linked copies share actor state.

**Inspect the sheet.** Find HP at `extensions.dnd5e.hp` on an actor or roster entry. On each inventory item look under `extensions.dnd5e` for `activities`, `quantity` and `rules`. Core identity and inventory UUIDs stay on their original objects. D&D5e summaries include slot pools, defenses, resources, uses and recovery, item activities, attack options and spell details. For more, request `detail` of `system`, `effects` or `item` (with an owned `itemUuid`). Large results return JSON fragments. Repeat with `offset` set to `nextOffset` until it is null and join the fragments. These reads can include GM notes. They cover document data and selected calculated values. Module flags, custom panels and values calculated only by the sheet UI may be missing.

**Read a saving throw.** With the active D&D adapter, look for `structured_saves` in `describe_capabilities`. Ask “Which save does Ice Knife require, and what happens on a success?” In the Shard Explosion activity, `save.abilities` lists the defender’s choices and `save.dc` gives the current difficulty. For a wizard, the DC can come from Intelligence while the target rolls Dexterity. `save.dcCalculation` and `save.dcAbility` describe how the source sets the DC. Fixed and custom DCs use `formula` with `dcFormula`. On older modules, check the item detail or native card before using a text label.

The explosion's `damageOnSuccess` of `none` means a successful save avoids the cold damage. The piercing damage from a hit still counts. Other activities can specify `half` or `full`. Check the activity’s damage parts and each effect’s `onSave` setting separately. An activity with no damage parts can still have a default damage setting.

Use the native save card for activity-specific bonuses and linked results. A separate `roll_actor_check` with `kind: "save"` rolls the chosen ability on the defender. It does not apply the activity’s `rollBonus`, record a result on its card or resolve effects. Use Foundry’s dedicated controls for concentration and death saves.

Wait for the linked saves before applying damage. **Check effects separately.** On D&D5e 6.1.2, Hold Person can leave everyone checked even after a successful save. In Targeted mode, uncheck successful defenders on the spell card itself before applying paralysis. Changing the GM’s canvas targets leaves those checkmarks in place.

**Choose targets.** `inspect_token_selection` distinguishes selected tokens from targets on the GM canvas. `set_token_selection` takes the viewed `sceneUuid`, a `kind` of `selected` or `targeted` and the complete list of `tokenUuids`. An empty list clears that set. Use the token layer for selection. Foundry broadcasts changes to targets, even temporary ones. Check for hidden creatures before targeting.

**Use an item.** For “Have Mara cast the spell using a third-level slot on my current target”, inspect the exact token first. Call `use_activity` with its `subjectUuid`, the spell's `itemUuid`, the chosen `activityId` and `spellSlot` such as `spell3`. For a weapon, use its available `attackMode` and `ammunitionId` when applicable. Spells, consumables and features need a usable D&D5e activity. Only act for a PC with explicit authorization.

- Omit `targetUuids` for current targets. An explicit list temporarily replaces them. Concordium restores prior targets when the GM has left them unchanged and the scene and tokens are still available.
- For melee use the weapon's reach. For ranged or thrown weapons check normal and long range separately. Once you've established an advantage or disadvantage source, include `advantage: true` or `disadvantage: true` on the attack. The system combines these with native modifiers. Check special features, range and nearby enemies yourself.
- With `attack_details`, read `result.attackRolls` for the kept d20, actual mode, critical and fumble flags, message UUID and per-target results. Use the linked usage card for damage. Its preview follows the recorded attack targets even after the GM's targets are restored. Verify recipients and any reactions before applying damage once. Cards from older builds still require particular care.
- `mode` defaults to `auto`. Clarify missing choices in chat or use `dialog` for native configuration. Watch the GM tab for prompts, including template placement and concentration choices. The activity card and supported attack roll default to `audience: "self"`. Choose `gm` or `public` to share. This setting does not hide canvas targeting or control subsequent actions in Foundry.
- A successful use can spend resources. Check the card for remaining rolls, saves, damage or effects. If a dialog closes, the connection drops or the result is uncertain, check chat and the actor before retrying. An attack roll can be cancelled after the item was used.

**Place an area spell.** “Have the pyromancer cast Fireball” leaves placement to the GM. Choose **Place Measured Template** in Foundry, then click the map. If the card appears but placement is canceled, check the slot and use the card’s template control. Casting again could spend another slot.

When the D&D5e adapter offers `preview_template`, try “Center Fireball five feet behind Guard #3” or “Catch as many goblins as possible while keeping our party outside.” Concordium previews the center, range, everyone caught and any bystanders before `cast_template` spends a slot. Behind means away from the caster. Search considers square centers and intersections. Tell Concordium who counts as party and review any uncertain identities. The Region is visible to players even with a private card.

“Catch the first three guards but spare Mira” automatically considers Sculpt Spells when the caster is eligible. The preview names anyone relying on it. Confirm the caster can see them before casting. Protected creatures remain inside the circle and are omitted from save and damage recipients. Say “keep Mira outside the blast” for strict placement. Review the linked card before resolving saves and damage. Directed placement currently covers fixed Fireball-style spheres on flat square maps in feet. Use the native dialog for other shapes and special rulings.

View the encounter’s scene. When ready, use `combat.start` through `invoke_action` to activate that encounter and start round one. Call `inspect_encounter` with a combat UUID to check the scene, whether the encounter has started, whether it is active and viewed in the GM tracker, turn order, initiative, HP, temporary HP, conditions and D&D5e concentration. The first inspection starts tracking changes in this GM tab. Later inspections show up to 250 changes observed during the current round.

For a controlled token, `inspect_token_selection` also reports `movement.recordedCost` when Foundry has movement history. The GM can move beyond speed. Ask Concordium to check the route and flag opportunity attacks before a creature leaves reach. You can also authorize a standing choice such as “Have the guards take eligible spear attacks when enemies leave their reach.” This guidance applies when Concordium helps with a move. It does not monitor the canvas in the background.

Use `set_initiative` to correct a combatant’s initiative, or `invoke_action` with `combat.previous_turn` to step back. Use `set_condition` with an actor or token UUID and a condition ID from the overview. In D&D5e, `apply_actor_damage` takes a positive amount and a damage or healing type from the overview. The system applies resistance, temporary HP and healing rules. Pass the token UUID when two unlinked tokens represent separate creatures.

To finish, pass `name: "combat.end"` and the encounter's `combatUuid` to `invoke_action`. Confirm in Foundry. Concordium checks whether that encounter left the tracker and leaves the scene and tokens in place.

## Duplicate or cue a scene

Use `clone_scene` with a source `sceneUuid` and new `name`. Foundry duplicates the scene with embedded documents, including placed tokens. The copy starts inactive and outside scene navigation. Check inherited permissions before sharing. Existing links to actors remain in effect, so changing a linked creature can change the original actor. The response gives the new scene and token UUIDs.

Use `switch_scene` with `operation: "view"` to inspect a scene or level privately as GM. When the players should move, use `operation: "activate"`. Find a `Playlist` by name and list its `PlaylistSound` children with `find_documents`. Call `control_playlist` with a playlist UUID, an optional sound UUID and `operation: "play"` or `"stop"`. To reveal a clue at the same moment, follow with `show_handout` for the intended players. Scene lighting changes use the existing document tools.

## Bridge updates

The companion, server and module share a product version and build number. For example, **About Concordium** and the module's **Setup and connection help** show `0.8.0-dev` build 4. Foundry shows the same build as `0.8.0.4`. The last number orders updates even when a prerelease label changes.

This checkout uses **bridge protocol 5**. Install the module and companion from the same build. Older development builds can show the same module version with an earlier protocol. Keep the two sets of packages separate. A protocol mismatch prevents a live connection. A mismatched system package leaves the core available. Rebuild and restart both sides if the adapter is missing after an update. The development checkout has its own registration. You can select the same campaign folder as before. Avoid simultaneous writes from two checkouts.

### Update a development installation

1. Run `npm run package:module` in the same checkout as the companion. Back up the installed module folder. Replacing the world module with one built by a different checkout requires a fresh pairing for each GM.
2. Finish pending writes and tell players before restarting. In Foundry, choose **Settings → Return to Setup**. This signs everyone out. Have administrator access ready to launch the world again.
3. With the world closed, use the host’s file manager to replace the contents of `Data/modules/concordium` with the contents of `dist/concordium.zip`. Check that `module.json` sits directly in that folder. If you already verified the upload, skip this step.
4. In **Setup → Game Worlds**, launch the same world and sign back in as GM. If the local server or bundled skills changed, stop the local server, quit the old companion and run `npm run companion` from the same checkout. Reconnect your AI app.
5. Verify the version in **Settings → Module Management** and compare it with **Module** under **Help & Troubleshooting → Technical details** in the connected companion. Both should match the version in the uploaded `module.json`. Ask your client to call `describe_capabilities` and confirm the world, system and `moduleVersion` before editing. Coordinated builds also report the running module's `productVersion` and `buildNumber`.

**If the versions disagree**, check the host and the module folder first. Module Management shows the version Foundry loaded. The companion reports the code running in the connected GM tab. Uploading the files alone can leave both showing earlier versions. If Module Management still shows an old version after relaunch, restart Foundry through the host’s controls and open the world again. If only the GM tab is stale, reload it without using cached files.

**If compatibility checks fail**, follow the companion’s update guidance. Replace older modules such as 0.2.1 that predate the protocol check. An older GM module may show only a generic warning. Inspect the world before retrying any unconfirmed write. Concordium does not replace files automatically. Keep development builds separate from registry installations.

## Troubleshoot the connection

Run `node dist/server/cli.js status` with the same `--profile` as the client. It reports the profile path even if the server is stopped. Check `server.log` there for background startup errors. For a stale registration, run `client-config` again in the intended checkout. For HTTP, check `--http` and the current profile’s credential. Restart the server in the companion after editing settings, then reconnect the client and GM tab. After source changes, rebuild and restart, then reinstall the module if its files changed.

If the client lists tools but reports a disconnected GM, check the anvil in Foundry. Click it if it’s outlined without a ring. Each local server accepts one GM tab at a time. If the connection fails, check the exact game origin, browser local-network permission, and the browser console for WebSocket or content-security-policy errors.

If Concordium is already in use, check the GM and world in the companion. A returning browser can reclaim its own disconnected session. The companion checks whether the old tab still responds and protects pending requests. To switch from a responsive tab, finish any work there, disconnect its anvil and click the anvil in the intended tab.

## Check a scene or roster

Ask for a specific Foundry check, such as “Can the substitute player control the familiar and see through its token?” Your AI app handles session plans and recaps. The [built-in guides](#built-in-foundry-guides) cover permissions and party placement.

`check_scene_readiness` accepts an optional `levelId` and `roster`. Each entry pairs a `userId` with a `subjectUuid` for a PC or companion. An actor UUID considers all copies in the scene. A token UUID checks exactly that copy. Set `needsControl` or `needsVision` to false for an NPC or prop when appropriate. Inspect each candidate's issues and the player's connection state. Place a missing PC or familiar with `place_actor_token` using the scene UUID, actor UUID, coordinates, optional level and a stable key. A retry with the original arguments returns that same token, including any later GM movement. A ready candidate meets the requested document checks. Confirm actual lighting and sight on a player canvas. In D&D5e, `inspect_actor` also reports effective passive scores, senses and spells with the system's preparation value and casting method.

### Check sight and movement

Ask “Can the scout see the prisoner through the bars while the gate still blocks movement?” View the intended level privately as GM. Pass its `sceneUuid` and `levelId` to `check_scene_readiness` with these `expectations`, substituting exact token UUIDs.

```json
[
  {"fromTokenUuid":"Scene.s.Token.scout","to":"Scene.s.Token.prisoner","kind":"visibility","expected":"visible"},
  {"fromTokenUuid":"Scene.s.Token.scout","to":"Scene.s.Token.prisoner","kind":"movement","expected":"blocked"}
]
```

For a hidden reserve expect `obscured` and confirm `targetHidden`. For wall geometry alone use `sight`. Both `movement` and `sight` accept `clear` or `blocked` and can target a point such as `{"x":850,"y":450}` in canvas pixels. These test a single straight segment. A blocked segment may have a route around it.

Each prediction reports `match`, `mismatch` or `unknown`. Check findings for unresolved expectations. No tokens move and no scene switches during the check. Confirm lighting, vision range, detection and shared sight on a player client. The GM check always returns `playerViewVerified: false`.

## Manage the asset library

Connect the GM module from this checkout and check `describe_capabilities` for the expected world, `assetProtocol: 1` and `assetInventory: true`. If the bridge needs an update, follow [Bridge updates](#bridge-updates). Call `asset_library` with `{"operation":"capabilities"}` to see the provider, managed root and limits. The default Foundry File Browser uses `campaign-assets-<world-id>/` in Foundry Data. You can leave the local workspace empty. No cloud account or sync is required.

### Upload a scene background

1. Call `upload_campaign_asset` with `{"destination":"s01/vtt/scenes/oar.png"}`. Select the file in the GM tab. Poll the same tool with `{"requestId":"<returned ID>"}`. Keep the same campaign and GM tab. To cancel, include `"cancel":true`. Requests expire after ten minutes.
2. With a [local workspace](#manage-campaign-files), you can instead send `{"campaign":"Harbor","localPath":"s01/vtt/scenes/oar.png"}`. This reads `Harbor/s01/vtt/scenes/oar.png` under the campaign root, preserving the relative path unless you set `destination`. Keep drafts in a local `working/` subdirectory. Only selected files are transferred.
3. Use the returned `reference` for the scene background. Use the relative `path` with `asset_library`. For example, `{"operation":"list","path":"s01","query":"oar"}` searches recursively. Use `stat` for size and SHA-256, or `download` with the file path for a GM browser download. Set a new workspace `destination` to save there instead.

The chooser supports images, audio, video, PDFs, models, fonts and selected text formats. Match the destination extension to the selected type. Host limits still apply. The bridge transfers chunks without putting file contents in chat. Allow space for temporary files and a full browser blob. Set optional per-campaign `warnBytes` for transfer review and `maxBytes` for a hard file limit.

Identical uploads reuse the existing file. On a conflict, show the GM the current and proposed versions. Skip, choose another name, or repeat the same request with the returned `review` after approval. S3 uses a conditional write and reports native version IDs when available. Without confirmed versioning, review the rollback warning before overwriting. FilePicker requires a different name. If a write returns `unknown`, inspect the destination before retrying.

### Use S3 for a campaign

Foundry files are the default. For a shared S3 library, set up the bucket once on the Foundry server, choose it once per world, then give each GM a separate limited key. Keep the server key, GM keys and backups out of chat and source control.

#### Connect Foundry’s File Browser

1. Check whether **Amazon S3** in Foundry’s File Browser already lists the bucket. If it does, skip to [Choose the world library](#choose-the-world-library).
2. Give Foundry its own key limited to this bucket. Allow listing and reading, plus uploads if needed. Restrict anonymous listing and writes. For browser delivery, allow the Foundry site’s exact origin (scheme, hostname and optional port) to use GET and HEAD in the bucket’s CORS settings. This does not make private objects readable.
3. Follow [Foundry’s S3 setup](https://foundryvtt.com/article/aws-s3/). Back up the server configuration first. Create **`Config/aws.json`** privately, or preserve the existing entries if the server already uses S3. **Never overwrite `options.json` with this file.** Use the provider’s signing region and service address. Omit `endpoint` for standard AWS. Include the explicit bucket list so a limited key can work without listing the entire account.

```json
{
  "buckets": ["example-harbor"],
  "region": "us-east-1",
  "endpoint": "https://storage.example.com",
  "credentials": {
    "accessKeyId": "FOUNDRY_KEY_ID",
    "secretAccessKey": "FOUNDRY_SECRET"
  }
}
```

4. In Foundry Setup, set **AWS Configuration Path** to `aws.json`. Save, restart the Foundry **server** using your host’s controls, then rejoin as GM. A world reload alone may leave the old settings active. Check that **File Browser → Amazon S3** lists the bucket and opens its contents. An empty folder is fine.

#### Choose the world library

1. A full GM opens **Game Settings → Concordium → Campaign Storage** and selects **S3 in Foundry**. Concordium reads the service address and offers the buckets in Foundry’s File Browser. It preselects a single bucket on first setup. Only the selected library goes to paired companions.
2. Enter the **signing region** from the provider. Foundry does not share this with the module. Optionally choose a folder within the bucket, such as `harbor/maps`. Under **Advanced settings**, set a custom public address or enable path-style addresses only if the provider requires them.
3. Review **Advanced settings**. For new DigitalOcean Spaces and other custom S3 connections, Concordium requests public read access on each new upload. Amazon S3 defaults to bucket policy because new AWS buckets normally disable per-file ACLs. If your provider uses a policy or CDN, turn off **Request public read** and make sure the asset URLs work without credentials. Anyone with a public link can open it, even for art in private GM notes. Keep listing and writes restricted.
4. Click **Save**. Concordium checks that Foundry can open the folder before reconnecting GMs. Changing this setting leaves existing files and their permissions alone. If a saved bucket disappears, Concordium keeps the choice until a GM selects a replacement.

#### Connect each GM

In the paired companion, open **Storage**. The shared details appear automatically on first setup. The current campaign appears first. Expand **Other saved campaigns** to manage unrelated connections. If the world has no associated campaign, select **Choose Campaign**. Check the service address and bucket with your provider. Select a local campaign from the list or choose **New Campaign** to create a folder. Local folder names can differ between GMs. Enter your own limited key for that bucket. Choose **Test Bucket**, then **Save**. Finish work before accepting a server restart.

**Test Bucket** checks that your key can list files and anonymous visitors cannot. It also tries to read one existing file at the delivery address without credentials. If the folder is empty, test again after uploading a non-sensitive image. A denied read can mean an older file is still private. The test does not upload anything or verify browser CORS. To verify the full setup, ask your AI app to check the world and asset library. Look for `provider` set to `s3` and `pickerAccess` set to `readable`. Upload a disposable image, open its folder in the native File Browser and verify player delivery separately if intended.

#### Change a saved connection

- **Edit** opens the saved details for that campaign. Leave either credential field blank to keep its saved value. Verify a changed service address independently before confirming reuse of saved credentials. Test again and save.
- **Match Foundry Settings** checks the saved key and changes how the companion uploads new files. This one-click action appears only when upload permissions are the sole difference. It keeps the server running. For other differences choose **Review Foundry Settings**, check the destination, test and save.
- **Add Campaign Storage** connects another campaign without affecting the current one.
- **Remove Configuration** removes just that local mapping and its saved credentials. Your files, bucket, provider keys and Foundry settings stay in place.

#### Fix existing files

Choose **Fix Existing Files** in Storage. Pause uploads and edits before confirming. **Fix Entire Bucket** makes eligible private files readable by anyone with a link, including files outside this campaign and assets used only in GM notes. If your connection specifies a folder, choose **Fix Campaign Folder Only** to limit changes to that folder and its subfolders.

The companion processes every batch automatically and reports verified changes, already public files, skips and problems. **Stop After This Batch** leaves completed changes in place. Unsupported file types and restricted paths such as recordings and transcripts are skipped.

The companion rechecks each private asset and changes its individual read permission only when the owner has the sole grant. A blocked link can also indicate delivery or provider settings. Review those with your provider when the companion cannot safely change access. It leaves bucket policies, listing permissions and custom grants alone. Versioned objects use the reviewed version where available. Unversioned objects can still change during a permission update. If the outcome is unknown, check the provider before trying again. Verify player access separately in Foundry.

**Troubleshooting**

- **No Amazon S3 tab** — Check the configuration filename, JSON and server restart. If Foundry logs “Failed to determine S3 endpoint”, check the service address, bucket name and Foundry key.
- **Bucket or folder missing** — Check the list in `aws.json` and Foundry’s permission to browse it. Reopen Campaign Storage or click **Try again**. Avoid granting account-wide access.
- **Signature mismatch** — Verify the signing region and recopy the matching ID and secret for the affected connection. A File Browser failure involves Foundry’s key. A failed companion test involves that GM’s key. Regenerate only a lost or compromised secret, then update the affected connection.
- **Players see a blank image** — Check the actual image URL, read permissions and CORS from a player browser. A successful GM listing alone does not verify delivery.

If the settings differ or the access check fails, shared asset operations are unavailable. There is no fallback to another bucket or Foundry files. Resolve the mismatch in Storage. Journal work, local campaign notes, recordings, transcripts and private backups stay separate. Listing and checking existing local backups works offline. Storage policy applies to Concordium’s asset tools. It cannot restrict what a GM does directly in Foundry or through their provider.

#### Guided DigitalOcean Spaces setup

For instructions and your copyable Foundry origin, open **Help & Troubleshooting → Set up DigitalOcean Spaces**. You can also ask your AI app, “Use Concordium’s built-in help to walk me through setting up shared storage.” Keep your keys out of chat.

1. In the intended team and project, [create a Standard Storage bucket](https://docs.digitalocean.com/products/spaces/how-to/create/). Choose a nearby region and a unique name. For a test, leave the CDN off and keep file listing restricted. Review [pricing](https://docs.digitalocean.com/products/spaces/details/pricing/) before creating it.
2. In the bucket’s [CORS settings](https://docs.digitalocean.com/products/spaces/how-to/configure-cors/), add the **Origin** copied from Concordium and allow GET and HEAD. This lets browsers request assets from your Foundry site. Connect the intended world first so the companion can display its origin.
3. [Create a limited access key](https://docs.digitalocean.com/products/spaces/how-to/manage-access/) for Foundry with **Read/Write/Delete** on this bucket alone. Save both parts privately. Follow [Connect Foundry’s File Browser](#connect-foundrys-file-browser) with your regional service address (for example, `https://nyc3.digitaloceanspaces.com`) and signing region `us-east-1`. Choose the same bucket and signing region in Campaign Storage.
4. Issue a separate limited key for each GM. On each computer, open **Storage** and choose the campaign for the connected world. Verify the address, select a campaign and enter that GM’s key pair. The eye icons reveal one field at a time. Both keys hide when you switch apps, test or save.
5. Select **Test Bucket**. Concordium checks that the key can list files and anonymous visitors cannot. Editing any detail requires a new test. After a successful test, finish pending work and choose **Save**. Confirm the restart if prompted. Concordium repeats the checks before saving the key in your private profile’s owner-only settings file, outside the campaign folder. It leaves existing mappings intact and makes no changes to the bucket. Leave [object versioning](https://docs.digitalocean.com/products/spaces/how-to/enable-versioning/) off for a disposable test. For a real campaign, consider enabling it separately through the Spaces API so you can recover overwritten or deleted assets.
6. **Storage** shows each saved campaign and hides its credentials. Use **Test Bucket** to retest a saved connection while the server is running. Choose **Start Server** if needed and reconnect your AI app. Wait for a solid green anvil. If it’s outlined without a ring, click it. Ask the app to verify the intended world and check the campaign’s asset library. With a non-sensitive test image, verify uploads and player access. The initial check cannot verify write access, the key’s complete permissions or browser delivery.

The companion uses `storage test CAMPAIGN` for saved connections. For new connections it runs `storage test-bucket` to test and `storage connect-bucket` to verify and save, each with a JSON object on standard input containing `campaign`, `bucket`, `region`, `accessKeyId`, `secretAccessKey` and a Boolean `publicUploads`. Include `endpoint` for a custom service and supply `prefix`, `publicBaseUrl` and `forcePathStyle` when needed. Use the signing region for `region`. Keep credentials out of command arguments and shell history. No administrative key or API token is needed.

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

For Spaces, the endpoint selects the datacenter. The [JavaScript SDK](https://docs.digitalocean.com/products/spaces/how-to/use-aws-sdks/) uses `us-east-1` for signing in this example. For AWS, use the service address shown in Campaign Storage or omit `endpoint` for the matching regional default. Use a scoped read policy only for assets intended to be public. Prefer one bucket per campaign. A shared bucket requires disjoint `prefix` values. Optional `publicBaseUrl` is the bucket URL before that prefix. Strongly restrict each application's credentials to its required bucket or prefix. Deny anonymous listing and writing. **Anyone who knows or guesses an asset URL can read it**, even when its Foundry document is GM-only. Keep confidential files and backups elsewhere.

Every startup loads the profile’s storage configuration alongside its campaign workspace. Restart after config changes. Specify `campaign` on calls when using multiple libraries. Direct S3 requires a paired GM and the matching world library. If the picker can access the same location, both see current objects on the next listing. There is no resync step.

The [built-in storage guide](#built-in-foundry-guides) covers provisioning, checking access and rotating keys with the native CLI. Run `node dist/server/cli.js storage check Harbor` to audit a configured library. Neither cloud CLI is required.

With the GM connected, `asset_library` checks whether Foundry’s File Browser can list the configured S3 bucket and prefix. `pickerAccess` reports `readable` for a successful listing, `unavailable` for a failed listing, or `unverified` without a compatible GM connection. This checks browsing only. The paired server can use its own matching S3 key even if Foundry’s picker cannot browse that bucket.

The read-only audit compares anonymous listing, a sample asset read and optional versioning expectations. Review `differences` and `unverified` separately. Set an explicit read expectation when the bucket’s policy differs from the audit default of anonymous reads. Set `expectedPublicRead` or `expectedVersioning` in the campaign storage settings to customize the audit. The audit tests the configured delivery URL and reports a separate origin read when using a custom hostname. Results cover only the tested requests and sample object.

Only with approval to test writes, run `node dist/server/cli.js storage check-write Harbor`. This also attempts an unsigned, create-only PUT of a unique empty object at the bucket endpoint. If accepted, it checks the object's identity before conditional cleanup. Check `writeProbe.cleanup` for any object requiring inspection. A versioned bucket may retain the probe version. The default `check` never attempts a write.

### Move assets and repair links

Ask “Which artwork, maps and sounds can we move to S3, and what would I need to fix by hand?” With the GM tab connected, run `asset_references` with `{"operation":"readiness"}`. This works before configuring the bucket. It reads saved references without copying files, testing access or editing the world.

- **Supported** lists local references Concordium recognizes. One image can have several uses. A prototype token and a token already on a scene can each have their own **Dynamic Token Ring → Subject Texture** and turn marker. Empty overrides stay empty.
- **Unresolved** identifies items to inspect, including wildcards, locked compendiums, custom fonts, unfamiliar fields and possible module settings. Change the world background in **Foundry Setup → Edit World**.
- **Excluded** includes package assets, remote URLs, chat history and macro code. Concordium can update a macro’s icon without changing the script.
- **Unscanned** lists omitted packs, errors and whether the report was cut short. Include the compendium IDs in `packs` when you need those checked too.

The repair preview also covers door animations, drawings, combatant and group artwork, unlinked token actor images, card backs and faces, adventure covers, supported rich text, literal token artwork overrides in effects and global or actor-type turn markers. Check world defaults carefully because they can affect many tokens. If a card face or effect change is edited or reordered after preview, Concordium skips that array. Preview again to include the new version.

Concordium treats local links like `art/rooker.webp?v=3`, `art/rooker.webp?cb=42` and `art/rooker.webp?1738471044` as uses of one file. A preview for any one of them includes all recognized variants. The copy uses the underlying filename. Repair drops cache tags and keeps recognized anchors such as `#page=3` and `#t=15,22`. Undo restores each exact original link. Changing even a version tag after preview causes a conflict. Signed URLs, unfamiliar parameters, image transformations and remote queries require manual review.

Use `asset_library` with `folder` to create a directory or `copy` to duplicate a file without editing documents. For `move` or `rename`, provide `path` and `destination`, review uses and repeat with `review` to copy and verify. To migrate Foundry assets to S3, use `migrate_assets` with a `scene` UUID or explicit Foundry Data `paths`. Review the transfer before copying.

Clients requesting MCP progress receive updates as files are checked and copied. An interrupted `migrate_assets` operation can return `incomplete` with a phase, verified results, the failed path and any files still waiting. If the client loses the entire response or a write is uncertain, inspect the destination with `stat`. Repeat the original preview without `review`. A fresh preview compares hashes, reuses identical copies and stops on different content. Approve the new plan before continuing. Document edits have their own review after the copies pass verification.

After copying, `fileSummary` counts verified copies, identical files reused, skipped files and unverified transfers. Check `referenceSummary` separately. A status of `pending_review` means the links still need approval. After applying or undoing, the summary reports field changes, conflicts, unknown outcomes and references still found. Inspect unknown outcomes before retrying.

Use the resulting `references.review` with `asset_references` and `operation: "apply"` after reviewing all changes. To repair an existing broken link, start with `preview`, supplying the original full Foundry path or URL as `source` and a library-relative `destination`. Use `scan` for inspection alone. Repairs cover confirmed uses across the connected world, including embedded documents and editable journal source. Review expires after 30 minutes or a session change. Use `undo` with the same review ID to revert fields that still match the applied edit.

Inspect possible matches, errors and skipped compendiums. Specify `packs` for additional scans. Dynamic paths, scripts, inaccessible content and arbitrary module data can escape detection. Originals remain available. S3 `delete` requires a separate scan and approval and blocks on detected uses or scan errors. FilePicker cleanup is manual.

### Back up and restore

Call `asset_backup` with `{"operation":"create"}` to capture the managed library, including unused assets. Pause editing during capture and allow disk space for staging, the ZIP and verification. Check both `verified` (hashes passed) and `complete` (no reported omissions). Use `list`, then `verify` or `download` with the returned `archive` filename. Optional `includeWorkspace:true` keeps the ZIP local. Treat it as sensitive.

Concordium rechecks the source inventory after capture. It reads FilePicker files a second time to compare SHA-256, checks S3 object metadata when available, and rechecks local file hashes. Review `consistency.changed` and `consistency.unreadable` if a capture is incomplete. Files that fail verification are omitted. This is a best-effort check. Editing can still race the final pass. Pause writes and repeat an incomplete backup.

A complete library can still leave references uncovered. Inspect `dependencies.findings` in the result or verified manifest. Each finding includes a document UUID, field, path and reason. `external` identifies a file outside the library, `not_archived` identifies a missing or omitted managed file, and `pattern` flags a wildcard. External files are never fetched by this scan. Pass `packs` to include specific compendiums. Check `unchecked`, `errors` and `truncated` for partial coverage. Standalone S3 backups report `unavailable` when the GM cannot be scanned. Computed paths and unrecognized markup may be missed. Keep the ZIP private because its manifest can include GM-only filenames.

The server stores ZIPs in `backups/<campaign>/` inside the private profile it prints on startup. Keep an off-machine copy. To reimport an archive, place the trusted ZIP in the matching campaign backup directory and verify it. See [recovery from an earlier installation](recover-backups.md).

Preview `restore_assets` with `{"archive":"<filename>.zip","directory":"s01"}`. Use `file` for one file, or omit both selectors for the complete library. Set `destination` to restore beneath another folder. Use `scope:"workspace"` separately for local files. After review, repeat with the returned `review`. Missing files are restored, identical files reused and different files recovered under a hash-suffixed name. Extra files stay in place. Review link repairs separately.

**World state is separate.** In [Foundry Setup](https://foundryvtt.com/article/backups/), right-click the world and choose **Take Backup**. Save a private off-server copy if your installation grants file access. To roll back gameplay, preserve the current world first, then use **Restore Latest** or **Manage Backups**. Reconnect and check the world before repairing links. Asset recovery alone leaves token positions and other gameplay state intact.

## Stage art, handouts and maps

Preview the media inventory from the repository root with the GM tab connected. The helper uses stdio. Pass `--target harbor-live` to select a configured target and the same `--profile` if you chose a custom profile. Create the destination in the world's campaign asset root first. Supply the world ID from `describe_capabilities`.

```sh
node scripts/stage-media.mjs --world my-world --directory props seal.png "Inn at Night.mp3"
```

Add `--upload` to stage missing files. The helper prints their Foundry paths, reuses files previously staged by content in that directory, and flags unsupported files or files above 16 MiB. Inspect the destination after an interrupted upload. For media already on the host, use its path from `browse_assets`.

- Use `create_image_page` with `journalUuid`, `title`, `src`, and `caption` to make a native image page. Check the parent journal's audience first. Read back `src` and `image.caption` with `read_document`. The [delivery guide](#built-in-foundry-guides) covers temporary reveals, persistent references, and private messages.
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

For a disposable environment, pass the same `--profile /absolute/private/path` to the companion, setup, client-config, status, stop and any storage commands. A custom profile has its own settings, backups and logs. Its default campaign folder is a sibling named `<profile>-campaigns`, so disposable tests stay out of Documents. To reuse only an existing campaign folder, use `workspace use`. To reuse only a storage connection, copy the selected `storage` entry into this profile’s private config. Keep the profile directory owner-only (0700), config and credentials owner-only (0600), and campaign files outside the profile.

### Named targets

Named targets are optional. For a live world, add a target to the config, preserving your actual campaign root and any storage settings.

```json
{
  "campaignRoot": "/Users/gm/Documents/Concordium/Campaigns",
  "targets": {
    "harbor-live": {
      "campaign": "Harbor",
      "origin": "https://game.example.com",
      "world": "harbor"
    }
  }
}
```

**Select a local campaign.** A named endpoint identifies the configured campaign during MCP discovery. Its files stay unread until a tool requests them. When you authorize local campaign work, the AI should call `campaign_context` with the selected folder name. This reads the campaign’s root `AGENTS.md` if present and returns the available targets and layout defaults. On a switch, use the new campaign’s guidance. Your current instructions take precedence.

**Prepare locally.** Local prep works without a target or an open GM tab. Use the call’s `path` for a one-off location. Save a standing exception in the campaign instructions when requested.

| Content kind | Directory inside the selected scope |
|---|---|
| note, session | `notes/`, or `notes/sessions/<subject>/` for one play date |
| recording, transcript | `notes/sessions/<play-date>/recordings/` and `notes/sessions/<play-date>/transcripts/` (local only) |
| character, item, map, handout | `characters/<subject>/`, `items/<subject>/`, `maps/<subject>/`, `handouts/<subject>/` |
| backdrop, audio, table | `backdrops/`, `audio/`, `tables/` |
| deck, macro, export, extra | `decks/<subject>/`, `macros/`, `exports/`, `extras/` |
| source | Add `source: true` to keep originals beside their subject. Use kind `source` for a general generator or master reference. |

These defaults are optional. For example, a character folder can hold an NPC’s portrait, token art and notes. A map folder holds the background, scene JSON, tile art and optional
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
connect to each local server at a time. Disconnect it before connecting a different server or world. The default
`/mcp` endpoint follows the active paired GM tab.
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
