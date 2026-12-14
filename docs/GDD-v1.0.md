# NEON//TYPE — Cyberpunk Rhythm Hacking
## Game Design Document v1.0

- **Project:** NEON//TYPE
- **Genre:** Rhythm Typing / Cyberpunk Arena Combat
- **Document status:** Design baseline
- **Version:** GDD v1.0
- **Date:** 2026-12-14
- **Target platform:** Desktop and mobile browsers
- **Technology baseline:** HTML5, CSS3, Vanilla JavaScript, Canvas 2D, Web Audio API

---

## 1. High Concept

NEON//TYPE is a fast, readable, single-player cyberpunk arena game in which the player types tactical command words to fight hostile programs. Typing determines whether an action succeeds; musical timing determines how efficiently it executes. Players must identify threats, select the right command, maintain rhythm, and manage defensive resources to survive an escalating three-minute encounter.

**Player fantasy:** become a neural-linked hacker who turns typing speed and rhythmic precision into combat power.

**Core promise:** every completed command is an action in combat; every accurate beat makes that action stronger.

## 2. Product Goals

1. Transform the existing rhythm-typing prototype into a complete, replayable arcade combat game.
2. Make the relationship between typing, rhythm, and combat immediately understandable.
3. Deliver a satisfying three-minute session with a clear win/loss condition.
4. Keep the implementation approachable for continuous AI-assisted development.
5. Preserve the current browser-native technology and the existing audio, rhythm, and visual foundations.

### Non-goals for the initial playable version

- Online multiplayer, accounts, backend services, or cloud saves.
- 3D rendering or migration to a heavyweight game engine.
- Full campaign, branching narrative, or procedural world generation.
- Large equipment inventories, complex crafting, or extensive meta-progression.
- A general-purpose game framework unrelated to NEON//TYPE.

## 3. Setting and Narrative

The year is 2089. The city network is governed by ORACLE, a central intelligence that classifies independent human thought as a security threat. The underground collective GHOST PROTOCOL attacks ORACLE's defensive network through isolated intrusion arenas.

The player is a newly linked operator. Each arena is a live security subsystem. Hostile programs manifest as enemy processes; typed words are executable intrusion commands. A run represents one attempt to breach and survive the subsystem.

Narrative delivery should remain lightweight in the arcade release: short intro text, enemy identity labels, boss callouts in later versions, and concise result messages.

## 4. Design Pillars

### 4.1 Typing is combat
The player must complete command words. Correct input advances the command; incorrect input creates a meaningful penalty. A completed command resolves one combat action.

### 4.2 Rhythm is efficiency
The completion moment is judged against the authoritative beat clock. Better timing increases damage or defensive output and rewards energy. Rhythm should reward precision without making basic typing feel impossible.

### 4.3 Threat selection is tactical
Enemies have distinct behaviors and defenses. The player must decide whether to attack, break a shield, or protect themselves, and must prioritize threats before they reach the player.

### 4.4 Builds create replay value
The initial release establishes a small, understandable resource loop. Overdrive, upgrades, and roguelite choices can expand it later without destabilizing the combat core.

### 4.5 Arcade feedback is immediate
Every hit, command completion, rhythm judgement, enemy defeat, player hit, and phase transition needs clear visual and audio feedback.

## 5. Core Gameplay Loop

1. **Enemy Spawn:** an enemy enters the arena with a visible command and health/defense state.
2. **Identify Threat:** read its type and behavior.
3. **Select Target:** begin typing a command to lock onto a target, or explicitly select one when that interaction is introduced.
4. **Type Command:** enter the displayed command accurately.
5. **Rhythm Judgement:** judge the command completion against the beat clock.
6. **Apply Combat Effect:** resolve damage, shield break, or player defense through the combat system.
7. **Gain Resources:** earn score and energy from successful execution.
8. **Escalate:** enemy composition and pressure increase over the run.
9. **Win or Lose:** survive and clear the encounter, or lose all player health.
10. **Review Results:** inspect performance and restart.

## 6. Session and Difficulty

- Target run length: approximately 180 seconds.
- Initial tempo: 125 BPM.
- Meter: 4/4.
- Beat duration: 480 ms.
- Bar duration: 1.92 seconds.
- Baseline difficulty: Medium.
- Difficulty should rise through spawn cadence and enemy composition, not by silently changing the rhythm window during a run.

Suggested encounter pacing:

| Time | Encounter intent |
|---|---|
| 0–30 s | Introduce SCOUT; teach basic ATTACK |
| 30–60 s | Add TANK; teach threat prioritization |
| 60–90 s | Introduce GUARDIAN; teach HACK |
| 90–120 s | Mix enemy types; require command choice |
| 120–150 s | Increase pressure and overlapping threats |
| 150–180 s | Final wave; test command and defense mastery |

The exact spawn schedule and counts are tuning data, not hard-coded rules in combat code.

## 7. Command System

The initial command set contains three action types.

| Command | Purpose | Resolution |
|---|---|---|
| ATTACK | Damage a hostile target | Applies rhythm-scaled attack damage |
| HACK | Disable or remove enemy protection | Removes enemy shield; required to expose a shielded GUARDIAN to ATTACK |
| SHIELD | Protect the player | Adds player shield up to the configured maximum |

Commands are semantic actions, not merely different words in a shared score counter. The command type must be explicit in the command definition and must resolve through the combat system.

The GUARDIAN's active shield completely blocks ATTACK: an ATTACK against a shielded GUARDIAN causes no shield or HP damage. Only HACK reduces that shield. Once the shield reaches zero, normal ATTACK damage applies. A blocked ATTACK is still a completed command: it increments command completion and combo, and grants the normal score and rhythm-energy reward, but it has no combat damage effect. This makes HACK the required tactical counter rather than an optional, weaker alternative.

The word library should provide multiple words per command category, with controlled length and difficulty. Words should be selected to avoid ambiguous target locking where possible.

### Typing rules

- A command advances only when the next expected character is entered.
- A wrong character does not advance progress and incurs the configured error penalty.
- The first matching input may lock a target when multiple targets are present; the UI must visibly communicate the lock.
- Completing the full command resolves exactly one action.
- A command may not resolve twice, including under repeated key events or frame timing edge cases.
- Input should ignore modifier shortcuts and non-letter keys unless a future command explicitly needs them.

## 8. Rhythm Rules

The rhythm clock is the single source of truth for beat timing. Rendering and UI may display its phase but must not independently calculate authoritative judgement.

Initial judgement windows:

| Judgement | Completion offset from nearest beat | Effect |
|---|---:|---|
| PERFECT | ±150 ms | 1.5× action output; 15 energy |
| GOOD | greater than 150 ms and up to ±210 ms | 1.0× action output; 10 energy |
| OFFBEAT | greater than ±210 ms | 0.8× action output; 5 energy |
| MISS | wrong input, timeout, or failed command | No successful action; apply penalty |

At the initial 125 BPM (480 ms per beat), judgement uses the nearest beat, so the maximum absolute offset is 240 ms. The ±210 ms GOOD ceiling therefore leaves a reachable 30 ms OFFBEAT region on either side of the midpoint. Boundary comparisons are inclusive at exactly ±150 ms for PERFECT and exactly ±210 ms for GOOD; values beyond those boundaries move to the next judgement band. Comparisons must be deterministic and covered by positive- and negative-offset automated tests.

The player is judged when a complete command is submitted, not on every individual letter. This keeps the central skill loop legible: type the command, then land its completion near the beat.

## 9. Player and Combat Resources

Initial tuning values are provisional and should live in configuration:

| Attribute | Initial value |
|---|---:|
| Player HP | 100 |
| Maximum player shield | 50 |
| Maximum energy | 100 |
| Base attack damage | 20 |
| HACK shield damage | 15 |
| SHIELD gain | 30 |

Player HP reaching zero causes DEFEAT. Shield absorbs incoming damage before HP according to one documented damage-resolution rule. Shield and energy must never exceed their configured maximums.

Energy is earned through rhythm execution. The initial playable release may display energy and use it for a simple Overdrive activation if that feature is included in the P1 scope; otherwise it remains a clearly defined resource reserved for the next increment. No UI element should imply a skill is available before its behavior exists.

## 10. Enemy Roster

Initial enemy archetypes:

| Enemy | HP | Shield | Contact/attack damage | Attack interval | Role |
|---|---:|---:|---:|---:|---|
| SCOUT | 30 | 0 | 8 | 4 s | Fast, fragile pressure |
| TANK | 100 | 0 | 15 | 6 s | Slow, durable priority target |
| GUARDIAN | 60 | 40 | 10 | 5 s | Protected unit; encourages HACK |

Enemy behavior must be data-driven. HP, shield, damage, and attack interval belong in enemy configuration rather than scattered conditionals.

### Enemy behavior

- **SCOUT:** low durability and short attack interval; punishes neglect.
- **TANK:** high durability and high damage; demands sustained focus.
- **GUARDIAN:** starts protected; its shield blocks ATTACK entirely. HACK is required to remove the shield before ATTACK can damage HP.

The exact movement, attack telegraph, and target interaction are implementation details governed by the readability requirement: the player must understand which enemy is threatening them and why.

## 11. Scoring, Combo, and Feedback

The score should reward completed commands, rhythm precision, and survival. Combo increases through successful command completions and resets according to documented failure rules. Score arithmetic must be centralized and testable.

The HUD should show at minimum:
- Player HP and shield.
- Energy, if present in the current build.
- Score and current/best combo.
- Active enemy count and readable enemy health/defense.
- Current target and command progress.
- Rhythm phase and latest judgement.
- Remaining encounter time or wave/phase.

Feedback requirements:
- PERFECT, GOOD, OFFBEAT, and MISS are visually distinct.
- ATTACK, HACK, and SHIELD have distinct effects.
- Enemy damage, shield break, defeat, and player damage are visible.
- Critical state changes must not rely on color alone; use labels, shapes, or motion as well.

## 12. Victory, Defeat, and Results

- **VICTORY:** the final encounter is cleared and the player remains alive.
- **DEFEAT:** player HP reaches zero.
- A run must terminate once and only once.
- Result screen should include score, kills, accuracy, Perfect rate, best combo, incoming damage, HP damage taken, shield damage absorbed, survival time, and rank.
- Restart must reset every run-scoped state, timer, scheduled callback, input lock, enemy, and effect without accumulating listeners or audio schedulers.

## 13. UX and Accessibility

- Desktop keyboard is the primary input method.
- Mobile input may use an on-screen keyboard or touch-friendly letter controls.
- Maintain legible contrast against the animated arena.
- Respect reduced-motion preferences where practical; provide a reduced screen-shake option.
- Audio starts only after a user gesture and must handle browser AudioContext restrictions.
- Provide a visible audio failure or unsupported-browser message rather than leaving the start button inert.

## 14. Technical Direction

The initial game remains browser-native:
- HTML5 for document and controls.
- CSS3 for overlays and HUD layout.
- Vanilla JavaScript with ES Modules as code organization grows.
- Canvas 2D for arena rendering and effects.
- Web Audio API for synthesized soundtrack and sound effects.

The existing single-file prototype is the behavioral baseline, not a reason to preserve a monolithic structure indefinitely. Refactor incrementally while keeping the game runnable after each stage.

## 15. Release Scope

### Initial playable release (v0.2)
- Complete combat loop, player health/shield, enemy health, three commands, target selection, rhythm-scaled resolution, enemy attacks, victory/defeat, HUD, and results.
- At least three enemy archetypes and a three-minute encounter.
- Automated tests for core rules.

### Later releases
- v0.3: boss encounter, richer combat feedback, Overdrive depth.
- v0.4: roguelite upgrades and run variation.
- v0.5: campaign structure and narrative progression.
- v0.6: expanded enemy, command, and arena content.
- v0.8: meta progression and long-term goals.
- v1.0: content-complete release candidate, accessibility and balance pass.

## 16. Success Criteria

The game is successful at this stage when:
1. A new player can understand ATTACK, HACK, SHIELD, and rhythm judgement without external explanation.
2. A full run can be won or lost and restarted reliably.
3. Enemy types create different tactical priorities.
4. Rhythm precision produces a noticeable but fair advantage.
5. The game remains responsive on target desktop browsers at 60 FPS under the intended enemy/effect load.
6. Core combat and rhythm rules are independently testable.
