# Phase 13B — Audio QA 2.0 Report

- **Generated From:** `out/phase13b/metrics/audio-qa-v2-summary.json` & `out/phase13b/metrics/audio-metrics.json`
- **Overall Gate Status:** **`PHASE_13B_AUDIO_HUMAN_REVIEW_PENDING`**

---

## 1. Transparent Status Separation (Anti-False-Positive Policy)

`runAudioQaV2` (`src/audio/audio-qa-v2.ts`) explicitly decouples three independent truth dimensions so mix improvements never mask alignment uncertainty or substitute for human listening:

1. **`mixQualityStatus`:** Automated acoustic/engineering checks on rendered stems and master WAV (`PASS` / `PASS_WITH_WARNINGS` / `FAIL`).
2. **`alignmentConfidenceStatus`:** Carried directly from Phase 13A's Vietnamese CTC alignment QA (`audio-qa-report.json`). Because Phase 13B did not alter or re-synthesize VO stems, all 3 pilots retain **`AUDIO_QA_INCOMPLETE`** honestly without hiding low-confidence CTC tokens.
3. **`humanListeningTest`:** Explicitly recorded as **`executed: false`**, **`status: "PENDING_HUMAN_REVIEW"`** across all 5 renders until the user listens and selects Preset B or C.

---

## 2. Per-Job Audio QA 2.0 Results

| Job ID | Preset | `mixQualityStatus` | `alignmentConfidenceStatus` | `humanListeningTest` | Clipping | Missing/License Issues | Overused SFX | Detected Issues |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `abc-a-original` | `original-soft` | `PASS` | `AUDIO_QA_INCOMPLETE` | `PENDING_HUMAN_REVIEW` | `false` | `0` / `0` | `[]` | `none` |
| `abc-b-balanced` | `cinematic-balanced` | `PASS` | `AUDIO_QA_INCOMPLETE` | `PENDING_HUMAN_REVIEW` | `false` | `0` / `0` | `[]` | `none` |
| `abc-c-energetic` | `cinematic-energetic` | `PASS` | `AUDIO_QA_INCOMPLETE` | `PENDING_HUMAN_REVIEW` | `false` | `0` / `0` | `[]` | `none` |
| `pilot-01-venus-enhanced` | `cinematic-balanced` | `PASS` | `AUDIO_QA_INCOMPLETE` | `PENDING_HUMAN_REVIEW` | `false` | `0` / `0` | `[]` | `none` |
| `pilot-02-earth-rings-enhanced` | `cinematic-balanced` | `PASS` | `AUDIO_QA_INCOMPLETE` | `PENDING_HUMAN_REVIEW` | `false` | `0` / `0` | `[]` | `none` |

### Key Checks Verified on All 5 Jobs
- **Integrated Loudness (`shorts-14lufs`):** `-14.1` to `-14.3 LUFS` (within `-14.0 ± 1.0 LUFS`).
- **True Peak Ceiling:** `-2.1 dBTP` across all 5 masters (`<= -1.0 dBTP` limit, zero clipping).
- **1–4 kHz Mobile Speech Clarity:** `24.4–26.0 dB` bandpass SNR on Preset B/C (`40.7 dB` on A), well above the `13.0 dB` (B) and `11.0 dB` (C) floors.
- **Commercial License Verification:** `12 / 12` audio assets verified `ORIGINAL-INTERNAL` (`commercialSafe: true`).
- **SFX Variety & Cooldowns:** `0` triple consecutive repeats, `0` overused assets, cooldowns respected around breath pockets.

---

## 3. Out-of-Scope & Known Unchanged Issues

- **Pilot 02 Rendered Motion QA (`L12-rendered-motion FAIL`):** Phase 13A flagged `analyze_rendered_motion.py:197` (empty background ROI on `s03_equator`) on Pilot 02. Because Phase 13B is strictly audio-only (`-c:v copy`, `0` re-rendered frames), that Phase 13A visual/motion QA defect remains unchanged and documented in `out/phase13b/metrics/audio-qa-v2-summary.json`.
- **Voice Presets Untouched:** Pilot 01 keeps `voice-tomhung`, while Pilots 02 & 03 keep `narrator-vi-explainer`. Neither voice identity nor `tomhung-cosmic-v1` has been promoted from `candidate` to locked canon.
