---
name: tomhung-production
description: Produce or resume Vietnamese TomHưng science Shorts from a topic, through fact checking, Lemo Native preview and human review.
---

# TomHưng Production

For new topics on `main`, read [the Production v3.1 route](references/production-v3.md), [brand memory](../../../memory/brand-memory.json) and [production defaults](../../../memory/production-defaults.json). Open references at the stage that needs them. Retrieve individual registry entries for the chosen scenes.

New Native tickets use Production v3.1 typography and generate a composed thumbnail with the preview. While authoring editorial and before voice, fill `thumbnailArt` using the [Universal Thumbnail Director](references/thumbnail-art-v31.md). Reuse the current script, storyboard and claims. Read the compact asset index first and register new art where the story needs it. Existing ticket profiles stay tied to their production checkpoint and viewed SHA.

For the VŨ TRỤ BÍ ẨN series, apply the [audience retention editorial standard](references/audience-retention.md) before recording and review it again on decoded previews.

For future shorts, ground the science in a human-scale experience and choose a visual idea specific to the topic. Use the [creative memory](../../../memory/creative-preferences.json) and compare recent Channel Memory entries for the hook staging, TomHưng's role, camera viewpoint and ending. Let the topic determine the composition and whether the ending uses humor, a new discovery or a question.

Use the ticket backend when resuming. Follow [legacy v2](references/legacy-v2.md) for a v2 ticket and [legacy v1](references/legacy-v1.md) for a classic `tomhung-production-v1.1` brief/project. The classic preset choices are `cinematic-balanced`, `cinematic-energetic` and `original-soft`.

Keep `src/` and `contracts/` read-only for topic production and never delegate topic work through `src/runner/`. Follow the [Brand Acting Standard](references/lemo-authoring.md), use `voice-tomhung` with the locked voice, start with `cinematic-balanced` and report any `AUDIO_QA_INCOMPLETE`.

Take topics through research, narration, animation, preview and QA without asking the user to prepare files. Deliver per video with its current preview SHA-256. Keep `HUMAN_REVIEW_PENDING` and `autoPublishAllowed: false`. Master requires the user's approval of that specific preview and a passing preflight.

Show the official 9:16 thumbnail and final title at preview review. Bind approval to the preview SHA-256, thumbnail PNG SHA-256 and final title. After the Native Full HD master passes verification, the `master` command automatically copies the approved deliverables into `D:\TomHung-Videos\Video\<Vietnamese title>\`. Each folder contains exactly `video.mp4`, `thumbnail.png` and a one-line UTF-8 `title.txt`. Use the same `master` command to resume an interrupted copy. See the [v3.1 route](references/production-v3.md) for approval arguments and receipt location.
