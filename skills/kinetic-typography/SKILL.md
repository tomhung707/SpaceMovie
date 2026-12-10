---
name: kinetic-typography
description: Place and animate Vietnamese kinetic labels, metric counters, and leader lines with full effective dwell-time readability and clean diacritics.
---
# Kinetic Typography Skill (Vietnamese-Safe)

- **Purpose:** Deliver legible, animated Vietnamese callouts and metrics integrated next to visual subjects without clipping, overlap, or truncated dwell.
- **Input / Output:** Input: callout anchors & emphasis cues -> Output: `KineticTextCue[]` validated against unified Vietnamese dwell rules.
- **Workflow:** Keep labels crisp (`1–6` words) -> anchor via `world-anchored` + `leaderLine` or safe screen band -> schedule `startFrame`/`endFrame` clearing half of incoming transition overlap + fade ramps -> sync `animation` (`masked-rise`, `clip-wipe`, `word-stagger`, `metric-counter`).
- **Decision Rules:** Enforce Clean Visual Standard + 3-level hierarchy: Level 1 Primary (`title`, `data-value`/`metric`, curiosity `educational-callout`), Level 2 Supporting (`scientific-label`, measurement units, diagram labels), Level 3 `subtitle`. Set `showSourceAttribution=false`, `showTechnicalAnnotations=false`, `showDebugOverlay=false`, `showScaleDisclaimerWhenRequired=false`; route sources to `source-ledger.json` & `publish-package/source-credits.md` unless `licenseAttributionRequired: true`, and handle scale caveats in narration/illustration rather than `"Sơ đồ không theo tỉ lệ"` badges. Count BOTH `text` and `subtext` when checking `3.5 words/sec + 0.55s` (min `1.2s`) while `effectiveOpacity >= 0.75`. Never overlap bottom Shorts caption band (`y >= 1420`) or hero/TomHưng faces.
- **Good / Bad Examples:** Good: Level 1 metric `"1.670 km/h"` + Level 2 `"Xích đạo"` + Level 3 karaoke subtitle. Bad: printing `"Nguồn NASA"`, `"NOAA diagram"`, `"Claim CL-01"`, or `"Debug: frame 120"` on production video frames.
- **Quality Checklist:** Full `text+subtext` dwell PASS; diacritics unclipped (`lineHeight` padding); Chrome bounding-box safe-zone PASS.
- **References:** `src/qa/unified-qa.ts`, `src/visual/motion-engine/typography.tsx`, `scripts/qa/run-advanced-visual-qa.mjs`.
- **Production Integration:** Emits `data-motion-full-text`, `data-motion-effective-opacity`, and verified by Level 2 QA.
