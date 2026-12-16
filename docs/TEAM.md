# Team 3 AI — Ownership & Parallel Worktree Protocol (Phase 4)

## Current daily production

TomHưng daily production uses one agent with the user's current model and local scripts. Do not spawn workers, call the experimental router or change models automatically. The ownership/worktree protocol below describes the historical parallel workflow and applies when the user explicitly requests parallel development. It does not require delegation or `runner review all` for ordinary topic production. Maintenance authorization and the current workspace rules determine the allowed scope; preserve other owners' uncommitted work.

## Worktrees & Branches
- `D:\animation-studio` (`main`) — **Antigravity (Lead Architect / Technical Director / Orchestrator)**
- `D:\studio-visual` (`worker/visual`) — **Codex A (Visual / HD-2D Engine / Rigs / Motions / Style Explorer)**
- `D:\studio-audio` (`worker/audio`) — **Codex B (VieNeu-TTS / Forced Alignment / SFX / Ambience / Score / Mixing)**

## Strict File Ownership
| Agent | Owned Paths (Writable) | Read-Only / Do Not Edit |
|---|---|---|
| **Antigravity (Lead)** | `contracts/`, `src/compiler/`, `src/cache/`, `src/composition/`, `src/brief/`, `src/render/`, `src/telemetry/`, `src/reference/`, `src/runner/`, `src/Root.tsx`, `src/index.ts`, `scripts/qa/`, `scripts/render/`, `scripts/reference/`, `scripts/runner/`, `docs/`, `skills/`, `projects/`, `tests/*.test.ts`, `fixtures/` | Worker branches until `runner review` passes |
| **Codex A (`worker/visual`)** | `src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/` | `contracts/`, `src/compiler/`, `src/composition/`, `src/audio/`, `src/render/`, `assets/audio.registry.json` |
| **Codex B (`worker/audio`)** | `src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `public/sfx/`, `public/ambience/`, `public/bgm/`, `tests/audio/` | `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, `src/render/`, `assets/visual.registry.json` |

## Hardware & Environment Notes
- OS: Windows, PowerShell (`npm.cmd` and `npx.cmd` required; do not alter ExecutionPolicy).
- Node: `v22.23.4` (run `npm.cmd ci` in worktrees whenever `package-lock.json` updates on `main`).
- Python for Audio: Python `3.12` via `py -3.12` into `.venv-audio/` (gitignored; offline HuggingFace cache reused).
- GPU available: `NVIDIA GeForce RTX 3060 Ti (8192 MiB)`, CPU `i5-12400F`, RAM `32GB`.
- Each Codex account uses an isolated `CODEX_HOME` outside the repo. Never read `CODEX_HOME` contents, never disable sandbox, never auto-switch accounts on quota exhaustion.

## Handoff & Review Rule
- Workers report: branch name, commit SHA, modified files, exact test/typecheck/benchmark commands & outputs, and anything unverified.
- Lead runs `npm.cmd run runner -- review all`, inspects actual diffs and benchmarks, merges sequentially (`--no-ff`), verifies old StylePacks & 12s demo have zero regression, and runs Gate B pilot QA before requesting human artistic approval.
