# Concordium usage guide

[Overview](../README.md) · [Quick Start](quick-start.md) · [CLI reference](cli.md) · [Connection troubleshooting](#troubleshoot-the-connection)

Use the examples as prompts for your AI client. Start in a test world with a current backup. For a first check, ask which world, GM and system are connected and request a read-only inspection. Confirm the world and intended audience before allowing changes.

| What do you want to do? | Start here |
| --- | --- |
| Connect | [Quick Start](quick-start.md) · [AI apps](#ai-apps) · [Pair the GM tab](#connect-the-gm-tab) · [Server controls](#manage-the-local-server) |
| Learn what works in your world | [Game systems](#game-systems-and-switching-worlds) · [CoC7](#call-of-cthulhu-7th-edition) · [Dungeon Crawler Carl](#dungeon-crawler-carl) · [Built-in guides](#built-in-foundry-guides) |
| Prepare an adventure | [Art and tokens](#prepare-assets) · [Journals](#journal-pages) · [D&D characters](#build-a-dd-5e-character) · [Scenes](#prepare-a-scene-and-run-an-encounter) · [Lighting](#light-a-multi-level-scene) · [Roll tables](#prepare-and-draw-a-weighted-roll-table) |
| Check the players’ experience | [Roster and sight lines](#check-a-scene-or-roster) · [Handouts](#show-a-handout-to-selected-players) · [Scene transitions](#duplicate-or-cue-a-scene) |
| Run an encounter | [Stage the encounter](#stage-a-playable-encounter) · [Read chat history](#read-chat-history) · [D&D skill challenges](#dd-5e-skill-challenges) · [Move a clue](#find-and-reposition-a-clue) · [Run combat](#run-a-combat-round) |
| Organize campaign files | [Campaign folders](#manage-campaign-files) · [Named targets](#named-targets) · [Media](#stage-art-handouts-and-maps) · [S3](#use-s3-for-a-campaign) · [Link repairs](#move-assets-and-repair-links) · [Backups](#back-up-and-restore) |
| Update or reconnect | [Bridge updates](#bridge-updates) · [Connection problems](#troubleshoot-the-connection) |

## Using the companion

For installation, client setup and your first connection, follow the [Quick Start](quick-start.md). If you already use Concordium, see [Bridge updates](#bridge-updates) before replacing either component.

The Mac app includes the server and its runtime. For command-line administration, see the [CLI reference](cli.md).

### Companion settings

**Overview** opens on first launch. It shows server state, Foundry connection and live stdio sessions separately. A session count measures open connections. It cannot tell you which clients are configured. HTTP shows open requests only. Dismiss the welcome prompt to keep using local tools offline. The prompt also retires after a successful GM connection or stdio session.

Use ⌘1 for **Overview**, ⌘2 for **Settings**, ⌘3 for **AI Clients**, ⌘4 for **Paired Worlds**, ⌘5 for **Storage** and ⌘6 for **Help**. You can also open **Settings** with ⌘, or from the anvil menu. Choose **System Default**, **Light** or **Dark** under **Appearance**. Turn on **Start with the window closed** to launch in the background. Click the menu bar anvil and choose **Show Concordium** to reopen the window. You can also [change the campaign folder](#change-the-campaign-folder).

The anvil menu shows server state, Foundry status and the number of open stdio sessions. Open **Overview** for the connected world, HTTP request counts and operations in progress. **Review Pairing…** opens the pending request. Check the site, world, user and browser before accepting.

Choose **Quick Actions** for **Paired Worlds**, **Storage** and **Start Server** or **Stop Server…**. Stopping requires confirmation in the companion. Use the arrow keys to move, Right to open Quick Actions and Left to return. Return or Space activates the selected command. Escape goes back one level or closes the menu. ⌘, opens Settings and ⌘Q quits Concordium.

**Help** shows the server log and connection fixes. Expand **Technical details** for the CLI, guides, profile, protocol and connections. **About Concordium** shows version, compatibility, copyright and the MIT license.

### AI apps

Follow the [Quick Start](quick-start.md#step-2-connect-your-chat-app) to connect a client. Choose **Codex** for Codex and the default ChatGPT desktop configuration. Concordium checks the selected client’s settings and shows the action for that entry. Each action opens a preview. Check the destination, scope and proposed change before confirming. Cancel leaves the file unchanged. These actions leave the running server alone.

| Status | Open the preview | Confirm the change |
|---|---|---|
| Not configured | **Configure Automatically…** | Check the command and choose **Configure** to add the local stdio entry. |
| Needs updating | **Review Changes…** | **Replace Existing Entry** replaces the different registration, including its custom options. |
| Configured | **Review Removal…** | **Remove** deletes only the matching Concordium entry. |

For **Claude Code**, click **Choose Project…** and select the project folder. Its `.mcp.json` can be shared through source control. Keep machine-specific paths private. Automatic setup uses stdio. [Optional HTTP](#optional-streamable-http) requires separate credential setup.

For manual setup, copy **File to edit** and **Settings** from **AI Clients → Manual setup**. Keep the absolute command and all arguments, including `--environment`. After manual edits, use the refresh button to check your settings.

- [ChatGPT desktop and Codex](https://learn.chatgpt.com/docs/extend/mcp?surface=app) share `~/.codex/config.toml` by default. Open the file shown in **AI Clients** in a text editor. Add the settings at the end or replace the existing `[mcp_servers.concordium]` section. Alternatively, use **Settings → MCP servers → Add server** in ChatGPT. Name it `concordium`, select STDIO and enter the command and individual arguments. Restart ChatGPT.
- In Claude Desktop, use **Settings → Developer → Edit Config** to open `~/Library/Application Support/Claude/claude_desktop_config.json`. Paste the full settings into an empty file. Otherwise, add or update `concordium` under `mcpServers`, preserving the other entries. Quit and reopen Claude. [Local Code sessions](https://code.claude.com/docs/en/desktop#mcp-servers-from-the-claude-desktop-chat-app) can load this entry too.

For scripted setup and custom profiles, see [client registration](cli.md#client-registration).

Concordium checks the entire JSON or TOML file before saving. It leaves matching registrations alone. Before replacing an existing file it keeps a private copy under `client-backups` in the profile shown in **Help → Technical details**. Treat these backups as sensitive because they can contain other apps’ credentials. If the settings are invalid or change during the check, review the file and retry. For an existing empty Claude JSON file, enter `{}` or paste the full settings before refreshing.

The installed app configures the client with absolute paths to its bundled Node and CLI. **Open the companion first.** AI apps share the running server and its GM connection. The active paired GM tab supplies the Foundry site. Concordium creates a private [campaign workspace](#manage-campaign-files) on first startup. Every connected client can use its local files. S3 is optional.

<a name="4-connect-the-gm-tab"></a>

### Connect the GM tab

~~~mermaid
flowchart LR
  AI["AI app"] <-->|MCP| C["Concordium companion"]
  C <-->|Local bridge| GM["GM tab with Concordium"]
  GM <-->|Game connection| F["Foundry server"]
~~~

Follow [Step 4 of the Quick Start](quick-start.md#step-4-pair-your-gm-tab) to pair once per site, world, GM account and browser. Use HTTPS or a local loopback address. A paired browser reconnects automatically by default.

Decline unexpected requests. **Cancel** in Foundry and **Decline** in Concordium stop prompts for this tab session. To try again, open a scene and click the outlined anvil at the bottom of the leftmost toolbar. Scroll down that column if needed.

**Multiple GMs** can use the same world at once. Each GM uses their own computer, companion and GM login. One local server accepts one GM tab at a time. All AI apps using that server act through the same GM session. Another profile, browser, site, world or user requires a new pairing.

**Settings → Game Settings → Concordium → Access & Permissions** lets full GMs grant or remove access and revoke a saved browser. Full GMs have access by default. Assistant GMs need explicit permission. Players and trusted players cannot connect. Online means signed into Foundry. Match the browser identifier and last connection time to **Paired Worlds**. In the companion, **Forget** ends access on that computer. Revoking a browser in Foundry disconnects it. Disable a GM to prevent new pairings. To start over, use **Setup and connection help → Pair this browser**.

The browser and server use SRP-6a to prove both sides know the code, then a derived secret for future sessions. Commands and replies are encrypted and authenticated. The world stores permissions, browser identifiers, last connection times and library settings. Protect your browser profile and private server directory. Pairing trusts Foundry, other code running on its site, full GMs and the local account. It cannot protect against a compromised GM session. Revoking access leaves local files and independent S3 keys intact. Revoke those keys with the storage provider separately.

For automated pairing, see [server and pairing commands](cli.md#server-and-pairing).

| Anvil | Status | Click to |
| --- | --- | --- |
| Outline | Off | Try connecting, including after a timeout |
| Orange ring | Waiting for Concordium or Foundry | Stop trying |
| Solid green | Connected | Disconnect |

Under **Settings → Game Settings → Concordium**, each GM can change **Connect when I open this world** and **Keep trying to connect** for that world. The bridge starts automatically by default, including before pairing, and retries for five minutes after opening the world or losing a connection. After 30 seconds it shows a reminder and retries less often. Choose no retries, 1, 5, 15 or 30 minutes, or keep trying until you turn it off. A timeout ends the current attempt. Clicking to turn the anvil off also disables automatic connection for this GM and world in this browser until you turn it back on. Compatibility problems stop retries and open connection help. Reconnecting never repeats an interrupted command.

**When Foundry restarts**, leave the companion and AI app open. Local help and campaign files stay available. Game requests report **Foundry disconnected** until the GM signs back in or the game connection recovers. The anvil turns green again automatically for a paired GM with auto-connect enabled. A reload opens a fresh bridge connection. A brief game outage can recover on the existing connection. If a request was interrupted, check what was saved before retrying and preview any pending document changes or asset repairs again.

Connection settings are GM-only. Open **Settings → Game Settings → Concordium** to open the module’s [Setup and connection help](../module/setup.html). Check the world and system in the companion and confirm them in a new MCP session before editing.

In Overview look for **Running** beside Server and **Connected** beside Foundry. The other panes and the anvil menu label each status separately. **Server running** means the local server is available. **Foundry connected** means the GM tab has connected and passed the compatibility checks. Confirm the world and game system shown alongside it. If the server is running but Foundry is disconnected, check the anvil in the GM tab. Local campaign files remain available while Foundry is disconnected.

In **AI Clients**, click the copy icon beside **Test question** and paste the question into your AI app.

> Use Concordium to call `describe_capabilities` and report the connected world and game system.

### Manage the local server

**The server runs only while the companion is open.** Closing the window leaves Concordium in the menu bar. Its anvil is solid when the server is running and outlined when stopped. Choose **Show Concordium** to reopen the window.

- **Stop Server** waits for active operations before disconnecting the GM tab and AI clients. If shutdown takes longer than four seconds, wait for **Server stopped** before restarting. Check the result of any unconfirmed write before trying again. It stays stopped until you choose **Start Server** at the top of any panel or relaunch the companion with automatic startup enabled.
- **Quit Concordium** also stops the server, even with Foundry, Claude or Codex connected. Finish ongoing work first. If shutdown is delayed, wait for **Server stopped** and choose **Quit Concordium** again. The server also shuts down if the app crashes.
- **To reconnect**, open the companion and check for **Server running**. If Foundry’s anvil is outlined, click it. If your AI app missed the connection, reopen it. AI clients cannot start the server.

After upgrading from a version with a background server, stop that server once and choose **Start Server** in the updated companion. Saved profiles and AI registrations still work. The former idle timeout has no effect.

Only one environment can run per user. Quit the old companion before switching copies or profiles. See [server controls in the CLI](cli.md#server-and-pairing).

### Game systems and switching worlds

Open one world and connect its GM tab. Concordium selects the bundled adapter from Foundry’s exact system ID and version. There is no system picker. In **Help**, check the system version and adapter status. With core-only support you can still work with journals, scenes, ordinary dice and basic actor or roster data.

This build targets **Foundry 14 only**. The D&D 5e adapter requires 14.367 or later in that generation. The [local test record](../agents/system-adapters/hardening.md) covers 14.371. Check what is enabled in your world before using a tool.

| D&D 5e release | What to expect |
| --- | --- |
| Stable 6.0.x and 6.1.x | Native operations that pass the session checks. Tested with 6.0.6, 6.1.0 and 6.1.2. |
| Stable 5.3.x | Partial support. Use Foundry for character setup, advancement, item activities and linked damage cards. Independent rolls, HP edits and typed damage remain available when their checks pass. Tested with 5.3.3. |
| Later stable 6.x minors | Provisional. Inspect the sheet and use core tools. No adapter actions or item overrides. |
| Other versions, including previews | Core tools only, provided Foundry can run the world and connect. |

For troubleshooting, open **Help → Technical details → Compatibility report**. Choose **Run compatibility checks** with your GM tab connected. **Copy report** includes build versions, rules profile, checks, available operations and selected active module IDs and versions. Review the report before sharing it. A listed module may affect play. Check what it already did before applying damage or effects. You can also ask the AI to return just `compatibilityReport` from `describe_capabilities`. Keep the full status and discovery responses private.

Foundry and game support are reported separately. Check `actions` and `core.checks` before changing initiative, status effects or turn order. Some systems have their own procedures and can restrict those commands.

In D&D 5e the world default can be 2014 or 2024. Check individual actor and item sources too, especially with imported material. Native Foundry rules control play. You still decide whether to roll saves, spend reactions, apply damage or select recipients for effects.

When changing worlds, disconnect the previous GM tab, open the next world and confirm its identity. Keep the same AI client registration. For live work, call `describe_capabilities` first and pass its `worldContext` on every subsequent game or live asset call. After any reconnect, get a fresh context and review the current world before continuing. The example inputs below omit that common argument. Local campaign tools and built-in help work offline.

Use the named tools shown for the current session. If the client cached its tool list, `adapter.operations` in discovery describes the same actions, schemas, revisions and audiences. Use `query_system` for a read or `invoke_system` for an action, with the advertised `operation` ID, `revision`, `input` and current `worldContext`. For a listed action with `eligibility: true`, use `query_system` with the same arguments and `eligibility: true` to check the specific subject without acting. For example, ask “Check whether this sentry can use the shortbow against the gate guard without firing it.” Read `result.status`. An `ineligible` subject has a reason. For `unknown`, inspect the current state. For `requires_decision`, consult the indicated person. Only `eligible` lets the operation proceed. A check reserves nothing. Concordium checks again when you authorize the action.

System replies separate `delivery`, `execution.status` and `result`. A confirmed reply can still report an unknown outcome. For `pending`, read `execution.pendingSteps` to find the original card, decision maker and manual instructions. After D&D damage or healing, `result.evidence` separates a confirmed HP change from a completed operation with no change and an unconfirmed outcome. For `partial` or `unknown`, inspect chat and resources before deciding what remains. Never repeat an unconfirmed use. An independent check does not fulfill a save on an existing card.

### Call of Cthulhu 7th Edition

The [CoC7 guide](../systems/CoC7/guide.md) describes Alpha 2 tested on Foundry 14.371 with CoC7 9.2 and 8.18. The Alpha 1 download predates the characteristic, chase and preflight tools. Check `describe_capabilities` before requesting them. Other stable 8.x and 9.x versions keep sheet inspection, with native check tools withheld. Check the reported era, individual Pulp options, initiative, opposed tie rule and standby settings. Rediscover capabilities after a settings change.

Before granting a reading, teaching a spell or posting opposed POW, use `inspect_coc7_preflight` if available. A hold means stop. Review any matching spells on the reader’s sheet before granting another copy. The Keeper should check recipients before using native controls. On 9.2 a tome gain or opposed POW card can be public even with GM rolls selected. Defer secret awards and share only approved excerpts.

For a characteristic or Luck check, use `check_coc7_attribute` with the current value from `inspect_actor`. Choose EDU for Know and INT for Idea. The Keeper decides who should roll and the consequences. For Group Luck use the lowest current Luck among those present.

> Ask Tomas’s player for a public Spot Hidden check. Wait for the player to roll, then tell me the degree of success.

Concordium uses `inspect_actor` to locate an existing skill, then `check_coc7_skill` to post a native standby card when player ownership and the Keeper’s settings allow it. To roll immediately instead, give explicit permission and use a compatible Keeper setting. The requested audience must match the Keeper’s chat mode. Resolve a missing skill on the sheet before proceeding.

> Eleanor has pushed her check in Foundry. Read the original card again and tell me what changed.

Use `inspect_coc7_card` with the original message UUID. A roll can achieve a regular success and still miss a Hard requirement. For Sanity, use the CoC7 percentile result on the witness’s card. The generic dice total can differ. The Keeper controls exposure, loss and further consequences in Foundry. Pushes, optional Luck and melee also stay in native controls.

> Ask Ruth to contest the harbormaster’s story, using Persuade against Psychology. Wait for each side and report their degrees of success.

With both skills verified, `start_coc7_opposed` posts one public card. Each player-owned side needs an online owner. Check again just before starting the dice in Foundry, since CoC7 can roll for an absent owner. Review both results on that card and let the Keeper adjudicate.

> Check whether the defender has confirmed No Response. Keep the attack roll private until it’s revealed.

For native melee, Concordium can follow the link between attack and defense cards. A public message may still conceal the attack roll. A confirmed No Response resolves the defense without a roll. Follow the exact damage UUID and verify the recipient’s HP. For ranged attacks review each shot, then check ammunition and each target’s HP. Use the original CON card to distinguish staying conscious from surviving another round.

> Leon’s First Aid succeeded. I confirm Ada’s burn qualifies and hasn’t been treated. Restore one hit point and verify it.

For an injured patient with positive HP and no active conditions, `apply_coc7_first_aid` checks the successful card, healer, revision and current HP. It reserves the card before healing. If interrupted, inspect the card and patient before doing anything else. The reservation protects only that card. Check the injury history across healers and cards before applying First Aid.

To resume a chase, find the world Chase Item and pass its UUID to `inspect_coc7_chase`. Review positions, action balances and obstacles privately. Use `inspect_coc7_card` to save the resolved obstacle snapshot before validating in Foundry. Read the same message again with that snapshot as `priorObstacle`. If proposed damage disappears, check the original roll, armor and actual HP with the Keeper. Never replay the obstacle to recover a missing result.

### Dungeon Crawler Carl

Use the [Carl guide](../systems/dungeon-crawler-carl/guide.md) for independent worlds. Concordium has been tested with Carl 2.0.0 on Foundry 14.371. Other stable 2.x versions offer inspection only. Check the current operations when connecting.

> Mira has Help on her trained check. Hold the outcome until she decides whether to spend AI Favor.

Inspect the exact actor or token first. Use `roll_carl_action` with the agreed modifier and `withholdOutcome` for an eligible check. Players still see public dice and totals. Keep the difficulty out of narration until the decision. Choose GM visibility for secret opposition. Save the original card and owner in a private note if pausing. A mark reported as unknown needs inspection before continuing. Only the crawler rolls against a defending stat. Review the mark after a public trained skill check. Reconcile private checks and owner rolls on the sheet.

> Four points of fire damage tick at cleanup. Preview the Health Bar change before applying it.

Use `preview_carl_damage` for one hit or damaging debuff. Confirm the types and defenses. A debuff bypasses ordinary DR. Resolve any required Constitution check first. Apply the same packet with `change_carl_health`, the reviewed revision, expected remaining slots and a unique event ID. Inspect the result before continuing. Healing uses whole slots.

> Mira is driving the van at a current Move of 50 feet. Check the driver and roll to stop.

The default vehicle checks use the published rules. Supply current Move in feet for stopping, racing and ramming. The Carl 2.0.0 sheet uses a different Speed scale and Health Bar. Track the ten vehicle slots separately. See the [vehicle procedure](../systems/dungeon-crawler-carl/skills/vehicles/SKILL.md#vehicles-and-pursuits) for sheet options.

> Kit earned a reward. Tell Kit privately and hold the award until I approve revealing its contents.

Owners can inspect linked items before opening a box. Keep the award off the sheet until release. Confirm disclosure before granting and claiming. Confirm saferoom access separately before opening. If interrupted, inspect the award, box and inventory. Stop on a reserved reward.

Review race and class grants during selection. Verify Hotlist, favored class costs, Mana and cooldowns before a native cast. The sheet’s affordability check may omit a class surcharge. Review marked skills before independent checkpoints. Ending a session adds a pending level even without marks. Use the native sheet for level-up and shared GM-screen progression.

### Built-in Foundry guides

Your AI app can read shared guides, system guides and specialized procedures before you connect to Foundry. No separate skill installation is needed. For example, try “Use Concordium’s built-in help. I already wrote my campaign. How do I start a new Foundry world and import my notes? Advice only. Leave my game and files untouched.”

| Guide | Use it for |
| --- | --- |
| **Recovery** | Investigating missing rolls, uncertain chat delivery and conflicting records during play |
| **Review** | Planning related changes, checking results against your instructions and recovering after an interruption |
| **Setup** | Starting or adopting a world, pairing a GM browser and assessing existing content |
| **Content Management** | Imports, journal edits, permissions, links, private notes, actors, items and roll tables |
| **Foundry Adventure Publication** (Alpha 2) | [Build and verify a personal module ZIP](#package-a-personal-foundry-module) from local campaign files |
| **Adventure Authoring** (Alpha 2) | [Develop an idea with Guided](#develop-an-adventure), [adapt an existing adventure](#adapt-an-adventure), check continuity, track preparation and [publish an adventure](#publish-an-adventure) |
| **Asset Preparation** (Alpha 2) | [Select or revise art, prepare tokens, track dependencies and generate credits](#prepare-assets) |
| **Battlemap Design** (Alpha 2) | [Create a tactical map or prepare a supplied image or export for play](#design-or-import-a-battlemap) |
| **Mechanics Design** (Alpha 2) | [Assess checks, encounter difficulty and cumulative risk](#assess-adventure-mechanics) in D&D 5e, CoC7 or Dungeon Crawler Carl |
| **Journal Diagrams** (Alpha 2) | [Adventure flowcharts and investigation clue maps](#adventure-diagrams) for the GM |
| **Journal Authoring** (Alpha 2) | Drafting, organizing and restyling journal pages, read-aloud text, NPC references and clues |
| **Character management** | Creating actors, granting items, setting ownership and changing portraits or token art |
| **Scene preparation** | Map imports, cloning, grids, pins and checks before players enter |
| **Maps, Media & Handouts** | Media staging, handouts, player access, scene activation and audio |
| **Combat & Gameplay** | Initiative, player requests, targeting, token placement and scene transitions |
| **D&D 5e** | Character planning, verification, setup and advancement, sheet details, checks, attacks, linked saves, spells, damage, HP and reactions |
| **Dungeon Crawler Carl** | Crawler, mob and vehicle sheets, action cards, Health Bar, achievements, loot and independent advancement |
| **CoC7** | Investigator skills, native player prompts, percentile checks, revised cards and Keeper decisions |
| **Storage** | Everyday uploads, file changes, reference repairs and deletion |
| **Storage setup, provisioning and migration** | Connecting a library, creating a bucket, rotating credentials or moving files between libraries |
| **Backups and recovery** | Checking backup coverage or restoring assets and worlds |

Your AI app can use several guides together. The example above uses Setup and Content Management. For a change involving several steps, try “Use Review and Content to plan these updates. Show me which entries conflict and how you would check them. Stop before applying anything.” Review is guidance for using existing tools. It does not create a saved plan or guarantee rollback. Reading a guide leaves your world and campaign files alone. If your app skips a guide, ask it to use Concordium’s built-in help.

The guides explain what the tools support and when a step needs the GM in Foundry. For example, the combat guide distinguishes a request for a player to roll from an instruction to roll on their behalf. Native prompts depend on the active adapter and the particular check.

In Alpha 2, the assistant can load shared procedures on demand from built-in help. An adapter can also include [optional skills](system-adapters/create-a-skill.md) for particular GM requests. Ask “Which extra procedures are available for this world?” Your AI app can check `adapter.skills` in `describe_capabilities`. An empty list leaves the main guide available for a supported system. You can still ask for offline advice about a different game.

For example, a D&D attack uses the regular guide. A character build, directed spell area, Hold Person follow-up or skill challenge can each load a separate procedure. A Keeper can ask for a chase, tome study or investigator development. A Carl GM can ask for a vehicle pursuit or a floor checkpoint. These procedures stay available through built-in help across client sessions.

The server loads these files from the app bundle or its own development checkout at startup. After editing a guide or skill, rebuild both components, reload the matching module, restart the companion and reconnect your AI app. Concordium leaves any skills installed separately in the AI app untouched.

### Read chat history

Alpha 2 can inspect recent chat and posted rolls in the connected GM tab across game systems, including worlds without an adapter.

> We got disconnected at the bridge. Check recent rolls and whether I already posted the outcome. Include my GM whispers. Tell me privately what you found. Don’t roll or post anything.

`read_chat_history` returns the newest ten public messages by default. Choose `audience: "whisper"` for whispers the connected GM can read, or `"visible"` for both. Results include message UUIDs, timestamps, author and speaker, audience, text excerpts and available saved dice and totals. A GM can speak for a token, so check both author and speaker. Private rolls that never created a message have no chat record.

- Use `rollsOnly`, `authorId` or `speakerUuid` to narrow the results. A token UUID selects that exact token. An actor UUID can match several tokens.
- Use `afterUuid` for activity after a saved message or `since` for an inclusive Unix timestamp in milliseconds. Request 1–25 entries with `limit`. For older matches pass `nextBeforeUuid` back as `beforeUuid` with the same filters. If a boundary is unavailable, check the audience and the original reference.
- Treat history as private evidence. Text and dice lists can be shortened. Verify incomplete or ambiguous results in Foundry. A matching post shows that it exists. It cannot establish who read it. Deleted or unloaded messages may be missing, so confirm before repeating any action.

#### Recover a particular action

> The connection dropped after my attack. Check the original card and damage roll. Tell me privately what happened and whether anything still needs my attention.

With `chat_recovery` in `describe_capabilities.bridgeFeatures`, the assistant can pass one to 25 exact `messageUuids` to `read_chat_history` in one call. Results follow the requested order and omit unavailable, hidden and out-of-audience messages. Leave out pagination and time filters for exact reads. For an encounter overview on request, `inspect_encounter` accepts `recentActivity` with `since` in Unix milliseconds, optional `audience` and `limit` (default five). It includes messages from the exact roster tokens. Some activity may be unrelated and actor-only speech can be missed.

For a recoverable `post_chat`, shared `roll_dice` or shared D&D `roll_actor_check`, the caller can retain a fresh random UUID v4 before sending and pass it as `operationId`. Concordium records this opaque ID on the existing message without adding chat lines or changing its appearance. Players may be able to inspect flags. Keep secrets out of them. Omit both the audience and ID for a private, unposted roll.

If the reply is lost, reconnect to the same world as the original GM. Use **read_chat_history** with the saved `operationId` and intended audience instead of issuing the write again. Check the author, subject, action and audience before accepting a match. A lost ID may require a narrow recent search. The tab blocks reuse of known IDs, including simultaneous requests in that tab. Deleted or unloaded records, other tabs and concurrent GMs prevent an exactly-once guarantee. Ask the GM before acting on any ambiguity.

- **D&D 5e.** Use `inspect_activity_card` with the usage message to review linked attacks, saves, damage rolls and effects. `inspect_save_card` also supports read-only review outside Hold Person. Check HP, resources, reactions and actual application separately. For one unmodified damage roll on your own self-only card with no other active GM, the optional `apply_actor_damage.source` records a reservation per recipient. A reservation survives an uncertain result and requires review. Never infer successful application from it.
- **CoC7.** A blocked duplicate can point to the existing prompt or contest. For a resolved chase hazard, save `obstacle.checkpointMarkdown` on an approved private Keeper page before validation. Pass `priorObstaclePageUuid` on the closed card to compare it with that observation.
- **Dungeon Crawler Carl.** `inspect_carl_card` compares selected cards with current Favor, ranks, marks and checkpoint counters. Native cards do not reliably link a reroll or prove payment. Confirm the owner's choice. Keep the summary reference returned by `advance_carl_actor` when available. `ramDamage` can take the original `ramMessageUuid` to check the speaker, card label, die and audience. The GM still confirms the hit, driver and Move.

### D&D 5e skill challenges

Alpha 2 includes [`dnd5e.skill-challenges`](../systems/dnd5e/skills/skill-challenges/SKILL.md), an optional house procedure for both 2014 and 2024 tables. Ask for a guided design, a quick draft or an adaptation of your notes. You can plan offline.

> Help me design a best-of-three challenge to raise a floodgate. Three PCs and one NPC guide will participate. Everyone has a +3 proficiency bonus. Suggest two complications. Keep this in chat for now.

At Medium difficulty each participant contributes 16 to the collective DC, so the group needs 64 each round. If the guide Helps, the assisted character gets Advantage and the group still needs 64. If the guide leaves, the next round needs 48. Two successful rounds win the challenge. You can also score individual checks instead.

> Save this as [CHALLENGE] Raise the floodgate. Keep it private. Start the challenge in free order. We'll roll our own checks.

The GM and Assistant GMs can use the overview dashboard, prepared complications and detailed tracker in one journal. The GM receives private updates with read-aloud text. Request public progress updates separately. Save a reusable template if you want to run a fresh copy later.

> Pause here and save the partial round. Next session, resume [CHALLENGE] Raise the floodgate from the tracker.

By default Concordium saves after each collective round or individual check. Ask for Per Contribution saving for more frequent updates. After an unexpected interruption, Concordium can compare [chat history](#read-chat-history) with the tracker and character sheets. Confirm ambiguous actions, spending decisions and verbal rulings before continuing.

### Optional Streamable HTTP

Use stdio for the default local connection. If your client needs HTTP, enable it in the companion and restart the server. See [HTTP settings and credentials](cli.md#profiles-and-settings). The Foundry module uses a separate WebSocket in either mode.

## Develop an adventure

Start **Guided** with an idea, a scene you already have in mind or a set of partial notes. Your assistant interviews you a few questions at a time. It helps you work out the situation, key people and objects, player choices and what might change if nobody intervenes. You can give it a genre and mood to keep in mind as you go.

> Interview me about my haunted lighthouse idea. I know what happens in the lantern room. Help me work out how the party might get there. Sketch an adventure flowchart here as we go.

By default, your assistant acts as a **developmental editor**. If the party needs a journal to find the next location, it might ask what happens if they retreat without it. You decide when to invite creative suggestions and which ones to use. “Give me three possible motives for the ghost” leaves the motive up to you and keeps the rest of the scene in your hands.

Once you approve the overall structure and journal plan, draft scenes in whatever order works best for you. You can leave an unresolved scene in outline and come back to it later. Guided tracks each scene and its open questions in `authoring.md` when working locally.

Guided shows each scene in full as it’s drafted. By default, it waits for your approval on the first scene only. You can change that schedule at the start or as you go.

Each scene review includes a short private preparation note. You can ask for read-alouds while drafting and decide separately when to prepare props. The running checklist in `authoring.md` distinguishes essentials from optional art, maps, tokens or handouts. It records where each item is used, what players may see, what’s available locally or in Foundry and what still needs setup. Adapt includes this review at section boundaries.

Choose **Standalone**, **Foundry**, **Both** or **Undecided** for this adventure. You can change the choice later. A standalone adventure can be fully prepared with no Foundry connection. World setup is **Not applicable**. When you intend to use Foundry and it’s disconnected, relevant checks are **Pending verification**. For Both, your printable map can be ready while the Foundry scene still needs checking. [Publication](#publish-an-adventure) is a separate choice.

Your assistant shows new and revised assets for approval unless you waive that review. Approving a portrait leaves the scene review open and keeps the portrait private until you choose to share it.

> Start with the lantern room. Leave the keeper’s cottage in outline until I decide what the keeper knows. After the first scene, pause only at the end of each chapter.

## Prepare assets

In Alpha 2, use **Asset Preparation** with an adventure or on its own. Your AI client supplies the creative tools. You can find existing artwork, review a proposed illustration or inventory a campaign without opening Foundry.

> Find the quay guard’s portrait in Port. Let me confirm it, then prepare a framed token. Use the same brass frame as the rest of the watch.

The assistant checks the current adventure, then the campaign, then your optional shared collection. It stops at likely matches and asks you to confirm even an exact filename. You can specify a source, ask it to keep looking or request a broader search including Foundry. A previously confirmed file can be reused unchanged for the same purpose.

- **Shared collection.** Put reusable files anywhere under `~/Documents/Concordium/Assets/` or your [selected workspace](#change-the-campaign-folder). The folder is optional. No naming scheme or index is required. The companion can search it and copy confirmed files into a campaign. A legacy campaign folder grants no access to adjacent folders.
- **Style.** Establish art direction when it first matters. The assistant records approved references and recurring features, with adventure and category exceptions. Framed portraits are the token default. Review the composition at full and tabletop size. You can request another style or delegate a batch of portraits without granting permission to share them.
- **Revisions.** Before replacing an approved portrait, review which tokens and journal pages depend on it. Keep the previous approved version in the archive. Choose which derivatives to refresh. The assistant records outstanding changes for the next session.
- **Continuity.** The assistant maintains private `notes/authoring.md` and `notes/assets.json` within `campaign/` and each relevant `adventures/<name>/` directory. These describe decisions, approvals, provenance and dependencies. Keep the actual files with your campaign so another client can use them.
- **Credits.** Ask for a `CREDITS.md` from the inventory. The assistant preserves acknowledgments, records known sources and raises missing permissions when relevant. A private PDF and a public download have different audiences. Tell it if you intend to distribute the adventure to your group, publicly or commercially. Distributed editions default to a general disclosure of AI assistance where applicable. Review rights and credits before distribution.

> Inventory the campaign art. Show me possible duplicates and which assets still need attribution. Leave all artwork in place.

## Design or import a battlemap

Alpha 2 includes **Battlemap Design** (`battlemap-design`). Use it for a single encounter or choose a map from an adventure’s preparation checklist. You can work offline, prepare a Foundry edition or do both. Drawing, image generation and local exports depend on your AI client’s tools.

> Create a two-story mill for six adventurers. The loading door admits a cart. A hidden passage runs from the grain store to the river. Use our established art style and show me the layout here before creating artwork.

**Create** starts with a scaled plan. The default reviews let you change the layout before investing in artwork, then check how the finished map plays.

1. **Floor plan.** Check the entry, routes, openings, cover, lighting, floor connections and starting positions. Ask to see the route with the secret passage closed and open.
2. **Artwork.** Compare the clean player image with a private copy showing where the walls, openings and reveals line up. The assistant keeps undiscovered passages out of the player background.
3. **Playable map.** Review the player view, GM key, tested routes and remaining limitations for each requested edition. You can delegate reviews or ask for just the plan. Authorizing a private Foundry test lets you inspect it before acceptance. You decide when to share it.

> Import my existing mill map for tabletop play. The grid is printed on it. Each square represents five feet. Check alignment at both ends and keep the original untouched.

**Import** checks the selected image and any supplied map data. An image alone can serve as a scaled background. It supplies no interactive walls or lights. For an existing map, you can review the scale and artwork together. The assistant flags incompatible data and asks before omitting features.

For new Foundry maps, prefer [native Scene JSON](#import-foundry-scene-json) for single floors and [multiple levels and transitions](#light-a-multi-level-scene). Keep the original and editable plan for future revisions. The [legacy Dungeon Alchemist import](#stage-art-handouts-and-maps) remains available for older single-floor exports.

## Review an adventure proposal

In Guided and Adapt, review the structure and journal plan together before drafting. Your assistant shows the private proposal directly in chat where possible. A text-only chat can use headings, numbered choices and arrows. The same review can include an optional linked HTML copy or a printable PDF when your client supports files.

> Show the proposal here. We have three hours including a break. Include both diagrams, show what happens if we miss the ledger, and give me a printable copy too.

The proposal covers routes through the adventure, the [diagrams you chose](#adventure-diagrams), proposed journal pages, handouts and decisions that could affect play. With a session target, check the suggested time budget alongside the story deadlines. You can approve the plan while leaving individual questions open. Approval lets the assistant start drafting. Publishing and revealing handouts remain separate decisions.

## Assess adventure mechanics

Ask for a private review of one check, an encounter or a whole adventure. Guided offers mechanical suggestions as you develop scenes. Adapt flags issues and preserves the source. You can also ask directly without starting either workflow.

> Review this for four level 5 characters under the 2024 D&D rules. The only lead is in a locked desk. Then four 500 XP enemies guard the exit. We want a moderate fight. Tailor just that fight to the party.

**Mechanics Design** starts with the rules and explains how your party’s abilities and resources affect the result. Give your assistant the relevant details offline or ask it to check specific characters in the intended Foundry world. Without a roster it uses the available rules and identifies what it can’t estimate. You decide which recommendations to adopt. Asking for advice leaves the world unchanged.

| Game | What your assistant checks |
| --- | --- |
| D&D 5e | Specific DCs, skill and tool proficiencies, 2014 encounter thresholds or 2024 XP budgets, and opportunities to rest |
| Call of Cthulhu 7e | Skill difficulty, obvious and obscured clues, the cost of failure, wounds and cumulative Sanity risk |
| Dungeon Crawler Carl | Floor and opposition, Skill upgrades, Mob numbers, Boss danger, cooldowns and time to collapse |

By default you’ll see odds when they expose a design problem or when success or failure matters. For example, two independent checks with a 50% chance each give the party only a 25% chance if both must succeed. If either suffices and both can be attempted, the chance rises to 75%.

> Show me the odds for every recommendation you can calculate. Leave the story unchanged.

Switch back with “Show only meaningful odds.” Local authoring notes retain your preference. You can ask for adjustments to a specific encounter without changing the review of later scenes.

## Simulate an adventure

In Alpha 2, request a private playthrough during final review or start directly with an existing adventure. The assistant can work from a manuscript with Foundry closed. It can also consult an authorized Foundry journal, roster or scene. The shared skill supports different systems, with extra guidance for D&D 5e.

> Test the vault break-in with three different parties. If nobody trips the alarm, go back and force a failed check there. Can they still escape? Keep the world and my draft unchanged.

The assistant first checks the adventure for obstacles and missing information. A standard review then follows three independent runs with different playstyles and tests important missed paths. A focused question can cover just one sequence. Request a quick run, more runs, a specific party, round-by-round combat or every reachable combination of outcomes at a few checks. Clients that support independent agents can isolate what each player knows. Otherwise the assistant keeps track of those differences within one conversation.

The assistant uses [private offline dice](#roll-dice-offline) and tracks simulated resources separately. The report distinguishes rolled, automatic, forced and judgment calls. It covers what worked, where play stalled, estimated pacing, rule uncertainties and untested outcomes. A forced result explores consequences and says nothing about frequency. These are instructions for the AI client. A playthrough does not certify rules accuracy, publish edits or change the history of the campaign.

## Adapt an adventure

Alpha 2 includes **Adventure Authoring** (`adventure-authoring`). Start with an existing manuscript, an adventure in Foundry or material pasted into the conversation. You can work offline.

> Adapt my adventure The Missing Bell. Use the Harbor campaign folder, including previous session notes. Keep the quay and weigh house together, with a separate journal for the tower. Work locally for now.

Adapt preserves the manuscript. By default your assistant reorganizes and copyedits it, compiles references from existing facts and keeps player-facing text with its original reveal conditions. A room without narration stays that way. You can grant creative permission for specific tasks such as “Write missing read-aloud text for the tower only.” Changes with possible consequences for the story or rules still come up for review.

Your assistant also points out opportunities to connect the adventure to character backgrounds or unfinished campaign threads. You can explore an idea, decline it or leave it open. The connection stays out of the draft until you choose to include it.

1. Review the analysis and proposed [journal outline](#journal-pages) in the [adventure proposal](#review-an-adventure-proposal). For a large project you can review them separately.
2. Review one complete representative section before the assistant drafts the rest. You can waive either checkpoint or request additional reviews.
3. At each section or chapter boundary, check progress and grouped findings. If a witness died in an earlier session, for example, the assistant sets aside testimony that depends on that witness and continues with independent scenes. The final review checks the assembled adventure against the source and available campaign history.
4. If using Foundry, ask for a private preview at any point. Choose which approved pages to [publish](#publish-an-adventure), or keep drafting. Sharing a handout with players is a separate decision.

The default [local campaign layout](#named-targets) keeps editable Markdown in `adventures/<adventure>/journals/` and private decisions, open issues and a preparation checklist in `adventures/<adventure>/notes/authoring.md`. Keep both after publication. If local and Foundry copies differ, choose which passages to keep. You can also draft in chat or in Foundry.

> Resume The Missing Bell. Check my campaign folders and Foundry for existing tower maps and tokens. Show me what still needs setting up. Leave the other checklist items for later.

The assistant checks available sources before proposing creation. A local map might need uploading, or a matching scene might already exist. Unchecked sources stay visible on the checklist. You decide which tasks to tackle and when.

## Publish an adventure

In Alpha 2, Guided and Adapt keep manuscript approval, preparation for play and publication separate. You can publish a complete adventure or selected approved pages while you work on other materials. A preview or a printable proposal stays a draft.

**Every publication starts with editable Markdown.** Your assistant delivers and verifies the selected source, including links and any supporting diagrams, then uses that same revision for additional formats. It keeps private authoring notes out of the published files. If you don’t use a campaign directory, a client that supports file downloads can deliver the source directly.

| Ask your assistant | What you receive |
| --- | --- |
| Publish the approved adventure as Markdown. | Editable Markdown with local references |
| Publish the GM journal as a PDF. | Markdown, then a complete PDF with linked titles and printed destinations |
| Publish the first chapter as HTML. | Markdown for that chapter, then an offline HTML edition with working navigation |
| Package the adventure as a personal Foundry module. | Markdown, then an offline Adventure compendium and installable module ZIP |
| Publish the adventure to Foundry. | Markdown, then the adventure and its required world documents and assets |
| Publish to Foundry Journals and PDF. | Markdown, then the PDF and editable Foundry journals |

**Publishing an adventure to Foundry** includes the selected chapters’ journals, handouts, actors, items, scenes, maps, approved artwork, supplied music, other audio and playlists. The assistant checks existing documents and files first, imports or creates what is missing and verifies the result. For example, you can drag a creature from the Actors sidebar even if you prefer to place it yourself. Missing required components stay on the private checklist and keep the Foundry edition incomplete. Ask for just the journals to skip world setup.

The roster includes a sheet and a ready-to-place token for every key NPC, including social characters. A patron who unexpectedly joins an expedition can use the same actor throughout the adventure. If there’s no agreed stat block, choose a template before import.

Publication keeps new content private. Specify any starting token placements, player access, scene activation or playback separately. Supply your own audio and specify whether you want scene autoplay.

Your client needs suitable file and rendering tools for local exports. Foundry is only needed for the world edition or material available exclusively there. If the world is offline, your assistant can finish the local editions from approved local files and record the remaining Foundry work as pending. On resumption it checks the source revision before continuing. Publishing HTML saves a local edition. Hosting it online or revealing materials to players requires separate instructions.

### Package a personal Foundry module

Ask “Package this adventure as a Foundry module for my next table. Show me what will be included and flag anything the table will need to install.” For an existing adventure, your assistant can start at publication. The Companion needs the approved files under the selected campaign’s `adventures/<adventure>/`. Building works offline, with no separate CLI, game installation or connected GM tab.

1. Your assistant verifies the approved Markdown and prepares a selection in `notes/publication/foundry.json`. It uses your approved sheets, game system, artwork and map plans. Review source-world differences before carrying edits into the local sources. Unchecked differences should be reported. World changes, such as a door opened during play, stay in the world by default.
2. Review the inventory, exclusions and changes. Missing essential material and broken references need correction. A reference to a separately installed module raises a warning, even when the module is free. Decide whether to replace it, include permitted local files or accept the dependency. You can override the suggested version and accept nonessential omissions. The first edition defaults to 1.0.0.
3. After approval, the Companion builds the private module and checks the archive, media hashes and compendium readback. Check the ZIP link in the adventure README. The generated files are in `dist/foundry/`. Keep the editable inputs elsewhere. Update them and rebuild to make corrections. Find the changelog and version fingerprints in `notes/publication/`. If you edited a generated copy, reconcile those changes before replacing it.
4. To play, follow `INSTALL.txt`. With your test server stopped, extract the ZIP into the specified module folder under `Data/modules/`. Start Foundry, enable the module in a fresh world with the right game system and dependencies, then import the Adventure from its compendium. Keep the module installed for its media. You can play without Concordium. The package includes a GM-only compendium and leaves the new scenes inactive.

**Use a fresh world for each table.** Importing an update into an existing world can overwrite documents with matching IDs. Back up the world and review collisions first. For hosted games, installation may require server administrator assistance.

Keep editable scene plans with their maps. The publication selection can reference these files directly. After reorganizing sources you can explicitly request a rebuild of the same personal version if the manifest, Adventure and media are unchanged. Each build gets its own history entry. Use a new version for changes to published content.

An offline check cannot confirm what a player sees or how the installed system calculates a roll. Ask separately for an installation test in a disposable world. Record the ZIP hash, versions and checks performed. The Companion does not administer servers or publish files online. Personal packages can contain private material or references that others cannot use.

### Find your files

Every edition carries the adventure title. You can supply a byline, a copyright notice, both or neither. Required credits for other people’s material are separate. By default the PDF guide gets an illustrated title page and HTML gets an illustrated opening when approved art is available. Markdown and Foundry use a first-page heading. The print companion uses a compact heading on its index. You can change any format independently, including moving optional credits to a quiet footer.

When there are printable materials, a full adventure PDF also comes with a separate print companion by default. Its index groups handouts, illustrations, characters, maps and table references. Each available portrait precedes its character or monster sheet. Identical creatures share a stat block. Single-sheet maps precede the larger tiled sets. Check the printed scale before using miniatures. Trackers appear when useful and token cutouts are opt-in. Keep the full packet private if it contains GM pages. Ask for just the guide to skip the companion.

Open `README.md` in the adventure folder for a short overview and links to the editions, main characters, maps, handouts and preparation notes. The complete Markdown edition sits at the top level with any requested PDF and HTML editions. The README links to a separately requested module ZIP under `dist/foundry/`. Publishing into a world does not create a downloadable package.

Edit individual pages and diagrams in `journals/`. Look for playable materials in `characters/`, `art/`, `handouts/`, `maps/`, `audio/` and `dist/foundry/` as applicable. Maps use location and floor names. Keep the directory together so relative links work.

Private `notes/` holds authoring decisions, the asset inventory, original materials, reviews, publication records and drafts. After publication you can keep drafts, archive them or approve deletion of specific unneeded files. When reorganizing an existing adventure, the assistant checks references in a staged copy and preserves the original. This leaves your installed world alone.

## Adventure diagrams

In **Guided**, sketch the routes as you develop the adventure. In **Adapt**, choose diagrams as part of the journal outline. You can also request a diagram for existing scenes on its own. Choose either view, both or neither.

| GM question | View |
| --- | --- |
| Where can the party go next? | The **adventure flowchart** shows the opening, linked scenes, branches, deadlines and possible outcomes from top to bottom. |
| What would establish this conclusion? | The **clue map** follows evidence from left to right. It shows where each clue comes from, which clues must go together (**AND**) and which offer alternative routes (**OR**). When stronger evidence changes the outcome, separate rows show what each case proves and what the party can achieve with it. |

> Give me a flowchart for the whole adventure and a separate clue map just for the trial. The confession clears Ed on its own. Without it, the party needs the ledger plus either the oath or the ship’s log.

Each view gets its own editable GM-only HTML page with links to the relevant scenes. Local copies go alongside the Markdown pages. You can ask the assistant to mark discoveries you confirm. The map does not automatically track what the party knows.

## Journal pages

An adventure overview opens with a short cast list before the backstory. Use the linked scene titles to move through the journal. When your client supports PDF export, ask for the complete GM journal. Printed page numbers follow the titles, and the links work inside the PDF. Player handouts stay separate.

In Alpha 2, **Journal Authoring** (`journal-authoring`) can draft pages from supplied notes before you connect Foundry. Try “Turn these notes into a private GM page and show me the draft here.” Your assistant uses **Content Management** (`content`) for permissions and saving. Routine corrections and verbatim imports need only Content Management.

Ask for a proposed outline before importing. Keep a short adventure in one journal, or use a campaign journal to link adventures, phases and major locations. You can mix both approaches. For example, “Group the five village locations together, give the lighthouse its own journal and keep recurring characters on a private Key NPCs page in the campaign journal. Show me the outline first.”

For a dedicated one-shot, keep the main journal at the top level. Foundry lists folders before loose journals. **Player Handouts** groups props and player maps in likely discovery order. **GM Reference** groups private notes, annotated maps and art collections. Moving entries into folders preserves their individual access settings. You still decide when to share each handout.

For a campaign, keep the campaign overview at the top and repeat this arrangement inside each adventure folder. Add chapter, location or NPC folders only when there are several separate journals to organize.

Journal Authoring defaults to **Classic** for new and adapted adventure scenes. Connected prose uses headings and subheadings for navigation in Foundry. Each scene opens with a description and purpose for the GM. Include immediate observations and any entry checks, followed by key information such as motives, triggers and consequences. Optional read-aloud text appears when the characters experience it. Several scenes can share one location description, and a scene can span several locations. You can also request Compact or Hybrid. Routine edits keep the existing layout.

For an investigation in any system, try “Preserve my secrets and clues in each section. Keep discoveries with their triggers and link the evidence for each conclusion from a private GM reference.”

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

The assistant creates a character and uses `inspect_actor` and `configure_character` for reviewed scores and proficiencies. `advance_character` starts the system’s native process. Finish any choices in the GM window before editing the sheet again. Ask the assistant to verify the saved class, level, features, equipment and spells. It can also prepare a leveled spell or set an agreed starting number of available spell slots within the sheet maximum. Handle multiclassing and level decreases in Foundry. Check available operations before starting. See the [D&D 5e guide](../systems/dnd5e/skills/characters/SKILL.md#build-a-player-character).

### Review a build without editing it

For an existing blank character, try “I want a fifth-level wizard with Intelligence 18. Check the Sage background and Wizard class. What would happen if I started at 16 and put two points into Intelligence from each source? Plan only.”

When advertised, `review_character` reads the proposed sources and flags the predicted 20. Unresolved choices stay visible. It never starts advancement or applies a correction. After the GM completes or cancels a build, ask “Check the saved sheet against my original goals, including prepared Hold Person and at least one available third-level slot. Report any differences without changing anything.”

Verification covers the supplied criteria. It cannot certify rules legality or predict every nested feature. See the [D&D workflow](../systems/dnd5e/skills/characters/SKILL.md#plan-and-verify-a-character).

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

Create a `Region` under the scene with a `shapes` array. For example, `[{"type":"cone","x":1100,"y":1200,"radius":300,"angle":60,"rotation":90}]` defines a cone in canvas pixels. Set `highlightMode` to `coverage` and `displayMeasurements` to `true` for a measured area. Updating `shapes` replaces the array.

`reset_scene_fog` requests a reset of all players’ exploration for the specified scene. The GM must be viewing that scene. Its response confirms dispatch. Foundry displays a notification when it handles the reset.

On new maps, ordinary stairs and other voluntary transitions have visible markers and ask for confirmation in both directions. In Alpha 2, aligned stairs and ladders use **Change Level** (`changeLevel`). One region spans the two floors. A walking token can use a RegionBehavior with `system.movementActions` set to `["walk"]`. The mover sees the destination floor name. Accepting preserves the token’s position on the grid and changes its floor and elevation. After declining, step off and back onto the marker to try again.

Use **Teleport Token** (`teleportToken`) for offset landings, travel between scenes or a destination you need to keep private. Set `system.destinations` on the origin’s RegionBehavior to an array of destination region UUIDs. For voluntary travel enable **Allow Choice** so whoever moves the token decides, including a GM moving a player’s character. Revealing the destination is a separate choice.

Secret passages default to walkable corridors with concealed doors. Teleport traps and other forced movement trigger automatically without a marker or prompt. Arrival-only squares stay unmarked. For existing maps, specify which transitions to change.

If one character spots a panel, you can whisper the clue to that player and mark the entrance privately. A [map note](https://foundryvtt.com/article/map-notes/) linked to a dedicated journal entry with Limited access for that player shows them the pin and label. They may need to select **Journal Notes** or turn on **Toggle Notes Display**. Keep the [secret door](https://foundryvtt.com/article/walls/) closed until someone opens it. Opening it affects the shared map, even if only one player knows where it is.

## Prepare and draw a weighted roll table

Create a `RollTable` and add `TableResult` children using its UUID. A text result takes a name, a description and a positive integer weight. A document result uses `type` set to `document` and a `documentUuid`. When you omit a result’s `range`, the bridge appends a range of the requested weight after the last occupied number.

Call `use_roll_table` with the table UUID and operation `normalize` to rebuild all ranges and the dice formula. Weights of 3, 2 and 1 give consecutive ranges covering 1d6. Use `draw` for one result or supply a `count` for multiple draws. Draws are private and return direct results. A table with `replacement` set to `false` tracks drawn entries. Use `reset` to make them available again.

## Use assets and compendium content

For individual transfers and backups, start with [Manage the asset library](#manage-the-asset-library). The following low-level tools still work with Foundry directly.

When you need rules or statistics, your assistant can also consider visible third-party compendiums or a rules lookup offered by another MCP server connected to your AI client. Neither is required. You can name a preferred source or edition. A lookup does not authorize an import, art selection or redistribution.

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

In Alpha 2, try “Roll Strength (Intimidation) for the guard with Advantage and show only me.” Concordium uses the guard’s skill training with Strength. You can also specify a flat situational modifier. Check the kept d20 and total before narrating. For a player character, get the player’s permission before rolling for them.

For example, stage three placements with the same `actorUuid`, distinct coordinates, `hidden: true` and `actorLink: false`. Inspect the first returned token and pass its `subjectUuid`, observed `expectedHP`, and desired `hp` to `set_actor_hp`. A linked token shares the world actor’s HP.

## Roll dice offline

In Alpha 2, ask “Roll 4d6 and drop the lowest die six times offline. Show the dice and seed.” The companion returns the results privately to the AI client. This works with Foundry closed or connected. Live rolls still use Foundry by default. A disconnect never changes the selected engine.

The same `roll_dice` tool accepts `{"engine":"offline","formula":"4d6dl1","repeat":6}`. Omit `seed` for fresh randomness. Replay a batch with the returned seed string, formula and repeat count on the same build. Each roll advances the sequence. The result includes the total and individual results for each die group and pool. Inactive results are dropped or rerolled. Offline calls cannot post to chat or use a posting ID.

| Formula | Offline behavior |
| --- | --- |
| `(d8 + 2) * 2` | Arithmetic with parentheses, `+`, `-`, `*` and `/`. Division preserves fractions. |
| `2d20kh1 + 5` | Keep the higher d20. Use `kh`, `kl`, `dh` or `dl` to keep or drop high or low results. The default count is one. |
| `4d6r1`, `4d6rr<3` | Reroll once or repeatedly. The default target is one. |
| `2d6xo6`, `2d6x` | Add extra dice once or repeatedly. The default target is the highest face. |
| `{d8+2,2d6,5}kh2` | Keep the highest two expression totals in a pool. |
| `6d6cs>=5`, `4d10cf<3` | Count matching results. Use a final `cs` or `cf` with a numeric target. |

Write modifiers directly after the dice or pool, in execution order. Comparisons accept `=`, `<`, `>`, `<=` or `>=`. A bare target means equality. Apply rerolls and explosions to dice within a pool. Replace sheet references with known values before requesting an offline roll. System extensions and arbitrary Foundry syntax are outside this subset.

Use up to 200 formula characters, 100 repetitions and 1,000 dice across the request, including extra rolls. Each die can have 1 to 1,000,000 faces. An invalid formula reports where parsing failed before rolling. A limit or arithmetic error during evaluation discards the batch and reports how many dice were drawn in the structured result.

## Find and reposition a clue

1. Call `search_campaign` with `{"query":"three lantern flashes","match":"any"}`. The results rank journal pages by the number of matching terms and include excerpts, document links, and separate lists of page pins and journal pins. Use `match: "all"` to require every term. Supply `readerIds` to check who can open the page and read the excerpt.
2. Select a pin and pass its scene UUID and level ID to `preview_scene_map`. Add `proposals: [{uuid, x, y}]` to see a proposed placement alongside the original. The GM receives a PNG and exact scene coordinates. Hidden tokens are included. Rendering a proposal changes nothing in the world.
3. Call `preview_document_updates` with `updates: [{uuid, data: {x: 1450, y: 1250}}]` to see the old and proposed values. Pass its `previewId` to `use_update_preview` with `operation: "apply"`. If a selected field changed in the meantime, apply skips that document and reports the conflict.
4. Use the same ID with `operation: "undo"`. Each field is restored only if its current value still matches the applied value. Supply `fields: [{uuid, path: "x"}]` to undo a selection. Document previews cover existing fields in the current GM session. After a reload or reconnect, inspect the saved state and preview any remaining edits again. An `unknown` result means the write could not be confirmed. Read the document before making a fresh preview. These checks use the values visible to the GM tab immediately before each write.

For a locked gate and a separate window, ask “Let the lookout see through both, keep movement blocked and leave the gate locked. Show me the proposed edits first.” Apply only the approved fields. A conflict on the gate can leave the window updated. Check each result, reread the lock and test both sightlines with `check_scene_readiness`. Hold any reveal that depends on a failed check. A GM prediction alone cannot confirm the player’s view.

## Run a combat round

Check `describe_capabilities` for `native_play` before using native combat controls. The combat guide prefers native activities and keeps manual rolls available for unsupported steps.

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

In Alpha 2, check for pending steps even if HP stayed at zero. Concordium flags possible instant death and prompts you to check death saves or concentration. Confirm what Foundry already handled before recording an outcome. For Hold Person, review the slot, target count, creature types and immunity before applying paralysis. See the [D&D guide](../systems/dnd5e/guide.md#ordinary-checks-and-spell-follow-up).

To finish, pass `name: "combat.end"` and the encounter's `combatUuid` to `invoke_action`. Confirm in Foundry. Concordium checks whether that encounter left the tracker and leaves the scene and tokens in place.

## Duplicate or cue a scene

Use `clone_scene` with a source `sceneUuid` and new `name`. Foundry duplicates the scene with embedded documents, including placed tokens. The copy starts inactive and outside scene navigation. Check inherited permissions before sharing. Existing links to actors remain in effect, so changing a linked creature can change the original actor. The response gives the new scene and token UUIDs.

Use `switch_scene` with `operation: "view"` to inspect a scene or level privately as GM. When the players should move, use `operation: "activate"`. Find a `Playlist` by name and list its `PlaylistSound` children with `find_documents`. Call `control_playlist` with a playlist UUID, an optional sound UUID and `operation: "play"` or `"stop"`. To reveal a clue at the same moment, follow with `show_handout` for the intended players. Scene lighting changes use the existing document tools.

## Bridge updates

Use the companion and Foundry module from the **same release**. You can compare their versions even while disconnected.

- In the Mac app, choose **Concordium → About Concordium**.
- In a Foundry world as GM, open **Settings → Game Settings → Concordium → About Concordium**.

Both dialogs show the product version and build number. The module also shows the bridge protocol and the four-part version used by Foundry. For example, `0.8.0-alpha.1` is build `101` and appears as `0.8.0.101` in Module Management.

1. Finish pending changes, back up the world and warn players before returning to Foundry Setup. This signs everyone out. If someone else manages the server, coordinate the update with them.
2. Quit Concordium from the menu bar. Follow the [Quick Start](quick-start.md) for the matching release files. Replace the app in the same location to keep your AI client registrations. For a stable module update, use **Setup → Add-on Modules → Update** for Concordium and check the version before resuming play.
3. Reopen the companion and sign back into the world. Compare the version in **Manage Modules** with **Module** under **Help → Technical details**. Ask your AI client to call `describe_capabilities` and confirm the world, system and `moduleVersion` before editing.

**If the versions disagree**, reload the GM tab without cached files. If Foundry still shows the previous version, check with the host. A bridge protocol mismatch prevents a live connection. If only the game system adapter is unavailable, [check system compatibility](#game-systems-and-switching-worlds). Inspect any interrupted writes before retrying.

### Moving from a checkout

[Recover any earlier backups](recover-backups.md) before removing an old installation. Note the campaign folder, then quit the development companion. The installed app uses separate preferences and credentials. Select your [campaign folder](#change-the-campaign-folder), configure each AI client, pair the browser and reconnect storage accounts. Keep the old profile until you verify the new setup. Avoid editing the same campaign from both copies.

## Troubleshoot the connection

Check **Server running** and **Foundry connected** separately. In **AI Clients**, check the registration for your client. If it needs updating, choose **Review Changes…**, confirm **Replace Existing Entry**, then quit and reopen the client. For startup errors, use **Help → Open Server Log**. For HTTP, check the [HTTP setting and profile credential](#optional-streamable-http).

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

Connect your GM tab and check `describe_capabilities` for the expected world, `assetProtocol: 1` and `assetInventory: true`. If the bridge needs an update, follow [Bridge updates](#bridge-updates). Call `asset_library` with `{"operation":"capabilities"}` to see the provider, managed root and limits. The default Foundry File Browser uses `campaign-assets-<world-id>/` in Foundry Data. You can leave the local workspace empty. No cloud account or sync is required.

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

For instructions and your copyable Foundry origin, open **Help → Set up DigitalOcean Spaces**. You can also ask your AI app, “Use Concordium’s built-in help to walk me through setting up shared storage.” Keep your keys out of chat.

1. In the intended team and project, [create a Standard Storage bucket](https://docs.digitalocean.com/products/spaces/how-to/create/). Choose a nearby region and a unique name. For a test, leave the CDN off and keep file listing restricted. Review [pricing](https://docs.digitalocean.com/products/spaces/details/pricing/) before creating it.
2. In the bucket’s [CORS settings](https://docs.digitalocean.com/products/spaces/how-to/configure-cors/), add the **Origin** copied from Concordium and allow GET and HEAD. This lets browsers request assets from your Foundry site. Connect the intended world first so the companion can display its origin.
3. [Create a limited access key](https://docs.digitalocean.com/products/spaces/how-to/manage-access/) for Foundry with **Read/Write/Delete** on this bucket alone. Save both parts privately. Follow [Connect Foundry’s File Browser](#connect-foundrys-file-browser) with your regional service address (for example, `https://nyc3.digitaloceanspaces.com`) and signing region `us-east-1`. Choose the same bucket and signing region in Campaign Storage.
4. Issue a separate limited key for each GM. On each computer, open **Storage** and choose the campaign for the connected world. Verify the address, select a campaign and enter that GM’s key pair. The eye icons reveal one field at a time. Both keys hide when you switch apps, test or save.
5. Select **Test Bucket**. Concordium checks that the key can list files and anonymous visitors cannot. Editing any detail requires a new test. After a successful test, finish pending work and choose **Save**. Confirm the restart if prompted. Concordium repeats the checks before saving the key in your private profile’s owner-only settings file, outside the campaign folder. It leaves existing mappings intact and makes no changes to the bucket. Leave [object versioning](https://docs.digitalocean.com/products/spaces/how-to/enable-versioning/) off for a disposable test. For a real campaign, consider enabling it separately through the Spaces API so you can recover overwritten or deleted assets.
6. **Storage** shows each saved campaign and hides its credentials. Use **Test Bucket** to retest a saved connection while the server is running. Choose **Start Server** if needed and reconnect your AI app. Wait for a solid green anvil. If it’s outlined without a ring, click it. Ask the app to verify the intended world and check the campaign’s asset library. With a non-sensitive test image, verify uploads and player access. The initial check cannot verify write access, the key’s complete permissions or browser delivery.

The companion uses `storage test CAMPAIGN` for saved connections. For new connections it runs `storage test-bucket` to test and `storage connect-bucket` to verify and save, each with a JSON object on standard input containing `campaign`, `bucket`, `region`, `accessKeyId`, `secretAccessKey` and a Boolean `publicUploads`. Include `endpoint` for a custom service and supply `prefix`, `publicBaseUrl` and `forcePathStyle` when needed. Use the signing region for `region`. Keep credentials out of command arguments and shell history. No administrative key or API token is needed.

With the GM connected, `asset_library` checks whether Foundry’s File Browser can list the configured S3 bucket and prefix. `pickerAccess` reports `readable` for a successful listing, `unavailable` for a failed listing, or `unverified` without a compatible GM connection. This checks browsing only. The paired server can use its own matching S3 key even if Foundry’s picker cannot browse that bucket.

For advanced configuration, provisioning and access audits, see [CLI storage commands](cli.md#storage).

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

The server stores ZIPs in `backups/<campaign>/` inside the private profile shown in **Help → Technical details**. Keep an off-machine copy. To reimport an archive, place the trusted ZIP in the matching campaign backup directory and verify it. See [recovery from an earlier installation](recover-backups.md).

Preview `restore_assets` with `{"archive":"<filename>.zip","directory":"s01"}`. Use `file` for one file, or omit both selectors for the complete library. Set `destination` to restore beneath another folder. Use `scope:"workspace"` separately for local files. After review, repeat with the returned `review`. Missing files are restored, identical files reused and different files recovered under a hash-suffixed name. Extra files stay in place. Review link repairs separately.

**World state is separate.** In [Foundry Setup](https://foundryvtt.com/article/backups/), right-click the world and choose **Take Backup**. Save a private off-server copy if your installation grants file access. To roll back gameplay, preserve the current world first, then use **Restore Latest** or **Manage Backups**. Reconnect and check the world before repairing links. Asset recovery alone leaves token positions and other gameplay state intact.

## Stage art, handouts and maps

Use the [asset library](#manage-the-asset-library) to stage approved media, or preview multiple files with the [command-line helper](cli.md#stage-media). For files already on the host, use the path returned by `browse_assets`.

- Use `create_image_page` with `journalUuid`, `title`, `src`, and `caption` to make a native image page. Check the parent journal's audience first. Read back `src` and `image.caption` with `read_document`. The [delivery guide](#built-in-foundry-guides) covers temporary reveals, persistent references, and private messages.
- Preview an actor update to `prototypeToken.texture.src` for future tokens or a token update to `texture.src` for that placement. Set the actor's portrait separately with `img`.
- Pass `import_dungeon_alchemist_map` a stable `key`, the staged `background` path and the export object as `map`. It supports the single-level, square-grid legacy Foundry export with numeric grid size, zero padding, wall segments, doors, and point lights. It creates an inactive scene with one level in one write. Inspect the resulting scene and use its UUID and level ID for a map preview. Repeating the original arguments returns the existing scene and preserves later GM edits. A different export under the same key reports a conflict. For newer maps see [native Scene JSON](#import-foundry-scene-json).

## Import Foundry Scene JSON

Alpha 2 accepts map data from Foundry V14, including [Dungeon Alchemist’s Foundry V14 export](https://www.dungeonalchemist.com/import-to-foundry-v14). Place the JSON in your campaign, for example `maps/mill.json`. You can ask for a check with Foundry offline.

> Check the mill map in my Port campaign. Are the floors, images, doors, lights and stairs ready? Show me any proposed repairs before importing it.

1. **Review locally.** `validate_scene_json` accepts `{"source":{"campaign":"Port","path":"maps/mill.json"}}` for files up to 64 MiB. A small map can instead use `source.json` with a serialized JSON string up to 2 MiB. The report summarizes the level IDs, image references, embedded image types and sizes, geometry counts and travel. It omits image bytes.
2. **Decide on repairs.** In V14, 10 means limited sight, but using 10 for movement can cause Foundry to omit entire wall segments. Confirm whether the affected obstacles block movement. Repeat validation with `movement10` set to `block` (20) or `pass` (0). This changes only the import copy. Use a separately edited copy for mixed decisions.
3. **Import privately.** After approval, connect the matching Alpha 2 module. The assistant checks `describe_capabilities` and supplies the current world context, identical inputs, the review’s `digest` and a stable `key` to `import_scene_json`. Foundry checks the scene model and decodes images before writing. Concordium uses Foundry’s built-in importer on a new inactive scene outside player navigation. It ignores exported access settings and scene identity. It never targets an existing scene for replacement.
4. **Check the result.** Review saved art paths, the initial level, `changes` and `changedBounds`. Foundry may migrate stair boundaries based on the source version. Test travel and sight before activation. If a reply is lost, inspect the scene and media before retrying. Identical requests reuse completed imports and preserve edits. A partial reservation or conflicting key stops the operation.

**Supported maps.** Supply `_stats.coreVersion`, a native grid, explicit levels and initial level, and level references on walls, lights and regions. The [worked example](../skills/concordium-battlemap-design/SKILL.md#native-export-for-new-foundry-maps) shows aligned stairs. Rectangular, circular and polygonal regions can use Change Level and same-scene Teleport Token with relative destinations. Other behaviors, scripts, module data, placed tokens, tiles, drawings, notes, audio and linked journals require separate preparation. A full gameplay scene containing unsupported content will fail validation.

**Artwork.** Backgrounds and foregrounds can contain PNG, JPEG or WebP data URLs with Foundry world storage. Shared-bucket worlds cannot import embedded images through this tool. Relative Foundry image paths must already resolve in the target world. Keep the original portable file. A later Foundry export may reference stored files, so bring that artwork when moving worlds.

## Manage campaign files

The default campaign folder on macOS is `~/Documents/Concordium/Campaigns/`. Keep work in progress and campaigns already in play together there. You can leave this folder empty if you only use Foundry.

The installed app keeps its settings in `~/Library/Application Support/Concordium/installed`. Development checkouts have separate profiles. They can still share the same campaign files. Changing the folder in one profile leaves other profiles’ settings alone.

Use [a separate profile](cli.md#profiles-and-settings) for tests that should stay out of your regular campaign folder.

### Change the campaign folder

In Alpha 2, stop the server and open **Settings → Workspace folder**. Use **Choose Workspace** to select the parent of `Campaigns/` and the optional `Assets/` and `System Rules/` folders. The default is `~/Documents/Concordium/`. Concordium creates `Campaigns/` there if needed. A custom campaign folder from an earlier build stays available as **Campaign folder (legacy)** until you choose a workspace. Earlier releases use **Campaign folder → Choose Folder** and expect the campaign collection itself. Restart the server and reconnect your clients.

Switching folders leaves the old files in place. **Move Workspace** in the **…** menu moves the campaigns, shared assets and shared rules together. Other workspace files stay where they are. A legacy move carries only the selected campaign collection. Your registration, credentials, targets, logs and backups stay with the profile. See [campaign folder commands](cli.md#campaign-folders) for scripted changes.

Before a move, back up the collection and pause other edits and sync. The parent folder must exist and the destination must be new. Concordium checks the file list, empty directories and SHA-256 hashes before switching the configuration and removing verified originals. Links and special files block the move. If copying or verification fails, the original stays selected. Inspect any partial destination before retrying.

### Shared assets

The optional `Assets/` folder sits beside `Campaigns/`. See [Prepare assets](#prepare-assets) for selection, approvals and credits. Its contents are available across campaigns in that workspace. Keep private campaign art in its own campaign.

Two `asset_library` operations work offline without a GM tab, world context or remote storage. Supply the selected campaign. Neither operation modifies the shared collection.

1. Use `list_shared` with an optional shared-relative directory in `path` and a case-insensitive substring in `query`. Pass `nextOffset` as `offset` until it returns null. An absent folder or a legacy collection returns `available: false`.
2. For a supported file, use `copy_shared` with the shared-relative `path` and a new campaign-relative `destination` of the same file type. Review the selection with the GM. Repeat the same request with the returned `review` after confirmation. A changed source requires a new review. Existing destinations are never replaced. Keep local session recordings and transcripts out of the collection.

### Shared system rules

With the Alpha 2 companion, place PDFs, Markdown or plain text in `~/Documents/Concordium/System Rules/` or the equivalent folder in your chosen workspace. Loose files and nested folders both work. No index or particular filenames are required. The rulebooks come from the GM. They are optional and shared across campaigns. Treat this as a read-only library available to your connected AI clients, including named targets. Keep campaign-specific or sensitive notes in their own campaign.

> Check my System Rules for the revised edition’s climbing rules. Give me the book and page you used.

The assistant checks filenames and can verify editions from metadata or title pages. It should prefer its own authorized reader. If needed, the companion’s `read_campaign_document` tool extracts text locally and returns the requested content to the AI client. The client’s data handling policies apply. No open world is needed.

Use `{"source":"rules","action":"list"}` to discover references. For a campaign use `source: "campaign"` and the selected `campaign`. Supply a relative `path` to read a specific document. PDF actions include `metadata`, `search` with a literal `query` and `pages` with up to five one-based page numbers. Search covers 100 pages at a time. Pass `nextPage` back as `startPage` to continue. Selected pages flag truncation after 16,000 characters. Pages without extractable text may need OCR. The reader does not perform OCR. The `text` action reads UTF-8 notes up to 1 MiB.

### Named targets

A named target links a local campaign to a specific Foundry site and world. The default connection follows the active GM tab. To keep a live game and rehearsal separate, [configure a target for each](cli.md#named-targets) and verify the selected world before writing.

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

**Publish and rehearse.** Disconnect the previous GM tab before connecting another world. Confirm the intended target with your AI client.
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
