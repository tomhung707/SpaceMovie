# Task Queue — Codex A (`worker/visual`, `D:\studio-visual`)

## Owned Directories
`src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/`

## Frozen Contracts (Read Only)
- `contracts/style.schema.ts` (`StylePackSchema`)
- `contracts/registry.schema.ts` (`VisualRegistrySchema`)
- `contracts/visual.types.ts` (`VisualStageProps`, `MotionContactExtractor`, `PoseState`)
- `contracts/timeline.schema.ts` (`CompiledTimelineSchema`, `ContactEventSchema`)
- Independent fixture: `fixtures/visual/demo-timeline.fixture.json`

## Deliverables (Phase 1 / Gate 1)
1. **3 Original StylePacks (`2d` and `2.5d`):**
   - Keep `stickman-original-v1` (`2d`).
   - Add 2 more original SVG-only styles (e.g., 1 expressive `2d` textured ink/paper style using SVG `<filter>` + 1 `2.5d` layered-parallax SVG style with ground-plane depth), each with `STYLE.md`, `StylePack` validated by `StylePackSchema`, and registered in `assets/visual.registry.json` with `id`, `version`, `source`, `license`, `preview`, `compatibleRigs`.
2. **Style Explorer (`src/explorer/`):**
   - Built on `@remotion/player` (no full video editor).
   - Filter by `All` / `2D` / `2.5D`.
   - Inspect palette swatches, characters, backgrounds, motions, expressions, and mobile-safe caption styling.
   - Select and save/export `StylePack` JSON cleanly.
3. **Data-Driven SVG Rig & 4-Phase Motions (`src/visual/rigs/`, `src/visual/motions/`):**
   - Hierarchical pivot rig(s) with safe joint angle limits and multi-character palette support.
   - 4-category motion/pose library (`neutral`, `attention`, `emotion`, `action`) using anticipation -> action -> hold -> settle, pure function of `(motion, frame, durationFrames, fps, seed)`.
   - `extractMotionContacts` emitting accurate contact events (`footstep`, `success`, etc.) for the Timeline Compiler.
4. **3 Gate 1 Benchmark Shots:**
   - Dialogue/interaction, walking (with contact events), and reaction; verify via `tests/visual/*.test.ts`, `npm.cmd run explorer:build`, and keyframe renders at `0/25/50/75/100%`.

## Prohibitions
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/audio/`, or `assets/audio.registry.json`.
- Do NOT import `src/audio/`, `src/compiler/`, or `node:fs` inside browser-rendered visual modules.
- Do NOT copy AGPL-3.0 code (`OpenMontage`) or CC BY-NC docs/assets (`Lemo-Opuscar`).
