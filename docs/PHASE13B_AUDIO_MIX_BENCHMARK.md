# Phase 13B — Audio Mix & Loudness Benchmark

All measurements below were captured directly from `out/phase13b/metrics/audio-metrics.json` using per-stem 48 kHz WAV exports (`dialogue.wav`, `bgm.wav`, `ambience.wav`, `sfx-post-duck.wav`, `underscore.wav`, `background.wav`, `master.wav`), FFmpeg `volumedetect` + `ebur128`, 400 ms windowed speech SNR, and 1–4 kHz speech-band masking checks.

- **TTS Re-synthesized:** `0` (`ttsRegenerated: false` on all 5 jobs)
- **Video Frames Re-rendered:** `0` (`-c:v copy` stream copy on all 5 jobs)
- **Phase 13A Baselines Preserved (`phase13aBaselinesPreserved: true`):**
  - `out/review/phase13a-01-venus-preview.mp4`: `f555c4c829796698dc6441c311683ad4fce98bc0eb0cebd9f768236151263ec4`
  - `out/review/phase13a-02-earth-rings-preview.mp4`: `4a0fbf862ea598896511e3855e9cedb3c38dcd4c579939f3a9f011632e9db0c2`
  - `out/review/phase13a-03-looking-into-the-past-preview.mp4`: `f4ecfd5ffa50a97e02a065eb92f03582c11e159eac33d46f9859b3b464d1951e`

---

## 1. Bus-Level Comparison Table (Pilot 03 A/B/C + Pilots 01 & 02 Enhanced)

| Metric | Pilot 03 — **A: Original Soft** | Pilot 03 — **B: Cinematic Balanced** | Pilot 03 — **C: Cinematic Energetic** | Pilot 01 — **Venus Enhanced (B)** | Pilot 02 — **Earth Rings Enhanced (B)** |
| --- | --- | --- | --- | --- | --- |
| Output MP4 | `phase13b-audio-original.mp4` | `phase13b-audio-cinematic-balanced.mp4` | `phase13b-audio-cinematic-energetic.mp4` | `phase13b-venus-enhanced.mp4` | `phase13b-earth-rings-enhanced.mp4` |
| Duration (s) | `45.03` | `45.03` | `45.03` | `34.23` | `46.23` |
| MP4 Size (bytes) | `7,318,478` | `7,318,524` | `7,318,481` | `3,909,934` | `8,020,770` |
| Mix Wall Time (ms) | `63,484` | `47,043` | `23,119` | `14,394` | `18,460` |
| Master LUFS / TP (dBTP) | `-14.2` / `-2.1` | `-14.2` / `-2.1` | `-14.2` / `-2.1` | `-14.1` / `-2.1` | `-14.3` / `-2.1` |
| Mastering Gain (dB) | `+6.18` | `+6.18` | `+6.18` | `+6.03` | `+5.92` |
| Voice Post-Master Est. (LUFS) | `-13.92` | `-13.92` | `-13.92` | `-13.87` (`voice-tomhung`) | `-13.98` |
| **BGM Post-Master Est. (LUFS)** | `-44.32` | **`-29.22`** (`+15.10 dB` vs A) | **`-27.02`** (`+17.30 dB` vs A) | **`-29.37`** (added from 0) | **`-29.28`** |
| **BGM Below Voice Gap (LU)** | `30.4` | **`15.3`** | **`13.1`** | **`15.5`** | **`15.3`** |
| Ambience Post-Master Est. (LUFS) | `-54.52` | `-45.72` | `-43.62` | `-46.07` | `-45.98` |
| **SFX Post-Duck Est. (LUFS)** | `-55.52` | **`-41.62`** (`+13.90 dB` vs A) | **`-39.42`** (`+16.10 dB` vs A) | **`-40.67`** | **`-41.08`** |
| SFX Below Voice Gap (LU) | `41.6` | `27.7` | `25.5` | `26.8` | `27.1` |
| Peak Headroom Min (dB) | `17.78` | `7.49` | `5.31` | `6.91` | `7.32` |
| Active VO RMS SNR Min (dB) | `34.91` | `18.13` | `16.72` | `19.69` | `18.31` |
| **1–4 kHz Masking SNR (dB)** | `40.70` | **`26.00`** | **`25.20`** | **`24.40`** | **`25.60`** |
| Mean BGM Duck Delta (dB) | `12.60` | `12.60` | `14.50` | `12.70` | `12.90` |
| Max 400 ms Active Jump (dB) | `9.46` | `9.39` | `9.39` | `9.49` | `9.94` |
| SFX Count (Authored + Directed) | `4` (`4 + 0`) | `15` (`4 + 11`) | `15` (`4 + 11`) | `15` (`3 + 12`) | `18` (`1 + 17`) |
| SFX Density (/min) | `5.33` | `19.99` | `19.99` | `26.29` | `23.36` |
| Audio QA 2.0 `mixQualityStatus` | `PASS` | `PASS` | `PASS` | `PASS` | `PASS` |
| Alignment Status (Phase 13A) | `AUDIO_QA_INCOMPLETE` | `AUDIO_QA_INCOMPLETE` | `AUDIO_QA_INCOMPLETE` | `AUDIO_QA_INCOMPLETE` | `AUDIO_QA_INCOMPLETE` |
| Human Listening Test | `PENDING_HUMAN_REVIEW` | `PENDING_HUMAN_REVIEW` | `PENDING_HUMAN_REVIEW` | `PENDING_HUMAN_REVIEW` | `PENDING_HUMAN_REVIEW` |

---

## 2. Deliverable Checksums (`out/review/`)

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `out/review/phase13b-audio-original.mp4` | `7,318,478` | `b81c4065fc60e6fba132b8df4a9478cb64e3f9f214e4c931559942a67d593a1f` |
| `out/review/phase13b-audio-cinematic-balanced.mp4` | `7,318,524` | `054401ccf48a261bf2a1c2394ea8ab7d0684cb8ba4f03001e2a62d3583945d36` |
| `out/review/phase13b-audio-cinematic-energetic.mp4` | `7,318,481` | `87c24ef81d95dabc7231b772c46a467ad6e3e7bed14681a7e9d3908b26954021` |
| `out/review/phase13b-venus-enhanced.mp4` | `3,909,934` | `3d4691ad05f53ff2197fdddc663d35d99493e0819303950c6a86e450e763a5c1` |
| `out/review/phase13b-earth-rings-enhanced.mp4` | `8,020,770` | `c1b7a4965eb49722691e5f13e94a1079b85fe1bfbfd106a4d8ca03a161bf3a55` |
