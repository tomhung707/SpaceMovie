# Task Queue — Codex Visual (`worker/visual`, `D:\studio-visual`) — Phase 11C: Cinematic Motion Engine, Reusable Animation Library & Style Explorer

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `tests/visual/`

## Strict Boundaries
- Read `contracts/motion.schema.ts`, `contracts/motion-library.schema.ts`, `contracts/visibility.ts`, `docs/PHASE11C_ROOT_CAUSE_AUDIT.md`, and `docs/PHASE11C_REFERENCE_MOTION_BREAKDOWN.md`.
- **DO NOT** edit `contracts/`, `src/compiler/`, `src/composition/`, `src/audio/`, `src/render/`, `src/qa/`, `projects/`, `docs/`, `skills/`, or `assets/audio.registry.json`.
- **DO NOT** copy any Lemo-Opuscar proprietary assets, Orbi mascot, or CC BY-NC-SA prompts/docs. Only implement clean, original TypeScript/SVG algorithms.
- **DO NOT** alter `tomhung-cosmic-v1` silhouette (`#FFFFFF` asymmetric body, `#101219` `T` emblem, `#FFD42A` two-peak crown, small limbs — no eyes/mouth/hair) or `candidate` status.
- Preserve all legacy 2D styles (`stickman-v1`, `flat-cartoon-v1`, `paper-cutout-v1`) and HD-2D (`cinematic-pixel-v1`).

## Tasks

### 1. Reusable Motion Library (`src/visual/motion-engine/motion-library.ts`)
- Export `MOTION_PRESET_REGISTRY` containing versioned `MotionPresetMetadata` entries across categories (`celestial`, `orbital`, `atmospheric`, `gravitational`, `energy`, `diagram`, `character`, `secondary`, `environmental`, `lighting`, `interaction`) and loop modes (`continuous`, `ping-pong`, `one-shot`, `event-triggered`, `track-following`, `procedural`).
- Include presets for Earth (`earth-axial-spin`, `cloud-band-drift`, `day-night-terminator-sweep`), Sun/Stars (`solar-corona-pulse`, `solar-plasma-shimmer`, `starfield-twinkle`), Moon (`moon-tidal-lock`, `moon-phase-sweep`, `moon-libration-wobble`), Black Hole (`accretion-disk-spin`, `infall-particle-spiral`, `gravitational-lensing-shimmer`, `tidal-stretch`), Galaxy (`galaxy-spiral-rotation`), Saturn (`saturn-ring-rotation`, `saturn-ring-shimmer`), Asteroid/Comet (`asteroid-tumble`, `comet-tail-stream`), Nebula (`nebula-drift`), Diagram (`diagram-draw-on`, `wave-pulse-propagate`, `vector-flow-pulse`, `metric-bar-grow`), Secondary/Character (`gentle-float`, `breathe-scale`, `orbit-follow`, `squash-pop`, `pendulum-sway`, `discovery-anticipation`).
- Implement `getMotionPreset(id)`, `listMotionPresets(filter?)`, `evaluateMotionLayer(layer, ctx)` and `composeMotionLayers(layers, ctx)` producing BOTH:
  - additive/multiplicative delta transform (`dx`, `dy`, `scaleX`, `scaleY`, `rotationDeg`, `opacityMul`) so multiple layers (`primary`, `secondary`, `environmental`, `lighting`, `interaction`) combine cleanly without overwriting one another; AND
  - procedural visual channels (`spinPhase`, `cloudPhase`, `pulse`, `glow`, `flare`, `bendStrength`, `stretch`, `drawProgress`, `trailEmit`) consumed by `artwork.tsx` and `explanation-primitives.tsx`.

### 2. Layered Scene Graph & Continuity (`src/visual/motion-engine/scene-graph.ts`)
- Integrate `composeMotionLayers` cleanly into `objectEvaluator.resolve(...)`.
- Respect `spec.persistMotionPhase`: when `true`, use continuous global timeline frame/seconds for procedural phases so persistent objects do NOT reset at shot boundaries.
- Expose `visualChannels` on `EvaluatedObject`.
- Export a lightweight helper/field or evaluate `cameraDirector` seamlessly via `evaluateCameraAcrossShots`.

### 3. Cosmic Object Animation Library (`src/visual/motion-engine/artwork.tsx`, `src/visual/motion-engine/explanation-primitives.tsx`, `src/visual/motion-engine/CosmicMotionStage.tsx`)
- Upgrade `Earth`: real continuous wrap-around axial continent scrolling inside the sphere clip driven by `visualChannels.spinPhase` / `metadata.axialRotationDegPerSec` (never a tiny ±5px back-and-forth rock when spinning), independent `cloudPhase` cloud drift, optional day/night terminator shift (`metadata.dayNightTerminatorDeg`) + subtle city lights (`metadata.showCityLights`), and limb/surface-marker sync.
- Upgrade `Sun`: swirling corona rays + flare pulse (`visualChannels.flare` / `pulse`), solar plasma texture motion, corona glow breathing; add twinkling star variation in `CosmicMotionStage.tsx` `Atmosphere` (`starTwinkleIntensity`).
- Upgrade `Moon`: tidal-lock orientation, phase shadow progression, subtle libration wobble.
- Upgrade `BlackHole`: rotating accretion streaks (`diskSpinSpeed` / `spinPhase`), spiraling infalling particle streaks, gravitational lensing ring pulse, event horizon shimmer, and `visualChannels.stretch` deformation.
- Add `Galaxy` (`kind === 'galaxy'`): differential-speed multi-arm spiral rotation, glowing galactic core, dust lanes, and continuous scale-out support (replacing dozens of static marble dots!).
- Upgrade `Saturn`: rotating ring debris texture, dynamic planet shadow over back rings, layered front/back occlusion.
- Upgrade `Asteroid` & add `Comet` (`kind === 'comet'`): rotating irregular rock, directional ion + dust tail aligned by `tailAngleDeg` / velocity with animated stream particles.
- Add `NebulaFlow` (`kind === 'nebula-flow'`) + slow animated gas/dust drift layer in `CosmicMotionStage.tsx`.
- Add `DiagramGraph` (`kind === 'diagram-graph'` + upgrade `explanation-primitives.tsx`): animated `strokeDashoffset` draw-on (`drawProgress`), traveling sine wave pulse, growing bars/columns, glowing vector arrows.

### 4. Cinematic Camera Director (`src/visual/motion-engine/camera-presets.ts` + `src/visual/motion-engine/camera.ts`)
- Implement all 16 `CameraDirectorPreset` evaluators spanning the full shot duration (`startRatio..endRatio` scaled to `shot.localDurationFrames`), log-space zoom, target tracking (`targetObjectId` -> `secondaryTargetObjectId` for `focus-shift`), and smooth settle (`settleRatio`).
- Support `progress` (`0..1`) normalized keyframes inside `CameraRig2D` (`key.frame` or `Math.round(key.progress * Math.max(1, durationFrames - 1))`).
- Evaluation priority in `evaluateCameraAcrossShots`:
  1. Explicit `shot.motionScene.cameraTrack` (normalized if `progress` present) + global `timeline.motionTimeline.cameraTrack`.
  2. `shot.motionScene.cameraDirector` evaluated over `shot.localDurationFrames`.
  3. Automatic motivated preset fallback when `shot.camera` is non-static (`push`, `pull`, `pan-left`, `pan-right`, `follow`) and neither `cameraTrack` nor `cameraDirector` is set!
- Keep `camera-hold` steady only when explicitly requested.

### 5. Continuous Transitions & Kinetic Typography (`src/visual/motion-engine/transitions.tsx`, `typography.tsx`)
- Support new `ContinuousTransitionType` values: `foreground-wipe`, `zoom-through`, `match-position`, `focus-shift` seamlessly in `transitionSceneState` and `MotionTransition`.
- Support all new `KineticTextCue.animation` values (`masked-reveal`, `number-count-up`, `characterless-kinetic-title`, `scale-emphasis`, `data-reveal`, `label-tracking`, `highlight-wipe`, `text-to-text-transition`, `coordinated-exit`) plus `exitAnimation` / `exitDurationFrames`, keeping text inside `motionSafeArea` with zero jitter when camera moves.

### 6. TomHưng Character Motion Integration (`src/visual/motion-engine/tomhung-rig.ts`, `tomhung-cosmic.tsx`)
- Preserve exact visual design (`candidate`, no eyes/mouth/hair, exact `#FFD42A` two-peak crown, white body, black `T`).
- Add secondary motion layering support, dynamic target tracking, smooth scale-reveal reactions, foreground flyby/enter/exit arcs, zero-gravity gentle float, and `motionLayers` compatibility.

### 7. Style Explorer — Motion Library UI (`src/explorer/MotionLibraryPanel.tsx`, `motionLibrarySamples.ts`, `StyleExplorerApp.tsx`)
- Add a clean **Motion Library** mode/tab in `StyleExplorerApp.tsx` letting users interactively inspect:
  - Cosmic object selector (`earth`, `sun`, `moon`, `black-hole`, `galaxy`, `saturn`, `comet`, `nebula-flow`, `diagram-graph`, `tomhung-cosmic-v1`),
  - Primary + Secondary + Environmental motion preset selectors, loop mode, speed, amplitude, easing, phase offset sliders,
  - Camera Director preset selector (all 16 presets),
  - Play / Pause / Frame scrub controls + 9:16 mobile preview toggle,
  - Export / Copy JSON snippet (`motionLayers` + `cameraDirector`).

### 8. Tests & Verification (`tests/visual/phase11c-motion-library.test.ts`)
- Test all 16 `cameraDirector` presets over multi-frame evaluation (confirming measurable pan/zoom delta across shot duration, `camera-hold` stillness, `progress` keyframe scaling).
- Test `composeMotionLayers` combining primary + secondary + environmental layers without overwriting transforms or channels.
- Test SVG output differences across frames (`frame 0` vs `frame 45`) for `earth` axial rotation, `galaxy`, `comet`, `black-hole`, `saturn`, `diagram-graph`, new transitions, new typography modes, and TomHưng identity preservation.
- Run `npm.cmd run typecheck`, `npm.cmd test`, and `npm.cmd run explorer:build` in `D:\studio-visual`, then commit cleanly on `worker/visual`.
