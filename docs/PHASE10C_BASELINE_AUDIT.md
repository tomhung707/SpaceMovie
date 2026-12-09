# Phase 10C — Checkpoint A Baseline Audit & QA Contradiction Correction

**Audit Date:** `2026-12-10`  
**Main Baseline Commit:** `b7713911608355cb44dd6a4eab7d083850136d8b` (`feat(phase10b): verify motion canary, Earth-Marble benchmark, A/B comparison, and docs`)  
**Previous Locked Motion Runtime:** `MOTION_RUNTIME_VERSION = "cosmic-motion-1.0.0"` (`contracts/motion.schema.ts`)

---

## 1. Repository, Worktree & Artifact Baseline

| Component | Path / Branch | Verified State | Notes |
|---|---|---|---|
| **Lead (`main`)** | `D:\animation-studio` (`main`) | Clean at `b771391` | All baseline MP4s preserved |
| **Codex Visual** | `D:\studio-visual` (`worker/visual`) | Clean at `537e927` | Behind `main`; sync before Phase 10C dispatch |
| **Codex Audio** | `D:\studio-audio` (`worker/audio`) | Clean at `3c36b07` | Behind `main`; sync before Phase 10C dispatch |
| **Phase 10B Review Bundle** | `out/review-bundles/phase10b-motion-graphics-review.zip` | Present (`19,136,780` bytes) | Retained untouched as Phase 10B baseline |
| **Phase 10B Canary Video** | `out/cosmic-motion-canary/motion-canary.mp4` | Present (`6.00s`, `540×960`) | Preserved as baseline |
| **Phase 10B Earth-Marble Video** | `out/cosmic-motion-earth-marble/motion-benchmark-preview.mp4` | Present (`17.23s`, `720×1280`) | Preserved as baseline |
| **Phase 10B A/B Old Video** | `out/phase10b-review-assets/pilot-new-15s.mp4` | Present (`12.03s`, `720×1280`) | Reused directly as `sun-vanish-ab-old.mp4` in Benchmark 4 |

### Baseline Checks Executed on `b771391`
- **`npm.cmd run typecheck` (`tsc --noEmit`):** `EXIT 0` (PASS)
- **`npm.cmd test`:** `155` tests (`154 pass`, `0 fail`, `1 skipped` — Episode 01 browser WebGL seek test `# SKIP`)
- **`npm.cmd run runner -- status all --tail=5`:** Both workers idle on completed Phase 10B runs (`visual-1796841090605`, `audio-1796841091053`), isolated `CODEX_HOME` confirmed (`codexHomeExists: true`).

### Cache & Environment State
- Active caches under `.cache/`: `audio-align`, `audio-tts`, `huggingface`, `speech-models`, `qa-harness-dist`, `qa-remotion-bundle`, `render-segments`, `runner`, `specimen-bundle`, `reference`, `tools`.
- Python audio environment `.venv-audio/` with local VieNeu-TTS V3 Turbo and `stable-ts` model weights cached offline.
- Target hardware: Intel Core i5-12400F (12 logical cores), 31.85 GB RAM, NVIDIA GeForce RTX 3060 Ti (8192 MiB).

---

## 2. Known Phase 10B Limitations Identified at Baseline
1. **Unresolved Canary Static vs. Chrome QA Contradiction (addressed below).**
2. **Slideshow / Graphic-Overlay Tendency:** Phase 10B lacked a recurring brand host (`tomhung-cosmic-v1`), reusable composition families (only bespoke coordinate layouts per brief), and scene-by-scene Creative Direction plans (`heroObject`, `focalTarget`, `expectedVisualPayoff`).
3. **Human Scale Reference Gap in Earth-Marble:** Although `1,74 m` was labeled numerically, an adult human silhouette scale reference was missing in the visual comparison.
4. **Shallow QA Coverage:** Phase 10B checked static schema + text bounding-box/dwell + 4 seek frames, without trajectory/velocity/teleport auditing, semantic scientific scale verification, 100-point Creative QA rubric, story comprehension prompts, or intentional fault-injection tests.

---

## 3. Root Cause Analysis — Phase 10B QA Contradiction

Observed in `out/phase10b-review-assets/motion-qa-report.json`:
- `canary.staticMotionQa.overallStatus` = **`"FAIL"`**:
  - Shot `c02_iris_portal`, cue `canary-portal-callout` (`startFrame: 12`, `endFrame: 92`, span `80 frames` = `2.67s`).
  - `src/qa/motion-graphics-qa.ts` computed `requiredVietnameseDwellSec("${cue.text} ${cue.subtext ?? ''}")`:
    - `cue.text` = `"Nhật hoa Mặt Trời"` (4 words)
    - `cue.subtext` = `"Chuyển cảnh iris portal liên tục"` (6 words)
    - Combined = `10` words -> `10 / 3.5 + 0.55 = 3.41s`.
    - `2.67s < 3.41s` -> **`FAIL`**.
- `canary.chromiumReadabilityAndSeekQa.passed` = **`true`**:
  - `src/visual/motion-engine/typography.tsx:116` emitted `data-motion-full-text={cue.text}`, **omitting `cue.subtext`**.
  - `scripts/qa/measure-motion-readability.mjs` read `data-motion-full-text` -> counted only `4` words -> `4 / 3.5 + 0.55 = 1.69s`.
  - Additionally, `measure-motion-readability.mjs` sampled every `3` frames (`stepFrames=3`), included frames where reveal/fade opacity was `< 0.75` or inside the `18`-frame `iris-portal` overlap, and rounded up to `2.70s >= 1.69s` -> **`PASS`**.
- `art-direction-report.md` stated *"Technical QA ... all pass"* because there was **no unified QA rollup gate** checking `canary.staticMotionQa.overallStatus` or separating automated checks from human approval.

---

## 4. Concrete QA Corrections Applied

1. **Single Shared Dwell Contract (`src/qa/unified-qa.ts`):**
   - Static QA (`src/qa/motion-graphics-qa.ts`) and Chrome Rendered QA (`scripts/qa/measure-motion-readability.mjs` / `run-advanced-visual-qa.mjs`) now share one Vietnamese reading-speed formula (`max(1.2, words / 3.5 + 0.55)` at 3.5 words/sec) counting **both `cue.text` and `cue.subtext`**.
   - **Planned vs. Effective Readable Dwell Distinction:**
     - `rawSpanSec`: `(min(shotFrames, endFrame) - max(0, startFrame)) / fps`.
     - `effectiveReadableSec`: excludes initial fade-in ramp, tail fade-out ramp (`min(fps * 0.15, span / 4)`), and the occluded half of any continuous transition overlap (`overlapFrames * 0.5`).
     - In Chromium DOM QA, a frame only counts toward `effectiveDwellSec` when computed element opacity is `>= 0.75` (never counting near-invisible fade frames).
   - **Explicit Cue-Role Policy:** `metric-counter` (continuous animating number), `scale-note`, and explicit `noReadCheck: true` cues are recorded with `exemptReason` rather than silently bypassed without audit trail.
2. **Unified Status Rollup (`rollupUnifiedQaStatus` in `src/qa/unified-qa.ts`):**
   - Canonical enum: `PASS`, `PASS_WITH_WARNINGS`, `FAIL`, `NOT_RUN`, `HUMAN_REVIEW_PENDING`.
   - Any hard-gate `FAIL` forces `overallStatus = 'FAIL'`. Any unexecuted required gate forces `NOT_RUN`. Automated hard-gate pass still preserves `HUMAN_REVIEW_PENDING` until signed off by the project owner.
3. **Structured Error Codes (`QA_ERROR_CODES` in `src/qa/unified-qa.ts`):**
   - `src/qa/motion-graphics-qa.ts` now emits explicit machine-readable codes (e.g., `FAULT_TEXT_DWELL_TOO_SHORT`) used identically by unit tests, Production CLI, Advanced QA, and Level 9 Fault Injection fixtures.
4. **Typography DOM Instrumentation Task for Codex Visual (`src/visual/motion-engine/typography.tsx`):**
   - Assigned within Visual Worker ownership: emit combined `text + subtext` on `data-motion-full-text`, plus `data-motion-main-text`, `data-motion-subtext`, and `data-motion-effective-opacity`.
