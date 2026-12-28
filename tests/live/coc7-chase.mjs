import { test } from "node:test";
import assert from "node:assert/strict";
import { runWorld } from "./harness.mjs";

test(
  "CoC7 obstacle recovery compares a resolved hazard with the closed card and current HP",
  { timeout: 120000 },
  (t) =>
    runWorld(t, { id: "CoC7", directory: process.env.COC7_PATH }, async ({ gm, caps, client, call }) => {
      assert.equal(caps.adapter.id, "CoC7");
      for (const tool of ["inspect_coc7_chase", "inspect_coc7_card"]) assert.ok(caps.actions.includes(tool));

      // Start mid-round. Two participants share a location, with only one facing the obstacle.
      const { itemUuid, subjectUuid, participantId, locationId } = await gm.evaluate(async () => {
        const id = () => foundry.utils.randomID();
        const runner = await Actor.create(
          {
            name: "Baker",
            type: "npc",
            system: {
              characteristics: Object.fromEntries(
                ["str", "con", "siz", "dex", "app", "int", "pow", "edu"].map((k) => [k, { value: 60 }]),
              ),
              attribs: { hp: { value: 12 }, armor: { value: "1" } },
            },
          },
          { renderSheet: false },
        );
        const participantId = id(),
          other = id(),
          locationId = id();
        const checkName = (await CONFIG.Actor.documentClass.everyField(runner)).find((f) => f.key === "dex").name;
        const chase = await Item.create(
          {
            name: "Through the orchard",
            type: "chase",
            system: {
              started: true,
              participants: [
                {
                  uuid: participantId,
                  docUuid: runner.uuid,
                  name: runner.name,
                  mov: 8,
                  dex: 60,
                  active: true,
                  currentMovementActions: 1,
                },
                { uuid: other, name: "Hound", mov: 8, dex: 50, chaser: true, currentMovementActions: 1 },
              ],
              locations: {
                total: 2,
                list: [
                  { uuid: id(), name: "Trees", participants: [participantId, other], active: true },
                  {
                    uuid: locationId,
                    name: "Bank",
                    obstacle: true,
                    obstacleDetails: {
                      hazard: true,
                      name: "Sliding gravel",
                      checkName,
                      hasDamage: true,
                      failedCheckDamage: "4",
                      hasActionCost: true,
                      failedActionCost: "3",
                    },
                  },
                ],
              },
            },
          },
          { renderSheet: false },
        );
        chase.system.activeParticipantObstacleCheck(locationId);
        return { itemUuid: chase.uuid, subjectUuid: runner.uuid, participantId, locationId };
      });
      const messageUuid = await (
        await gm.waitForFunction(
          (uuid) => game.messages.find((m) => m.flags.CoC7?.load?.chaseUuid === uuid)?.uuid,
          itemUuid,
        )
      ).jsonValue();
      let worldContext = caps.worldContext;
      const read = async (priorObstacle) =>
        (await call("inspect_coc7_card", { worldContext, messageUuid, priorObstacle })).result;
      const track = async () => (await call("inspect_coc7_chase", { worldContext, itemUuid })).result;
      const hp = async () => (await call("inspect_actor", { worldContext, subjectUuid })).extensions.CoC7.hp.value;
      const act = async (action, flag) => {
        const selector =
          'li.chat-message[data-message-id="' + messageUuid.split(".")[1] + '"] button[data-action="' + action + '"]';
        await gm
          .locator(selector)
          .last()
          .evaluate(
            (button) => {
              if (button.dataset.action === "rollSkillCheck") {
                // Force a failure on this disposable client only.
                const original = CONFIG.Dice.randomUniform;
                let remaining = 2;
                const next = () => {
                  if (--remaining === 0) CONFIG.Dice.randomUniform = original;
                  return 0.25;
                };
                CONFIG.Dice.randomUniform = next;
                setTimeout(() => {
                  if (CONFIG.Dice.randomUniform === next) CONFIG.Dice.randomUniform = original;
                }, 2000);
              }
              button.click();
            },
            undefined,
            { timeout: 7000 },
          );
        await gm.waitForFunction(([uuid, key]) => !!fromUuidSync(uuid)?.flags.CoC7.load[key], [messageUuid, flag]);
      };

      const before = await track();
      assert.equal((await read()).obstacle.snapshot.phase, "pending");
      await act("defineObstacle", "obstacleDefined");
      await act("requestRoll", "playerActionDefined");
      await act("rollSkillCheck", "totalActionCost");
      await act("rollFailConsequences", "failedConsequencesRolled");
      const staged = await read();
      const prior = staged.obstacle.snapshot;
      const { results } = await call("apply_document_batch", {
        operations: [{ op: "create", type: "JournalEntry", data: { name: "Keeper chase notes" } }]
      });
      const journalUuid = results[0].document.uuid;
      const access = await call("get_document_ownership", { uuid: journalUuid });
      assert.ok(access.players.every(p => p.effective <= access.levels.none));
      const markdown = staged.obstacle.checkpointMarkdown;
      const { pageUuid } = await call("create_markdown_page", { journalUuid, title: "Crossing", markdown });
      assert.equal((await call("read_markdown_page", { pageUuid })).markdown, markdown);
      await gm.evaluate(async id => {
        const sheet = fromUuidSync(id).sheet;
        await sheet.render({ force: true });
        await sheet.close();
        await sheet.render({ force: true });
      }, pageUuid);
      await gm.waitForFunction(([id, value]) => fromUuidSync(id).sheet.element.querySelector("code-mirror")?.value === value,
        [pageUuid, markdown]);
      await gm.evaluate(id => fromUuidSync(id).sheet.close().then(() => true), pageUuid);
      assert.ok(staged.pending && prior.phase === "resolved");
      assert.deepEqual(
        [prior.chaseUuid, prior.subjectUuid, prior.participantId, prior.locationId],
        [itemUuid, subjectUuid, participantId, locationId],
      );
      assert.deepEqual([prior.damageRoll, prior.damage, prior.actionCost, prior.hp], [4, 3, 3, await hp()]);
      assert.deepEqual(await track(), before);

      await gm.reload();
      await gm.waitForFunction(
        () =>
          window.game?.ready &&
          document.querySelector("#concordium-control button")?.getAttribute("aria-pressed") === "true",
      );
      for (let i = 0; i < 60; i++) {
        const { structuredContent: fresh } = await client.callTool({ name: "describe_capabilities", arguments: {} });
        if (fresh?.worldContext && fresh.world === caps.world && fresh.adapter?.id === "CoC7") {
          worldContext = fresh.worldContext;
          break;
        }
        await gm.waitForTimeout(100);
      }
      assert.notDeepEqual(worldContext, caps.worldContext);
      assert.deepEqual((await read()).obstacle.snapshot, prior);
      assert.deepEqual(await track(), before);
      await act("validateCard", "closed");
      const closed = await read(prior);
      const replay = await call("inspect_coc7_card", { worldContext, messageUuid, priorObstaclePageUuid: pageUuid });
      assert.deepEqual(replay.result.obstacle.comparison, closed.obstacle.comparison);
      const { snapshot, comparison } = closed.obstacle;
      assert.ok(!closed.pending && snapshot.phase === "closed");
      assert.equal(snapshot.currentLocationId, locationId);
      assert.equal(snapshot.remainingActions, -2);
      const native = await gm.evaluate(
        ([card, actor]) => [
          fromUuidSync(card).flags.CoC7.load.totalPlayerDamageTaken,
          fromUuidSync(actor).system.attribs.hp.value,
        ],
        [messageUuid, subjectUuid],
      );
      assert.deepEqual([snapshot.damage, snapshot.hp], native);
      assert.equal(await hp(), snapshot.hp);
      assert.equal(comparison.damageDisappeared, native[0] === 0);
      assert.equal(!!closed.warnings?.some((w) => w.includes("damage disappeared")), comparison.damageDisappeared);
      assert.equal(comparison.hpChange, native[1] - prior.hp);
      const after = await track();
      assert.equal(after.participants[0].locationId, locationId);
      assert.equal(after.participants[1].locationId, before.participants[1].locationId);
      assert.deepEqual(await read(prior), closed);
      assert.deepEqual(await track(), after);
    }),
);
