<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/concordium-app.svg">
    <img src="assets/concordium.svg" alt="" width="64" height="64" align="center">
  </picture>
  Concordium
</h1>

Concordium lets a game master prepare and run a Foundry VTT game from a conversation with an AI assistant. Ask it to turn your notes into editable journals, check what each player can see, or help resolve a turn using the rules of your world.

With Alpha 2 you can [develop an idea](docs/usage.md#develop-an-adventure) or [adapt an existing adventure](docs/usage.md#adapt-an-adventure) for your campaign. Review the [adventure proposal](docs/usage.md#review-an-adventure-proposal) in chat before drafting. A private checklist tracks the materials each scene needs. Use [Journal Authoring](docs/usage.md#journal-pages) to organize scenes, NPCs, secrets and clues. Add an [adventure flowchart or clue map](docs/usage.md#adventure-diagrams) to follow scene connections or see what the party can accomplish with partial evidence. Your assistant loads these [specialized procedures](docs/usage.md#built-in-foundry-guides) as needed.

Prepare for standalone play, Foundry or both. When you [publish an adventure](docs/usage.md#publish-an-adventure), your assistant delivers editable Markdown first. You can also request PDF, HTML, a live Foundry edition or a [personal Foundry module ZIP](docs/usage.md#package-a-personal-foundry-module). Build the ZIP offline and import it into a fresh world for each table. Open the adventure’s [local README](docs/usage.md#find-your-files) for links to complete editions and play materials. A full PDF can include a separate print companion for handouts, portraits and maps.

Foundry publication includes organized journals and handouts, actors, items, maps, scenes and supplied audio playlists. Every key NPC gets a sheet and token, including characters outside combat. Ask for journals only to limit the import. Local editions depend on your AI client’s file and export tools.

> The party is about to reach the watchtower. Check whether both players can control their characters and see the courtyard. Is the prisoner visible through the closed door? Report what you can verify. Leave the scene unchanged.

You can follow up with a specific change, inspect it in Foundry, and decide when to bring the players into the scene.

## What you can do

| At the table | Try asking |
| --- | --- |
| [Assess difficulty](docs/usage.md#assess-adventure-mechanics) (Alpha 2) | “Review these checks for our party. Flag any clues we’re likely to miss and assess how dangerous the final fight will be if we can’t rest.” |
| Prepare clues | “Make a player handout from the letter. Keep my notes about the author in a separate GM-only entry. Show me the plan first.” |
| [Prepare a GM journal](docs/usage.md#journal-pages) (Alpha 2) | “Start with the cast and link the scenes by title. If you can export a PDF, include the whole journal with clickable page references.” |
| Rehearse a scene | “Make a private copy of the courtyard and stage the encounter there. Keep the players on their current map.” |
| [Roll offline](docs/usage.md#roll-dice-offline) (Alpha 2) | “Roll 2d20kh1 + 5 three times offline. Show the individual dice and save the seed in your reply.” |
| [Prepare artwork and tokens](docs/usage.md#prepare-assets) (Alpha 2) | “Find the guard’s portrait and show me the match before using it. Then make a framed token for my review.” |
| [Design or import a battlemap](docs/usage.md#design-or-import-a-battlemap) (Alpha 2) | “Plan a two-story mill with a concealed passage. Show me the floor plan before painting it. I want a printable map and a private Foundry scene.” |
| [Import Foundry V14 Scene JSON](docs/usage.md#import-foundry-scene-json) (Alpha 2) | “Check my Dungeon Alchemist export for missing artwork and invalid walls. Show me any repairs before importing it privately.” |
| [Simulate an adventure](docs/usage.md#simulate-an-adventure) (Alpha 2) | “Test how the party can reach the vault if they miss the first clue. Use my [shared rules](docs/usage.md#shared-system-rules) and keep the results private.” |
| Run a session | “Show the letter only to the investigator who found it. Then tell me whose turn it is.” |
| Resume play (Alpha 2) | “Check [saved chat and rolls](docs/usage.md#read-chat-history) after the interruption. Find the original cards and tell me privately what still needs a decision. Don’t post or roll again.” |
| Manage a campaign | “Check which scenes still reference the old map folder. List the proposed repairs before changing any links.” |

## How it works

Your **AI client** (such as ChatGPT or Claude Desktop) uses the Model Context Protocol (MCP) to access tools and guides from the **Concordium companion** on your Mac. The companion sends game requests to the **Foundry module** in your open GM browser tab, even when Foundry is hosted remotely.

The module handles common tasks like editing journals and setting up scenes. For [supported systems](docs/usage.md#game-systems-and-switching-worlds), Concordium automatically selects a **game system adapter** to handle game-specific rules and mechanics. If there’s no adapter for your system, you can still use Concordium for core tasks and handle game mechanics directly in Foundry.

Concordium includes adapters for the following game systems.

- [D&D 5e](docs/usage.md#stage-a-playable-encounter). Alpha 2 adds [skill challenge design and play](docs/usage.md#dd-5e-skill-challenges), alternate abilities for skill checks and reminders for death saves and concentration.
- [Call of Cthulhu 7th Edition](docs/usage.md#call-of-cthulhu-7th-edition) (*Experimental*). Alpha 2 adds characteristic checks, combat card review and chase tracking.
- [Dungeon Crawler Carl](docs/usage.md#dungeon-crawler-carl) (*Experimental*). Alpha 2 adds damage previews, vehicle calculations and reward disclosure checks.

## Quickstart

> **Release status** — Choose a matched companion and module from [GitHub Releases](https://github.com/DavidJBianco/Concordium/releases). The sidebar and automatic setup instructions below apply to the 0.8.0 release candidate. Features marked Alpha 2 require `0.8.0-alpha.2` or later. Start with a backed-up test world.

You’ll need an **Apple Silicon Mac running macOS 15 or later**, GM access to a **Foundry VTT v14** world, and an MCP-compatible AI client.

1. **Install the companion.** Open [Concordium releases](https://github.com/DavidJBianco/Concordium/releases) and expand **Assets** for the latest release. Download and open the `.dmg`, drag **Concordium** into **Applications**, then launch it. If macOS blocks the app, follow the [first-launch instructions](docs/quick-start.md#if-macos-blocks-the-first-launch).
2. **Connect your AI client.** From **Overview**, open **AI Clients**, [choose your client](docs/usage.md#ai-apps) and click **Configure Automatically…**. Check the proposed settings, confirm **Configure**, then quit and reopen the client.
3. **Install the Foundry module.** Under **Assets** on the same release, right-click `module.json` and copy its link address. In Foundry Setup, open **Add-on Modules → Install Module**, paste the link into **Manifest URL**, and click **Install**.
4. **Pair your GM tab.** Open the world as GM, enable **Concordium** under **Settings → Manage Modules**, and save. Verify the site, world, and GM in the companion, then enter the code shown in Foundry. Keep the companion running and the GM tab open.

Try a read-only request in your AI client.

> Which world and game system are connected? Tell me what you can do without changing anything.

**Connected clients can use your GM permissions.** Use a trusted client, keep pairing codes out of chat, and start with a backed-up test world. Your AI provider may receive material the assistant reads.

The [Quick Start](docs/quick-start.md) walks through installation and pairing. The [usage guide](docs/usage.md) has worked examples, storage options, player access checks and recovery steps.

Click the Mac menu bar anvil to check the server, Foundry and client sessions. Use [Quick Actions](docs/usage.md#companion-settings) to manage paired worlds, storage or the server.

## Bridge updates

Use the companion and module from the same build. If the connection fails after an update, follow [Bridge updates](docs/usage.md#bridge-updates) and [connection troubleshooting](docs/usage.md#troubleshoot-the-connection).

## For Developers

- [CLI reference](docs/cli.md) covers profiles, client registration, named targets and storage commands.
- [Build from source](docs/desktop-checks.md#run-from-a-checkout) to run the companion and module from a local checkout.
- [Architecture](docs/architecture.md) follows a request from the AI client to the GM tab.
- [How to create a game system adapter](docs/system-adapters/create-an-adapter.md) walks through a tested example.
- [How to create a system-specific skill](docs/system-adapters/create-a-skill.md) explains how to add a discoverable GM procedure to an adapter.
- [Showcases](showcases/README.md) include three example adventures and their local rehearsal instructions.
- [Contributing](CONTRIBUTING.md) covers development on `dev`, [builds and tests](docs/desktop-checks.md#build-and-test) and the [roadmap](docs/roadmap.md).
- [Security](SECURITY.md) explains how to report a vulnerability privately.

## License and credits

Concordium is available under the [MIT License](LICENSE). See [Credits and further reading](CREDITS.md) for external software, assets and sources behind the guides.
