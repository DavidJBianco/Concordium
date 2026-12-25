import assert from "node:assert/strict";
import { joinEncounter, exitEncounter } from "./participants.mjs";
import { followTurn } from "./presentation.mjs";

const lit = "icons/sundries/lights/lantern-iron-lit-yellow.webp";
const dark = "icons/sundries/lights/lantern-steel.webp";
const exit = "icons/svg/door-exit.svg";

// Saved coordinates can arrive before Foundry draws the first frame of a movement.
export async function waitForMove(page, uuid, position) {
  await page.waitForFunction(
    async ({ uuid, position }) => {
      const token = fromUuidSync(uuid, { strict: false });
      if (!token) return false;
      const saved = token.toObject();
      if (saved.x !== position.x || saved.y !== position.y) return false;
      await new Promise((resolve) => requestAnimationFrame(resolve));
      await token.object?.movementAnimationPromise;
      return token.x === position.x && token.y === position.y && !token.object?.movementAnimationPromise;
    },
    { uuid, position },
    { timeout: 12000 },
  );
}

// Prepare the presentation through the same MCP calls a GM can use for ordinary map props.
export async function setupWatchtower(session, manifest, recording) {
  const { gm, player, call: request } = session;
  const {
    combat: combatUuid,
    scenes: { watchtower: scene },
    tokens: { watchtower: party },
  } = manifest;
  const lamp = (await request("read_document", { uuid: scene.light, fields: ["x", "y", "hidden"] })).fields;
  for (const page of [gm, player])
    await page.evaluate(
      async (paths) => {
        for (const path of paths) {
          const image = new Image();
          image.src = path;
          await image.decode();
        }
      },
      [lit, dark, exit],
    );
  const art = {};
  const tiles = await request("find_documents", {
    type: "Tile",
    parentUuid: scene.uuid,
    fields: ["x", "y", "texture.src"],
  });
  assert.equal(tiles.nextOffset, null, "Review all existing tile pages before adding more");
  for (const [kind, src, x, y, size] of [
    ["lantern", lamp.hidden ? dark : lit, lamp.x - 60, lamp.y - 205, 120],
    ["gate", exit, 12, 498, 100],
    ["passage", exit, 12, 918, 100],
  ]) {
    const matches = tiles.documents.filter((t) => t.fields.x === x && t.fields.y === y);
    if (matches.length) {
      assert.ok(matches.length === 1 && matches[0].fields["texture.src"] === src, "Check existing map prop: " + kind);
      art[kind] = matches[0].uuid;
      continue;
    }
    const data = { x, y, width: size, height: size, "texture.src": src, locked: true, levels: [scene.level] };
    const result = await request("apply_document_batch", {
      operations: [{ op: "create", type: "Tile", parentUuid: scene.uuid, data }],
    });
    art[kind] = result.results[0].document.uuid;
  }

  const turn = async (current) => {
    const active = await request("inspect_encounter", { combatUuid });
    assert.ok(active.active && active.started && active.sceneUuid === scene.uuid && current === active.current);
    for (const page of [gm, player])
      await page.waitForFunction(
        ({ combatUuid, current, round }) => {
          const combat = ui.combat.viewed;
          return (
            combat?.uuid === combatUuid && combat.active && combat.round === round && combat.combatant?.uuid === current
          );
        },
        { combatUuid, current, round: active.round },
        { timeout: 5000 },
      );
    if (recording) await followTurn(gm, request, current, [party.nessa, party.ivo]);
  };
  const call = async (name, args = {}, ...rest) => {
    if (name === "apply_document_batch") {
      const operations = args.operations.flatMap((op) => {
        if (op.op !== "update" || op.uuid !== scene.light || typeof op.data.hidden !== "boolean") return [op];
        return [op, { op: "update", uuid: art.lantern, data: { "texture.src": op.data.hidden ? dark : lit } }];
      });
      const result = await request(name, { ...args, operations }, ...rest);
      if (!rest[0]) {
        const moves = new Map();
        for (const op of operations) {
          if (op.op === "delete") moves.delete(op.uuid);
          if (op.op === "update" && op.uuid.startsWith(scene.uuid + ".Token.") && ("x" in op.data || "y" in op.data))
            moves.set(op.uuid, true);
        }
        for (const uuid of moves.keys()) {
          const { fields } = await request("read_document", { uuid, fields: ["x", "y"] });
          await Promise.all([gm, player].map((page) => waitForMove(page, uuid, fields)));
        }
      }
      if (operations.length !== args.operations.length) {
        for (const page of [gm, player])
          await page.waitForFunction(
            ({ id, light, lit, dark }) => fromUuidSync(id)?.texture.src === (fromUuidSync(light).hidden ? dark : lit),
            { id: art.lantern, light: scene.light, lit, dark },
            { timeout: 5000 },
          );
      }
      return result;
    }
    const result = await request(name, args, ...rest);
    if (
      name === "invoke_action" &&
      args.combatUuid === combatUuid &&
      ["combat.start", "combat.next_turn", "combat.previous_turn"].includes(args.name)
    ) {
      try {
        await turn(result.current);
      } catch (e) {
        throw Error("Turn already advanced. Hold narration and inspect before continuing. " + e.message);
      }
    }
    return result;
  };

  async function freeOrin() {
    const door = scene.walls.find((w) => w.ds === 2);
    assert.equal(await gm.evaluate((id) => fromUuidSync(id).ds, door.uuid), 1, "Check the cell first");
    const entry = await joinEncounter(request, combatUuid, party.orin.tokenUuid);
    party.orin.combatantUuid = entry.uuid;
    return entry;
  }
  async function leave(key) {
    const after = await exitEncounter(session, combatUuid, party[key].tokenUuid);
    await turn(after.current);
    return after;
  }
  async function say(key, text, audience) {
    const speakerUuid = party[key].tokenUuid;
    const { messageUuid } = await call("post_chat", { speakerUuid, text, audience });
    for (const page of [gm, player]) {
      if (page === player && audience.kind !== "public") continue;
      await page.waitForFunction(
        ({ messageUuid, speakerUuid }) => {
          const m = fromUuidSync(messageUuid);
          return m?.isContentVisible && m.speaker.token === speakerUuid.split(".").at(-1);
        },
        { messageUuid, speakerUuid },
        { timeout: 4000 },
      );
    }
    return messageUuid;
  }
  return { call, art, freeOrin, leave, say, turn };
}
