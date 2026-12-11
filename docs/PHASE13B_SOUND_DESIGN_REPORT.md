# Phase 13B — Sound Design & Audio Intelligence Report

- **Status:** `PHASE_13B_AUDIO_HUMAN_REVIEW_PENDING`
- **Base Checkpoint:** `c974a47` (tag `phase13a-checkpoint`, runtime `cosmic-motion-1.5.0`)
- **Scope:** Audio-only cinematic sound design upgrade across the 3 Phase 13A Shorts (`0` Remotion video frames re-rendered, `0` VieNeu-TTS calls, `phase13aBaselinesPreserved: true`)

---

## 1. Audit of Phase 13A Audio & Root Cause of Quiet Mixes

Inspection of the Phase 13A project artifacts (`projects/*/brief.json`, `projects/*/timeline.json`) and pre-master stems revealed three concrete causes why BGM and SFX sounded nearly inaudible on speakers and mobile devices:

1. **Extreme negative linear gain staging in Phase 13A defaults:**
   - Phase 13A Pilot 03 (`cosmic-tai-sao-khi-nhin-vao-vu-tru-chung-ta-dan`) used `scoreGain = 0.038` (`-28.4 dB`), `ambienceGain = 0.016` (`-35.9 dB`), and `maxSfxGainDb = -32`.
   - Combined with `bedScale = 0.70` and `duckedGain / baseGain = 0.20 / 0.65` (`-10.2 dB`), actual measured post-master stems sat at **`-44.32 LUFS`** for BGM (`30.4 LU` below voice), **`-54.52 LUFS`** for ambience, and **`-55.52 LUFS`** for post-duck SFX (`41.6 LU` below voice).
2. **`measureVoHeadroom` peak-vs-RMS crest factor mismatch:**
   - `verifyVoHeadroom` (`src/audio/mix/master-qc.ts`) compares 400 ms active speech RMS (down to `-28 dBFS`) against instantaneous backing stem **sample peak**.
   - Raw `bgm/cosmic-curiosity-bed.wav` has `-24.3 dBFS` RMS and `-6.9 dBFS` peak (`17.4 dB` crest factor), while raw SFX transients reach `-4.5 dBFS`. Enforcing `14 dB` peak headroom without bus compression pushed BGM/SFX RMS 30–42 LU beneath voice.
3. **Missing score/ambience spans & sparse authored SFX:**
   - Pilot 01 (*Tại sao trên Sao Kim, một vòng tự quay lại dài hơn một năm?*) had `scoreSpans = 0`, `ambienceSpans = 0`, and only `3` `sfxCues`. Its VO uses `voice-tomhung` (`-13.87 LUFS` post-master est.), distinct from Pilot 02 and Pilot 03 (`narrator-vi-explainer`). Both voices were preserved untouched.
   - Pilot 02 (*Điều gì xảy ra nếu Trái Đất có vành đai như Sao Thổ?*) had only `1` authored `sfxCue` (`scoreSpans = 1`, `ambienceSpans = 1`).

---

## 2. New Original Cosmic SFX Assets (`ORIGINAL-INTERNAL`)

Generated deterministically via `scripts/audio/make_phase13b_cosmic_sfx.py` as canonical 48 kHz 16-bit stereo PCM WAVs, registered in `assets/audio.registry.json` and `.agents/skills/tomhung-production/references/asset-registry-digest.json`:

| ID | File | Bytes | License | SHA-256 |
| --- | --- | ---: | --- | --- |
| `cosmic-riser` | `public/sfx/cosmic-riser.wav` | 307,244 | `ORIGINAL-INTERNAL` | `98e7a7ddf39df2ca85ef8c1359bfc78716d5ac4adb2b126ed795695633e0d9d7` |
| `cosmic-digital-tick` | `public/sfx/cosmic-digital-tick.wav` | 23,084 | `ORIGINAL-INTERNAL` | `df9eeff3668ea270f43f4254965887ff9158d99552cc53b6e1eb09058c0b05b9` |
| `cosmic-energy-pulse` | `public/sfx/cosmic-energy-pulse.wav` | 105,644 | `ORIGINAL-INTERNAL` | `5248d6d9277db058e7414aed42fe1236d4f60edbd10af6c62fd9226ae34f5f48` |
| `cosmic-sweep-wide` | `public/sfx/cosmic-sweep-wide.wav` | 182,444 | `ORIGINAL-INTERNAL` | `e4a7419b9d4f804facd56df40a99559d27f6e99e3a1e5265256af4787eff26bc` |

All 12 audio assets used in Phase 13B mixes carry `ORIGINAL-INTERNAL` commercial-safe licenses (`out/phase13b/metrics/license-manifest.json`, `commercialSafe: true`).

---

## 3. Audio Mix Presets (`src/audio/mix/audio-presets.ts`)

| Preset ID | Status | `scoreGain` | `ambienceGain` | `bedScale` | BGM Duck (`base -> ducked`) | SFX Independent Floor | Bus Shaping |
| --- | --- | ---: | ---: | ---: | --- | ---: | --- |
| `original-soft` | Regression Baseline (unchanged) | `0.038` | `0.016` | `0.70` | `0.65 -> 0.20` | `0.20` (bed-linked) | None |
| `cinematic-balanced` | **Candidate Default (un-locked)** | `0.21` | `0.044` | `0.88` | `0.92 -> 0.34` | `0.38` | BGM `HP 45 Hz`, `-3.5 dB @ 2 kHz` speech carve, `acompressor -34 dB / 8:1`; SFX `HP 60 Hz`, `acompressor -34 dB / 8:1` |
| `cinematic-energetic` | Energetic Option (un-locked) | `0.27` | `0.056` | `0.92` | `1.00 -> 0.31` | `0.42` | BGM `HP 40 Hz`, `+1.5 dB @ 100 Hz`, `-4.5 dB @ 2 kHz`, `+1.5 dB @ 7.5 kHz`, `acompressor -34 dB / 8:1`; SFX `+1.5 dB @ 3.2 kHz`, `acompressor -33 dB / 8:1` |

*Technical note:* FFmpeg `acompressor` uses `makeup=1` (minimum valid `[1..64]`) and avoids `alimiter` without `:level=0`, preventing auto-normalization from blowing headroom. `buildDuckedMasterGraph` in `src/audio/mix/cinematic.ts` keeps `original-soft` bit-exact with legacy tests.

---

## 4. Automatic Sound Direction (`src/audio/sound-director.ts`)

`applySoundDirection()` deterministically reads compiled `shots`, `motionScene.cameraDirector`, `motionScene.objects[]`, `tomhungStates[]`, `textCues[]`, and `breathPockets[]` without changing shot boundaries or VO timestamps:

1. **Background Music & Ambience Intelligence:** Automatically injects `cosmic-curiosity-bed` (`intro` -> `explanation` -> `build-up` -> `tension`/`climax` -> `resolution` arc) and continuous `deep-space-bed` ambience when absent (fixing Pilot 01 Venus).
2. **6-Category Semantic SFX (`foreground`, `character`, `transition`, `scientific`, `ui-typography`, `atmospheric`):** Maps camera sweeps (`cosmic-sweep-wide` / `cosmic-whoosh`), TomHưng acting states (`tomhung-appear`, `tomhung-surprise`, `tomhung-science-reveal`, `tomhung-brand-signature`, `tomhung-flyby`), scientific beams/orbits/charts (`cosmic-energy-pulse`, `cosmic-orbit-chime`, `cosmic-scale-ping`, `cosmic-digital-tick`), hero metric typography cues, hook impact, pre-payoff `cosmic-riser`, and payoff resolve, with spatial X-panning, `450 ms` minimum global gap, `3000 ms` whoosh cooldown, `1200 ms` pop/tick cooldown, breath-pocket exclusion, and zero 3x consecutive repeats.

---

## 5. Clean Visual & Guardrail Compliance

- Visual streams were copied directly with FFmpeg `-c:v copy` (`0` pixels modified, Clean Visual Standard intact).
- `tomhung-cosmic-v1`, `voice-tomhung`, `cinematic-balanced`, and `cinematic-energetic` remain un-locked (`status: "candidate"` / `audioPresetLockStatus: "pending-human-approval"`) pending human listening review.
