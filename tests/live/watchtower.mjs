import assert from "node:assert/strict";
import { test } from "node:test";
import { edition, dnd5e, watchtowerActors, nativeHP } from "./dnd5e.mjs";
import { runWorld } from "./harness.mjs";
test("Foundry 14 • The Broken Watchtower", { timeout: 180000 }, (t) =>
  runWorld(t, dnd5e, async ({ gm, player, caps, call: request, refresh }) => {
    assert.equal(caps.adapter.profile.edition, edition === "legacy" ? "2014" : "2024");
    assert.ok(
      caps.core.checks.every((c) => c.available),
      JSON.stringify(caps.core.checks),
    );
    const call = async (name, args = {}, expect = false) => {
      const response = await request(name, args, expect);
      if (!response.execution) return response;
      assert.equal(response.delivery, "confirmed");
      assert.equal(response.execution.status, name === "use_activity" ? "pending" : "complete");
      assert.equal(response.execution.retrySafe, name === "query_system" || name === "inspect_activity_card");
      if (name === "use_activity") {
        const [step] = response.execution.pendingSteps;
        assert.equal(step.sourceUuid, response.result.messageUuid);
        assert.equal(step.id, response.result.attack === "rolled" ? "review_damage" : "linked_saves");
      }
      return response.result;
    };
    const seed = await watchtowerActors(gm);
    await call("switch_scene", { operation: "activate", sceneUuid: seed.scene });
    for (const p of [gm, player])
      await p.waitForFunction((scene) => canvas.ready && canvas.scene.uuid === scene, seed.scene, { timeout: 7000 });
    for (const [name, itemUuid] of seed.items)
      await call("give_actor_item", {
        actorUuid: seed.hero,
        itemUuid,
        overrides: name.startsWith("Arrow") ? { quantity: 12 } : name === "Hold Person" ? {} : { equipped: true },
      });
    const stage = {
      sceneUuid: seed.scene,
      key: "watchtower",
      name: "Guard patrol",
      placements: [
        { actorUuid: seed.hero, name: "Courier", x: 600, y: 600, actorLink: true },
        ...[900, 1100].map((x, i) => ({
          actorUuid: seed.sentry,
          x,
          y: 600,
          name: i ? "Loft" : "Gate",
          actorLink: false,
        })),
      ],
    };
    const placed = await call("stage_encounter", stage);
    const { combatUuid, placements } = placed;
    assert.deepEqual(await call("stage_encounter", stage), placed);
    const [hero, gate, loft] = placements.map((p) => p.tokenUuid);
    await call("place_actor_token", {
      sceneUuid: seed.scene,
      key: "reserve",
      actorUuid: seed.sentry,
      x: 1200,
      y: 800,
      hidden: true,
      actorLink: false,
    });
    await call("set_token_selection", { sceneUuid: seed.scene, kind: "selected", tokenUuids: [gate, loft] });
    const selected = await call("inspect_token_selection", { sceneUuid: seed.scene });
    assert.equal(selected.selected.length, 2);
    await call("invoke_action", {
      name: "combat.roll_initiative",
      combatUuid,
      combatantIds: placements.slice(1).map((p) => p.combatantUuid.split(".").pop()),
    });
    const roster = await call("inspect_encounter", { combatUuid });
    assert.equal(roster.recentActivity, undefined);
    assert.equal(roster.round, 0);
    assert.equal(roster.roster.filter((r) => r.initiative !== null).length, 2);
    assert.equal(
      await gm.evaluate((id) => fromUuidSync(id).combatants.filter((c) => c.initiative !== null).length, combatUuid),
      2,
    );
    const combatantUuid = placements[0].combatantUuid;
    await call("set_initiative", { combatantUuid, initiative: 11 });
    assert.equal(await gm.evaluate((id) => fromUuidSync(id).initiative, combatantUuid), 11);
    assert.equal(roster.started, false);
    assert.equal(roster.active, false);
    const started = await call("invoke_action", { name: "combat.start", combatUuid });
    assert.deepEqual([started.active, started.started, started.round], [true, true, 1]);
    const tracked = await call("inspect_encounter", { combatUuid });
    assert.deepEqual([tracked.sceneUuid, tracked.viewed, tracked.current], [seed.scene, true, started.current]);
    for (const p of [gm, player]) {
      await p.waitForFunction(({ id, current }) => {
        const tracker = ui.combat.viewed;
        return tracker?.uuid === id && tracker.active && tracker.round === 1 && tracker.combatant?.uuid === current;
      }, { id: combatUuid, current: tracked.current }, { timeout: 6000 });
    }
    const shared = await call("roll_actor_check", {
      subjectUuid: gate, kind: "save", key: "wis", audience: { kind: "public" },
    });
    const author = await gm.evaluate(() => game.user.id);
    for (const p of [gm, player]) {
      await p.waitForFunction(id => fromUuidSync(id)?.isContentVisible, shared.messageUuid, { timeout: 6000 });
      assert.deepEqual(await p.evaluate(id => {
        const message = fromUuidSync(id);
        return [message.speaker.alias, message.speaker.token, message.author.id];
      }, shared.messageUuid), ["Gate", gate.split(".").at(-1), author]);
    }
    for (const active of [true, false]) {
      await call("set_condition", { subjectUuid: gate, condition: "prone", active });
      const states = await gm.evaluate(
        (ids) => ids.map((id) => fromUuidSync(id).actor.statuses.has("prone")),
        [gate, loft],
      );
      assert.deepEqual(states, [active, false]);
    }
    const inspect = (subjectUuid) => call("inspect_actor", { subjectUuid });
    const snapshot = () =>
      gm.evaluate(() =>
        JSON.stringify({
          data: [
            game.actors,
            game.scenes,
            game.combats,
            game.items,
            game.messages,
            game.settings.storage.get("world"),
          ].map((c) => c.contents.map((d) => d.toObject())),
          targets: [...game.user.targets].map((t) => t.id),
          selection: canvas.tokens.controlled.map((t) => t.id),
        }),
      );
    const check = (operation, input) =>
      call("query_system", { operation: "dnd5e." + operation,
        revision: caps.adapter.operations.find(op => op.tool === operation).revision, input, eligibility: true });
    assert.equal(roster.roster[0].extensions.dnd5e.hp.value, 12);
    assert.ok(roster.extensions.dnd5e.damageTypes.includes("fire"));
    assert.ok(!roster.extensions.dnd5e.healingTypes.includes("maximum"));
    const before = await snapshot();
    await refresh();
    await call("describe_capabilities");
    const sheet = await inspect(hero);
    assert.equal(sheet.extensions.dnd5e.hp.value, 12);
    assert.equal((await check("set_actor_hp", { subjectUuid: gate, hp: 1, expectedHP: 12 })).eligible, true);
    assert.equal((await check("apply_actor_damage", { subjectUuid: gate, amount: 8, type: "fire" })).eligible, true);
    assert.equal((await check("apply_actor_damage", { subjectUuid: gate, amount: 1, type: "maximum" })).eligible, false);
    assert.equal((await check("roll_actor_check", { subjectUuid: gate, kind: "save", key: "wis" })).eligible, true);
    assert.equal(
      (await check("roll_actor_check", { subjectUuid: gate, kind: "save", key: "invalid" })).eligible,
      false,
    );
    assert.ok(before === (await snapshot()), "Read-only checks changed world data or token selection");
    assert.equal(new Set(sheet.inventory.map((i) => i.extensions.dnd5e.rules)).size, 2);
    const state = () => nativeHP(gm, [gate, loft, seed.sentry, hero]);
    assert.deepEqual(await state(), Array(4).fill([12, 3]));
    const native = await gm.evaluate(async (id) => {
      const a = fromUuidSync(id).actor;
      await a.applyDamage([{ value: 8, type: "fire", properties: new Set() }]);
      const { value, temp } = a.system.attributes.hp;
      await a.update({ "system.attributes.hp.value": 12, "system.attributes.hp.temp": 3 });
      return [value, temp];
    }, gate);
    assert.deepEqual(native, [7, 0]);
    // Overhealing a full subject finishes normally without changing HP.
    const full = await call("apply_actor_damage", { subjectUuid: gate, amount: 2, type: "healing" });
    assert.equal(full.evidence, "no_change");
    await gm.evaluate(() => {
      Hooks.once("dnd5e.preApplyDamage", () => false);
    });
    const cancelled = await request("apply_actor_damage", { subjectUuid: gate, amount: 8, type: "fire" });
    assert.equal(cancelled.execution.status, "unknown");
    assert.equal(cancelled.execution.retrySafe, false);
    assert.deepEqual(await state(), Array(4).fill([12, 3]));
    const hit = await call("apply_actor_damage", { subjectUuid: gate, amount: 8, type: "fire" });
    assert.equal(hit.evidence, "changed");
    assert.deepEqual(await state(), [
      [7, 0],
      [12, 3],
      [12, 3],
      [12, 3],
    ]);
    await call("set_actor_hp", { subjectUuid: loft, hp: 4, expectedHP: 12 });
    await call("invoke_system", {
      operation: "dnd5e.apply_actor_damage",
      revision: 2,
      input: { subjectUuid: loft, amount: 2, type: "healing" },
    });
    assert.match(await call("set_actor_hp", { subjectUuid: loft, hp: 4, expectedHP: 4 }, true), /changed/);
    assert.deepEqual(await state(), [
      [7, 0],
      [6, 3],
      [12, 3],
      [12, 3],
    ]);

    const page = await call("create_markdown_page", {
      journalUuid: seed.journal,
      title: "Gate",
      markdown: "**Listen**",
    });
    await call("update_markdown_page", {
      pageUuid: page.pageUuid,
      expectedMarkdown: "**Listen**",
      markdown: "**Listen** for bells.",
    });
    await gm.evaluate(async (id) => {
      const d = fromUuidSync(id);
      await d.sheet.render({ force: true });
      await d.sheet.close();
      await d.sheet.render({ force: true });
    }, page.pageUuid);
    await gm.waitForTimeout(350);
    assert.equal(
      await gm.evaluate((id) => fromUuidSync(id).sheet.element.querySelector("code-mirror")?.value, page.pageUuid),
      "**Listen** for bells.",
    );
    const dagger = sheet.inventory.find((i) => i.name === "Dagger");
    const preview = await call("preview_document_updates", {
      updates: [{ uuid: dagger.uuid, data: { name: "A sharp knife", "system.quantity": 5 } }],
    });
    const use = (operation) => call("use_update_preview", { previewId: preview.previewId, operation });
    await use("apply");
    await gm.evaluate(async (id) => {
      await fromUuidSync(id).update({ name: "Later edit" });
    }, dagger.uuid);
    await use("undo");
    assert.deepEqual(
      await gm.evaluate((id) => {
        const d = fromUuidSync(id);
        return [d.name, d.system.quantity];
      }, dagger.uuid),
      ["Later edit", dagger.extensions.dnd5e.quantity],
    );

    if (caps.systemVersion.startsWith("5.")) {
      assert.equal(caps.adapter.support, "partial");
      assert.ok(!caps.actions.includes("use_activity"));
      assert.ok(!caps.bridgeFeatures.includes("linked_damage"));
      await call(
        "invoke_system",
        { operation: "dnd5e.use_activity", revision: 1, input: { subjectUuid: hero, itemUuid: dagger.uuid } },
        true,
      );
      assert.ok((await call("roll_actor_check", { subjectUuid: hero, kind: "save", key: "wis" })).rolls.length);
      return;
    }
    const bow = sheet.inventory.find((i) => i.name === "Shortbow"),
      hold = sheet.inventory.find((i) => i.name === "Hold Person");
    const target = (tokenUuids) => call("set_token_selection", { kind: "targeted", sceneUuid: seed.scene, tokenUuids });
    await target([loft]);
    const fire = {
      subjectUuid: hero,
      itemUuid: bow.uuid,
      activityId: bow.extensions.dnd5e.activities[0].id,
      targetUuids: [gate],
      attackMode: "twoHanded",
      ammunitionId: bow.extensions.dnd5e.ammunition[0].value,
      audience: "self",
    };
    const previous = await snapshot();
    assert.equal((await check("use_activity", fire)).eligible, true);
    assert.equal((await check("use_activity", { ...fire, itemUuid: "Item.missing" })).eligible, false);
    assert.ok(previous === (await snapshot()), "Activity checks changed world data or selection");
    // Pin the disposable attack die so the linked damage path always runs.
    await gm.evaluate(() => {
      const original = CONFIG.Dice.randomUniform;
      CONFIG.Dice.randomUniform = () => { CONFIG.Dice.randomUniform = original; return 0.075; };
    });
    const shot = await call("use_activity", fire);

    assert.equal(shot.attack, "rolled");
    const shotIds = [shot.messageUuid, shot.attackRolls[0].messageUuid];
    const hiddenFromPlayer = async (ids) =>
      player.evaluate((ids) => ids.every((id) => !fromUuidSync(id)?.isContentVisible), ids);
    assert.equal((await inspect(hero)).inventory.find((i) => i.name.startsWith("Arrow")).extensions.dnd5e.quantity, 11);
    assert.equal((await call("inspect_token_selection", {})).targeted[0].uuid, loft);

    assert.equal(shot.attackRolls[0].targets[0].tokenUuid, gate);
    assert.ok(await hiddenFromPlayer(shotIds));
    const recent = async audience => (await call("inspect_encounter", { combatUuid,
      recentActivity: { since: 0, audience } })).recentActivity.messages;
    const observed = await recent("visible");
    assert.ok(observed.some(m => m.messageUuid === shot.messageUuid));
    assert.equal(observed.find(m => m.messageUuid === shotIds[1]).extensions.dnd5e.usageMessageUuid, shot.messageUuid);
    assert.ok(!(await recent("public")).some(m => shotIds.includes(m.messageUuid)));
    const damage = await gm.evaluate(
      async ([id, target]) => {
        const usage = fromUuidSync(id),
          a = usage.getAssociatedActivity(),
          last = usage.getAssociatedRolls("attack").at(-1);
        const { ability, ammunitionItem: ammunition, mode: attackMode } = last.system;
        const rolls = await a.rollDamage(
          { ability, ammunition, attackMode, isCritical: last.rolls[0].isCritical },
          { configure: false },
          { rollMode: "self", data: { system: { origin: usage.id } } },
        );
        const card = usage.getAssociatedRolls("damage").at(-1);
        return [
          card?.system.targets.map((t) => t.token === target),
          rolls?.map((r) => r.total),
          card?.whisper.length,
          last.system.evaluatedTargets[0].isMiss,
        ];
      },
      [shot.messageUuid, gate],
    );

    const history = await call("inspect_activity_card", { messageUuid: shot.messageUuid });
    assert.equal(history.attacks[0].messageUuid, shotIds[1]);
    assert.deepEqual(history.damage[0].targetUuids, [gate]);
    assert.deepEqual(history.damage[0].rolls.map(r => r.total), damage[1]);
    assert.deepEqual(damage[0], [true]);
    assert.equal(damage[2], 1);
    assert.ok(!damage[3] && damage[1]?.[0] > 0);
    {
      const amount = damage[1][0];
      const source = { messageUuid: history.damage[0].messageUuid, expectedHP: 7, expectedTemp: 0, confirmedUnused: true };
      const packet = { subjectUuid: gate, amount, type: "piercing", source };
      assert.equal((await check("apply_actor_damage", { ...packet, subjectUuid: loft })).eligible, false);
      assert.equal((await check("apply_actor_damage", { ...packet, amount: amount + 1 })).eligible, false);
      const applied = await call("apply_actor_damage", packet);
      assert.equal(applied.sourceMessageUuid, source.messageUuid);
      const again = await call("inspect_activity_card", { messageUuid: shot.messageUuid });
      assert.deepEqual(again.damage[0].reservations, ["reserved"]);
      await call("apply_actor_damage", { ...packet, source: { ...source, expectedHP: applied.after.value } }, true);
      const values = await state();
      assert.equal(values[0][0], Math.max(0, 7 - amount));
      assert.deepEqual(values.slice(1), [
        [6, 3],
        [12, 3],
        [12, 3],
      ]);
    }
    await gm.evaluate(
      async (ids) => {
        for (const [i, id] of ids.entries())
          await fromUuidSync(id).actor.update({
            "system.attributes.hp.value": 12,
            "system.bonuses.abilities.save": i ? "+30" : "-30",
          });
      },
      [gate, loft],
    );
    assert.deepEqual(hold.extensions.dnd5e.activities[0].save.abilities, ["wis"]);
    const ward = await call("use_activity", {
      subjectUuid: hero,
      itemUuid: hold.uuid,
      activityId: hold.extensions.dnd5e.activities[0].id,
      targetUuids: [gate, loft],
      spellSlot: "spell3",
      audience: "self",
    });

    const after = await inspect(hero);
    assert.equal(after.extensions.dnd5e.spellSlots.spell3.value, 2);
    assert.ok(after.extensions.dnd5e.concentration.length);
    assert.ok(await hiddenFromPlayer([ward.messageUuid]));
    for (const subjectUuid of [gate, loft]) {
      const roll = await call("roll_actor_check", {
        subjectUuid,
        kind: "save",
        key: hold.extensions.dnd5e.activities[0].save.abilities[0],
      });
      assert.ok(Number.isFinite(roll.rolls[0].total));
    }

    await target([hero]);
    await gm.waitForTimeout(220);
    const pending = await gm.evaluate(
      ([id, gate, loft]) => [
        fromUuidSync(id).getAssociatedRolls("save").length,
        ...[gate, loft].map((uuid) => fromUuidSync(uuid).actor.effects.size),
      ],
      [ward.messageUuid, gate, loft],
    );
    assert.deepEqual(pending, [0, 0, 0]);
    if (caps.systemVersion !== "6.1.2" || edition !== "modern") return;
    const saves = await gm.evaluate(
      async ([id, gate, loft]) => {
        const msg = fromUuidSync(id);
        const a = msg.getAssociatedActivity();
        const records = [];
        for (const t of msg.system.evaluatedTargets) {
          const actor = t.actor;
          const speaker = ChatMessage.getSpeaker({ actor, scene: canvas.scene, token: t.document });
          const rolls = await actor.rollSavingThrow(
            { ability: a.save.ability.first(), target: a.save.dc.value },
            { configure: false },
            { rollMode: "self", data: { speaker, system: { ...a.messageSources, origin: msg.id } } },
          );
          records.push([actor.name, rolls[0].total]);
        }
        return records;
      },
      [ward.messageUuid, gate, loft],
    );

    await gm.waitForTimeout(550);

    assert.ok(saves.find(([n, r]) => n === "Gate" && r < 14) && saves.find(([n, r]) => n === "Loft" && r >= 14));
    const removed = await gm.evaluate(
      ([id, gate, loft]) => {
        const root = document.querySelector('[data-message-id="' + fromUuidSync(id).id + '"]');
        const t = root.querySelector("recorded-targets"),
          e = root.querySelector("effect-application");
        const row = t.querySelector('li[data-uuid="' + loft + '"]');
        const checked = [...t.targets];
        if (row?.classList.contains("active")) row.querySelector("span.title").click();
        return [
          checked.length,
          [...t.targets].length,
          t.targetChecked(gate),
          t.targetChecked(loft),
          [...t.targets][0] === gate,
        ];
      },
      [ward.messageUuid, gate, loft],
    );

    assert.deepEqual(removed, [2, 1, true, false, true]);
    await gm.evaluate(
      (id) =>
        document
          .querySelector(
            '[data-message-id="' + fromUuidSync(id).id + '"] effect-application button[data-action="apply"]',
          )
          .click(),
      ward.messageUuid,
    );
    await gm.waitForTimeout(600);
    const effected = await gm.evaluate(
      (ids) => ids.map((id) => [...fromUuidSync(id).actor.effects].map((e) => [e.name, !!e.origin])),
      [gate, loft],
    );

    assert.equal(effected[0].length, 1);
    assert.equal(effected[1].length, 0);
  }),
);

test("Native character checks and damage handoffs", { timeout: 90000 }, (t) =>
  runWorld(t, dnd5e, async ({ gm, player, call, caps }) => {
    if (caps.systemVersion !== "6.1.2") return;
    const subjectUuid = await gm.evaluate(async (owner) => {
      const actor = await Actor.create({
        type: "character",
        name: "Scout",
        ownership: { [owner]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER },
        system: {
          abilities: { str: { value: 16 } },
          attributes: { hp: { value: 5, max: 10, tempmax: 2 }, inspiration: true },
        },
      });
      await game.users.get(owner).update({ character: actor.id });
      return actor.uuid;
    }, await player.evaluate(() => game.user.id));
    const sheet = async () => (await call("inspect_actor", { subjectUuid })).extensions.dnd5e;
    const ownerHP = (value) => player.waitForFunction(
      ([id, hp]) => fromUuidSync(id)?.system.attributes.hp.value === hp, [subjectUuid, value], { timeout: 5000 },
    );
    // Exercise a fresh owner client with the newly assigned character.
    await player.reload();
    await player.waitForFunction(() => window.game?.ready);
    assert.ok(await player.evaluate(id => fromUuidSync(id)?.isOwner, subjectUuid));
    await ownerHP(5);
    assert.equal((await sheet()).hp.max, 12);
    const { result: check } = await call("roll_actor_check", {
      subjectUuid, kind: "skill", key: "itm", ability: "str", modifier: -1, advantage: true, audience: { kind: "gm" },
    });
    const [roll] = check.rolls;
    assert.equal(roll.mode, "advantage");
    assert.equal(roll.total, roll.d20 + 2);
    assert.equal(await gm.evaluate(id => fromUuidSync(id).system.ability, check.messageUuid), "str");
    await player.waitForFunction(id => !!fromUuidSync(id), check.messageUuid);
    assert.equal(await player.evaluate(id => fromUuidSync(id).isContentVisible, check.messageUuid), false);
    assert.equal((await sheet()).heroicInspiration, true);
    assert.match(await call("apply_actor_damage", { subjectUuid, amount: 1, type: "maximum" }, true), /maximum HP/);
    assert.equal((await sheet()).hp.max, 12);
    for (const [amount, reason] of [[16, "droppedToZero"], [1, "damageAtZero"], [12, "massiveDamage"]]) {
      const { execution, result } = await call("apply_actor_damage", { subjectUuid, amount, type: "fire" });
      assert.equal(result.nativeAmount, amount);
      assert.equal(result.zeroHP, reason);
      assert.equal(execution.status, "pending");
      assert.equal(execution.pendingSteps[0].decisionMaker, "gm");
      await ownerHP(0);
    }
    assert.deepEqual((await sheet()).deathSaves, { successes: 0, failures: 0 });
  }),
);
