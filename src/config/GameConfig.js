export const PLAYER_CONFIG = Object.freeze({
  maxHp: 100,
  startingHp: 100,
  maxShield: 50,
  startingShield: 0,
  maxEnergy: 100,
  startingEnergy: 0,
  baseAttackDamage: 20,
  hackDamage: 15,
  shieldGain: 30,
});

export const RHYTHM_CONFIG = Object.freeze({
  PERFECT: Object.freeze({ multiplier: 1.5, energy: 15 }),
  GOOD: Object.freeze({ multiplier: 1, energy: 10 }),
  OFFBEAT: Object.freeze({ multiplier: 0.8, energy: 5 }),
});

export const COMBAT_CONFIG = Object.freeze({
  scorePerCommand: 100,
  comboScoreBonus: 4,
});
