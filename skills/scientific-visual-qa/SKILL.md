---
name: scientific-visual-qa
description: Audit visual geometry, scale ratios, counters, light-front/clock timing, and orbital/tidal physics against NASA/LIGO/NOAA claims.
---
# Scientific Visual QA Skill

- **Purpose:** Catch misleading or false visual physics even when layout, spelling, and frame sync look polished.
- **Input / Output:** Input: `brief.json` + `claim-ledger.json` + rendered frames -> Output: Level 4 Scientific Visual QA verdict (`PASS | PASS_WITH_WARNINGS | FAIL`).
- **Workflow:** Cross-check `trueScaleMeters` / `compareRatio` vs geometry -> verify metric counter final displayed values -> confirm simulation timelines (light-front at `8:20`, synchronous rotation facing planet) -> validate non-to-scale notes wherever visual size exaggerates distance.
- **Decision Rules:** Any claimed `true-scale` pair whose SVG pixel radii contradict physical ratio fails `FAULT_SCIENTIFIC_SCALE_ERROR`; counters ending on wrong decimal/value fail `FAULT_METRIC_COUNTER_WRONG_END`. Enforce Clean Visual Standard (`showSourceAttribution=false`, `showTechnicalAnnotations=false`, `showDebugOverlay=false` via `contracts/visibility.ts`): keep `"Không theo tỉ lệ thật"` when required, while keeping agency citations (`NASA`, `ESA`, `NOAA`, `NSIDC`, `LIGO`) off rendered frames and inside `source-ledger.json` + `publish-package/source-credits.md`.
- **Good / Bad Examples:** Good: `1,6 cm` marble vs `1,74 m` (`~109×`) Sun paired with `1,70 m` adult human silhouette height reference. Bad: claiming `"đúng tỉ lệ"` while Earth radius is rendered `1/5` of Sun radius without label.
- **Quality Checklist:** Scale labels honest; counters exact; thought experiments flagged; cause-effect visuals physically sound.
- **References:** `docs/ADVANCED_QA_BIBLE.md`, `src/qa/advanced-qa.ts`, `src/qa/space-explainer-qa.ts`.
- **Production Integration:** Runs as Hard Gate Level 4 inside Unified QA & triggers Fault Injection fixtures 9 & 10.
