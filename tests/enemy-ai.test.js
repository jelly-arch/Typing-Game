import test from "node:test";
import assert from "node:assert/strict";
import { EnemyAI } from "../src/ai/EnemyAI.js";
import { Enemy } from "../src/entities/Enemy.js";
import { Player } from "../src/entities/Player.js";
import { GameState } from "../src/core/GameState.js";
import { CombatSystem } from "../src/combat/CombatSystem.js";

function snapshot(enemy) {
  return enemy.snapshot();
}

test("EnemyAI schedules each archetype using its configured attack interval", () => {
  const ai = new EnemyAI();
  const scout = new Enemy({ id: "scout-1", type: "SCOUT" });
  const tank = new Enemy({ id: "tank-1", type: "TANK" });
  const guardian = new Enemy({ id: "guardian-1", type: "GUARDIAN" });

  ai.register(scout);
  ai.register(tank);
  ai.register(guardian);

  assert.deepEqual(ai.update(3.99, [snapshot(scout), snapshot(tank), snapshot(guardian)]), []);
  const first = ai.update(4, [snapshot(scout), snapshot(tank), snapshot(guardian)]);
  assert.equal(first.length, 1);
  assert.equal(first[0].enemyId, "scout-1");
  assert.equal(first[0].scheduledAt, 4);
  assert.equal(first[0].attackId, "scout-1:attack:1");

  const second = ai.update(5, [snapshot(scout), snapshot(tank), snapshot(guardian)]);
  assert.equal(second.length, 1);
  assert.equal(second[0].enemyId, "guardian-1");

  const third = ai.update(6, [snapshot(scout), snapshot(tank), snapshot(guardian)]);
  assert.equal(third.length, 1);
  assert.equal(third[0].enemyId, "tank-1");
});

test("EnemyAI emits at most one attack per enemy per update and skips missed deadlines", () => {
  const ai = new EnemyAI();
  const scout = new Enemy({ id: "scout-1", type: "SCOUT" });
  ai.register(scout);

  const delayed = ai.update(13, [snapshot(scout)]);
  assert.equal(delayed.length, 1);
  assert.equal(delayed[0].scheduledAt, 12);
  assert.equal(delayed[0].skippedIntervals, 2);
  assert.equal(delayed[0].attackId, "scout-1:attack:1");

  assert.deepEqual(ai.update(13, [snapshot(scout)]), []);
  const next = ai.update(16, [snapshot(scout)]);
  assert.equal(next.length, 1);
  assert.equal(next[0].attackId, "scout-1:attack:2");
});

test("EnemyAI does not emit attacks for defeated or removed enemies", () => {
  const ai = new EnemyAI();
  const scout = new Enemy({ id: "scout-1", type: "SCOUT" });
  ai.register(scout);
  scout.hp = 0;
  scout.status = "DEFEATED";

  assert.deepEqual(ai.update(10, [snapshot(scout)]), []);
  assert.equal(ai.snapshot().length, 0);

  const other = new Enemy({ id: "scout-2", type: "SCOUT" });
  ai.register(other);
  assert.equal(ai.unregister("scout-2"), true);
  assert.deepEqual(ai.update(10, [snapshot(other)]), []);
});

test("EnemyAI attack intents are immutable and CombatSystem applies each once", () => {
  const ai = new EnemyAI();
  const state = new GameState();
  state.start();
  const player = new Player();
  const scout = new Enemy({ id: "scout-1", type: "SCOUT" });
  const combat = new CombatSystem({ player, enemies: [scout], gameState: state });
  ai.register(scout);

  const [intent] = ai.update(4, [snapshot(scout)]);
  assert.equal(intent.type, "ENEMY_ATTACK_INTENT");
  assert.ok(Object.isFrozen(intent));

  const result = combat.resolveEnemyAttack({
    enemyId: intent.enemyId,
    attackId: intent.attackId,
  });
  assert.equal(result.ok, true);
  assert.equal(result.hpDamage, 8);
  assert.equal(player.hp, 92);
  assert.equal(combat.resolveEnemyAttack({
    enemyId: intent.enemyId,
    attackId: intent.attackId,
  }).reason, "duplicate-attack");
  assert.equal(player.hp, 92);
});

test("EnemyAI validates registrations and resets all run-scoped schedules", () => {
  const ai = new EnemyAI();
  assert.throws(() => ai.register({ id: "bad", attackInterval: 0 }), /attackInterval/);
  assert.throws(() => ai.register({ id: "bad", attackInterval: 1 }, -1), /registration time/);

  const scout = new Enemy({ id: "scout-1", type: "SCOUT" });
  ai.register(scout, 2);
  assert.equal(ai.snapshot()[0].nextAttackAt, 6);
  ai.reset();
  assert.deepEqual(ai.snapshot(), []);
});

test("EnemyAI intents resolve shield-first damage and stop the run on defeat", () => {
  const ai = new EnemyAI();
  const state = new GameState();
  state.start();
  const player = new Player({ startingHp: 8, startingShield: 5 });
  const scout = new Enemy({ id: "scout-1", type: "SCOUT" });
  const combat = new CombatSystem({ player, enemies: [scout], gameState: state });
  ai.register(scout);

  const [firstIntent] = ai.update(4, [snapshot(scout)]);
  const firstAttack = combat.resolveEnemyAttack({
    enemyId: firstIntent.enemyId,
    attackId: firstIntent.attackId,
  });
  assert.equal(firstAttack.shieldDamage, 5);
  assert.equal(firstAttack.hpDamage, 3);
  assert.equal(player.hp, 5);
  assert.equal(state.value, "PLAYING");

  const [secondIntent] = ai.update(8, [snapshot(scout)]);
  const secondAttack = combat.resolveEnemyAttack({
    enemyId: secondIntent.enemyId,
    attackId: secondIntent.attackId,
  });
  assert.equal(secondAttack.hpDamage, 5);
  assert.equal(player.hp, 0);
  assert.equal(state.value, "DEFEAT");
  assert.equal(combat.resolveEnemyAttack({
    enemyId: secondIntent.enemyId,
    attackId: secondIntent.attackId,
  }).reason, "game-not-playing");
});
