# Character Bible — TomHưng (`tomhung-cosmic-v1`)

**Character ID:** `tomhung-cosmic-v1`  
**Display Name:** TomHưng  
**Role:** Science Narrator / Cosmic Host  
**Registry Entry:** `assets/visual.registry.json` (`renderer: 'svg-motion'`, `version: '1.0.0'`, `license: 'ORIGINAL-INTERNAL'`)  
**Status:** **`candidate`** (**NOT LOCKED** — pending Human Review Gate after Phase 10C inspection; HD-2D `tomhung-v1` remains separately locked & untouched)

---

## 1. Visual Identity & Canonical References

- **Original Concept References:**
  - [tomhung-logo-original.webp](file:///d:/animation-studio/docs/references/tomhung-cosmic/tomhung-logo-original.webp) (`Tomhung.webp` brand mark)
  - [tomhung-cosmic-design-sheet.jpg](file:///d:/animation-studio/docs/references/tomhung-cosmic/tomhung-cosmic-design-sheet.jpg) (`TomHưng • COSMIC HOST` sheet)

### Mandatory Invariants (Hard Gate Enforced by QA)
1. **Body Shape:** Asymmetric rounded soft white silhouette (`#FFFFFF`) framed in a crisp ink outline (`#101219`, stroke width ~`3.8` in SVG art units).
2. **Minimalist `T` Emblem:** Bold black capital `T` (`#101219`, stroke width `4.3`) centered on front & three-quarter faces (`view.emblem: 0` front, `±15` three-quarter, `null` on side/back).
   - **Prohibited:** NEVER add eyes, mouth, eyebrows, hair, or morph the `T` into facial expressions. Back view shows a clean white back (`data-tomhung-t-emblem="hidden"`).
3. **Golden Crown:** Two-peak pointed crown (`#FFD42A` radial/linear shaded gold with curved concave center dip) perched slightly tilted to the right atop the head (`crown.pivot: { x: 9, y: -49 }`, bounds `x: -77..80`, `y: -145..-28`), driven by damped secondary-motion spring lag (`crown.rotation`, `crown.lift`).
4. **Limbs & Grounding:** Small flexible dark-lined arms (`upper: 34`, `lower: 30` in `tomhung-rig.ts`) ending in white mitten hands (`finger` extension when pointing), small rounded white feet, and a soft cyan floating shadow (`#45D7EF`) beneath the body.

---

## 2. Official Palette

| Role | Hex | Usage |
|---|---|---|
| **Primary Body** | `#FFFFFF` | Rounded blob torso, mitten hands, small feet |
| **Brand Ink** | `#101219` | Outer contour line, minimalist `T` emblem, limb outline, prop stroke |
| **Royal Crown Gold** | `#FFD42A` (highlights `#FFF2A2`, shade `#FFB71C`/`#E39A08`) | Two-peak crown, golden sparks, shock accents, pointer/ruler trim |
| **Scientific FX Cyan** | `#45D7EF` | Floating ground shadow glow, `?` badge, holographic orbit, lens accent |

---

## 3. Supported Facings, Emotions & FX

- **5 Camera Facings (`TomHungFacingSchema`):** `front`, `three-quarter-left`, `three-quarter-right`, `side`, `back`.
- **8 Emotions & Supporting FX:**
  - `neutral` (`none`)
  - `curious` / `thinking` -> floating cyan `?` (`question`)
  - `proud` / `excited` -> twinkling gold/cyan diamond sparks (`sparks`)
  - `surprised` / `worried` -> gold lightning sparks + cyan bounce waves (`shock`)
  - `explaining` -> orbital miniature hologram (`orbit-holo`)

---

## 4. Articulated Procedural Rig & Motion Library (`src/visual/motion-engine/tomhung-rig.ts`)

- **Kinematics:** Deterministic frame-by-frame pose evaluator `evaluateTomHungPose()` with analytical 2-bone arm IK solver (`solveTomHungArmIk`), FK/IK blending toward `gestureTargetObjectId` or `gestureTargetPoint`, volume-preserving squash & stretch (capped safely within `[-0.2, 0.2]`), anticipation, arcs, and overlapping crown follow-through.
- **Tier 1 Motions (Mandatory):**
  `idle-float`, `idle-breathe`, `talk-gesture`, `present`, `look-at`, `point-left`, `point-right`, `point-up`, `curious`, `think`, `surprise`, `hold-object`, `release-object`, `fly`, `enter`, `exit`, `brand-signature`.
- **Tier 2 Motions (Optional / Extended):**
  `walk`, `run`, `jump`, `laugh`, `zero-gravity`, `push`, `pull`, `dodge`.
- **Three Short Brand Signature Options (`0.80s–1.25s`, NEVER pre-hook bumpers):**
  1. `fly-wave` (`0.95s`) — TomHưng flies in along an arc and waves happily.
  2. `crown-bounce` (`0.80s`) — Playful bounce with twinkling sparks and crown follow-through.
  3. `portal-reveal` (`1.25s`) — Cyan/gold portal rings open beneath TomHưng to introduce the topic.
- **Held Props & True-Scale Companions:**
  - Props (`TOMHUNG_PROP_KINDS`): `prop-pointer`, `prop-magnifying-glass`, `prop-ruler`, `prop-telescope`, `prop-notebook`, `marble`, `earth`.
  - Scale convention when TomHưng stands beside scientific models: if TomHưng is explicitly styled as human-height or toy-host scale, the scene's `human-silhouette` (`humanHeightMeters: 1.7`) provides the unambiguous adult-height scale anchor.

---

## 5. Personality & Acting Guidelines

- **Character:** Curious, bright, friendly, gently playful explorer who translates intimidating astrophysics into clear, physical demonstrations.
- **Staging Rule:** TomHưng is NEVER a passive corner sticker. He enters the scene world, holds the Earth marble, points accurately at focal targets (`data-tomhung-gesture-error-px` measured in QA), hands focus cleanly to giant cosmic visuals, exits (`exit`) during obstructed macro diagrams, and returns to deliver the payoff.
