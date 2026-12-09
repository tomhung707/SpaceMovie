# Phase 9 Reusability & Production Benchmark

## Summary

Phase 9 validated that `cosmic-explainer-v1` can produce new astronomy topics (`cosmic-ep02-black-hole`) and prepare two more episodes (`cosmic-ep03-saturn-rings`, `cosmic-ep04-venus-heat`) via declarative JSON briefs without creating new templates or new media assets.

## Measured Reusability Metrics

| Metric | Measured Value | Notes |
| --- | --- | --- |
| Audited capabilities | 12 | `celestial-body`, `starfield`, `orbit`, `light-propagation`, `gravity`, `scale-comparison`, `atmospheric-layers`, `cutaway`, `particle-system`, `data-callout`, `timeline`, `camera-transition` |
| Briefs / shots audited | 4 briefs / 27 shots | Pilot V2 polished + Video 02 + Video 03 + Video 04 |
| Reused templates (audit) | 10 unique | `0` new templates created |
| Video 02 templates used | 7 (`0` new) | All 7 shots reuse existing Phase 8A/8B templates |
| Reused assets | StylePack + voice + 2 beds + 8 SFX cues | `0` new visual or audio asset files created |
| Runtime files changed | 5 | Visual generalization + `CO2` speech/caption rule + CLI `--project`/`--out` flags |
| Visual bounds check | `0` violations | `1,956` browser frames, `16,906` element checks, min effective label `21.30px` |
| Post-audit brief fixes | 2 | `bh-core`/`far-observer` continuity IDs (EP02) and `venus` `kind: "planet"` (EP04) |

## Measured Production Metrics

| Metric | Pilot V2 Polished (`cosmic-pilot-sun-vanish`) | Video 02 (`cosmic-ep02-black-hole`) |
| --- | --- | --- |
| Shots / Frames / Duration | 8 shots / 1,489 frames / 49.63s | 7 shots / 1,094 frames / 36.47s |
| Audio synth + alignment wall time | 187.44s | 203.97s |
| Synth / Align cache hits | 0 / 5 (`62.5%` align hit rate) | 0 / 0 (fresh script) |
| Timeline compile time | 47.09ms | 45.41ms |
| Audio mix wall time | 16.12s (`-16.03 LUFS`, `-1.64 dBTP` AAC) | 18.52s (`-16.01 LUFS`, `-1.65 dBTP` AAC) |
| `540×960` preview render time | 125.18s | 83.80s (`2,894,678` bytes) |
| Science fact-check | `8/8` verified (`100%`, `0` unsourced quant) | `6/6` verified (`100%`, `0` unsourced quant) |
| QA status | `PASS_WITH_WARNINGS` (`0` dead air; 6 caption >120ch advisories) | `PASS_WITH_WARNINGS` (`0` dead air; 3 caption >120ch advisories) |

## Worker Telemetry (Measured from Runner JSONL)

- **Codex Visual:** `17m43s` wall time · `5,490,469` input tokens (`5,362,048` cached) · `28,925` output tokens (`7,120` reasoning)
- **Codex Audio:** `6m24s` wall time · `1,075,090` input tokens (`1,027,200` cached) · `8,873` output tokens (`3,272` reasoning)

## Unavailable / Not Measured

- Antigravity Lead research, script writing, and integration token counts are not emitted to workspace logs.
- Lead research/scripting wall time was not wrapped in a separate stopwatch timer.
- Video 02 duration (`36.47s`) is shorter than the `45–60s` target window because the script was kept tight (`0` dead air, `avgBeatSec: 5.33s`) rather than padded; flagged for user review.
