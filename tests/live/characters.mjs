import assert from "node:assert/strict";
import { test } from "node:test";
import { runWorld } from "./harness.mjs";
import { dnd5e } from "./dnd5e.mjs";

async function prepareGM(gm) {
  await gm.evaluate(() => document.querySelector("#concordium-help")?.close());
  // A first-run Foundry tour can cover the advancement dialog in a fresh profile.
  await gm.addLocatorHandler(gm.locator('.step-button[data-action="exit"]'), (exit) => exit.click());
}

// Answer the native GM dialog only in the disposable test. Advancement always starts through MCP.
async function choices(gm, role, subclass) {
  const app = gm.locator(".advancement.manager");
  const rogue = role === "Rogue";
  const skills = rogue ? ["ste", "inv", "acr", "prc"] : ["arc", "inv"];
  let previous = "";
  for (let n = 0; n < 26; n++) {
    await gm.waitForTimeout(420);
    if (!(await app.count())) return;
    const text = await app.innerText();
    console.log(text.split("\n").slice(1, 3).join(" · "));
    if (text === previous) throw Error("Unexpected choice " + text.slice(0, 260));
    previous = text;
    for (let i = 0; i < 8; i++) {
      const select = app.locator('select[name="added"]');
      if (!(await select.count())) break;
      const options = await select
        .locator("option")
        .evaluateAll((opts) => opts.filter((o) => o.value && !o.disabled).map((o) => o.value));
      const value = skills.map((s) => "skills:" + s).find((x) => options.includes(x)) ?? options[0];
      if (!value) break;
      await select.selectOption(value);
      await gm.waitForTimeout(180);
    }
    if (text.includes("Versatile")) {
      const choice = app.locator('dnd5e-checkbox[name*="Compendium"]').first();
      if ((await choice.count()) && !(await choice.evaluate((e) => e.checked))) await choice.click();
      await gm.waitForTimeout(220);
    }
    if (text.includes("Hit Points")) {
      const avg = app.locator('[name="useAverage"]');
      if ((await avg.count()) && !(await avg.evaluate((e) => e.checked))) await avg.click();
    }
    if (text.includes("Subclass") && (await app.locator(".pill-lg.empty").count())) {
      await app
        .locator(".pill-lg.empty")
        .first()
        .evaluate((el, uuid) => {
          const dataTransfer = new DataTransfer();
          dataTransfer.setData("text/plain", JSON.stringify({ type: "Item", uuid }));
          el.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer }));
        }, subclass);
      await gm.waitForTimeout(300);
    }
    if (text.includes("Ability Score Improvement")) {
      const asi = app.locator('[name="asi-selected"]');
      if ((await asi.count()) && !(await asi.evaluate((e) => e.checked))) await asi.click();
      await gm.waitForTimeout(180);
      const button = app.locator('[data-score="' + (rogue ? "dex" : "int") + '"] button.plus');
      for (let i = 0; i < 2 && (await button.count()) && (await button.isEnabled()); i++) {
        await button.click();
        await gm.waitForTimeout(180);
      }
    }
    await app.locator('button[data-action="next"],button[data-action="complete"]').click({ timeout: 3000 });
  }
  throw Error("Unfinished advancement");
}

test("Foundry 14 • build two player characters through D&D5e", { timeout: 160000 }, (t) =>
  runWorld(t, dnd5e, async ({ gm, player, call, caps }) => {
    await prepareGM(gm);
    assert.ok(
      caps.actions.includes("configure_character") && caps.actions.includes("advance_character"),
      JSON.stringify(caps.adapter),
    );
    async function find(pack, name, type) {
      const rows = (await call("search_compendium", { pack: "dnd5e." + pack, query: name })).entries;
      const row = rows.find((r) => r.name === name && (!type || r.type === type));
      assert.ok(row, JSON.stringify([pack, name, rows.slice(0, 3)]));
      return row.uuid;
    }
    const [
      {
        document: { uuid: sceneUuid },
      },
    ] = (
      await call("apply_document_batch", {
        operations: [{ op: "create", type: "Scene", data: { name: "Broken Watchtower · Inn", tokenVision: false } }],
      })
    ).results;
    await call("switch_scene", { sceneUuid, operation: "activate" });
    await player.waitForFunction((id) => canvas.ready && canvas.scene.uuid === id, sceneUuid);
    for (const [role, name, sub, stats] of [
      ["Rogue", "Nessa", "Thief", [10, 16, 14, 14, 12, 10]],
      ["Wizard", "Ivo", "Evoker", [8, 14, 14, 16, 12, 10]],
    ]) {
      const [
        {
          document: { uuid: subjectUuid },
        },
      ] = (
        await call("apply_document_batch", {
          operations: [{ op: "create", type: "Actor", data: { name, type: "character" } }],
        })
      ).results;
      const sheet = () => call("inspect_actor", { subjectUuid });
      const character = async () => (await sheet()).extensions.dnd5e.character;
      const before = await character();
      const changes = ["str", "dex", "con", "int", "wis", "cha"].map((key, i) => ({
        kind: "ability",
        key,
        expected: before.abilities[key].base,
        value: stats[i],
      }));
      changes.push({ kind: "skill", key: "sur", expected: 0, value: 1 });
      const update = { subjectUuid, expectedRevision: before.revision, changes };
      const check = async (op, input) =>
        (await call("query_system", { operation: "dnd5e." + op, revision: 1, input, eligibility: true })).result;
      assert.equal((await check("configure_character", update)).eligible, true);
      assert.equal((await call("configure_character", update)).result.changed, true);
      assert.equal((await check("configure_character", update)).eligible, false);
      const subclass = await find("classes24", sub, "subclass");
      const step = {
        kind: "add",
        sourceUuid: await find("classes24", role, "class"),
        levels: role === "Rogue" ? 4 : 5,
      };
      const advance = async (step) => {
        const req = { subjectUuid, expectedRevision: (await character()).revision, step };
        assert.equal((await check("advance_character", req)).eligible, true);
        const outcome = await call("advance_character", req);
        assert.equal(outcome.execution.status, step.kind === "level" ? "complete" : "pending");

        if (step.kind === "add") {
          assert.equal((await character()).advancementOpen, true);
          assert.equal((await check("advance_character", req)).eligible, false);
        }
        await choices(gm, role, subclass);
        await gm.waitForTimeout(400);
      };
      await advance(step);
      if (role === "Rogue") {
        const four = await character();
        assert.equal(four.level, 4);
        await advance({ kind: "level", levels: 5, itemUuid: four.progression.find((i) => i.type === "class").uuid });
      }
      await advance({ kind: "add", sourceUuid: await find("origins24", "Human", "race") });
      const saved = await character();
      assert.equal(saved.advancementOpen, false);
      assert.ok((await sheet()).inventory.some((i) => i.name === "Skilled"));
      assert.equal(saved.level, 5);
      assert.ok(saved.progression.some((i) => i.name === sub));
      assert.ok(saved.progression.some((i) => i.name === "Human"));
      assert.equal(saved.abilities[role === "Rogue" ? "dex" : "int"].score, 18);
      assert.ok(saved.skills.inv.rank >= 1);
      assert.ok(saved.skills[role === "Rogue" ? "ste" : "arc"].rank >= 1);
      assert.equal(saved.skills.sur.rank, 1);
      assert.equal(saved.skills.inv.total, role === "Rogue" ? 8 : 7);
      assert.equal((await sheet()).extensions.dnd5e.hp.max, role === "Rogue" ? 38 : 32);
      const add = async (pack, item, overrides) =>
        call("give_actor_item", { actorUuid: subjectUuid, itemUuid: await find(pack, item), overrides });
      if (role === "Rogue") {
        await add("items", "Shortbow", { equipped: true });
        await add("items", "Arrow", { quantity: 12 });
        const bow = (await sheet()).inventory.find((i) => i.name === "Shortbow").extensions.dnd5e;
        assert.equal((await sheet()).inventory.find((i) => i.name === "Arrow").extensions.dnd5e.quantity, 12);
        assert.equal(bow.activities[0].toHit, "+7");
        assert.ok(bow.ammunition.length);
      } else {
        await add("spells24", "Fire Bolt");
        await add("spells24", "Hold Person");
        const info = (await sheet()).extensions.dnd5e;
        const hold = info.spells.find((s) => s.name === "Hold Person");
        assert.equal(info.spells.find((s) => s.name === "Fire Bolt").level, 0);
        if (!hold.prepared)
          await call("configure_character", {
            subjectUuid,
            expectedRevision: info.character.revision,
            changes: [{ kind: "spell", itemUuid: hold.uuid, expected: false, value: true }],
          });
        assert.equal((await sheet()).extensions.dnd5e.spells.find((s) => s.uuid === hold.uuid).prepared, 1);
        assert.equal(info.spellSlots.spell3.max, 2);
        const slots = Object.entries(info.spellSlots)
          .filter(([key, s]) => /^spell[1-9]$/.test(key) && s.max > 0)
          .map(([key, s]) => ({ kind: "slot", key, expected: s.value, value: s.max }));
        const prepare = { subjectUuid, expectedRevision: (await character()).revision, changes: slots };
        assert.equal(
          (
            await check("configure_character", {
              ...prepare,
              changes: [{ kind: "slot", key: "spell3", expected: 0, value: 3 }],
            })
          ).eligible,
          false,
        );
        await call("configure_character", prepare);
        assert.equal((await sheet()).extensions.dnd5e.spellSlots.spell3.value, 2);
      }
      const userId = await player.evaluate(() => game.user.id);
      await call("set_document_ownership", { uuid: subjectUuid, userId, level: "owner" });
      await call("place_actor_token", {
        sceneUuid,
        actorUuid: subjectUuid,
        actorLink: true,
        x: role === "Rogue" ? 600 : 800,
        y: 600,
        key: "inn-" + role.toLowerCase(),
      });
      await player.waitForFunction(
        (id) => canvas.tokens.placeables.some((t) => t.actor?.uuid === id && t.isOwner && t.visible),
        subjectUuid,
        { timeout: 5000 },
      );
      assert.equal(
        await player.evaluate(
          (id) => canvas.tokens.placeables.find((t) => t.actor?.uuid === id).control(),
          subjectUuid,
        ),
        true,
      );
      const checkRoll = await call("roll_actor_check", { subjectUuid, kind: "skill", key: "inv" });
      console.log("Investigation", checkRoll.result.rolls[0]);
      assert.equal(
        await gm.evaluate((id) => fromUuidSync(id).system.skills.inv.total, subjectUuid),
        saved.skills.inv.total,
      );
      if (role === "Wizard") {
        const ids = await gm.evaluate(() => canvas.tokens.placeables.map((t) => t.document.uuid));
        const hold = (await sheet()).inventory.find((i) => i.name === "Hold Person");
        const cast = await call("use_activity", {
          subjectUuid,
          itemUuid: hold.uuid,
          activityId: hold.extensions.dnd5e.activities[0].id,
          targetUuids: ids,
          spellSlot: "spell3",
          audience: "self",
        });
        assert.equal(cast.execution.status, "pending");
        assert.equal((await sheet()).extensions.dnd5e.spellSlots.spell3.value, 1);
        await gm.waitForFunction((id) => fromUuidSync(id)?.system?.targets?.length === 2, cast.result.messageUuid, {
          timeout: 4000,
        });
        assert.equal(await gm.evaluate((id) => fromUuidSync(id).system.spells.spell3.value, subjectUuid), 1);
        console.log("Hold Person spent a third-level slot and left the saves pending.");
      }
    }
  }),
);

test("A changed actor vetoes native wizard completion even after late steps", { timeout: 100000 }, (t) =>
  runWorld(t, dnd5e, async ({ gm, call }) => {
    await prepareGM(gm);
    const { results } = await call("apply_document_batch", {
      operations: [{ op: "create", type: "Actor", data: { name: "Draft", type: "character" } }],
    });
    const subjectUuid = results[0].document.uuid;
    const inspect = async () => (await call("inspect_actor", { subjectUuid })).extensions.dnd5e.character;
    const source = async (name, type) => {
      const { entries } = await call("search_compendium", { pack: "dnd5e.classes24", query: name });
      return entries.find((e) => e.name === name && e.type === type).uuid;
    };
    const wizard = await source("Wizard", "class");
    const evoker = await source("Evoker", "subclass");
    // Observe this manager in the disposable tab. Never patch or supply answers to a hook.
    await gm.evaluate((uuid) => {
      const trace = (window.reviewTrace = { counts: [], synthetic: false, completed: false });
      Hooks.on("dnd5e.preAdvancementManagerRender", (manager) => {
        if (manager.actor.uuid !== uuid) return;
        trace.counts.push(manager.steps.length);
        trace.synthetic ||= manager.steps.some((step) => step.synthetic === true);
      });
      Hooks.on("dnd5e.advancementManagerComplete", (manager) => {
        if (manager.actor.uuid === uuid) trace.completed = true;
      });
    }, subjectUuid);
    const before = await inspect();
    const request = {
      subjectUuid,
      expectedRevision: before.revision,
      step: { kind: "add", sourceUuid: wizard, levels: 5 },
    };
    const response = await call("advance_character", request);
    assert.equal(response.execution.status, "pending");
    await gm.waitForSelector(".advancement.manager", { timeout: 5000 });
    // A native edit invalidates the working copy. The test operator finishes the real
    // dialog to exercise the guard at commit, beyond the initial eligibility check.
    const changed = await gm.evaluate(async (uuid) => {
      const actor = fromUuidSync(uuid);
      await actor.update({ name: "Edited while pending" });
      return actor.toObject();
    }, subjectUuid);
    assert.equal(changed.name, "Edited while pending");
    await Promise.all([
      gm
        .getByText("Concordium stopped advancement because the character changed.", { exact: false })
        .first()
        .waitFor({ state: "visible", timeout: 45000 }),
      choices(gm, "Wizard", evoker),
    ]);
    await gm.waitForSelector(".advancement.manager", { state: "detached", timeout: 5000 });
    const trace = await gm.evaluate(() => window.reviewTrace);
    assert.ok(trace.synthetic && Math.max(...trace.counts) > trace.counts[0]);
    assert.equal(trace.completed, false);
    const after = await inspect();
    assert.equal(after.advancementOpen, false);
    assert.equal(after.level, 0);
    assert.equal(after.abilities.int.score, before.abilities.int.score);
    assert.deepEqual(await gm.evaluate((uuid) => fromUuidSync(uuid).toObject(), subjectUuid), changed);
    const eligibility = await call("query_system", {
      operation: "dnd5e.advance_character",
      revision: 1,
      input: request,
      eligibility: true,
    });
    assert.equal(eligibility.result.eligible, false);
    console.log("Wizard steps", trace.counts[0], "to", Math.max(...trace.counts), "with stale completion blocked.");
  }),
);
