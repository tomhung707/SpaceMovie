# Task Queue — Codex B (`worker/audio`, `D:\studio-audio`) — Phase 6A: TomHưng Voice Lock (`voice-tomhung`)

## Owned Directories (ONLY Edit These)
`src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `public/sfx/`, `public/ambience/`, `public/bgm/`, `tests/audio/`

## Frozen Contracts & Architecture Rule (Read Only)
- Read `docs/CHARACTER_BIBLE_TOMHUNG.md`, `contracts/registry.schema.ts`, `contracts/audio.schema.ts`, `src/audio/tts/voices.ts`, and `assets/audio.registry.json`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, `src/render/`, `src/story/`, or `assets/visual.registry.json`.
- Keep VieNeu-TTS V3 Turbo local (`pnnbao-ump/VieNeu-TTS-v3-Turbo`), `.venv-audio\Scripts\python.exe`, forced alignment, and the FFmpeg cinematic mixer intact. Do NOT rebuild TTS or mixer pipelines.

## Phase 6A Audio Deliverables — `voice-tomhung`
1. **Bundled Voice Audit & Selection (`assets/audio.registry.json`):**
   - Inspect bundled Vietnamese voices in local `VieNeu-TTS-v3-Turbo` (via `.venv-audio\Scripts\python.exe` if needed) to find the clearest **young male** preset that is strictly distinct from:
     - `Thiện Minh` (`narrator-vi-cinematic` — calm middle/narrator voice)
     - `Quang Sơn` (`voice-gatekeeper` — older gruff Central region keeper)
     - Female voices (`Ngọc Huyền`, `Thùy Dung`, etc.)
   - Register fixed voice ID **`voice-tomhung`** in `assets/audio.registry.json` with full lock metadata:
     - `role: "dialogue"`, `locked: true`, `lockVersion: "1.0.0"`, `characterId: "tomhung-v1"`, `modelFingerprint` matching exact local HuggingFace commit/revision, `profilePath: "src/audio/tts/tomhung-voice-profile.json"`, `license: "Apache-2.0"`, `compatibleRigs: ["stickman-v1", "hd2d-sprite-v1"]`.
2. **Voice Profile, Pronunciation & 5 Emotion Presets (`src/audio/tts/tomhung-voice-profile.json`, `src/audio/tts/voices.ts`):**
   - Store complete voice profile JSON containing locked `voiceId`, bundled VieNeu preset, region, `modelFingerprint`, `"TomHưng"` pronunciation mapping (if phonetic normalization helps TTS clarity while `restorePronunciation` keeps `"TomHưng"` exact in captions), and 5 emotion delivery presets:
     - `normal` (curious, natural conversational investigator)
     - `worried` (slightly slower, anxious pauses)
     - `surprised` (crisper, higher urgency, short sharp pause)
     - `determined` (firm cadence, steady confident delivery)
     - `relieved` (warm relaxed pacing, gentle exhale pause)
   - Add clean TypeScript helper(s) in `src/audio/tts/` to load/apply emotion presets without breaking existing `resolveVoice` callers.
3. **Synthesize Real Voice Samples + Comparison (`scripts/audio/generate-tomhung-samples.ts`):**
   - Synthesize real 48 kHz WAVs + aligned captions using local VieNeu-TTS V3 Turbo + forced alignment into `out/tomhung-v1/voice-samples/` (gitignored):
     - `tomhung-normal.wav`
     - `tomhung-worried.wav`
     - `tomhung-surprised.wav`
     - `tomhung-determined.wav`
     - `tomhung-relieved.wav`
     - `narrator-comparison.wav` (same test line spoken by `narrator-vi-cinematic` to prove clear audible separation)
     - `samples-manifest.json` (durations, captions, sample rate 48 kHz, measured integrated LUFS / dBTP, model fingerprint, cache status).
4. **Tests, Audio Report & Commit (`tests/audio/tomhung-voice.test.ts`, `scripts/audio/PHASE6A_TOMHUNG_AUDIO_REPORT.md`):**
   - Add unit/integration tests covering `voice-tomhung` registry metadata & lock fields, separation from `narrator-vi-cinematic` preset, `"TomHưng"` pronunciation restoration, and all 5 emotion prosody configurations.
   - Record measured synthesis timing, sample durations, LUFS/dBTP, model fingerprint, and voice separation in `scripts/audio/PHASE6A_TOMHUNG_AUDIO_REPORT.md`.
   - Run `npm.cmd run typecheck` and `npm.cmd test`, verify `git status` keeps `out/` & `.cache/` untracked, and commit cleanly on `worker/audio`.
