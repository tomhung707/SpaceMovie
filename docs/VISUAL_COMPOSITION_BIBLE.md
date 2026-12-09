# Visual Composition Bible (9:16 Vertical & 16:9 Landscape)

**Scope:** Defines 8 reusable composition families and safe-zone constraints so scenes compose natively per aspect ratio without mechanical stretching or repetitive slide templates.

---

## 1. Platform Safe Zones (Non-Negotiable Hard Bounds)

### 1.1 Vertical 9:16 (`1080×1920`, Shorts)
- **Top Clearance (`y < 170px` / `9%`):** Reserved free of critical text for status bar / Shorts search chrome.
- **Primary Visual Stage (`x: 80..920`, `y: 190..1360`):**
  - Note right margin (`x: 920..1080`, bottom `y: 950..1600`) must stay clear of critical callouts because mobile Shorts UI places Like/Comment/Share buttons on the right rail!
- **Karaoke Captions & Progress Rail (`y >= 1420`..`1920`):** Strictly reserved for `@remotion/captions` karaoke pages and progress bar. Zero scene text cues (`title`, `callout`, `metric`) allowed at `y > 1390`.

### 1.2 Landscape 16:9 (`1920×1080`)
- **Outer Margin:** Minimum `115px` horizontal (`6%`), `84px` vertical (`7.8%`).
- **Bottom Subtitle Band (`y >= 885`):** Clear of lower callouts; keep visual centers between `y: 160..840`.

---

## 2. The Eight Reusable Composition Families

Every shot/beat specifies `compositionFamily` (`CompositionFamilySchema`). Presets map cleanly across both `9:16` and `16:9` via `src/visual/motion-engine/compositions.ts`:

| Family ID | Purpose | 9:16 Framing (Normalized 0..1) | 16:9 Framing (Normalized 0..1) | When to Use |
|---|---|---|---|---|
| `character-led-opening` | Hook & question setup with TomHưng front/3-4 stage | Host centered-low `(0.44, 0.56)` gesturing up-right to hero object `(0.62, 0.34)` | Host left third `(0.30, 0.54)` gesturing across to hero right `(0.68, 0.45)` | 0–3s hook, opening question, brand reveal |
| `side-by-side-comparison` | Direct dual comparison (light vs dark, near vs far, Venus vs Mercury) | **Stacked upper/lower split** `(0.50, 0.33)` vs `(0.50, 0.57)` — never cramped horizontal tiny circles! | **Left/right dual columns** `(0.29, 0.48)` vs `(0.71, 0.48)` | Two-state or two-body contrast |
| `extreme-scale-comparison` | Conveying vast size ratios (Earth marble vs 1.74 m Sun + human reference) | Tiny hero near foreground host `(0.28, 0.62)` opening to towering curved giant occupying `65–85%` upper canvas `(0.58, 0.36)` | Host + marble left `(0.20, 0.68)`, giant sphere filling right `65%` `(0.64, 0.50)` | Scale reveals, true-scale demonstrations |
| `journey-follow-path` | Following photons, spacecraft, or orbits across distance | Diagonal S/vertical descent `(0.24, 0.25) -> (0.76, 0.62)` with camera tracking mover | Horizontal sweep `(0.15, 0.46) -> (0.85, 0.46)` | Light travel (`8:20`), tangent escape, orbital flight |
| `scientific-cutaway` | Cross-section layers (planetary crust/ocean/core, greenhouse atmosphere) | Centered layered cross-section `(0.50, 0.46)` at `0.62×` width with right/left stacked leader labels | Offset cross-section `(0.38, 0.48)` with clean right annotation column `(0.72, 0.32..0.68)` | Internal Earth ocean/ice, atmospheric trapping |
| `fullscreen-science-viz` | Unobstructed macro physical model (gravity well, hydrothermal vents, tidal locking orbit) | Hero system fills `70–80%` width `(0.50, 0.47)`; TomHưng exits or observes from non-occluding periphery | Wide panoramic field `(0.50, 0.48)` across center 80% | Complex multi-body orbital or physics visualization |
| `character-reaction-closeup` | Emotional punctuation & audience surrogate reaction | Tight host framing `(0.48, 0.48)` at enlarged scale (`1.5–1.8×`), minimal background clutter | Tight rule-of-thirds host `(0.38, 0.50)` reacting toward right focal cue | Paradox realization, surprise beat, punchline |
| `cause-effect-transformation` | Continuous A -> B state change (lit -> eclipse, locked spin, ice insulation) | Split-before/after morph or sequential vertical pivot `(0.50, 0.44)` with animated causal arrow/wave | Left cause `(0.32, 0.48)` driving right transformed effect `(0.68, 0.48)` | Causal payoffs, ending synthesis |

---

## 3. Diversity Rule
Consecutive scenes in a 45–60s video MUST vary `compositionFamily` and framing scale: no more than 2 beats in a row may share the same composition family (`P2` creative warning if violated).
