# Advanced QA Bible (10-Level Quality Assurance & Fault Injection)

**Scope:** Canonical specification for Phase 10C multi-level verification across code, Chrome-rendered frames, kinematics, scientific accuracy, pacing, audio, creative quality, comprehension, fault injection, and regression.

---

## 1. Unified QA Status Enum (Zero Contradiction Policy)

Every check, level, and overall report emits one of five explicit statuses (`src/qa/unified-qa.ts`):
- **`PASS`**: All checks passed with zero errors and zero warnings.
- **`PASS_WITH_WARNINGS`**: Zero hard-gate failures; advisory warnings logged cleanly.
- **`FAIL`**: One or more hard-gate errors detected. **NEVER rolled up as `PASS`.**
- **`NOT_RUN`**: Required test or environment check did not execute (never faked as PASS).
- **`HUMAN_REVIEW_PENDING`**: All automated hard gates passed, awaiting real human viewing & sign-off.

**Approval Invalidation:** Approvals record `previewHash`, `briefHash`, and `runtimeVersion`. Any change to brief, motion spec, audio, or runtime immediately invalidates prior approval back to `pending`.

---

## 2. The Ten Verification Levels

| Level | Focus | Hard Gate? | Key Signals Measured |
|---|---|---|---|
| **L1 — Runtime & Schema** | Zod contracts, spline/spring math, `worldToScreen`/inverse round-trip, parallax, IK reachability, seeded property invariants, rig constraints | Yes | Unit & property tests in `tests/` + `tests/visual/` |
| **L2 — Rendered Visual QA** | Real Chrome evaluation at `540×960`, `720×1280`, selected `1080×1920`, + `16:9` smoke test | Yes | Glyphs & Vietnamese diacritics, combined `text + subtext` dwell while `effectiveOpacity >= 0.75`, transform-aware bounds inside safe zone, character-vs-label overlap, hero visibility, z-order, blank/flicker/near-duplicate pixels, explicit `samplingCoveragePct` |
| **L3 — Motion Quality QA** | Deterministic frame-by-frame trajectory extraction & hero ROI pixel check | Yes | Position/rotation/scale velocity & accel, camera focal error, `data-tomhung-gesture-error-px`, contact/attachment continuity, teleport/snap/jitter detection, crown validity & `T`-emblem integrity per facing, no hero-freeze disguised by starfield/captions |
| **L4 — Scientific Visual QA** | Alignment of narration, ledgers, geometry, counters, camera & physics meaning | Yes | 100% bidirectional claim coverage, canonical HTTP-200 source citations, true-scale ratios (Earth-Marble `1,6 cm` : `1,74 m` `~109×` + adult human silhouette reference), Sun-Vanish light-front/clock/lit consistency, Moon tidal locking synchronous rotation, unit & counter end-value exactness |
| **L5 — Pacing QA** | Beat progression vs dead air & composition repetition | Advisory / Hard on empty gaps | Spoken vs silence spans, effective dwell, semantic beats (ignoring starfield/captions/idle), time-to-hook `<= 3.0s`, time-to-first-payoff, unexplained idle `>= 2.0s` flagged (honoring `intentionalHoldReason`), composition repetition streak |
| **L6 — Audio QA** | Intelligibility, loudness, SFX discipline & alignment (`src/audio/audio-qa.ts`) | Yes | Missing files, clipping/true-peak (`<= -1 dBTP`), integrated LUFS (`-16 ± 1.5`), ducking headroom, pauses, pronunciation fixtures, forced alignment confidence & fallback, gesture/SFX sync & cooldowns, deterministic mix hash |
| **L7 — Creative QA** | Structured 100-point rubric (`target >= 80/100` before human handoff) | Advisory target (`>=80`) | Storytelling/comprehension (20), Visual direction (20), Composition (15), Character/object motion (15), Camera/transitions (10), Pacing (10), Typography (5), Sound design (5) — timestamped evidence + severity + fixes; **never replaces human approval** |
| **L8 — Story Comprehension** | 3–5 concrete questions per benchmark across 3 channels | `HUMAN_REVIEW_PENDING` | Evaluated independently for `video+audio`, `video-only`, `narration-only`; AI review notes marked strictly as assistant; human score stays `HUMAN_REVIEW_PENDING` until owner responds |
| **L9 — Fault Injection** | 15 mandatory intentional-failure fixtures (`src/qa/fault-injection.ts`) | Yes | Exact match between `expectedErrorCode` and actual QA detection + failure screenshots & timestamps |
| **L10 — Regression** | Non-breaking preservation of prior studio systems | Yes | `stickman-original-v1`, `flat-cartoon-v1`, `paper-cutout-v1`, `cinematic-pixel-v1` (HD-2D + `tomhung-v1`), `cosmic-explainer-v1`, `cosmic-motion-v1`, legacy audio, Runner, Production CLI, offline pipeline, render segment cache, approval invalidation |

---

## 3. Mandatory 15 Fault-Injection Fixtures (`L9`)

1. `FAULT_TEXT_CLIPPING` — Cue extends outside viewport/safe zone after layout/transform.
2. `FAULT_TEXT_DWELL_TOO_SHORT` — Cue `text + subtext` stays readable shorter than Vietnamese reading threshold (incl. `canary-portal-callout` regression case).
3. `FAULT_CHARACTER_OCCLUDES_DATA` — TomHưng overlaps a data readout/metric bounding box unexpectedly.
4. `FAULT_GESTURE_WRONG_TARGET` — `point` / `look-at` limb or head points > threshold away from `gestureTargetObjectId`.
5. `FAULT_MISSING_T_EMBLEM_FRONT` — Front/3-4 rig renders without visible black `T` emblem (or alters `T`).
6. `FAULT_INVALID_CROWN_GEOMETRY` — Crown geometry missing/collapsed/inverted/wrong peak ratio or detached from head anchor.
7. `FAULT_CAMERA_LOST_HERO` — Unintended camera trajectory pushes `heroObject` completely off-viewport without exit intent.
8. `FAULT_OBJECT_TELEPORT` — Discontinuous multi-hundred-pixel position jump between consecutive frames without transition cut.
9. `FAULT_SCIENTIFIC_SCALE_ERROR` — True-scale scene asserts wrong ratio (e.g., `1,6 cm` marble vs `0,5 m` Sun instead of `1,74 m` / `109×`).
10. `FAULT_METRIC_COUNTER_WRONG_END` — Final metric value diverges from ledger/claim target.
11. `FAULT_NARRATION_MOTION_DESYNC` — Visual cue / motion trigger drifts > tolerance from aligned `emphasisWord` timestamp.
12. `FAULT_UNEXPLAINED_DEAD_AIR` — Scene holds static > 2.5s after VO finishes with zero `intentionalHoldReason` and zero semantic beat.
13. `FAULT_INVALID_LICENSE` — Asset marked `CC BY-NC` or `UNVERIFIED` enters commercial pipeline.
14. `FAULT_STALE_APPROVAL` — Prior approval accepted despite brief/motion/runtime hash change.
15. `FAULT_CORRUPTED_CACHE` — Cache entry checksum mismatch / corrupted WAV or JSON triggers safe invalidation & detection rather than silent garbage output.
