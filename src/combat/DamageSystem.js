function assertNonNegativeFinite(value, name) {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a finite non-negative number`);
  }
}

export function calculateDamage({ hp, shield, amount }) {
  assertNonNegativeFinite(hp, "hp");
  assertNonNegativeFinite(shield, "shield");
  assertNonNegativeFinite(amount, "amount");

  const shieldDamage = Math.min(shield, amount);
  const remaining = amount - shieldDamage;
  const hpDamage = Math.min(hp, remaining);

  return Object.freeze({
    hp: hp - hpDamage,
    shield: shield - shieldDamage,
    shieldDamage,
    hpDamage,
    totalApplied: shieldDamage + hpDamage,
    defeated: hp - hpDamage <= 0,
  });
}

export function calculateShieldGain({ shield, maxShield, amount }) {
  assertNonNegativeFinite(shield, "shield");
  assertNonNegativeFinite(maxShield, "maxShield");
  assertNonNegativeFinite(amount, "amount");
  if (shield > maxShield) throw new RangeError("shield cannot exceed maxShield");

  const gained = Math.min(amount, maxShield - shield);
  return Object.freeze({ shield: shield + gained, gained });
}

export function calculateEnergyGain({ energy, maxEnergy, amount }) {
  assertNonNegativeFinite(energy, "energy");
  assertNonNegativeFinite(maxEnergy, "maxEnergy");
  assertNonNegativeFinite(amount, "amount");
  if (energy > maxEnergy) throw new RangeError("energy cannot exceed maxEnergy");

  const gained = Math.min(amount, maxEnergy - energy);
  return Object.freeze({ energy: energy + gained, gained });
}
