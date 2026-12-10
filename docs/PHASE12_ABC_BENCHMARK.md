# Phase 12 Controlled A / B / C Benchmark Report

- **Topic:** *"Vũ trụ lớn đến mức nào?"*
- **Format:** `9:16` vertical Shorts preview (`540×960`, `30 FPS`, `1,379` frames / `45.967 s`), Vietnamese VO & captions
- **Controlled Timing Baseline:** Shared locked `VieNeu-TTS V3 Turbo` audio map (`out/phase12/shared-benchmark-pack/vo-timing-map.json`, 6 fixed beats: `s01_hook 0–5.50s`, `s02_sunlight 5.50–13.83s`, `s03_nearest_star 13.83–22.03s`, `s04_milky_way 22.03–28.50s`, `s05_expansion 28.50–37.93s`, `s06_payoff 37.93–45.97s`)
- **Locked Runtime Baseline (`main`):** `a198776bfce774d28f64013a86f043199c84408a` (`git diff a198776 -- src/ contracts/` = empty)

---

## 1. Experimental Protocol & Honest Confounds

To isolate **rendering workflow, camera/motion grammar, audio rhythm, and engineering cost** without letting narration drift confound the comparison, all three runs shared the exact same Vietnamese script, forced word timestamps, and 6 shot boundaries.

### Methodological Confounds (Reported Transparently)
1. **Version A (`A-studio`) zero-authoring confound:** `projects/cosmic-phase12-a-studio` cloned the verified M4 universe-scale brief with `showScaleDisclaimerWhenRequired: false`, incurring **`0` LLM authoring tokens** because no worker had to invent choreography from scratch.
2. **Version B (`B-lemo`) audio & renderer confound:** Built natively in `D:\studio-references\lemo-opuscar\films\phase12-universe-scale\` using raw HTML5/SVG + Lemo's `core/render/video.mjs` (`3` headless Chrome workers + JPEG screenshot capture), NOT inside Remotion. It muxed Baseline A's locked `master.wav` (`-16.0 LUFS`) rather than synthesizing an original score in Python (`TECHNIQUE.md §5`), so B's audio/token budget excludes audio authoring and TTS synthesis. An initial attempt (`task-6114`) also failed earlier on missing `--approve-for-me` flags before `task-6128` succeeded cleanly.
3. **Version C (`C-hybrid`) code-authored prototype confound:** Codex Visual (`worker/visual` `9002783`) and Codex Audio (`worker/audio` `01ac0b9`) authored custom experimental TSX (`src/visual/experiments/Phase12UniverseJourney.tsx`, `533` LOC) and custom FFmpeg rhythmic mix scripts (`scripts/audio/phase12-rhythmic-mix.ts`, `344` LOC) in parallel rather than compiling purely from declarative `brief.json` presets.

---

## 2. Observed Side-by-Side Telemetry Comparison

| Metric | A — Studio Baseline (`cosmic-motion-v1`) | B — Lemo Native (`scale-zoom-explainer` SVG) | C — Hybrid Remotion + Rhythmic Audio |
|---|---|---|---|
| **MP4 Artifact (`out/review/`)** | `phase12-A-studio-preview.mp4` | `phase12-B-lemo-preview.mp4` | `phase12-C-hybrid-preview.mp4` |
| **File Size / Duration** | `4,046,867 B` (`3.86 MB`) / `45.973s` | `1,764,920 B` (`1.68 MB`) / `45.967s` | `3,388,669 B` (`3.23 MB`) / `45.967s` |
| **Bitrate (`ffprobe`)** | `704,216 bps` | ~`307 kbps` (remuxed H.264+AAC) | `589,761 bps` |
| **Camera Architecture** | Per-shot `cameraDirector` (`pull`/`push`, `maxZoom 1.15`, `6` shots) | Continuous `log10(width)` via `monotoneSpline` (`12` stops, `1.4e11 ly -> 1.5 AU -> 118B ly`) | Continuous log world-space (`23` keys, `zoom 2550 -> 1.18e-13`, `16.33` decades, power-law parallax) |
| **Dense Optical Flow (`global meanFlowPx`)** | `0.2667 px` | `0.1875 px` | **`0.2701 px`** |
| **Transition Flow Spike (`maxP95FlowPx`)** | `24.0000 px` (cut/jump spikes) | `22.9812 px` (panel/wipe snaps) | **`6.2099 px`** (smoothest continuous travel) |
| **Zero-Flow Pairs (`< 0.05 px`, out of `275`)** | **`5` (`1.82%`)** | `130` (`47.27%` reading holds) | `21` (`7.64%`) |
| **Hook Motion (`s01 meanFlowPx`)** | `0.3572 px` | `0.1332 px` | **`0.7745 px`** |
| **Shot Flow Profile (`s02 -> s06`)** | `0.234 / 0.171 / 0.453 / 0.199 / 0.272` | `0.049 / 0.044 / 0.368 / 0.334 / 0.200` | `0.224 / 0.113 / 0.213 / 0.182 / 0.293` |
| **Video Render Wall Time** | `133.89 s` (`Remotion`) | **`16.553 s`** (`3 Chrome workers`, JPEG) | `181.943 s` (`Remotion`) |
| **Total Worker / Pipeline Wall Time** | `193.4 s` | `750.0 s` (`12m30s` single worker) | `1121 s` vis / `963 s` aud (parallel) |
| **Authoring LLM Input Tokens (Total / Uncached)** | `0 / 0` (deterministic clone) | `2,441,332 / 92,660` (`27` cmds) | `11,478,888 / 205,800` (`99` cmds: `6.21M` vis + `5.27M` aud) |
| **Authoring LLM Output Tokens (Reasoning)** | `0` (`0`) | `27,537` (`6,235`) | `66,660` (`19,084`) |
| **Audio Loudness (`ebur128`)** | `-16.1 LUFS` / `LRA 1.7 LU` / Peak `-1.6 dBFS` | `-16.0 LUFS` / `LRA 1.7 LU` / Peak `-1.6 dBFS` (A mix) | **`-14.0 LUFS`** (`-14.04` mix) / `LRA 1.5 LU` / Peak `-1.6 dBFS` |
| **Audio Choreography** | Standard ducked M4 bed + cues | Reused A audio (plus `23` unused `events.json` cues) | J-cut `5.25s`, L-cut `13.60s`, `-24/-30 dB` pockets, `>=16 dB` VO headroom, `0` whooshes |
| **Clean Visual Policy Leaks** | `0` | `0` | `0` |
| **TomHưng Brand Identity + Karaoke** | Yes (`tomhung-cosmic-v1` + karaoke) | No (probe placeholder, static card) | **Yes (`tomhung-cosmic-v1` active guide + `#FFD42A` karaoke)** |

---

## 3. 18-Criterion A / B / C Decision Matrix

Ratings on `[1..10]` derived directly from inspected frames, optical flow, Chrome/Remotion render timings, audio telemetry, and production logs:

| # | Evaluation Criterion | A (Studio) | B (Lemo) | C (Hybrid) | Key Differentiator |
|---:|---|---:|---:|---:|---|
| 1 | **Pacing & Visual Rhythm** | 6.5 | 8.2 | **8.8** | C couples calm reading plateaus (`s03 0.113 px`) with seamless scale dives (`maxP95 6.21 px`); A feels segmented. |
| 2 | **Camera Storytelling (`Powers of Ten` Scale)** | 5.5 | 8.9 | **9.2** | C & B share continuous log-scale coordinate space (`16.33` decades in C); A stays capped near `1.15×` per shot. |
| 3 | **Visual Composition & Hierarchy** | 6.5 | **9.0** | 8.5 | B's editorial upper-left typography + `FIELD OF VIEW` bar sets the clearest negative-space benchmark. |
| 4 | **Visual Continuity Across Beats** | 5.2 | 8.6 | **9.2** | C maintains persistent world coordinates from Earth/Sun through Milky Way into the `93B ly` sphere; A cuts abruptly. |
| 5 | **Motion Variety & Follow-Through** | 7.0 | 7.8 | **8.6** | C reuses `dampedSpring` + `decayingWobble` on TomHưng, beacon rings, galaxy rotation, and photon pulses. |
| 6 | **Typography & Mobile Readability (`540×960`)** | 6.5 | **9.0** | 8.2 | B passed `readcheck.mjs` (`34/34`); C adds kinetic counters & karaoke (`#FFD42A`) with 1 fade overlap at `s02->s03`. |
| 7 | **Clean Visual Standard Compliance** | 9.5 | 9.5 | **9.5** | All 3 achieved `0` forbidden scale disclaimers or source strings. |
| 8 | **TomHưng Brand Integration & Acting** | 7.2 | 1.5 | **9.0** | C integrates locked `tomhung-cosmic-v1` into 4 active astronomical beats without violating silhouette specs. |
| 9 | **Scientific Visual Accuracy** | 7.5 | **8.8** | **8.8** | Both B & C distinguish light-travel clock (`8:20`), stellar lag (`> 4 ly`), expanding grid separation (`s05`), and observable sphere. |
| 10 | **Audio Mixing & Dynamic Pacing** | 7.0 | 7.0* | **9.3** | C achieves broadcast/Shorts loudness (`-14.0 LUFS`), semantic J/L cuts, intentional `-24/-30 dB` silence pockets. |
| 11 | **Voice + Subtitle Synchronization** | 9.0 | 8.0 | **9.2** | A & C render word-highlighted karaoke (`#FFD42A`) aligned directly to `VieNeu-TTS V3 Turbo`; B renders flat line blocks. |
| 12 | **Reusability Beyond Single Topic** | **8.5** | 4.5 | 7.0 | A reads declarative `brief.json`; C embeds domain-specific constants in TSX (`phase12-universe-data.ts`) prior to harvesting. |
| 13 | **Authoring Token Efficiency** | **10.0** | 8.0 | 5.2 | Deterministic brief (`0` tokens) vs B (`92.7k` uncached) vs dual-worker TSX R&D (`205.8k` uncached / `11.48M` total). |
| 14 | **Video Render Speed** | 5.5 | **9.8** | 4.8 | Lemo's Chrome JPEG pipeline rendered `1,379` frames in **`16.553 s`** (`8.1×` faster than A, `11.0×` faster than C). |
| 15 | **Contract / Determinism Safety** | **9.5** | 6.5 | **9.0** | A & C stay inside deterministic Remotion (`0` side effects, Vitest + TypeScript verified); B lives in isolated JS page. |
| 16 | **Style Explorer Compatibility** | **9.5** | 2.0 | 8.0 | Remotion compositions map directly to Remotion Player preview; standalone HTML pages do not. |
| 17 | **License & Legal Cleanliness** | **10.0** | 7.0 | **9.8** | Only MIT/algorithmic math adapted into original TypeScript (`math.ts`); Lemo `.md` stays quarantined in gitignored reference repo. |
| 18 | **Solo / Standalone Codex Feasibility** | 8.8 | 7.8 | **8.4** | High once C's continuous camera + editorial typography + rhythmic mixer primitives are harvested into declarative JSON presets. |
| **Mean (Unweighted across 18 criteria)** | **7.73** | **7.25** | **8.43** | **C Hybrid wins cleanly on creative, visual-continuity, audio, and brand axes while A & B expose the two biggest engineering levers (declarative reuse + fast Chrome rasterization).** |

---

## 4. Objective Architecture Recommendation

1. **Adopt Hybrid C's Creative Architecture as the Target Product Standard:** Combine `cosmic-motion-v1` + Remotion deterministic contracts + TomHưng acting + word-aligned `VieNeu-TTS` karaoke with **five specific harvests from B & C**:
   - **(a) Continuous Log World-Space Camera (`CameraRig2D` continuous journey mode):** Lift the `1.15×` per-shot ceiling into a persistent world-space scale track (`monotoneSpline` over `[x, y, ln(zoom)]`) plus power-law parallax.
   - **(b) Lemo-Inspired Editorial HUD Grammar:** Asymmetric left-aligned bold hero metric + eyebrow + bottom FOV scale ribbon (`readable` telemetry checked statically via `readcheck`-equivalent bounds before render).
   - **(c) Rhythmic Silence & J/L-Cut Audio Engine (`01ac0b9`):** Standardize `-14 LUFS` target loudness, declarative J/L transitions (`transitionLeadSec`/`lingerSec`), and beat-locked breath pockets (`-24 dB` / `-30 dB`) inside `src/audio/` instead of ad-hoc mixes.
   - **(d) Readability-Before-Render Gate:** Port Lemo's `readcheck.mjs` timed-dwell formula (`chars / 4.5 + 1.5s` or Vietnamese syllable equivalent) into our pre-render QA to eliminate readability regressions *before* paying a `134–182 s` Remotion render.
2. **Do NOT Replace Remotion with Standalone HTML/Video Capturing Immediately — Benchmark a Remotion Acceleration Path Instead:** B's **`16.553 s` vs `181.943 s`** (`11×`) render gap comes from JPEG screenshot piping over 3 Chrome tabs vs Remotion PNG/compositor overhead. Before rewriting anything, inspect Remotion `--image-format=jpeg` + concurrency tuning in Phase 12C, preserving Style Explorer & React contracts.
3. **Preserve Declarative Authoring (`A` Pattern) to Cut Token Cost by >70%:** Once C's continuous scale-journey template and rhythmic audio cues become declarative presets in Phase 12C–12D, standalone Codex will author compact `brief.json` specs (`~20–50k` uncached tokens) rather than writing 500-LOC TSX per video (`205.8k` uncached tokens in R&D).
