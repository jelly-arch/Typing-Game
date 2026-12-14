export class TypingSystem {
  constructor() {
    this.current = null;
  }

  begin(command) {
    if (this.current && !this.current.completed) {
      return { ok: false, reason: "command-in-progress" };
    }
    if (!command || typeof command.id !== "string" || !/^[A-Z]+$/.test(command.word ?? "")) {
      return { ok: false, reason: "invalid-command" };
    }
    this.current = {
      id: command.id,
      word: command.word,
      action: command.action,
      index: 0,
      completed: false,
    };
    return { ok: true, commandId: command.id, word: command.word, progress: 0 };
  }

  handleKey(key) {
    if (!this.current || this.current.completed) return { type: "IGNORED", reason: "no-active-command" };
    if (typeof key !== "string" || !/^[a-z]$/i.test(key)) {
      return { type: "IGNORED", reason: "non-letter" };
    }

    const letter = key.toUpperCase();
    const expected = this.current.word[this.current.index];
    if (letter !== expected) {
      return {
        type: "INPUT_ERROR",
        commandId: this.current.id,
        expected,
        received: letter,
        progress: this.current.index,
      };
    }

    this.current.index += 1;
    if (this.current.index === this.current.word.length) {
      this.current.completed = true;
      return {
        type: "COMMAND_COMPLETED",
        commandId: this.current.id,
        word: this.current.word,
        action: this.current.action,
        progress: this.current.index,
      };
    }

    return {
      type: "PROGRESS",
      commandId: this.current.id,
      progress: this.current.index,
      length: this.current.word.length,
      nextCharacter: this.current.word[this.current.index],
    };
  }

  reset() {
    this.current = null;
  }

  snapshot() {
    if (!this.current) return null;
    return Object.freeze({ ...this.current });
  }
}
