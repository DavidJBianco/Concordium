import assert from "node:assert/strict";
import { test } from "node:test";
import { runWorld } from "./harness.mjs";

test("CoC7 shared pools, modifier warnings and owner decisions across a profile change", { timeout: 120000 }, (t) =>
  runWorld(t, { id: "CoC7", directory: process.env.COC7_PATH }, async ({ gm, player, call, caps, client }) => {
    assert.equal(caps.adapter.id, "CoC7");
    assert.equal(
      caps.actions.includes("inspect_coc7_preflight"),
      caps.systemVersion === "9.2" && caps.foundryVersion === "14.371",
    );
    const owner = await player.evaluate(() => game.user.id);
    const [first, second] = await gm.evaluate(async (owner) => {
      const create = async (name, ownership) => {
        const actor = await Actor.create(
          {
            name,
            type: "character",
            ownership,
            system: {
              attribs: { lck: { value: 52 } },
              characteristics: Object.fromEntries(
                ["str", "con", "siz", "dex", "app", "int", "pow", "edu"].map((k) => [k, { value: 50 }]),
              ),
            },
          },
          { renderSheet: false },
        );
        await actor.createEmbeddedDocuments(
          "Item",
          ["Listen", "Climb"].map((name) => ({
            name,
            type: "skill",
            system: { base: 0, adjustments: { personal: 60 }, properties: { push: true } },
          })),
        );
        return {
          uuid: actor.uuid,
          listen: actor.items.find((i) => i.name === "Listen").uuid,
          climb: actor.items.find((i) => i.name === "Climb").uuid,
        };
      };
      return [await create("Ranger", { [owner]: 3 }), await create("Guide", {})];
    }, owner);
    const read = async (messageUuid) => (await call("inspect_coc7_card", { messageUuid })).result;
    const link = async (subtype, rolls) => {
      const before = await gm.evaluate(() => game.messages.map((m) => m.id));
      await gm.evaluate(
        ({ uuid, subtype, rolls }) =>
          CONFIG.CoC7Link.documentClass._onLinkActorClick(fromUuidSync(uuid), {
            check: "check",
            subtype,
            rolls,
            combat: false,
          }),
        { uuid: first.uuid, subtype, rolls },
      );
      const id = await gm.waitForFunction((ids) => game.messages.find((m) => !ids.includes(m.id))?.uuid, before);
      return read(await id.jsonValue());
    };
    const answer = async (uuid, action) => {
      const button = player
        .locator('li[data-message-id="' + uuid.split(".")[1] + '"] button[data-action="' + action + '"]')
        .last();
      await button.evaluate((e) => {
        e.closest(".message-content").classList.add("expanded");
        // Only the owning client controls these two percentile faces.
        const saved = CONFIG.Dice.randomUniform,
          values = [0.65, 0.95];
        CONFIG.Dice.randomUniform = () => {
          const n = values.shift();
          if (!values.length) CONFIG.Dice.randomUniform = saved;
          return n;
        };
      });
      await button.press("Enter");
    };
    for (const mode of ["all", "any"]) {
      const card = await link(
        "combined" + mode,
        first.uuid + "#skill#" + first.listen + "#1&&" + first.uuid + "#skill#" + first.climb + "#2",
      );
      assert.deepEqual(card.combined, { mode, passed: null });
      await answer(card.messageUuid, "rollActor");
      await gm.waitForFunction(
        (id) => Object.values(fromUuidSync(id).flags.CoC7.load.actorRolls)[0].dicePool.rolledDice.some((d) => d.rolled),
        card.messageUuid,
      );
      const result = await read(card.messageUuid);
      assert.deepEqual(result.combined, { mode, passed: mode === "any" });
      assert.deepEqual(
        result.participants.map((p) => p.total),
        [41, 41],
      );
      assert.deepEqual(
        result.participants.map((p) => p.passed),
        [true, false],
      );
    }
    const conflict = await link(
      "opposed",
      first.uuid + "#skill#" + first.listen + "#1#+1&&" + second.uuid + "#skill#" + second.listen + "#1#-1",
    );
    assert.equal(conflict.pending, true);
    for (const pool of conflict.opposed.pools) {
      const expected = pool.actorUuid === first.uuid ? 1 : -1;
      assert.equal(!!conflict.warnings?.some((w) => w.includes(pool.actorUuid)), pool.modifier !== expected);
    }
    const request = {
      subjectUuid: first.uuid,
      mode: "prompt",
      attribute: "lck",
      expectedValue: 52,
      difficulty: "regular",
      poolModifier: 0,
      audience: "public",
    };
    const { result: luck } = await call("check_coc7_attribute", request);
    assert.equal(luck.pending, true);
    const blocked = await call("query_system", { operation: "CoC7.check_coc7_attribute", revision: 1,
      eligibility: true, input: request });
    assert.equal(blocked.result.existingMessageUuid, luck.messageUuid);
    assert.match(await call("check_coc7_attribute", request, true), /already pending/);
    const before = await gm.evaluate(() => game.messages.size);
    await gm.evaluate(() => game.settings.set("CoC7", "pulpRuleDoubleMaxHealth", true));
    const stale = await client.callTool({
      name: "inspect_actor",
      arguments: { subjectUuid: first.uuid, worldContext: caps.worldContext },
    });
    assert.ok(stale.isError || stale.structuredContent?.status === "not_started");
    await gm.reload();
    await gm.waitForFunction(
      () =>
        window.game?.ready &&
        document.querySelector("#concordium-control button")?.getAttribute("aria-pressed") === "true",
    );
    let fresh;
    for (let i = 0; i < 60; i++) {
      fresh = (await client.callTool({ name: "describe_capabilities", arguments: {} })).structuredContent;
      if (fresh?.adapter?.id === "CoC7" && fresh.worldContext !== caps.worldContext) break;
      await gm.waitForTimeout(100);
    }
    assert.deepEqual(fresh.adapter.profile.pulpRulesEnabled, ["pulpRuleDoubleMaxHealth"]);
    const restored = async () =>
      (await call("inspect_coc7_card", { messageUuid: luck.messageUuid, worldContext: fresh.worldContext })).result;
    assert.deepEqual((await restored()).participants, luck.participants);
    await answer(luck.messageUuid, "rollCheckCard");
    await gm.waitForFunction((id) => !fromUuidSync(id).flags.CoC7.load.isStandby, luck.messageUuid);
    assert.equal((await restored()).participants[0].total, 41);
    assert.equal(await gm.evaluate(() => game.messages.size), before);
  }),
);
