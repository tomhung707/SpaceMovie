# PHASE 13A TOKEN OPTIMIZATION & QUOTA TELEMETRY REPORT

## 1. Accounting Discipline (Engineering vs Production)
- **One-Time Phase 13A Engineering:** Pre-freeze changes on `b15eed7` touched only `scripts/production/render-compact-log.mjs`, `qaSummary` + forwarding in `src/production/pipeline.ts` and `scripts/production/studio-cli.ts`, `memory/source-cache.json`, `.agents/skills/tomhung-production/`, `docs/TOMHUNG_QUICK_START.md`, `scripts/qa/audit-phase13a-audio-alignment.py`, and `tests/phase13a-compact-log-and-qa-summary.test.ts`. Lead interactive IDE tokens are not logged to disk in raw JSONL and are excluded from per-video production tables.
- **Marginal Standalone Production (`b15eed7` frozen runtime):** All 3 pilots ran sequentially in completely fresh `codex.js exec --sandbox workspace-write --json` sessions using default `%USERPROFILE%\.codex` (`model = "gpt-6.2-sol"`, `model_reasoning_effort = "high"`), with **`0` edits to `src/` or `contracts/`**.
- **Official Quota Telemetry:** `officialQuotaApiAvailable: false` — Codex CLI `.jsonl` logs do not expose ChatGPT/Codex 5-hour or weekly quota counters before/after runs, so no quota utilization is inferred from token counts or wall time.

## 2. Targeted Optimizations Implemented (`OBS-12E-02`)
1. **Compact Remotion Render Logger (`scripts/production/render-compact-log.mjs`):** Captures 100% raw Remotion stdout/stderr to `out/<slug>/render-preview.log` (and `render-master.log`), printing only milestone gates (`Bundling 100%`, `Rendered 25/50/75/100%`), 15s heartbeats, and tail errors on failure. Single Remotion output dropped from `~76 KB` per render in Phase 12E to `< 1 KB` console lines.
2. **Sandbox Research Rule + Verified Cache (`memory/source-cache.json` + `SKILL.md`):** Eliminated `curl.exe` sandbox retries (`0` curl attempts across all 3 pilots vs `7` failures in Phase 12E) and cached canonical constants (`NIST c`, `NASA Moon`, `NASA Sun 8m20s`, `NOAA Tides`).
3. **Compact `qaSummary` (`pipeline.ts` + `studio-cli.ts`):** Prints unified Space QA warnings, `AUDIO_QA_PASS`/`AUDIO_QA_INCOMPLETE`, `RenderedMotionQa`, and `CreativeQA` status directly at CLI completion, cutting unnecessary reads of `40–380 KB` raw QA reports.

## 3. Measured Comparison vs Phase 12E Baseline

| Metric | Phase 12E (`Mặt Trăng biến mất`) | Pilot 01 (`Sao Kim`) | Pilot 02 (`Vành đai Trái Đất`) | Pilot 03 (`Nhìn về quá khứ`) |
| :--- | ---: | ---: | ---: | ---: |
| **Model / Effort** | `gpt-6.2-sol` / `high` | `gpt-6.2-sol` / `high` | `gpt-6.2-sol` / `high` | `gpt-6.2-sol` / `high` |
| **Total Input Tokens** | `12,063,771` | `9,669,103` | `15,044,499` | **`9,471,929`** |
| **Cached Input (%)** | `11,903,616` (`98.67%`) | `9,537,920` (`98.64%`) | `14,895,616` (`99.01%`) | `9,361,280` (`98.83%`) |
| **Uncached Input Tokens** | `160,155` | **`131,183`** (`-18.09%`) | **`148,883`** (`-7.04%`) | **`110,649`** (**`-30.91%`**) |
| **Output (Reasoning)** | `34,611` (`12,175`) | `32,947` (`10,629`) | `35,969` (`12,763`) | **`25,747`** (`7,577`) |
| **Tool Calls (`curl` / Failed)** | `95` (`7` / `19`) | `95` (`0` / `20`) | `112` (`0` / `15`) | **`60`** (`0` / `9`) |
| **Preview Renders / Resumes** | `2` / `1` | `10` total (`7` resume)* | `12` total (`5` resume)* | `5` total (`3` resume) |
| **Total Wall Time** | `1119.48s` (`18m40s`) | `916.31s` (`15m17s`) | `1030.66s` (`17m11s`) | **`882.50s`** (`14m43s`, `-21.2%`) |
| **Final Pass TTS / Mix / 540p / QA** | `0s` / `23.74s` / `148.12s` / `30.35s` | `0s` / `12.51s` / `105.35s` / `24.75s` | `0s` / `29.15s` / `144.65s` / `40.23s` | `0s` / `27.31s` / `137.85s` / `36.13s` |
| **Authoring + Research + Repairs** | `~917.0s` | `773.41s` | `816.27s` | **`680.90s`** |
| **Runtime Edits (`src/`/`contracts/`)** | `0` | `0` | `0` | `0` |
| **Final TTS & Align Cache Hit** | `100%` | `100%` | `100%` | `100%` |

*\*Note:* `producePreviewRuns` counts any CLI `--preview-only`/`--resume` invocation recorded in JSONL (some quick-cached `--resume` runs took `< 45s` after audio/brief edits). Pilot 02 also ran diagnostics when `analyze_rendered_motion.py:197` crashed on empty background ROI in `s03_equator`.

## 4. Honest Target Assessment (`25k–45k` Uncached)
- Uncached tokens dropped cleanly across every pilot (`-7.0%`, `-18.1%`, `-30.9%`), tool output fell from `456,888` chars in Phase 12E to `247,934` chars in Pilot 01, and `curl.exe` waste dropped to `0` across all 3 runs.
- **Not Yet at `25k–45k` Uncached:** Single-session autonomous runs still sit in the `110k–149k` uncached range because Codex executes multi-pass pacing/visual adjustments (`3–7` `--resume` iterations, `--master-preflight` verification checks, PowerShell file writes, and visual inspections) rather than a blind 1-shot brief generation.
- **Next Cost Lever (Without Hurting Quality):** Separating brief-authoring passes or trusting first-pass `--preflight` without extra post-render probes when `qaSummary` is clean would push uncached usage below `80k`.
