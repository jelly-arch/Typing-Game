import { ENEMY_CONFIG } from "../config/EnemyConfig.js";

export class Enemy {
  constructor({ id, type, ...overrides }) {
    if (typeof id !== "string" || id.trim() === "") {
      throw new TypeError("Enemy id must be a non-empty string");
    }
    const archetype = ENEMY_CONFIG[type];
    if (!archetype) throw new TypeError(`Unknown enemy type: ${type}`);

    const config = { ...archetype, ...overrides };
    this.id = id;
    this.type = type;
    this.maxHp = config.maxHp;
    this.hp = config.startingHp;
    this.maxShield = config.maxShield;
    this.shield = config.startingShield;
    this.attackDamage = config.attackDamage;
    this.attackInterval = config.attackInterval;
    this.status = "ALIVE";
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
