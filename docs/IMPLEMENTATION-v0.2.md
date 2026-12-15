# NEON//TYPE — Implementation Specification v0.2
## From Rhythm Typing Prototype to Playable Cyberpunk Arena

- **Parent design:** [GDD v1.0](GDD-v1.0.md)
- **Version:** Implementation Specification v0.2
- **Date:** 2026-12-14
- **Status:** Proposed implementation baseline; acceptance requires browser testing

---

## 1. Objective

Turn the existing NEON//TYPE rhythm-typing prototype into a complete, replayable arena combat vertical slice. The player must be able to attack enemies, break defenses, protect themselves, survive enemy attacks, win or lose, inspect results, and restart.

This increment must preserve the current working foundations:
- 125 BPM / 4/4 audio scheduler.
- AudioContext-based synthesized music and effects.
- Beat timing and rhythm judgement.
- Keyboard typing interaction.
- Canvas perspective grid, particles, lasers, and screen feedback.

Do not rewrite the game from scratch. Refactor in small, verifiable steps and keep the project playable at each milestone.

## 2. Scope

### P0 — Required for the playable combat loop

1. Explicit game state lifecycle: READY, PLAYING, PAUSED, VICTORY, DEFEAT.
2. Player model with HP, shield, energy, and damage-taken statistics.
3. Enemy model with identity, type, HP, shield, attack behavior, and lifecycle.
4. Three semantic commands: ATTACK, HACK, SHIELD.
5. Command word definitions and deterministic typing progress.
6. Target locking and target visibility.
7. Rhythm judgement at command completion.
8. Combo, score, and energy updates.
9. Enemy attack scheduling and player damage resolution.
10. Win/lose conditions and one-shot run termination.
11. HUD for player, target, enemies, resources, and run state.
12. Result screen and reliable restart.
13. Automated tests for core rules.

### P1 — Complete the first arcade-quality pass

- Overdrive activation and clear energy spend/effect.
- SCOUT, TANK, and GUARDIAN behavior tuning and readable telegraphs.
- Enemy hit, shield-break, and death animations.
- Player hit feedback and improved sound cues.
- WaveDirector with the three-minute pacing profile.
- Difficulty curve based on enemy composition and spawn cadence.
- Basic settings for audio volume and reduced screen shake, if time permits.

### Explicitly out of scope for v0.2

- Multiple playable classes.
- Randomized roguelite upgrades.
- Multi-stage boss fight or full THE FIREWALL encounter.
- Campaign, map progression, and branching story.
- Online leaderboard, accounts, multiplayer, backend, or cloud save.
- Complex equipment/inventory systems.
- 3D engine migration or general-purpose framework work.

## 3. Runtime State Model

Allowed states:

| State | Meaning | Allowed transitions |
|---|---|---|
| READY | Menu/start screen; no active run | PLAYING |
| PLAYING | Simulation and input active | PAUSED, VICTORY, DEFEAT |
| PAUSED | Simulation frozen; audio policy applied | PLAYING, DEFEAT |
| VICTORY | Run successfully completed | READY |
| DEFEAT | Player has been defeated | READY |

Rules:
- All state transitions pass through GameState/Game.
- Only PLAYING advances combat timers, enemy behavior, wave progression, and run time.
- PAUSED must not continue to accumulate enemy attacks or spawn debt.
- VICTORY and DEFEAT are terminal for that run.
- A terminal transition is idempotent: repeated calls have no additional effects.
- Restart creates a clean run state and resets all run-scoped systems.

ESC should pause rather than silently end a run. If pause is not implemented in the first coding slice, ESC must not be wired to a misleading action.

## 4. Initial Configuration

All tuning values must be centralized in configuration files.

### Player

| Property | Value |
|---|---:|
| maxHp | 100 |
| startingHp | 100 |
| maxShield | 50 |
| startingShield | 0 |
| maxEnergy | 100 |
| startingEnergy | 0 |
| baseAttackDamage | 20 |
| hackDamage | 15 |
| shieldGain | 30 |

### Enemies

| Type | HP | Shield | Attack damage | Attack interval |
|---|---:|---:|---:|---:|
| SCOUT | 30 | 0 | 8 | 4 s |
| TANK | 100 | 0 | 15 | 6 s |
| GUARDIAN | 60 | 40 | 10 | 5 s |

### Rhythm and rewards

| Judgement | Window | Output multiplier | Energy reward |
|---|---:|---:|---:|
| PERFECT | ±150 ms | 1.5 | 15 |
| GOOD | >150 ms to ±210 ms | 1.0 | 10 |
| OFFBEAT | >210 ms (maximum ±240 ms) | 0.8 | 5 |
| MISS | Invalid/expired command | 0 | 0 |

The judgement function must define inclusive/exclusive boundaries explicitly. It must use the authoritative RhythmClock, not wall-clock timestamps from UI code.

## 5. Combat Resolution Contract

CombatSystem is the only authority allowed to mutate combat values.

### ATTACK
1. Validate that the run is PLAYING.
2. Validate the target exists and is alive.
3. Compute base damage × rhythm multiplier.
4. If the target has active protection, ATTACK is blocked completely and causes no shield or HP damage. For GUARDIAN, only HACK can reduce its shield. Once protection reaches zero, ATTACK applies rhythm-scaled damage to HP.
5. A blocked ATTACK remains a completed typed command: it increments command completion and combo and receives the normal score and rhythm-energy reward, but applies no combat damage.
6. Emit combat events for renderer/UI/audio feedback.
7. If target HP reaches zero, mark it defeated exactly once.

### HACK
1. Validate the target and command.
2. Apply HACK output to enemy shield or protection state.
3. For GUARDIAN, HACK is the only action that reduces the active shield; ATTACK cannot damage the shield or pass through it. Once shield reaches zero, normal ATTACK can damage HP.
4. HACK must not accidentally damage unrelated targets.
5. Emit shield-break/vulnerability events.

### SHIELD
1. Validate the run is PLAYING.
2. Apply rhythm-scaled shield gain to the player.
3. Clamp shield to maxShield.
4. Emit a player-shield event.

### Incoming damage
1. Resolve incoming damage against player shield first.
2. Apply remaining damage to HP.
3. Track total incoming damage, actual HP damage, and shield damage absorbed as separate statistics.
4. If HP reaches zero, request DEFEAT through GameState.
5. Ensure a single enemy attack event cannot be applied twice.

The exact interaction of HACK with an unshielded enemy is deliberate: HACK has no damage effect when no shield remains and does not replace ATTACK as the HP damage command. Enemy initial HP/shield values must be validated; an enemy initialized with zero HP is DEFEATED immediately.

## 6. Typing and Targeting Contract

TypingSystem owns text-entry progress only:
- Receives normalized key input.
- Validates the next expected character.
- Tracks command progress.
- Emits command-completed or input-error events.
- Does not mutate HP, shields, score, or energy.

TargetingSystem owns target selection:
- Selects/locks a valid target according to the chosen targeting policy.
- Exposes the current target to HUD and renderer.
- Clears or retargets when a target is defeated or invalid.
- Never applies combat effects.

WordLibrary owns command words and category metadata. Each word maps to one semantic action type and has stable identity.

## 7. Rhythm Contract

RhythmClock is the only authoritative source of beat position and completion judgement.
- It is driven from AudioContext time while audio is active.
- It exposes beat phase, nearest beat, and signed offset.
- It handles start, stop, pause/resume, and run reset without duplicate schedulers.
- It does not award score, energy, or damage.
- Audio scheduling and visual beat display must share the same timing origin.

Rhythm judgement is calculated once when a command completes against the nearest beat. At the initial 125 BPM, a beat is 480 ms and the maximum absolute nearest-beat offset is 240 ms. The judgement windows are:
- PERFECT: absolute offset ≤ 150 ms.
- GOOD: absolute offset > 150 ms and ≤ 210 ms.
- OFFBEAT: absolute offset > 210 ms (up to the 240 ms nearest-beat midpoint).
- MISS: wrong input, timeout, or failed command; it does not enter the successful rhythm judgement bands.

The boundaries are inclusive at exactly 150 ms and 210 ms respectively. RhythmClock uses a small numeric epsilon only to absorb floating-point representation noise at a boundary; it must not materially widen the windows. Tests cover positive and negative offsets immediately before, at, and after each threshold, plus midpoint and beat wraparound.

## 8. Enemy AI and Wave Direction

Enemy behavior must be separated from rendering. Enemy updates produce intent/events; CombatSystem applies damage.

Initial behavior:
- SCOUT attacks frequently and has low HP.
- TANK attacks slowly but deals heavy damage.
- GUARDIAN has an initial shield that fully blocks ATTACK; HACK is required to remove it before normal ATTACK can damage HP.

WaveDirector controls spawn timing and composition for a nominal 180-second run. It must not directly mutate enemy/player combat statistics. It requests spawns through EnemyFactory/Game.

Suggested pacing profile:

| Run time | Composition |
|---|---|
| 0–30 s | SCOUT introduction |
| 30–60 s | SCOUT + TANK |
| 60–90 s | GUARDIAN introduction |
| 90–120 s | Mixed roster |
| 120–150 s | Increased pressure |
| 150–180 s | Final wave |

Spawn count, maximum simultaneous enemies, and cadence must be configuration-driven. The game must not become unwinnable through unbounded enemy accumulation.

## 9. Proposed Module Boundaries

Refactor from the current single-file prototype toward ES Modules. Do not create empty abstraction layers without a current consumer.

```text
src/
  main.js
  core/
    Game.js
    GameLoop.js
    GameState.js
    EventBus.js
  audio/
    AudioEngine.js
    RhythmClock.js
  input/
    InputManager.js
  typing/
    TypingSystem.js
    TargetingSystem.js
    WordLibrary.js
  combat/
    CombatSystem.js
    DamageSystem.js
    SkillSystem.js
  entities/
    Player.js
    Enemy.js
    EnemyFactory.js
  spawning/
    WaveDirector.js
  rendering/
    Renderer.js
    Background.js
    Effects.js
  ui/
    HUD.js
    MainMenu.js
    ResultScreen.js
  config/
    GameConfig.js
    EnemyConfig.js
    WordConfig.js
tests/
  rhythm.test.js
  typing.test.js
  combat.test.js
  game-state.test.js
```

### Dependency rules

- Renderer reads state and draws; it never mutates combat data.
- UI dispatches intents/events; it never writes Enemy HP or Player HP directly.
- AudioEngine schedules audio; it does not decide game outcomes.
- RhythmClock provides timing; it does not award rewards.
- TypingSystem tracks input; it does not apply damage.
- TargetingSystem selects targets; it does not apply damage.
- Enemy AI produces attack intents; CombatSystem resolves them.
- CombatSystem is the sole entry point for combat-stat mutations.
- GameState owns lifecycle transitions.
- Configuration owns balance values; gameplay modules must not duplicate constants.

## 10. Event and Data Flow

Typical successful command:

```text
Keyboard
  -> InputManager
  -> TypingSystem
  -> CommandCompleted(action, target)
  -> RhythmClock.judge(completionTime)
  -> CombatSystem.resolve(action, target, judgement)
  -> GameState / Entity state updated
  -> Events emitted
  -> HUD + Renderer + Audio feedback
```

Events should carry stable entity IDs and immutable result payloads. Subscribers must be registered once and removed/disposed on restart or teardown.

## 11. HUD and Presentation Requirements

Required in v0.2:
- Player HP and shield bars.
- Energy display if energy is active.
- Score, combo, and accuracy.
- Active enemy list/arena entities with type, HP, and shield.
- Clear current-target indicator.
- Current command and typed progress.
- Beat phase and latest judgement.
- Run timer or wave/phase indicator.
- Pause and result overlays.

Maintain the established neon/cyberpunk visual language. The existing Canvas perspective grid, scanlines, particles, lasers, and synthesized soundtrack are assets to preserve and evolve, not replace.

## 12. Results and Run Reset

Result data:
- Final score.
- Enemies defeated.
- Accuracy.
- Perfect rate.
- Best combo.
- Damage taken.
- Survival time.
- Rank.

Reset checklist:
- Stop/dispose game loop and scheduled callbacks.
- Stop or reset audio scheduler without duplicate intervals.
- Reset RhythmClock origin and beat count.
- Clear enemies, projectiles, effects, particles, and command queues.
- Reset player stats, score, combo, accuracy counters, and run timer.
- Clear target lock and typing progress.
- Reset WaveDirector phase and spawn timer.
- Restore input/UI state.
- Ensure one active animation loop and one active audio scheduler after restart.

## 13. Automated Test Requirements

Tests should be deterministic and avoid depending on real browser audio timing where possible. Inject clock/time sources into rules that need time.

### Game state
- READY → PLAYING.
- PLAYING → PAUSED → PLAYING.
- PLAYING → VICTORY.
- PLAYING → DEFEAT.
- Terminal transition cannot execute twice.
- Restart resets state and does not duplicate loops/listeners.

### Typing and targeting
- Correct character advances once.
- Incorrect character does not advance.
- Non-letter/modifier input is ignored.
- Completing a command emits exactly one completion.
- Defeated target is cleared or retargeted.
- Target lock remains stable while valid.

### Rhythm
- PERFECT/GOOD/OFFBEAT threshold boundaries.
- Positive and negative offsets.
- Beat wraparound.
- Pause/resume and reset.
- Scheduler cannot duplicate after repeated start/restart.

### Combat
- ATTACK applies correct multiplier.
- Shield absorbs damage before HP.
- HACK removes GUARDIAN shield.
- SHIELD clamps at maxShield.
- Enemy death occurs once.
- Enemy attacks apply once.
- Player defeat occurs at zero HP.
- Score/energy/combo changes are deterministic.

### Wave and result
- Wave progression follows configured time.
- Spawn cap is respected.
- Victory and defeat each produce one result.
- Result metrics match run events.

## 14. Performance and Quality Targets

- Target desktop browsers: stable 60 FPS under the intended initial load.
- Initial arena target: approximately 3–5 active enemies; tune maximum based on actual profiling.
- Avoid per-frame DOM creation for high-frequency combat visuals.
- Reuse or pool short-lived visual effects if profiling shows allocation pressure.
- Avoid unbounded arrays, timers, or event listeners.
- Clamp frame delta to avoid large simulation jumps after tab suspension.
- Audio must handle autoplay restrictions, suspended contexts, and unsupported Web Audio API.
- UI must remain usable at common desktop and mobile viewport sizes.

## 15. Implementation Stages and Milestones

### Stage 0 — Baseline protection
- Confirm current main branch and working prototype.
- Record baseline behavior and preserve the working start/audio flow.
- Add minimal project documentation and a repeatable local run/test path.

### Stage 1 — Core architecture
- Introduce Game, GameLoop, GameState, and configuration.
- Move the current rhythm/audio/input/rendering behavior behind clear interfaces.
- Keep a runnable build; no gameplay feature expansion in this stage.

### Stage 2 — Combat core
- Add Player, Enemy, EnemyFactory, CombatSystem, and DamageSystem.
- Implement ATTACK, HACK, SHIELD and incoming damage.
- Add deterministic unit tests.

### Stage 3 — Typing and targeting
- Add typed command definitions and WordLibrary.
- Implement command progress, target lock, and one-shot completion.
- Connect command completion to RhythmClock and CombatSystem.

### Stage 4 — Enemy behavior
- **M3.1:** Add deterministic SCOUT/TANK/GUARDIAN attack scheduling; emit attack intents and resolve them only through CombatSystem; verify shield/HP damage and DEFEAT.
- **M3.2:** Add readable telegraphs, wind-up/cancellation policy, and archetype-specific behavior.
- Test cadence, damage, defeat, and restart behavior.

### Stage 5 — Arena and HUD
- Render enemies, health/shield states, player resources, target lock, and command progress.
- Preserve and extend current Canvas effects.

### Stage 6 — Wave Director
- Implement the three-minute pacing profile.
- Tune spawn cadence and simultaneous enemy cap.
- Verify a run can be completed and remains fair.

### Stage 7 — Results and polish
- Implement victory/defeat results and complete reset.
- Add feedback, sound polish, responsive layout, and performance pass.
- Run full automated tests and manual browser acceptance.

### Milestones

| Milestone | Exit criteria |
|---|---|
| M1 — Combat Core | Player/enemy models, damage rules, three actions, state transitions, unit tests |
| M2 — Command System | Typing, target lock, rhythm judgement, one-shot combat resolution |
| M3 — Arena Loop | Enemy AI, wave pacing, HUD, win/lose conditions |
| M4 — Playable v0.2 | Results, restart, balance pass, automated + browser acceptance |

## 16. Acceptance Criteria

v0.2 is accepted only when all of the following are true:

1. The game starts reliably after a user gesture and handles audio initialization failure visibly.
2. The player can execute ATTACK, HACK, and SHIELD through typed commands.
3. Rhythm judgement changes action output and rewards deterministically.
4. SCOUT, TANK, and GUARDIAN have distinct, testable behavior.
5. Enemy attacks reduce shield/HP according to the documented rule.
6. Player death produces DEFEAT; clearing the final encounter produces VICTORY.
7. Results show the required metrics.
8. Restart resets all state and does not duplicate timers, schedulers, or event listeners.
9. Automated tests cover state, rhythm, typing, targeting, combat, and wave rules.
10. Manual browser testing confirms keyboard input, audio, HUD, layout, and a complete run.
11. The game remains responsive at the target performance level on the agreed browser/device baseline.

Passing unit tests alone does not constitute browser acceptance. Any untested browser behavior must be reported as unverified.

## 17. Development Rules

- Work in small, reviewable commits.
- Keep main runnable; implement on a feature branch and integrate only after review.
- Do not silently change GDD-level gameplay rules during implementation; update the specification and tests together.
- Avoid premature generic frameworks and unnecessary dependencies.
- Prefer explicit data contracts and deterministic tests.
- Do not claim a feature is complete without corresponding tests and browser evidence.
- Preserve existing working behavior unless a deliberate, documented change is approved.

## 18. Immediate Next Work

M1 — Combat Core and M2 — Command System are implemented and merged. Continue with **M3.1 — Enemy AI** on a feature branch: deterministic per-enemy attack cadence, immutable attack intents, CombatSystem-only incoming damage resolution, player HP/shield HUD, defeat handling, and restart-safe scheduling.

Do not combine M3.1 with telegraph animation, WaveDirector, or a broad rendering refactor. Those remain separate slices. The existing single-file browser prototype remains the runnable integration surface while the rules continue to be extracted into independently testable ES modules.
