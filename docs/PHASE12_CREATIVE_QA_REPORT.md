# Phase 12 Creative QA Report

- **Topic:** *"Vũ trụ lớn đến mức nào?"* (`9:16`, `540×960`, `30 FPS`, `1,379` frames / `45.967 s`)
- **Review Status:** `HUMAN_CREATIVE_REVIEW_PENDING` (Do NOT declare `PRODUCTION_READY` or `HUMAN_CREATIVE_APPROVED`)
- **Baseline Lock:** `a198776bfce774d28f64013a86f043199c84408a` (`src/` and `contracts/` unmodified on `main`)
- **Evidence Inspected:** Full `ffprobe`, `ffmpeg ebur128`, `scripts/qa/analyze_rendered_motion.py` (`6 FPS`, `276` frames / `275` pairs), WebP contact sheets (`A-studio-contact-sheet.webp`, `B-lemo-contact-sheet.webp`, `C-hybrid-contact-sheet.webp`, `ABC-compare-contact-sheet.webp`, `visual-audit-preview.png`), plus `core/render/readcheck.mjs` and `audio-comparison-report.md`.

---

## 1. Three-Gate Quality Summary

| Gate | Scope | A (`phase12-A-studio-preview.mp4`) | B (`phase12-B-lemo-preview.mp4`) | C (`phase12-C-hybrid-preview.mp4`) |
|---|---|---|---|---|
| **Gate 1: Technical & Clean Visual QA** | Resolution, CFR `30/1`, `ebur128`, zero black/NaN frames, Clean Visual Policy | **PASS** (`540×960`, `-16.1 LUFS`, `LRA 1.7 LU`, Peak `-1.6 dBFS`, `0` forbidden overlays) | **PASS** (`540×960`, `-16.0 LUFS`*, `LRA 1.7 LU`, Peak `-1.6 dBFS`, `readcheck` `34/34 OK`, `0` forbidden overlays) | **PASS** (`540×960`, `-14.0 LUFS`, `LRA 1.5 LU`, Peak `-1.6 dBFS`, `12/12` Vitest + `explorer:build`, `0` forbidden overlays) |
| **Gate 2: Quantitative Motion & Audio Engineering** | Dense optical flow, transition spikes, J/L cuts, intentional breath pockets | **PASS-with-Notes** (`meanFlowPx=0.2667`, `maxP95FlowPx=24.0`, `zeroFlowPairs=5 (1.82%)`, `creativeCameraScore=10`) | **PASS-with-Notes** (`meanFlowPx=0.1875`, `maxP95FlowPx=22.9812`, `zeroFlowPairs=130 (47.27%)` calm reading holds; audio reused from A) | **PASS** (`meanFlowPx=0.2701`, `maxP95FlowPx=6.2099` smoothest peak, `zeroFlowPairs=21 (7.64%)`, `s01=0.7745 px`, J-cut `5.25s`, L-cut `13.60s`, `-24/-30 dB` breath pockets) |
| **Gate 3: Creative & Pedagogical Evaluation** | Human-auditable visual continuity, TomHưng acting, typography, audio-visual rhythm | **Baseline Infographic** — discrete cut transitions and late-scene layer overlap limit perceived journey | **Strong Visual Grammar, Off-Brand** — crispest editorial layout & FOV bar, but omits TomHưng & karaoke subtitles | **Strongest Candidate Overall** — `16.33`-decade continuous zoom + TomHưng guide + rhythmic `-14 LUFS` mix, with two minor polish items |

*\*Version B muxed Baseline A's locked `master.wav` track rather than synthesizing an independent Lemo audio mix (`ffmpeg ebur128` measured `-16.0 LUFS`, Peak `-1.6 dBFS`).*

---

## 2. Clean Visual Policy Verification (Zero Leaks Verified)

All three variants enforce `showScaleDisclaimerWhenRequired: false`, `showSourceAttribution: false`, `showTechnicalAnnotations: false`, and `showDebugOverlay: false` in rendered frames:
- Checked inspected contact sheets (`18` tiles each across `0..45.97 s` plus `ABC-compare-contact-sheet.webp` across `22..45.97 s`):
  - **0** instances of `"Sơ đồ không theo tỉ lệ"`, `"Minh họa không theo tỉ lệ"`, or `"Không theo tỉ lệ thật"`.
  - **0** on-screen source attributions (`"NASA"`, `"ESA"`, `"NOAA"`), internal claim IDs, or debug overlays.
  - All provenance remains archived in `out/phase12/shared-benchmark-pack/{source-ledger.json,claim-ledger.json}` and `projects/cosmic-phase12-a-studio/`.

---

## 3. Eight-Axis Creative Scorecard (Observed Visual + Quantitative Audit)

Scoring reflects observed evidence across contact sheets and telemetry (not treated as automatic approval):

| Axis | Weight | A Studio Baseline | B Lemo Native | C Hybrid Remotion + Audio | Concrete Frame / Metric Evidence |
|---|---:|---:|---:|---:|---|
| 1. Visual Hook (`0–5.5 s`) | 15% | 7.0 | 8.2 | **8.8** | C shows dynamic pull + TomHưng beside nested cosmos sphere (`s01 meanFlowPx = 0.7745 px` vs B `0.1332`, A `0.3572`). B has razor-sharp `13,8 tỷ` -> `93 tỷ` stacking (`0..5.5s`) but substitutes an unbranded probe for TomHưng. |
| 2. Scale Zoom & Visual Continuity | 20% | 5.8 | 8.8 | **9.1** | `ABC-compare-contact-sheet.webp` (`22–45.97s`): A cuts across separate infographic backdrops and leaves spiral galaxy ghosts behind `s06` horizon circle; B executes clean 12-stop logarithmic zoom (`width 1.4e11 ly -> 1.5 AU -> 118B ly`); C smoothly interpolates 23 keyframes (`zoom 2550 -> 1.18e-13`, `16.33` decades) with `maxP95FlowPx = 6.2099` vs A `24.0` / B `22.9812`. |
| 3. Scientific Illustration Clarity | 15% | 6.8 | **9.0** | 8.5 | B pairs zoomed Sun/Earth optical insets (`s02`), clean `1 AU` tick measure, clean spiral galaxy disc (`s04`), and uncluttered expansion grid (`s05`). C achieves comparable clarity while adding continuous orbital trajectory & cosmic horizon wireframe; A's `[...]` inset labels in `s06` overlap grid strokes. |
| 4. Typography & Mobile Readability | 15% | 6.6 | **9.0** | 8.2 | `readcheck.mjs` on B verified `34/34` timed text passes with crisp editorial hierarchy + `FIELD OF VIEW` bar (`540×960`). C adds readable top-left rolling clock (`0:00 -> 3:03 -> 8:20`) and karaoke highlight (`#FFD42A`), but has minor fade overlap at `s02 -> s03` boundary (tile 6 in `C-hybrid-contact-sheet.webp`). |
| 5. Brand Identity & TomHưng Acting | 15% | 7.2 | 2.0 | **8.9** | B omits `tomhung-cosmic-v1` completely. C preserves exact silhouette (`#FFFFFF`, `#101219` `T`, `#FFD42A` two-peak crown, zero eyes/mouth) acting in 4+ beats: peeking in hook, tracking Sun-Earth beam, hovering by Milky Way, framing horizon sphere. (Minor edge proximity at frame 0.) |
| 6. Pacing & Motion Contrasts | 10% | 6.8 | 8.0 | **8.7** | B deliberately pauses on `s02` (`0.0488 px`) & `s03` (`0.0442 px`) for reading before accelerating (`s04 0.368 px`, `s05 0.3343 px`). C sustains lively micro-motion (`7.64%` zero-flow vs B `47.27%`) without harsh cut spikes. |
| 7. Audio Rhythm, Mix & Ducking | 10% | 7.0 | 7.0* | **9.2** | C's Codex Audio (`01ac0b9`) hit `-14.04 LUFS`, peak `-1.59 dBTP`, `>= 16 dB` VO headroom, semantic J-cut (`5.250-5.720s`) & L-cut (`13.603-14.283s`), and two deep breath pockets (`-24 dB` at `27.75-28.50s`, `-30 dB` at `37.30-37.933s`) without whoosh spam. |
| **Weighted Composite** | **100%** | **6.72** | **7.46** | **8.78** | C outperforms A by **+2.06 pts** overall and B by **+1.32 pts** (chiefly via TomHưng integration, karaoke, continuous camera transitions, and `-14 LUFS` audio mix). |

---

## 4. Defects & Review Limitations (Honest Audit)

### Observed Visual Defects to Fix Before Master / Harvesting
1. **Version A (`A-studio`):** In `s06_payoff` (`37.93–45.97s`, visible in `ABC-compare-contact-sheet.webp` row 4 cols 1 & 4), the `s04` spiral disc remains visible behind the `93 tỷ năm ánh sáng` sphere and center `[Bán kính ~46.5 tỷ năm ánh sáng]` bracket text collides visually with inner markers.
2. **Version B (`B-lemo`):** At `s06` entry (`~38.0s`, `B-lemo-contact-sheet.webp` tile 16), the expanding `visible-sphere` / blue disc is momentarily clipped against frame edges during `horizon-opening` (`seg(frame, 1138, 1158)`). Also lacks TomHưng host and karaoke word highlights.
3. **Version C (`C-hybrid`):**
   - `C-hybrid-contact-sheet.webp` tile 6 (`s02` end ~`13.5s`): fading `8:20 MẶT TRỜI ĐẾN TRÁI ĐẤT` headline sits partially faded instead of snapping cleanly out before `s03` begins.
   - `C-hybrid-contact-sheet.webp` tile 1 (`0.0s`): TomHưng sits close to the left border (`x ~ 18%`), reducing breathing room against the viewport edge.

### Scope & Review Limitations
- Human full-speed audio-visual playback viewing rests with the user upon reviewing the 4 attached MP4 files; Antigravity inspection verified **100% of sampled contact-sheet frames**, `ffprobe` / `ebur128`, `optical-flow-{A,B,C}.json`, and `worker` self-verification reports (`readcheck.mjs`, `Phase12UniverseJourney` Vitest assertions).
- Optical-flow ROI masks (`mainSubjects`, `tomHung`) reported `0.0` in `analyze_rendered_motion.py` because A/B/C runs either omitted per-frame ROI bounding-box entries in manifest `frames[]` (C/B) or aligned `rendered-visual-qa.json` schema (`shots[]`); global & per-shot flow (`framePairs[].global` and `textAndSubtitles`/`background`) remain valid and exact across all `275` pairs per video.

---

**Decision Gate:** Holding strictly at **`HUMAN_CREATIVE_REVIEW_PENDING`**. No 1080p master rendered, no worker branches merged, no automatic registry harvesting applied.
