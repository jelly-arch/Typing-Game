function assertTime(value, name = "time") {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a finite non-negative number`);
  }
}

function isAlive(enemy) {
  return Boolean(
    enemy &&
    enemy.isAlive !== false &&
    enemy.status !== "DEFEATED" &&
    Number(enemy.hp ?? 1) > 0
  );
}

/**
 * Deterministic enemy attack scheduler.
 *
 * It emits immutable attack intents only. CombatSystem remains responsible
 * for applying incoming damage and changing player/game state.
 */
export class EnemyAI {
  constructor() {
    this.schedules = new Map();
  }

  register(enemy, nowSeconds = 0) {
    if (!enemy || typeof enemy.id !== "string" || enemy.id.trim() === "") {
      throw new TypeError("EnemyAI requires an enemy with a stable id");
    }
    if (!Number.isFinite(enemy.attackInterval) || enemy.attackInterval <= 0) {
      throw new RangeError("Enemy attackInterval must be a finite positive number");
    }
    assertTime(nowSeconds, "registration time");
    if (this.schedules.has(enemy.id)) {
      throw new Error(`Enemy already registered: ${enemy.id}`);
    }

    const schedule = {
      attackInterval: enemy.attackInterval,
      nextAttackAt: nowSeconds + enemy.attackInterval,
      sequence: 0,
    };
    this.schedules.set(enemy.id, schedule);
    return Object.freeze({ enemyId: enemy.id, ...schedule });
  }

  unregister(enemyId) {
    return this.schedules.delete(enemyId);
  }

  update(nowSeconds, enemies = []) {
    assertTime(nowSeconds);
    if (!Array.isArray(enemies)) throw new TypeError("enemies must be an array");

    const currentEnemies = new Map(enemies.map(enemy => [enemy?.id, enemy]));
    const intents = [];

    for (const [enemyId, schedule] of this.schedules) {
      const enemy = currentEnemies.get(enemyId);
      if (!isAlive(enemy)) {
        this.unregister(enemyId);
        continue;
      }
      if (nowSeconds < schedule.nextAttackAt) continue;

      // A delayed frame may cross multiple deadlines. Emit one attack only,
      // advance past all elapsed deadlines, and report the skipped intervals.
      const dueIntervals =
        Math.floor((nowSeconds - schedule.nextAttackAt) / schedule.attackInterval) + 1;
      const scheduledAt =
        schedule.nextAttackAt + (dueIntervals - 1) * schedule.attackInterval;
      schedule.sequence += 1;
      schedule.nextAttackAt += dueIntervals * schedule.attackInterval;

      intents.push(Object.freeze({
        type: "ENEMY_ATTACK_INTENT",
        attackId: `${enemyId}:attack:${schedule.sequence}`,
        enemyId,
        scheduledAt,
        emittedAt: nowSeconds,
        skippedIntervals: dueIntervals - 1,
      }));
    }

    return intents;
  }

  reset() {
    this.schedules.clear();
  }

  snapshot() {
    return Object.freeze(
      [...this.schedules.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([enemyId, schedule]) => Object.freeze({
          enemyId,
          ...schedule,
        }))
    );
  }
}
