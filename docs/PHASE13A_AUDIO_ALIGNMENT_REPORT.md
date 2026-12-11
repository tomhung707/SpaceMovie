# PHASE 13A AUDIO ALIGNMENT & QA CONSISTENCY REPORT

## 1. Scope & Non-Negotiable Constraints
Per Phase 13A requirements, this audit examined `OBS-12E-01` directly on existing timestamps without rewriting the audio engine, without altering `voice-tomhung` or `narrator-vi-explainer`, and without lowering `stabilizeMinimumConfidence` (`0.15` in `src/audio/subtitles/stabilize.ts`) or `DEFAULT_EMPHASIS_CONFIDENCE` (`0.50` in `src/audio/emphasis-cues.ts`).

## 2. Timestamp Audit on Phase 12E (`cosmic-dieu-gi-xay-ra-neu-mat-trang-bien-mat`)
Source data: `out/phase13a/metrics/audio-alignment-audit.json` (`projects/cosmic-dieu-gi-xay-ra-neu-mat-trang-bien-mat/vo.manifest.json` vs `audio-qa-report.json`).

- **Onset & End Drift:** Across all `6` utterances (`168` tokens):
  - `maxAbsOnsetDeltaMs = 100 ms` (`firstCaptionStartMs >= speechOnsetMs` on every shot; no captions fire before audible speech onset).
  - `maxAbsEndDeltaMs = 40 ms` (captions never drift noticeably past speech end).
- **Confidence Distribution & Phrase Stabilization Already Active:**
  - `confidence < 0.15`: `21 / 168` (`12.5%`) — **`21 / 21` (`100%`) were already phrase-merged** with neighboring syllables by `stabilizeCaptions()` (`src/audio/subtitles/stabilize.ts`), preserving `Math.min` confidence on the merged phrase instead of inflating scores.
  - `0.15 <= confidence < 0.50`: `41 / 168` (`24.4%`).
  - `confidence >= 0.50`: `106 / 168` (`63.1%`).
  - `null` / unscored captions: `0`; `fallback anchors`: `0`.
- **Key Vietnamese Phrases & Numerals:** Numeric expressions (`"3"`, `"hai"`, `"một nửa"`, `"bốn trăm"`) align cleanly inside `speechOnsetMs..speechEndMs`; e.g., `"trăng là"` (`260–640 ms`) and `"ba thiên thể"` (`1240–1600 ms`) hold audible phrase spans cleanly even when CTC syllable confidence is `< 0.05`.
- **Verdict (`OBS-12E-01`):** **`AUDIO_QA_INCOMPLETE`** — caused strictly by Vietnamese CTC acoustic confidence scoring `< 0.50` on `36.9%` of tokens/phrases, **not** by broken subtitle synchronization, missing timestamps, clipping, or inadequate headroom (`integratedLufs: -14.21`, `truePeakDbtp: -2.14`, `minimumHeadroomDb: 20.995 dB`).

## 3. Phase 13A Three-Pilot Audio Results

| Project | Verdict | Integrated LUFS | True Peak (dBFS / dBTP) | Min VO Headroom (dB) | Details / Honest Notes |
| :--- | :---: | ---: | ---: | ---: | :--- |
| **Pilot 01 (`01-venus`)** | `AUDIO_QA_INCOMPLETE` | `-15.9` | `-1.7` | `19.691` | Used `voice-tomhung` throughout and omitted BGM (`"-15.9 LUFS"` softer overall); `5..13` low-confidence tokens/shot, `0` unscored. |
| **Pilot 02 (`02-earth-rings`)** | `AUDIO_QA_INCOMPLETE` | `-14.3` | `-2.1` | `16.196` | `narrator-vi-explainer` + ambience/BGM `-14 LUFS` compliant; `8..13` low-confidence tokens/shot, `0` unscored. |
| **Pilot 03 (`03-looking-into-the-past`)** | `AUDIO_QA_INCOMPLETE` | `-14.2` | `-2.1` | `17.777` | `narrator-vi-explainer` + ambience/BGM `-14 LUFS` compliant; `6..11` low-confidence tokens/shot, `0` unscored. |

## 4. Explaining `PASS` vs `PASS_WITH_WARNINGS` Discrepancy
- In `projects/cosmic-<slug>/qa-report.json`, there are **two distinct status fields**:
  1. `automatedChecks.overallStatus`: schema, asset license registry, timeline continuity, caption safe-zone, and SFX checks (`"PASS"` when hard constraints pass).
  2. Top-level `overallStatus`: rolls up `explainerChecks` warnings (`pacing-and-dead-air` when a shot exceeds `8.5s`, or `motion-beats-and-narrative` when a long shot has `< 2` cue/camera beats) into **`"PASS_WITH_WARNINGS"`**. `benchmark.json.qaStatus` reads this top-level field.
- **Fix Implemented in Phase 13A (`src/production/pipeline.ts` + `studio-cli.ts`):** Added explicit `qaSummary` output surfacing `spaceQaStatus` (top-level), `spaceQaWarnings[]`, `audioQaVerdict` (`AUDIO_QA_PASS` / `AUDIO_QA_INCOMPLETE` / `AUDIO_QA_FAIL`), `renderedMotionQaStatus`, and `creativeQaStatus` side-by-side so no warning is ever masked behind an inner `PASS`.
