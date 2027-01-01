import assert from "node:assert/strict";
import { test } from "node:test";
import { offlineRoll } from "../dist/server/offline-dice.js";
import { context } from "./helpers/adapter.mjs";
import { connectGM, startNative } from "./helpers/native.mjs";

function roll(formula) {
  const result = offlineRoll(formula, 1, "watch");
  assert.ok(!result.isError, result.content[0].text);
  return result.structuredContent.rolls[0];
}

test("offline arithmetic, kept dice and pools apply modifiers from left to right", () => {
  assert.equal(roll(" -(d1 + 2) * 3 + 18 / 2 / 3 + 0.5 ").total, -5.5);
  assert.equal(roll("2d20kh1 + 5").total, 12);
  assert.deepEqual(roll("2d20kl").terms[0].results,
    [{ value: 1, active: true }, { value: 7, active: false }]);
  assert.equal(roll("4d6dl").total, 17);
  assert.equal(roll("4D6dh1").total, 16);
  assert.equal(roll("{1d1+1, 4, 8, (1+2)*2}kh2").total, 14);
  assert.equal(roll("{1, 1, 3, 5}dl1cs>=3").total, 2);
  assert.equal(roll("{1, 1, 3, 5}cf<3").total, 2);
  assert.equal(roll("{1, 1, 3, 5}cs3").total, 1);
  assert.equal(roll("{1, {2,3}k, 5}d").total, 8);
  assert.equal(roll("3d1dl3").total, 0);
});

test("rerolls discard prior values and explosions keep them, once or recursively", () => {
  assert.equal(roll("1d2r1").total, 1);
  assert.equal(roll("1d2rr<=1").total, 2);
  assert.equal(roll("1d2xo=1").total, 2);
  assert.equal(roll("1d2x1").total, 4);
  const { terms, total } = roll("6d6rr1x6cs>=5");
  assert.equal(total, 5);
  const results = terms[0].results;
  assert.deepEqual(results.map(d => d.value), [5,5,6,6,5,1,1,4,4,4]);
  assert.equal(results.filter(d => d.rerolled && !d.active).length, 2);
  assert.equal(results.filter(d => d.exploded && d.active).length, 2);
  assert.equal(results.filter(d => d.count === 1).length, 5);
});

test("reject the entire invalid formula before drawing and bound extra rolls", () => {
  for (const [formula, code] of [
    ["2d20kh1 +", "syntax"], ["d", "syntax"], ["(1d8", "syntax"], ["1d6 cs>=4", "unsupported"],
    ["d20 + {1,}", "syntax"], ["d6cs>=", "syntax"], ["d6min2", "unsupported"],
    ["1d6[fire]", "unsupported"], ["2d6cs>3kh", "unsupported"], ["{1,2}x2", "unsupported"],
    ["d1 + @abilities.str.mod", "unsupported"], ["d6rr>=1", "limit"], ["d1x", "limit"],
    ["1001d6", "limit"], ["0d6", "limit"], ["1d0", "limit"], ["d1000001", "limit"]
  ]) {
    const { isError, structuredContent, content } = offlineRoll(formula);
    assert.ok(isError, formula);
    assert.equal(structuredContent.code, code, formula);
    assert.equal(structuredContent.drawn, 0);
    assert.ok(structuredContent.position >= 1);
    assert.match(content[0].text, /No dice were rolled/);
    assert.ok(!("rolls" in structuredContent));
  }
  assert.equal(offlineRoll("11d6", 100).structuredContent.drawn, 0);
  for (const [formula, drawn] of [["1000d1xo1", 1000], ["1d20 / (1-1)", 1]]) {
    const result = offlineRoll(formula);
    assert.equal(result.isError, true);
    assert.equal(result.structuredContent.drawn, drawn);
    assert.match(result.content[0].text, /No totals returned/);
    assert.ok(!("rolls" in result.structuredContent));
  }
});

for (const transport of ["stdio", "/mcp"]) {
  test("roll_dice uses only the selected engine over " + transport, { timeout: 30000 }, async t => {
    const { address, connect } = await startNative(t);
    const client = await connect("offline-roll", transport);
    const dice = args => client.callTool({ name: "roll_dice", arguments: { formula: "2d20kh + 5", ...args } });
    const offline = { engine: "offline", repeat: 3 };
    const schema = (await client.listTools()).tools.find(tool => tool.name === "roll_dice").inputSchema;
    assert.deepEqual(schema.properties.engine.enum, ["foundry", "offline"]);
    assert.equal((await dice({})).structuredContent.status, "not_started");
    const a = (await dice(offline)).structuredContent;
    assert.equal(a.engine, "offline");
    assert.equal(a.rolls.length, 3);
    assert.notEqual((await dice(offline)).structuredContent.seed, a.seed);
    for (const entry of a.rolls) {
      const values = entry.terms[0].results.map(r => r.value);
      assert.equal(values.length, 2);
      assert.ok(values.every(n => n >= 1 && n <= 20));
      assert.equal(entry.total, Math.max(...values) + 5);
    }
    const malformed = await dice({ ...offline, formula: "2d20kh1 +" });
    assert.equal(malformed.isError, true);
    assert.match(malformed.content[0].text, /end of the formula.*after “\+”.*No dice were rolled/);
    const gm = await connectGM(address);
    t.after(() => gm.terminate());
    const worldContext = await context(client, gm);
    const commands = [];
    gm.on("message", raw => {
      const { id, ...command } = JSON.parse(raw);
      commands.push(command);
      gm.send(JSON.stringify({ id, result: { data: { rolls: [{ formula: command.formula, total: 17 }] } } }));
    });
    assert.deepEqual((await dice({ ...offline, seed: a.seed })).structuredContent, a);
    for (const input of [
      { ...offline, audience: {kind:"public"} }, { ...offline, operationId: crypto.randomUUID() },
      { ...offline, repeat: 101 }, { ...offline, repeat: 0 }, { ...offline, seed: "" },
      { engine: "foundry", repeat: 2 }, { seed: "local" }, { engine: "typo" }
    ]) assert.ok((await dice({ ...input, worldContext })).isError);
    assert.equal((await dice({ engine: "foundry", worldContext: "stale" })).structuredContent.status, "not_started");
    assert.deepEqual(commands, []);
    for (const engine of [undefined, "foundry"]) {
      const live = await dice({ engine, worldContext });
      assert.equal(live.structuredContent.rolls[0].total, 17);
      assert.deepEqual(commands.shift(), { action: "roll_dice", formula: "2d20kh + 5" });
    }
  });
}
