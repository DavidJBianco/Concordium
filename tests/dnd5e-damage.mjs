import assert from "node:assert/strict";
import { test } from "node:test";
import { reviewDamage } from "../dist/systems/dnd5e/damage.js";

const hp = (value, temp = 0) => ({ value, max: 12, temp });

test("distinguish damage at zero from overflow when dropping to zero", () => {
  const hit = (before, amount, pc = true) => reviewDamage(before, hp(0), amount, pc, true, true);
  assert.equal(hit(hp(6, 3), 20).zeroHP, "droppedToZero");
  assert.equal(hit(hp(6, 3), 21).zeroHP, "massiveDamage");
  assert.equal(hit(hp(0, 3), 1).zeroHP, "damageAtZero");
  assert.equal(hit(hp(0, 3), 12).zeroHP, "massiveDamage");
  assert.equal(hit(hp(0), 0).zeroHP, undefined);
  assert.equal(hit(hp(6), 10, false).zeroHP, undefined);
  assert.equal(hit(hp(6), 10).checkConcentrationEnd, true);
  assert.equal(hit(hp(6), 10).concentrationDC, undefined);
});

test("concentration uses native damage even when temporary HP absorb it", () => {
  const dc = (amount, modern = true) => reviewDamage(hp(12, 80), hp(12, 80 - amount), amount, true, true, modern).concentrationDC;
  assert.equal(dc(-2), undefined);
  assert.equal(dc(0), undefined);
  assert.equal(dc(1), 10);
  assert.equal(dc(23), 11);
  assert.equal(dc(62), 30);
  assert.equal(dc(62, false), 31);
});
