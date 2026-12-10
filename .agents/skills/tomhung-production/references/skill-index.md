# Skill Index & Low-Token Production Protocol

## Fast Read List (Only Read What You Need)
1. Startup (once per session):
   - `.agents/skills/tomhung-production/SKILL.md`
   - `memory/brand-memory.json`, `memory/production-defaults.json`, `memory/creative-preferences.json`, `memory/topic-history.json`
2. Design & Authoring (only needed references):
   - `.agents/skills/tomhung-production/references/asset-registry-digest.json` (instead of scanning `assets/*.json` or `contracts/*.ts`!)
   - `.agents/skills/tomhung-production/references/motion-registry-digest.json` & `camera-preset-catalog.md` (motion layers & 16 camera presets)
   - `.agents/skills/tomhung-production/references/scene-recipe-library.md`
   - `.agents/skills/tomhung-production/references/clean-visual-standard.md`
   - `.agents/skills/tomhung-production/references/cli-and-brief-recipe.md`
3. Lazy Stage Sub-Skills (read ONLY if stuck on a specialized stage):
   - Motion Direction: `skills/motion-director/SKILL.md`
   - Research: `skills/science-research/SKILL.md`
   - Script/Critic: `skills/science-explainer-script/SKILL.md`, `skills/script-critic/SKILL.md`
   - Storyboard/Acting: `skills/storyboard/SKILL.md`, `skills/character-acting/SKILL.md`
   - QA/Publishing: `skills/scientific-visual-qa/SKILL.md`, `skills/youtube-publishing/SKILL.md`

## Mandatory Token-Saving Rules
- **NEVER read `src/`, `contracts/`, `docs/TEAM.md`, `docs/ROADMAP.md`, or existing `projects/*` files** during a normal topic production session.
- **NEVER run `npm.cmd test`, `npm.cmd run typecheck`, or `npm.cmd run explorer:build`** — the locked runtime is pre-verified (`references/checked-runtime-baseline.json`).
- **NEVER write temporary `.mjs` / `.py` helper scripts in `out/`** — use the built-in CLI flags directly:
  1. `npm.cmd run produce -- --topic="<topic>" --mode=quality --init-only`
  2. Author `source-ledger.json`, `claim-ledger.json`, `script.md`, `comprehension-questions.json`, `brief.json`
  3. `npm.cmd run produce -- --preflight --project=projects/cosmic-<slug>`
  4. `npm.cmd run produce -- --project=projects/cosmic-<slug> --mode=quality --preview-only --bundle`
  5. Inspect `out/cosmic-<slug>/contact-sheet.webp` & `out/cosmic-<slug>/unified-qa-report.json`; if refining, edit JSON once and run `--resume --preview-only --bundle`
- **NEVER overwrite or delete existing historical `projects/*`** directories. If `topic-history.json` lists an earlier prototype for a similar theme, create a fresh distinct project slug (for example `cosmic-<topic>-v2` or `cosmic-<unique-slug>`).
