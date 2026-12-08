# Team 3 AI — Ownership & Parallel Worktree Protocol

## Worktrees & Branches
- `D:\animation-studio` (`main`) — **Antigravity (Lead)**
- `D:\studio-visual` (`worker/visual`) — **Codex A (Visual / Rigs / Motions / Styles / Style Explorer)**
- `D:\studio-audio` (`worker/audio`) — **Codex B (VieNeu-TTS / Forced Alignment / SFX / Audio Cache / Mixing)**

## Strict File Ownership
| Agent | Owned Paths (Writable) | Read-Only / Do Not Edit |
|---|---|---|
| **Antigravity (Lead)** | `contracts/`, `src/compiler/`, `src/cache/`, `src/composition/`, `src/Root.tsx`, `src/index.ts`, `scripts/qa/`, `docs/`, `tests/*.test.ts`, `fixtures/` | Worker branches until review |
| **Codex A (`worker/visual`)** | `src/visual/`, `src/explorer/`, `explorer.html`, `vite.explorer.config.ts`, `assets/visual.registry.json`, `tests/visual/` | `contracts/`, `src/compiler/`, `src/composition/`, `src/audio/`, `assets/audio.registry.json` |
| **Codex B (`worker/audio`)** | `src/audio/`, `scripts/audio/`, `assets/audio.registry.json`, `public/sfx/`, `tests/audio/` | `contracts/`, `src/compiler/`, `src/composition/`, `src/visual/`, `assets/visual.registry.json` |

## Hardware & Environment Notes
- OS: Windows, PowerShell (`npm.cmd` and `npx.cmd` required; do not alter ExecutionPolicy).
- Node: `v22.23.4` (run `npm.cmd ci` or reuse dependencies in each worktree if needed).
- Python for Audio (`Codex B`): Python `3.12` via `py -3.12` into dedicated `.venv-audio/` (gitignored).
- GPU available: `NVIDIA GeForce RTX 3060 Ti (8192 MiB)` — benchmark CPU ONNX vs CUDA GPU before locking backend.
- Each Codex account uses an isolated `CODEX_HOME` outside the repo. Never commit credentials, `auth.json`, `.env`, `.cache/`, or `node_modules/`.

## Handoff & Review Rule
- Workers report: branch name, commit SHA, modified files, exact test/typecheck/benchmark commands & outputs, and anything unverified.
- Lead reviews diff, runs `npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run compile`, `npm.cmd run qa:keyframes`, inspects keyframes, and merges into `main` sequentially.
