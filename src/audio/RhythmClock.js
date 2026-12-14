const JUDGEMENT_WINDOWS = Object.freeze({
  perfectMs: 150,
  goodMs: 300,
  boundaryEpsilonMs: 1e-7,
});

export class RhythmClock {
  constructor({ bpm = 125 } = {}) {
    if (!Number.isFinite(bpm) || bpm <= 0) throw new RangeError("bpm must be a finite positive number");
    this.bpm = bpm;
    this.beatDuration = 60 / bpm;
    this.reset();
  }

  start(nowSeconds) {
    this.#assertTime(nowSeconds);
    this.origin = nowSeconds;
    this.pausedAt = null;
    this.pausedDuration = 0;
    this.started = true;
    return this.snapshot(nowSeconds);
  }

  pause(nowSeconds) {
    this.#assertRunning();
    this.#assertTime(nowSeconds);
    if (this.pausedAt === null) this.pausedAt = nowSeconds;
    return this.snapshot(nowSeconds);
  }

  resume(nowSeconds) {
    this.#assertRunning();
    this.#assertTime(nowSeconds);
    if (this.pausedAt !== null) {
      if (nowSeconds < this.pausedAt) throw new RangeError("resume time cannot precede pause time");
      this.pausedDuration += nowSeconds - this.pausedAt;
      this.pausedAt = null;
    }
    return this.snapshot(nowSeconds);
  }

  stop() {
    this.started = false;
    this.pausedAt = null;
  }

  reset() {
    this.origin = null;
    this.pausedAt = null;
    this.pausedDuration = 0;
    this.started = false;
  }

  getBeatInfo(nowSeconds) {
    this.#assertRunning();
    this.#assertTime(nowSeconds);
    const effectiveNow = this.pausedAt === null ? nowSeconds : this.pausedAt;
    const elapsed = Math.max(0, effectiveNow - this.origin - this.pausedDuration);
    const beatPosition = elapsed / this.beatDuration;
    const nearestBeat = Math.round(beatPosition);
    const offsetMs = (beatPosition - nearestBeat) * this.beatDuration * 1000;
    return Object.freeze({
      elapsedSeconds: elapsed,
      beatPosition,
      beatIndex: nearestBeat,
      phase: ((beatPosition % 1) + 1) % 1,
      offsetMs,
    });
  }

  judge(nowSeconds) {
    const beat = this.getBeatInfo(nowSeconds);
    const distance = Math.abs(beat.offsetMs);
    const epsilon = JUDGEMENT_WINDOWS.boundaryEpsilonMs;
    let judgement = "OFFBEAT";
    if (distance <= JUDGEMENT_WINDOWS.perfectMs + epsilon) judgement = "PERFECT";
    else if (distance <= JUDGEMENT_WINDOWS.goodMs + epsilon) judgement = "GOOD";
    return Object.freeze({ judgement, offsetMs: beat.offsetMs, beatIndex: beat.beatIndex });
  }

  snapshot(nowSeconds) {
    if (!this.started) return Object.freeze({ started: false, paused: false, bpm: this.bpm });
    const beat = this.getBeatInfo(nowSeconds);
    return Object.freeze({
      started: true,
      paused: this.pausedAt !== null,
      bpm: this.bpm,
      ...beat,
    });
  }

  #assertRunning() {
    if (!this.started) throw new Error("RhythmClock has not been started");
  }

  #assertTime(value) {
    if (!Number.isFinite(value) || value < 0) throw new RangeError("time must be a finite non-negative number");
  }
}
