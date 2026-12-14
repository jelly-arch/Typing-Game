import { RHYTHM_CONFIG, COMBAT_CONFIG, PLAYER_CONFIG } from "../config/GameConfig.js";
import { Player } from "../entities/Player.js";
import { Enemy } from "../entities/Enemy.js";
import {
  calculateDamage,
  calculateEnergyGain,
  calculateShieldGain,
} from "./DamageSystem.js";

const ACTIONS = new Set(["ATTACK", "HACK", "SHIELD"]);
const ROUND = value => Math.round(value);

export class CombatSystem {
  constructor({
    player = new Player(),
    enemies = [],
    gameState,
    config = {},
  } = {}) {
    if (!gameState) throw new TypeError("CombatSystem requires a GameState instance");
    this.player = player;
    this.gameState = gameState;
    this.config = {
      ...COMBAT_CONFIG,
      ...PLAYER_CONFIG,
      ...config,
    };
    this.enemies = new Map();
    this.processedCommandIds = new Set();
    this.processedAttackIds = new Set();
    this.score = 0;
    this.combo = 0;
    this.bestCombo = 0;
    this.commandsCompleted = 0;
    this.commandsMissed = 0;

    for (const enemy of enemies) this.addEnemy(enemy);
  }

  addEnemy(enemy) {
    const instance = enemy instanceof Enemy ? enemy : new Enemy(enemy);
    if (this.enemies.has(instance.id)) {
      throw new Error(`Duplicate enemy id: ${instance.id}`);
    }
    this.enemies.set(instance.id, instance);
    return instance;
  }

  getEnemy(enemyId) {
    return this.enemies.get(enemyId) ?? null;
  }

  get activeEnemies() {
    return [...this.enemies.values()].filter(enemy => enemy.isAlive);
  }

  resolveCommand({ commandId, action, targetId = null, judgement }) {
    if (this.gameState.value !== "PLAYING") {
      return this.#failure("game-not-playing");
    }
    if (typeof commandId !== "string" || commandId.trim() === "") {
      return this.#failure("command-id-required");
    }
    if (this.processedCommandIds.has(commandId)) {
      return this.#failure("duplicate-command");
    }
    if (!ACTIONS.has(action)) return this.#failure("unknown-action");
    const rhythm = RHYTHM_CONFIG[judgement];
    if (!rhythm) return this.#failure("invalid-judgement");

    let target = null;
    if (action !== "SHIELD") {
      target = this.getEnemy(targetId);
      if (!target || !target.isAlive) return this.#failure("invalid-target");
    }

    // Record the command only after validation so a corrected request can retry.
    this.processedCommandIds.add(commandId);
    this.commandsCompleted += 1;
    this.combo += 1;
    this.bestCombo = Math.max(this.bestCombo, this.combo);

    const multiplier = rhythm.multiplier;
    let appliedAmount = 0;
    let event;

    if (action === "ATTACK") {
      if (target.shield > 0) {
        // Active protection blocks ATTACK completely; only HACK can remove it.
        event = {
          type: "ENEMY_ATTACK_BLOCKED_BY_SHIELD",
          enemyId: target.id,
          remainingShield: target.shield,
        };
      } else {
        const amount = ROUND(this.config.baseAttackDamage * multiplier);
        const result = calculateDamage({
          hp: target.hp,
          shield: 0,
          amount,
        });
        target.hp = result.hp;
        if (result.defeated) target.status = "DEFEATED";
        appliedAmount = result.hpDamage;
        event = {
          type: result.defeated ? "ENEMY_DEFEATED" : "ENEMY_DAMAGED",
          enemyId: target.id,
          hpDamage: result.hpDamage,
          shieldDamage: 0,
        };
      }
    } else if (action === "HACK") {
      const amount = ROUND(this.config.hackDamage * multiplier);
      const shieldDamage = Math.min(target.shield, amount);
      target.shield -= shieldDamage;
      appliedAmount = shieldDamage;
      event = {
        type: target.shield === 0 && shieldDamage > 0
          ? "ENEMY_SHIELD_BROKEN"
          : "ENEMY_HACKED",
        enemyId: target.id,
        shieldDamage,
        remainingShield: target.shield,
      };
    } else {
      const amount = ROUND(this.config.shieldGain * multiplier);
      const result = calculateShieldGain({
        shield: this.player.shield,
        maxShield: this.player.maxShield,
        amount,
      });
      this.player.shield = result.shield;
      appliedAmount = result.gained;
      event = { type: "PLAYER_SHIELD_GAINED", amount: result.gained };
    }

    const energyResult = calculateEnergyGain({
      energy: this.player.energy,
      maxEnergy: this.player.maxEnergy,
      amount: rhythm.energy,
    });
    this.player.energy = energyResult.energy;
    this.score += this.config.scorePerCommand + this.combo * this.config.comboScoreBonus;

    return {
      ok: true,
      commandId,
      action,
      judgement,
      multiplier,
      appliedAmount,
      energyGained: energyResult.gained,
      scoreAwarded: this.config.scorePerCommand + this.combo * this.config.comboScoreBonus,
      score: this.score,
      combo: this.combo,
      event,
    };
  }

  recordMiss() {
    if (this.gameState.value !== "PLAYING") {
      return this.#failure("game-not-playing");
    }
    this.commandsMissed += 1;
    this.combo = 0;
    return { ok: true, combo: this.combo, event: { type: "COMMAND_MISSED" } };
  }

  resolveEnemyAttack({ enemyId, attackId }) {
    if (this.gameState.value !== "PLAYING") {
      return this.#failure("game-not-playing");
    }
    if (typeof attackId !== "string" || attackId.trim() === "") {
      return this.#failure("attack-id-required");
    }
    if (this.processedAttackIds.has(attackId)) {
      return this.#failure("duplicate-attack");
    }
    const enemy = this.getEnemy(enemyId);
    if (!enemy || !enemy.isAlive) return this.#failure("invalid-enemy");

    this.processedAttackIds.add(attackId);
    const result = calculateDamage({
      hp: this.player.hp,
      shield: this.player.shield,
      amount: enemy.attackDamage,
    });
    this.player.hp = result.hp;
    this.player.shield = result.shield;
    this.player.damageTaken += enemy.attackDamage;
    this.player.hpDamageTaken += result.hpDamage;
    this.player.damageAbsorbed += result.shieldDamage;

    if (result.defeated) this.gameState.defeat();

    return {
      ok: true,
      attackId,
      enemyId,
      incomingDamage: enemy.attackDamage,
      hpDamage: result.hpDamage,
      shieldDamage: result.shieldDamage,
      playerHp: this.player.hp,
      playerShield: this.player.shield,
      event: result.defeated
        ? { type: "PLAYER_DEFEATED" }
        : { type: "PLAYER_DAMAGED" },
    };
  }

  completeEncounter() {
    if (this.gameState.value !== "PLAYING") {
      return this.#failure("game-not-playing");
    }
    if (this.enemies.size === 0 || this.activeEnemies.length > 0) {
      return this.#failure("encounter-not-cleared");
    }
    const changed = this.gameState.win();
    return changed
      ? { ok: true, event: { type: "PLAYER_VICTORY" } }
      : this.#failure("invalid-state-transition");
  }

  snapshot() {
    return Object.freeze({
      player: this.player.snapshot(),
      enemies: Object.freeze([...this.enemies.values()].map(enemy => enemy.snapshot())),
      score: this.score,
      combo: this.combo,
      bestCombo: this.bestCombo,
      commandsCompleted: this.commandsCompleted,
      commandsMissed: this.commandsMissed,
      gameState: this.gameState.value,
    });
  }

  #failure(reason) {
    return { ok: false, reason };
  }
}
