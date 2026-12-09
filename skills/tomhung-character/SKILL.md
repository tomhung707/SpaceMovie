---
name: tomhung-character
description: Enforce locked visual design (`tomhung-v1`), signature gear, expressions, prop anchors, and separate voice identity (`voice-tomhung`) across all TomHưng episodes.
---

# TomHưng Character Lock Skill

1. **Fixed IDs & Never Mutate Across Episodes:**
   - Visual character ID: `tomhung-v1` (archetype `traveler`, 64x96 nearest-neighbor pixel sprite, ref `docs/references/tomhung-concept.jpg`, Bible `docs/CHARACTER_BIBLE_TOMHUNG.md`).
   - Dialogue voice ID: `voice-tomhung` (profile `src/audio/tts/tomhung-voice-profile.json`). NEVER swap TomHưng onto `narrator-vi-cinematic`, another character preset, or change his outfit/hair/palette mid-series.
2. **Core Visual Invariants:**
   - Messy dark brown hair, teal cloak (`#254A54`) with gold geometric border trim & back diamond, golden fringed scarf (`#D79D3B`), oatmeal shirt, dark trousers, brown laced boots, brown crossbody satchel, brass **T-motif** compass charm, brass oil lantern.
   - Use `variant.hood: "down"` indoors / normal investigation and `variant.hood: "up"` for storm/rain, stealth, or wind gusts.
3. **Interaction & Acting:**
   - Pair emotional beats with specific `tomhung-v1` expressions (`happy`, `sad`, `scared`, `surprised`, `suspicious`, `determined`) and `voice-tomhung` emotion presets (`normal`, `worried`, `surprised`, `determined`, `relieved`).
   - Use `insert` / `close-up` shots when inspecting `compass` (brass T-motif), `lantern`, `book`, `key`, or `wooden-door`.
