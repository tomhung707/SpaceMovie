# PHASE 12C MOTION ARCHITECTURE REPORT

## 1. Runtime Version & Schema Expansion
- **Runtime:** `cosmic-motion-1.4.0` (`contracts/motion.schema.ts`).
- **Contract Additions:**
  - `MotionObjectKindSchema`: expanded to 48 declarative kinds (adding 11 cosmic diagram/optical/celestial kinds).
  - `TomHungMotionSchema`: expanded with 6 acting motions (`point-down`, `compare-two`, `orbit-companion`, `celebrate`, `hesitate`, `follow-object`) + `safeMarginPx`.
  - `KineticTextCueSchema`: added `layoutPreset` (`editorial-metric`, `rolling-counter`), `eyebrow`, `unitText`, `staggerFrames`, `nonOverlappingGroup`.
  - `CameraKeyframeSchema` / `CameraDirectorSpecSchema`: log-space zoom `[1e-16, 1e6]`, `directorMode`, `settleOvershoot`.
  - `RhythmicAudioPlanSchema`: `masteringPreset` (`shorts-14lufs`), breath pockets, and J/L transition timing.

## 2. Compiler -> Stage Declarative Pipeline
1. Authoring specifies `motionScene.recipeId` + `recipeParams` + explicit `objects`, `cameraDirector`, and `textCues` in `brief.json`.
2. `src/compiler/storyboard-builder.ts` validates layout moods and transition boundaries.
3. `src/compiler/timeline-compiler.ts` runs `materializeMotionShot` (via `resolveSceneRecipe`) without erasing explicitly authored overrides, forwards `rhythmicAudio`, and applies underscore bed defaults (`ambience: 0.025`, `score: 0.055`) when `rhythmicAudio` is active.
4. `src/visual/motion-engine/CosmicMotionStage.tsx` evaluates deterministic frame state from timebase `30fps`.

## 3. Cross-Topic Validation Gate (`>= 2` Distinct Topics)
From `out/phase12cd/metrics/recipe-registry-digest.json` and `camera-preset-digest.json` across the 3 rendered topics (`universe-regression`, `moon-same-face`, `saturn-float`):
- **Scene Recipes (`12` defined, `2` validated cross-topic):**
  - `validated` (`>= 2` topics): `scientific-scale-journey`, `light-travel-comparison`.
  - `candidate` (`< 2` topics): `planet-orbit-explanation`, `object-size-comparison`, `planetary-cross-section`, `time-evolution`, `hypothetical-scenario`, `scientific-cause-effect`, `force-vector-explanation`, `before-after-transform`, `mechanism-demonstration`, `myth-vs-fact`.
- **Camera Presets (`16` defined, `3` validated cross-topic):**
  - `validated`: `slow-push-in`, `pullback-reveal`, `macro-reveal`.
  - `candidate`: `extreme-scale-pullback`, `horizontal-pan`, `parallax-orbit-2d`, and 10 remaining presets.
- **Motion Presets (`13` tracked in library cross-topic audit, `4` validated):**
  - `validated`: `glow-breathing`, `earth-axial-spin`, `gentle-float`, `solar-corona-pulse`.
  - `candidate`: `galaxy-spiral-rotation`, `moon-tidal-lock`, `moon-phase-sweep`, `moon-libration-wobble`, `saturn-ring-rotation`, `saturn-ring-shimmer`, `comparison-shift`, `metric-bar-grow`, `density-buoyancy-bob`.
