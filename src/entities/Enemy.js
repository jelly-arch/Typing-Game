import { ENEMY_CONFIG } from "../config/EnemyConfig.js";

function assertFiniteNonNegative(value, name) {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a finite non-negative number`);
  }
}

export class Enemy {
  constructor({ id, type, ...overrides }) {
    if (typeof id !== "string" || id.trim() === "") {
      throw new TypeError("Enemy id must be a non-empty string");
    }
    const archetype = ENEMY_CONFIG[type];
    if (!archetype) throw new TypeError(`Unknown enemy type: ${type}`);

    const config = { ...archetype, ...overrides };
    assertFiniteNonNegative(config.maxHp, "maxHp");
    assertFiniteNonNegative(config.startingHp, "startingHp");
    assertFiniteNonNegative(config.maxShield, "maxShield");
    assertFiniteNonNegative(config.startingShield, "startingShield");
    assertFiniteNonNegative(config.attackDamage, "attackDamage");
    if (!Number.isFinite(config.attackInterval) || config.attackInterval <= 0) {
      throw new RangeError("attackInterval must be a finite positive number");
    }
    if (config.maxHp <= 0 || config.startingHp > config.maxHp) {
      throw new RangeError("startingHp must be between zero and maxHp");
    }
    if (config.startingShield > config.maxShield) {
      throw new RangeError("startingShield cannot exceed maxShield");
    }

    this.id = id;
    this.type = type;
    this.maxHp = config.maxHp;
    this.hp = config.startingHp;
    this.maxShield = config.maxShield;
    this.shield = config.startingShield;
    this.attackDamage = config.attackDamage;
    this.attackInterval = config.attackInterval;
    this.status = this.hp > 0 ? "ALIVE" : "DEFEATED";
  }

  get isAlive() {
    return this.status === "ALIVE" && this.hp > 0;
  }

  snapshot() {
    return Object.freeze({
      id: this.id,
      type: this.type,
      maxHp: this.maxHp,
      hp: this.hp,
      maxShield: this.maxShield,
      shield: this.shield,
      attackDamage: this.attackDamage,
      attackInterval: this.attackInterval,
      status: this.status,
    });
  }
}
