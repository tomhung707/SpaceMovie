# Lemo-Opuscar Technical Audit Summary (Pre-Phase 10B)

- **Reference Repository:** `https://github.com/lemomo-ai/lemo-opuscar.git`
- **Isolated Clone:** `D:\studio-references\lemo-opuscar` (kept strictly outside `D:\animation-studio`)
- **Audited Commit:** `439b98af08b04400f8fd8a8dd19cd773c0c96532` (`2026-11-26`)
- **Target Scope:** `styles/flat-space-explainer/`, shared `core/` runtime, licensing (`LICENSE`, `REUSE.toml`), local Playwright demo test, and architectural comparison for Phase 10B Motion Graphics Engine.

## Key Conclusions
1. **Runnable MIT Engine + Excluded CC-BY-NC Guides:** `lemo-opuscar` separates MIT runtime code (`core/lib.js`, `core/render/*.mjs`, `core/three/post.js`, `core/audio/*.py`, `styles/*/demo/*.{js,html,py}`) from `CC-BY-NC-4.0` markdown skills/prompts (`*.md`, `prompts/**`). Commercial adaptation must study only MIT architecture/math and never ingest `CC-BY-NC-4.0` documentation, prompts, `Orbi`/`Clawd` mascots, or `ThirdPartyMarks`.
2. **Keep Our Core Stack:** `D:\animation-studio` should retain Remotion, React/TypeScript, `timeline-compiler.ts`, `@remotion/captions`, VieNeu-TTS V3 Turbo + forced alignment, `mix-cinematic.ts` (`-16 LUFS`), `studio-cli`, and `space-explainer-qa.ts`.
3. **Five Clean-Room Upgrades for Phase 10B:** Author original TypeScript modules on top of Remotion SVG for:
   - Fritsch-Carlson `monotone` splines, analytical damped springs/wobble, and log-space zoom curves.
   - Focal-targeted affine camera rigs with multi-layer depth parallax.
   - Clip-rect horizontal wipes, masked vertical spring typography, and animated metric/scale readouts.
   - Declarative circular lens-clip portal & scale match-cut transitions between shots.
   - Measured label dwell-time QA check complementing static `space-explainer-qa.ts`.
4. **Verification Evidence:** Local Chromium demo execution of `styles/flat-space-explainer/demo/index.html` succeeded for event extraction (`70` events in `0–10s`), `960x540` stills, and a `5s` `120`-frame `960x540` H.264 clip (`demo-0-5s.mp4`), while `readcheck.mjs` exited `1` (`48` OK, `7` short labels flagged `BAD`). Full `mix.py` audio mux and the remaining 98 style demos were not run.
5. **Review Bundle Artifact:** `D:\animation-studio\out\review-bundles\lemo-opuscar-technical-review.zip`.
