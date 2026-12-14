# M2 — Command System

- **Milestone:** M2 — Command System
- **Branch:** `feat/m2-command-system`
- **Base:** M1 merge commit `774d87f86caa8913887940b8298d9789aefa2ad4`
- **Status:** In progress
- **Design authority:** GDD v1.0 §7–8; Implementation Specification v0.2 §6–7 and §10

## 1. Goal

Connect deterministic typing progress, stable target locking, authoritative rhythm judgement, and the M1 `CombatSystem` into one command-resolution pipeline.

M2 does not replace the existing Canvas/audio prototype. It adds independently testable ES modules first; browser input/rendering integration and manual browser acceptance remain explicit acceptance work and must not be inferred from unit-test success.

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

## 4. Rhythm timing note — design decision required

At 125 BPM, one beat is 480 ms. When judgement is measured against the *nearest* beat, the maximum possible absolute offset is half a beat: 240 ms.

The current GDD/implementation table defines GOOD through ±300 ms and OFFBEAT only beyond ±300 ms. Therefore OFFBEAT is mathematically unreachable under nearest-beat judgement at 125 BPM. M2 currently preserves the written ±150/±300 thresholds and includes a regression test documenting this contradiction; it does not silently invent a new balance window.

Before M2 is finalized, choose one explicit rule:
- Narrow the GOOD window to a value below 240 ms (recommended starting proposal: ±210 ms), making OFFBEAT reachable near the midpoint between beats; or
- Change the judgement reference model (for example, judge against a scheduled target beat rather than the nearest beat) and update the UX/spec accordingly.

The GDD and implementation specification must be updated together with boundary tests after this decision.

## 5. Current implementation boundary

Implemented on this branch:
- Word library and semantic action mapping.
- Deterministic typing progress and one-shot completion.
- First-correct-character target lock.
- Rhythm clock with BPM, signed nearest-beat offset, threshold epsilon, and pause/resume.
- Command orchestration into M1 CombatSystem.
- Browser keyboard and mobile letter input routed through CommandSystem in `index.html`.
- Prototype falling words now represent ATTACK / HACK / SHIELD command words; score, combo, energy, and combat effects resolve at full-word completion rather than per character.
- A lightweight enemy status panel and visible current command/target indicator.
- RhythmClock starts from the same `beatOrigin` as the Web Audio scheduler.
- Native Node tests for typing, targeting, timing, and command-to-combat resolution; CI also syntax-checks the inline browser module.

Not yet accepted:
- Manual browser verification of command selection, target lock visibility, full-word completion, AudioContext alignment, mobile input, and restart.
- Resolution of the documented OFFBEAT timing-window contradiction.
- Enemy attack scheduling and richer arena behavior remain later milestone work, not silently included in M2.

## 6. M2 exit criteria

- [ ] Rhythm window contradiction resolved and documented in GDD + implementation spec.
- [x] Browser keyboard/mobile input routes through CommandSystem; legacy per-character combat scoring has been removed.
- [x] ATTACK/HACK target lock and command progress are surfaced in the browser UI.
- [x] SHIELD resolves without an enemy target.
- [x] Rhythm is judged only once on full-word completion using AudioContext time.
- [x] CombatSystem remains the only combat-stat mutation authority.
- [x] Automated tests cover timing, wrong/non-letter input, target invalidation, one-shot completion, and all three actions.
- [ ] Rhythm window contradiction is resolved and documented in GDD + implementation spec.
- [ ] User completes browser acceptance on the supported browser/device baseline.
