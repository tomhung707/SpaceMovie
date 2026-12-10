---
name: composition
description: Frame 9:16 vertical and 16:9 landscape science scenes natively across 8 reusable composition families while respecting mobile Shorts UI safe zones.
---
# Composition Skill

- **Purpose:** Compose balanced, legible, aspect-native frames across 9:16 (`1080×1920`) and 16:9 (`1920×1080`) using the 8 composition families.
- **Input / Output:** Input: beat role & aspect ratio -> Output: `compositionFamily` + preset slot positions via `src/visual/motion-engine/compositions.ts`.
- **Workflow:** Select matching family (`character-led-opening`, `side-by-side-comparison`, `extreme-scale-comparison`, `journey-follow-path`, `scientific-cutaway`, `fullscreen-science-viz`, `character-reaction-closeup`, `cause-effect-transformation`) -> validate clearance against caption band (`y >= 1420`) and Shorts right rail (`x >= 920`).
- **Decision Rules:** Never use the exact same `compositionFamily` 3 beats in a row; never horizontally squash/stretch 16:9 templates into 9:16. Enforce Clean Visual separation so Level 1 headline/data, Level 2 scientific labels, Level 3 subtitles, and TomHưng never compete visually or look like slide decks with bottom source badges.
- **Good / Bad Examples:** Good: vertical stack comparison for `9:16`, horizontal columns for `16:9`. Bad: placing small text beside giant planet near right margin at `x = 960, y = 1280`.
- **Quality Checklist:** Zero safe-zone encroachment; hero occupies clear focal weight (`~30–80%` width depending on scale); zero character-vs-data overlap.
- **References:** `docs/VISUAL_COMPOSITION_BIBLE.md`, `src/visual/motion-engine/compositions.ts`.
- **Production Integration:** Composition presets exposed in Style Explorer and audited in Level 2 & Level 5 QA.
