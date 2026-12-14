import { PLAYER_CONFIG } from "../config/GameConfig.js";

export class Player {
  constructor(overrides = {}) {
    const config = { ...PLAYER_CONFIG, ...overrides };
    this.maxHp = config.maxHp;
    this.hp = config.startingHp;
    this.maxShield = config.maxShield;
    this.shield = config.startingShield;
    this.maxEnergy = config.maxEnergy;
    this.energy = config.startingEnergy;
    this.damageTaken = 0;
    this.hpDamageTaken = 0;
    this.damageAbsorbed = 0;
  }

  get isAlive() {
    return this.hp > 0;
  }

  snapshot() {
    return Object.freeze({
      maxHp: this.maxHp,
      hp: this.hp,
      maxShield: this.maxShield,
      shield: this.shield,
      maxEnergy: this.maxEnergy,
      energy: this.energy,
      damageTaken: this.damageTaken,
      hpDamageTaken: this.hpDamageTaken,
      damageAbsorbed: this.damageAbsorbed,
    });
  }
}
