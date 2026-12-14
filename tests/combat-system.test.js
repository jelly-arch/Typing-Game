import test from "node:test";
import assert from "node:assert/strict";
import { GameState } from "../src/core/GameState.js";
import { Player } from "../src/entities/Player.js";
import { Enemy } from "../src/entities/Enemy.js";
import { CombatSystem } from "../src/combat/CombatSystem.js";

function createCombat({ player, enemyTypes = ["SCOUT"] } = {}) {
  const gameState = new GameState();
  gameState.start();
  const enemies = enemyTypes.map((type, index) => new Enemy({
    id: `enemy-${index + 1}`,
    type,
  }));
  const combat = new CombatSystem({ player: player ?? new Player(), enemies, gameState });
  return { combat, gameState, enemies };
}


test("Enemy starts defeated at zero HP and rejects invalid initial resources", () => {
  const defeated = new Enemy({ id: "already-defeated", type: "SCOUT", startingHp: 0 });
  assert.equal(defeated.status, "DEFEATED");
  assert.equal(defeated.isAlive, false);
  assert.throws(() => new Enemy({
    id: "invalid-hp", type: "SCOUT", startingHp: 31,
  }), RangeError);
  assert.throws(() => new Enemy({
    id: "invalid-shield", type: "GUARDIAN", startingShield: 41,
  }), RangeError);
});

test("PERFECT ATTACK applies 1.5x damage and rewards energy", () => {
  const { combat, enemies } = createCombat();
  const result = combat.resolveCommand({
    commandId: "cmd-1", action: "ATTACK", targetId: enemies[0].id, judgement: "PERFECT",
  });
  assert.equal(result.ok, true);
  assert.equal(result.appliedAmount, 30);
  assert.equal(combat.player.energy, 15);
  assert.equal(combat.score, 104);
  assert.equal(enemies[0].hp, 0);
  assert.equal(enemies[0].status, "DEFEATED");
});

test("ATTACK is blocked by GUARDIAN shield until HACK removes it", () => {
  const { combat } = createCombat({ enemyTypes: ["GUARDIAN"] });
  const guardian = combat.getEnemy("enemy-1");

  const blocked = combat.resolveCommand({
    commandId: "attack-blocked", action: "ATTACK", targetId: guardian.id, judgement: "GOOD",
  });
  assert.equal(blocked.appliedAmount, 0);
  assert.equal(blocked.event.type, "ENEMY_ATTACK_BLOCKED_BY_SHIELD");
  assert.equal(blocked.energyGained, 10);
  assert.equal(blocked.scoreAwarded, 104);
  assert.equal(blocked.combo, 1);
  assert.equal(guardian.shield, 40);
  assert.equal(guardian.hp, 60);

  combat.resolveCommand({
    commandId: "hack-1", action: "HACK", targetId: guardian.id, judgement: "GOOD",
  });
  assert.equal(guardian.shield, 25);
  combat.resolveCommand({
    commandId: "hack-2", action: "HACK", targetId: guardian.id, judgement: "PERFECT",
  });
  assert.equal(guardian.shield, 2);
  const shieldBreak = combat.resolveCommand({
    commandId: "hack-3", action: "HACK", targetId: guardian.id, judgement: "GOOD",
  });
  assert.equal(shieldBreak.event.type, "ENEMY_SHIELD_BROKEN");
  assert.equal(guardian.shield, 0);
  assert.equal(guardian.hp, 60);

  const attack = combat.resolveCommand({
    commandId: "attack-after-hack", action: "ATTACK", targetId: guardian.id, judgement: "GOOD",
  });
  assert.equal(attack.appliedAmount, 20);
  assert.equal(guardian.hp, 40);
});

test("HACK removes GUARDIAN shield without damaging HP", () => {
  const { combat } = createCombat({ enemyTypes: ["GUARDIAN"] });
  const result = combat.resolveCommand({
    commandId: "cmd-1", action: "HACK", targetId: "enemy-1", judgement: "GOOD",
  });
  assert.equal(result.appliedAmount, 15);
  assert.equal(combat.getEnemy("enemy-1").shield, 25);
  assert.equal(combat.getEnemy("enemy-1").hp, 60);
});

test("HACK against an unshielded enemy has no damage effect", () => {
  const { combat } = createCombat();
  const result = combat.resolveCommand({
    commandId: "cmd-1", action: "HACK", targetId: "enemy-1", judgement: "GOOD",
  });
  assert.equal(result.appliedAmount, 0);
  assert.equal(combat.getEnemy("enemy-1").hp, 30);
});

test("SHIELD applies rhythm multiplier and clamps to maximum", () => {
  const player = new Player({ startingShield: 40 });
  const { combat } = createCombat({ player });
  const result = combat.resolveCommand({
    commandId: "cmd-1", action: "SHIELD", judgement: "PERFECT",
  });
  assert.equal(result.appliedAmount, 10);
  assert.equal(player.shield, 50);
});

test("OFFBEAT uses reduced output and energy reward", () => {
  const { combat } = createCombat();
  const result = combat.resolveCommand({
    commandId: "cmd-1", action: "ATTACK", targetId: "enemy-1", judgement: "OFFBEAT",
  });
  assert.equal(result.appliedAmount, 16);
  assert.equal(combat.player.energy, 5);
});

test("a command ID can only resolve once", () => {
  const { combat } = createCombat();
  const command = {
    commandId: "unique-command", action: "ATTACK", targetId: "enemy-1", judgement: "GOOD",
  };
  assert.equal(combat.resolveCommand(command).ok, true);
  assert.deepEqual(combat.resolveCommand(command), { ok: false, reason: "duplicate-command" });
});

test("invalid command requests do not consume their command ID", () => {
  const { combat } = createCombat();
  assert.equal(combat.resolveCommand({
    commandId: "retryable", action: "ATTACK", targetId: "missing", judgement: "GOOD",
  }).ok, false);
  assert.equal(combat.resolveCommand({
    commandId: "retryable", action: "ATTACK", targetId: "enemy-1", judgement: "GOOD",
  }).ok, true);
});

test("enemy attack resolves shield before HP and cannot be applied twice", () => {
  const player = new Player({ startingShield: 5 });
  const { combat } = createCombat({ player });
  const attack = { enemyId: "enemy-1", attackId: "enemy-1:attack:1" };
  const result = combat.resolveEnemyAttack(attack);
  assert.equal(result.shieldDamage, 5);
  assert.equal(result.hpDamage, 3);
  assert.equal(player.hp, 97);
  assert.equal(player.damageTaken, 8);
  assert.equal(player.hpDamageTaken, 3);
  assert.equal(player.damageAbsorbed, 5);
  assert.deepEqual(combat.resolveEnemyAttack(attack), { ok: false, reason: "duplicate-attack" });
});

test("lethal incoming damage transitions the run to DEFEAT once", () => {
  const player = new Player({ startingHp: 5 });
  const { combat, gameState } = createCombat({ player, enemyTypes: ["TANK"] });
  const result = combat.resolveEnemyAttack({ enemyId: "enemy-1", attackId: "tank-attack-1" });
  assert.equal(result.hpDamage, 5);
  assert.equal(gameState.value, "DEFEAT");
  assert.equal(combat.resolveEnemyAttack({
    enemyId: "enemy-1", attackId: "tank-attack-2",
  }).reason, "game-not-playing");
});

test("victory requires a non-empty cleared encounter", () => {
  const { combat, gameState } = createCombat();
  assert.equal(combat.completeEncounter().reason, "encounter-not-cleared");
  combat.resolveCommand({
    commandId: "kill-scout", action: "ATTACK", targetId: "enemy-1", judgement: "PERFECT",
  });
  assert.equal(combat.completeEncounter().ok, true);
  assert.equal(gameState.value, "VICTORY");
  assert.equal(combat.completeEncounter().reason, "game-not-playing");
});

test("miss resets combo without affecting enemy health", () => {
  const { combat } = createCombat();
  combat.resolveCommand({
    commandId: "cmd-1", action: "ATTACK", targetId: "enemy-1", judgement: "GOOD",
  });
  assert.equal(combat.combo, 1);
  assert.equal(combat.recordMiss().ok, true);
  assert.equal(combat.combo, 0);
  assert.equal(combat.commandsMissed, 1);
  assert.equal(combat.getEnemy("enemy-1").hp, 10);
});

test("combat cannot resolve actions outside PLAYING", () => {
  const { combat, gameState } = createCombat();
  gameState.pause();
  assert.equal(combat.resolveCommand({
    commandId: "paused", action: "SHIELD", judgement: "GOOD",
  }).reason, "game-not-playing");
});
