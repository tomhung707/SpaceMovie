---
name: pacing-and-editing
description: Control visual beat cadence, speech pause trimming, emphasis sync, and intentional static holds without empty dead air or manic jump cuts.
---
# Pacing & Editing Skill

- **Purpose:** Maintain engaging rhythmic momentum (~2–5s semantic progression per beat) driven by real aligned VO and comprehension needs.
- **Input / Output:** Input: `vo.manifest.json` + beats -> Output: shot timings, beat frame spans, `narrationAlignment` offsets, and `intentionalHoldReason`.
- **Workflow:** Align beat openings to `emphasis-cues.ts` word timings -> trim unexplained >900ms trailing dead air -> insert multiple visual beats inside long sentences -> mark quiet payoff pauses explicitly with `intentionalHoldReason`.
- **Decision Rules:** Never count starfield drift, karaoke highlight, progress bar, or passive idle loop as semantic progression; never speed up TTS unnaturally or chop reading time just to force green metrics.
- **Good / Bad Examples:** Good: `0.2s` pre-roll -> action hits on emphasis word -> `0.9s` labeled intentional hold on `1.74m` reveal. Bad: TomHưng staring motionless for 3 seconds after VO ends.
- **Quality Checklist:** Hook `< 3s`; zero unexplained idle `>= 2.0s`; beat-to-emphasis drift `<= 300ms`; balanced composition changes.
- **References:** `docs/SCIENCE_STORYTELLING_BIBLE.md`, `src/compiler/timeline-compiler.ts`.
- **Production Integration:** Audited automatically in Level 5 Pacing QA (`src/qa/advanced-qa.ts`).
