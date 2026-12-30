import assert from "node:assert/strict";
import { test } from "node:test";
import { dnd5e } from "./dnd5e.mjs";
import { runWorld } from "./harness.mjs";

test("a private existing journal and offline roll are available without Adapt or live game changes", {timeout:90000}, t =>
  runWorld(t, dnd5e, async ({ gm, player, caps, client, call }) => {
    const { results } = await call("apply_document_batch", {operations:[
      {op:"create",type:"JournalEntry",data:{name:"The hidden quay"}}
    ]});
    const journalUuid = results[0].document.uuid;
    const markdown = "## The ledger\n\nIf the receipt is missed, a witness knows the berth. DC 12 Charisma (Persuasion).";
    const { pageUuid } = await call("create_markdown_page", {journalUuid,title:"Quay",markdown});
    const state = () => gm.evaluate(id => ({
      journal: fromUuidSync(id).toObject(), actors: game.actors.map(a=>a.toObject()),
      chat: game.messages.map(m=>m.id), clock:game.time.worldTime
    }), journalUuid);
    const before = await state();
    assert.equal(await player.evaluate(id => !!fromUuidSync(id)?.visible, journalUuid), false);
    assert.ok(caps.adapter.skills.some(s=>s.id==="dnd5e.simulated-playthrough"));
    for (const skill of ["simulated-playthrough","dnd5e.simulated-playthrough"]) {
      const guide = await client.callTool({name:"get_skill",arguments:{skill}});
      assert.ok(!guide.isError);
    }
    const source = await call("read_journal_page", {pageUuid});
    assert.equal(source.format,"markdown");
    assert.equal(source.source,markdown);
    const check = await call("roll_dice",{formula:"1d20+3",engine:"offline",seed:"quay"});
    assert.equal(check.engine,"offline");
    assert.equal(check.rolls[0].total,check.rolls[0].terms[0].results[0].value+3);
    assert.deepEqual(await state(),before);
    await gm.evaluate(async id=>{await fromUuidSync(id).sheet.render({force:true});},pageUuid);
    await gm.waitForFunction(({pageUuid,markdown}) =>
      fromUuidSync(pageUuid).sheet.element.querySelector("code-mirror")?.value === markdown,
      {pageUuid,markdown},{timeout:5000});
    await gm.evaluate(async id=>{await fromUuidSync(id).sheet.close();},pageUuid);
  }));
