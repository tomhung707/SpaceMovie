---
name: retention-critic
description: Evaluates hook strength, dead air, mid-episode tension, shot variety, and audio-visual momentum using word-aligned VO timing rather than structural rubrics alone.
---

# Retention Critic Skill

Structural checklists alone (like `story-critic.ts` `9.11/10`) do NOT guarantee watchability. Use `scripts/qa/pacing-audit.ts` to enforce watchable pacing.

## Evaluation Rules
1. **Measure VO From Word Alignment Only:** Compute speech start/end strictly from `vo.manifest.json` (`captions`) and `VoSpan` timings — never infer speech bounds from master WAV RMS (which includes BGM and ambience).
2. **Audit Every Gap > 1.5s:** Any spoken shot holding > `1.5s` after speech ends without a documented `editing.intentionalHoldReason` or visible physical action fails Editing QA.
3. **Eliminate Passive Listening:** Break monologue or long dialogue lines with **L-cut** reaction shots, **clue inserts**, or **shot/reverse-shot** cuts while the line continues cleanly.
4. **Cut Non-Essential Padding:** Never inflate `minFrames` to chase an arbitrary runtime target; trim silent transitions to <= `3.5s` unless an explicit dramatic beat requires silence.
5. **Run Radio Play First:** Listen to / review the full narration + dialogue + SFX + BGM mix before rendering pixels to verify retention purely on storytelling and pace.
