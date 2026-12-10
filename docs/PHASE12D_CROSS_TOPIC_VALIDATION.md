# PHASE 12D CROSS-TOPIC VALIDATION REPORT

## 1. Frozen Runtime & Topics Tested
During Milestone 4 cross-topic production, `src/` and `contracts/` remained frozen (`typography.tsx` fix `ca96479` and `timeline-compiler.ts` fix `a7adf6a` landed and passed full regression prior to Moon/Saturn renders). Both new topics were produced end-to-end with local **VieNeu-TTS V3 Turbo**, forced alignment, `-14 LUFS` rhythmic mixing, `SpaceExplainerQa`, `RenderedMotionQa`, and 540×960 Remotion rendering:

1. **Universe Regression (`cosmic-phase12c-universe-regression`):** *"Nếu vũ trụ 13,8 tỷ năm tuổi, sao vùng quan sát được lại rộng tới 93 tỷ năm ánh sáng?"*
   - Duration/Size: `44.245s` (`1327` frames, `540x960`, `30fps`), `6,527,832` bytes (`phase12cd-universe-regression-preview.mp4`).
   - Audio: `-14.2 LUFS` integrated, `LRA: 1.6 LU`, `-2.1 dBFS` peak.
   - QA: `SpaceExplainerQa` `PASS_WITH_WARNINGS`, `100%` claim coverage, `RenderedMotionQa` `PASS` (`0` static violations).
2. **Video 01 — Moon (`cosmic-phase12d-moon-same-face`):** *"Vì sao chúng ta luôn nhìn thấy gần như cùng một mặt của Mặt Trăng?"*
   - Sources: Live HTTP-200 NASA facts (`science.nasa.gov/moon/facts/`, `lunar-phases-and-eclipses/`).
   - Duration/Size: `45.739s` (`1372` frames, `540x960`, `30fps`), `6,930,932` bytes (`phase12d-video-01-moon-preview.mp4`).
   - Audio: `-14.1 LUFS` integrated, `LRA: 1.7 LU`, `-2.1 dBFS` peak.
   - QA: `SpaceExplainerQa` `PASS_WITH_WARNINGS`, `100%` claim coverage, `RenderedMotionQa` `PASS` (`staticSubjectViolations: 0`, `meanSubjectFlowPx: 0.9968`).
   - Authoring fixes caught & resolved before final preview: added `earth-axial-spin` on non-hero Earths, switched `rolling-counter` -> `editorial-metric`, and placed `optical-inset` before `wobble-moon` in `s05_libration`.
3. **Video 02 — Saturn (`cosmic-phase12d-saturn-float`):** *"Tại sao Sao Thổ nhẹ hơn nước?"*
   - Sources: Live HTTP-200 NASA facts (`science.nasa.gov/saturn/facts/`, `earth/facts/`, `saturn/`). (`nssdc.gsfc.nasa.gov` timed out during research and was excluded cleanly.)
   - Duration/Size: `50.517s` (`1515` frames, `540x960`, `30fps`), `7,765,845` bytes (`phase12d-video-02-saturn-preview.mp4`).
   - Audio: `-14.2 LUFS` integrated, `LRA: 2.0 LU`, `-2.1 dBFS` peak.
   - QA: Passed on **first run** (`SpaceExplainerQa` `PASS_WITH_WARNINGS`, `100%` claim coverage, `RenderedMotionQa` `PASS`, `staticSubjectViolations: 0`, `meanSubjectFlowPx: 0.6582`).

## 2. Simulated Viewer Comprehension Check (**Non-Human**)
- **Methodology Disclosure:** All `5/5` questions per topic in `comprehension-questions.json` were evaluated by simulated Lead inspection against rendered contact sheets, narration transcripts, and timed captions (`qa-metrics.json`). **Zero human viewer testing has occurred yet (`humanCheckStatus: "pending"`).**
- **Results:**
  - `Moon`: `5/5` simulated pass (hypothetical non-rotation, 27.3-day 1:1 tidal lock, sunlit far side, 59% libration loupe, payoff).
  - `Saturn`: `5/5` simulated pass (95x mass vs 763x volume, H/He vs rock/metal cutaways, `0,687 < 1,00 g/cm³`, hypothetical tank caveat, unique Solar System density).

## 3. Minor Visual Observations Logged Honestly
1. **`Saturn s04_density_counter` (`KI-01`):** `diagram-graph` rendered a rising polyline curve despite `metadata.bars` being supplied; the narration and large animated `0,687 g/cm³` readout still communicate the fact, but explicit bar-chart rendering inside `diagram-graph` is queued for Phase 12E.
2. **`Moon s03_tidal_lock` (`KI-02`):** The golden `clock-dial` at `(810, 630)` sits close to the right edge during tracking zoom on `locked-moon`.
