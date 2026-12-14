import { WordLibrary } from "./WordLibrary.js";
import { TypingSystem } from "./TypingSystem.js";
import { TargetingSystem } from "./TargetingSystem.js";

export class CommandSystem {
  constructor({
    combatSystem,
    rhythmClock,
    wordLibrary = new WordLibrary(),
    typingSystem = new TypingSystem(),
    targetingSystem = new TargetingSystem(),
  } = {}) {
    if (!combatSystem || typeof combatSystem.resolveCommand !== "function") {
      throw new TypeError("CommandSystem requires a CombatSystem");
    }
    if (!rhythmClock || typeof rhythmClock.judge !== "function") {
      throw new TypeError("CommandSystem requires a RhythmClock");
    }
    this.combatSystem = combatSystem;
    this.rhythmClock = rhythmClock;
    this.wordLibrary = wordLibrary;
    this.typingSystem = typingSystem;
    this.targetingSystem = targetingSystem;
    this.activeTargets = [];
    this.activeCommand = null;
    this.resolvedCommandIds = new Set();
  }

  begin(word, targets = []) {
    if (this.activeCommand && !this.typingSystem.snapshot()?.completed) {
      return { ok: false, reason: "command-in-progress" };
    }
    const command = this.wordLibrary.createCommand(word);
    const started = this.typingSystem.begin(command);
    if (!started.ok) return started;
    this.activeCommand = command;
    this.activeTargets = [...targets];
    this.targetingSystem.clear();
    return { ok: true, commandId: command.id, word: command.word, action: command.action };
  }

  handleKey(key, nowSeconds) {
    if (!this.activeCommand) return { type: "IGNORED", reason: "no-active-command" };

    const normalized = typeof key === "string" ? key.toUpperCase() : "";
    const snapshot = this.typingSystem.snapshot();
    const isExpectedFirstCharacter =
      snapshot &&
      snapshot.index === 0 &&
      /^[A-Z]$/.test(normalized) &&
      normalized === snapshot.word[0];

    if (isExpectedFirstCharacter && this.activeCommand.action !== "SHIELD") {
      const lock = this.targetingSystem.lockFirstAvailable(this.activeTargets);
      if (!lock.ok) return { type: "INPUT_BLOCKED", reason: lock.reason };
    }

    const input = this.typingSystem.handleKey(key);
    if (input.type !== "COMMAND_COMPLETED") return input;
    if (this.resolvedCommandIds.has(input.commandId)) {
      return { type: "RESOLUTION_BLOCKED", reason: "duplicate-command" };
    }

    const targetId = this.activeCommand.action === "SHIELD"
      ? null
      : this.targetingSystem.getCurrentTarget(this.activeTargets);
    if (this.activeCommand.action !== "SHIELD" && !targetId) {
      return { type: "RESOLUTION_BLOCKED", reason: "invalid-target" };
    }

    const rhythm = this.rhythmClock.judge(nowSeconds);
    const combat = this.combatSystem.resolveCommand({
      commandId: input.commandId,
      action: input.action,
      targetId,
      judgement: rhythm.judgement,
    });
    if (!combat.ok) {
      return { type: "RESOLUTION_FAILED", commandId: input.commandId, reason: combat.reason, rhythm };
    }

    this.resolvedCommandIds.add(input.commandId);
    this.activeCommand = null;
    this.activeTargets = [];
    this.targetingSystem.clear();
    return {
      type: "COMMAND_RESOLVED",
      commandId: input.commandId,
      word: input.word,
      action: input.action,
      targetId,
      rhythm,
      combat,
    };
  }

  reset() {
    this.typingSystem.reset();
    this.targetingSystem.clear();
    this.activeCommand = null;
    this.activeTargets = [];
    this.resolvedCommandIds.clear();
  }

  snapshot() {
    return Object.freeze({
      command: this.typingSystem.snapshot(),
      target: this.targetingSystem.snapshot(),
    });
  }
}
