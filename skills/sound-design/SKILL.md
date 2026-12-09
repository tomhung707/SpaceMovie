---
name: sound-design
description: Direct Vietnamese TTS phrasing, pronunciation maps, semantic TomHung SFX, cooldown anti-spam, ducking, and -16 LUFS mastering without masking speech.
---
# Sound Design Skill (`voice-tomhung` & Cosmic SFX)

- **Purpose:** Support visual clarity, TomHưng personality, and emphasis with intelligible Vietnamese voice and restrained spatial audio.
- **Input / Output:** Input: VO lines + `motionEvents` -> Output: VieNeu-TTS WAV + alignments + `emphasis-cues` + mapped SFX (`src/audio/motion-sfx-mapper.ts`) + `-16 LUFS / -1 dBTP` stereo mix.
- **Workflow:** Verify locked voice profile -> resolve `COSMIC_PRONUNCIATION_MAP` -> synthesize/align locally via `.venv-audio` -> map semantic motion events reusing Phase 6B library + TomHưng SFX -> enforce cooldowns (`>= 8` frames min gap, whoosh/pop throttles) -> duck BGM cleanly.
- **Decision Rules:** Do NOT put whoosh/pop on every small arm gesture; preserve intentional quiet beats; check low-confidence alignment words and fall back to phrase windows when needed.
- **Good / Bad Examples:** Good: crisp `0.9s` original TomHưng brand chime at opening + subtle cloth/crown bounce at impact + clear VO above ducked space bed. Bad: loud SFX bursts burying scientific numerals.
- **Quality Checklist:** Level 6 Audio QA PASS (`-16 ± 1.5 LUFS`, `<= -1 dBTP`, 0 clipping, deterministic mix, 100% pronunciation fixtures).
- **References:** `src/audio/tts/voices.ts`, `src/audio/motion-sfx-mapper.ts`, `src/audio/audio-qa.ts`.
- **Production Integration:** Compiled through `timeline-compiler.ts` and mixed via `src/audio/mix-cinematic.ts`.
