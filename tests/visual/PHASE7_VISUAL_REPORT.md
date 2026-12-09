# Episode 01 V2 visual review

The 29-shot edit uses the authored camera motifs and grades through the HD-2D stage. Shot and reverse-shot framing follows the speaker and addressee. The close reaction and reveal shots use restrained pushes, and the flashbacks hold a steady lens distance. The sepia, cool and tension treatments run in the atmosphere layer.

On-screen dialogue uses explicit talk motions and V2 continuity states, since compiled shots have no speaker ID. Where caption intervals are available, those intervals gate the procedural mouth motion. This review used the synthetic Episode 01 V2 storyboard. The preview contained zero VO spans.

## Rendered review

`node tests/visual/render-ep01-audit.mjs` rendered twelve 960×540 PNGs with Chrome WebGL (ANGLE). The contact sheet and `metrics.json` are in `out/tomhung-ep01-last-guest/ab-phase7/`. The sheet is `visual-v2-opening-sheet.png`.

| Row | Shot IDs | Inspected frames |
| --- | --- | --- |
| 1 | s01, s02, s03 | Storm arrival, compass anomaly and the second authored knock |
| 2 | s04, s05, s06 | Doorway shoulder framing, reverse angle in the inn, and TomHưng’s reaction |
| 3 | s07, s10, s19 | Readable lantern-lit ledger, sepia chase, and the map inside the opened chest |
| 4 | s21, s22, s28 | Anh Thư’s reveal close-up, cool flashback by the chest, and north compass on the route map |

All five out-of-order renders (s22, s19, s10, s04 and s02) matched the original decoded RGBA hashes. The browser logged the dependency’s Three.js Clock deprecation warning. No other warnings or WebGL errors were captured.

## Verification

| Command | Result |
| --- | --- |
| `npm.cmd run typecheck` | Passed |
| `node --test tests/visual/*.test.ts` | 31 passed. The WebGL audit is opt-in. |
| `$env:EP01_WEBGL='1'; node --test tests/visual/*.test.ts` | 32 passed, including the WebGL audit |
| `npm.cmd run explorer:build` | Passed with Zod annotation and bundle-size warnings |
| `npm.cmd test` | 79 passed, 1 skipped, 1 failed. The existing Episode 01 audio manifest test expects 31 shots and finds 22. |

The planted-foot test checked 5,787 consecutive planted pairs across all 29 shots. Maximum drift was `1.7763568394002505e-15` world units against the `1e-9` threshold. Tests also cover the six hood cuts, dark village windows, on-screen speakers during action, the three knock contacts, the compass-to-lock contact, continuous blocking from the hood reveal to dialogue, and the 29-shot anti-repetition rule.

An in-memory A/B loaded the pre-change visual modules from `37434f4` and compiled the 44-shot Episode 01 V1 storyboard from `3d3866a`. All 9,079 serialized stage frames matched byte for byte. The visual suite also passed the existing Phase 5 sprite pixel regression.

Real V2 VO alignment and caption placement with V2 captions remain unverified. This review covers sampled WebGL stills and full-episode stage data. Continuous playback, the Canvas fallback’s graded output, exhaustive rendered legacy pixel parity and full-resolution V2 output remain unverified.
