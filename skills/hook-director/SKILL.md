---
name: hook-director
description: Author and verify the opening beat for every Vietnamese TomHưng science Short, from a topic and sourced explanation through phone-size preview QA.
---

# TomHưng Hook Director

Read [the visual bible](../../docs/TOMHUNG_HOOK_VISUAL_BIBLE.md). Run this workflow inside `tomhung-production` after researching the topic and before TTS. The user can supply just a topic.

1. Find a concrete subject, a question and an answer you can show in a later shot. Link that answer to the claim ledger. Treat conditions and comparisons in the source as part of the question.
2. Draft 3–5 openings selected from what-if, mystery, unexpected consequence, scale comparison, counterintuitive fact, visual contradiction, direct question and myth versus reality. Score each 0–5 on clarity, curiosity, scientific accuracy, visual potential and payoff. The runtime rejects science or payoff below 4, and double-weights clarity, accuracy and payoff. Write the shortlist and selected ID into `hook-plan.json`.
3. Author the full plan. Set `state` to `authored`, record the exact voice line and 2–3 on-screen lines, highlight one subject line, and provide two alternate titles. Each title, the voice and the overlay must name the same subject. Specify the first-frame hero ID, what changes on screen, transition, answer and ledger claim. Keep terms short enough for mobile.
4. Stage a visible science hero on frame zero, with room above it for the title and below it for captions. Animate a physical or schematic change tied to the question. Select an existing preset, with one signature accent. Keep `voice-tomhung` (Xuân Vĩnh #14). For a new voice line, use supported per-shot `speech-settings.json` controls for light speed, pause or expression changes. Compare with natural delivery and let a longer hook continue into the next scene when needed. Reuse valid VO for existing cuts.
5. Run standard preflight and preview. Inspect the opening with sound off and at phone size, then with sound on. Confirm the science change, accent and camera draw the eye to the keyword. Check `hook-qa-report.json` and unified L14 before handing off. Record creative approval as pending and retention as unmeasured unless actual viewer data exists.

Example for a new shot in `speech-settings.json`: `{"s01_hook":{"speed":1.04,"pauseAfterMs":70}}`. Use this only when it improves delivery.
