---
name: cinematic-editor
description: Configures audio-driven smart editing parameters (silence trim, lead-in/tail-out defaults, J-cuts, L-cuts, reaction cuts, flashback grading, and motivated camera motifs) cleanly on integer 30fps timelines.
---

# Cinematic Editor Skill

Follow [CINEMATIC_EDITING_BIBLE.md](file:///d:/animation-studio/docs/CINEMATIC_EDITING_BIBLE.md) when configuring `shot.editing` inside `film.json` and `brief.json`.

## Smart Editing Defaults & Rules
1. **Default Voice Windows:** Set `trimVoSilence: true`, `leadInMs: 120–300`, `tailOutMs: 250–500` (`400–1200` for emotional reaction shots).
2. **J-Cuts (`audioPrelapFrames`):** Pull incoming dialogue or sharp SFX `6–18` frames (`0.2–0.6s`) earlier over the outgoing shot to tighten transitions.
3. **L-Cuts (`voiceCarryToShotIds` + `voiceCarryFromShotId`):** Split long lines visually across a `reverse-shot`, `reaction`, or `clue-insert` while keeping one natural continuous TTS utterance.
4. **Anti-Repetition:** Never place 3+ shots in a row with the same `camera` + `background` + `motion`. Alternate `wide`, `medium`, `ots`, `reverse-shot`, `reaction`, `clue-insert`, and `reveal-closeup`.
5. **Integer 30fps Discipline:** All timeline compilation, caption spans, J/L-cut `VoSpan` offsets, and SFX cues must compile to exact integer frames (`totalDurationMs === frameToMs(totalFrames, 30)`) with `0 ms` drift against the mixed master WAV.
