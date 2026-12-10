# Phase 10D Visual & Audio Audit (Phase 10C Baseline -> Phase 10D Targets)

- **Baseline Commit:** `bda540c3af024e017e324f556ad974d4bb43378a`
- **Audited Benchmarks:** B3 (`cosmic-earth-marble-host`), B5 (`cosmic-sun-vanish-full-10c`), B6 (`cosmic-moon-tidal-lock-10c`)

## 1. Visual Explanation Deficits Found in Phase 10C

### B3 (`cosmic-earth-marble-host`, `23.37s`, `720x1280`)
- **`s03_human_height_reveal`:** `HumanSilhouette` bottom label (`Người 1,70 m`) was oversized (`fontSize` in svg coordinate space) and sat directly over `em-scale-3` (`Đúng tỉ lệ đường kính`), crowding the marble reference.
- **`s04_cosmic_payoff`:** Closing shot placed `tomhung-host` alone in front of a plain nebula backdrop (`1 AU ≈ 188 MÉT`) instead of executing an explanatory **camera pullback along a `~188 m` distance ruler/track** showing the `1,6 cm` marble vs the `1,74 m` Sun at true-distance separation.

### B5 (`cosmic-sun-vanish-full-10c`, `46.9s`, `540x960`)
- **`s01..s06` Repetition:** Too many shots kept TomHưng fixed on the left beside a spherical globe on the right.
- **`s03_gravity_wave`:** Used only `gravity-grid`; lacked an explicit propagating spherical wavefront ring (`gravity-wave-ring`) tied to light speed `c`.
- **`s04_tangent_escape`:** Lacked an explicit tangential vector arrow (`tangent-arrow`) departing the dashed circular orbit path to visually contrast orbital curvature vs straight-line inertial path (`~29,78 km/s`).
- **`s05_ocean_insulation`:** Reused the generic circular `earth` sphere while narration explained surface sea-ice insulating deep liquid ocean layers — failed direct scientific visual proof. Needs a true **`ocean-cutaway`** showing surface ice crust (`~0°C`/frozen top), insulation barrier, deep dark-blue liquid ocean, and trapped thermal arrows.
- **`s06_vents_chemo`:** Showed sparse `particle-field` dots on dark space while narration described deep-sea hydrothermal vents and chemosynthetic bacteria — failed underwater environment & subject clarity. Needs **`hydrothermal-vent`** with seafloor chimney, rising mineral plumes, and glowing chemosynthesis microbes.
- **`s07_cosmic_payoff`:** Needs an active causal visual payoff echoing the opening Sun -> 8:20 Earth/Moon sunlight beam alongside TomHưng.

### B6 (`cosmic-moon-tidal-lock-10c`, `41.6s`, `540x960`)
- **`s01_hook` / `s02_non_rotating_test` / `s03_synchronous_rotation`:** Plain craters on `moon` make rotation nearly indistinguishable from non-rotation in a mobile feed. Needs a high-contrast **`surface-marker`** (or built-in lunar limb beacon) + Earth **`observer-viewpoint`** field-of-view cone + side-by-side **`split-panel`** directly contrasting non-rotating vs synchronous rotation (`27,32 ngày`).
- **`s04_tidal_braking`:** Lacks clear tidal bulge / braking visual cues tied to Earth gravity.
- **`s05..s06`:** Libration needs unambiguous surface marker nodding vs orbital ellipse and `6,68°` axial tilt cue.

## 2. Audio QA Gaps Found in Phase 10C

- In `out/phase10c-reports/audio-qa-report.json`, all 6 benchmarks reported `L6-audio = PASS_WITH_WARNINGS` because `runUnifiedTenLevelQa` only passed `masterPath` and `manifest`, omitting:
  - Common-origin `dialogue.wav` + `background.wav` stems (`mixCinematic` only wrote separate `ambience`, `bgm`, `sfx`, `dialogue` tracks, not a summed non-VO `background.wav` stem) -> `MASKING_UNVERIFIED`.
  - Repeat-mix WAV / deterministic signature -> `MIX_REPRODUCIBILITY_UNVERIFIED`.
  - Scientific pronunciation round-trip fixtures -> `PRONUNCIATION_UNVERIFIED`.
  - Motion SFX timing & anti-spam audit -> `SFX_SYNC_UNVERIFIED`.
- Phase 10D Audio work must wire real common-origin stems, repeat-mix hash check, pronunciation verification, SFX sync check, and explicit speech onset/ending/trailing-silence telemetry.
