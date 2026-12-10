# PHASE 12E TOKEN BENCHMARK & EFFICIENCY REPORT

## 1. Methodology & Provenance
All LLM token measurements in `out/phase12e/metrics/token-metrics.json` are parsed directly from `turn.completed` JSONL records under `.cache/runner/logs/*.jsonl` (no estimates, no hidden API telemetry). Lead coordinator IDE tokens are not logged to disk in raw JSONL and are kept separate from Codex CLI worker/standalone measurements.

## 2. Phase 12E One-Time Engineering Cost (`Codex Visual` R&D)
- **Log Source:** `.cache/runner/logs/visual-1796934466784.jsonl` (`D:\studio-visual`, `worker/visual`)
- **Totals:** `1` turn, `48` command executions (`7` non-zero), `11` file changes, `0` compactions, `3,575,371` input tokens (`3,481,088` cached / **`94,283` uncached** = `97.36%` cache hit rate), `24,449` output tokens (`6,418` reasoning).

## 3. Standalone Marginal Production Cost (`cosmic-dieu-gi-xay-ra-neu-mat-trang-bien-mat`)
- **Log Source:** `.cache/runner/logs/phase12e-standalone-moon-disappears.jsonl` (cold fresh CLI session)
- **Wall Time:** `1119.483s` (`18m40s`, including `2` Remotion preview renders totaling `~5m` plus TTS/alignment/QA)
- **Metrics:**
  - `commandExecutions`: `95` (`19` non-zero — includes `7` sandbox-blocked `curl.exe` URL probes cleanly falling back to `5` built-in `web_search` queries, plus continuity frame verification and one self-triggered `--resume` render)
  - `inputTokens`: `12,063,771` (`11,903,616` cached / **`160,155` uncached** = `98.67%` prompt cache rate)
  - `outputTokens`: `34,611` (`12,175` reasoning tokens)
  - `compactions`: `0`, `errorEvents`: `0`

## 4. Historical Comparison & Reuse Analysis
| Benchmark Phase / Mode | Uncached Input | Output Tokens | Commands | Notes |
| :--- | ---: | ---: | ---: | :--- |
| Phase 11A Standalone Acceptance | `179,265` | `29,575` | `91` | Early standalone baseline |
| Phase 11C Standalone (`Sao Mộc`) | `152,819` | `34,784` | `125` | 125 tool calls |
| Phase 12B Hybrid C (Dual-Worker R&D) | `205,800` | `66,660` | `99` | Bespoke TSX coding across 2 workers |
| **Phase 12E Standalone (`Mặt Trăng biến mất`)** | **`160,155`** | `34,611` | `95` | **-22.2% uncached vs 12B R&D**, **-10.7% vs 11A**, `0` runtime edits, `6` distinct declarative recipes reused |

### Why Uncached Input Exceeded the `25k–45k` Target
1. **Sandbox `curl.exe` Fallback & Web Snippets (`~101 KB` search results):** External network `curl` exits `1` in `workspace-write`, prompting 7 retries + 5 `web_search` results containing full NASA/NOAA/NIST snippets. Documenting "use `web_search` directly without running `curl.exe` first" in `SKILL.md` would remove 7 wasted commands cleanly.
2. **Verbose Remotion Progress Lines (`~1,500` frames × 2 renders):** Remotion's stdout frame-progress stream feeds back into context across 2 full preview renders after standalone Codex caught and fixed its tidal shot layer timing.
3. **High Reuse Achieved:** All `6` shots authored purely via existing declarative `SCENE_RECIPES` (`hypothetical-scenario`, `light-travel-comparison`, `time-evolution`, `before-after-transform`, `scientific-cause-effect`, `planet-orbit-explanation`), existing `tomhung-cosmic-v1` + `7` object kinds (`earth`, `moon`, `sun`, `diagram-graph`, `photon-stream`, `tangent-arrow`, `tomhung-cosmic-v1`), and `100%` speech/alignment cache hit on `--resume` (`audioSynthWallMs: 0` on second pass).
