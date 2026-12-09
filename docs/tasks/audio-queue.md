# Task Queue — Codex B (`worker/audio`, `D:\studio-audio`) — Phase 5 Artistic Quality Upgrade

## Owned Directories (ONLY Edit These)
`src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `public/sfx/`, `public/ambience/`, `public/bgm/`, `tests/audio/`

## Frozen Contracts & Architecture Rule (Read Only)
- Do NOT rebuild TTS (`VieNeu-TTS V3 Turbo`), forced alignment (`stable-ts`), or the FFmpeg mixer/QC architecture — keep all proven Phase 4 contracts & scripts working cleanly.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, `src/render/`, or `assets/visual.registry.json`.

## Phase 5 Artistic Polish Deliverables
1. **Richer Ambience Depth (`scripts/audio/make_cinematic_assets.py` -> regenerate WAVs, bump versions to `2.0.0`):**
   - Deepen stereo texture & subtle spatial variation (keeping **0 LSB seamless wrap jump**) on:
     - `forest-wind-ambience` (layered wind swells through pines, delicate distant night atmosphere)
     - `night-village-ambience` (distant crickets, soft night air, subtle distant wooden shutter/eave creak)
     - `inn-hearth-ambience` (warm hearth crackle with gentle timber room resonance)
2. **Non-Repetitive Evolving Cinematic Score (`mystery-intro-score`, `lantern-tension-score`, `revelation-outro-score`):**
   - Replace repetitive short rhythmic ostinatos with slower, expressive folklore phrasing, breathing rests between motifs, richer warm pads/plucked harmonics, and clear dramatic arc from cold curfew mystery -> suspended lantern tension -> luminous emotional resolution (0 LSB loop seam preserved).
3. **Expressive Vietnamese Narration & Dialogue Pacing (`assets/audio.registry.json`, `src/audio/tts/voices.ts`):**
   - Tune preset delivery speeds & punctuation pauses (`narrator-vi-cinematic` around `0.90` with deeper `commaMs`/`clauseMs`/`sentenceMs` breathing pauses; `voice-traveler` clear & inquisitive; `voice-gatekeeper` measured & grave; `voice-villager` natural), preserving exact text/alignment invariants.
4. **Contact SFX & Mix Balance Polish (`src/audio/mix/cinematic.ts`, `assets/audio.registry.json`):**
   - Audit foley contact presence (`footstep-dirt`, `footstep-wood`, `footstep-grass`, `wooden-door`, `object-pick`, `object-place`, `cloth`) and dramatic silence transitions so footsteps/props feel grounded without fighting narration or feeling dry.
5. **Verification & Commit:**
   - Regenerate WAV assets via `.venv-audio\Scripts\python.exe`, verify `0 LSB` loop seam QC, inspect loudness (`-16 LUFS`, `<= -1.0 dBTP`), update `scripts/audio/PHASE5_BENCHMARK.md`, ensure `npm.cmd run typecheck` and `npm.cmd test` pass, and commit cleanly on `worker/audio`.
