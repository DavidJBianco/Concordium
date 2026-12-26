# The Bell at Broken Watchtower

## Assignment for the AI assistant

Build an original, playable D&D 5e adventure in a fresh local Foundry world using Concordium. Then, on the GM’s cue, run that same adventure in about 15 minutes. You operate the GM, both fictional adventurers and the opposition. The human watches and may interrupt. Use this document as your entire creative brief. No previous chat, prepared campaign, adventure module, uploaded art or named actor IDs are assumed.

**Success has two independent measures.** Can an assistant turn this brief into a working adventure using the product a GM has? Can another assistant pick up the resulting world, tell the story and verify what the players actually experience? Keep a short private record of both. A good playthrough can still expose a missing preparation feature.

### Five acceptance priorities

1. The inn and the watchtower are separate scenes. All combat uses one active encounter on the continuous watchtower grid. Verify the tracker and each combatant’s token on both clients.
2. Verify that shared checks and saves display the acting token or character, including on the player screen. The GM remains the author. Keep private checks private.
3. Control illumination with Foundry lights. Check ordinary vision, closed and open door sightlines, darkness and relighting.
4. Keep the letter editable in Markdown. Use separate paragraphs for the clue lines. Verify the player sees BLUE down the left margin without literal backslashes.
5. The key is a real inventory item once found. Verify acquisition in a disposable test copy. It must be absent from the unplayed opening.

Keep a private baseline before testing actions. Use a separate copy for rolls, delivery, key acquisition and combat checks. Never launch the observed run during verification.

### Ground rules

- Work only on a disposable local Foundry 14 world with D&D 5e and Concordium. Prefer the tested 6.1.2 system with 2024 defaults. Identify the actual versions, rules profile and sources of imported content. Use the same companion, module, MCP client and built-in guides available to a GM. Use the private session’s `describe_capabilities` first, check identity and advertised operations, and bind subsequent calls to its world context. Stop if the environment is hosted, ambiguous or a real campaign.
- The operator may supply a blank local world, a private companion profile, pairing, an independent GM browser and a disposable player account/browser. The player controls both heroes for this demonstration. For testing, show the GM and player on separate displays. For a recording, show only the GM and verify the player independently in the background. Follow the active hero’s vision. On NPC turns release GM selection and fit the entire map beside chat. Tell the recorder that GM-only information can appear. Use a fresh local asset folder for this run. Do not change unrelated worlds, settings or campaigns.
- **No hidden setup.** No seeded Watchtower content, direct database writes, browser JavaScript to create documents, prebuilt scenes, or harness calls to bypass Concordium. Ordinary desktop tools may create original local art and run the test environment. Foundry content and uploads go through Concordium wherever supported. Mark each gap before using a fallback. Keep GM-only information off player screens and public chat.
- Record actual GM prompts, answers, useful defaults, capability gaps and any confusing steps. Group missing decisions into a single short question when needed. The brief supplies creative defaults. Do not ask the GM to retype them. If a required field or operation is missing, explain its effect, finish independent work and offer the smallest native UI step. Use it only with GM agreement and record who did it. Never claim that an assisted build was wholly MCP-driven.
- Use a unique run label and stable placement keys. Inventory existing work before creating anything. Save returned asset paths, document UUIDs, token-to-actor links, level IDs, scene positions and ownership in a private build manifest as you go. On interruption reconcile the live state and resume at the first missing step. Never replay an uncertain write, item grant, upload or roll blindly.

## The story

At dawn, the town council will surrender the river crossing unless someone produces the real toll ledger. The tower’s bookkeeper, Orin Reed, hid it inside the bell’s counterweight. The watch captain has locked Orin in the tower. One toll will summon the reserve. The heroes must get Orin and the ledger out. A ringing bell changes the escape, never ends the story on its own.

### Cast and starting sheets

Use actual **character** actors for the two PCs. Link every appearance of each hero across scenes to that one actor. Assign Owner only to the test player and leave NPC sheets private. These are demonstration builds. Use native character progression and accept documented derived values. Check every item and skill on the resulting sheet. Use installed free content and avoid requiring purchased packs.

| Actor | Build target | Required for play |
| --- | --- | --- |
| Nessa Vale, courier | Human rogue 5, Thief. STR 10, DEX 18, CON 14, INT 14, WIS 12, CHA 10. Aim for 38 HP. | Stealth and Investigation proficiency, thieves’ tools, studded leather, equipped shortbow, 12 arrows, dagger, one potion of healing. Blue scarf. |
| Ivo Ash, archivist | Human wizard 5, Evoker. STR 8, DEX 14, CON 14, INT 18, WIS 12, CHA 10. Aim for 32 HP. | Arcana and Investigation, spellbook, focus, Fire Bolt, Minor Illusion, prepared Hold Person, one available third-level slot or more. Amber coat. |
| Door guard and bell guard | Two independent unlinked tokens from one humanoid Guard NPC. | Check actual HP, AC, Wisdom save and weapon. The bell guard operates the rope. Distinguish by red and gold shield borders. |
| Reserve | Third unlinked Guard, initially hidden and absent from initiative. | Appears only after the alarm. Black shield border. |
| Orin Reed | Unlinked Commoner, green waistcoat, no weapons needed. | Behind the cell door. Does not participate in initiative. |

For 2024 defaults choose the Human origin feat Skilled, take average HP after first level, give Nessa expertise in Stealth and Investigation and Ivo expertise in Arcana. Use the system’s ordinary advancement choices for unspecified details. Favor exploration skills and avoid passive automation. Inspect imported defaults, including Sneak Attack, spell components and slots. When class choices matter use the sheet’s actual rules. Never silently approximate a PC with an NPC. Record differences from the targets.

## Build pass

### 1. Find the character-building boundary first

Read the preparation, player access, delivery, combat and D&D guides. Inspect available document fields with `describe_document_type`. Search existing documents and compendiums before creating or importing actors. Start with Nessa. Try supported creation, class, abilities, skills and item operations, and compare the editable sheet to the table. Repeat for Ivo. Separate missing operations from missing pack content and unsuccessful tool calls.

If available, use `configure_character` for reviewed base scores, native spell preparation and explicit initial slots, and `advance_character` for class levels, species and background. Begin with 16 in Nessa’s Dexterity and Ivo’s Intelligence if choosing the +2 increase at fourth level. Account for any background bonuses exactly once. Complete native GM choices, then check actual sheets, including available spell slots. Record these choices separately from any missing tool. The generic Actor editor can create a named character and set art but has a restricted field list. Do not assume it accepts arbitrary system data. If the live adapter cannot finish progression, record the exact gaps. Propose a native sheet completion or approved prebuilt character import. Keep a separate score for from-scratch authoring. For NPCs prefer `search_compendium` and `import_compendium_entry`. Use `give_actor_item` for missing inventory, then `inspect_actor` to verify equipped items, quantity, activities, preparation and legal targets. A copied class item alone does not demonstrate a working level-five character.

### 2. Make and deliver the art

Create original art from the following instructions. These are asset specifications, not references to files already on disk. Use an available image tool or original vector drawings rendered to PNG. Use a consistent painted storybook style, slate blue shadows and warm brass highlights. No watermarks, embedded secrets, figures on maps, baked-in labels or grid lines. Use clear silhouettes at token size.

| Files | Specification |
| --- | --- |
| `inn.png`, `watchtower.png` | The inn is 1800 × 1200. The watchtower is one continuous 3100 × 1200 overhead map with Rain Court on the west and the Bell Chamber on the east. Match the layout below, north up, no perspective. Keep walkable floors clear and every doorway aligned with the indicated opening. |
| `nessa.png`, `ivo.png`, `orin.png` | Three 512 × 512 shoulders-up portraits with contrasting clothes as listed above. Center faces for circular crops. |
| `door.png`, `bell.png`, `reserve.png` | Three matching 512 × 512 shield emblems with the indicated borders. Use placement-specific art for the three guards. |
| `seal.png` | 900 × 600 player handout. A cracked brass bell stamped into green wax beside a torn blue thread on parchment. Include a tiny sketch of a counterweight. No text. |

Preview all nine files locally. Use `create_asset_folder` for a dedicated directory beneath this world’s campaign asset root. Inspect with `browse_assets`, then use `upload_asset` or the Concordium media staging helper through MCP. Keep each file below 16 MiB. Record the returned paths, verify availability in Foundry and use those paths for every reference. Do not substitute local file URLs. Spot-check each texture on the rendered canvas. Report missing art honestly if generation or upload is unavailable.

### 3. Build two playable maps

Use `apply_document_batch` in dependency order. Create each Scene with zero padding, a 100-pixel square grid, five feet per square, token vision on and an illuminated point of interest. Find its default Level, set the Level’s `background.src` to the uploaded map, and reference its actual ID for tokens, walls, lights and notes. Keep the watchtower out of player navigation until the GM brings the party over. Inspect each scene with `preview_scene_map` and a private GM view. Check alignment and actual player sight before relying on a visual cue.

Coordinates below are zero-based grid cells from the top left. For tokens multiply each coordinate by 100. For pins and lights add 50 to each result. Wall endpoints are grid intersections and take no offset. All tokens occupy one square. Leave a clear path through the indicated doors. Adjust only after checking the art, then record the actual geometry.

| Scene | Art direction and positions | Foundry details |
| --- | --- | --- |
| The Copper Kettle | Amber hearth at (3,2), tables around the perimeter, long bar across the top. Nessa (6,7), Ivo (8,7), letter (7,5). | Ember light by the hearth, 10 ft bright and 20 ft dim. Pin the letter to its player-safe page. Start here. |
| Broken Watchtower | Rain Court occupies columns 0–12. Wet cobbles, Nessa (3,8), Ivo (4,9), blue drain (10,9), cracked stone (8,4). The Bell Chamber occupies columns 13–30. Door guard (21,6), bell guard (24,4), rope (26,3), reserve (29,9), Orin (27,8). | One scene, level and grid. The arch on the shared wall is the only crossing. Keep its approach clear on both sides. |

- **Arch.** Run a solid wall from (13,0) to (13,5), a closed operable door to (13,7), then solid wall to (13,12). Closed walls and doors block movement, light and vision. Leave the passage open in the art. Use an initially lit Foundry lantern at (12,6) and an interior torch at (23,5) with enough reach to light the bell and cell. Draw only unlit fixtures. Keep flames, glow, light spill and reflections out of the artwork.
- **Lantern and exits.** Give the arch light its own locked scene Tile clear of the doorway and token path. Find and load a recognizable glowing lantern and a cold steel lantern. Use the light’s actual state to choose `texture.src`. Switch the light and image together. Test extinguish and relight at normal zoom on both clients, allowing true darkness to hide the fixture. Mark the main gate and the service route on the west edge with exit icons. Identify the chosen route during the escape and check that it is on screen. Use lighting and walls to protect undiscovered areas.
- **Cell.** Transparent bars block movement along (25,7) → (29,7) → (29,10) → (25,10) → (25,9). Add a locked cell door from (25,9) to (25,8) and bars to (25,7).

Use `place_actor_token` with distinct scene-specific keys for noncombat placements. On the combined watchtower map use `stage_encounter` once for both linked heroes and the two unlinked active guards. Place Orin and the hidden reserve separately. Do not start combat during preparation. Reconcile any interrupted staging with the original key and original arguments. Give PC tokens sight and confirm that the player can select both. Hide the reserve from the player and tracker. If the map art does not match the playable geometry, fix it before presenting the room.

### 4. Write the journals

Create two separate JournalEntry documents. Use native `create_markdown_page` for the following pages and `create_image_page` for the seal. Verify source with `read_markdown_page` and reopen the Markdown editor. Use `get_document_ownership` to check the actual recipients. The test player receives Observer on **A letter left at the Kettle** only. Pin its letter page using the returned journal and page IDs. Keep **The captain’s orders** private.

**A letter left at the Kettle** · Letter page

> My friend,
>
> Blue thread marks the safe way.
>
> Look below the arch.
>
> Under the stones lies the key.
>
> Every toll brings another watchman.
>
> If they take me, find what balances the bell.
>
> — Orin

**A letter left at the Kettle** · Seal page

Use the wax seal image. Caption it “The tower seal is cracked. A strand of blue wool is caught underneath.”

**The captain’s orders** · GM page

> The first letters spell BLUE. The blue drain hides the cell key. The cracked stone has a loose iron grate. On a noisy approach the guards start alert. Orin is behind the east cell door. The ledger is in the counterweight. On the third round the bell guard tries to ring the bell. One toll brings the reserve. Ringing the bell takes an action on the guard’s turn while beside the rope. The captain has already fled.

Create a second private page, **After the toll**, for the debrief. Begin with “No events recorded yet.” Preserve the editable source and use the last observed Markdown when updating it. Locate an ordinary silver ring or a small trade good in an available pack for the reward. Record its source and agreed name. Do not give it yet.

### Rain Court lighting check

Set the watchtower at night with global illumination disabled. With the arch closed, the lantern supplies the courtyard’s only illumination. Check that the chamber torch cannot shine through the closed door. Give each hero only the sight their sheet grants. For these humans, use ordinary vision with zero unlit sight range unless a feature changes it. Keep their token vision enabled. Give the lantern a bright radius of 20 feet and dim radius of 60 feet. Use 20 and 65 feet for the interior torch. Light from either side may cross an open arch. To test darkness with the arch open, extinguish both sources and then restore them. Place the heroes where the lit arch is visible.

Before play, record the lantern’s initial state and toggle it off through Concordium. Confirm on the player client that previously lit ground is out of sight, accounting for remembered terrain in explored fog. Check the GM view separately with no token selected. Verify the unlit art shows no flame or glow. Restore the lantern and confirm the light returns on the player client. During play, extinguishing or relighting the lantern should require changing only that light.

### 5. Hand off the built world

Check each map with `check_scene_readiness`, including the exact player, linked heroes and letter pin. Compare both clients. Confirm two distinct maps, four hero placements across two world PCs, two independently woundable guards, one hidden reserve, one prisoner, four starting combatants, all nine asset paths and both journal audiences. Verify the prepared spell, usable slots, ammunition, armor and skill modifiers. Confirm no duplicates by re-reading the inventory and scene contents. Resolve blockers before starting. A partially authored scene can be reviewed without playing it.

Give the GM a short build report and a private manifest. Record the starting sheets, source items, map and roster references, permissions, doors, targets, active scene, hidden states and remaining manual decisions. Store the manifest outside the world so a different assistant can resume. Do not store credentials or pairing codes. Keep the same disposable world running, or preserve it with a supported local backup and verify the restored references. Do not rebuild a simpler replacement for the play test.

**Stop for review.** Show the GM the build results, any native interventions and the two opening views. Wait for the observer to start voice and explicitly begin. If interrupted during a write, verify what happened before resuming.

## Play pass

Read the manifest and inspect the saved world. Confirm which game system, scene and character IDs are active. Use these same PCs and maps throughout. The human observes. The operator makes ordinary decisions for the two fictional PCs and the GM, including reactions, spell expenditure, native saves and whether to apply confirmed damage. If a real participant takes a role, give that person their decisions. No automatic follow-up resolution.

Narrate in the third person. Keep GM knowledge separate from what the characters have discovered. Identify who handles each prompt and wait for visible state changes before announcing outcomes. Describe intent and where to look before each action. Leave time to see the result on both screens, then explain the actual outcome and what changed. Use plain language for the story. Briefly distinguish a Concordium action from a native GM choice when relevant. Do not read tool names or UUIDs aloud. Speak private facts only to the observing GM. Use real dice. Accept misses, use alternate paths and never force the planned result. Pause for questions before important writes. If someone says stop, hold further actions, inspect any pending result and recap before resuming.

Use two pacing options. For a 15-minute recording the operator plays both sides, uses the four scene budgets below and pauses at meaningful decisions or pending native prompts. For interactive testing let the human direct the PCs, answer their questions before acting and expect a longer session. State who acts next. Avoid repeated confirmations for choices already made. Explain conflicts such as readying a spell while concentrating before committing. Track readied actions by trigger, reaction and expiry.

Use named system skills for Investigation, Stealth and Perception. Show actual dice and modifiers. Post spoken character lines as in-character chat using the correct speaker and audience. Keep private whispers private. Inspect turns in the background without taking the viewer away from chat. If movement is interrupted, stop, reconcile actual position and speed spent, then plan only the unfinished route.

### At the Kettle · about three minutes

“Nessa turns the envelope over. The wax bears the tower bell, but the thread is the same blue her brother used to mend his coat.” Orin is Nessa’s brother. Ivo recognizes the counterweight sketch on the seal as a reference to the bell mechanism.

1. Activate the inn for the test party. Show the seal and letter as individual pages with `list_handout_recipients` and `show_handout`. Confirm both pages in the player client and the absence of the captain’s orders.
2. Nessa examines the message. Make a public Investigation check against adventure DC 12. On success she reads BLUE down the left margin. On failure Ivo spots the wool but they must search the courtyard. Confirm the actual bonus and total.
3. While the player reads, use `switch_scene` with `view` to inspect the combined watchtower privately. Verify the player stays in the inn. Explain the difference, then use `activate` for the party and confirm both PCs can see and move.

### Rain Court · about four minutes

“A lantern hangs beside the arch. A blue iron drain cover rattles in the rain. Behind the door, someone is counting the minutes until dawn.”

- If the code was solved, Nessa retrieves the key under the cover. Otherwise use a DC 12 Perception check. On a failure the key slips into the drain and she will need her tools. Record who has the key in a private note. Inspect Nessa’s inventory first. On recovery create a single **Watchtower Cell Key** as an embedded loot item on her linked actor using `apply_document_batch`, quantity one, with the installed `icons/sundries/misc/key-round-steel-blue.webp` artwork. Save its UUID and check the inventory and icon on both clients. On resumption reconcile any existing key before creating anything. Leave it absent if it slipped away.
- If the party chooses darkness, Nessa can extinguish the lantern from beside the arch. Verify the player view before resolving attempts to hide. Track who can see and hear each hero separately.
- If the party chooses a distraction, Ivo uses Minor Illusion to mimic hoofbeats outside. Check actual range, components and available activity. If a template or native prompt appears, handle it as the GM and record the handoff. Nessa approaches quietly. Compare her Stealth result with the guards’ passive Perception. The GM adjudicates the distraction. Quiet entry buys time. On detection move the bell guard beside the rope and bring the alarm deadline forward to round two. No automatic surprise condition.
- Open the arch when the fiction calls for it. Verify the change in sight on the player screen. Move the same tokens through the opening in either direction. Keep both areas on screen or pan as needed. Never switch scenes or copy tokens at the arch. Check that a guard crossing it retains the same combatant, health and effects.

### The Bell Chamber · about six minutes

“The bookkeeper grips the bars. Above him a brass weight swings over the floor. The watchman in the gold shield turns toward the rope.”

- At the first hostile action on either side of the arch, inspect the staged encounter. Match the two PCs and two guards to their live tokens. Roll missing initiatives, confirm order and start combat. Before resolving the action, verify that the encounter is active on the watchtower scene and both clients show the same round and current turn in Foundry’s combat tracker. If either check fails, pause and reconcile without rerolling. Show the human whose turn it is. Follow the tracker, including NPCs. The door guard blocks the approach. The bell guard moves toward the rope. On the deadline round or later, an able guard next to the rope spends an action to ring it. If the toll sounds, reveal and add the existing reserve once and roll initiative for that combatant. Keep the reserve hidden otherwise.
- Ivo’s preferred move is a third-level Hold Person on both eligible visible humanoids. Check the prepared spell, range, components, available slot, exact targets and concentration. Keep the original usage card UUID. Use `inspect_save_card` and one reviewed `resolve_save_step` at a time if available. Resolve initial saves first, apply only to failed recipients and check each end-of-turn repeat before advancing. Release only that defender’s matching effect on success and verify the others. Reinspect after interruptions. For native fallback uncheck successful defenders on the original card before applying effects. On two saves nobody is paralyzed. On one save only the failed defender is affected. On two failures track both. Resolve repeat saves and concentration at the proper times. If no legal cast is available, use Fire Bolt against a legal threat or move to help Nessa.
- Nessa prioritizes opening the cell. Once she reaches the lock, check her inventory for the recorded key before opening the cell. Without it she attempts a Dexterity check with thieves’ tools against adventure DC 13. On failure Orin slides her a bent wire so she can try again next turn. If a guard blocks her, she attacks an eligible target or takes another legal action. Check cover, range, nearby threats, advantage and Sneak Attack eligibility. Never assume the same damage formula as the earlier NPC rehearsal.
- For an attack show the kept die, modifier, target, hit or miss and ammunition. Check reactions. On a hit roll linked damage natively, explain dice and modifiers, verify critical dice where applicable, and apply once after checking recipients and any prior automation. On a miss verify unchanged HP. Inspect the other unlinked guard and original actor. Resolve opposition fairly. Use the potion only for an injured ally when legal. Confirm consumption and healing. If nobody needs it, keep it and mark the healing path untested.
- Immediately when the cell opens during combat, add Orin’s existing token to initiative once, roll missing initiative and verify the current turn did not change. On an escape, move to the established exit and confirm the character is clear. Remove the combatant and retire the token from view. Preserve the underlying actor and check ongoing concentration, duration, repeat saves and the next combatant. Exiting on a reaction must not advance the turn. For an unlinked actor retain the hidden backing token.
- Once released, Orin opens the counterweight and gives Ivo the ledger. With the bell silent they leave by the front gate. If the reserve arrives, Orin points to a service exit. If the prisoner remains trapped when the party must retreat, he calls out where the ledger is hidden. End on a rescue, a partial recovery or a retreat according to actual play. The clock is a pacing target. Never skip a pending save or invent a victory to fit it.

### Close · about two minutes

End the encounter with GM confirmation when combat is over. On rescue Orin gives Nessa the recorded reward. Verify one new inventory entry. Give the reward and ledger suitable artwork from verified assets. Check that it loads on the recipients’ sheets and keep any correction on the same owned item. Otherwise log the outstanding rescue and withhold the reward. Post a short player-safe summary. Update **After the toll** privately from observed events. Compare both PCs’ final HP, slots, items and conditions against the starting manifest.

**Hold the final view until the observer explicitly acknowledges it.** Ask about narration timing, legibility, the private preview and any surprising action. A voice interruption does not cancel a submitted operation. Announce window closure before stopping. Restore the disposable fixture from the reviewed clean state for a repeat or retire only this test environment as agreed. Never delete shared assets or campaign history.

## Deliverables

Return a short GM summary and a private build and play record. Use one row per significant step.

| Phase and GM intent | Concordium operation or native step | What the GM saw | What the player saw | Verified result, gap or next decision |
| --- | --- | --- | --- | --- |
| Build · create Nessa | | | | |
| Build · upload and place artwork | | | | |
| Build · player access and encounter | | | | |
| Play · private preview and activation | | | | |
| Play · spell, attacks and consequences | | | | |
| Play · ending and persistence | | | | |

Mark each operation **verified through Concordium**, **native assistance**, **blocked** or **not exercised**. Record the number and substance of clarifications, any repeated work, exact capability gaps and failed or uncertain calls. Separate missing content from missing product functionality. Distinguish human observations from automated assertions. Include enough information to repeat the run without assuming the same dice.
