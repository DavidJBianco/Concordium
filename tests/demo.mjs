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
