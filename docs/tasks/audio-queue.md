# Task Queue — Codex B (`worker/audio`, `D:\studio-audio`) — Phase 6C: Episode 01 Audio Production

## Owned Directories (ONLY Edit These)
`src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `public/sfx/`, `public/ambience/`, `public/bgm/`, `tests/audio/`

## Frozen Contracts & Architecture Rule (Read Only)
- Read `projects/tomhung-ep01-last-guest/brief.json`, `projects/tomhung-ep01-last-guest/speech-settings.json`, `src/audio/tts/tomhung-voice-profile.json`, `assets/audio.registry.json`, and `docs/CHARACTER_BIBLE_TOMHUNG.md`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, `src/render/`, `src/story/`, `projects/`, or `assets/visual.registry.json`.
- Keep `voice-tomhung` (`Xuân Vĩnh`), `narrator-vi-cinematic` (`Thiện Minh`), `voice-gatekeeper` (`Quang Sơn`), and `voice-villager` (`Thùy Dung`) locked; do NOT alter voice identities.
- Keep `public/audio/phase6b/` WAVs intact (or rebuild with `.\.venv-audio\Scripts\python.exe scripts/audio/sound_library.py build` if absent).

## Phase 6C Audio Deliverables — `ep01-last-guest`
1. **Per-Shot Emotion Prosody & Low-Confidence Phrase Subtitle Fallback (`scripts/audio/manifest.ts`, `src/audio/align/stable.ts`, `src/audio/subtitles/`):**
   - When `speech-settings.json` specifies `emotion` (`normal`, `worried`, `surprised`, `determined`, `relieved`) for a `voice-tomhung` shot (using `src/audio/tts/tomhung-voice-profile.json`), apply its `speed`, `punctuationPauses`, `pauseAfterMs`, and `pronunciationMap` (`"TomHưng"` -> `"Tôm Hưng"` while restoring exact `"TomHưng"` in captions) automatically inside `scripts/audio/manifest.ts`!
   - Inspect forced-alignment confidence scores across Episode 01 utterances: add deterministic phrase-level fallback clustering in `src/audio/subtitles/` (or alignment normalization) when adjacent word tokens have very low confidence (`< 0.15`) or ultra-short sub-30ms spikes so Vietnamese subtitles read smoothly without erratic single-character strobe highlights.
2. **Real VieNeu-TTS V3 Turbo Synthesis & Alignment for Episode 01:**
   - Run `HF_HUB_OFFLINE=1` local synthesis + forced alignment for all spoken shots of `projects/tomhung-ep01-last-guest/brief.json` using `projects/tomhung-ep01-last-guest/speech-settings.json`.
   - Support an optional `--out-manifest=<path>` flag (or work from a copy of `brief.json` inside `out/tomhung-ep01-last-guest/`) so `projects/tomhung-ep01-last-guest/` stays completely untouched on `worker/audio`, while writing generated Episode 01 `vo.manifest.json`, `ep01-timeline.json`, `master.wav`, `subtitles.srt`, `subtitles.vtt`, and `ep01-audio-qc.json` strictly into **gitignored** `out/tomhung-ep01-last-guest/` (plus WAVs under gitignored `public/audio/vo/`).
3. **Full 6-Stem Episode 01 Mix & Master QC (Phase 6B Sound Library):**
   - Compile timeline using `compileTimeline` + `extractMotionContacts` so multi-take surface footsteps (`dirt`, `wood`, `grass`, `stone`), `tomhung-compass-click`/`activate`/`anomaly`, `book-open`, `gate-latch-metal`, `wooden-door`/`wooden-door-close`, `lantern-frame-tap`, `cinematic-threshold-whoosh`, `rain-eaves-ambience`, and 3-act BGM crossfades + intentional silences (`s03`, `s34`) synchronize tightly to visual contact frames.
   - Verify `-16.0 LUFS ± 1`, `<= -1.0 dBTP`, zero clipped samples, zero `missingOptionalTakes` issues, and `0 ms` duration mismatch against compiled timeline.
4. **Tests, Report & Commit (`tests/audio/ep01-audio.test.ts`, `scripts/audio/PHASE6C_EP01_AUDIO_REPORT.md`):**
   - Add automated unit/integration tests verifying per-shot `speech-settings.json` emotion preset resolution for `voice-tomhung` and low-confidence phrase-level caption stabilization.
   - Write `scripts/audio/PHASE6C_EP01_AUDIO_REPORT.md` reporting synthesis wall time, cache hits, aligned utterance count, total VO duration, low-confidence token inspection & phrase fallback count, Phase 6B SFX cue count, and measured PCM LUFS / dBTP.
   - Run `npm.cmd run typecheck` and `npm.cmd test`, ensure `git status` keeps `out/`, `.cache/`, and `public/audio/**/*.wav` untracked, and commit cleanly on `worker/audio`.
