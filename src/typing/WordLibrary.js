const DEFAULT_WORDS = [
  { word: "STRIKE", action: "ATTACK" },
  { word: "BREACH", action: "HACK" },
  { word: "GUARD", action: "SHIELD" },
];

export class WordLibrary {
  constructor(definitions = DEFAULT_WORDS) {
    this.definitions = new Map();
    for (const definition of definitions) {
      const word = String(definition.word ?? "").trim().toUpperCase();
      const action = definition.action;
      if (!/^[A-Z]+$/.test(word)) throw new TypeError("Command word must contain A-Z letters only");
      if (!["ATTACK", "HACK", "SHIELD"].includes(action)) {
        throw new TypeError(`Unsupported command action: ${action}`);
      }
      if (this.definitions.has(word)) throw new Error(`Duplicate command word: ${word}`);
      this.definitions.set(word, Object.freeze({ word, action }));
    }
    if (this.definitions.size === 0) throw new Error("WordLibrary requires at least one command word");
    this.nextCommandId = 1;
  }

  get(word) {
    return this.definitions.get(String(word ?? "").trim().toUpperCase()) ?? null;
  }

  list() {
    return [...this.definitions.values()];
  }

  createCommand(word) {
    const definition = this.get(word);
    if (!definition) throw new RangeError(`Unknown command word: ${word}`);
    return Object.freeze({
      id: `command-${this.nextCommandId++}`,
      ...definition,
    });
  }
}

export const DEFAULT_COMMAND_WORDS = Object.freeze(DEFAULT_WORDS.map(item => Object.freeze({ ...item })));
