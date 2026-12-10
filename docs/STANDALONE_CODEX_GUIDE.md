# Standalone Codex Production Guide

How an isolated Codex CLI session in `D:\animation-studio` handles a bare topic request (e.g. `"Làm video về điều gì xảy ra nếu Trái Đất ngừng quay."`) without prior chat context or Antigravity orchestration.

## 1. Automatic Discovery
- Codex CLI (`0.175.0+`) discovers project-scoped Agent Skills from `.agents/skills/<name>/SKILL.md` plus root `AGENTS.md`.
- `.agents/skills/tomhung-production/SKILL.md` instructs Codex to load `memory/*.json`, verify topic uniqueness, read needed sub-skills lazily under `skills/*/SKILL.md`, research real scientific sources, write project JSONs, and invoke `npm.cmd run produce` for all deterministic audio/render/QA steps.

## 2. Rules Enforced on Every Standalone Session
- **Single-Agent Discipline:** Do NOT launch `npm.cmd run runner` (no sub-workers needed for producing a video).
- **Runtime Lock:** Do NOT edit `src/`, `contracts/`, `assets/visual.registry.json`, or `assets/audio.registry.json` for topic work.
- **Clean Visual Standard:** Keep `showSourceAttribution`, `showTechnicalAnnotations`, and `showDebugOverlay` set to `false`. Put sources into `source-ledger.json` and `publish-package/source-credits.md`.
- **Resume Safety:** Always check `production-state.json` via `--status` or `--resume` so cached TTS WAVs and valid intermediate artifacts are reused. If quota runs out, stop cleanly without switching `CODEX_HOME`.
- **Approval Gate:** Stop cleanly at `HUMAN_REVIEW_PENDING` with preview MP4, contact sheet, QA summary, and draft `publish-package/`.
