import { test } from "node:test";
import assert from "node:assert/strict";
import { runWorld } from "./harness.mjs";
const fixture = { id: "CoC7", directory: process.env.COC7_PATH };
test("CoC7 native procedures", { timeout: 150000 }, (t) =>
  runWorld(t, fixture, async ({ gm, player, call, caps, client, join }) => {
    assert.equal(caps.adapter.id, "CoC7");
    for (const name of ["check_coc7_skill", "check_coc7_attribute", "inspect_coc7_chase"])
      assert.ok(caps.actions.includes(name), name);
    assert.ok(!caps.actions.includes("use_activity"));
    const [owner, playerName] = await player.evaluate(() => [game.user.id, game.user.name]);
    const ids = await gm.evaluate(async (owner) => {
      const ids = {};
      for (const [name, key, value] of [
        ["Tomas", "Spot Hidden", 50],
        ["Eleanor", "Electrical Repair", 60],
        ["Ruth", "Persuade", 55],
        ["Leon", "First Aid", 65],
        ["Harbormaster", "Psychology", 40],
        ["Technician", "Fighting (Brawl)", 65],
      ]) {
        const a = await Actor.create(
          {
            type: "character",
            name,
            ownership: name === "Tomas" ? { [owner]: 3 } : {},
            system: {
              attribs: { san: { value: 55, dailyLimit: 11 }, lck: { value: 60 }, hp: { value: 11 } },
              characteristics: Object.fromEntries(
                ["str", "con", "siz", "int", "pow", "app", "edu", "dex"].map((k) => [k, { value: 55 }]),
              ),
            },
          },
          { renderSheet: false },
        );
        const [s] = await a.createEmbeddedDocuments("Item", [
          {
            name: key,
            type: "skill",
            ...(key === "First Aid" && { flags: { CoC7: { cocidFlag: { id: "i.skill.first-aid" } } } }),
            system: {
              adjustments: { personal: value },
              base: 0,
              properties: { push: true, fighting: name === "Technician" },
            },
          },
        ]);
        ids[name] = { subjectUuid: a.uuid, skillUuid: s.uuid, expectedValue: s.system.value };
      }
      return ids;
    }, owner);
    const read = async (messageUuid) => (await call("inspect_coc7_card", { messageUuid })).result;
    const sheet = async (subjectUuid) => call("inspect_actor", { subjectUuid });
    const input = (key, poolModifier = 0) => ({
      ...ids[key],
      mode: key === "Tomas" ? "prompt" : "roll",
      audience: "public",
      poolModifier,
      difficulty: "regular",
    });
    const check = async (k, p = 0) => await call("check_coc7_skill", input(k, p));

    const wait = async (fn, arg, page = gm) => page.waitForFunction(fn, arg, { timeout: 4500 });
    const click = async (uuid, action, page = gm) =>
      page
        .locator(
          'li.chat-message[data-message-id="' +
            uuid.split(".")[1] +
            '"] [data-action="' +
            action +
            '"]' +
            (action === "luck" ? '[data-luck-spend="1"]' : ""),
        )
        .last()
        .evaluate(
          (e) => {
            e.closest("li.chat-message").querySelector(".message-content")?.classList.add("expanded");
            e.click();
          },
          undefined,
          { timeout: 3000 },
        );
    // Only in disposable tests. Control the next percentile roll on the client actually rolling.
    const dice = async (digits, page = gm) =>
      page.evaluate((ds) => {
        const rng = CONFIG.Dice.randomUniform;
        CONFIG.Dice.randomUniform = () => {
          const n = ds.shift();
          if (!ds.length) CONFIG.Dice.randomUniform = rng;
          return 1 - (n - 0.5) / 10;
        };
      }, digits);
    for (const page of [gm, player]) {
      await page.evaluate(() => {
        ui.sidebar.changeTab("chat", "primary");
        ui.sidebar.expand();
      });
    }
    const stats = async (key) => (await sheet(ids[key].subjectUuid)).extensions.CoC7;
    const before = async () =>
      gm.evaluate((id) => [game.messages.size, ...fromUuidSync(id).items.map((i) => i.id)], ids.Leon.subjectUuid);
    const initial = await before();
    assert.equal(
      (await sheet(ids.Technician.subjectUuid)).inventory.find((i) => i.uuid === ids.Technician.skillUuid).extensions
        .CoC7.combat,
      true,
    );
    const leon = await sheet(ids.Leon.subjectUuid);
    assert.ok(!leon.inventory.some((i) => i.name === "Locksmith"));
    const firstAid = leon.inventory.find((i) => i.uuid === ids.Leon.skillUuid).extensions.CoC7;
    assert.equal(firstAid.value, 65);
    assert.equal(firstAid.developmentMarked, false);
    for (const wrong of [
      input("Technician"),
      { ...input("Leon"), audience: "gm" },
      { ...input("Leon"), skillUuid: ids.Ruth.skillUuid },
      { ...input("Leon"), skillUuid: "Actor.missing.Item.locksmith" },
      { ...input("Leon"), expectedValue: 40 },
      { ...input("Tomas"), mode: "roll" },
    ]) {
      assert.match(
        await call("check_coc7_skill", wrong, true),
        /owned by this actor|changed|ownership|native combat|chat mode/,
      );
    }
    const know = {
      subjectUuid: ids.Leon.subjectUuid, attribute: "edu", expectedValue: 55,
      difficulty: "hard", poolModifier: 0, mode: "roll", audience: "public",
    };
    assert.match(await call("check_coc7_attribute", { ...know, expectedValue: 50 }, true), /changed/);
    assert.deepEqual(await before(), initial);
    await dice([3, 5]);
    const { result: knowledge } = await call("check_coc7_attribute", know);
    assert.equal(knowledge.participants[0].total, 35);
    assert.equal(knowledge.participants[0].passed, false);
    assert.deepEqual(await read(knowledge.messageUuid), knowledge);
    const { execution, result: prompt } = await check("Tomas");
    assert.equal(execution.status, "pending");
    assert.equal(execution.pendingSteps[0].sourceUuid, prompt.messageUuid);
    assert.match(await call("check_coc7_skill", input("Tomas"), true), /already pending/);
    assert.equal(prompt.pending, true);
    const standby = await call("read_chat_history", { messageUuids: [prompt.messageUuid] });
    assert.equal(standby.messages[0].extensions.CoC7.pending, "player_roll");
    const blocked = await call("query_system", { operation: "CoC7.check_coc7_skill", revision: 1,
      eligibility: true, input: input("Tomas") });
    assert.equal(blocked.result.existingMessageUuid, prompt.messageUuid);
    await dice([2, 4], player);
    await click(prompt.messageUuid, "rollCheckCard", player);
    await wait((id) => !fromUuidSync(id).flags.CoC7.load.isStandby, prompt.messageUuid);
    const rolled = await read(prompt.messageUuid);
    assert.equal(rolled.pending, false);
    assert.equal(rolled.participants[0].total, 24);
    assert.equal(rolled.participants[0].grade, "hard");
    const contest = { first: ids.Harbormaster, second: ids.Tomas, audience: "public" };
    const eligible = async () =>
      (await call("query_system", { operation: "CoC7.start_coc7_opposed", revision: 1, eligibility: true, input: contest }))
        .result.eligible;
    assert.equal(await eligible(), true);
    const prior = await before();
    await player.close();
    await wait((id) => !game.users.get(id).active, owner);
    assert.equal(await eligible(), false);
    assert.match(await call("start_coc7_opposed", contest, true), /online/);
    assert.deepEqual(await before(), prior);
    player = await join(playerName);
    await wait((id) => game.users.get(id).active, owner);
    assert.equal(await eligible(), true);
    for (const poolModifier of [1, -1]) {
      const one = (await call("check_coc7_skill", { ...input("Eleanor", poolModifier), difficulty: "hard" })).result;
      assert.equal(one.participants[0].modifier, poolModifier);
      assert.equal(one.participants[0].difficulty, "hard");
    }
    await dice([7, 1]);
    const failure = (await check("Eleanor")).result;
    assert.equal(failure.participants[0].total, 71);
    await dice([2, 4]);
    await click(failure.messageUuid, "push");
    await wait((id) => fromUuidSync(id).flags.CoC7.load.dicePool.rolledDice.length > 1, failure.messageUuid);
    const pushed = await read(failure.messageUuid);
    assert.equal(pushed.participants[0].total, 24);
    assert.equal(pushed.participants[0].grade, "hard");
    assert.notEqual(pushed.revision, failure.revision);
    assert.equal(
      await gm.evaluate((id) => fromUuidSync(id).flags.CoC7.load.dicePool.rolledDice.length, failure.messageUuid),
      2,
    );
    assert.equal(pushed.participants[0].pushed, true);
    await dice([6, 1]);
    const unlucky = (await check("Eleanor")).result;
    await click(unlucky.messageUuid, "luck");
    await wait((id) => fromUuidSync(id).system.attribs.lck.value < 60, ids.Eleanor.subjectUuid);
    await wait((id) => fromUuidSync(id).flags.CoC7.load.dicePool.luckSpent === 1, unlucky.messageUuid);
    assert.equal((await read(unlucky.messageUuid)).participants[0].luckSpent, 1);
    assert.equal((await stats("Eleanor")).luck, 59);

    for (const [digits, grade] of [
      [[10, 1], "critical"],
      [[10, 10], "fumble"],
      [[10, 7], "extreme"],
      [[5, 1], "regular"],
    ]) {
      await dice(digits);
      const test = (await call("check_coc7_skill", { ...input("Ruth"), difficulty: "hard" })).result.participants[0];
      assert.equal(test.grade, grade);
      assert.equal(test.passed, ["extreme", "critical"].includes(grade));
    }
    await gm.evaluate(async (id) => {
      await fromUuidSync(id).update({ "system.attribs.hp.value": 7 });
    }, ids.Technician.subjectUuid);
    await dice([9, 2]);
    const missed = (await check("Leon")).result;
    await dice([3, 2]);
    const aid = (await check("Leon")).result;
    assert.equal(aid.participants[0].passed, true);
    assert.ok(await gm.evaluate(id => fromUuidSync(id).system.isSpecificSkill("i.skill.first-aid"), ids.Leon.skillUuid));
    const treatment = {
      messageUuid: aid.messageUuid,
      expectedRevision: aid.revision,
      healerUuid: ids.Leon.subjectUuid,
      patientUuid: ids.Technician.subjectUuid,
      expectedHP: 7,
      keeperConfirmed: true,
    };
    for (const bad of [
      { messageUuid: missed.messageUuid, expectedRevision: missed.revision },
      { messageUuid: rolled.messageUuid, expectedRevision: rolled.revision, healerUuid: ids.Tomas.subjectUuid },
      { expectedHP: 6 },
      { expectedRevision: "stale" },
      { healerUuid: ids.Eleanor.subjectUuid },
    ])
      assert.ok(await call("apply_coc7_first_aid", { ...treatment, ...bad }, true));
    const currentAid = await read(aid.messageUuid);
    assert.equal(currentAid.participants[0].passed, true);
    treatment.expectedRevision = currentAid.revision;
    assert.equal((await call("apply_coc7_first_aid", treatment)).result.after, 8);
    assert.equal((await stats("Technician")).hp.value, 8);
    assert.match(await call("apply_coc7_first_aid", { ...treatment, expectedHP: 8 }, true), /reserved/);
    const sceneUuid = (
      await call("apply_document_batch", {
        operations: [{ op: "create", type: "Scene", data: { name: "Harbor", tokenVision: false } }],
      })
    ).results[0].document.uuid;
    await call("switch_scene", { sceneUuid, operation: "activate" });
    await wait((id) => canvas.ready && canvas.scene?.uuid === id, sceneUuid);
    const tokens = {};
    for (const [i, key] of ["Ruth", "Eleanor"].entries()) {
      await call("place_actor_token", {
        sceneUuid,
        actorUuid: ids[key].subjectUuid,
        actorLink: true,
        x: 600 + i * 200,
        y: 600,
        key: "investigator" + i,
      });
      tokens[key] = await gm.evaluate(
        (id) => canvas.tokens.placeables.find((t) => t.actor.uuid === id).document.uuid,
        ids[key].subjectUuid,
      );
    }
    const select = (...names) =>
      call("set_token_selection", { sceneUuid, kind: "selected", tokenUuids: names.map((k) => tokens[k]) });
    await select("Ruth");
    const macro = (data) => gm.evaluate((data) => game.CoC7.macros.linkMacro(data), data);
    const opposed = async (a, b, combat) => {
      const rolls = [a, b].map((k) => ids[k].subjectUuid + "#skill#" + ids[k].skillUuid + "#1").join("&&");
      const start = await gm.evaluate(() => game.messages.size);
      if (combat) await macro({ check: "check", subtype: "opposed", rolls, combat });
      else {
        const request = { first: ids[a], second: ids[b], audience: "public" };
        assert.match(await call("start_coc7_opposed", { ...request, second: request.first }, true), /different actors/);
        assert.match(await call("start_coc7_opposed", { ...request, second: ids.Technician }, true), /native combat/);
        const post = await call("start_coc7_opposed", request);
        assert.equal(post.execution.status, "pending");
        const duplicate = await call("query_system", { operation: "CoC7.start_coc7_opposed",
          revision: 1, eligibility: true, input: request });
        assert.equal(duplicate.result.existingMessageUuid, post.result.messageUuid);
        assert.match(await call("start_coc7_opposed", request, true), /existing open/);
      }
      await wait((n) => game.messages.size > n, start);
      const uuid = await gm.evaluate(() => game.messages.contents.at(-1).uuid);
      const pending = await read(uuid);
      assert.equal(pending.pending, true);
      assert.ok((await stats(a)).recentCards.some((c) => c.messageUuid === uuid));
      assert.deepEqual(
        pending.participants.map((p) => p.actorUuid).sort(),
        [ids[a].subjectUuid, ids[b].subjectUuid].sort(),
      );
      await dice([2, 4, 8, 1]);
      await click(uuid, "rollNoPlayers");
      let result;
      for (let i = 0; i < 40; i++) {
        result = await read(uuid);
        if (!result.pending) break;
        await gm.waitForTimeout(60);
      }
      assert.equal(result.pending, false);
      assert.equal(result.combat, combat);
      assert.equal(result.participants.find((p) => p.actorUuid === ids[a].subjectUuid).grade, "hard");
      assert.equal(result.participants.find((p) => p.actorUuid === ids[b].subjectUuid).passed, false);
    };
    await opposed("Ruth", "Harbormaster", false);
    ids.Leon = {
      ...ids.Leon,
      skillUuid: await gm.evaluate(
        async (id) =>
          (
            await fromUuidSync(id).createEmbeddedDocuments("Item", [
              { name: "Dodge", type: "skill", system: { base: 0, adjustments: { personal: 40 }, properties: {} } },
            ])
          )[0].uuid,
        ids.Leon.subjectUuid,
      ),
    };
    await opposed("Technician", "Leon", true);
    await gm.evaluate(async (id) => {
      const a = fromUuidSync(id);
      await a.update({ "system.attribs.armor.value": 1 });
      await a.dealDamage(4);
    }, ids.Leon.subjectUuid);
    assert.equal((await stats("Leon")).hp.value, 8);
    assert.deepEqual((await stats("Leon")).conditions, []);
    await select("Ruth", "Eleanor");
    await gm.evaluate(() => game.settings.set("core", "messageMode", "gm"));
    const secret = (await call("check_coc7_skill", { ...input("Eleanor"), audience: "gm" })).result;
    assert.equal(secret.whisper.length, 1);
    await macro({ check: "sanloss", sanReason: "Carrier", sanMin: "0", sanMax: "1d6" });

    await wait(() => game.messages.filter((m) => m.flags.CoC7?.load?.as === "CoC7SanCheckCard").length === 2);
    const cards = await gm.evaluate(() =>
      Object.fromEntries(game.messages.contents.slice(-2).map((m) => [m.flags.CoC7.load.actorUuid, m.uuid])),
    );
    const r = cards[ids.Ruth.subjectUuid],
      e = cards[ids.Eleanor.subjectUuid];
    assert.ok(r && e && r !== e);
    assert.equal((await read(e)).sanity.next, "roll");
    const state = (uuid, field) => wait(([id, key]) => !!fromUuidSync(id).flags.CoC7.load[key], [uuid, field]);
    await dice([1, 10]);
    await click(r, "rollSanCheck");
    await state(r, "sanRolled");
    assert.equal((await stats("Ruth")).sanity.value, 55);
    await dice([7, 1]);
    const success = await read(r);
    assert.equal(await gm.evaluate((id) => fromUuidSync(id).rolls[0].total, r), 20);
    assert.equal(success.sanity.next, "complete");
    assert.equal(success.participants[0].total, 10);
    assert.equal(success.participants[0].grade, "extreme");
    await click(e, "rollSanCheck");
    await state(e, "sanRolled");
    assert.equal((await read(e)).sanity.next, "involuntary_action");
    await click(e, "involuntaryActionPerformed");
    await state(e, "involuntaryActionPerformed");
    await dice([5]);
    await click(e, "roll-san-loss");
    await state(e, "sanLossRolled");
    assert.equal((await read(e)).sanity.next, "apply_loss");
    await click(e, "sanLossApplied");
    await state(e, "sanLossApplied");
    assert.equal((await stats("Eleanor")).sanity.value, 52);
    assert.equal((await read(e)).sanity.loss, 3);
    assert.equal((await read(e)).sanity.applied, true);
    for (const id of [r, e, secret.messageUuid]) {
      assert.ok(await gm.evaluate((id) => fromUuidSync(id).whisper.includes(game.user.id), id));
      assert.ok(await player.evaluate((id) => !fromUuidSync(id)?.isContentVisible, id));
    }
    assert.equal(
      await gm.evaluate((id) => fromUuidSync(id).maxLossToSanReason("Carrier", "1d6"), ids.Eleanor.subjectUuid),
      3,
    );
    await select("Ruth");
    await macro({ check: "sanloss", sanReason: "Siren", sanMin: "0", sanMax: "1d6" });
    await wait(() => game.messages.contents.at(-1).flags.CoC7?.load?.sanReason === "Siren");
    const major = await gm.evaluate(() => game.messages.contents.at(-1).uuid);
    await dice([10, 10]);
    await click(major, "rollSanCheck");
    await state(major, "sanRolled");
    await click(major, "involuntaryActionPerformed");
    await state(major, "involuntaryActionPerformed");
    await click(major, "sanLossApplied");
    await state(major, "sanLossApplied");
    assert.equal((await stats("Ruth")).sanity.value, 49);
    const fumbled = await read(major);
    assert.equal(fumbled.participants[0].total, 100);
    assert.equal(fumbled.sanity.next, "intelligence");
    await dice([7, 1]);
    await click(major, "roll-int-check");
    await state(major, "intRolled");
    const aftermath = await read(major);
    assert.ok(aftermath.sanity.repressed);
    const temporary = (await stats("Ruth")).conditions.includes("tempoInsane");
    assert.equal(!!aftermath.warnings?.some(w => w.includes("temporary insanity")), temporary);
    const count = await gm.evaluate(() => game.messages.size);
    await gm.reload();
    await gm.waitForFunction(
      () =>
        window.game?.ready &&
        document.querySelector("#concordium-control button")?.getAttribute("aria-pressed") === "true",
      undefined,
      { timeout: 12500 },
    );
    let fresh;
    for (let attempt = 0; attempt < 60; attempt++) {
      const response = await client.callTool({ name: "describe_capabilities", arguments: {} });
      if (response.structuredContent?.adapter?.id === "CoC7" && response.structuredContent.worldContext) {
        fresh = response.structuredContent;
        break;
      }
      await gm.waitForTimeout(100);
    }
    assert.ok(fresh);
    assert.notDeepEqual(fresh.worldContext, caps.worldContext);
    const stale = await client.callTool({
      name: "check_coc7_skill",
      arguments: { worldContext: caps.worldContext, ...input("Tomas") },
    });
    assert.ok(stale.isError || stale.structuredContent.status === "not_started");
    const reopened = await call("inspect_coc7_card", {
      worldContext: fresh.worldContext,
      messageUuid: pushed.messageUuid,
    });
    assert.deepEqual(reopened.result.participants, pushed.participants);
    const reread = async (messageUuid) =>
      (await call("inspect_coc7_card", { worldContext: fresh.worldContext, messageUuid })).result;
    assert.equal((await reread(e)).sanity.applied, true);
    assert.equal((await reread(aid.messageUuid)).firstAidReserved, true);
    assert.equal(await gm.evaluate(() => game.messages.size), count);
    assert.deepEqual(
      (await call("inspect_coc7_card", { worldContext: fresh.worldContext, messageUuid: secret.messageUuid })).result
        .whisper,
      secret.whisper,
    );
  }),
);
