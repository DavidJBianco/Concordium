import assert from "node:assert/strict";

// Only this Watchtower fixture has a plain shortbow and a fixed +4 Dexterity modifier.
export function shortbowDamage(roll, critical) {
  assert.equal(typeof critical, "boolean");
  assert.equal(roll.options.isCritical, critical);
  assert.equal(roll.options.type, "piercing");
  assert.equal(roll.terms.length, 3);
  const [die, op, modifier] = roll.terms;
  const count = critical ? 2 : 1;
  assert.equal(die.faces, 6);
  assert.equal(die.number, count, "Unexpected number of shortbow damage dice");
  const faces = die.results.filter((r) => r.active && !r.discarded).map((r) => r.result);
  assert.equal(faces.length, count, "Missing active shortbow damage die");
  assert.ok(faces.every((n) => Number.isInteger(n) && n >= 1 && n <= 6));
  assert.equal(op.operator, "+");
  assert.equal(modifier.number, 4);
  assert.equal(
    faces.reduce((sum, n) => sum + n, modifier.number),
    roll.total,
  );
  return (
    (critical ? "Critical" : "Damage") +
    "  ·  " +
    count +
    "d6 [" +
    faces.join(" + ") +
    "] + " +
    modifier.number +
    " Dex = " +
    roll.total +
    " piercing"
  );
}
