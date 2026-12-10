# Phase 11C Root-Cause Audit — Why E1, E2, and E3 Appeared Static Despite a Working `CameraRig2D`

**Baseline Main Commit:** `4a2f086f19689595b954bc9b2a37b33c23132a51`  
**Audited Projects:**
- **E1:** `projects/cosmic-dieu-gi-xay-ra-neu-ban-roi-vao-ho-den/brief.json`
- **E2:** `projects/cosmic-vu-tru-lon-den-muc-nao/brief.json`
- **E3:** `projects/cosmic-tai-sao-chung-ta-khong-cam-thay-trai-dat/brief.json`

---

## 1. Executive Verdict

The static feel of E1, E2, and E3 was **NOT** caused by a broken `CameraRig2D` interpolator in `src/visual/motion-engine/camera.ts` (`CameraRig2D` already supports affine parallax, log-space zoom, monotone splines, `targetObjectId` tracking, and continuous `evaluateCameraAcrossShots`).

Instead, it resulted from **three reinforcing failures** across authoring recipes, runtime object animation primitives, and QA scoring:

1. **Authoring & Recipe Trap (Primary Cause):** Brief recipes explicitly instructed standalone authors to clamp `cameraTrack[].frame` below `40` frames, while failing to provide duration-normalized or preset-based camera authoring. Shots froze after frame ~44 or had no `cameraTrack` at all.
2. **Runtime Object Animation & Layering Gaps:** Celestial objects (`earth`, `black-hole`, etc.) only wiggled subtly (`Earth` shifted by `5 * Math.sin(seconds * 0.23)` px instead of axial rotation + cloud drift; `BlackHole` streaks only modulated opacity without disk rotation or infall motion), there was no `galaxy`, `comet`, `nebula-flow`, or `diagram-graph` primitive, and objects lacked a composable `motionLayers` stack or reusable motion presets.
3. **QA & Creative Scoring Blind Spot (`src/qa/advanced-qa.ts`):** `runLevel3MotionTrajectoryQa` measured `maxCameraStepPx` strictly from `(cam.x, cam.y)` delta while ignoring zoom changes, and `buildCreativeQaRubric` awarded `9/10` to `camera-transitions` as long as `heroOffscreenFrames === 0`, even when `maxCameraStepPx === 0` and 6/6 shots were completely frozen.

---

## 2. Direct Per-Video Evidence (E1–E3 `brief.json` + QA Reports)

### E1 (`cosmic-dieu-gi-xay-ra-neu-ban-roi-vao-ho-den`)
- **Camera:** `6/6` shots had `camera: "static"` and `cameraTrack: []` (`trackLen = 0`). `maxCameraStepPx = 0`.
- **Creative QA:** Awarded `camera-transitions = 9/10` (`meetsTarget = true`, overall `90/100`) despite zero camera movement across the entire film.
- **Visual Motion:** Black hole object existed across shots, but without `BlackHole` accretion disk spin, spiraling infall particle streaks, or continuous camera dive/pullback across act turns.

### E2 (`cosmic-vu-tru-lon-den-muc-nao`)
- **Camera:** Only `3/6` shots had moving `cameraTrack` keyframes (`s01_hook`, `s03_nearest_star`, `s04_milky_way`), and **all 3 were tiny zoom-only tracks** around a fixed `(540, 960)`:
  - `s01_hook`: frames `[0, 34]`, zoom `1.0 -> 1.045` (locked still after 1.13s).
  - `s03_nearest_star`: frames `[0, 44]`, zoom `1.05 -> 1.0` (5% zoom over 1.47s, then frozen).
  - `s04_milky_way`: frames `[0, 65]`, zoom `1.17 -> 1.0` (only substantial pull, still locked XY `(540, 960)`).
  - `s02`, `s05`, `s06`: single keyframe static `zoom = 1`.
- **QA Anomaly:** Reported `maxCameraStepPx = 0` because `L3` ignored `zoom` deltas! Creative QA still scored `camera-transitions = 9/10`.
- **Primitive Workaround:** Because no dedicated `galaxy` primitive existed, `s04_milky_way` and `s05` placed ~45–100 static `marble` objects as makeshift star dots.

### E3 (`cosmic-tai-sao-chung-ta-khong-cam-thay-trai-dat`)
- **Camera:** Only `2/6` shots moved, and **both froze after 1.5 seconds**:
  - `s01_hook`: frames `[0, 44]`, zoom `1.0 -> 1.04`, xy `(540, 960) -> (553, 946)` (`maxCameraStepPx = 1.24`). Remaining shot frames frozen.
  - `s06_payoff`: frames `[0, 45]`, zoom `1.0 -> 0.98`, xy `(540, 960) -> (549, 960)`.
  - `s02..s05`: single keyframe static `zoom = 1`.
- **Object Motion (`artwork.tsx` `Earth`):** Continents only oscillated `shift = 5 * Math.sin(seconds * 0.23)` (approx. ±5px gently rocking left and right), failing to convey true continuous axial rotation or independent cloud band drift.

---

## 3. Root Causes Categorized by Subsystem

| Subsystem | Observed Defect | Type | Required Phase 11C Fix |
|---|---|---|---|
| `.agents/skills/tomhung-production/references/cli-and-brief-recipe.md` & `scene-recipe-library.md` | Instructed authors to keep `cameraTrack[].frame < 40` / `< minExpectedShotFrames`, causing keys at `0..44` and 4–7s freeze afterwards | Authoring / Skill | Replace with duration-normalized `cameraDirector` presets (`preset`, `intent`, `startRatio..endRatio`) and normalized `progress: 0..1` keyframes |
| `contracts/motion.schema.ts` & `src/visual/motion-engine/camera.ts` | No parameterized `cameraDirector` presets or normalized `progress` keyframes; `shot.camera` values (`push`, `pull`, `pan-left`) ignored when `cameraTrack` omitted | Runtime Contract + Camera Engine | Add `CameraDirectorSpecSchema` (16 presets), `progress` keyframe support, and full-duration evaluation in `camera-presets.ts` / `camera.ts` |
| `src/visual/motion-engine/scene-graph.ts` & `motion-library.ts` | No versioned `MOTION_PRESET_REGISTRY`, no composable `motionLayers` slots (`primary`, `secondary`, `environmental`, `lighting`, `interaction`), no global-phase continuity flag | Runtime Library + Scene Graph | Build versioned parameterized Motion Library with non-overwriting delta + visual-channel composition & `persistMotionPhase` |
| `src/visual/motion-engine/artwork.tsx` & `CosmicMotionStage.tsx` | `Earth` oscillated 5px instead of continuous axial spin + cloud drift; `BlackHole` streaks pulsed opacity only; no `galaxy`, `comet`, `nebula-flow`, `diagram-graph`; stars static | Visual Object Library | Upgrade cosmic primitives & add `galaxy`, `comet`, `nebula-flow`, `diagram-graph` with procedural channel-driven motion |
| `src/qa/advanced-qa.ts` (`L3` & `L7`) | `L3` ignored zoom in `maxCameraStepPx`; `L7` gave `camera-transitions` 9/10 to 100%-static cameras; no static dwell / optical flow / ROI separation | QA Defect | Track `maxCameraZoomStep`, `cameraMotionCoveragePct`, `frozenAfterEarlyMoveShots`; penalize unmotivated static cameras; add Rendered Motion Quality QA (`analyze_rendered_motion.py`) |
| `src/explorer/` | No interactive Motion Library / Camera Director playground for testing presets, parameters, and layered combos | Tooling / Explorer | Add Motion Library tab in `StyleExplorerApp.tsx` |
| `src/audio/motion-sfx-mapper.ts` | Limited to 6 coarse `MotionEventType` values | Audio Sync | Expand cleanly to all 14 `MotionEventType` values while preventing ambient whoosh spam and preserving voice clarity |
