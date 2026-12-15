const DEFAULT_CONFIG = Object.freeze({
  prepareSeconds: 1.8,
  resolveSeconds: 0.45,
  restSeconds: 1.6,
});

const PHASES = new Set(["IDLE", "PREPARE", "ACTIVE", "RESOLVE", "REST"]);

function assertTime(value, name = "time") {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${name} must be a finite non-negative number`);
  }
}

function assertCommandId(value) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new TypeError("commandId must be a non-empty string");
  }
}

/**
 * Deterministic command presentation lifecycle.
 *
 * PacingDirector controls presentation phases only. It never mutates typing,
 * rhythm, combat, score, or enemy state. ACTIVE intentionally has no timeout:
 * a slow typist keeps the current command until it is completed.
 */
export class PacingDirector {
  constructor(config = {}) {
    this.config = Object.freeze({ ...DEFAULT_CONFIG, ...config });
    for (const key of Object.keys(DEFAULT_CONFIG)) {
      if (!Number.isFinite(this.config[key]) || this.config[key] < 0) {
        throw new RangeError(`${key} must be a finite non-negative number`);
      }
    }
    if (this.config.prepareSeconds === 0 || this.config.resolveSeconds === 0 || this.config.restSeconds === 0) {
      throw new RangeError("phase durations must be greater than zero");
    }
    this.reset();
  }

  start(commandId, nowSeconds = 0) {
    assertCommandId(commandId);
    assertTime(nowSeconds);
    if (this.phase !== "IDLE") {
      return { ok: false, reason: "pacing-already-active" };
    }
    this.#setPhase("PREPARE", nowSeconds, commandId);
    this.lastTime = nowSeconds;
    return { ok: true, events: [this.#event("PHASE_CHANGED", nowSeconds)] };
  }

  complete(commandId, nowSeconds, nextCommandId = null) {
    assertCommandId(commandId);
    assertTime(nowSeconds);
    this.#assertMonotonic(nowSeconds);
    if (nextCommandId !== null) assertCommandId(nextCommandId);
    if (this.phase !== "ACTIVE") return { ok: false, reason: "command-not-active" };
    if (commandId !== this.commandId) return { ok: false, reason: "command-id-mismatch" };

    this.nextCommandId = nextCommandId;
    this.#setPhase("RESOLVE", nowSeconds, commandId);
    this.lastTime = nowSeconds;
    return { ok: true, events: [this.#event("PHASE_CHANGED", nowSeconds)] };
  }

  update(nowSeconds) {
    assertTime(nowSeconds);
    this.#assertMonotonic(nowSeconds);
    const events = [];

    // Process timed phase boundaries in chronological order. ACTIVE is
    // completion-driven and therefore deliberately stops automatic progress.
    while (this.phase !== "IDLE" && this.phase !== "ACTIVE") {
      const duration = this.#durationFor(this.phase);
      const boundary = Number((this.phaseStartedAt + duration).toFixed(9));
      if (nowSeconds + 1e-9 < boundary) break;

      if (this.phase === "PREPARE") {
        this.#setPhase("ACTIVE", boundary, this.commandId);
        events.push(this.#event("COMMAND_READY", boundary));
      } else if (this.phase === "RESOLVE") {
        this.#setPhase("REST", boundary, this.commandId);
        events.push(this.#event("PHASE_CHANGED", boundary));
      } else if (this.phase === "REST") {
        if (this.nextCommandId) {
          const nextId = this.nextCommandId;
          this.nextCommandId = null;
          this.#setPhase("PREPARE", boundary, nextId);
          events.push(this.#event("PHASE_CHANGED", boundary));
        } else {
          this.#setPhase("IDLE", boundary, null);
          events.push(this.#event("COMMAND_SLOT_OPENED", boundary));
        }
      }
    }

    this.lastTime = nowSeconds;
    return events;
  }

  reset() {
    this.phase = "IDLE";
    this.commandId = null;
    this.nextCommandId = null;
    this.phaseStartedAt = 0;
    this.lastTime = 0;
  }

  snapshot() {
    return Object.freeze({
      phase: this.phase,
      commandId: this.commandId,
      nextCommandId: this.nextCommandId,
      phaseStartedAt: this.phaseStartedAt,
      config: this.config,
    });
  }

  #durationFor(phase) {
    if (phase === "PREPARE") return this.config.prepareSeconds;
    if (phase === "RESOLVE") return this.config.resolveSeconds;
    if (phase === "REST") return this.config.restSeconds;
    return Infinity;
  }

  #setPhase(phase, at, commandId) {
    if (!PHASES.has(phase)) throw new Error(`Unknown pacing phase: ${phase}`);
    this.phase = phase;
    this.phaseStartedAt = at;
    this.commandId = commandId;
  }

  #event(type, at) {
    return Object.freeze({
      type,
      phase: this.phase,
      commandId: this.commandId,
      at,
    });
  }

  #assertMonotonic(nowSeconds) {
    if (nowSeconds < this.lastTime) {
      throw new RangeError("pacing time must be monotonic");
    }
  }
}
