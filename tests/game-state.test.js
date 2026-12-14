import test from "node:test";
import assert from "node:assert/strict";
import { GameState } from "../src/core/GameState.js";

test("starts, pauses, resumes, and terminates a run", () => {
  const state = new GameState();
  assert.equal(state.value, "READY");
  assert.equal(state.start(), true);
  assert.equal(state.pause(), true);
  assert.equal(state.resume(), true);
  assert.equal(state.win(), true);
  assert.equal(state.value, "VICTORY");
});

test("rejects invalid transitions and keeps terminal states stable", () => {
  const state = new GameState();
  assert.equal(state.pause(), false);
  assert.equal(state.defeat(), false);
  state.start();
  state.defeat();
  assert.equal(state.start(), false);
  assert.equal(state.win(), false);
  assert.equal(state.value, "DEFEAT");
});

test("allows a terminal run to reset to READY", () => {
  const state = new GameState();
  state.start();
  state.win();
  assert.equal(state.reset(), true);
  assert.equal(state.value, "READY");
});

test("rejects unknown states", () => {
  assert.throws(() => new GameState("BROKEN"), /Unknown game state/);
  assert.throws(() => new GameState().transition("BROKEN"), /Unknown game state/);
});
