---
name: tomhung-production
description: Produce or resume Vietnamese TomHưng science Shorts from a topic, through fact checking, Lemo Native preview and human review.
---

# TomHưng Production

Start with [the production route](references/production-v3.md) and relevant fields in [production defaults](../../../memory/production-defaults.json). Use one agent and the user's current model; local scripts handle technical work. Delegate or change models/reasoning effort only when explicitly requested. Read stage-relevant references and asset index entries; skip archive history, full repository audits and benchmarks for a topic.

New Native tickets in Production v3.3.0 use verified Phase 22B readiness, Typography 2.0, Xuân Vĩnh Voice C and a composed thumbnail. Before voice, fill `thumbnailArt` using the [Thumbnail Director](references/thumbnail-art-v31.md). Retrieve [brand memory](../../../memory/brand-memory.json) while developing the story. Reuse assets before creating registered art; existing tickets retain their checkpoint profiles and viewed SHA.

For the VŨ TRỤ BÍ ẨN series, apply the [audience retention editorial standard](references/audience-retention.md) before recording and review it again on decoded previews.

Ground science in everyday experience and let TomHưng act in the story. Use [creative memory](../../../memory/creative-preferences.json) and recent Channel Memory for varied staging, camera and endings. Preserve depth, visual comedy and scientific clarity; do not simplify storytelling to save tokens.

Use the ticket backend when resuming. Follow [legacy v2](references/legacy-v2.md) for a v2 ticket and [legacy v1](references/legacy-v1.md) for a classic `tomhung-production-v1.1` brief/project. The classic preset choices are `cinematic-balanced`, `cinematic-energetic` and `original-soft`.

Keep `src/` and `contracts/` read-only for topic production and never delegate topic work through `src/runner/`. Follow the [Brand Acting Standard](references/lemo-authoring.md), use `voice-tomhung` with the locked voice. For v3.2 mark semantic emphasis in editorial before voice and validate it against observed alignment, start with `cinematic-balanced` and report any `AUDIO_QA_INCOMPLETE`.

Take topics through research, narration, animation, preview and QA without asking the user to prepare files. Deliver per video with its current preview SHA-256. Keep `HUMAN_REVIEW_PENDING` and `autoPublishAllowed: false`. Master requires the user's approval of that specific preview and a passing preflight.

When the Native preview passes technical QA, `preview` or `resume` automatically copies `preview.mp4`, the official portrait `thumbnail.png` and a one-line UTF-8 `title.txt` into `D:\TomHung-Videos\Preview\<Vietnamese title>\`. Use `preview-export` to retry copying an existing preview. Show this package for human review and bind approval to the preview SHA-256, thumbnail PNG SHA-256 and final title.

After the Native Full HD master passes verification, `master` automatically copies `video.mp4`, the approved `thumbnail.png` and `title.txt` into `D:\TomHung-Videos\Video\<Vietnamese title>\`. Use the same `master` command to resume an interrupted copy. See the [v3.2 route](references/production-v3.md) for approval arguments and receipt locations.
