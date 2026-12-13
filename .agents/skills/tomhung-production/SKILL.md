---
name: tomhung-production
description: Produce or resume Vietnamese TomHưng science Shorts from a topic, through fact checking, Lemo Native preview and human review.
---

# TomHưng Production

For new topics on `main`, read [the Production v3.0 route](references/production-v3.md), [brand memory](../../../memory/brand-memory.json) and [production defaults](../../../memory/production-defaults.json). Open references at the stage that needs them. Retrieve individual registry entries for the chosen scenes.

On the v3.1 RC branch, new Native tickets get candidate typography and independently composed thumbnails by default. While authoring editorial and before voice, fill the thumbnailArt field using the [Universal Thumbnail Director](references/thumbnail-art-v31.md). Reuse the current script, storyboard and claims. Read the compact asset index first and register new art where the story needs it. Existing ticket profiles stay tied to their production checkpoint and viewed SHA.

Use the ticket backend when resuming. Follow [legacy v2](references/legacy-v2.md) for a v2 ticket and [legacy v1](references/legacy-v1.md) for a classic `tomhung-production-v1.1` brief/project. The classic preset choices are `cinematic-balanced`, `cinematic-energetic` and `original-soft`.

Keep `src/` and `contracts/` read-only for topic production and never delegate topic work through `src/runner/`. Follow the [Brand Acting Standard](references/lemo-authoring.md), use `voice-tomhung` with the locked voice, start with `cinematic-balanced` and report any `AUDIO_QA_INCOMPLETE`.

Take topics through research, narration, animation, preview and QA without asking the user to prepare files. Deliver per video with its current preview SHA-256. Keep `HUMAN_REVIEW_PENDING` and `autoPublishAllowed: false`. Master requires the user's approval of that specific preview and a passing preflight.
