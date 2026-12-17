# Roadmap

Daily TomHưng Shorts use the released production workflow in [Quick Start](TOMHUNG_QUICK_START.md). The milestones below record historical development gates; a new topic does not require rerunning their pilots, benchmarks or full regression. New development phases require a separate user request. Production v3.3.0 covers Shorts Lemo Native; legacy WebGL s22 remains unresolved outside that certification scope.

## Gate 0–3 (Shorts MVP — Complete at `f258a16`)
- Remotion vertical composition, 3 original SVG StylePacks (`stickman-original-v1`, `flat-cartoon-v1`, `paper-cutout-v1`), Style Explorer, offline `rea-video` Reference Learning, local `VieNeu-TTS V3 Turbo` + `stable-ts` Vietnamese forced alignment, FFmpeg ducking + `-16 LUFS` loudness mastering, Multi-Agent Task Runner, and `procrastination-60s` end-to-end 1080x1920 MP4.

## Phase 4 — HD-2D Cinematic Long-Form Animation Studio
- **Landscape Target:** 1920x1080 (16:9, 30fps), preview 960x540; initial long-form target 5–8 min, architecture ready for 8–15 min.
- **Visual Style Family:** `cinematic-pixel` (`cinematic-pixel-v1`), sprite-in-3D-diorama using `@remotion/three` + `@react-three/fiber` + `three` (with benchmarked layered 2.5D fallback). Legacy StylePacks remain intact.

### Gate A — Technical Spike
- Lock Phase 4 contracts (`story-bible`, `longform`, `render-cache`, `telemetry`, 16:9 resolution, silent shots, multi-track cinematic audio).
- Build HD-2D canary (10–15s) + 4 motion benchmark clips; benchmark WebGL, fps, CPU/RAM/GPU/VRAM, and determinism.
- Expand VieNeu-TTS narrator/dialogue presets, contact-bound SFX, seamless ambience + multi-section score, SRT/VTT export, and manual-anchor alignment accuracy benchmark.
- Verify zero regression on legacy 2D/2.5D StylePacks.

### Gate B — Cinematic Pilot (`Ngôi làng không được thắp đèn sau nửa đêm`)
- Original 60–90s 16:9 pilot, 10–15 purposeful shots, >=3 camera presets, prop interaction, night lighting + shadows + fog, real VieNeu-TTS, 6-track cinematic audio mix, storyboard contact sheet, 960x540 preview review + fixes, 1920x1080 final MP4, QA & benchmark report.
- **Stop after Gate B for user artistic approval.**

### Gate C — Long-Form Validation (After Gate B Approval)
- Original 5–8 min multi-chapter film reusing Gate B assets; validate incremental segment render cache resume, single-shot invalidation without re-rendering unrelated segments, continuity, wall time, cache hit rate, and output quality.

## Phase 8A & 8B — Cosmic Explainer Style & Pilot Upgrade
- **Phase 8A (`cosmic-explainer-v1`):** Offline `rea-video` reference study (`LICENSE_AUDIT.md`, zero `CC BY-NC` ingestion), 10-pillar Science Explainer Style DNA + multi-reference synthesis, Style Explorer preview, and `cosmic-pilot-sun-vanish` V1.
- **Phase 8B (V2 Preview + Science Ledgers + Review Bundle Gate):** Native 9:16 multi-layout vertical composition (zero embedded 16:9 frame), `reflected-sunlight` and `hydrothermal-ecosystem` templates, NASA/NOAA/LIGO `source-ledger.json` & `claim-ledger.json` (100% verified claim coverage), dedicated `runSpaceExplainerQa`, YouTube Shorts caption safe zones, and mandatory Review Bundle ZIP (`out/review-bundles/<phase>-review.zip` + SHA-256 `manifest.json`) for every review milestone from Phase 8B onward.
- **Phase 9 (Reusability & Production Validation):** Polished `cosmic-pilot-sun-vanish` V2 (`NSIDC` sea-ice citation, chemical-reaction chemosynthesis clarification, elapsed vs total `8:20` timer, causal-chain cleanup), audited 12 declarative visual capabilities across 4 episodes (`0` new templates, `0` bounds violations across 1,956 frames), prepared EP02–EP04 with NASA/ESA/NOAA/NSIDC ledgers, and produced EP02 `540×960` preview + `REUSABILITY_BENCHMARK` + Review Bundle ZIP.
- **Phase 10 (Production Automation & Final System Validation):** Added 4 reusable declarative primitives (`boundary-crossing`, `dual-clock`, `tidal-deformation`, `particle-field`), generalized `scale-compare` black-hole zones without arbitrary multipliers, upgraded `runSpaceExplainerQa` (`space-explainer-v3`), implemented checkpoint/resume `studio-cli` (`npm.cmd run produce`), `maxGpuConcurrency=1` batch queue, `publish-package` generator, hard-gated `master` approval check, produced EP02/EP03/EP04 `540×960` previews with zero Codex calls and zero runtime edits on locked `bc65e9d`, verified cache/resume + fault-isolated batch queue, documented CLI workflows in `docs/PRODUCTION_CLI.md`, and packaged `out/review-bundles/phase10-production-ready-review.zip`.
