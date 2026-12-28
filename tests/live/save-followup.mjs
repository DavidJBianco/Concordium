import { exitEncounter } from "./participants.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { dnd5e, watchtowerActors } from "./dnd5e.mjs";
import { runWorld } from "./harness.mjs";

for (const bothFail of [false, true])
  test("Reviewed Hold Person saves, both affected = " + bothFail, { timeout: 120000 }, (t) =>
    runWorld(t, dnd5e, async ({ gm, player, call, caps }) => {
      const { scene, hero, sentry, items } = await watchtowerActors(gm);
      await call("switch_scene", { operation: "activate", sceneUuid: scene });
      for (const p of [gm, player]) await p.waitForFunction((id) => canvas.ready && canvas.scene.uuid === id, scene);
      await call("give_actor_item", { actorUuid: hero, itemUuid: items.find(([k]) => k === "Hold Person")[1] });
      const { combatUuid, placements } = await call("stage_encounter", {
        sceneUuid: scene,
        key: "saves",
        name: "The gate",
        placements: [hero, sentry, sentry].map((actorUuid, i) => ({
          actorUuid,
          name: ["Caster", "Gate", "Loft"][i],
          x: 600 + 200 * i,
          y: 600,
          actorLink: i === 0 && !bothFail,
        })),
      });
      const [caster, gate, loft] = placements.map((p) => p.tokenUuid);
      const author = await gm.evaluate(() => game.user.id);
      for (const audience of [{ kind: "public" }, { kind: "gm" }]) {
        const speech = await call("post_chat", { speakerUuid: gate, audience, text: "Wait <here>!" });
        const skill = (await call("roll_actor_check", { subjectUuid: gate, kind: "skill", key: "ste", audience }))
          .result;
        for (const p of [gm, player]) {
          await p.waitForFunction((id) => !!fromUuidSync(id), skill.messageUuid);
          const visible = p === gm || audience.kind === "public";
          const observed = await p.evaluate(
            ([a, b]) =>
              [a, b].map((id) => {
                const m = fromUuidSync(id);
                return [
                  m.isContentVisible,
                  m.author.id,
                  m.speaker.alias,
                  m.type,
                  m.system?.skill,
                  m.flavor,
                  m.content,
                  m.style,
                ];
              }),
            [speech.messageUuid, skill.messageUuid],
          );
          for (const row of observed) assert.equal(row[0], visible);
          if (visible) {
            for (const row of observed) assert.deepEqual(row.slice(1, 3), [author, "Gate"]);
            assert.equal(observed[0][7], await p.evaluate(() => CONST.CHAT_MESSAGE_STYLES.IC));
            assert.match(observed[0][6], /&lt;here&gt;/);
            assert.deepEqual(observed[1].slice(3, 5), ["check", "ste"]);
            assert.match(observed[1][5], /Stealth/i);
          }
        }
      }
      console.log("Both clients verified speech and native Stealth");
      for (const [i, p] of placements.entries())
        await call("set_initiative", { combatantUuid: p.combatantUuid, initiative: 18 - i });
      const act = (name) => call("invoke_action", { name, combatUuid });
      await act("combat.start");
      const bonus = (uuid, value) =>
        gm.evaluate(
          async ({ uuid, value }) => {
            await fromUuidSync(uuid).actor.update({ "system.bonuses.abilities.save": value });
          },
          { uuid, value },
        );
      await bonus(gate, "-30");
      await bonus(loft, bothFail ? "-30" : "+30");
      const spell = (await call("inspect_actor", { subjectUuid: caster })).inventory.find(
        (i) => i.name === "Hold Person",
      );
      const cast = {
        subjectUuid: caster,
        itemUuid: spell.uuid,
        activityId: spell.extensions.dnd5e.activities[0].id,
        spellSlot: "spell3",
        targetUuids: [gate, loft],
        audience: bothFail ? "public" : "self",
      };
      assert.match(await call("use_activity", { ...cast, spellSlot: "spell2" }, true), /Too many/);
      const change = (key, value) => gm.evaluate(async ([id, key, value]) => {
        await fromUuidSync(id).actor.update({ [key]: value });
      }, [gate, key, value]);
      await change("system.details.type.value", "beast");
      assert.match(await call("use_activity", cast, true), /Humanoid/);
      await change("system.details.type.value", "humanoid");
      const use = await call("use_activity", cast);
      const messageUuid = use.result.messageUuid;
      const review = async () => (await call("inspect_save_card", { messageUuid })).result;
      let state = await review();
      const step = async (step, targetUuid) => {
        const input = { messageUuid, step, targetUuid, expected: state.expected };
        state = (await call("resolve_save_step", input)).result;
        assert.deepEqual(await review(), state);
        await call("resolve_save_step", input, true);
        assert.deepEqual(await review(), state);
        console.log(
          step,
          state.targets.map((r) => [r.saved, r.next, r.saves.length]),
        );
      };
      assert.equal(state.maxTargets, 2);
      await step("initial", gate);
      const activity = (await call("inspect_activity_card", { messageUuid })).result;
      assert.equal(activity.targets.find(t => t.tokenUuid === gate).saveStatus, "failure");
      assert.equal(activity.targets.find(t => t.tokenUuid === loft).saveStatus, "unconfirmed");
      await change("system.traits.ci.value", ["paralyzed"]);
      const immune = (await review()).targets.find(t => t.tokenUuid === gate);
      assert.equal(immune.paralysisImmune, true);
      assert.equal(immune.next, null);
      assert.match(await call("resolve_save_step", {
        messageUuid, step: "apply", targetUuid: gate, expected: state.expected,
      }, true), /changed/);
      await change("system.traits.ci.value", []);
      state = await review();
      await step("initial", loft);
      for (const r of state.targets) {
        await player.waitForFunction((id) => !!fromUuidSync(id), r.saves[0].messageUuid);
        assert.equal(
          await player.evaluate((id) => fromUuidSync(id).isContentVisible, r.saves[0].messageUuid),
          bothFail,
        );
      }
      if (bothFail) await step("apply", loft);
      else assert.equal(state.targets.find((r) => r.tokenUuid === loft).next, null);
      await step("apply", gate);
      const check = async (expected, second = bothFail) => {
        for (const p of [gm, player])
          await p.waitForFunction(
            ({ gate, loft, expected, second }) =>
              fromUuidSync(gate).actor.statuses.has("paralyzed") === expected &&
              fromUuidSync(loft).actor.statuses.has("paralyzed") === second,
            { gate, loft, expected, second },
            { timeout: 4000 },
          );
      };
      await check(true);
      const clock = () =>
        gm.evaluate((id) => {
          const effect = fromUuidSync(id);
          return {
            start: effect.start?.time,
            seconds: effect.duration.secondsRemaining,
            expired: effect.duration.expired,
          };
        }, state.concentrationUuid);
      const beforeExit = await clock();
      const afterExit = await exitEncounter({ gm, player, call }, combatUuid, caster);
      assert.equal(afterExit.current, placements[1].combatantUuid);
      const afterClock = await clock();
      assert.equal(afterClock.start, beforeExit.start);
      assert.ok(!afterClock.expired && afterClock.seconds > 0 && afterClock.seconds <= beforeExit.seconds);
      console.log("Concentration clock across exit", beforeExit, afterClock);
      await check(true);
      assert.equal((await review()).concentrationUuid, state.concentrationUuid);
      await bonus(gate, "+30");
      state = await review();
      await step("repeat", gate);
      await step("release", gate);
      await check(false);
      if (bothFail) {
        assert.equal(state.canFinish, false);
        await call("resolve_save_step", { messageUuid, step: "finish", expected: state.expected }, true);
        await act("combat.next_turn");
        state = await review();
        await step("repeat", loft);
        assert.equal(state.targets.find((r) => r.tokenUuid === loft).next, null);
        await check(false);
        await act("combat.next_turn");
        await act("combat.next_turn");
        await bonus(loft, "+30");
        state = await review();
        await step("repeat", loft);
        await step("release", loft);
        await check(false, false);
        await act("combat.next_turn");
        state = await review();
      }
      await step("finish");
      assert.equal(state.concentrationUuid, null);
      const next = await exitEncounter({ gm, player, call }, combatUuid, loft);
      assert.equal(next.current, placements[1].combatantUuid);
      assert.equal(await gm.evaluate((id) => fromUuidSync(id).object.renderable, loft), false);
      assert.equal(
        (await call("inspect_actor", { subjectUuid: bothFail ? caster : hero })).extensions.dnd5e.spellSlots.spell3
          .value,
        2,
      );
    }),
  );
