import { shortbowDamage } from "./live/demo-damage.mjs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { PassThrough } from "node:stream";
import { operator } from "./live/demo-controls.mjs";

test("Only the current demo cue can advance the world, even with pasted input", async () => {
  const input = new PassThrough();
  const messages = [];
  const controls = operator(input, (...args) => messages.push(args.join(" ")));
  try {
    const target = controls.cue("target");
    input.write("fire\ntarget\nfire\n");
    await target;
    const fire = controls.cue("fire");
    input.write("damage\n");
    assert.equal(messages.at(-1), "Holding. Enter fire or quit.");
    input.write("quit\n");
    await assert.rejects(fire, controls.stopped);
    await assert.rejects(controls.cue("fire"), controls.stopped);
  } finally {
    controls.close();
  }
});

test("Closed input and idle expiry stop a held rehearsal", async () => {
  for (const end of [true, false]) {
    const input = new PassThrough();
    const controls = operator(input, () => {}, end ? 5000 : 10);
    const hold = controls.cue("fire");
    if (end) input.end();
    await assert.rejects(hold, controls.stopped);
    await assert.rejects(controls.cue("damage"), controls.stopped);
  }
});

function damage(critical, faces, total) {
  return {
    options: { isCritical: critical, type: "piercing" },
    total,
    terms: [
      { faces: 6, number: faces.length, results: faces.map((result) => ({ active: true, result })) },
      { operator: "+" },
      { number: 4 },
    ],
  };
}

test("The same total shows distinct normal and critical shortbow dice", () => {
  assert.equal(shortbowDamage(damage(false, [6], 10), false), "Damage  ·  1d6 [6] + 4 Dex = 10 piercing");
  assert.equal(shortbowDamage(damage(true, [2, 4], 10), true), "Critical  ·  2d6 [2 + 4] + 4 Dex = 10 piercing");
});

test("A missing critical die, incorrect modifier or inconsistent total stops the rehearsal", () => {
  assert.throws(() => shortbowDamage(damage(true, [6], 10), true));
  assert.throws(() => shortbowDamage(damage(false, [6], 10), true));
  const roll = damage(true, [2, 4], 10);
  roll.terms[0].results[1].active = false;
  assert.throws(() => shortbowDamage(roll, true));
  const doubled = damage(true, [2, 4], 14);
  doubled.terms[2].number = 8;
  assert.throws(() => shortbowDamage(doubled, true));
  assert.throws(() => shortbowDamage(damage(true, [2, 4], 9), true));
});
