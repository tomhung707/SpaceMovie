# Task Queue — Codex A (`worker/visual`, `D:\studio-visual`) — Phase 9: Reusability Audit & Video 02 Production Check

## Owned Directories (ONLY Edit These)
`src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/`

## Strict Boundaries
- Read `projects/cosmic-pilot-sun-vanish/brief.json` (8-shot polished V2), `projects/cosmic-ep02-black-hole/brief.json`, `projects/cosmic-ep03-saturn-rings/brief.json`, `projects/cosmic-ep04-venus-heat/brief.json`, and `src/visual/cosmic/*`.
- Do NOT edit `contracts/`, `src/compiler/`, `src/composition/`, `src/render/`, `src/audio/`, `projects/`, `docs/`, or `assets/audio.registry.json`.

## Tasks
1. **Reusable Visual Architecture Audit (`src/visual/cosmic/`):**
   - Audit all 12 visual capabilities (`celestial-body`, `starfield`, `orbit`, `light-propagation`, `gravity`, `scale-comparison`, `atmospheric-layers`, `cutaway`, `particle-system`, `data-callout`, `timeline`, `camera-transition`) across the 4 topic briefs (`Sun Vanish`, `Black Hole`, `Saturn Rings`, `Venus Heat`).
   - Confirm ZERO topic-specific hardcoding of Pilot Sun inside shared runtime (`CosmicExplainerStage.tsx`, `CelestialDiagrams.tsx`, `ExplanatoryDiagrams.tsx`, `CosmicGraphics.tsx`, `scene.ts`).
   - Ensure `black-hole`, `ringed-planet`, `probe`, `comet`, and atmospheric layers render crisply and meaningfully when driven purely by JSON in `ep02`–`ep04` (only touch shared runtime if a genuine reusable gap or legibility fix is needed — e.g., if `cutaway-layers` or `scale-compare` needs better label sizing for `ep02` / `ep04` without breaking `pilot`!).
2. **Mobile Readability & Motion Check:**
   - Verify all labels, badges, and `notToScaleLabel` pills in `cosmic-pilot-sun-vanish` (including updated `s02_light_delay` `MÔ PHỎNG TRÔI QUA / 8:20 TB`) and `cosmic-ep02-black-hole` stay legible and inside Shorts safe bounds (`x: 64..910`, `y: 150..1400`).
3. **Tests & Verification (`tests/visual/cosmic-explainer.test.ts`):**
   - Add automated render tests verifying all 4 topic briefs (`cosmic-pilot-sun-vanish`, `cosmic-ep02-black-hole`, `cosmic-ep03-saturn-rings`, `cosmic-ep04-venus-heat`) render deterministically at `1080×1920` via `CosmicExplainerStage` with zero throws and zero missing templates.
   - Run `npm.cmd run typecheck`, `node --test tests/visual/*.test.ts`, and `npm.cmd run explorer:build`.
   - Report exact audit counts (reused templates, new templates, runtime files changed) and commit cleanly on `worker/visual`.
