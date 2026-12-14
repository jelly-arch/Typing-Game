const TRANSITIONS = Object.freeze({
  READY: new Set(["PLAYING"]),
  PLAYING: new Set(["PAUSED", "VICTORY", "DEFEAT"]),
  PAUSED: new Set(["PLAYING", "DEFEAT"]),
  VICTORY: new Set(["READY"]),
  DEFEAT: new Set(["READY"]),
});

export class GameState {
  constructor(initialState = "READY") {
    if (!Object.hasOwn(TRANSITIONS, initialState)) {
      throw new TypeError(`Unknown game state: ${initialState}`);
    }
    this.current = initialState;
  }

  get value() {
    return this.current;
  }

  canTransition(nextState) {
    return TRANSITIONS[this.current].has(nextState);
  }

  transition(nextState) {
    if (!Object.hasOwn(TRANSITIONS, nextState)) {
      throw new TypeError(`Unknown game state: ${nextState}`);
    }
    if (!this.canTransition(nextState)) return false;
    this.current = nextState;
    return true;
  }

  start() {
    return this.transition("PLAYING");
  }

  pause() {
    return this.transition("PAUSED");
  }

  resume() {
    return this.transition("PLAYING");
  }

  win() {
    return this.transition("VICTORY");
  }

  defeat() {
    return this.transition("DEFEAT");
  }

  reset() {
    return this.transition("READY");
  }
}
