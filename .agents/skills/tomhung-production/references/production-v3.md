# Production v3.1

Git `main` runs Production v3.1. `npm.cmd run tomhung -- init` selects `lemo-native` and the released typography and thumbnail profiles for a new topic. Resume with the backend and profiles recorded in the existing ticket. Use tag `tomhung-production-v3.0` for the previous production snapshot.

1. Initialize the ticket with `npm.cmd run tomhung -- init "<topic>"`. Research primary sources, resolve claims and assumptions, choose a distinct story route and author `editorial.json`. Use [editorial guidance](research-and-editorial.md) and [Universal Thumbnail Director](thumbnail-art-v31.md) at this stage.
2. Run `voice` for aligned narration, then author the film and display phrases. Use [Native authoring](lemo-authoring.md) and [audio and subtitles](audio-and-subtitles.md) as needed.
3. Run `preview` or `resume`, inspect the decoded video and automatic 9:16 thumbnail, and record current-SHA semantic review. Use [QA and delivery](quality-assurance.md). See [batch and resume](batch-and-resume.md) when a run has multiple topics or is interrupted.

Defaults are Vietnamese, 9:16, 30 fps, 540×960 preview and 1080×1920 approved master. Keep the locked mascot and Xuân Vĩnh. Use 40–60 seconds as the editorial target. Record a shorter complete cut with `durationExceptionReason`. Preserve speaking pace and use visual action to carry the explanation.

Keep `src/` and `contracts/` read-only during topic production. Preserve existing projects, caches and assets. Use local installed tooling, independently author your own scenes and check the existing asset index before adding a module.
