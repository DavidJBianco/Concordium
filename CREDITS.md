# Credits and further reading

The packaged companion and module include their software libraries. For normal play, you supply [Foundry Virtual Tabletop](https://foundryvtt.com/), your world’s game system and a compatible AI client. You can skip everything under [Tests and showcases](#tests-and-showcases).

## License scope

The [MIT license](LICENSE) covers the project’s source and original artwork, including the icons and showcase portraits, to the extent the contributors hold rights in them. Outside works remain subject to their own terms. References to installed assets do not grant redistribution rights.

## Concordium companion and Foundry module

| Component | Outside software | Where to find the credits |
| --- | --- | --- |
| macOS companion | The installer includes Node.js and the local server’s libraries, including Artificium Server, Artificium Clients, the JSON and TOML parsers and the Model Context Protocol SDK. | The [macOS packager](scripts/package-macos.mjs) writes `Node-LICENSE.txt` and `Third-party notices.txt` to the app’s `Contents/Resources` folder. |
| Foundry module | Zod by Colin McDonnell validates data. The tssrp6a library by Benjamin Grosse, Dmitry Bufistov and Denis Kruschinski supports browser pairing. | The [module build](scripts/build.mjs) includes `zod-LICENSE` and `tssrp6a-LICENSE` in the ZIP. |

Personal Foundry module publication uses Foundry Gaming’s [Foundry VTT CLI library](https://github.com/foundryvtt/foundryvtt-cli) to compile and read Adventure packs, [classic-level](https://github.com/Level/classic-level) with LevelDB and Snappy for the database, and [Marked](https://github.com/markedjs/marked) for journal reading views. The Companion includes their notices. Foundry’s [Adventure documents](https://foundryvtt.com/article/adventure/) informed the native import, media and repeat-use guidance.

Concordium includes adapters for D&D 5e, Call of Cthulhu 7th Edition and Dungeon Crawler Carl. Foundry loads the game system installed for your world. The adapters use that system’s rules and data. The game systems and rulebooks are distributed separately.

The D&D adapter and its guides adapt the rules for checks, damage, concentration, spell targets and encounter budgets.

This work includes material from the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at <https://www.dndbeyond.com/srd>. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at <https://creativecommons.org/licenses/by/4.0/legalcode>.

The Carl adapter’s vehicle calculations, damage review and GM guidance also draw on Renegade Game Studios’ [Dungeon Crawler Carl RPG Core Rulebook](https://dungeoncrawlercarl.renegadegamestudios.com/dungeon-crawler-carl-rpg-core-rulebook/).

## Build tools

The [Finder layout script](scripts/installer-layout.py) and its lockfile are adapted from [Mysterium](https://github.com/DavidJBianco/Mysterium) under its [MIT license](scripts/Mysterium-LICENSE). The installer follows Mysterium’s window geometry, icon positions and two-step instructions. Only the build and verification tools use uv, ds-store and mac-alias. The application ships without these dependencies.

The companion compiles ArtificiumDesktop and ArtificiumUI from the build-only `artificium-desktop` Swift source package. The app includes its MIT notice.

The macOS packager uses Artificium Build and its tar dependency to stage the verified Node executable and license. Both are build-only dependencies.

The [adapter builder](scripts/adapter-sources.mjs) uses [yaml](https://github.com/eemeli/yaml) by Eemeli Aro (ISC) to read skill metadata. This dependency runs only during development and packaging.

## Tests and showcases

These tools and assets stay outside the companion and module packages.

### Test harness

- The optional [native scene test](tests/live/native-scene-json.mjs) uses keyxmakerx’s [trimmed Lions Gate fixture](https://github.com/keyxmakerx/dungeon-alchemist-toolkit/blob/23ea4c634d85bcff8d0c8f79b9226e0dd77ac67f/test/fixtures/lions-gate-trimmed.json) from Dungeon Alchemist Toolkit for multi-level compatibility checks. The fixture is supplied separately.
- The [live Foundry harness](tests/live/harness.mjs) uses Playwright and Chromium to operate GM and player clients.
- The [source tests](docs/desktop-checks.md#build-and-test) use rclone to simulate S3 storage locally. [Repository privacy checks](docs/desktop-checks.md#local-privacy-checks) use Gitleaks.
- The [system switching tests](agents/system-adapters/milestone-d.md) use ALIEN to check how Concordium works without a dedicated adapter.

### Showcase artwork, audio and add-ons

- **Artwork** — The [Watchtower showcase](tests/live/showcase.mjs) references Foundry’s lit iron lantern, steel lantern and exit icons by path. Other test scenes also use token and item icons from the local Foundry installation.
- **Audio** — Foundry’s Epic combat theme supplies turn cues on the Watchtower GM client.
- **Initiative display** — [Carousel Combat Tracker](https://github.com/theripper93/combat-tracker-dock) by theripper93 displays turn order in the Watchtower showcase. The [presentation helper](tests/live/presentation.mjs) installs a pinned release in the isolated test environment.

## Further reading

These sources inform development and GM guidance. They require no installation.

- Foundry Virtual Tabletop’s [Dice Modifiers](https://foundryvtt.com/article/dice-modifiers/) describes modifier syntax and order of evaluation used for Concordium’s [offline dice](docs/usage.md#roll-dice-offline) and [combat guide](skills/concordium-combat/SKILL.md#rolls-and-player-requests).
- The [system study](agents/system-adapters/study.md#evidence-and-scope) cites the Foundry implementations and rulebook passages consulted for the three adapters and the ALIEN comparison. The [Keeper procedures](agents/system-adapters/milestone-c.md) document additional Call of Cthulhu references.
- The [D&D Mechanics Design skill](systems/dnd5e/skills/mechanics-design/SKILL.md) compares SRD 5.2.1 with Wizards of the Coast’s 2014 Basic Rules on [equipment](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/equipment), [ability checks](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/using-ability-scores) and [combat encounters](https://www.dndbeyond.com/sources/dnd/basic-rules-2014/building-combat-encounters). The guide combines the editions’ numeric benchmarks and explains their different uses.
- Chaosium’s *Call of Cthulhu Keeper Rulebook* and *Quick-Start Rules* inform the [Keeper’s difficulty, clue and danger guidance](systems/CoC7/skills/mechanics-design/SKILL.md). Renegade Game Studios’ *Dungeon Crawler Carl Roleplaying Game Core Rulebook* informs [Carl checks and encounter scaling](systems/dungeon-crawler-carl/skills/mechanics-design/SKILL.md). The [Mechanics Design review](agents/system-adapters/mechanics-design.md) lists the relevant pages and uses Free League’s *ALIEN Evolved Edition Starter Set Rules Reference* as a comparison.
- Foundry Virtual Tabletop’s [Backups and Snapshots](https://foundryvtt.com/article/backups/) explains the world backup and recovery options used in the [campaign backup skill](skills/concordium-storage-backups/SKILL.md#backups-and-recovery).
- Dungeon Alchemist’s [Foundry V14 import guide](https://www.dungeonalchemist.com/import-to-foundry-v14) and Foundry Virtual Tabletop’s [Scenes](https://foundryvtt.com/article/scenes/) inform the native import and target scene precautions in [Battlemap Design](skills/concordium-battlemap-design/SKILL.md) and [Scene Preparation](skills/concordium-scene-preparation/SKILL.md).
- Foundry Virtual Tabletop’s [wall movement types](https://foundryvtt.com/api/v14/variables/CONST.WALL_MOVEMENT_TYPES.html) inform the native wall checks in [Scene Preparation](skills/concordium-scene-preparation/SKILL.md).
- Foundry Virtual Tabletop’s [Walls](https://foundryvtt.com/article/walls/) and [Map Notes](https://foundryvtt.com/article/map-notes/) explain secret door controls and journal permissions for private discovery pins in [Scene Preparation](skills/concordium-scene-preparation/SKILL.md#mark-level-transitions).
- [How to run Skill Challenges in Dungeons & Dragons 5.5e](https://www.gamesradar.com/tabletop-gaming/how-to-run-skill-challenges-in-dungeons-and-dragons-5-5e/) by Joel Franey, GamesRadar+, 25 December 2026. The [D&D 5e skill challenges guide](systems/dnd5e/skills/skill-challenges/SKILL.md) adapts his best-of-five format and combines the party’s checks against a shared DC each round.

### Adventure journals

These references informed the journal layouts and investigation guidance in [Journal Authoring](skills/concordium-journal-authoring/SKILL.md). The comparisons use original adventures.

- Wizards of the Coast’s [Frozen Sick](https://www.dndbeyond.com/sources/dnd/wa/frozen-sick) illustrates the classic progression from an adventure overview to keyed locations, descriptions and discoveries.
- Justin Alexander’s [The Art of the Key](https://thealexandrian.net/wordpress/35180/roleplaying-games/the-art-of-the-key) and [The Essential Key](https://thealexandrian.net/wordpress/35201/roleplaying-games/the-art-of-the-key-part-2-the-essential-key) in The Alexandrian inform the sequence of immediate impressions, entry checks and details triggered by interaction.
- Gavin Norman’s [Winter’s Daughter](https://d1vzi28wh99zvq.cloudfront.net/pdf_previews/270795-sample.pdf), published by Necrotic Gnome with layout by Sascha Schnitzer, illustrates compact location descriptions and grouping consequences with features.
- Kelsey Dionne’s [How to Write a D&D Adventure](https://www.thearcanelibrary.com/blogs/news/how-to-write-a-d-d-adventure-the-complete-guide) at The Arcane Library informs the use of self-contained encounters and brief NPC cues.
- Mike Shea’s [Write One Page of Prep Notes](https://slyflourish.com/one_page_prep_notes.html), [Using the Lazy DM’s Eight Steps at the Table](https://slyflourish.com/using_the_8_steps_at_the_table.html) and [Secrets and Clues](https://slyflourish.com/sharing_secrets.html) at Sly Flourish inform concise GM overviews and flexible opportunities to reveal information.
- Justin Alexander’s [Left Hand of Mythos — Revelation Lists](https://thealexandrian.net/wordpress/49458/roleplaying-games/left-hand-of-mythos-part-1-revelation-lists) illustrates grouping evidence by conclusion and linking back to its sources. The [GUMSHOE System Reference Document](https://pelgranepress.com/2013/10/24/the-gumshoe-system-reference-document/) from Pelgrane Press, edited by Robin D. Laws with additional material by Kenneth Hite, describes recording leads into and out of scenes. Both inform [Secrets and clues](skills/concordium-journal-authoring/SKILL.md#secrets-and-clues) across systems.
- Sean Esopenko’s [From PDF to Foundry](https://fromthetabletop.seanesopenko.ca/blog/2025-01-06-foundry-adventure-import/) and Foundry Virtual Tabletop’s [Journal Entries](https://foundryvtt.com/article/journal/) inform the choice of separate entries for side-by-side reference and linked pages for individual locations.

<!-- For roleplaying articles, credit the original source alongside the affected skill.
- [Article title](canonical URL) by Author, publication and date. How the idea informs [skill or section](relative link).
-->
