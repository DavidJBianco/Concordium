import { appendFile } from "node:fs/promises";
import { fitMap } from "./presentation.mjs";

export function keeperLog(directory) {
  return (event) =>
    appendFile(directory + "/actions.jsonl", JSON.stringify({ at: new Date().toISOString(), ...event }) + "\n", {
      mode: 0o600,
    });
}

// Local operator helpers. Players explicitly answer cards. Never silently roll as Keeper.
export async function broadcastControls({ gm, player, join, call: invoke }, manifest, record) {
  const { actors, maps, devices, journals } = manifest;
  const pages = { TR: player };
  for (const key of ["RB", "LP", "ES"]) pages[key] = await join(actors[key].name, { background: true });
  async function owner(key) {
    const page = pages[key],
      id = actors[key]?.uuid;
    if (
      !page ||
      !(await page.evaluate(
        (id) => game.user.active && !game.user.isGM && game.user.character?.uuid === id && fromUuidSync(id)?.isOwner,
        id,
      )) ||
      !(await gm.evaluate(
        (id) =>
          game.users.some(
            (u) => u.active && !u.isGM && u.character?.uuid === id && fromUuidSync(id).testUserPermission(u, "OWNER"),
          ),
        id,
      ))
    )
      throw Error("Investigator owner unavailable. Pause for the player.");
    return page;
  }
  for (const key of Object.keys(pages)) await owner(key);
  // Keep this audit in the Keeper's local run directory. Omit chat text and card contents.
  async function track(via, role, action, ref, op) {
    await record({ via, role, action, ref, status: "requested" });
    let result;
    try {
      result = await op();
    } catch (e) {
      await record({ via, role, action, ref, status: "unconfirmed" });
      throw e;
    }
    await record({
      via,
      role,
      action,
      ref: result?.result?.messageUuid ?? result?.messageUuid ?? result?.pageUuid ?? ref,
      status: result?.execution?.status ?? "returned",
    });
    return result;
  }
  const call = (action, args) =>
    track("MCP", "Keeper", action, args.messageUuid ?? args.subjectUuid, () => invoke(action, args));
  const read = async (messageUuid) => (await call("inspect_coc7_card", { messageUuid })).result;
  async function skill(key, name) {
    const subjectUuid = actors[key].uuid;
    const { inventory } = await call("inspect_actor", { subjectUuid });
    const found = inventory.filter((i) => i.name === name && i.extensions?.CoC7);
    if (found.length !== 1) throw Error("Select an unambiguous owned skill.");
    return { subjectUuid, skillUuid: found[0].uuid, expectedValue: found[0].extensions.CoC7.value };
  }
  async function prompt(key, name) {
    await owner(key);
    const { result } = await call("check_coc7_skill", {
      ...(await skill(key, name)),
      difficulty: "regular",
      poolModifier: 0,
      audience: "public",
      mode: "prompt",
    });
    return result;
  }
  async function contest(key, name, npc, response) {
    await owner(key);
    if (pages[npc]) throw Error("Expected a Keeper-run opponent.");
    return (
      await call("start_coc7_opposed", {
        first: await skill(key, name),
        second: await skill(npc, response),
        audience: "public",
      })
    ).result;
  }
  async function answer(key, messageUuid, start = false) {
    const page = await owner(key),
      actorUuid = actors[key].uuid;
    const card = await read(messageUuid),
      row = card.participants.find((p) => p.actorUuid === actorUuid);
    const opposed = card.kind === "CoC7ChatOpposedMessage";
    if (
      !row ||
      row.rolled ||
      !card.pending ||
      card.blind ||
      card.whisper.length ||
      (!opposed && (start || card.kind !== "CoC7Check"))
    )
      throw Error("No matching pending player roll.");
    const other = card.participants.find((p) => p.actorUuid !== actorUuid);
    if (
      opposed &&
      (start
        ? !other || other.rolled || !(await gm.evaluate((id) => !fromUuidSync(id).hasPlayerOwner, other.actorUuid))
        : !other?.rolled)
    )
      throw Error("Inspect the opponent before rolling.");
    const action = start ? "rollNoPlayers" : opposed ? "rollActor" : "rollCheckCard";
    const client = start ? gm : page;
    const selector =
      'li.chat-message[data-message-id="' +
      messageUuid.split(".")[1] +
      '"] [data-action="' +
      action +
      '"]' +
      (action === "rollActor" ? '[data-actor-uuid="' + actorUuid + '"]' : "");
    return track("native", start ? "Keeper" : key, action, messageUuid, async () => {
      const button = client.locator(selector).last();
      await button.evaluate(
        (e) => {
          if (e.disabled) throw Error("Card unavailable");
          e.closest("li.chat-message").querySelector(".message-content")?.classList.add("expanded");
        },
        undefined,
        { timeout: 5000 },
      );
      // Deliver a real browser event. CoC7 reads currentTarget across a microtask.
      if (action === "rollActor") await button.press("Enter", { timeout: 5000 });
      else await button.evaluate((e) => e.click());
      for (let i = 0; i < 35; i++) {
        await gm.waitForTimeout(120);
        const updated = await read(messageUuid);
        if (updated.participants.find((p) => p.actorUuid === (start ? other.actorUuid : actorUuid))?.rolled)
          return updated;
      }
      throw Error("Answer unconfirmed. Inspect the original card.");
    });
  }
  // Frame only visible subjects on the shared scene, never a private Keeper preview.
  async function frame(key) {
    const sceneUuid = await player.evaluate(() => canvas.scene.uuid);
    const id = maps.find((m) => m.sceneUuid === sceneUuid)?.tokens[key];
    for (const page of [gm, player])
      await page.waitForFunction(
        ([scene, id]) => canvas.ready && canvas.scene.uuid === scene && (!id || fromUuidSync(id)?.object?.visible),
        [sceneUuid, id],
        { timeout: 4500 },
      );
    if (key && !id) throw Error("No such subject on the shared map.");
    for (const page of [gm, player]) {
      if (!key) await fitMap(page);
      else
        await page.evaluate((id) => {
          const { x, y } = fromUuidSync(id).object.center;
          const right = Math.max(350, document.querySelector("#sidebar")?.offsetWidth ?? 0);
          const scale = Math.min(1, (innerWidth - right) / 950, innerHeight / 800);
          canvas.pan({ x: x + right / (2 * scale), y, scale });
        }, id);
    }
  }
  async function say(key, text) {
    const active = await gm.evaluate(() => canvas.scene.uuid);
    const speakerUuid = maps.find((m) => m.sceneUuid === active)?.tokens[key];
    if (!speakerUuid || !(await gm.evaluate((id) => !fromUuidSync(id).hidden, speakerUuid)))
      throw Error("No public speaker here.");
    const { messageUuid } = await call("post_chat", { speakerUuid, text, audience: { kind: "public" } });
    for (const page of [gm, player])
      await page.waitForFunction(
        ([id, token]) => {
          const m = fromUuidSync(id);
          return (
            m?.isContentVisible &&
            m.speaker.token === fromUuidSync(token).id &&
            m.speaker.alias === fromUuidSync(token).name
          );
        },
        [messageUuid, speakerUuid],
        { timeout: 5000 },
      );
    return messageUuid;
  }
  async function powerOff(name) {
    const { uuid, on, off } = devices[name];
    if (!(await gm.evaluate(([id, src]) => fromUuidSync(id).texture.src === src, [uuid, on])))
      throw Error("Verify current power state.");
    await call("apply_document_batch", { operations: [{ op: "update", uuid, data: { "texture.src": off } }] });
    for (const page of [gm, player])
      await page.waitForFunction(([id, src]) => fromUuidSync(id)?.texture.src === src, [uuid, off], { timeout: 5000 });
  }
  async function recap(outcome, lastTransmission) {
    const journalUuid = journals[1].journalUuid,
      title = "Rescue at North Point";
    if (
      !outcome.trim() ||
      !lastTransmission.trim() ||
      !(await gm.evaluate(
        ([id, title]) => {
          const journal = fromUuidSync(id);
          return (
            !journal.pages.some((p) => p.name === title) &&
            !game.users.some((u) => !u.isGM && journal.testUserPermission(u, "LIMITED"))
          );
        },
        [journalUuid, title],
      ))
    )
      throw Error("Check outcome, final radio status and Keeper log.");
    const { pageUuid } = await call("create_markdown_page", {
      journalUuid,
      title,
      markdown: outcome + "\n\n## Last transmission\n\n" + lastTransmission,
    });
    return pageUuid;
  }
  return { frame, call, read, prompt, contest, answer, say, powerOff, recap, track, pages };
}
