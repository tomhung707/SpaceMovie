# PHASE 12C HARVEST REPORT — Hybrid Selective Harvesting

## 1. Strategic Context & Reference Isolation
- **Direction:** Hybrid `C` (`Create -> Validate -> Harvest -> Standardize -> Reuse -> Improve`), using `D:\studio-references\lemo-opuscar` (audited commit `439b98af08b04400f8fd8a8dd19cd773c0c96532`) solely for open MIT structural patterns and visual grammar insights.
- **Checkpoint Baseline:** `phase12b-checkpoint` (`6c3377b2ef76fd00f77f35522a93c6af3d61ecb2`).
- **Regression Preservation:** `projects/cosmic-phase12-a-studio` and all legacy styles (`stickman-original-v1`, `flat-cartoon-v1`, `paper-cutout-v1`, `cinematic-pixel-v1`) remain untouched.

## 2. Selectively Harvested Capabilities (`cosmic-motion-1.4.0`)
Instead of importing one-off video scripts, Phase 12C harvested generalizable primitives into shared contracts and runtime modules (`src/visual/motion-engine/`, `src/audio/mix/`, `src/compiler/`):

| Area | Harvested Capability | Target Module | Commercial Hygiene |
| :--- | :--- | :--- | :--- |
| Visual Primitives | 11 new declarative `MotionObjectKindSchema` primitives (`optical-inset`, `spacetime-grid`, `density-cutaway`, `water-tank`, `spacecraft`, `neutron-star`, `white-dwarf`, `red-giant`, `elliptical-galaxy`, `star-cluster`, `clock-dial`) | `contracts/motion.schema.ts`, `src/visual/motion-engine/artwork.tsx` | `ORIGINAL-INTERNAL` deterministic SVG; zero Orbi assets |
| Scene Templates | 12 declarative `SCENE_RECIPES` expanded cleanly by compiler & stage (`materializeMotionShot`) | `src/visual/motion-engine/scene-recipes.ts`, `src/compiler/timeline-compiler.ts` | Zero hardcoded episode strings |
| Camera & Optics | Zoom bounds widened to `[1e-16, 1e6]` (log-space), `directorMode` (`dolly-in`, `dolly-out`, `controlled-overshoot-settle`, `retarget`), `settleOvershoot`, `fovRibbon` opt-in OFF by default | `src/visual/motion-engine/camera.ts`, `camera-presets.ts` | Clean original TS implementation |
| Typography | `editorial-metric` & `rolling-counter` layout presets, eyebrow + unit row support, mixed-scale `stepBetween` baseline spacing fix (`ca96479`) | `src/visual/motion-engine/typography.tsx` | Clean Visual defaults enforced |
| Transitions | `aperture-clip` continuous portal wipe anchored on `portalObjectId` | `src/visual/motion-engine/transitions.tsx` | Deterministic frame math |
| Audio Mastering | `shorts-14lufs` mastering chain (`cinematic.ts`, `render-cinematic.ts`), `rhythmic-schedule.ts`, VO headroom QC (`>= 14 dB`), underscore defaults (`ambience: 0.025`, `score: 0.055`, commit `a7adf6a`) | `src/audio/mix/*`, `src/compiler/timeline-compiler.ts` | Local VieNeu-TTS V3 Turbo + FFmpeg |

## 3. Clean Universe Regression Canary
To prove zero dependency on one-off Phase 12B prototype code, `projects/cosmic-phase12c-universe-regression` authored the same topic purely declaratively via `brief.json`:
- **Preview Output:** `out/review/phase12cd-universe-regression-preview.mp4` (`540x960`, `30fps`, `44.245s`, `6,527,832` bytes).
- **Audio & QA:** `-14.2 LUFS` integrated, `-2.1 dBFS` true peak; `SpaceExplainerQa` `PASS_WITH_WARNINGS` (`100%` claim coverage, `0` dead air); `RenderedMotionQa` `PASS` (`0` static subject violations, `meanSubjectFlowPx: 1.005`, `maxCameraStepPx: 26.21`, `maxCameraZoomRange: 0.4664`).
- **Key Defect Caught During Regression:** Visual inspection of the initial contact sheet revealed `editorial-metric` eyebrow overlap with large `96px` metric digits; fixed root cause (`stepBetween`) in `src/visual/motion-engine/typography.tsx` (`ca96479`) and re-verified cleanly.
