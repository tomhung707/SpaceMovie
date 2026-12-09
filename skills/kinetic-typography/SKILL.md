---
name: kinetic-typography
description: Place and animate Vietnamese kinetic labels, metric counters, and leader lines with full effective dwell-time readability and clean diacritics.
---
# Kinetic Typography Skill (Vietnamese-Safe)

- **Purpose:** Deliver legible, animated Vietnamese callouts and metrics integrated next to visual subjects without clipping, overlap, or truncated dwell.
- **Input / Output:** Input: callout anchors & emphasis cues -> Output: `KineticTextCue[]` validated against unified Vietnamese dwell rules.
- **Workflow:** Keep labels crisp (`1–6` words) -> anchor via `world-anchored` + `leaderLine` or safe screen band -> schedule `startFrame`/`endFrame` clearing half of incoming transition overlap + fade ramps -> sync `animation` (`masked-rise`, `clip-wipe`, `word-stagger`, `metric-counter`).
- **Decision Rules:** Count BOTH `text` and `subtext` when checking `3.5 words/sec + 0.55s` (min `1.2s`) while element `effectiveOpacity >= 0.75`. Never overlap bottom Shorts caption band (`y >= 1420`) or hero/TomHưng faces.
- **Good / Bad Examples:** Good: short metric `"1,74 m"` animating cleanly to exact verified target `1.74` beside a leader line clearing the Sun rim. Bad: 10-word title+subtext flashing `2.67s` over an `iris-portal` transition.
- **Quality Checklist:** Full `text+subtext` dwell PASS; diacritics unclipped (`lineHeight` padding); Chrome bounding-box safe-zone PASS.
- **References:** `src/qa/unified-qa.ts`, `src/visual/motion-engine/typography.tsx`, `scripts/qa/run-advanced-visual-qa.mjs`.
- **Production Integration:** Emits `data-motion-full-text`, `data-motion-effective-opacity`, and verified by Level 2 QA.
