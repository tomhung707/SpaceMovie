# PHASE 12C CREATIVE QA UPGRADE REPORT

## 1. Fixes to Previous Blind Spots
Three concrete QA measurement gaps were closed in Phase 12C (`a939b74` + `tests/phase12c-lead-integration.test.ts`):

1. **Honest Optical-Flow ROI Reporting (`scripts/qa/analyze_rendered_motion.py`):**
   - Previously, missing ROI bounding boxes caused `mainSubjectMeanFlowPx` and `tomHungMeanFlowPx` to silently report `0.0`.
   - Fixed to emit `null` + `"roiStatus": "missing-bounding-boxes"` when `frames[]` ROI coordinates are absent. When full pipeline runs with ROI metadata, every active shot records true non-null subject & character motion.
2. **Expanded Subject Activity & VO-Stem Dead Air (`src/qa/rendered-motion-qa.ts`):**
   - Updated `COSMIC_MAIN_SUBJECT_KINDS` to cover all Phase 12C cosmic kinds (`saturn`, `moon`, `earth`, `sun`, etc.) so `FAULT_STATIC_MAIN_SUBJECT` reliably detects un-animated bodies (proven during Moon validation: flagged 3 static `earth` objects immediately until `earth-axial-spin` layers were attached).
   - Added `detectVoDeadAir()` to verify trailing silence after VO ends against explicit `intentionalHoldReason` markers rather than judging raw BGM/ambience mix RMS.
3. **Vietnamese Kinetic Readability & Clean Visual Preflight (`src/qa/vietnamese-readcheck.ts`):**
   - Enforces `DEFAULT_PRODUCTION_VISIBILITY_POLICY` (`showSourceAttribution: false`, `showScaleDisclaimerWhenRequired: false`, `showDebugOverlay: false`), NFC Unicode normalization, safe-zone clearance, overlap group collisions, and minimum readable dwell prior to TTS/render inside `preflightProject`.

## 2. Verification Summary Across Phase 12C & 12D Videos
- **All 3 Videos:** `SpaceExplainerQa` = `PASS_WITH_WARNINGS` (`100%` bidirectional claim coverage, `0` dead air shots, `Clean Visual` enforced); `RenderedMotionQa` = **`PASS`** (`staticSubjectViolations: 0`, `maxUnintendedStaticDwellSec: 0`, `textJitterEvents: 0`).
- **Measured Flow Separation (Subject vs Background):**
  - `Universe`: `meanSubjectFlowPx = 1.005`, `meanBackgroundFlowPx = 0.1651`
  - `Moon`: `meanSubjectFlowPx = 0.9968`, `meanBackgroundFlowPx = 0.1006`
  - `Saturn`: `meanSubjectFlowPx = 0.6582`, `meanBackgroundFlowPx = 0.1238`
- **Automated Gate Disclaimer:** Automated `PASS` verifies geometric/temporal invariants and telemetry, **not** human creative taste. Visual contact-sheet inspection caught mixed-scale eyebrow clipping (`typography.tsx`), `rolling-counter` reel overlap, and `optical-inset` z-ordering — proving human visual review remains essential.
