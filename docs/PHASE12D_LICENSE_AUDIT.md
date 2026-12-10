# PHASE 12D LICENSE & PROVENANCE AUDIT REPORT

## 1. Reference Isolation (`Lemo-Opuscar`)
- **Isolated Reference Path:** `D:\studio-references\lemo-opuscar` (audited commit `439b98af08b04400f8fd8a8dd19cd773c0c96532`).
- **Dual-License Separation Strictly Enforced:**
  - `Lemo-Opuscar` `.md` skills/tutorials and the `Orbi` mascot remain **CC-BY-NC-4.0 / non-commercial excluded**. Zero Lemo `.md` prose and zero Orbi artwork exist inside `D:\animation-studio` or inside `phase12cd-tomhung-production-review-lite.zip`.
  - All Phase 12C code modules (`scene-recipes.ts`, `camera.ts`, `camera-presets.ts`, `typography.tsx`, `transitions.tsx`, `artwork.tsx`, `rhythmic-schedule.ts`, `tomhung-rig.ts`) are `ORIGINAL-INTERNAL` TypeScript implementations inspired only by open MIT algorithmic/math concepts (`expEase`, monotone interpolation, log-space zoom, spring damping).

## 2. Commercial Hygiene Verification (`out/phase12cd/metrics/license-manifest.json`)
- **Visual Assets:** Registered in `assets/visual.registry.json` (`ORIGINAL-INTERNAL`, deterministic SVG; no scraped third-party raster art).
- **Audio Synthesis & SFX:** Local **VieNeu-TTS V3 Turbo** (`pnnbao97/VieNeu-TTS`, `.venv-audio`) + `assets/audio.registry.json` internal synthesized/foley stems; zero paid TTS/video APIs called.
- **Scientific Citations:** Live HTTP-200 checked NASA URLs stored inside project `source-ledger.json`, `claim-ledger.json`, and `publish-package/{description.txt,source-credits.md}`. `DEFAULT_PRODUCTION_VISIBILITY_POLICY` keeps source citations & debug labels off rendered frames cleanly (`showSourceAttribution: false`, `showScaleDisclaimerWhenRequired: false`).

## 3. Verdict
- **Commercial Code Status:** `PASS_CODE_ONLY_NO_BRAND_LOCK` — pipeline software and newly generated test previews carry clean provenance; formal brand/character/voice lock (`tomhung-cosmic-v1`, `voice-tomhung`) remains **`candidate`** pending user decision.
