# Creative Direction Bible (`cosmic-motion-v1` + `tomhung-cosmic-v1`)

**Scope:** Governs visual storytelling, art direction, cognitive clarity, and recurring host presence across 9:16 vertical Shorts and 16:9 landscape explainers.  
**Status:** Active Studio Standard (`2026-12-10`).

---

## 1. Anti-PowerPoint Doctrine

Static infographics place a headline at the top, a centered circular icon in the middle, and captions at the bottom, repeated across every shot. **This is prohibited as a default pattern.**

Every visual beat must answer four creative questions before rendering:
1. **Hero Object:** What is the single primary visual subject of this beat?
2. **Focal Target:** Exact world or screen coordinate / object ID the viewer's eye should land on first.
3. **Visual Metaphor & Reveal:** How does motion *show* the scientific mechanism (e.g., marble held by TomHưng morphing/pulling back into cosmic scale, tidal pull stretching a sphere, rotating landmark staying locked toward Earth) instead of just printing text?
4. **Visual Payoff:** What concrete visual state change rewards the viewer at the end of the beat?

---

## 2. Core Design Pillars (Synthesized from Pixar, 12 Principles & Mayer)

### 2.1 Visual Hierarchy & Eye Trace
- **1 Primary Focus Rule:** One hero object occupies the sharpest contrast and primary motion curve. Supporting labels sit in subordinate hierarchy (`callout` weight, quiet stroke, clean leader line).
- **Eye Trace Continuity:** Where the hero sits or points at beat $N$ exit is where beat $N+1$ opens or hands focus (via match-cut, `portal-reveal`, camera focus-handoff, or TomHưng's pointing limb).
- **Negative Space:** Leave breathing room around text and silhouettes (`>= 20%` calm backdrop) so diacritics and numerals read at mobile arm's length.

### 2.2 Figure-Ground Separation & Lighting/Color Scripting
- Contrast hero objects against nebula haze using rim lighting, soft outer halos, or high-value foreground outlines (`#101219` ink border on `#FFFFFF` TomHưng + `#45D7EF` cyan glow shadow).
- **Contextual Color Moods** (declared via `colorMood`):
  - `light`: Bright solar/photon gold (`#FFD42A`, `#FFB703`) over deep cobalt — energetic, illuminated discovery.
  - `darkness`: Desaturated slate/indigo shadow (`#0B1224`, `#1D2B4A`) — eclipse, vanishing sunlight, abyssal ocean.
  - `temperature`: Cool arctic cyan (`#38BDF8`) vs magma amber/coral (`#FB7185`, `#F97316`) — greenhouse heat, sea-ice insulation.
  - `danger`: High-contrast amber/coral rim (`#FB7185`, `#FF4D6D`) — tidal forces, event horizon.
  - `mystery`: Deep violet-teal haze (`#6366F1`, `#2DD4BF`) — hook questions, paradoxes, unknown phenomena.
  - `discovery`: Luminous cyan-mint clarity (`#45D7EF`, `#34D399`) — scale reveals, mechanism payoff, takeaway.

### 2.3 Spatial & Temporal Contiguity (Mayer)
- Place scientific labels beside the feature they name (`world-anchored` with `leaderLine`) rather than stacking top titles over bottom charts.
- Trigger reveal animations and TomHưng gesture arrivals within `<= 300ms` (`±9` frames) of the corresponding `emphasisWord` in aligned VO.
- Never force viewers to read long sentences on screen while narration speaks different words; screen cues give short anchors (`"8 phút 20 giây"`, `"109× đường kính"`, `"Khóa thủy triều"`), narration carries the causal explanation.

---

## 3. Shape Language & Host Integration
- **TomHưng (`tomhung-cosmic-v1`)** embodies playful curiosity: soft asymmetric `#FFFFFF` curve + crisp `#101219` ink + minimalist `T` + radiant two-peak gold crown (`#FFD42A`).
- TomHưng is a **scene actor**, not a corner sticker: he enters from the cosmos, inspects probes/planets, holds scaled props (Earth marble), points the camera toward evidence, reacts visibly when light vanishes or scale dwarfs him, and clears center stage whenever an immersive full-screen simulation needs 100% of the canvas.


---

## 4. Clean Visual Standard & 3-Level Typography Hierarchy (Phase 11A Permanent Rule)

> **User Rule:** "Video TomHưng phải có hình ảnh sạch, chuyên nghiệp. Không hiển thị nguồn tham khảo, chú thích kỹ thuật hoặc debug text trực tiếp trên video theo mặc định. Nguồn khoa học được lưu trong metadata và publishing package."

- **Default Visibility Policy (`contracts/visibility.ts`):**
  - `showSourceAttribution: false`
  - `showTechnicalAnnotations: false`
  - `showDebugOverlay: false`
  - `showSubtitles: true`
  - `showScientificLabels: true`
  - `showEducationalCallouts: true`
  - `showScaleDisclaimerWhenRequired: false`
- **Exceptions:** Attribution required by asset license (`licenseAttributionRequired: true`) must still comply or select an attribution-free commercial asset. Style Explorer & QA views may enable `sourceAttribution`, `technicalAnnotations`, `debugOverlay`, or `scaleDisclaimer` toggles during engineering inspection.
- **Typography Hierarchy:**
  1. **Level 1 — Primary:** Hook question, core data-value/metric, and key educational discovery callout.
  2. **Level 2 — Supporting:** Essential planet/diagram names and measurement units. Clarify non-1:1 scale naturally in narration or visual design instead of stamping default on-screen `"Sơ đồ không theo tỉ lệ"` text.
  3. **Level 3 — Subtitle:** Forced-aligned spoken captions inside mobile-safe margins.
- **Keep Sources Off-Frame:** Route all scientific agency credits (`NASA`, `ESA`, `NOAA`, `NSIDC`, `LIGO`) to `source-ledger.json`, `claim-ledger.json`, `publish-package/description.txt`, and `publish-package/source-credits.md`.
