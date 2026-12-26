import assert from "node:assert/strict";
import { test } from "node:test";
import { runWorld } from "./harness.mjs";
import { dnd5e } from "./dnd5e.mjs";

test("Read-only review of actual Sage and Wizard sources, then cancelled advancement", { timeout: 100000 }, (t) =>
  runWorld(t, dnd5e, async ({ call, caps, gm }) => {
    assert.ok(caps.adapter.operations.find((op) => op.id === "dnd5e.review_character")?.readOnly);
    const find = async (pack, name, type) => {
      const rows = (await call("search_compendium", { pack: "dnd5e." + pack, query: name })).entries;
      return rows.find((r) => r.name === name && r.type === type).uuid;
    };
    const sage = await find("origins24", "Sage", "background");
    const wizard = await find("classes24", "Wizard", "class");
    const subjectUuid = (
      await call("apply_document_batch", {
        operations: [{ op: "create", type: "Actor", data: { name: "Draft", type: "character" } }],
      })
    ).results[0].document.uuid;
    const inspect = async () => (await call("inspect_actor", { subjectUuid })).extensions.dnd5e.character;
    const snapshot = () =>
      gm.evaluate(
        (id) => ({
          data: fromUuidSync(id).toObject(),
          chat: game.messages.size,
          dialogs: document.querySelectorAll(".advancement.manager").length,
        }),
        subjectUuid,
      );
    const goals = [
      { kind: "ability", key: "int", value: 18 },
      { kind: "level", value: 5 },
    ];
    const input = { subjectUuid, expectedRevision: (await inspect()).revision, goals };
    const original = await snapshot();
    const sources = [{ sourceUuid: sage }, { sourceUuid: wizard, levels: 5 }];
    const plan = async (value) =>
      (
        await call("review_character", {
          ...input,
          phase: "plan",
          proposal: { baseScores: [{ key: "int", value }], sources },
        })
      ).result;
    const incomplete = await plan(16);
    assert.equal(incomplete.checks[0].reason, "unassigned_points");
    assert.ok(incomplete.sources.flatMap((s) => s.steps).some((s) => s.handling === "automatic_grant"));
    assert.ok(incomplete.sources[1].steps.some((s) => s.type === "Subclass" && s.handling === "native_review"));
    for (const [index, s] of incomplete.sources.entries()) {
      const { advancementId } = s.steps.find((g) => g.handling === "ability_choice");
      sources[index].choices = [
        { advancementId, increases: [{ key: "int", amount: 2 }, ...(index === 0 ? [{ key: "con", amount: 1 }] : [])] },
      ];
    }
    const high = await plan(16);
    assert.equal(high.checks[0].projected, 20);
    assert.equal(high.checks[0].outcome, "predicted_difference");
    const match = await plan(14);
    assert.equal(match.checks[0].projected, 18);
    assert.equal(match.checks[0].outcome, "predicted_match");
    assert.equal(match.verified, false);
    const verify = async (revision) =>
      (
        await call("query_system", {
          operation: "dnd5e.review_character",
          revision: 1,
          input: { ...input, phase: "verify", expectedRevision: revision },
        })
      ).result;
    assert.equal((await verify(input.expectedRevision)).checks[0].outcome, "different");
    assert.deepEqual(await snapshot(), original);

    // This one explicit edit is a prerequisite for the interruption test.
    await call("configure_character", {
      subjectUuid,
      expectedRevision: input.expectedRevision,
      changes: [{ kind: "ability", key: "int", expected: (await inspect()).abilities.int.base, value: 16 }],
    });
    assert.match(await call("review_character", { ...input, phase: "plan" }, true), /changed/);
    const revision = (await inspect()).revision;
    const saved = await snapshot();
    const outcome = await call("advance_character", {
      subjectUuid,
      expectedRevision: revision,
      step: { kind: "add", sourceUuid: wizard, levels: 5 },
    });
    assert.equal(outcome.execution.status, "pending");
    await gm.waitForSelector(".advancement.manager", { timeout: 5000 });
    const open = await snapshot();
    const pending = await verify(revision);
    assert.ok(pending.advancementOpen && pending.checks.every((c) => c.reason === "advancement_open"));
    assert.deepEqual(await snapshot(), open);
    // Only the test operator cancels the manager. No native step is submitted.
    await gm.evaluate(async (uuid) => {
      const actor = fromUuidSync(uuid);
      const manager = Array.from(foundry.applications.instances.values()).find(
        (app) => app.id === "actor-" + actor.id + "-advancement",
      );
      await manager.close({ skipConfirmation: true });
    }, subjectUuid);
    await gm.waitForSelector(".advancement.manager", { state: "detached", timeout: 5000 });
    const fresh = await verify((await inspect()).revision);
    assert.equal(fresh.advancementOpen, false);
    assert.equal(fresh.checks[0].observed, 16);
    assert.equal(fresh.checks[1].observed, 0);
    assert.ok(fresh.checks.every((c) => c.outcome === "different"));
    assert.deepEqual(await snapshot(), saved);
    console.log(
      "20 vs 18, matching estimate, unresolved choice, stale sheet, pending manager and cancellation checked.",
    );
  }),
);
