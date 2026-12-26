import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { runWorld } from "./harness.mjs";
import { cast, castImage, crew, tide, log } from "../../showcases/last-broadcast/inputs.mjs";
import { render } from "../../showcases/last-broadcast/art.mjs";
import { readPortraits } from "./showcase-assets.mjs";

test("Prepare a paused Last Broadcast baseline without playing", { timeout: 120000 }, async (t) => {
  const fixture = { broadcast: true, id: "CoC7", directory: process.env.COC7_PATH };
  await runWorld(t, fixture, async ({ gm, player, call, caps }) => {
    assert.equal(caps.adapter.id, "CoC7");
    assert.ok(caps.actions.includes("check_coc7_skill"));
    // Fresh Foundry worlds include two getting-started messages. Never clear other chat.
    await gm.evaluate(async () => {
      if (
        game.world.id !== "last-broadcast" ||
        game.actors.size ||
        game.scenes.some((s) => s.id !== "NUEDEFAULTSCENE0")
      )
        throw Error("Expected blank local preparation");
      for (const m of game.messages.contents) if (m.flags.core?.nue === true && !m.rolls.length) await m.delete();
    });
    const manifest = { systemVersion: caps.systemVersion, actors: {}, maps: [], journals: [], radios: [], devices: {} };
    const batch = async (...operations) => (await call("apply_document_batch", { operations })).results;
    const create = async (type, data, parentUuid) =>
      (await batch({ op: "create", type, data, parentUuid }))[0].document.uuid;
    const update = (uuid, data) => batch({ op: "update", uuid, data });
    await call("create_asset_folder", { directory: "" });
    const upload = async (name, base64) => {
      return (await call("upload_asset", { directory: "", expectedWorld: caps.world, filename: name + ".png", base64 }))
        .path;
    };
    const art = async (name, opts) => upload(name, await gm.evaluate(render, opts));
    const portraits = await readPortraits(gm, castImage);
    const owner = await player.evaluate(() => game.user.id);
    for (const [index, [name, label, skills]] of cast.entries()) {
      const img = await upload(label, portraits[index]);
      const uuid = await create("Actor", { name, img, type: index < 4 ? "character" : "npc" });
      // No CoC7 character builder in C. Seed native data only in this blank disposable world.
      await gm.evaluate(
        async ({ uuid, index, skills, img }) => {
          const a = fromUuidSync(uuid);
          const profiles = [
            [45, 55, 55, 80, 55, 50, 75, 65],
            [50, 55, 55, 70, 60, 65, 70, 50],
            [60, 60, 50, 70, 60, 50, 80, 50],
            [65, 65, 45, 65, 50, 50, 60, 70],
            [55, 55, 55, 60, 60, 50, 60, 50],
            [50, 55, 55, 70, 55, 55, 65, 60],
          ];
          const characteristics = Object.fromEntries(
            ["str", "con", "siz", "int", "pow", "app", "edu", "dex"].map((k, i) => [k, { value: profiles[index][i] }]),
          );
          await a.update({
            "prototypeToken.texture.src": img,
            "system.characteristics": characteristics,
            "system.attribs.san.value": profiles[index][4],
            "system.attribs.san.dailyLimit": profiles[index][4] / 5,
            "system.attribs.lck.value": 60,
            "system.attribs.hp.value": index === 5 ? 7 : 11,
          });
          for (const [name, value] of Object.entries(skills)) {
            const fighting = name.startsWith("Fighting");
            await a.createEmbeddedDocuments(
              "Item",
              [
                {
                  name,
                  type: "skill",
                  system: {
                    base: 0,
                    value,
                    adjustments: { personal: value },
                    properties: { push: !fighting, fighting },
                  },
                },
              ],
              { renderSheet: false },
            );
          }
        },
        { uuid, index, skills, img },
      );
      if (index < 4) {
        const userId =
          index === 3 ? owner : await gm.evaluate(async (name) => (await User.create({ name, role: 1 })).id, name);
        await call("set_document_ownership", { uuid, userId, level: "owner" });
        await gm.evaluate(
          async ({ userId, uuid, name }) => {
            await game.users.get(userId).update({ name, character: fromUuidSync(uuid).id });
          },
          { userId, uuid, name },
        );
      }
      const sheet = await call("inspect_actor", { subjectUuid: uuid });
      assert.equal(sheet.extensions.CoC7.playerOwned, index < 4);
      for (const primary of Object.keys(skills))
        assert.equal(sheet.inventory.find((i) => i.name === primary)?.extensions?.CoC7.value, skills[primary]);
      if (index === 0) assert.equal(sheet.extensions.CoC7.sanity.value, 55);
      if (index === 5) assert.equal(sheet.extensions.CoC7.hp.value, 7);
      if (index === 2) assert.ok(!sheet.inventory.some((i) => /locksmith/i.test(i.name)));
      manifest.actors[label] = { name, uuid, img };
    }
    for (const [key, name] of Object.entries(crew)) {
      const img = await upload(key, portraits[cast.length + Number(key.slice(1)) - 1]);
      const uuid = await create("Actor", { name, img, type: "npc" });
      manifest.actors[key] = { name, img, uuid };
    }
    // Foundry display preferences are part of the local fixture's native setup.
    await gm.evaluate(async (actors) => {
      await Actor.updateDocuments(
        Object.values(actors).map(({ uuid, img }) => ({
          _id: fromUuidSync(uuid).id,
          "prototypeToken.displayName": CONST.TOKEN_DISPLAY_MODES.ALWAYS,
          "prototypeToken.texture.src": img,
        })),
      );
    }, manifest.actors);
    const radio = await art("radio", { label: "RX", color: "#524122" });
    for (const key of ["ES", "TR"])
      manifest.radios.push(
        await create("Item", { name: "Spare radio", type: "item", img: radio }, manifest.actors[key].uuid),
      );
    for (const [title, source, shared] of [
      ["Port tide chart", tide, true],
      ["Station log", log, false],
    ]) {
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
      manifest.journals.push({ journalUuid, pageUuid });
    }
    for (const station of [false, true]) {
      const name = station ? "North Point Station" : "Greyhaven Harbor";
      const src = await art(station ? "station" : "harbor", { station });
      const sceneUuid = await create("Scene", {
        name,
        width: station ? 2600 : 1800,
        height: 1200,
        padding: 0,
        "grid.size": 100,
        "grid.distance": 5,
        "grid.units": "ft",
        tokenVision: station,
        "environment.globalLight.enabled": true,
        navigation: false,
      });
      const [level] = (await call("find_documents", { type: "Level", parentUuid: sceneUuid })).documents;
      await update(level.uuid, { "background.src": src });
      const levelId = level.uuid.split(".").at(-1);
      const device = station ? "transmitter" : "loudspeakers";
      const on = await art(device + "-on", { label: "ON", color: "#b03822" });
      const off = await art(device + "-off", { label: "OFF", color: "#45515a" });
      const uuid = await create(
        "Tile",
        {
          levels: [levelId],
          "texture.src": on,
          x: station ? 735 : 178,
          y: station ? 279 : 486,
          width: 108,
          height: 108,
          locked: true,
        },
        sceneUuid,
      );
      manifest.devices[device] = { uuid, on, off };
      const tokens = {};
      const positions = station
        ? { ES: [2, 4], RB: [6, 4], LP: [5, 5], TR: [3, 5], AM: [8, 5], W1: [22, 3], W2: [23, 5], W3: [22, 6] }
        : { ES: [3, 6], RB: [6, 6], LP: [6, 8], TR: [3, 8], HC: [4, 2] };
      for (const [key, [x, y]] of Object.entries(positions)) {
        const { tokenUuid } = await call("place_actor_token", {
          sceneUuid,
          levelId,
          actorUuid: manifest.actors[key].uuid,
          actorLink: true,
          name: manifest.actors[key].name,
          hidden: key.startsWith("W"),
          x: x * 100,
          y: y * 100,
          key,
        });
        await update(tokenUuid, {
          "sight.enabled": ["ES", "LP", "TR", "RB"].includes(key),
          "texture.src": manifest.actors[key].img,
        });
        tokens[key] = tokenUuid;
      }
      if (station) {
        const lines = [
          [100, 200, 1300, 200],
          [100, 200, 100, 1000],
          [100, 1000, 1300, 1000],
          [1300, 200, 1300, 500],
          [1300, 600, 1300, 1000],
          [100, 600, 530, 600],
          [650, 600, 700, 600],
          [700, 600, 700, 1000],
        ];
        await batch(
          ...lines.map((c) => ({
            op: "create",
            type: "Wall",
            parentUuid: sceneUuid,
            data: { levels: [levelId], c, move: 20, sight: 20, light: 20, sound: 20 },
          })),
        );
        manifest.door = await create(
          "Wall",
          { levels: [levelId], c: [1300, 500, 1300, 600], door: 1, ds: 2, move: 20, sight: 20, light: 20, sound: 20 },
          sceneUuid,
        );
      }
      manifest.maps.push({ sceneUuid, src, tokens });
    }
    const sceneUuid = manifest.maps[0].sceneUuid;
    await call("switch_scene", { sceneUuid, operation: "activate" });
    await gm.evaluate(async (id) => {
      if (game.scenes.active.uuid !== id) throw Error("Harbor activation unconfirmed");
      await game.scenes.get("NUEDEFAULTSCENE0")?.delete();
    }, sceneUuid);
    await gm.evaluate(async () => {
      if (!game.paused) await game.togglePause(true, true);
    });
    await player.waitForFunction((id) => canvas.ready && canvas.scene.uuid === id && game.paused, sceneUuid, {
      timeout: 8000,
    });
    for (const page of [gm, player]) {
      await page.waitForFunction(
        ({ tokens, actors }) =>
          Object.entries(tokens).every(([k, id]) => {
            const d = fromUuidSync(id);
            return (
              d?.displayName === CONST.TOKEN_DISPLAY_MODES.ALWAYS &&
              d.texture.src === actors[k].img &&
              d.object?.visible &&
              d.object.nameplate?.visible &&
              d.object.nameplate.text === actors[k].name
            );
          }),
        { tokens: manifest.maps[0].tokens, actors: manifest.actors },
        { timeout: 5000 },
      );
    }
    const [chart, secret] = manifest.journals;
    await player.waitForFunction((id) => fromUuidSync(id)?.visible, chart.journalUuid, { timeout: 4000 });
    assert.deepEqual(
      await player.evaluate(
        ({ chart, secret, tomas }) => [
          fromUuidSync(chart).visible,
          !!fromUuidSync(secret)?.visible,
          fromUuidSync(tomas).isOwner,
          canvas.tokens.placeables.some((t) => t.actor?.uuid === tomas && t.visible),
        ],
        { chart: chart.journalUuid, secret: secret.journalUuid, tomas: manifest.actors.TR.uuid },
      ),
      [true, false, true, true],
    );
    const ready = await gm.evaluate(async ({ maps, door, radios, actors, devices }) => {
      for (const src of [
        ...maps.map((m) => m.src),
        ...Object.values(devices).flatMap((d) => [d.on, d.off]),
        ...Object.values(actors).map((a) => a.img),
        fromUuidSync(radios[0]).img,
      ]) {
        const img = new Image();
        img.src = src;
        await img.decode();
      }
      return [
        fromUuidSync(door).ds,
        ...maps.map(
          (m) =>
            fromUuidSync(m.sceneUuid).initialLevel.background.src === m.src &&
            fromUuidSync(m.sceneUuid).tokens.size === Object.keys(m.tokens).length,
        ),
        new Set(radios.map((id) => fromUuidSync(id).uuid)).size,
        game.combats.size,
        game.messages.size,
        game.paused,
      ];
    }, manifest);
    assert.deepEqual(ready, [2, true, true, 2, 0, 0, true]);
    await mkdir("Data/last-broadcast", { recursive: true });
    const archive = await mkdtemp("Data/last-broadcast/opening-");
    await writeFile(archive + "/manifest.json", JSON.stringify(manifest, null, 2));
    fixture.archive = archive + "/Data";
    console.log("Paused opening", archive);
  });
});
