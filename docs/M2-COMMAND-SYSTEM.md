# M2 — Command System

- **Milestone:** M2 — Command System
- **Branch:** `feat/m2-command-system`
- **Base:** M1 merge commit `774d87f86caa8913887940b8298d9789aefa2ad4`
- **Status:** Accepted
- **Design authority:** GDD v1.0 §7–8; Implementation Specification v0.2 §6–7 and §10

## 1. Goal

Connect deterministic typing progress, stable target locking, authoritative rhythm judgement, and the M1 `CombatSystem` into one command-resolution pipeline.

M2 adds independently testable ES modules and integrates browser keyboard/mobile input and rendering into the existing Canvas/audio prototype. Automated tests and manual browser acceptance are recorded as separate evidence; unit-test success alone is not treated as browser acceptance.

## 2. Resolution contract

A command follows this one-way flow:

```text
WordLibrary -> TypingSystem -> TargetingSystem
                           -> RhythmClock.judge(completionTime)
                           -> CombatSystem.resolveCommand(...)
```

Rules:

1. A command definition maps one stable word to exactly one semantic action: `ATTACK`, `HACK`, or `SHIELD`.
2. Only the next expected A–Z character advances typing progress.
3. Wrong letters do not advance progress. Non-letter input is ignored by the typing core.
4. The first correct character of an ATTACK/HACK command locks the first valid target in the caller-provided priority order. An incorrect first key must not acquire a target.
5. A target lock remains stable for the command. If the target is no longer valid at completion, the command does not silently retarget.
6. SHIELD does not require an enemy target.
7. Rhythm judgement is requested exactly once, only after the full word is completed.
8. A completed command is passed to M1 `CombatSystem.resolveCommand` exactly once with a unique command ID.
9. Typing, targeting, and rhythm modules never mutate HP, shield, energy, score, or combo.
10. The caller supplies timestamps from the same audio-time domain used by the audio scheduler. UI wall-clock time is not authoritative.

## 3. Modules

| Module | Responsibility |
|---|---|
| `src/typing/WordLibrary.js` | Validated word-to-action definitions and unique command IDs |
| `src/typing/TypingSystem.js` | Character validation, progress, one-shot completion |
| `src/typing/TargetingSystem.js` | First-valid-target lock, stable target identity, invalidation |
| `src/audio/RhythmClock.js` | BPM-derived beat position, pause/resume, completion judgement |
| `src/typing/CommandSystem.js` | Orchestrates typing, target lock, rhythm, and M1 combat |

The initial command words are deliberately unique by first letter:
- `STRIKE` → ATTACK
- `BREACH` → HACK
- `GUARD` → SHIELD

They are starter data, not a final content library.

## 4. Rhythm judgement contract

The approved initial tempo is 125 BPM (480 ms per beat). Judgement is measured against the nearest beat, so the maximum absolute offset is 240 ms.

- `PERFECT`: absolute offset ≤ 150 ms.
- `GOOD`: absolute offset > 150 ms and ≤ 210 ms.
- `OFFBEAT`: absolute offset > 210 ms, up to the 240 ms midpoint.
- `MISS`: wrong input, timeout, or failed command; no successful command is resolved.

Exactly 150 ms belongs to PERFECT; exactly 210 ms belongs to GOOD. Automated tests cover both positive and negative boundaries, the midpoint, and beat wraparound. The same contract is recorded in GDD v1.0 and Implementation Specification v0.2. The 210 ms GOOD ceiling was explicitly approved by the project owner.

## 5. Implemented scope

- Word library and semantic action mapping.
- Deterministic typing progress and one-shot completion.
- First-correct-character target lock.
- Rhythm clock with BPM, signed nearest-beat offset, threshold epsilon, and pause/resume.
- Command orchestration into M1 CombatSystem.
- Browser keyboard and mobile letter input routed through CommandSystem in `index.html`.
- Prototype falling words represent ATTACK / HACK / SHIELD command words; score, combo, energy, and combat effects resolve at full-word completion rather than per character.
- Lightweight enemy status panel and visible current command/target indicator.
- RhythmClock starts from the same `beatOrigin` as the Web Audio scheduler.
- Native Node tests cover typing, targeting, timing, and command-to-combat resolution; CI also syntax-checks the inline browser module.

## 6. Acceptance evidence

- [x] Automated tests: 34/34 Node tests passed on the final M2 HEAD.
- [x] Browser entry module syntax check passed on the final M2 HEAD.
- [x] Project owner reports manual browser acceptance passed for command selection, target lock visibility, full-word completion, AudioContext alignment, mobile input, and restart.
- [x] Rhythm judgement windows are consistent across GDD v1.0, Implementation Specification v0.2, RhythmClock, and positive/negative boundary tests.
- [x] CombatSystem remains the only combat-stat mutation authority.
- [x] SHIELD resolves without an enemy target.
- [x] Rhythm is judged once on full-word completion using AudioContext time.

## 7. Deferred to M3

Enemy attack scheduling, enemy AI, wave pacing, and the complete arena loop are intentionally outside M2 and remain subsequent milestone work.
