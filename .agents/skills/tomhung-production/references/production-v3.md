# Production v3.0 RC

The maintenance checkout inherits the unreleased v3.0 RC. Git `main` and tag `tomhung-production-v2.0` identify the released version. `npm.cmd run tomhung -- init` in this checkout selects `lemo-native`. Use the ticket's backend for every command when resuming older work.

1. Initialize the ticket with `npm.cmd run tomhung -- init "<topic>"`. Research primary sources, resolve claims and assumptions, choose a distinct story route and author `editorial.json`. Use [editorial guidance](research-and-editorial.md) at this stage.
2. Run `voice` for aligned narration, then author the film and display phrases. Use [Native authoring](lemo-authoring.md) and [audio and subtitles](audio-and-subtitles.md) as needed.
3. Run `preview` or `resume`, check the decoded media and record current-SHA semantic review. Use [QA and delivery](quality-assurance.md). See [batch and resume](batch-and-resume.md) when a run has multiple topics or is interrupted.

Defaults are Vietnamese, 9:16, 30 fps, 540×960 preview and 1080×1920 approved master. Keep the locked mascot and Xuân Vĩnh. Use 40–60 seconds as the editorial target. Record a shorter complete cut with `durationExceptionReason`. Preserve speaking pace and use visual action to carry the explanation.

Keep `src/` and `contracts/` read-only during topic production. Preserve existing projects, caches and assets. Use local installed tooling, independently author your own scenes and check the existing asset index before adding a module.
