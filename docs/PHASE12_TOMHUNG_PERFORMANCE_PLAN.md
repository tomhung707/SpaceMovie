# Phase 12 — TomHưng Brand Performance & Acting Architecture Plan

- **Locked Candidate Character:** `tomhung-cosmic-v1` (preserving user-approved silhouette until explicit `HUMAN_CREATIVE_APPROVED`)
- **Non-Negotiable Identity Invariants (`memory/brand-memory.json`):**
  - Rounded asymmetric `#FFFFFF` body silhouette with crisp `#101219` charcoal outline.
  - Minimalist hand-drawn black `'T'` emblem strictly on `front` and `three-quarter` views (hidden on `back` / clean `side` silhouette).
  - Tilted two-peak gold crown (`#FFD42A`) with gradient highlight.
  - Compact black-sleeved limbs + floating cyan aura/drop shadow.
  - **Forbidden mutations:** Zero eyes, pupils, eyebrows, mouth, teeth, or hair.

---

## 1. Shift From "Corner Sticker" to Active Cosmic Explorer
In Phase 11C Baseline A, TomHưng sits primarily at `(240, 1020)` beside centered infographic diagrams (`hostBesidePlanetRatio` borderline high). In Phase 12B Version C (`Phase12UniverseJourney.tsx`), TomHưng demonstrates the alternative: **motion-coupled exploration** where TomHưng enters the world frame, flies alongside the traveling photon beam (`5.50–13.83s`), inspects Proxima Centauri (`13.83–22.03s`), reacts with scale shock to the Milky Way (`22.03–28.50s`), steps offscreen when an unencumbered coordinate grid explains cosmic expansion (`28.50–37.93s`), and rides at the outer rim of the `93 tỷ năm ánh sáng` horizon pointing into unknown space (`37.93–45.97s`).

---

## 2. Eighteen Canonical Performance States (`tomhung-cosmic-v1`)

| # | State ID | Primary Rig Signal (Zero Facial Features) | Crown & Secondary Follow-Through | Narrative / Physical Trigger |
|---|---|---|---|---|
| 1 | `idle` | Subtle zero-G sinusoidal hover + tiny tilt (`±2°`) | Gentle crown lag (`phase - 0.35s`) | Calm narration hold without abrupt freeze. |
| 2 | `explain` | Alternating open palm rhythm + leaning slightly toward focal point | Rhythmic tiny crown pulse synced to speech emphasis | Teaching key concept directly to viewer. |
| 3 | `point` | Analytical 2-bone arm IK aiming directly at target `worldToScreen` object | Body rotates slightly (`three-quarter`), crown leans forward | Directing eye gaze onto a star, equation, or orbit ring. |
| 4 | `look` | Whole torso turns toward target (`facing` shift + tilt) | Crown tilts along sight vector | Inspecting distant phenomenon or incoming light pulse. |
| 5 | `think` | One hand tucked under silhouette chin zone, slight slow tilt (`-7°`) | Crown dips slowly before idea pop | Setup question / paradox contemplation. |
| 6 | `discover` | Quick upward chest lift + extended arm toward reveal | Crown bright flash / peak pop (`+0.08` squash recovery) | *"Aha!"* turn or evidence reveal. |
| 7 | `surprise` | Brief stretch (`scaleY 1.12, scaleX 0.90`) + wide open arms | Sharp crown bounce (`wobble` decaying over `0.45s`) | Counterintuitive scale reveal (`100.000 ly`, horizon). |
| 8 | `react` | Recoil backward away from sudden burst/explosion (`-dx` offset) | Trailing crown tilt + brief cyan aura pulse | Impact of photon arrival, supernova, or gravity wave. |
| 9 | `walk` | Pendulum leg stride along ground/horizon arc (planted heel check) | Vertical 2x-frequency hop transferred to crown bob | Walking on planet surface, ruler, or scale bar. |
| 10 | `float` | Relaxed zero-G limb drift, slow rotational pitch | Buoyant delayed crown rotation | Interstellar drift or orbital weightlessness. |
| 11 | `fly` | Body pitched forward `18°–26°`, arms swept back/forward, thruster trail | Crown sweeps slightly backward against velocity vector | Racing alongside photon beam or diving between scales. |
| 12 | `jump` | Deep crouch anticipation (`scaleY 0.86`) -> airborne launch stretch | Crown delays upward then peaks at apex | Escaping gravity or celebratory mid-beat hop. |
| 13 | `land` | Compression squash (`scaleY 0.88`, `scaleX 1.11`) + spring settle | Crown wobbles `12 Hz` decaying smoothly (`damping 7`) | Touching down on Proxima planetoid or horizon rim. |
| 14 | `follow-object` | Position tracks moving entity + offset `(ox, oy)` via world transform | Facing auto-updates toward velocity vector | Riding beside Earth tangent, comet tail, or light ray. |
| 15 | `interact` | Hand IK locks onto prop (`telescope`, `magnifying-glass`, `ruler`, `notebook`) | Prop tilt coupled to forearm angle (`no wrist float`) | Measuring planet diameter or peeking into magnifier. |
| 16 | `anticipation` | Wind-up compression in opposite direction (`6–10` frames prior to burst) | Crown compresses slightly backward before snap | Telegraphs major teleport, zoom dive, or pointer launch. |
| 17 | `recovery` | Damped overshoot settle back into composed stance | Second smaller crown rebound | Keeps energetic actions feeling weighty, never robotic. |
| 18 | `enter-exit` | Curve-path entrance from frame side OR purposeful shrink/step-offscreen | Aura trail cleanly clears before full diagram reveal | Clears center stage whenever complex physics charts need 100% pixels. |

---

## 3. Expressiveness & Safe Staging Rules Without Face Features
1. **Silhouette First:** Convey curiosity (`tilt + lean`), shock (`stretch + wide arms + crown hop`), doubt (`head angle + tucked hand`), and pride (`brand-signature crown-bounce`) exclusively via **silhouette line of action, limb IK, squash-and-stretch, and gold crown dynamics** — never invent eyes or mouth.
2. **Prop Coupling:** When TomHưng holds a `telescope`, `ruler`, or `planet-marble`, lock the prop handle to `worldHandPos` with zero detached gap.
3. **Clearance & Offscreen Rule:** Never require TomHưng on 100% of frames. Step offscreen (`enter-exit`) whenever full-screen comparison grids, cutaway layers, or dense numeric charts need maximal clarity (`y < 1380` clear of captions, `x < 920` clear of Shorts UI rail).
