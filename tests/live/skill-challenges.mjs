import assert from "node:assert/strict";
import { test } from "node:test";
import { dnd5e, edition } from "./dnd5e.mjs";
import { runWorld } from "./harness.mjs";

test("D&D skill challenge discovery, private checkpoint and GM delivery", { timeout: 100000 }, t =>
  runWorld(t, dnd5e, async ({ gm, player, join, client, caps, call }) => {
    const skill = "dnd5e.skill-challenges";
    assert.equal(caps.adapter.profile.edition, edition === "legacy" ? "2014" : "2024");
    assert.ok(caps.adapter.skills.some(s => s.id === skill));
    const guide = await client.callTool({ name: "get_skill", arguments: { skill } });
    assert.match(guide.content[0].text, /Will any NPCs participate/);
    const resources = "Nell used 1 torch (1 left) · Vale used 1 torch (3 left)";
    assert.ok(guide.content[0].text.includes(resources));
    await gm.evaluate(async () => {
      await User.create({ name: "Assistant", role: CONST.USER_ROLES.ASSISTANT });
      await User.create({ name: "Offline GM", role: CONST.USER_ROLES.GAMEMASTER });
    });
    const assistant = await join("Assistant");
    const { results } = await call("apply_document_batch", {
      operations: [{ op: "create", type: "JournalEntry", data: { name: "[CHALLENGE] Raise the gate" } }],
    });
    const journalUuid = results[0].document.uuid;
    const checkAccess = async uuid => {
      const access = await call("get_document_ownership", { uuid });
      assert.ok(access.players.length && access.players.every(p => p.effective <= access.levels.none));
    };
    await checkAccess(journalUuid);
    const page = async (title, markdown) => {
      const { pageUuid } = await call("create_markdown_page", { journalUuid, title, markdown });
      await checkAccess(pageUuid);
      return pageUuid;
    };
    const overview = await page("Challenge Overview", "**Prepared**");
    const obstacles = await page("Complications & Outcomes", "Hidden winch");
    const tracker = await page("Challenge Tracker", "Round 1 · DC 64 · Three PCs and one guide");
    const read = pageUuid => call("read_journal_page", { pageUuid });
    const save = ({ pageUuid, source: expectedSource, format }, source, conflict = false) =>
      call("update_journal_page", { pageUuid, expectedSource, format, source }, conflict);
    const stale = await read(overview);
    // Two table-reported checks and one GM-authorized roll with the guide's Help.
    const subjectUuid = await gm.evaluate(async () =>
      (await Actor.create({ name: "Gatekeeper", type: "character" }, { renderSheet: false })).uuid);
    await call("inspect_actor", { subjectUuid });
    const check = await call("roll_actor_check", { subjectUuid, kind: "skill", key: "ath", advantage: true });
    assert.equal(check.execution.status, "complete");
    const [roll] = check.result.rolls;
    assert.equal(roll.mode, "advantage");
    const total = 22 + 24 + roll.total;
    const result = `Round 1 · Guide helped · 22 + 24 + ${roll.total} = ${total}/64 · ${total >= 64 ? "Success" : "Failure"}\n${resources}`;
    await save(await read(tracker), result);
    assert.equal((await read(tracker)).source, result);
    // The tracker was saved, but the GM edited the overview before its refresh.
    await gm.evaluate(id => fromUuidSync(id).update({ "text.markdown": "GM note" }).then(() => true), overview);
    assert.match(await save(stale, result, true), /changed/);
    const current = await read(overview);
    assert.equal(current.source, "GM note");
    const dashboard = (await read(tracker)).source + "\n\n@UUID[" + tracker + "]{Challenge Tracker}\n\n" + current.source;
    await save(current, dashboard);
    assert.equal((await read(overview)).source, dashboard);
    const ids = [journalUuid, overview, obstacles, tracker];
    for (const browser of [gm, assistant, player]) {
      await browser.waitForFunction(id => !!fromUuidSync(id), tracker);
      const visible = await browser.evaluate(uuids => uuids.map(id => fromUuidSync(id).visible), ids);
      assert.deepEqual(visible, ids.map(() => browser !== player));
    }
    await gm.evaluate(async id => {
      const sheet = fromUuidSync(id).sheet;
      await sheet.render({ force: true });
      await sheet.close();
      await sheet.render({ force: true });
    }, overview);
    await gm.waitForFunction(({ id, dashboard }) =>
      fromUuidSync(id).sheet.element.querySelector("code-mirror")?.value === dashboard,
      { id: overview, dashboard }, { timeout: 5000 });
    await assistant.evaluate(async id => { await fromUuidSync(id).sheet.render({ force: true }); }, journalUuid);
    const link = assistant.locator('a.content-link[data-uuid="' + tracker + '"]');
    await link.waitFor({ state: "visible", timeout: 5000 });
    await link.click();
    await assistant.waitForFunction(id => fromUuidSync(id).sheet.element.innerText.includes("Guide helped"),
      journalUuid, { timeout: 5000 });

    const { users } = await call("list_chat_recipients");
    const userIds = users.filter(u => u.isGM && u.active && !u.disabled).map(u => u.id);
    assert.equal(userIds.length, 2);
    const whisper = await call("post_chat", { text: result, audience: { kind: "whisper", userIds } });
    assert.deepEqual(whisper.recipientIds.sort(), userIds.sort());
    const text = total >= 64 ? "Success! The gate rises." : "Failure! The gate jams.";
    const update = await call("post_chat", { text, audience: { kind: "public" } });
    for (const browser of [gm, assistant, player]) {
      await browser.waitForFunction(id => fromUuidSync(id)?.isContentVisible, update.messageUuid);
      assert.equal(await browser.evaluate(id => fromUuidSync(id).content, update.messageUuid), text);
      const privateText = await browser.evaluate(id => {
        const message = fromUuidSync(id);
        return message?.isContentVisible ? message.content : null;
      }, whisper.messageUuid);
      if (browser === player) assert.equal(privateText, null);
      else assert.ok(privateText.includes(resources));
    }
  }));
