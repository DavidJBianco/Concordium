import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { runWorld } from "./harness.mjs";

const cast = [
  ["Eleanor Shaw", "ES", { "Electrical Repair": 60, "Mechanical Repair": 55, Listen: 45 }],
  ["Ruth Bell", "RB", { Persuade: 55, "Library Use": 55, Psychology: 50 }],
  ["Leon Price", "LP", { "First Aid": 65, Medicine: 50, Dodge: 40 }],
  ["Tomas Reed", "TR", { "Spot Hidden": 50, Navigate: 60, Listen: 45 }],
  ["Harbormaster Cole", "HC", { Psychology: 40, Persuade: 40 }],
  ["Ada Marsh", "AM", { "Fighting (Brawl)": 45, "Electrical Repair": 65 }],
];
const tide = `# Greyhaven • Wednesday 19 October 1927

**Low water** 16:40   ·   **High water** 22:52

The east cave steps flood first. Clear the lower landing by **19:10**.

Keep two listeners on the harbor frequency until the relief crew arrives.

*Port office duplicate. A thin strip of paper covers the bottom line.*`;
const log = `# North Point • Station log

**16 October** — The launch Wren missed her return call. Three aboard. No wreckage.

**19 October, 18:30** — The Wren is transmitting on our own carrier. Ada heard her own voice naming the drowned. She locked the service door.

**20 October, 02:10** — We pulled three people from the upper gallery. We pulled four shadows out behind them.

## Keeper only

Beneath the correction strip the original cutoff reads 18:50. The tide runs twenty minutes early. Cole ordered the change. The Wren is stranded in the upper gallery.

Ada has the key. Care or persuasion earns her cooperation. The receiver gives the upper route and warns against answering the fourth voice. Start at 18:30. Allow a five-minute detour or another cost on failure. Offer the choice to warn town, cut power or send help to the gallery.`;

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
    const atlas = await readFile(new URL("./broadcast-cast.png", import.meta.url), "base64");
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
    for (const key of ["W1", "W2", "W3"]) {
      const img = await upload(key, portraits[5 + Number(key.slice(1))]),
        name = { W1: "Gus Pike", W2: "Ben Lee", W3: "Nell Ward" }[key];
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
// Draw original scale plans directly to a local canvas. No external images.
function render({ label, color, station }) {
  const canvas = document.createElement("canvas"),
    c = canvas.getContext("2d");
  const icon = !!label;
  canvas.width = icon ? 240 : station ? 2600 : 1800;
  canvas.height = icon ? 240 : 1200;
  function box(x, y, w, h, fill, edge, width = 4) {
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.strokeRect(x, y, w, h);
    }
  }
  function path(coords, color, width = 4) {
    c.beginPath();
    for (const [x, y] of coords) c.lineTo(x, y);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  function title(text, x, y, size = 29, fill = "#183540") {
    c.font = "bold " + size + "px Georgia";
    c.fillStyle = fill;
    c.textAlign = "center";
    c.fillText(text, x, y);
  }
  const ink = "#183540",
    cream = "#f6ebcc",
    gold = "#c99e56",
    floor = "#e0d4b2";
  if (icon) {
    for (const [r, fill] of [
      [119, ink],
      [111, cream],
      [102, color],
      [95, ink],
      [90, color],
    ]) {
      c.beginPath();
      c.arc(120, 120, r, 0, Math.PI * 2);
      c.fillStyle = fill;
      c.fill();
    }
    title(label, 120, 149, label.length > 2 ? 62 : 84, cream);
    path(
      [
        [80, 173],
        [160, 173],
      ],
      cream,
      4,
    );
  } else {
    box(0, 0, canvas.width, 1200, "#275760");
    for (let y = 0; y < 1200; y += 24)
      for (let x = -80; x < canvas.width; x += 96)
        path(
          [
            [x, y],
            [x + 12, y - 5],
            [x + 24, y],
            [x + 36, y - 5],
            [x + 48, y],
          ],
          "#90aca5",
          1.4,
        );
    if (!station) {
      box(0, 0, 1050, 1200, cream);
      box(1050, 0, 45, 1200, gold, ink);
      for (const y of [300, 800]) {
        box(1050, y, 560, 140, "#bf915f", ink, 8);
        for (let x = 1070; x < 1610; x += 25)
          path(
            [
              [x, y + 4],
              [x, y + 136],
            ],
            ink,
            1,
          );
        for (const x of [1140, 1400, 1560]) box(x, y - 10, 28, 26, ink);
      }
      box(100, 200, 800, 800, floor, ink, 11);
      box(220, 310, 550, 95, "#b97f49", ink);
      title("HARBOR  OFFICE", 495, 370, 34, cream);
      box(730, 490, 160, 160, cream, gold, 7);
      title("QUAY PA", 232, 635, 23);
      title("TIDES", 810, 580);
      box(882, 700, 40, 106, floor);
      title("PIER    I", 1330, 260, 34, cream);
      title("PIER    II", 1330, 760, 34, cream);
      title("TO  THE  HEADLAND   →", 1350, 1050, 29, cream);
    } else {
      box(0, 0, 1300, 1200, cream);
      box(100, 200, 1200, 800, floor, ink, 12);
      box(100, 600, 600, 400, "#cfb894", ink, 10);
      box(530, 588, 120, 24, floor);
      box(200, 710, 200, 160, "#af8455", ink);
      title("DYNAMO", 300, 803);
      for (const x of [245, 305, 365]) box(x, 740, 15, 15, cream);
      box(180, 280, 425, 118, ink, gold);
      title("RECEIVER", 392, 350, 36, cream);
      for (const y of [275, 794]) box(1050, y, 165, 115, "#bb9b6d", ink);
      title("SERVICE", 1132, 342);
      title("LOCKER", 1132, 860);
      box(1294, 500, 410, 100, "#d1bda2", ink);
      path(
        [
          [1300, 501],
          [1300, 599],
        ],
        "#ad4435",
        13,
      );
      for (let x = 1340; x < 1700; x += 40)
        path(
          [
            [x, 504],
            [x, 594],
          ],
          ink,
          2,
        );
      title("CAVE  STEPS", 1510, 460, 30, cream);
      title("TX", 904, 350, 30);
      for (const [x, w] of [
        [1700, 300],
        [2120, 390],
      ]) {
        box(x, 290, w, 530, "#847b68", ink, 8);
        box(x + 14, 305, w - 28, 496, floor, gold);
        for (let i = 0; i < 7; i++)
          path(
            [
              [x + 22 + i * 32, 797],
              [x + 33 + i * 32, 773],
              [x + 48 + i * 32, 786],
            ],
            "#ae9976",
            3,
          );
      }
      title("HIGH FORK", 1850, 260, 29, cream);
      title("UPPER GALLERY", 2315, 260, 29, cream);
      title("6 FT", 2060, 505, 24, cream);
      for (const x of [1974, 2146]) {
        c.beginPath();
        c.arc(x, 550, 15, 0, 2 * Math.PI);
        c.lineWidth = 7;
        c.strokeStyle = ink;
        c.stroke();
      }
      title("LOWER LANDING", 1845, 876, 27, cream);
      title("RADIO  ROOM", 957, 967, 29);
    }
    box(50, 32, 1120, 96, ink, gold);
    title(
      station ? "02    /    NORTH  POINT     •     SIGNAL  STATION" : "01    /    GREYHAVEN     •     CUSTOMS  QUAY",
      610,
      94,
      40,
      cream,
    );
    title("19   OCT   1927      /      ONE  SQUARE   ·   5  FT", 540, 1128, 26);
    box(21, 21, canvas.width - 42, 1158, "#00000000", gold, 5);
    path(
      [
        [1650, 167],
        [1680, 72],
        [1710, 167],
        [1680, 143],
        [1650, 167],
      ],
      cream,
    );
    title("N", 1680, 59, 25, cream);
  }
  return canvas.toDataURL("image/png").split(",")[1];
}
