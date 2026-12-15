import test from "node:test";
import assert from "node:assert/strict";
import { PacingDirector } from "../src/pacing/PacingDirector.js";

test("starts in PREPARE and enables the command exactly at the preparation boundary", () => {
  const pacing = new PacingDirector();
  assert.equal(pacing.snapshot().phase, "IDLE");
  assert.equal(pacing.start("cmd-1", 10).ok, true);
  assert.equal(pacing.snapshot().phase, "PREPARE");
  assert.deepEqual(pacing.update(11.799), []);
  const events = pacing.update(11.8);
  assert.equal(events.length, 1);
  assert.equal(events[0].type, "COMMAND_READY");
  assert.equal(events[0].phase, "ACTIVE");
  assert.equal(events[0].at, 11.8);
});

test("ACTIVE is completion-driven and never times out a slow typist", () => {
  const pacing = new PacingDirector();
  pacing.start("cmd-1", 0);
  pacing.update(1.8);
  assert.deepEqual(pacing.update(120), []);
  assert.equal(pacing.snapshot().phase, "ACTIVE");
  assert.equal(pacing.snapshot().commandId, "cmd-1");
});

test("rejects completion for the wrong command or a command that is not active", () => {
  const pacing = new PacingDirector();
  assert.equal(pacing.complete("cmd-1", 0).reason, "command-not-active");
  pacing.start("cmd-1", 0);
  pacing.update(1.8);
  assert.equal(pacing.complete("cmd-other", 2).reason, "command-id-mismatch");
  assert.equal(pacing.snapshot().phase, "ACTIVE");
});

test("completion transitions through RESOLVE and REST before preparing the next command", () => {
  const pacing = new PacingDirector();
  pacing.start("cmd-1", 0);
  pacing.update(1.8);
  assert.equal(pacing.complete("cmd-1", 2, "cmd-2").ok, true);
  assert.equal(pacing.snapshot().phase, "RESOLVE");

  const resolveEvents = pacing.update(2.449);
  assert.deepEqual(resolveEvents, []);
  const restEvents = pacing.update(2.45);
  assert.equal(restEvents[0].phase, "REST");
  assert.equal(pacing.snapshot().commandId, "cmd-1");

  assert.deepEqual(pacing.update(4.049), []);
  const prepareEvents = pacing.update(4.05);
  assert.equal(prepareEvents[0].phase, "PREPARE");
  assert.equal(pacing.snapshot().commandId, "cmd-2");
  assert.deepEqual(pacing.update(5.85).map(event => event.type), ["COMMAND_READY"]);
  assert.equal(pacing.snapshot().phase, "ACTIVE");
});

test("opens an idle command slot when no next command was queued", () => {
  const pacing = new PacingDirector();
  pacing.start("cmd-1", 0);
  pacing.update(1.8);
  pacing.complete("cmd-1", 2);
  pacing.update(2.45);
  const events = pacing.update(4.05);
  assert.equal(events[0].type, "COMMAND_SLOT_OPENED");
  assert.equal(pacing.snapshot().phase, "IDLE");
});

test("large updates process each required timed phase boundary once in chronological order", () => {
  const pacing = new PacingDirector();
  pacing.start("cmd-1", 0);
  pacing.update(1.8);
  pacing.complete("cmd-1", 2, "cmd-2");
  const events = pacing.update(20);
  assert.deepEqual(events.map(event => event.phase), ["REST", "PREPARE", "ACTIVE"]);
  assert.deepEqual(events.map(event => event.at), [2.45, 4.05, 5.85]);
  assert.equal(pacing.snapshot().phase, "ACTIVE");
  assert.equal(pacing.snapshot().commandId, "cmd-2");
});

test("rejects non-monotonic simulation time", () => {
  const pacing = new PacingDirector();
  pacing.start("cmd-1", 5);
  assert.throws(() => pacing.update(4), /monotonic/);
  pacing.update(6.8);
  assert.throws(() => pacing.complete("cmd-1", 6.7), /monotonic/);
});

test("reset clears phase and command identities for a clean restart", () => {
  const pacing = new PacingDirector();
  pacing.start("cmd-1", 0);
  pacing.update(1.8);
  pacing.complete("cmd-1", 2, "cmd-2");
  pacing.reset();
  assert.deepEqual(pacing.snapshot(), {
    phase: "IDLE",
    commandId: null,
    nextCommandId: null,
    phaseStartedAt: 0,
    config: pacing.config,
  });
  assert.equal(pacing.start("new-run-command", 0).ok, true);
});

test("rejects invalid phase durations", () => {
  assert.throws(() => new PacingDirector({ prepareSeconds: 0 }), /greater than zero/);
  assert.throws(() => new PacingDirector({ restSeconds: -1 }), /non-negative/);
});
