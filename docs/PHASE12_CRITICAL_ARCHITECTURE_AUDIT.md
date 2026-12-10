# Phase 12A — Critical Architecture & Quality Ceiling Audit

- **Locked Baseline Audited:** `a198776bfce774d28f64013a86f043199c84408a` (`cosmic-motion-1.3.0` + Clean Visual Hotfix, `241` passing unit tests, `29` motion presets, `16` camera presets).
- **Verdict:** Phase 11C achieved **engineering determinism** (clean video, 100% camera track evaluation, 0–0.33s unintended static dwell, Clean Visual Policy enforced), but hit an **authorial/architectural ceiling** that keeps outputs closer to *animated infographics* than *cinematic motion-graphics storytelling*.

---

## 1. Root-Cause Diagnosis of the Six Remaining Creative Deficits

### Deficit 1 — Visual Direction Feels Like Sequential Infographic Cards
- **Symptom observed in M3/M4/M5 & Standalone Jupiter:** Almost every shot follows one vertical template pattern: Header text at `y=220..260`, centered subject sphere/diagram at `y=720..820`, mascot in lower-left at `x=220..280`, gradient sky, subtitle band at bottom. Even across 12 `CompositionFamily` labels, consecutive shots feel like slide deck transitions.
- **Architectural cause:** `brief.json` treats each shot as an isolated `motionScene` box with local object coordinates `(540, 780)` rather than positioning scenes inside a continuous spatial canvas (e.g., Earth inside Solar System inside Milky Way). While `sharedObjects` and `persistObjectIds` exist, briefs mostly reset scene groups or cross-fade between unrelated diagrams.

### Deficit 2 — Camera Motion Measures `100%` Without Driving Narrative Discovery
- **Symptom observed:** In Phase 11C M4 (`M4-universe-scale-cinematic.mp4`), all `6/6` shots have active cameras (`slow-push-in`, `horizontal-pan`, `parallax-drift`), yielding `100%` QA coverage and `10/10` creative camera score, yet the framing rarely **reveals** new spatial relationships (e.g., pulling out from Sun->Earth orbit so the Solar System physically becomes a speck inside the Milky Way spiral).
- **Architectural cause:** `CameraDirector` (`camera-presets.ts`) applies preset deltas (`fromZoom: 0.95 -> 1.12`) relative to a static shot center rather than computing camera trajectories across a multi-order logarithmic coordinate chain (`log10` zoom interpolation + `w2s` anchor-locked target tracking + diegetic ring/shape dives).

### Deficit 3 — Independent Loop Animations Instead of Causal Physical Choreography
- **Symptom observed:** Planets spin (`earth-axial-spin`), nebulas pulse (`nebula-flow-drift`), and particles shimmer independently of what the narrator just described.
- **Architectural cause:** Most of the 29 presets in `motion-library.ts` are **ambient continuous loops**. There are very few timeline-driven causal sequences (`photon leaves Sun at beat A -> hits Earth at beat B -> camera dives on impact -> space fabric stretches symmetrically as photon flies`).

### Deficit 4 — Static Title/Label Cards Instead of Motion-Integrated Typography
- **Symptom observed:** `textCues` reliably dwell and never overlap, but arrive as detached top banners (`y=235`) disconnected from moving objects.
- **Architectural cause:** Authoring defaults place `title` at `space: 'screen'` center-top instead of using baseline clip-reveals (`wipeText`), world-anchored leader annotations moving with targets, digit scramble/roll synchronized with physical motion (`0:00 -> 8:20`), and deliberate whitespace contrast.

### Deficit 5 — TomHưng Often Behaves Like a Floating Sticker Next to Diagrams
- **Symptom observed:** TomHưng is present in 3–4 shots per Short with valid `point-right` / `brand-signature`, yet sits off to the left corner pointing at floating spheres rather than **participating** in the physics (e.g., riding alongside a photon beam, turning in shock as space stretches past him, peeking through a telescope to trigger a zoom cut).
- **Architectural cause:** `SceneRecipeLibrary` placed `tomhung-host` at canonical `(250, 990)` next to centered objects. TomHưng's rig lacks narrative **action/anticipation/recovery envelopes** coupled to scene events, and briefs rarely move TomHưng across camera planes or attach his position to moving trajectories.

### Deficit 6 — Over-Reliance on Quantitative Motion Metrics for "Creative Quality"
- **Symptom observed:** Optical flow (`1.0–2.5 px`) + `100%` camera coverage gave `92/100` Creative QA scores on M3–M5 even when pacing felt uniform and scenes lacked visual progression. Meanwhile, Lemo's acclaimed `flat-space-explainer.mp4` averages only `0.400 px` optical flow because it pairs **calm reading holds (`0.09–0.18 px`)** with **purposeful 24px-flow scale dives**.
- **Architectural cause:** Gate 2 lacked strict separation between:
  1. **Motion exists** (optical flow > 0, no dead dwell) — *Necessary technical floor*
  2. **Motion aesthetics** (easing, anticipation/follow-through, no jitter/boil)
  3. **Narrative motivation** (camera/motion timed to VO reveal or physical cause-effect)
  4. **Viewer comprehension & curiosity** (clear spatial hierarchy, human scale metaphors, genuine payoff)

---

## 2. Target Three-Mode Studio Architecture (`CREATE -> VALIDATE -> HARVEST -> STANDARDIZE -> REUSE -> IMPROVE`)

| Mode | Purpose | Token & Cost Posture | Runtime Lock Policy | Context Loading |
|---|---|---|---|---|
| **1. Research Mode** (Phase 12A/12B) | Analyze external references, test novel camera/transition math, benchmark A vs B vs C on real MP4s. | High R&D token budget explicitly accepted; benchmarked cleanly via JSONL telemetry. | Zero mutations to locked `main` runtime; experiments live in isolated worker branches (`worker/visual`, `worker/audio`) or sandbox `films/`. | Deep code inspection of target modules allowed. |
| **2. Creative Mode** (R&D Episodes / Prototypes) | Produce standout videos when existing templates fall short; allow bespoke TSX scene choreography before generalizing. | Medium–High tokens, cached TTS/SFX reused where unchanged. | Prototype components isolated cleanly; promoted to `Validated` only after proving creative value in `>= 2` episodes & passing regression. | Selective specs + experiment workspace. |
| **3. Production Mode** (Standalone Topic-Only Codex) | Turn any topic into a TomHưng Short autonomously using proven `Validated` components, recipes, and cached voice. | Target low token & wall-clock cost via compact digests, lazy skill lookup, staged audio, and `--resume`. | Strict **Runtime Lock**: read-only `src/` and `contracts/`, zero worker spawns, 3-tier lightweight review bundle. | Entrypoint `SKILL.md` (`<= 120` lines) + JSON digests only. |

### Break-Even Formula for Asset Harvesting
Let $T_{\text{hand}}$ be the uncached tokens/minutes spent coding a bespoke motion effect from scratch, $T_{\text{reuse}}$ be the cost to parameterize a harvested `Validated` preset in a brief, and $T_{\text{harvest}}$ be the one-time cost of generalizing, schema-typing, testing, and documenting that asset:

$$N_{\text{break-even}} = \left\lceil \frac{T_{\text{harvest}}}{T_{\text{hand}} - T_{\text{reuse}}} \right\rceil$$

**Rule:** Only harvest an experimental Phase 12B technique into the shared runtime if:
1. It passes **Gate 2 Human Creative Review** (actually improved viewer comprehension/cinema feel in Phase 12B), AND
2. Expected series reuse $N_{\text{episodes}} \ge N_{\text{break-even}}$ (typically $N \ge 3$ cosmic Shorts). Anything truly one-off stays episode-local rather than bloating `contracts/` and agent prompts.
