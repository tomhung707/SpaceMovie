# Episode 01 QA Report — Phase 6C (`960x540` Animatic Checkpoint)

**Project:** `ep01-last-guest` (`TomHưng — Vị khách cuối cùng của quán trọ`)  
**Date:** 2026-12-09  
**Checkpoint Scope:** Full `960x540` animatic with real VieNeu-TTS V3 Turbo audio, Phase 6B SFX/BGM, chapter checkpoints, and visual inspection prior to user gate for `1920x1080` Master.

## 1. Story & Pre-Production QA (`compile-preprod` + `story-critic`)
- **Structure & Timeline:** `44` shots across `4` chapters (`ch1`–`ch4`), `9,013` frames (`300.433 s`, `30 fps`), compiled cleanly in `aligned-vo` mode from real TTS/alignment durations.
- **Asset Resolution:** `61/61` assets reused from verified registry (`0` missing, `0` new visual assets needed, `0` license-blocked, `okForProduction: true`).
- **Story Critic (run once post-polish):** `PASS` (`overallScore: 9.11 / 10`, `9/9` structural criteria passed).
- **Script Polish Check:**
  - Hook in opening `13s` (`s01`–`s03`): T-compass anomaly (`tomhung-compass-anomaly`) + 3 knocks + reply knock established before narrator title beat.
  - Spoken continuity: Natural Vietnamese lines with self-contained key origin (`s30`), Anh Thư 12-year secrecy (`s35`), real knock physics (`s36`), Ông Tám lantern covenant (`s37`), `mysterious` → `villager` identity transition (`s34`–`s35`), and `Tháp Chuông Sương` sequel map lead (`s42`).
- **Human Editorial Approval (`story-critic-report.json`):** `pending` (awaiting user review of the animatic).

## 2. Audio & Caption Master QA (`ep01.ts` + `verify-master-qc --require-video`)
- **Real Synthesis & Alignment:** `31` real offline VieNeu-TTS utterances (`voice-tomhung`: 16, `narrator-vi-cinematic`: 3, `voice-gatekeeper`: 7, `voice-villager`: 5), `100%` TTS/alignment cache hit (`31/31`) on `main` integration pass.
- **Subtitle Stabilization:** `617` raw aligned tokens → `117` low-confidence tokens and `6` short tokens (`< 40ms` threshold handled) merged into `106` readable fallback phrases → `508` final tokens (`75` cues) exported cleanly to `subtitles.srt` (`6,137 bytes`) and `subtitles.vtt`.
- **SFX & Musical Continuity:** `98` SFX cues total (`41` Phase 6B real takes + compass contact cues), `2` score crossfades (`24,000` samples overlap each), intentional score silence beats (`s03` knock isolation, `s34` confession beat), and `6/6` BGM/ambience loop seams verified `pass: true` (`0` jump/slope/RMS discontinuities).
- **Loudness & A/V Sync (`verify-master-qc --require-video` on `preview-960x540.mp4`):**
  - PCM `master.wav`: `-16.05 LUFS`, `-1.65 dBTP` (`-1.649133 dBFS`), `0 ms` duration mismatch, `0` clipped samples.
  - AAC stream in MP4: `-16.06 LUFS`, `-1.58 dBTP`.
  - A/V sync: `expectedSeconds: 300.433333`, `startDeltaSeconds: 0`, `endDeltaSeconds: 0`, `formatPass: true`, `syncPass: true` (`9,013` frames, `960x540`, `30 fps`, `yuv420p`, `bt709`).

## 3. Visual & Continuity QA (`ep01-visual.test` + Frame Inspection)
- **Foot-Plant Stability:** Visual worker deterministic audit passed (`24,327` planted pairs checked, max drift `1.78e-15`).
- **Visual Inspection Defect Found & Fixed:** During visual review of `chapter-4.png`, `s37` (`gatekeeper`, `book`, and `villager` placement) was crowded around `z=0.5`. Adjusted prop/character positions in `projects/tomhung-ep01-last-guest/film.json`, recompiled `brief.json`/`storyboard.json`/`timeline.json`, and re-verified `frame-037.png` cleanly.
- **Animatic Frame Spot-Checks (`preview-960x540.mp4`):** Inspected `animatic-check-ch1.png`..`ch4.png`, `storyboard-contact-sheet.png`, `frame-002.png`, `frame-032.png`, `frame-035.png`, `frame-037.png`, and `thumb-03-dawn-map.png`. Confirmed legible pixel-art props (T-compass notch, ledger ink, wax seals, barrel wet wick, chest T-lock, northern map), clear `tomhung-v1` silhouette, safe-zone landscape captions, and `0` WebGL errors across all `16` rendered segments.

## 4. Known Limits & Unverified Items (Honesty Disclosure)
- **Human Playback Review Pending:** Full 5-minute end-to-end human viewing/listening of `out/tomhung-ep01-last-guest/preview-960x540.mp4` has NOT yet been performed by the user (only automated QA checks + extracted still frames + `verify-master-qc` ran on this environment).
- **1920x1080 Master Deferred:** High-resolution `1920x1080` render (`final-1920x1080.mp4`) and `EP01_WEBGL=1` final render test are intentionally held until user approval of the `960x540` animatic.
- **Series Memory Canon Unchanged:** `projects/tomhung-series/series-memory.json` `approved-canon` remains untouched; proposed additions are staged in `projects/tomhung-ep01-last-guest/series-memory-delta.json`.
