# Full Production Pipeline (P01–P10) & Modes

## Modes (`docs/PRODUCTION_MODES.md`)
- **`fast`:** Reuse preset compositions & registered assets directly; `<= 1` refinement loop; full research, Clean Visual, Scientific QA, and Level 6 audio gates still enforced.
- **`quality` (default):** Topic-specific research ledgers, bespoke beat-by-beat `visualExplanationPlan` & composition diversity (`>= 3` compositions, max streak `< 3`), `<= 2` refinement loops, zero runtime edits.
- **`premium`:** Deep visual direction, richer camera choreography across multi-beat continuity, up to `<= 3` refinement loops; new primitives/assets allowed only if genuinely absent and registered with commercial license (never edit runtime inside normal standalone acceptance tests).

## AI-Assisted vs Deterministic Split
- **AI-Assisted Stages (performed by Codex via Master Skill):**
  - `P01`: Topic normalization, duplication check (`memory/topic-history.json`), project slug `cosmic-<slug>`, angle selection.
  - `P02`: Science research -> `projects/<id>/source-ledger.json` + `projects/<id>/claim-ledger.json`.
  - `P03`: Natural Vietnamese script -> `projects/<id>/script.md` + `comprehension-questions.json` + Script Critic audit.
  - `P04`: Storyboard & motion plan -> `projects/<id>/brief.json` (with `visualExplanationPlan`, `creativeDirectionPlan`, Clean Visual cues, `shots[]`).
- **Deterministic Stages (executed locally by `npm.cmd run produce` at $0 extra AI tokens):**
  - `P05`: Offline VieNeu-TTS V3 Turbo synthesis + forced alignment + semantic SFX/BGM mix + repeat-mix SHA-256 + common-origin `stems/` (`mix-cinematic.ts`).
  - `P06`: Timeline compilation (`storyboard.json`, `timeline.json`) + Remotion low-res preview (`540×960` at `--scale=0.5`, 30 FPS) + `4×3` WebP contact sheet.
  - `P07`: Unified Automated QA (`L1` runtime/schema, `L2` Chrome rendered DOM readability, `L3` rig trajectory, `L4` science claims/scales, `L5` pacing, `L6` audio loudness/headroom/pronunciation/SFX sync, `L7` Creative QA, `L11` Semantic & Clean Visual QA) -> `L8` remains `HUMAN_REVIEW_PENDING`.
  - `P08`: Targeted declarative JSON fixes if any hard gate fails (`--resume` skips valid cached TTS/artifacts).
  - `P10`: Draft `publish-package/` (`description.txt`, `source-credits.md`, `titles.json`, `hashtags.txt`, `credits-and-licenses.md`, `subtitles.srt`, `thumbnail-9x16.webp`, `production-report.json`, `metadata.json`, `autoUpload: false`).
  - `P09`: **Master Render (`1080×1920`)** blocked unless user explicitly approves the preview (`npm.cmd run produce -- approve ...`).
