---
name: motion-design
description: Choreograph deterministic spline, spring, orbit, squash/stretch, and continuous morph/portal transitions cleanly by frame.
---
# Motion Design Skill

- **Purpose:** Engineer smooth, crisp motion graphics choreography grounded in physics and the 12 Principles of Animation.
- **Input / Output:** Input: beat choreography -> Output: `motionLayers` (`ObjectMotionLayer` presets from `motion-library.ts`), `MotionObjectSpec` tracks, `orbit`, `breathing`, `squashStretch`, `secondaryLag`, `cameraDirector`, and `ContinuousTransition` (`zoom-through`, `foreground-wipe`, `match-position`, `focus-shift`, `iris-portal`, `morph`, `scale-handoff`, `camera-zoom`).
- **Workflow:** Compose layered `primary` + `secondary` + `environmental` + `lighting` presets -> set `persistMotionPhase: true` across continuous `sceneGroupId` cuts -> drive camera across 100% of shot via `cameraDirector` or normalized `progress: 0..1` keys.
- **Decision Rules:** Every transform MUST be a pure deterministic function of `(frame, fps, seed)` supporting arbitrary random seek; squash/stretch preserves area (`sx * sy = 1`, `<= 0.16` for characters).
- **Good / Bad Examples:** Good: marble held by TomHưng seamlessly `scale-handoff`s into Sun radius reveal with crown follow-through bounce. Bad: linear snap cuts or shaking every object simultaneously.
- **Quality Checklist:** Deterministic pixel SHA-256 across random seeks; smooth velocity profiles (no unintended jumps); `T` emblem distortion = `0`.
- **References:** `src/visual/motion-engine/{math,scene-graph,transitions}.ts`, `docs/CINEMATIC_MOTION_BIBLE.md`.
- **Production Integration:** Compiled through `MotionSceneSpecSchema` and verified in Level 1/3 QA.
