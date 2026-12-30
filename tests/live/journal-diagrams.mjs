import assert from "node:assert/strict";
import { test } from "node:test";
import { dnd5e } from "./dnd5e.mjs";
import { runWorld } from "./harness.mjs";

test("journal diagrams link to private scenes without changing their Markdown", { timeout: 100000 }, t =>
  runWorld(t, dnd5e, async ({ gm, player, call, client }) => {
    // Exercise the actual examples shipped to the assistant.
    const guide = await client.callTool({ name: "get_skill", arguments: { skill: "journal-diagrams" } });
    const examples = [...guide.content[0].text.matchAll(/```html\n([\s\S]*?)\n```/g)].map(match => match[1]);
    assert.equal(examples.length, 2);
    const { results } = await call("apply_document_batch", {
      operations: [{ op: "create", type: "JournalEntry", data: { name: "Bell Point" } }],
    });
    const journalUuid = results[0].document.uuid;
    const checkAccess = async uuid => {
      const access = await call("get_document_ownership", { uuid });
      assert.ok(access.players.length && access.players.every(p => p.effective <= access.levels.none));
    };
    await checkAccess(journalUuid);
    const scenes = {};
    const read = pageUuid => call("read_journal_page", { pageUuid });
    for (const [key, title] of Object.entries({ ROOM: "Reading Room", SHOP: "Bindery", HEARING: "Council Hearing" })) {
      const { pageUuid } = await call("create_markdown_page", { journalUuid, title, markdown: "## Scene marker " + key });
      await checkAccess(pageUuid);
      scenes[key] = pageUuid;
    }

    const diagrams = [];
    for (const [index, title] of ["Adventure flowchart", "Clue map"].entries()) {
      const source = examples[index].replace(/@UUID\[(\w+)\]/g, (_, key) => "@UUID[" + scenes[key] + "]");
      const { pageUuid } = await call("create_journal_page", { journalUuid, title, format: "html", source: "" });
      await checkAccess(pageUuid);
      const { source: expectedSource, format } = await read(pageUuid);
      assert.equal(format, "html");
      assert.equal(expectedSource, "");
      await call("update_journal_page", { pageUuid, expectedSource, format, source });
      const saved = await read(pageUuid);
      assert.equal(saved.format, "html");
      for (const uuid of Object.values(scenes)) assert.ok(saved.source.includes("@UUID[" + uuid + "]"));
      diagrams.push(saved);
    }

    const checkEditor = async ({ pageUuid, source }) => {
      await gm.evaluate(async id => { await fromUuidSync(id).sheet.render({ force: true }); }, pageUuid);
      await gm.waitForFunction(({ pageUuid, source }) =>
        fromUuidSync(pageUuid).sheet.element.querySelector("code-mirror")?.value === source,
        { pageUuid, source }, { timeout: 5000 });
      await gm.evaluate(async id => { await fromUuidSync(id).sheet.close(); }, pageUuid);
    };
    for (const { pageUuid, source } of diagrams) {
      await gm.evaluate(async ({ journalUuid, pageUuid }) => {
        const journal = fromUuidSync(journalUuid).sheet;
        if (journal.rendered) await journal.close();
        await journal.render({ force: true, pageId: fromUuidSync(pageUuid).id });
      }, { journalUuid, pageUuid });
      const panel = gm.locator(".journal-page-content:visible").filter({ has: gm.locator("a.content-link") });
      await panel.waitFor({ timeout: 5000 });
      const links = panel.locator("a.content-link:visible");
      const targets = await links.evaluateAll(nodes => nodes.map(node => node.dataset.uuid));
      assert.deepEqual(new Set(targets), new Set(Object.values(scenes)));
      assert.ok(await panel.evaluate(el => el.scrollWidth <= el.clientWidth + 1));
      if (pageUuid === diagrams[1].pageUuid) {
        assert.match(await panel.innerText(), /Archive slip.*OR.*Binding order.*AND.*Rubbing.*OR.*Nell testifies/s);
      } else {
        assert.match(await panel.innerText(), /Reading Room.*Bindery.*Council Hearing.*Ownership.*Fraud/s);
      }
      await links.first().click({ timeout: 5000 });
      await gm.waitForFunction(id => fromUuidSync(id).sheet.element.innerText.includes("Scene marker ROOM"),
        journalUuid, { timeout: 5000 });
      await checkEditor({ pageUuid, source });
      assert.equal((await read(pageUuid)).source, source);
      await checkAccess(pageUuid);
    }
    for (const [key, uuid] of Object.entries(scenes)) {
      const saved = await read(uuid);
      assert.equal(saved.format, "markdown");
      assert.equal(saved.source, "## Scene marker " + key);
      await checkEditor(saved);
    }
    const ids = [journalUuid, ...Object.values(scenes), ...diagrams.map(d => d.pageUuid)];
    await player.waitForFunction(uuids => uuids.every(id => fromUuidSync(id)?.visible === false), ids, { timeout: 5000 });
  }));
