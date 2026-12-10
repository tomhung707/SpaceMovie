---
name: creative-review
description: Evaluate rendered contact sheets and preview videos on the 100-point Creative QA rubric, generate comprehension prompts, and escalate to human sign-off.
---
# Creative Review Skill

- **Purpose:** Deliver honest, timestamped artistic critique and story-comprehension checks before handing preview bundles to the user.
- **Input / Output:** Input: preview `.mp4` + contact sheet + Levels 1–6 metrics -> Output: Level 7 100-point Creative QA rubric + Level 8 comprehension questions (`HUMAN_REVIEW_PENDING`).
- **Workflow:** Confirm L1–L6 & L12 Rendered Motion hard gates first -> verify optical flow / ROI / static dwell metrics & contact sheets visually via `read_file` -> score all 8 rubric dimensions (`target >= 80/100`) with exact frames/timestamps/severity (`P0..P3`) -> never award high `camera-transitions` score when cameras are static or frozen after frame 45 -> fix targeted segment issues (`<= 3` loops) -> stop cleanly for human review.
- **Decision Rules:** **NEVER** overwrite `FAIL` hard gates with high creative scores; **NEVER** mark `humanApproval = approved`, set `tomhung-cosmic-v1 = LOCKED`, or fabricate human viewer survey scores. Flag any visible source citation (`Nguồn NASA/ESA/NOAA`), technical ledger note, or debug overlay in production renders as a Clean Visual Standard `P1` failure (`FAULT_CLEAN_VISUAL_POLLUTION`), unless explicitly flagged `licenseAttributionRequired: true`.
- **Good / Bad Examples:** Good: flagging `t=4.2s` where TomHưng's outstretched hand slightly clips `"109×"` badge as `P1` and adjusting cue Y offset before re-rendering that segment. Bad: auto-marking 95/100 and claiming human pass from script alone.
- **Quality Checklist:** All rubric categories cite real timestamps & evidence; max 3 fix loops respected; human review clearly flagged `HUMAN_REVIEW_PENDING`.
- **References:** `docs/ADVANCED_QA_BIBLE.md`, `src/qa/advanced-qa.ts`.
- **Production Integration:** Populates Creative QA & Story Comprehension sections of the Phase 10C Review Bundle.
