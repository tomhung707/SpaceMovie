# PHASE 12E CREATIVE RECOVERY REPORT

## 1. Summary of Changes (`cosmic-motion-1.5.0`)
Phase 12E restored the cinematic look and visual explanation clarity of the Phase 12B Hybrid C prototype (`commit 9002783`) inside the shared declarative runtime (`contracts/motion.schema.ts` -> `MOTION_RUNTIME_VERSION = 'cosmic-motion-1.5.0'`) without creating any bespoke per-video TSX component.

- **Atmosphere & Depth (`src/visual/motion-engine/CosmicMotionStage.tsx`, `src/visual/motion-engine/artwork.tsx`):** Added schema-driven `theme.edgeShadeOpacity` and `theme.nebulaOpacity` so authors can use Hybrid C's dark-space navy palette (`#050A13 -> #12283A`) and vignette contrast behind headlines while preserving backward compatibility for legacy style presets.
- **Harvested Signature Visual Variants (`primitives.tsx`, `explanation-primitives.tsx`):**
  - `PhotonStream`: added `beamStyle: 'ray' | 'wave'` (`ray` renders a crisp glowing flight line instead of a sinusoidal ribbon).
  - `OrbitRing`: added `variant: 'horizon-sphere'` translucent glass sphere (`baseRadius` scaling, subtle crosshair/rim highlight).
  - `Transitions`: single interpolated vignette below typography during transitions (`phase12e-visual-recovery.test.ts`).
- **Known Issue Fixes (`KI-01`, `KI-02`, `KI-03`):**
  - **KI-01 (`DiagramGraph` & `WaterTank`):** `DiagramGraph` now draws proportional vertical bars when `metadata.bars` and `metadata.chartUnit` are provided (instead of defaulting to a rising polyline); `WaterTank` adds clean `conceptualLabel` pill framing.
  - **KI-02 (`Moon` & `ClockDial`):** Added `showNearFarMarkers`, `nearSideLabel`, `farSideLabel`, `showSelfRotationArc`, `selfRotationDirection`, and `orbitalDirection` on `moon`, plus camera-transformed `safeViewportMarginPx` clamping on `clock-dial`.
  - **KI-03 (`RollingDigits`):** Added tight per-row `<clipPath>` bounds covering reel width and clearing adjacent baselines.
- **Creative Regression Gate (`src/qa/creative-qa.ts`):** Integrated `creative-qa-report.json` into `src/production/pipeline.ts` to check composition variety, hero width occupancy, dark-space contrast, `metadata.bars` chart rendering, fake intermediate counter detection, `optical-inset` z-order, viewport clipping risks, TomHưng acting ratio, and non-human simulated comprehension (`visualOnly` + `audioVisual`).

## 2. A/B/C Comparison & Recovery Verification
| Video Artifact | Composition / Specs | Technical QA | Creative QA | Visual Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 12E Universe Recovery** (`cosmic-phase12e-universe-recovery`) | 3 shots, 626 frames (`20.87s`), 540×960 | `SpaceExplainerQa` PASS, `RenderedMotionQa` PASS (`meanSubjectFlowPx: 1.5846`, `issues: 0`) | **PASS** (`3` compositions, `maxHeroWidthOccupancy: 0.722`, `darkSpaceContrastReady: true`) | Dark-space backdrop, bleeding hook Earth, straight `ray` photon beam, translucent `horizon-sphere` payoff matching Hybrid C (`out/review/phase12e-creative-abc-comparison.mp4`). |
| **Moon & Saturn Fixes Canary** (`cosmic-phase12e-moon-saturn-canary`) | 4 shots, 818 frames (`27.27s`), 540×960, `I: -14.2 LUFS` | `SpaceExplainerQa` PASS, `RenderedMotionQa` PASS (`meanSubjectFlowPx: 0.9153`, `issues: 0`) | **PASS** (`4` compositions, `barChartChecks: 1`, `viewportClipRisks: []`, `tomHungShotRatio: 0.75`) | Verifies proportional `0.687 / 1.00 / 5.51 g/cm³` bar chart, Moon near/far + CCW spin/orbit indicators, `clock-dial` viewport clamp, and clean `-14 LUFS` VO headroom (`15.501 dB`). |

## 3. Clean Visual & Brand Status
- **Clean Visual Policy:** `0` source attribution banners, `0` `"Sơ đồ không theo tỉ lệ"` disclaimers, and `0` debug labels rendered on any Phase 12E frame.
- **Brand Candidate Status:** `tomhung-cosmic-v1` and `voice-tomhung` strictly remain `status: "candidate"` pending explicit user approval.
