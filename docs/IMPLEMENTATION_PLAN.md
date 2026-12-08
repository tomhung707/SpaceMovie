# Implementation Plan — Modular Animation Studio

## 1. Scope & Non-Negotiables
- Original 2D/2.5D-layered SVG shorts on **Remotion + SVG + React + TypeScript** (`1080x1920`, `30 fps`). No 3D engine, Roblox, or cloud video-generation services.
- `projects/<id>/brief.json` is the source of truth for narrative/shot intent; once real audio (`VoManifest`) exists, **audio time is authoritative** for dialogue shot durations and word timestamps.
- Synthetic/manual timestamps (`timingSource: "synthetic"`) are strictly distinguished from voice-aligned timestamps (`timingSource: "aligned-vo"`).
- Every animation is a pure function of frame with seeded randomness.
- Every reusable asset carries `id`, `version`, `source`, `license`, `preview`, and `compatibleRigs`.
- Never copy AGPL-3.0 code (`OpenMontage`), non-commercial CC BY-NC docs/assets (`Lemo-Opuscar`), or proprietary reference IP.

## 2. Ecosystem Reuse & License Boundaries
- **Remotion (`4.0.549`) + `remotion-dev/skills`:** Core runtime (`remotion`, `@remotion/cli`, `@remotion/player`, `@remotion/captions`, `@remotion/transitions`, `@remotion/paths`, `@remotion/noise`, `@remotion/media-utils`).
- **`JuneYaooo/rea-video` (Apache-2.0):** External offline shot/audio forensic CLI for Gate 1 reference analysis (not imported into runtime).
- **`deenukhan/animation-styles` (MIT):** Pattern reference for declarative SVG `<filter>` + StylePack tokens.
- **`lemomo-ai/lemo-opuscar` (MIT code / CC BY 4.0 demos / CC BY-NC 4.0 docs):** Adopt `STYLE.md` + `StylePack` folder structure only; do not import CC BY-NC docs or third-party media assets.
- **`OpenMontageInc/OpenMontage` (AGPL-3.0):** Clean-room architectural inspiration only (data-driven SVG rigs, 4-category pose library, 4-phase acting timing, 0/25/50/75/100% QA checkpoints). Zero code copied.
- **`pnnbao97/VieNeu-TTS` (V3 Turbo local):** Primary Vietnamese TTS engine inside dedicated Python 3.12 `.venv-audio`.

## 3. Core Subsystems
1. **Locked Contracts (`contracts/`):** Zod schemas & TS types for Timebase, Brief, Storyboard, CompiledTimeline, StylePack, Visual/Audio Registries, Reference DNA, Cache Manifests, and Asset Validation.
2. **Timeline Compiler (`src/compiler/`):** Compiles `brief.json` (+ optional `vo.manifest.json`) -> `storyboard.json` -> `timeline.json`, validating both local and global frames, transition overlaps, and motion-contact SFX cues without circular dependencies.
3. **Style Explorer (`src/explorer/`):** Lightweight `@remotion/player` preview app (`npm.cmd run explorer`) supporting 2D / 2.5D filtering, palette/character/background/motion/caption inspection, and StylePack JSON export. Not a full video editor.
4. **Reference Learning Pipeline (`docs/REFERENCE_PIPELINE.md`):** `Rea-video -> Style Analyzer -> Style DNA -> StylePack/Skill Generator -> Benchmark -> QA` with `.cache/reference/` SHA-256 caching and IP/license gate.
5. **Dependency-Hash Cache (`src/cache/`):** Unified `.cache/<namespace>/` store for `reference`, `audio-tts`, `audio-align`, and `render-shot`, invalidated automatically via SHA-256 dependency hashes.
6. **Audio Pipeline (`src/audio/` & `scripts/audio/`):** Local Python 3.12 `.venv-audio` + `pnnbao97/VieNeu-TTS` V3 Turbo (CPU ONNX vs RTX 3060 Ti CUDA benchmarked first), Vietnamese forced alignment benchmarked before selection, `@remotion/captions` output, and FFmpeg LUFS/peak verification.

## 4. Phases
- **Phase 0 (Complete):** Hardened `.gitignore`, Git init + v0.1 baseline commit, synced `4.0.549` dependencies, locked `contracts/`, split `assets/*.registry.json`, `Timeline Compiler`, `FileCacheStore`, modularized `src/visual/` + `src/audio/` + `src/composition/`, minimal Style Explorer scaffold, worker fixtures, QA keyframe renderer, tests/typecheck/preview render, and 2 Git worktrees (`../studio-visual`, `../studio-audio`).
- **Phase 1 (Parallel Workers — Gate 1 Visual & Gate 2 Audio):**
  - Codex A (`worker/visual`): 3 original StylePacks (2D + 2.5D), full Style Explorer, data-driven SVG rig, 4-phase motion library + contact events, 3 Gate 1 benchmark shots.
  - Codex B (`worker/audio`): `.venv-audio` (Python 3.12), VieNeu-TTS V3 Turbo CPU vs GPU benchmark, Vietnamese forced alignment benchmark, SHA-256 TTS/align cache, SFX registry + ducking + FFmpeg LUFS/peak verifier.
  - Antigravity (Lead): Reference Learning Pipeline on user videos, QA keyframe/render review, sequential branch merges.
- **Phase 2 (Integration — Gate 3 Production):** 60s Vietnamese short end-to-end (Brief -> missing-asset report -> storyboard stills -> audio-driven animatic -> user approval -> per-shot cache -> final QC), plus rendering two unrelated shorts in the same style without editing core runtime.
