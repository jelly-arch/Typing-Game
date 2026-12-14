export const ENEMY_CONFIG = Object.freeze({
  SCOUT: Object.freeze({
    maxHp: 30,
    startingHp: 30,
    maxShield: 0,
    startingShield: 0,
    attackDamage: 8,
    attackInterval: 4,
  }),
  TANK: Object.freeze({
    maxHp: 100,
    startingHp: 100,
    maxShield: 0,
    startingShield: 0,
    attackDamage: 15,
    attackInterval: 6,
  }),
  GUARDIAN: Object.freeze({
    maxHp: 60,
    startingHp: 60,
    maxShield: 40,
    startingShield: 40,
    attackDamage: 10,
    attackInterval: 5,
  }),
});
