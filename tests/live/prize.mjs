import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { runWorld } from "./harness.mjs";
import { tools, basic, fixture, id } from "./carl-tools.mjs";
import { render } from "./prize-art.mjs";
import { createHash } from "node:crypto";
test("Prepare a paused Prize opening in a blank independent world", { timeout: 240000 }, async (t) => {
  const brief = await readFile("docs/system-adapters/prize.md", "utf8");
  const { cast, maps } = JSON.parse(brief.split("```json")[1].split("```")[0]);
  const pages = [...brief.matchAll(/```md\n([\s\S]+?)\n```/g)].map((m) => m[1]);
  assert.equal(pages.length, 2);
  pages.push(brief.slice(brief.indexOf("## Private floor manager log")).trim());
  const f = { ...fixture };
  await runWorld(t, f, async ({ gm, player, call, caps, join }) => {
    assert.equal(caps.adapter.id, id);
    assert.ok(caps.actions.includes("advance_carl_actor"));
    assert.ok(
      await gm.evaluate(
        () =>
          game.world.id === "prize-floor" &&
          !game.actors.size &&
          !game.items.size &&
          !game.journal.size &&
          game.scenes.every((s) => s.id === "NUEDEFAULTSCENE0"),
      ),
    );
    const { create, update, act, item, look } = tools(call);
    const m = {
      system: caps.systemVersion,
      brief: createHash("sha256").update(brief).digest("hex"),
      actors: [],
      maps: [],
      journals: [],
      assets: {},
      skills: [],
      attacks: {},
    };
    await call("create_asset_folder", { directory: "" });
    const upload = async (name, base64) => {
      return (await call("upload_asset", { directory: "", expectedWorld: caps.world, filename: name + ".png", base64 }))
        .path;
    };
    const art = async (name, opts) => upload(name, await gm.evaluate(render, opts));
    const atlas = await readFile(new URL("./prize-cast.png", import.meta.url), "base64");
    const portraits = await gm.evaluate(async (data) => {
      const image = new Image();
      image.src = "data:image/png;base64," + data;
      await image.decode();
      const size = image.width / 3;
      return Array.from({ length: 9 }, (_, i) => {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = 320;
        const c = canvas.getContext("2d");
        c.beginPath();
        c.arc(160, 160, 158, 0, Math.PI * 2);
        c.clip();
        c.drawImage(image, (i % 3) * size, Math.floor(i / 3) * size, size, size, 0, 0, 320, 320);
        return canvas.toDataURL().split(",")[1];
      });
    }, atlas);

    for (const [j, data] of portraits.entries()) m.assets[j] = await upload("cast-" + j, data);
    for (const icon of ["ticket", "tool", "live", "safe"]) m.assets[icon] = await art(icon, { icon });
    const owner = await player.evaluate(() => game.user.id);
    for (const [j, [name, type]] of cast.entries()) {
      const img = m.assets[j],
        uuid = await create("Actor", { type, name, img });
      const build =
        j === 6
          ? { type, driverUuid: m.actors[0].uuid, speed: 2, armor: 1, drivingTarget: 2 }
          : {
              type,
              armor: 2,
              level: 1,
              floor: 1,
              stats: { ...basic, ...(j === 0 ? { dexterity: 8 } : j === 1 ? { intelligence: 8 } : {}) },
              ...(type === "mob" && { mobWhisper: false }),
            };
      await act("configure_carl_actor", uuid, { build });
      const sheet = await look(uuid);
      assert.equal(sheet.armor, build.armor);
      if (j === 6) assert.equal(sheet.driverUuid, build.driverUuid);
      // Native fixture preferences and user assignments are outside the generic editor.
      await gm.evaluate(
        async ({ uuid, img }) => {
          await fromUuidSync(uuid).update({
            "prototypeToken.displayName": CONST.TOKEN_DISPLAY_MODES.ALWAYS,
            "prototypeToken.texture.src": img,
          });
        },
        { uuid, img },
      );
      if (j < 2) {
        const userId =
          j === 0 ? owner : await gm.evaluate(async (name) => (await User.create({ name, role: 1 })).id, name);
        await call("set_document_ownership", { uuid, userId, level: "owner" });
        await gm.evaluate(
          async ({ userId, name, uuid }) => {
            await game.users.get(userId).update({ name, character: fromUuidSync(uuid).id });
          },
          { userId, name, uuid },
        );
      }
      m.actors.push({ uuid, img, name });
    }
    const second = await join(cast[1][0]);
    const [mira, kit] = m.actors.map((a) => a.uuid);
    for (const [owner, name, stat, rank] of [
      [mira, "Driving", "dexterity", 5],
      [mira, "Fast Talk", "charisma", 4],
      [kit, "Repair", "intelligence", 5],
      [kit, "Appraisal", "intelligence", 4],
    ]) {
      m.skills.push(
        await item(owner, name, name === "Driving" ? m.assets[6] : rank === 4 ? m.assets.ticket : m.assets.tool, {
          type: "skill",
          rank,
          stat,
          checkType: "unopposed",
          mark: true,
        }),
      );
    }
    for (const [j, name] of [
      [1, "Ratchet"],
      [3, "Receipt cutter"],
    ])
      m.attacks[j] = await item(m.actors[j].uuid, name, j === 1 ? m.assets.tool : m.assets[3], {
        type: "attack",
        stat: "strength",
        rank: 2,
        die: "1d6",
        damageBonus: 3,
        damageType: "impact",
      });
    m.ticket = await item(mira, "Ticket 007", m.assets.ticket, { type: "gear" });
    m.pass = await item(null, "Passenger Pass", m.assets.ticket, { type: "gear" });
    m.box = await item(null, "Bronze Parcel", m.assets[7], {
      type: "lootBox",
      tier: "bronze",
      contents: [{ uuid: m.pass, name: "Passenger Pass" }, { name: "Emergency Mint" }],
    });
    m.award = await item(null, "No One Left on the Shelf", m.assets[8], {
      type: "achievement",
      contents: [{ uuid: m.box, name: "Bronze Parcel" }],
    });
    for (const [j, source] of pages.entries()) {
      const title = ["Receipt 007", "Dispatch docket", "Floor manager log"][j],
        shared = j < 2;
      const journalUuid = await create("JournalEntry", { name: title });
      const { pageUuid } = await call("create_markdown_page", { title, markdown: source, journalUuid });
      if (shared) await call("set_document_ownership", { uuid: journalUuid, userId: "default", level: "observer" });
      await gm.evaluate(async (id) => {
        const page = fromUuidSync(id);
        await page.sheet.render({ force: true });
        await page.sheet.close();
        await page.sheet.render({ force: true });
      }, pageUuid);
      await gm.waitForFunction(
        ([id, source]) => fromUuidSync(id).sheet.element.querySelector("code-mirror")?.value === source,
        [pageUuid, source],
        { timeout: 5000 },
      );
      await gm.evaluate(async (id) => {
        await fromUuidSync(id).sheet.close();
      }, pageUuid);

      m.journals.push({ journalUuid, pageUuid });
    }
    for (const [index, [name, positions, [x, y], hidden]] of maps.entries()) {
      const src = await art("floor-" + index, { index });
      const sceneUuid = await create("Scene", {
        name,
        width: 2000,
        height: 1200,
        padding: 0,
        "grid.size": 100,
        "grid.distance": 5,
        "grid.units": "ft",
        tokenVision: true,
        "environment.globalLight.enabled": true,
        navigation: false,
      });
      const [level] = (await call("find_documents", { type: "Level", parentUuid: sceneUuid })).documents;
      await update(level.uuid, { "background.src": src });
      const levelId = level.uuid.split(".").at(-1),
        levels = [levelId];
      const wall = { levels, move: 20, sight: 20, light: 20, sound: 20 };
      for (const c of [
        [0, 100, 2000, 100],
        [0, 1100, 2000, 1100],
        [1300, 100, 1300, 500],
        [1300, 700, 1300, 1100],
      ])
        await create("Wall", { ...wall, c }, sceneUuid);
      const door = await create(
        "Wall",
        { ...wall, c: [1300, 500, 1300, 700], door: 1, ds: index % 2 ? 2 : 0 },
        sceneUuid,
      );
      const tile = await create(
        "Tile",
        { levels, x: x * 100, y: y * 100, width: 100, height: 100, locked: true, "texture.src": m.assets.live },
        sceneUuid,
      );
      const light = await create(
        "AmbientLight",
        { levels, x: x * 100 + 50, y: y * 100 + 50, "config.color": "#ff2659", "config.dim": 12, "config.bright": 5 },
        sceneUuid,
      );
      const tokens = {};
      for (const [key, [col, row]] of Object.entries(positions)) {
        const a = m.actors[key];
        const { tokenUuid } = await call("place_actor_token", {
          sceneUuid,
          levelId,
          actorUuid: a.uuid,
          actorLink: true,
          key: "cast" + key,
          name: a.name,
          hidden: hidden.includes(+key),
          x: col * 100,
          y: row * 100,
        });
        await update(tokenUuid, { "sight.enabled": +key < 2, "texture.src": a.img });
        tokens[key] = tokenUuid;
      }
      m.maps.push({ sceneUuid, src, level: level.uuid, door, tile, light, tokens, hidden });
    }
    const sceneUuid = m.maps[0].sceneUuid;
    await call("switch_scene", { sceneUuid, operation: "activate" });
    await gm.evaluate(async () => {
      await game.scenes.get("NUEDEFAULTSCENE0")?.delete();
      if (!game.paused) await game.togglePause(true, true);
    });
    assert.ok(
      await gm.evaluate((m) => {
        const get = (u) => fromUuidSync(u);
        return (
          get(m.award).system.contents[0].uuid === m.box &&
          get(m.box).system.contents[0].uuid === m.pass &&
          m.maps.every(
            (map, i) =>
              get(map.sceneUuid).walls.size === 5 &&
              get(map.door).ds === (i % 2 ? 2 : 0) &&
              get(map.level).background.src === map.src &&
              get(map.tile).texture.src === m.assets.live &&
              !get(map.light).hidden &&
              Object.entries(map.tokens).every(
                ([k, u]) =>
                  get(u).actor.uuid === m.actors[k].uuid &&
                  get(u).hidden === map.hidden.includes(+k) &&
                  get(u).texture.src === m.actors[k].img &&
                  get(u).displayName === CONST.TOKEN_DISPLAY_MODES.ALWAYS,
              ),
          )
        );
      }, m),
    );
    for (const [j, p] of [player, second, gm].entries()) {
      await p.waitForFunction(
        (m) =>
          game.paused &&
          canvas.ready &&
          canvas.scene.uuid === m.maps[0].sceneUuid &&
          Object.values(m.maps[0].tokens).every((u) => fromUuidSync(u)?.object?.nameplate?.visible),
        m,
        { timeout: 10000 },
      );
      assert.ok(
        await p.evaluate(
          async ({ m, j }) => {
            const get = (u) => fromUuidSync(u);
            for (const url of [...Object.values(m.assets), ...m.maps.map((map) => map.src)]) {
              const img = new Image();
              img.src = url;
              await img.decode();
              if (!img.naturalWidth) return false;
            }
            return (
              m.journals.every(({ journalUuid }, i) => !!get(journalUuid)?.visible === (j === 2 || i < 2)) &&
              m.actors.every(({ uuid }, i) => !!get(uuid)?.isOwner === (j === 2 || j === i)) &&
              [m.pass, m.box, m.award].every((u) => !!get(u)?.visible === (j === 2))
            );
          },
          { m, j },
        ),
      );
    }
    await mkdir("Data/prize", { recursive: true });
    const archive = await mkdtemp("Data/prize/opening-");
    await writeFile(archive + "/manifest.json", JSON.stringify(m, null, 2));
    f.archive = archive + "/Data";
    console.log("Paused opening", archive);
  });
});
