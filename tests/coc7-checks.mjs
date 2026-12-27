import { test } from "node:test";
import assert from "node:assert/strict";
import { adapter, inspect } from "../dist/systems/CoC7/adapter.js";
import { contract, attributeInput, pulpSettings } from "../dist/systems/CoC7/contract.js";

const schema = contract.operations.find((op) => op.tool === "inspect_coc7_card").output;

function fixture(t, state, rows) {
  const original = globalThis.game;
  t.after(() => {
    if (original === undefined) delete globalThis.game;
    else globalThis.game = original;
  });
  const message = {
    id: "test",
    uuid: "ChatMessage.test",
    whisper: ["keeper"],
    blind: false,
    flags: { CoC7: { load: state } },
  };
  globalThis.game = {
    messages: { contents: [message], get: (id) => (id === message.id ? message : undefined) },
    CoC7: {
      messageResults() {
        assert.ok(rows);
        return rows;
      },
    },
  };
  return async () => schema.parse(await inspect(message.uuid));
}

test("CoC7 ordinary attributes exclude consequence and derived fields", () => {
  const request = {
    subjectUuid: "Actor.A",
    expectedValue: 50,
    mode: "prompt",
    difficulty: "regular",
    poolModifier: 0,
    audience: "public",
  };
  for (const attribute of ["edu", "int", "lck", "str", "dex", "app", "con", "siz", "pow"])
    assert.ok(attributeInput.safeParse({ ...request, attribute }).success);
  for (const attribute of ["san", "hp", "mp", "luck", "mov", "__proto__"])
    assert.equal(attributeInput.safeParse({ ...request, attribute }).success, false);
});

test("CoC7 combined checks require one owner and one total across distinct thresholds", async (t) => {
  const rolls = [
    { key: "a", difficulty: 1, threshold: 60 },
    { key: "b", difficulty: 2, threshold: 45 },
  ];
  const state = { as: "CoC7ChatCombinedMessage", combinedType: "all", actorRolls: { "Actor/A": { rolls } } };
  const rows = rolls.map((r, i) => ({ ...r, actorUuid: "Actor.A", isRolled: true, total: 51, isSuccess: i === 0 }));
  const read = fixture(t, state, rows);
  const both = await read();
  assert.deepEqual(
    both.participants.map((r) => r.difficulty),
    ["regular", "hard"],
  );
  assert.equal(both.combined.passed, false);
  state.combinedType = "any";
  const either = await read();
  assert.equal(either.combined.passed, true);
  assert.notEqual(either.revision, both.revision);
  state.combinedType = "";
  assert.equal((await read()).combined.passed, null);
  rows[1].total = 27;
  await assert.rejects(read(), /unconfirmed/);
  rows[1].total = 51;
  rows[1].actorUuid = "Actor.B";
  await assert.rejects(read(), /unconfirmed/);
});

test("CoC7 fixed losses have no percentile and a closed bout can require Keeper review", async (t) => {
  const state = {
    as: "CoC7SanCheckCard",
    actorUuid: "Actor.A",
    skipSanRoll: true,
    sanRolled: true,
    sanLossRolled: true,
    sanLossApplied: false,
    involuntaryActionPerformed: true,
    sanLossFinal: 1,
    cardOpen: true,
  };
  const read = fixture(t, state);
  const pending = await read();
  assert.equal(pending.sanity.next, "apply_loss");
  assert.equal(pending.participants[0].total, null);
  assert.equal(pending.participants[0].rolled, false);
  Object.assign(state, {
    cardOpen: false,
    sanLossApplied: true,
    hasInsanity: true,
    indefinitelyInsane: true,
    boutOfMadnessResolved: true,
    boutOfMadnessOver: true,
    boutSummary: true,
    boutDuration: 3,
    cthulhuMythosAwarded: false,
  });
  const review = await read();
  assert.equal(review.pending, true);
  assert.ok(review.sanity.reviewMythos);
  assert.deepEqual(review.sanity.bout, { mode: "summary", duration: 3, over: true });
  state.cthulhuMythosAwarded = true;
  assert.equal((await read()).pending, false);
  state.diceSanPool = { rolledDice: [{ rolled: true }] };
  await assert.rejects(read(), /Review this Sanity card/);
});

test("CoC7 distinguishes a mixed Pulp profile from both presets", () => {
  const options = { worldEra: "standard", initiativeRule: "basic", opposedRollTieBreaker: true };
  const original = globalThis.game;
  try {
    globalThis.game = { settings: { get: (_, name) => options[name] ?? false } };
    const label = () => contract.profileLabel(adapter.profile());
    assert.equal(label(), "CoC7 · standard · standard");
    options.pulpRuleDoubleMaxHealth = true;
    assert.equal(label(), "CoC7 · mixed Pulp · standard");
    const profile = adapter.profile();
    assert.deepEqual(profile.pulpRulesEnabled, ["pulpRuleDoubleMaxHealth"]);
    assert.equal(profile.initiativeRule, "basic");
    assert.equal(profile.opposedRollTieBreaker, true);
    options.pulpRules = true;
    assert.equal(label(), "CoC7 · mixed Pulp · standard");
    for (const key of pulpSettings) options[key] = true;
    assert.equal(label(), "CoC7 · Pulp · standard");
  } finally {
    if (original === undefined) delete globalThis.game;
    else globalThis.game = original;
  }
});

test("CoC7 resolves a false opposed skill key against the exact characteristic participant", async (t) => {
  const actorRolls = {
    "Actor/A": { type: "characteristic", key: "pow", tags: ["POW"] },
    "Actor/B": { type: "attribute", key: "lck", tags: ["Luck"] },
  };
  const rows = ["Actor.B", "Actor.A"].map((actorUuid) => ({ actorUuid, key: false, isRolled: false }));
  const read = fixture(t, { as: "CoC7ChatOpposedMessage", actorRolls }, rows);
  const card = await read();
  assert.deepEqual(
    card.participants.map((p) => p.key),
    ["lck", "pow"],
  );
  assert.equal(card.pending, true);
  actorRolls["Actor/A"].key = "hp";
  await assert.rejects(read(), /opposed participant/);
});

test("CoC7 flags localized bonus disagreement and ignores difficulty labels", async (t) => {
  const tags = ["Listen", "1 ventaja", "Regular difficulty"];
  const row = { actorUuid: "Actor.A", key: "Actor.A.Item.a", isRolled: false, poolModifier: 0 };
  const read = fixture(t, { as: "CoC7ChatOpposedMessage", actorRolls: { "Actor/A": { tags } } }, [row]);
  game.i18n = { localize: (k) => (k.endsWith("Bonus") ? "ventaja" : "penalización") };
  assert.match((await read()).warnings[0], /Actor.A.*modifier/);
  row.poolModifier = 1;
  assert.equal((await read()).warnings, undefined);
  tags[1] = "2 penalización";
  assert.match((await read()).warnings[0], /modifier/);
});

test("CoC7 still reports a provisional sheet profile with missing settings", (t) => {
  fixture(t, {}, []);
  game.settings = {
    get: (_, key) => {
      if (key === "worldEra") return "untrusted era name";
      throw Error("Setting unavailable");
    },
  };
  const profile = adapter.profile();
  assert.equal(profile.initiativeRule, null);
  assert.equal(profile.pulpRulesUnknown.length, pulpSettings.length);
  assert.equal(contract.profileLabel(profile), "CoC7 · Pulp unknown · other era");
});

test("CoC7 refuses to confirm an immediate Keeper roll as a player prompt", async (t) => {
  const state = {
    as: "CoC7Check",
    type: "characteristic",
    actorUuid: "Actor.A",
    key: "edu",
    isStandby: false,
    dicePool: { difficulty: 1 },
  };
  const row = { actorUuid: "Actor.A", key: "edu", isRolled: true, isSuccess: true, threshold: 55, total: 25 };
  fixture(t, state, [row]);
  const message = game.messages.contents.pop();
  message.author = { id: "gm" };
  message.whisper = [];
  const actor = {
    uuid: "Actor.A",
    documentName: "Actor",
    hasPlayerOwner: true,
    system: { characteristics: { edu: { value: 55 } } },
    characteristicCheck() {
      game.messages.contents.push(message);
    },
  };
  game.user = { id: "gm" };
  game.collections = new Map([["Actor", new Map([["A", actor]])]]);
  game.settings = { get: (scope, key) => (scope === "core" ? "public" : key === "stanbyGMRolls") };
  const op = contract.operations.find((o) => o.tool === "check_coc7_attribute");
  await assert.rejects(
    adapter.run(
      op,
      {
        subjectUuid: actor.uuid,
        attribute: "edu",
        expectedValue: 55,
        mode: "prompt",
        audience: "public",
        difficulty: "regular",
        poolModifier: 0,
      },
      () => true,
    ),
    /Unconfirmed check/,
  );
  assert.equal(game.messages.contents.length, 1);
});

test("CoC7 refuses a card whose audience changes while reading the native result", async (t) => {
  const read = fixture(t, { as: "CoC7Check", actorUuid: "Actor.A" }, []);
  game.CoC7.messageResults = async (m) => {
    m.whisper.length = 0;
    return [{ actorUuid: "Actor.A", isRolled: false }];
  };
  await assert.rejects(read(), /Card changed/);
});

test("Chase card discovery includes the requested token without its linked sibling", (t) => {
  fixture(t, { as: "CoC7ChatChaseObstacle", actorUuid: "Scene.A.Token.First" }, []);
  const actor = { uuid: "Actor.A", system: { attribs: {} } };
  assert.equal(adapter.actor("Scene.A.Token.First", actor).recentCards.length, 1);
  assert.deepEqual(adapter.actor("Scene.A.Token.Second", actor).recentCards, []);
});
