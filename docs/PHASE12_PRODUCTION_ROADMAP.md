# Phase 12C – 12E Production Roadmap

> **Guiding Principle:** *CREATE -> VALIDATE -> HARVEST -> STANDARDIZE -> REUSE -> IMPROVE*
> **Current Gate:** Holding at `HUMAN_CREATIVE_REVIEW_PENDING` for Phase 12B (`A / B / C` benchmark). Nothing below starts until the user approves direction and priorities.

---

## Phase 12C — Targeted Harvesting & Remotion Render Optimization (First Post-Approval Sprint)

**Objective:** Land the verified creative upgrades from Version C (and selected grammar from Version B) behind clean declarative contracts without breaking locked Phase 11C regressions (`241` tests).

1. **Camera & Coordinate Upgrade (`src/visual/motion-engine/`, `contracts/motion.schema.ts`):**
   - Extract `log-worldspace-camera` (`monotoneSpline` in `[x, y, ln(zoom)]`) and `power-law-parallax-layer` into an optional `worldSpaceJourney` mode in `CameraRig2D`.
   - Fix Version C's minor s01 left-margin proximity and `s02->s03` headline fade overlap via declarative margin guards + minimum inter-shot fade buffers.
2. **Modular Editorial HUD & Optical Primitives (`src/visual/cosmic-elements/`):**
   - Extract `editorial-metric-hero-type`, `rolling-simulation-counter`, `fov-scale-ribbon-hud`, `optical-inset-magnifier`, `photonic-signal-beacon-arc`, and `aperture-clip-portal-transition` as data-driven Remotion components (zero hardcoded universe-scale coordinates).
3. **Rhythmic Audio Mixer Integration (`src/audio/`):**
   - Promote Codex Audio's `-14 LUFS` two-pass mastering preset, declarative J-cut/L-cut timing offsets, and `-24/-30 dB` climax breath pockets into the standard deterministic audio pipeline (`produce` CLI) with `>= 16 dB` VO headroom validation.
4. **Pre-Render DOM Readability Gate + Render Speed Spike:**
   - Adapt Lemo's timed-dwell check into `scripts/qa/` so `npm.cmd run produce -- --preflight` catches text overlaps and short dwells in seconds.
   - Benchmark Remotion `--image-format=jpeg` + concurrency settings on Windows against the Phase 12C baseline (`133.9s` / `181.9s`) to reduce render time safely without leaving Remotion's deterministic architecture.
5. **Visual Defect Fixes & Verification:**
   - Apply Phase 12B QA fixes (clean layer unmount before `s06` sphere reveal, clean `s02->s03` headline exit, TomHưng safe horizontal margin) and verify `typecheck`, full `test` suite, and `explorer:build`.

---

## Phase 12D — Multi-Topic Stress Test & Cross-Topic Validation (`>= 2` Contexts Gate)

**Objective:** Prove harvested primitives generalize beyond cosmology zoom before promoting any candidate to `validated`.

1. **Two Distinct Non-Identical Short Topics (`9:16`, `45–60s`, Vietnamese, `VieNeu-TTS V3 Turbo`):**
   - *Topic Type A (Spatial/Astrophysics):* e.g., Planetary interior or gravity/escape mechanism (`optical-inset-magnifier` + `photonic/force` vectors + world zoom).
   - *Topic Type B (Temporal/Mechanistic):* e.g., Atmospheric greenhouse evolution or orbital resonance (`rolling-simulation-counter` + `fov-scale-ribbon` adapted to temperature/time + J/L-cut audio pockets).
2. **Cross-Context Validation Gate:**
   - Require `>= 2` passing real topics per primitive before changing registry status from `experimental` to `validated`.
   - Update `.agents/skills/tomhung-production/references/` digests (`asset-registry-digest.json`, `motion-registry-digest.json`, `scene-recipe-library.md`, `camera-preset-catalog.md`) only after validation passes.
3. **Human Creative Review Package (`Review ZIP Lite` + preview MP4s):**
   - Deliver Phase 12D multi-topic contact sheets + previews before any 1080p production batch.

---

## Phase 12E — Standalone TomHưng Production Lock & Series Scaling

**Objective:** Enable an autonomous standalone agent (`$tomhung-production`) to go from a single Vietnamese prompt (`"Làm video về..."`) to broadcast-grade `540×960` preview + ready-to-render `1080×1920` master preflight with **zero runtime code edits**.

1. **One-Command Standalone Authoring Stabilization:**
   - Codex reads only `memory/*.json` + `references/*-digest.json`, outputs `source-ledger.json`, `claim-ledger.json`, `script.md`, `comprehension-questions.json`, and `brief.json` using the new `worldSpaceJourney`, `editorialHud`, and `rhythmicAudio` declarative fields.
   - Re-verify uncached token & tool-call efficiency against Phase 11A baseline (`179k` uncached tokens, `91` tool calls) and ensure `Clean Visual Standard` holds by default (`0` leaks).
2. **Formal Brand Lock Decision (`tomhung-cosmic-v1`):**
   - Present final approved multi-topic hero reel to the user to upgrade `tomhung-cosmic-v1` from `candidate` to `approved` in `memory/brand-memory.json`.
3. **1080p Master & Publishing Pipeline:**
   - Upon explicit per-episode user approval (`--master-preflight` pass), render `1080×1920` `30 FPS` masters with final `publish-package/{description.txt,source-credits.md,subtitles.srt,thumbnail-9x16.webp}`.
