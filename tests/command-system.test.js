import test from "node:test";
import assert from "node:assert/strict";
import { RhythmClock } from "../src/audio/RhythmClock.js";
import { WordLibrary } from "../src/typing/WordLibrary.js";
import { TypingSystem } from "../src/typing/TypingSystem.js";
import { TargetingSystem } from "../src/typing/TargetingSystem.js";
import { CommandSystem } from "../src/typing/CommandSystem.js";
import { GameState } from "../src/core/GameState.js";
import { Enemy } from "../src/entities/Enemy.js";
import { Player } from "../src/entities/Player.js";
import { CombatSystem } from "../src/combat/CombatSystem.js";

test("WordLibrary maps stable semantic actions and rejects duplicate words", () => {
  const library = new WordLibrary();
  assert.equal(library.get("strike").action, "ATTACK");
  assert.equal(library.get("BREACH").action, "HACK");
  assert.equal(library.get("guard").action, "SHIELD");
  assert.equal(library.createCommand("STRIKE").id, "command-1");
  assert.throws(() => new WordLibrary([
    { word: "STRIKE", action: "ATTACK" },
    { word: "strike", action: "HACK" },
  ]), /Duplicate command word/);
});

test("TypingSystem advances only on the expected letter and completes once", () => {
  const typing = new TypingSystem();
  assert.equal(typing.begin({ id: "cmd-1", word: "STRIKE", action: "ATTACK" }).ok, true);
  assert.equal(typing.handleKey("x").type, "INPUT_ERROR");
  assert.equal(typing.snapshot().index, 0);
  assert.equal(typing.handleKey("Shift").type, "IGNORED");
  for (const letter of "STRIK") assert.equal(typing.handleKey(letter).type, "PROGRESS");
  assert.equal(typing.handleKey("E").type, "COMMAND_COMPLETED");
  assert.equal(typing.handleKey("E").reason, "no-active-command");
  assert.equal(typing.snapshot().completed, true);
});

test("TypingSystem prevents replacing an unfinished command and resets cleanly", () => {
  const typing = new TypingSystem();
  typing.begin({ id: "cmd-1", word: "STRIKE", action: "ATTACK" });
  assert.deepEqual(typing.begin({ id: "cmd-2", word: "BREACH", action: "HACK" }), {
    ok: false, reason: "command-in-progress",
  });
  typing.reset();
  assert.equal(typing.snapshot(), null);
});

test("TargetingSystem locks the first living target and keeps the lock stable", () => {
  const targeting = new TargetingSystem();
  const targets = [
    { id: "dead", hp: 0, status: "DEFEATED" },
    { id: "first-live", hp: 30, status: "ALIVE" },
    { id: "second-live", hp: 100, status: "ALIVE" },
  ];
  assert.equal(targeting.lockFirstAvailable(targets).targetId, "first-live");
  assert.equal(targeting.lockFirstAvailable([targets[2]]).targetId, "first-live");
  assert.equal(targeting.getCurrentTarget(targets), "first-live");
  assert.equal(targeting.getCurrentTarget([targets[0], targets[2]]), null);
});

test("RhythmClock classifies PERFECT, GOOD, and OFFBEAT at positive and negative boundaries", () => {
  const clock = new RhythmClock({ bpm: 125 });
  clock.start(10);

  // Positive side of beat 0.
  assert.equal(clock.judge(10.15).judgement, "PERFECT");
  assert.equal(clock.judge(10.151).judgement, "GOOD");
  assert.equal(clock.judge(10.21).judgement, "GOOD");
  assert.equal(clock.judge(10.211).judgement, "OFFBEAT");

  // Negative side of beat 1 (at 10.48 seconds).
  assert.equal(clock.judge(10.33).judgement, "PERFECT");
  assert.equal(clock.judge(10.329).judgement, "GOOD");
  assert.equal(clock.judge(10.27).judgement, "GOOD");
  assert.equal(clock.judge(10.269).judgement, "OFFBEAT");

  // The midpoint between beats is 240 ms from either nearest beat.
  const midpoint = clock.judge(10.24);
  assert.equal(Math.round(Math.abs(midpoint.offsetMs)), 240);
  assert.equal(midpoint.judgement, "OFFBEAT");
});

test("RhythmClock handles beat wraparound and pause/resume without scheduler state", () => {
  const clock = new RhythmClock();
  clock.start(5);
  assert.equal(clock.judge(5.48).beatIndex, 1);
  clock.pause(5.20);
  assert.ok(Math.abs(clock.snapshot(20).elapsedSeconds - 0.20) < 1e-9);
  clock.resume(20);
  assert.equal(clock.judge(20.28).beatIndex, 1);
  assert.equal(clock.judge(20.28).judgement, "PERFECT");
  clock.reset();
  assert.throws(() => clock.judge(20.3), /not been started/);
});

function createCommandHarness() {
  const state = new GameState();
  state.start();
  const enemy = new Enemy({ id: "scout-1", type: "SCOUT" });
  const combat = new CombatSystem({ player: new Player(), enemies: [enemy], gameState: state });
  const clock = new RhythmClock();
  clock.start(0);
  const commands = new CommandSystem({ combatSystem: combat, rhythmClock: clock });
  return { commands, combat, enemy, clock };
}

test("CommandSystem locks on the first matching character, not an error", () => {
  const { commands, combat, enemy } = createCommandHarness();
  commands.begin("STRIKE", [enemy.snapshot()]);
  assert.equal(commands.handleKey("X", 0.48).type, "INPUT_ERROR");
  assert.equal(commands.snapshot().target.targetId, null);
  assert.equal(combat.commandsCompleted, 0);
});

test("CommandSystem judges once at full-word completion and resolves ATTACK once", () => {
  const { commands, combat, enemy } = createCommandHarness();
  commands.begin("STRIKE", [enemy.snapshot()]);
  for (const letter of "STRIK") {
    assert.equal(commands.handleKey(letter, 0.24).type, "PROGRESS");
  }
  assert.equal(combat.commandsCompleted, 0);
  assert.equal(enemy.hp, 30);
  const result = commands.handleKey("E", 0.48);
  assert.equal(result.type, "COMMAND_RESOLVED");
  assert.equal(result.rhythm.judgement, "PERFECT");
  assert.equal(result.action, "ATTACK");
  assert.equal(result.targetId, "scout-1");
  assert.equal(enemy.hp, 0);
  assert.equal(combat.commandsCompleted, 1);
  assert.equal(commands.handleKey("E", 0.49).type, "IGNORED");
});

test("CommandSystem resolves HACK against the locked GUARDIAN target", () => {
  const state = new GameState();
  state.start();
  const guardian = new Enemy({ id: "guardian-1", type: "GUARDIAN" });
  const combat = new CombatSystem({ player: new Player(), enemies: [guardian], gameState: state });
  const clock = new RhythmClock();
  clock.start(0);
  const commands = new CommandSystem({ combatSystem: combat, rhythmClock: clock });
  commands.begin("BREACH", [guardian.snapshot()]);
  for (const letter of "BREAC") commands.handleKey(letter, 0.48);
  const result = commands.handleKey("H", 0.48);
  assert.equal(result.type, "COMMAND_RESOLVED");
  assert.equal(result.action, "HACK");
  assert.equal(guardian.shield, 17);
  assert.equal(guardian.hp, 60);
});

test("SHIELD commands resolve without an enemy target", () => {
  const { commands, combat } = createCommandHarness();
  commands.begin("GUARD", []);
  for (const letter of "GUAR") commands.handleKey(letter, 0.24);
  const result = commands.handleKey("D", 0.24);
  assert.equal(result.type, "COMMAND_RESOLVED");
  assert.equal(result.targetId, null);
  assert.equal(result.rhythm.judgement, "GOOD");
  assert.equal(combat.player.shield, 30);
});

test("CommandSystem rejects beginning another word before the current word completes", () => {
  const { commands, enemy } = createCommandHarness();
  commands.begin("STRIKE", [enemy.snapshot()]);
  commands.handleKey("S", 0.48);
  assert.deepEqual(commands.begin("BREACH", [enemy.snapshot()]), {
    ok: false, reason: "command-in-progress",
  });
});
