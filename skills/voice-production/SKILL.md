---
name: voice-production
description: Synthesize natural Vietnamese narration with local VieNeu-TTS V3 Turbo, forced alignment, semantic audio beds/SFX, common-origin stems, and Level 6 intelligibility verification.
---
# Voice Production Skill (Local VieNeu-TTS V3 Turbo)

- **Purpose:** Produce clear, deterministic, intelligible Vietnamese VO, forced-aligned captions, and ducked cinematic audio mixes strictly offline without paid TTS APIs.
- **Input / Output:** Input: `brief.json` + `speech-settings.json` -> Output: cached `vo.manifest.json`, WAV utterances, `stems/{dialogue,background}.wav`, repeat-mix checksum, `master.wav`, and `subtitles.srt`.
- **Workflow:** Normalize scientific numbers & units into clean Vietnamese pronunciation maps -> run `synthesizeProjectSpeech` in `.venv-audio` -> select non-masking underscore beds (`cosmic-curiosity-bed` + `deep-space-bed`, keeping manual SFX `<= 0.25` during speech and never duplicating auto-triggered `tomhung-brand-signature`) -> verify Level 6 `>= 12 dB` momentary active-speech headroom (`-28 dB` gate), `-16 ± 1.5 LUFS`, `<= -1.0 dBTP`.
- **Decision Rules:** Preserve `narrator-vi-explainer` / `voice-tomhung` candidate identity without unauthorized voice swaps; report `ALIGNMENT_FALLBACK` low-confidence tokens honestly in `audio-qa-report.json`.
- **References:** `src/audio/audio-qa.ts`, `src/audio/mix/render-cinematic.ts`, `assets/audio.registry.json`.
