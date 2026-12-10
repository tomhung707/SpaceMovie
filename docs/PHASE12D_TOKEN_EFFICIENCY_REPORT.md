# PHASE 12D TOKEN EFFICIENCY & PRODUCTION TELEMETRY REPORT

## 1. Accounting Discipline (One-Time R&D vs Marginal Video Production)
Token metrics in `out/phase12cd/metrics/token-metrics.json` separate:
1. **One-Time Phase 12C Codex Worker Engineering** (direct sums from `.cache/runner/logs/*.jsonl` `turn.completed` records):
   - **Codex Visual (`visual-1796925371427.jsonl`):** `1` turn, `58` command executions, `12,880,080` input tokens (`12,691,712` cached / `188,368` uncached), `64,141` output tokens (`14,758` reasoning).
   - **Codex Audio (`audio-1796925372548.jsonl`):** `1` turn, `46` command executions, `5,194,430` input tokens (`5,091,584` cached / `102,846` uncached), `29,045` output tokens (`8,535` reasoning).
   - **Combined Workers:** `104` commands, `18,074,510` total input tokens (`291,214` uncached = **98.39%** cache rate), `93,186` output tokens (`23,293` reasoning).
   - *Note:* Lead coordinator IDE session tokens are not dumped as raw JSONL on disk and no 5-hour Codex quota predictions are extrapolated.

## 2. Marginal Per-Video Local Production Timings (`benchmark.json`)
All audio TTS, forced alignment, FFmpeg `-14 LUFS` mixing, QA, and Remotion rendering ran **100% locally ($0 API cost)** via `npm.cmd run produce`:

| Episode | Shots / Frames | Duration | TTS Synth (`VieNeu-TTS`) | Audio Mix | QA Suite | Preview Render (`540p`, c=3) | Total Wall | Cache Hits |
| :--- | :---: | :---: | ---: | ---: | ---: | ---: | ---: | :---: |
| `Universe Regression` | 6 / 1327 | 44.23s | 0.53s *(warm)* | 59.64s | 74.56s | 229.46s | 365.32s | 6 / 6 |
| `Moon` *(warm re-render after brief fix)* | 6 / 1372 | 45.73s | 0.57s *(initial cold: 282.65s)* | 73.21s | 96.28s | 293.18s | 464.03s *(initial cold: 805.06s)* | 6 / 6 *(initial 0/6)* |
| `Saturn` *(cold first pass)* | 6 / 1515 | 50.50s | **209.36s** | 39.02s | 117.04s | 399.01s | **765.34s** | 0 / 6 |

## 3. Observations on Pipeline Cost & Speed
- **Audio Content-Addressed Caching:** Works deterministically across brief visual tweaks — editing `Moon` `brief.json` left dialogue untouched, giving `6/6` `hit/hit` on speech + alignment (`0.57s` vs `282.65s` cold!).
- **Staged `--public-dir` Impact:** Staging only episode-relevant audio (`~12.7–14.5 MB`) prevents Remotion from copying `> 500 MB` of repository media per video render.
- **Render Concurrency & Format Savings:** Raising `540p` preview concurrency from `c=3` to `c=4` reached `237.10 ms/frame`; `1080p` canary `JPEG q=90` at `c=4` measured `565.98 ms/frame` vs `966.39 ms/frame` for PNG (`41.4%` faster).
