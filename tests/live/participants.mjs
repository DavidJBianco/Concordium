import assert from "node:assert/strict";

// Local scenario policy only. Never delete a synthetic actor's backing token.
export async function exitEncounter({ gm, player, call }, combatUuid, tokenUuid) {
  const inspect = () => call("inspect_encounter", { combatUuid });
  const before = await inspect();
  const members = before.roster.filter((r) => r.tokenUuid === tokenUuid);
  assert.ok(before.started && before.active && members.length === 1 && before.roster.length > 1);
  const participant = members[0].uuid;
  const effectState = (actorUuid) =>
    gm.evaluate(
      (id) =>
        fromUuidSync(id)
          .effects.map((e) => ({
            uuid: e.uuid,
            disabled: e.disabled,
            start: e.start?.time,
            value: e.duration?.value,
            units: e.duration?.units,
          }))
          .sort((a, b) => a.uuid.localeCompare(b.uuid)),
      actorUuid,
    );
  const snapshot = await gm.evaluate(
    ({ id, combatUuid, participant }) => {
      const t = fromUuidSync(id);
      if (
        !t?.actor ||
        t.parent !== canvas.scene ||
        game.combat?.uuid !== combatUuid ||
        t.combatant?.uuid !== participant
      )
        throw Error("Check departing token");
      return { linked: t.actorLink, actor: t.actor.uuid };
    },
    { id: tokenUuid, combatUuid, participant },
  );
  const effects = await effectState(snapshot.actor);
  // Advance once before removing the current member. An exit by reaction must not advance.
  if (before.current === participant) await call("invoke_action", { name: "combat.next_turn", combatUuid });
  const pending = await inspect();
  assert.ok(pending.current && pending.current !== participant);
  if (before.current !== participant) assert.equal(pending.current, before.current);
  assert.equal(pending.roster.find((r) => r.uuid === participant)?.tokenUuid, tokenUuid);
  const operations = [
    { op: "delete", uuid: participant },
    snapshot.linked ? { op: "delete", uuid: tokenUuid } : { op: "update", uuid: tokenUuid, data: { hidden: true } },
  ];
  await call("apply_document_batch", { operations });
  const after = await inspect();
  assert.equal(after.current, pending.current);
  assert.equal(after.round, pending.round);
  assert.ok(!after.roster.some((r) => r.tokenUuid === tokenUuid));
  for (const page of [gm, player]) {
    await page.waitForFunction(
      ({ tokenUuid, linked, current }) => {
        const token = fromUuidSync(tokenUuid, { strict: false });
        return game.combat?.combatant?.uuid === current && (linked ? !token : token?.hidden);
      },
      { tokenUuid, linked: snapshot.linked, current: after.current },
      { timeout: 5000 },
    );
    if (!snapshot.linked && page === gm) {
      // Foundry still shows hidden tokens to the GM. Suppress the ghost on this recording canvas.
      await gm.evaluate((id) => {
        const hide = () => {
          const token = fromUuidSync(id, { strict: false });
          if (!token?.hidden || !token.object) return;
          token.object.renderable = false;
          if (token.object.mesh) token.object.mesh.renderable = false;
        };
        hide();
        Hooks.on("canvasReady", hide);
      }, tokenUuid);
    }
  }
  assert.deepEqual(await effectState(snapshot.actor), effects, "Review effects and durations after exit");
  return after;
}

// Reconcile an existing entry before rolling. This does not advance or reroll the others.
export async function joinEncounter(call, combatUuid, tokenUuid) {
  const inspect = () => call("inspect_encounter", { combatUuid });
  const before = await inspect();
  assert.ok(before.active && before.started && tokenUuid.startsWith(before.sceneUuid + ".Token."));
  const match = (state) => state.roster.filter((c) => c.tokenUuid === tokenUuid);
  if (!match(before).length) {
    const { actorId, hidden } = (await call("read_document", { uuid: tokenUuid, fields: ["actorId", "hidden"] }))
      .fields;
    assert.ok(actorId && !hidden);
    await call("apply_document_batch", {
      operations: [
        {
          op: "create",
          type: "Combatant",
          parentUuid: combatUuid,
          data: {
            sceneId: before.sceneUuid.split(".")[1],
            tokenId: tokenUuid.split(".").at(-1),
            actorId,
            hidden: false,
          },
        },
      ],
    });
  }
  const rows = match(await inspect());
  assert.equal(rows.length, 1);
  if (rows[0].initiative === null)
    await call("invoke_action", {
      name: "combat.roll_initiative",
      combatUuid,
      combatantIds: [rows[0].uuid.split(".").at(-1)],
    });
  const after = await inspect();
  assert.equal(after.current, before.current);
  assert.ok(Number.isFinite(match(after)[0].initiative));
  return match(after)[0];
}
