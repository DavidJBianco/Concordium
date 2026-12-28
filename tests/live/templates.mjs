import assert from "node:assert/strict";
import { test } from "node:test";
import { runWorld } from "./harness.mjs";
import { dnd5e, edition } from "./dnd5e.mjs";

test("Foundry 14 • NPC Fireball templates", { timeout: 180000 }, (t) =>
  runWorld(t, dnd5e, async ({ gm, player, call, caps, join }) => {
    // A fresh Foundry profile may pop up the welcome tour over Cast Spell.
    await gm.addLocatorHandler(gm.locator('.step-button[data-action="exit"]'), (exit) => exit.click());
    const fixture = await gm.evaluate(async (legacy) => {
      const scene = await Scene.create({
        name: "Fire drill",
        width: 3200,
        height: 2200,
        padding: 0,
        grid: { size: 100 },
        tokenVision: false,
      });
      const mage = await Actor.create({
        name: "Pyromancer",
        type: "npc",
        system: {
          attributes: { spellcasting: "int" },
          spells: { spell3: { override: 8, value: 8 } },
          abilities: { int: { value: 18 } },
        },
      });
      const guard = await Actor.create({ name: "Patrol", type: "npc" });
      const pack = game.packs.get(legacy ? "dnd5e.spells" : "dnd5e.spells24");
      const spell = await pack.getDocument((await pack.getIndex()).find((i) => i.name === "Fireball")._id);
      const placements = [
        { name: "Pyromancer", x: 400, y: 1000, actorId: mage.id, actorLink: true },
        ...[
          ["Guard #1", 1500, 800],
          ["Guard #2", 1500, 1200],
          ["Guard #3", 1600, 1000],
          ["Mira", 1350, 1000],
          ["Goblin A", 2100, 800],
          ["Goblin B", 2100, 1200],
          ["Goblin C", 2200, 1000],
        ].map(([name, x, y]) => ({ name, x, y, actorLink: false, actorId: guard.id })),
      ];
      const tokens = await scene.createEmbeddedDocuments("Token", placements);
      return {
        sceneUuid: scene.uuid,
        ids: placements.map(({ name }) => tokens.find((t) => t.name === name).uuid),
        spellSource: spell.uuid,
        actorUuid: mage.uuid,
      };
    }, edition === "legacy");
    const {
      sceneUuid,
      ids: [subjectUuid, g1, g2, g3, mira, ...goblins],
      actorUuid,
      spellSource,
    } = fixture;
    const { uuid: itemUuid } = await call("give_actor_item", { actorUuid, itemUuid: spellSource });
    const activityId = await gm.evaluate((id) => fromUuidSync(id).system.activities.contents[0].id, itemUuid);
    await call("switch_scene", { operation: "activate", sceneUuid });
    for (const p of [gm, player]) await p.waitForFunction((id) => canvas.ready && canvas.scene.uuid === id, sceneUuid);
    const cast = { subjectUuid, itemUuid, activityId, spellSlot: "spell3", audience: "public" };
    assert.ok(caps.adapter.operations.some((op) => op.tool === "preview_template"));
    const guards = [g1, g2, g3],
      location = { kind: "relative", tokenUuid: g3, behindFeet: 5 };
    const optimize = { kind: "optimize" };
    const preview = async (options) => (await call("preview_template", { ...cast, ...options })).result;
    const apply = ({ planId }, confirmSight = false) =>
      call("cast_template", { planId, subjectUuid, ...(confirmSight && { confirmSight }) });
    const refused = ({ planId }) => call("cast_template", { planId, subjectUuid }, true);
    const state = () =>
      gm.evaluate(
        (id) => [
          fromUuidSync(id).actor.system.spells.spell3.value,
          canvas.scene.regions.size,
          game.messages.filter((m) => m.type === "usage").length,
        ],
        subjectUuid,
      );
    const inspect = async (page, uuid) => {
      await page.waitForFunction((id) => !!fromUuidSync(id)?.object?.visible, uuid, { timeout: 6000 });
      return page.evaluate((id) => {
        const doc = fromUuidSync(id),
          [{ x, y, radius, type }] = doc.shapes;
        return {
          x,
          y,
          radius,
          type,
          origin: doc.flags.dnd5e.origin,
          inside: canvas.scene.tokens
            .filter((t) => t.testInsideRegion(doc))
            .map((t) => t.uuid)
            .sort(),
        };
      }, uuid);
    };
    const checkCast = async (plan, confirmSight = false) => {
      const reply = await apply(plan, confirmSight);
      assert.equal(reply.execution.status, "pending", JSON.stringify(reply));
      const result = reply.result;
      assert.equal(result.status, "used");
      assert.deepEqual(result.center, plan.center);
      for (const p of [gm, player]) {
        assert.deepEqual(await inspect(p, result.regionUuid), {
          ...plan.center,
          radius: 400,
          type: "circle",
          origin: subjectUuid,
          inside: [...plan.inside].sort(),
        });
        const card = await p.evaluate((id) => {
          const m = fromUuidSync(id);
          return [
            m.speaker.token,
            m.system.targets.map((t) => t.token).sort(),
            m.getFlag("concordium", "areaTargets").sort(),
          ];
        }, result.messageUuid);
        assert.deepEqual(card, [subjectUuid.split(".").at(-1), [...plan.affected].sort(), [...plan.affected].sort()]);
      }
      return result;
    };
    const req = { placement: optimize, require: guards, protect: [mira] };
    const baseline = await state();
    assert.deepEqual(baseline, [8, 0, 0]);
    assert.match(await call("preview_template", { ...cast, ...req }, true), /Sculpt Spells/);
    assert.match(
      await call("preview_template", { ...cast, placement: location, require: guards, avoid: [mira] }, true),
      /No legal/,
    );
    const point = { kind: "point", x: 1750, y: 1050 };
    const wallId = await gm.evaluate(async () => {
      const [wall] = await canvas.scene.createEmbeddedDocuments("Wall", [
        { c: [1000, 0, 1000, 2200], move: CONST.WALL_MOVEMENT_TYPES.NORMAL, levels: [canvas.level.id] },
      ]);
      return wall.id;
    });
    assert.match(await call("preview_template", { ...cast, placement: point }, true), /No legal/);
    await gm.evaluate((id) => canvas.scene.deleteEmbeddedDocuments("Wall", [id]).then(() => true), wallId);
    for (const p of [gm, player])
      await p.waitForFunction(
        (id) =>
          !canvas.scene.walls.size && !fromUuidSync(id).object.checkCollision({ x: 1850, y: 1050 }, { type: "move" }),
        subjectUuid,
        { timeout: 5000 },
      );
    assert.ok((await preview({ placement: point })).inside.includes(mira));
    // Check the known fallback square after the temporary wall is gone.
    const fallbackPoint = await preview({ placement: { kind: "point", x: 1850, y: 1050 } });
    assert.ok(guards.every((id) => fallbackPoint.inside.includes(id)));
    assert.ok(!fallbackPoint.inside.includes(mira));
    const noShape = await preview({ placement: optimize, require: guards, avoid: [mira] });
    assert.ok(!noShape.inside.includes(mira));
    assert.equal(noShape.hits, 3);
    const stale = await preview({ placement: location });
    const moveToken = async (id, x) => {
      await gm.evaluate(
        ([id, x]) =>
          fromUuidSync(id)
            .update({ x })
            .then(() => true),
        [id, x],
      );
      for (const p of [gm, player])
        await p.waitForFunction(
          ([id, x]) => {
            const t = fromUuidSync(id);
            return t.x === x && t.object.center.x === x + 50 && !t.object.animationContexts.size;
          },
          [id, x],
          { timeout: 5000 },
        );
    };
    await moveToken(g3, 1700);
    assert.match(await refused(stale), /changed/);
    await moveToken(g3, 1600);
    assert.deepEqual(await state(), baseline);

    const relative = await preview({ placement: location, require: guards });
    assert.deepEqual(relative.center, { x: 1750, y: 1050 });
    assert.ok(relative.collateral.includes(mira));
    await checkCast(relative);
    assert.match(await refused(relative), /used/);
    assert.deepEqual(await state(), [7, 1, 1]);
    const best = await preview({ placement: optimize, prefer: goblins, avoid: [subjectUuid, mira] });
    assert.equal(best.hits, 3);
    assert.equal(best.collateral.length, 0);
    assert.deepEqual([...best.inside].sort(), [...goblins].sort());
    await checkCast(best);
    assert.deepEqual(await state(), [6, 2, 2]);
    // Mira stands between guards 1 and 2. Hitting both now catches her too.
    await moveToken(mira, 1500);
    const spare = { placement: optimize, require: guards, spare: [mira, subjectUuid] };
    assert.match(await call("preview_template", { ...cast, ...spare }, true), /No legal/);
    const fallback = await preview({ placement: optimize, prefer: guards, spare: [mira] });
    assert.ok(fallback.hits < guards.length && !fallback.inside.includes(mira));
    assert.deepEqual(fallback.protected, []);
    const featureUuid =
      edition === "legacy"
        ? "Compendium.dnd5e.classfeatures.Item.6VBXkjjBgjSpNElh"
        : "Compendium.dnd5e.classes24.Item.phbwzdSculptSpel";
    await call("give_actor_item", {
      actorUuid,
      itemUuid: featureUuid,
    });
    assert.match(
      await call("preview_template", { ...cast, placement: location, protect: [subjectUuid] }, true),
      /other creatures/,
    );
    assert.match(
      await call("preview_template", { ...cast, placement: location, protect: [...guards, mira, goblins[0]] }, true),
      /other creatures/,
    );
    assert.deepEqual((await preview(req)).protected, [mira]);
    assert.match(await call("preview_template", { ...cast, ...spare, avoid: [mira] }, true), /No legal/);
    assert.deepEqual((await preview({ placement: location, spare: [mira] })).protected, [mira]);
    // Caster exclusion and capacity still apply to automatic protection.
    assert.match(
      await call(
        "preview_template",
        { ...cast, placement: { kind: "relative", tokenUuid: subjectUuid }, spare: [subjectUuid] },
        true,
      ),
      /No legal/,
    );
    assert.match(
      await call(
        "preview_template",
        { ...cast, placement: { kind: "point", x: 1850, y: 1050 }, spare: [...guards, mira, goblins[0]] },
        true,
      ),
      /No legal/,
    );
    const automatic = await preview({ placement: optimize, prefer: guards, spare: [mira] });
    assert.equal(automatic.hits, guards.length);
    assert.deepEqual(automatic.protected, [mira]);
    const shaped = await preview(spare);
    assert.deepEqual(shaped.protected, [mira]);
    assert.ok(shaped.inside.includes(mira));
    assert.deepEqual([...shaped.affected].sort(), [...guards].sort());
    assert.match(await refused(shaped), /Confirm/);
    await call("set_token_selection", { sceneUuid, kind: "targeted", tokenUuids: [mira] });
    const placed = await checkCast(shaped, true);
    const damage = await gm.evaluate(async (id) => {
      const usage = fromUuidSync(id),
        activity = usage.getAssociatedActivity();
      const rolls = await activity.rollDamage(
        {},
        { configure: false },
        { rollMode: "self", data: { system: { origin: usage.id } } },
      );
      const linked = usage.getAssociatedRolls("damage").at(-1);
      return [
        rolls[0].total,
        linked?.system.targets.map((t) => t.token).sort(),
        [...game.user.targets].map((t) => t.document.uuid),
      ];
    }, placed.messageUuid);
    const review = (await call("inspect_save_card", { messageUuid: placed.messageUuid })).result;
    assert.equal(review.inspectionOnly, true);
    assert.equal(review.expected, undefined);
    assert.deepEqual(review.damage[0].targetUuids.sort(), [...guards].sort());
    assert.deepEqual(review.save.abilities, ["dex"]);
    assert.ok(review.targets.every(t => t.matches && t.saveStatus === "unconfirmed"));
    assert.ok(damage[0] > 0);
    assert.deepEqual(damage.slice(1), [[...guards].sort(), [mira]]);
    assert.deepEqual(await state(), [5, 3, 3]);
    await call("set_token_selection", { sceneUuid, kind: "targeted", tokenUuids: [] });

    // Exercise the GM's native confirm and cancel paths without launching the showcase.
    const manual = async (cancel) => {
      const pending = call("use_activity", cast);
      const submit = gm.getByRole("button", { name: /cast spell/i });
      await submit.click({ timeout: 6000 });
      await gm.waitForTimeout(550);
      if (cancel) await gm.keyboard.press("Escape");
      else {
        const click = await gm.evaluate(() => {
          const { x, y } = canvas.stage.toGlobal({ x: 1650, y: 1050 });
          return { x, y };
        });
        await gm.mouse.move(click.x, click.y);
        await gm.waitForTimeout(150);
        await gm.mouse.click(click.x, click.y);
      }
      return pending;
    };
    const manualResult = await manual(false);
    assert.equal(manualResult.result.placement, "placed", JSON.stringify(manualResult));
    const [template] = manualResult.result.templates;
    assert.equal(template.shapes[0].radius, 400);
    for (const p of [gm, player])
      assert.deepEqual((await inspect(p, template.regionUuid)).inside, [...template.inside].sort());
    assert.deepEqual(await state(), [4, 4, 4]);
    const cancelled = await manual(true);
    assert.equal(cancelled.result.placement, "unconfirmed");
    assert.equal(cancelled.execution.status, "partial");
    assert.deepEqual(await state(), [3, 4, 5]);

    // Another module may veto placement after a slot was spent. Never repeat that use.
    const veto = await preview({ placement: point });
    await gm.evaluate(() => Hooks.once("dnd5e.preCreateMeasuredTemplate", () => false));
    const stopped = await apply(veto);
    assert.equal(stopped.execution.status, "unknown");
    assert.ok(stopped.result.messageUuid);
    assert.equal(stopped.result.regionUuid, undefined);
    assert.match(await refused(veto), /used/);
    assert.deepEqual(await state(), [2, 4, 6]);

    // The GM has adjudicated full damage separately. Check reservation
    // boundaries even if another module vetoes the actual HP change.
    const source = { messageUuid: review.damage[0].messageUuid, confirmedUnused: true };
    const packet = async subjectUuid => {
      const hp = (await call("inspect_actor", { subjectUuid })).extensions.dnd5e.hp;
      return { subjectUuid, amount: damage[0], type: "fire",
        source: { ...source, expectedHP: hp.value, expectedTemp: hp.temp } };
    };
    const check = async input => (await call("query_system", { operation: "dnd5e.apply_actor_damage",
      revision: 2, eligibility: true, input })).result;
    const first = await packet(guards[0]), second = await packet(guards[1]);
    assert.deepEqual(await check(first), { status: "eligible", eligible: true });
    const otherId = await gm.evaluate(async () =>
      (await User.create({ name: "Other GM", role: CONST.USER_ROLES.GAMEMASTER })).id);
    const other = await join("Other GM");
    await gm.waitForFunction(id => game.users.get(id).active, otherId);
    assert.match((await check(first)).reason, /single active GM/);
    await other.close();
    await gm.waitForFunction(id => !game.users.get(id).active, otherId);
    await gm.evaluate(() => Hooks.once("dnd5e.preApplyDamage", () => false));
    const blocked = await call("apply_actor_damage", first);
    assert.equal(blocked.execution.status, "unknown");
    assert.match((await check(first)).reason, /reservation/);
    assert.equal((await check(second)).eligible, true);
    const resumed = (await call("inspect_activity_card", { messageUuid: placed.messageUuid })).result;
    assert.equal(resumed.damage[0].reservations.filter(Boolean).length, 1);
    assert.deepEqual(await packet(guards[0]), first);
  }),
);
