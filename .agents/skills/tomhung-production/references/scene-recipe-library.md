# Scene Recipe Library (`cosmic-motion-1.5.0`)

Declarative `motionScene.recipeId` templates allow briefs to describe scientific staging concisely while compiler/runtime expands defaults (`materializeMotionShot`), with explicit authored fields overriding recipe defaults cleanly.

## 1. Cross-Topic Validation Gate (`>= 2` Distinct Cosmic Topics)

| Recipe ID | Topics Verified (`>= 2` = `validated`) | Promotion Status | Primary Purpose |
| :--- | :--- | :--- | :--- |
| `scientific-scale-journey` | `universe-regression`, `moon-same-face`, `phase12e-universe-recovery` | **validated** | Establish extreme scale/libration comparisons with scale cues |
| `light-travel-comparison` | `universe-regression`, `moon-same-face`, `phase12e-universe-recovery` | **validated** | Straight `beamStyle: "ray"` photon propagation & timed/lit boundary comparison |
| `planet-orbit-explanation` | `moon-same-face`, `phase12e-moon-saturn-canary` | **validated** | Orbit rings + Earth/Moon tidal-lock near/far markers & rotation arcs |
| `object-size-comparison` | `saturn-float`, `phase12e-universe-recovery` | **validated** | Macro cosmic bodies / glass `horizon-sphere` volume contrast |
| `time-evolution` | `saturn-float`, `phase12e-moon-saturn-canary` | **validated** | Proportional `bars[]` comparison or quantitative parameter trend |
| `hypothetical-scenario` | `saturn-float`, `phase12e-moon-saturn-canary` | **validated** | Thought-experiment containment (e.g., `water-tank` conceptual pill) |
| `planetary-cross-section` | `saturn-float` | `candidate` | Dual `density-cutaway` hemispheres for interior structure |
| `scientific-cause-effect` | `universe-regression`, `phase12e-universe-recovery` | **validated** | Spacetime distortion / mechanism cause-effect pairing |
| `force-vector-explanation` | *(Phase 12C reel/tests only)* | `candidate` | Gravity/orbital force vector decomposition |
| `before-after-transform` | *(Phase 12C reel/tests only)* | `candidate` | Split or wipe transformation comparison |
| `mechanism-demonstration` | *(Phase 12C reel/tests only)* | `candidate` | Stepwise mechanism spotlight |
| `myth-vs-fact` | *(Phase 12C reel/tests only)* | `candidate` | Split-panel misconception debunking |

## 2. Authoring Rules Learned in Phase 12C–12E
1. **Always add continuous celestial `motionLayers`:** Every celestial body (`earth`, `moon`, `sun`, `saturn`, `clock-dial`) requires explicit `motionLayers` (`earth-axial-spin`, `solar-corona-pulse`, `glow-breathing`, `gentle-float`) to avoid `FAULT_STATIC_MAIN_SUBJECT`.
2. **Dark Deep-Space Theme & Macro Composition:** Set `motionTheme: { backgroundTop: "#050A13", backgroundBottom: "#12283A", edgeShadeOpacity: 0.85, nebulaOpacity: 0.22 }`, bleed macro hero planets (`baseRadius >= 360` or `horizon-sphere` glass bubble), and use `beamStyle: "ray"` for sharp photon propagation.
3. **Data Charts, Moon Mechanics & Viewport Clamping:** Pass `metadata.bars` + `metadata.chartUnit` on `diagram-graph` for category bars; set `showNearFarMarkers: true` + `showSelfRotationArc: true` on tidal-lock `moon`; pass `safeViewportMarginPx: 96` on corner `clock-dial` / inset cues.
4. **Use `editorial-metric` & Z-Order `optical-inset`:** Prefer `editorial-metric` over `rolling-counter` for mixed-scale counters, and list `optical-inset` *before* target objects inside `objects[]`.
5. **Rhythmic Audio & Visual Continuity:** Enable `rhythmicAudio` (`shorts-14lufs`, `minVoHeadroomDb: 14`, `ambienceGain: 0.016`, `scoreGain: 0.038`), keep `breathPockets` and negative `J-cut` SFX on *distinct* shot boundaries, and keep `showSourceAttribution: false` / `showScaleDisclaimerWhenRequired: false`.
