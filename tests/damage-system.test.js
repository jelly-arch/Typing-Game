import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateDamage,
  calculateEnergyGain,
  calculateShieldGain,
} from "../src/combat/DamageSystem.js";

test("damage consumes shield before health", () => {
  assert.deepEqual(calculateDamage({ hp: 100, shield: 10, amount: 16 }), {
    hp: 94, shield: 0, shieldDamage: 10, hpDamage: 6, totalApplied: 16, defeated: false,
  });
});

test("damage is capped by remaining health and marks defeat", () => {
  assert.deepEqual(calculateDamage({ hp: 5, shield: 0, amount: 12 }), {
    hp: 0, shield: 0, shieldDamage: 0, hpDamage: 5, totalApplied: 5, defeated: true,
  });
});

test("zero damage does not mutate resources", () => {
  assert.deepEqual(calculateDamage({ hp: 10, shield: 4, amount: 0 }), {
    hp: 10, shield: 4, shieldDamage: 0, hpDamage: 0, totalApplied: 0, defeated: false,
  });
});

test("shield and energy gains clamp to configured maxima", () => {
  assert.deepEqual(calculateShieldGain({ shield: 40, maxShield: 50, amount: 30 }), {
    shield: 50, gained: 10,
  });
  assert.deepEqual(calculateEnergyGain({ energy: 95, maxEnergy: 100, amount: 15 }), {
    energy: 100, gained: 5,
  });
});

test("rejects invalid numeric inputs", () => {
  assert.throws(() => calculateDamage({ hp: -1, shield: 0, amount: 1 }), RangeError);
  assert.throws(() => calculateShieldGain({ shield: 1, maxShield: 0, amount: 1 }), RangeError);
  assert.throws(() => calculateEnergyGain({ energy: 0, maxEnergy: 1, amount: Infinity }), RangeError);
});
