# Long-Form Production Workflow (`Film -> Chapter -> Scene -> Shot -> Beat`)

## Stage 1 — Story Bible (`story-bible.json`)
Define film-wide synopsis, world rules, character identities (visual variants & voice IDs), recurring locations (`surfaceType`, default ambience), color script per chapter, continuity rules, and audio motifs (`StoryBibleSchema`).

## Stage 2 — Hierarchical Film Spec (`film.json`) & Asset Resolution
Author chapters -> scenes -> shots -> beats (`LongformFilmSchema`), declaring `entryState`, `exitState`, `interaction` anchors, `lighting`, `vfx`, `silent` vs spoken cues, and `durationConstraints`.
- Lower deterministically via `lowerLongformToBrief(film, bible)` -> `brief.json` (never ask LLMs to generate per-shot React components).
- Run `resolveProjectAssets(brief, visualRegistry, audioRegistry)` -> `asset-resolution.json` to reuse existing assets first, spot variant candidates, and block unverified licenses.

## Stage 3 — Authoritative Audio & Timeline Compilation
1. Synthesize spoken shots via local `VieNeu-TTS V3 Turbo` (`role: 'narrator' | 'dialogue'`), run `stable-ts` Vietnamese forced alignment -> `vo.manifest.json`.
2. Build `storyboard.json` (VO shots timed by actual WAV duration; silent shots timed by brief `durationConstraints`).
3. Compile `timeline.json` (emitting motion contact SFX + ambience spans + score spans + spatial hints) and export `.srt` / `.vtt`.
4. Mix 6 separated stems (`narration`, `dialogue`, `foley`, `ambience`, `score`, `cinematicSfx`) and verify integrated loudness + post-AAC true peak.

## Stage 4 — Storyboard, Preview, Incremental Final & QA
1. Export storyboard contact sheet + render **960x540 preview**.
2. Visually inspect keyframes and motion transitions; fix lighting, contact alignment, or timing defects.
3. Run `scripts/render/render-longform.ts` at **1920x1080 final** with per-segment SHA-256 caching and resume support.
4. Generate QA & Telemetry reports (`out/<project>/qa-report.json`, `telemetry.json`) and request human artistic approval before starting longer multi-chapter episodes.

## Stage 5 — Mandatory Review Bundle ZIP (Phase 8B+ Default)
- Before requesting user review on any video milestone (pilot preview or episode cut), run a review packager to export `out/review-bundles/<phase>-review.zip`.
- Include the reviewable preview MP4 (`preview-v2.mp4` + comparison baseline if applicable), `.webp` contact sheets (`comparison-contact-sheet.webp`, `pilot-contact-sheet.webp`), script/brief JSON, SRT subtitles, science ledgers (`source-ledger.json`, `claim-ledger.json`, `science-factcheck-report.json`), QA/pacing/benchmark reports, updated style bible/DNA docs, `README.md` (status + unverified items), and `manifest.json` (commit hash, exact byte sizes, SHA-256 checksums).
- Exclude `node_modules/`, `.git/`, `.venv*`, `.cache/`, auth credentials, and redundant duplicate full-resolution videos. Always verify ZIP extraction and SHA-256 integrity before handoff.
