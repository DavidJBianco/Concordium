import { shortbowDamage } from "./demo-damage.mjs";
import assert from "node:assert/strict";
import { dnd5e, watchtowerActors, nativeHP } from "./dnd5e.mjs";
import { runWorld } from "./harness.mjs";
import { displays, operator } from "./demo-controls.mjs";

const rehearse = process.argv.includes("--rehearse");
const controls = rehearse ? null : operator(process.stdin);
const cue = async (action) => controls?.cue(action);

async function setup(gm, player, call) {
  // A first-run tour can appear after the scene loads and intercept sidebar clicks.
  for (const page of [gm, player]) {
    await page.addLocatorHandler(page.locator(".tour-overlay"), async () => {
      await page.evaluate(() => foundry.nue.Tour.activeTour?.exit());
    });
  }
  await gm.evaluate(() => document.querySelector("#concordium-help")?.close());
  const profile = player.locator(".application").filter({ hasText: "Save Player Configuration" });
  if (await profile.isVisible()) await profile.locator('[data-action="close"]').click({ timeout: 4000 });
  const seed = await watchtowerActors(gm);
  const sceneUuid = seed.scene;
  await call("switch_scene", { operation: "activate", sceneUuid });
  for (const page of [gm, player])
    await page.waitForFunction((id) => canvas.ready && canvas.scene.uuid === id, sceneUuid);
  for (const [name, itemUuid] of seed.items) {
    if (name !== "Shortbow" && !name.startsWith("Arrow")) continue;
    await call("give_actor_item", {
      actorUuid: seed.hero,
      itemUuid,
      overrides: name === "Shortbow" ? { equipped: true } : { quantity: 12 },
    });
  }
  const { placements } = await call("stage_encounter", {
    sceneUuid,
    key: "watchtower",
    name: "At the gate",
    placements: [
      { actorUuid: seed.hero, name: "Courier", x: 600, y: 600, actorLink: true },
      { actorUuid: seed.sentry, name: "Gate sentry", x: 1000, y: 600, actorLink: false },
    ],
  });
  const [hero, gate] = placements.map((p) => p.tokenUuid);
  await gm.evaluate(
    async ([hero, gate]) => {
      if (game.paused) await game.togglePause(false, true);
      await canvas.scene.updateEmbeddedDocuments(
        "Token",
        [hero, gate].map((uuid, i) => ({
          _id: fromUuidSync(uuid).id,
          displayBars: CONST.TOKEN_DISPLAY_MODES.OWNER,
          "bar1.attribute": "attributes.hp",
          displayName: CONST.TOKEN_DISPLAY_MODES.ALWAYS,
          "texture.src": "icons/svg/" + (i ? "shield" : "wingfoot") + ".svg",
          "texture.tint": i ? "#ff9372" : "#7adfff",
        })),
      );
    },
    [hero, gate],
  );
  for (const page of [gm, player]) {
    await page.waitForFunction((ids) => ids.every((id) => fromUuidSync(id)?.object?.visible), [hero, gate]);
    await page
      .locator('button[data-tab="chat"], [data-tab="chat"][role="tab"], #sidebar-tabs [data-tab="chat"]')
      .first()
      .click({ timeout: 4000 });
    await page.evaluate(() => canvas.pan({ x: 950, y: 650, scale: 1.45 }));
    await page
      .locator(".application.windowed:visible,dialog[open]")
      .first()
      .waitFor({ state: "hidden", timeout: 4000 });
  }
  await gm.bringToFront();
  await Promise.all(
    [gm, player].map((page) =>
      page.waitForFunction(
        () => !document.querySelector("dialog[open],.application.windowed, .tour-overlay, #notifications .notification"),
        undefined,
        { timeout: 10000 },
      ),
    ),
  );
  return { hero, gate, sceneUuid, base: seed.sentry };
}

async function caption(pages, text) {
  console.log(text);
  for (const page of pages)
    await page.evaluate((text) => {
      let label = document.querySelector("#watchtower-caption");
      if (!label) {
        label = document.createElement("div");
        label.id = "watchtower-caption";
        label.style.cssText =
          "position:fixed;top:22%;left:calc(50% - 145px);transform:translateX(-50%);max-width:55%;padding:12px 22px;border:1px solid #b4a17c;border-radius:6px;background:#141820ee;color:#fff;font:500 20px/1.4 system-ui;text-align:center;pointer-events:none;z-index:100";
        document.body.append(label);
      }
      label.textContent = (game.user.isGM ? "GM" : "Player") + "  ·  " + text;
    }, text);
}

async function publicCard(player, id) {
  await player.waitForFunction((id) => fromUuidSync(id)?.isContentVisible === true, id, { timeout: 6000 });
}

async function exchange({ gm, player, call: request, caps }, reset) {
  assert.ok(caps.actions.includes("use_activity") && caps.bridgeFeatures.includes("linked_damage"));
  const call = async (name, args) => {
    const response = await request(name, args);
    if (!response.execution) return response;
    assert.equal(response.delivery, "confirmed");
    assert.equal(response.execution.status, name === "use_activity" ? "pending" : "complete");
    if (name === "use_activity") {
      const [step] = response.execution.pendingSteps;
      assert.equal(step.id, "review_damage");
      assert.equal(step.sourceUuid, response.result.messageUuid);
    }
    return response.result;
  };
  const { hero, gate, sceneUuid, base } = await setup(gm, player, call);
  const hp = () => nativeHP(gm, [gate, base, hero]);
  const initial = [
    [12, 3],
    [12, 3],
    [12, 3],
  ];
  const inventory = async () => (await call("inspect_actor", { subjectUuid: hero })).inventory;
  const bow = (await inventory()).find((item) => item.name === "Shortbow");
  const ammunitionId = bow.extensions.dnd5e.ammunition[0].value;
  const arrows = async () =>
    (await inventory()).find((i) => i.uuid.endsWith("." + ammunitionId)).extensions.dnd5e.quantity;
  assert.equal(await arrows(), 12);
  assert.deepEqual(await hp(), initial);
  const say = (text) => caption([gm, player], text);
  await say(reset ? "Reset complete  ·  12 arrows" : "The Broken Watchtower  ·  At the gate");
  console.log("Gate 12 HP + 3 temporary. Courier has 12 arrows.");
  if (reset) return cue("finish");

  await cue("target");
  await call("set_token_selection", { kind: "targeted", sceneUuid, tokenUuids: [gate] });
  const checkTarget = async () =>
    assert.deepEqual(
      (await call("inspect_token_selection", {})).targeted.map((t) => t.uuid),
      [gate],
    );
  await checkTarget();
  await say("The courier takes aim at the gate sentry.");
  await cue("fire");
  await checkTarget();
  const fire = {
    subjectUuid: hero,
    itemUuid: bow.uuid,
    activityId: bow.extensions.dnd5e.activities[0].id,
    targetUuids: [gate],
    attackMode: "twoHanded",
    ammunitionId,
    audience: "public",
  };
  assert.equal(
    (await call("query_system", { operation: "dnd5e.use_activity", revision: 1, input: fire, eligibility: true }))
      .eligible,
    true,
  );
  const shot = await call("use_activity", fire);
  assert.equal(shot.attack, "rolled");
  assert.equal(shot.attackRolls.length, 1);
  const [roll] = shot.attackRolls;
  const [target] = roll.targets;
  assert.equal(roll.targets.length, 1);
  assert.equal(target.tokenUuid, gate);
  assert.ok(Number.isInteger(roll.d20) && Number.isFinite(roll.total));
  const actual = await gm.evaluate((id) => {
    const card = fromUuidSync(id).getAssociatedRolls("attack").at(-1);
    return [card.uuid, card.rolls[0].total, card.system.evaluatedTargets.map((t) => [t.token, t.isMiss])];
  }, shot.messageUuid);
  assert.deepEqual(actual, [roll.messageUuid, roll.total, [[gate, !target.hit]]]);
  await publicCard(player, shot.messageUuid);
  await publicCard(player, roll.messageUuid);
  assert.equal(await arrows(), 11);
  assert.deepEqual(await hp(), initial);
  const result = target.hit ? (roll.critical ? "Critical hit" : "Hit") : "Miss";
  console.log("GM target AC", target.ac);
  await say(result + "  ·  d20 " + roll.d20 + "  ·  Total " + roll.total + "  ·  11 arrows left");
  if (process.env.DEMO_CHECK_VIEWS && rehearse) await gm.waitForTimeout(600);
  if (process.env.DEMO_CHECK_VIEWS && rehearse)
    for (const [name, page] of [
      ["gm", gm],
      ["player", player],
    ])
      await page.screenshot({ path: "dist/b7-" + name + ".png", scale: "css" });
  let amount = 0,
    breakdown;
  if (target.hit) {
    await cue("damage");
    // Native GM action, distinct from the MCP attack and damage application.
    const damage = await gm.evaluate(
      async ([usageId, attackId, gate]) => {
        const usage = fromUuidSync(usageId),
          last = usage.getAssociatedRolls("attack").at(-1);
        const [target] = last.system.evaluatedTargets;
        if (last.uuid !== attackId || target.token !== gate || target.isMiss) throw Error("Attack changed");
        const { ability, ammunitionItem: ammunition, mode: attackMode } = last.system;
        const rolls = await usage
          .getAssociatedActivity()
          .rollDamage(
            { ability, ammunition, attackMode, isCritical: last.rolls[0].isCritical },
            { configure: false },
            { rollMode: "public", data: { system: { origin: usage.id } } },
          );
        const card = usage.getAssociatedRolls("damage").at(-1);
        return {
          id: card.uuid,
          targets: card.system.targets.map((t) => t.token),
          totals: rolls.map((r) => r.total),
          cardRolls: card.rolls.map((r) => r.toJSON()),
        };
      },
      [shot.messageUuid, roll.messageUuid, gate],
    );
    assert.deepEqual(damage.targets, [gate]);
    assert.deepEqual(
      damage.totals,
      damage.cardRolls.map((r) => r.total),
    );
    assert.equal(damage.totals.length, 1);
    [amount] = damage.totals;
    assert.ok(Number.isInteger(amount) && amount >= 0);
    await publicCard(player, damage.id);
    assert.deepEqual(await hp(), initial);
    breakdown = shortbowDamage(damage.cardRolls[0], roll.critical);
    await say(breakdown + "  ·  Health unchanged");
    if (amount > 0) {
      await cue("apply");
      await checkTarget();
      assert.deepEqual(await hp(), initial);
      const applied = await call("apply_actor_damage", { subjectUuid: gate, amount, type: "piercing" });
      assert.equal(applied.evidence, "changed");
    }
  }
  const final = await hp();
  assert.deepEqual(final, [[Math.max(0, 12 - Math.max(0, amount - 3)), Math.max(0, 3 - amount)], ...initial.slice(1)]);
  console.log("Gate HP and temporary HP", final[0], "Base and courier unchanged.");
  if (amount) {
    await caption([player], breakdown + "  ·  Applied to gate sentry");
    await caption([gm], breakdown + "  ·  Gate sentry  ·  " + final[0][0] + " HP  ·  " + final[0][1] + " temporary HP");
  }
  await cue("reset");
}

async function run(reset) {
  const stack = new AsyncDisposableStack();
  try {
    await runWorld(
      { after: (fn) => stack.defer(fn) },
      dnd5e,
      (session) => exchange(session, reset),
      rehearse ? {} : { positionWindow: displays() },
    );
  } finally {
    await stack.disposeAsync();
  }
}
const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
if (controls) for (const signal of signals) process.on(signal, controls.close);
try {
  await run(false);
  await run(true);
  console.log("Fresh world verified and closed.");
} catch (error) {
  if (error !== controls?.stopped) throw error;
  console.log("Stopped and cleaned up.");
} finally {
  controls?.close();
  if (controls) for (const signal of signals) process.off(signal, controls.close);
}
