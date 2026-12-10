# Phase 12 Asset & Pattern Harvesting Plan

> **Harvest Discipline:** `CREATE → VALIDATE → HARVEST → STANDARDIZE → REUSE → IMPROVE`
> **Current Status:** **PLAN ONLY (`HUMAN_CREATIVE_REVIEW_PENDING`)** — Zero assets or presets are promoted into `main` registries before explicit user sign-off on Phase 12B.

---

## 1. Harvest Philosophy & Promotion Rules

- Never promote a one-off trick cleanly tailored only to `"Vũ trụ lớn đến mức nào?"`.
- Every harvested item starts as **`candidate`**, must prove parameterization cleanly (`0` hardcoded cosmic constants inside runtime primitives), must pass **`>= 2` distinct topic contexts** before reaching `validated`, and must preserve **`clean-visual` (`showScaleDisclaimerWhenRequired: false`, zero attribution text leaks)** and **`ORIGINAL-INTERNAL` / MIT clean provenance**.

### Required Promotion Metadata Schema
```json
{
  "id": "string",
  "category": "camera | object | motion | typography | transition | audio-pattern",
  "status": "candidate | experimental | validated | deprecated",
  "originVersion": "B-lemo | C-hybrid",
  "sourcePath": "string (worker commit or reference path)",
  "licenseProvenance": "ORIGINAL-INTERNAL | MIT-ALGORITHMIC",
  "parameterSchema": ["list of configurable fields"],
  "compatibleTopicsCount": 0,
  "validatedTopics": [],
  "cleanVisualCompliant": true,
  "tokenBreakEvenEstimate": "runs before authoring savings exceed integration cost"
}
```

### Lifecycle State Machine
1. **`candidate`**: Observed working cleanly in Version B or Version C (`out/phase12/reports/registry-reuse-inventory.json`).
2. **`experimental`**: Extracted out of episode-specific code (`Phase12UniverseJourney.tsx`, `phase12-rhythmic-events.ts`) behind generic Zod props in `contracts/` + verified against two non-identical test topics (e.g., Scale Zoom + Time/Evolution or Mechanics).
3. **`validated`**: Registered in `assets/*.registry.json`, `.agents/skills/tomhung-production/references/*-digest.json`, previewable in Style Explorer, and covered by deterministic + readability regression tests.
4. **`deprecated`**: Superseded by cleaner primitives; preserved only for historical project backwards compatibility.

---

## 2. Harvest Candidates Identified in Phase 12B (`14` Core Candidates)

| # | Candidate ID | Category | Source | What It Solves | Generalization & Non-Scale Reuse Contexts |
|---:|---|---|---|---|---|
| 1 | `log-worldspace-camera` | Camera | B + C (`phase12-universe-data.ts`) | Breaks `1.15×` shot zoom trap; smoothly traverses `16+` orders of magnitude (`monotoneSpline` on `x, y, ln(zoom)`) | Cosmology zoom, atomic->macro scale, deep geological timeline zoom, microchip->network scale |
| 2 | `power-law-parallax-layer` | Camera | B (`core/lib.js`) + C | Prevents background starfield jumps during massive scale dives (`(zoom / zoom0)^depth`) | Any multi-layer 2D depth stack under dramatic push/pull motion |
| 3 | `fov-scale-ribbon-hud` | Object / HUD | B (`hud()`) + C (top-right ticker) | Communicates changing spatial or temporal scale without `"Sơ đồ không theo tỉ lệ"` banners | Distance ruler (`AU` -> `ly`), time ruler (`ms` -> `Gyr`), energy/temperature/mass scale bars |
| 4 | `editorial-metric-hero-type` | Typography | B (`heading()`) + C (top-left stack) | Replaces repetitive top-centered slide banners with high-contrast large numeral + eyebrow + unit + clip-reveal | Any quantitative science Shorts hook or stat payoff (`13,8 tỷ`, `8:20`, `93 tỷ`, `-270 °C`, `300.000 km/s`) |
| 5 | `rolling-simulation-counter` | Typography | B (`lightClock`) + C (`0:00 -> 8:20`) | Turns passive narration waiting time into active visual causality (`ticking counter` + `pass: true` static readability skip) | Elapsed travel clocks, orbital year counters, decay timers, pressure/temperature ramps |
| 6 | `aperture-clip-portal-transition` | Transition | B (`clipCircle` opening) + C | Bridges adjacent scenes seamlessly via expanding circle centered on the moving focal subject | Telescope/lens zoom-in, microscope focal dive, black-hole horizon reveal, atmospheric layer entry |
| 7 | `photonic-signal-beacon-arc` | Object / Motion | B (`signal()`) + C | Visualizes finite propagation speed (`light`, `gravity`, `sound`, `nerve impulse`) cleanly along curved or straight paths | Light lag, solar wind arrival, gravitational wave propagation, seismic/sound speed comparison |
| 8 | `optical-inset-magnifier` | Object | B (`sun-magnified` / `earth-magnified`) | Keeps true spatial endpoints honest at small scale while calling out readable close-ups via dotted leader + inset disc | Sun vs Earth diameter honesty (replacing text scale disclaimers), moon craters, planet rings |
| 9 | `expanding-spacetime-metric-grid` | Object / Motion | B (`expandingGrid()`) + C | Demonstrates metric expansion separating emitter and observer while photon crosses moving ticks | Cosmological redshift, Doppler wave stretch, tectonic plate separation |
| 10 | `tomhung-orbital-companion-rig` | Motion / Acting | C (`Phase12UniverseJourney.tsx`) | Attaches `tomhung-cosmic-v1` seamlessly into world/screen tracks across 4+ beats without teleporting or cutting away | Any multi-shot explainer where TomHưng flies alongside probes, planets, or spacecraft |
| 11 | `pre-render-dwell-readcheck` | QA Gate | B (`core/render/readcheck.mjs`) | Catches clipped/too-brief labels in `< 2s` DOM check before spending `130–180s` Remotion render time | Every Short and Style Explorer template (`Vietnamese word/char dwell budget`) |
| 12 | `rhythmic-jl-audio-cues` | Audio Pattern | C (`phase12-rhythmic-events.ts`) | Eliminates abrupt audio seams via deterministic J-cuts (`-0.25s..+0.22s`) & L-cuts (`+0.68s`) locked to shot frames | All narrative & science Shorts (`s01->s02`, `s02->s03` semantic audio bridges) |
| 13 | `climax-breath-pocket-ducking` | Audio Pattern | C (`phase12-rhythmic-mix.ts`) | Creates dramatic pauses via programmed `-24 dB` / `-30 dB` BGM drops before reveals, restoring `-14 LUFS` target cleanly | Cliffhangers, twist reveals, paradox setups across TomHưng Shorts |
| 14 | `subdued-tick-without-whoosh-spam` | Audio Pattern | C (`audio-comparison-report.md`) | Replaces generic whoosh clutter with quiet low-level UI ticks/chimes synced cleanly to data milestones while holding `>= 16 dB` VO headroom | Data counters, scale ticks, orbital lock cues |

---

## 3. Token & Engineering Break-Even Analysis

- **Observed R&D Cost for C (`PHASE12_TOKEN_METRICS.json`):** `205,800` uncached input tokens + `66,660` output tokens across two Codex High workers (`~21 min` parallel wall).
- **Deterministic Baseline A Cost:** `0` authoring tokens (`~3.2 min` compile+render).
- **Break-Even Projection (Conservative):** Converting Candidates `#1–#14` into reusable declarative JSON schemas in Phase 12C–12D requires one shared integration pass (`~150–250k` uncached tokens total across Visual, Audio, and Lead). After promotion:
  - Future scale/astronomy Shorts drop from **custom TSX (`~205k` uncached tokens)** to **declarative brief + QA (`~25–45k` uncached tokens)**.
  - Pre-render `readcheck` (`Candidate #11`) prevents wasted `180 s` renders on readability failures from video #1 onward.
  - Break-even on authoring token overhead is reached within **2–3 standalone videos** reusing the harvested library, alongside a sustained quality step-up (`+2.06` composite QA score over Phase 11C baseline A).

---

## 4. Non-Harvested Exclusions

- **Excluded permanently:** Lemo `.md` prose (`CC-BY-NC-4.0`), Lemo's `Orbi` lens mascot, Lemo's `probe` graphic if not stylized to TomHưng IP, raw `CREDITS`/`BRAND` strings (`LemoLab`), and any topic-hardcoded coordinates (`251_000 AU Proxima`) outside example fixtures.
