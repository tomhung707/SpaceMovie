# Cinematic Motion & Camera Direction Bible

**Scope:** Governs `CameraRig2D`, motion curves, continuous transitions, and character animation principles for `cosmic-motion-v1`.

---

## 1. Motivated Camera Grammar

Camera motion exists solely to direct viewer attention, establish scale, reveal causality, or execute a continuous transition. **Unmotivated constant push/zoom oscillation across a beat is forbidden.**

### Required Metadata per Camera Move
Every `CameraKeyframe` / creative beat declares:
- **Shot / Move Type:** `establishing`, `medium`, `close-up`, `extreme-close-up`, `push-in`, `pull-out-reveal`, `pan`, `tracking`, `follow-target`, `focus-handoff`, `scale-handoff`, `match-cut`, `object-driven-transition`, `parallax`, or `intentional-static-hold`.
- **Narrative Purpose:** Why is the camera moving *or holding* now?
- **Focal Target (`targetObjectId` / world point):** Subject centered or rule-of-thirds framed.
- **Motion Curve:** `monotone` (smooth overshoot-free scale/pan), `log-zoom` (perceptually uniform exponential zoom across big scale jumps like marble -> Sun), `spring` (energetic snap arrival with damped settle), `ease-in-out` (deliberate cinematic drift).
- **Arrival Frame & Hold:** Camera settles on key scientific readouts with enough static/gentle hold for reading and physics comprehension.

### Intentional Static Hold (`intentionalHoldReason`)
- Pacing QA MUST NOT penalize stillness if `intentionalHoldReason` documents why the frame holds (e.g., `"Hold 1.2s so viewer absorbs 1.74m Sun vs 1.70m human height silhouette scale payoff"`).
- Conversely, an unexplained hold (`>= 2.0s` after narration finishes or zero motion/info gain) is flagged in Level 5 Pacing QA.

### Physical Integrity Guardrails
- **Do not falsify speed or scale via misleading camera easing:** In photon propagation (`8:20`), either keep camera framed on the Sun–Earth axis or clearly distinguish *camera tracking the wavefront* from photon velocity `c`.
- **Arrival overshoot bound:** Zoom velocity must settle near zero before dense metric/callout reading windows.

---

## 2. Continuous Transition Principles

Prefer continuous visual handoffs over arbitrary hard cuts or bland crossfades:
- **`match-cut`:** Preserve `persistObjectIds` position/scale seamlessly across scene boundary (e.g., Earth marble in TomHưng's hand matches cosmic Earth's entry radius).
- **`scale-handoff` / `camera-zoom`:** Log-space continuous zoom links micro to macro (`1,6 cm` marble -> `1,74 m` Sun, or Earth surface -> solar system orbit).
- **`iris-portal`:** Circular portal centered on `portalObjectId` opens directly into the next physical scale (corona, ocean abyss, lunar core).
- **`morph` & `layer-occlusion`:** Wipe or morph compatible shapes while preserving spatial continuity.

---

## 3. Application of the 12 Principles of Animation
1. **Squash & Stretch:** Volume-preserving (`sx * sy = 1`), capped `<= 0.16` for soft impacts/bounces — never stretch TomHưng's `#101219` `T` emblem into distortion.
2. **Anticipation:** Before `fly`, `point`, or `jump`, apply subtle counter-dip (`4–8` frames) so limbs telegraph intent.
3. **Follow-Through & Overlapping Action:** TomHưng's golden crown lags body tilt/vertical velocity by ~`2–4` frames using damped spring oscillation (`omega ~ 14`, `damping ~ 6`); white mitten hands trail forearm rotation slightly.
4. **Arcs:** Pointing and presenting gestures trace curved spline paths, never robotic linear telescoping.
5. **Slow-In / Slow-Out & Timing:** Quick snappy reactions (`0.25–0.4s`), calm explanatory holds (`0.8–2.0s`).
6. **Appeal & Solid Drawing:** 5 facing views preserve true silhouette asymmetry and crown perspective without planar flattening.
