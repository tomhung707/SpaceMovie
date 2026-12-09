# HD-2D Original Style Bible (`cinematic-pixel-v1`)

> **Originality & License Notice:** Authored from first-principles HD-2D diorama design guidelines and our project's internal visual & audio benchmarks (`Phase 4–5`). No third-party characters, spritesheets, tilesets, plots, or CC BY-NC documentation were copied.

## 1. Visual Pillars
- **Low-Res Pixel Integrity Inside 3D Depth:** Pixel art sprites, animated foliage, and modular props render with crisp `THREE.NearestFilter` (mipmaps disabled, edge-pinned alpha cutout) placed inside shaded 3D miniature dioramas.
- **Tactile Scale & Framing:** High 3/4 miniature viewpoint (`cameraFovDeg: ~38`, varied `cameraPitchDeg: 18–30` per framing preset) paired with subtle top/bottom edge softening (`tiltShift`) and `ACESFilmicToneMapping` + controlled bloom so lanterns glow softly without blooming out faces.
- **Warm/Cool Contrast & Curfew Grammar:** Moonlight and storm shadows (`#0E1420`, `#1B263B`, `#33415C`) establish nighttime tension while oil lanterns, hearths, and relic embers (`#F4A261`, `#FFD166`, `#E76F51`) anchor focal drama. In `ancient-village` curfew scenes (`night`/`moonlight` without `reawakening`/`warm_lantern`), cottage shutters remain **dark** while handheld lanterns cast localized warm point lights on cobblestone puddles; only the final reveal turns village windows amber.
- **Controlled Ground Mist:** Fog planes hug the floor layer rather than bisecting character torsos horizontally, preserving sprite readability and contact shadow weight.

## 2. Character & Silhouette Grammar (Phase 5 `64x96` Standard)
- **Canonical Sprite Grid:** `64x96` px sprite sheets (`v2.0.0`, selected over `48x64` in Phase 5 A/B benchmark — `+6%` keyframe overhead for markedly sharper facial eyes/brows, cloak hems, hoods, braids, and two-tone pixel shading).
- **Integrated Articulation & Anchors:** Pixelated arms connect at shoulder joints and articulate cleanly toward prop interaction targets (`lantern`, `signpost`, `wooden-door`, `book`, `chest`) instead of floating voxel bars; planted-foot kinematics maintain zero foot-sliding drift.
- **Modular Variants:** Bottom-center pivot `(0.5, 1.0)` across 4 original archetypes (`traveler`, `villager`, `gatekeeper`, `mysterious`) with palette swaps and attachments (`hood`, `hat`, `scarf`, `lantern`).

## 3. Environment, Props & Insert Shots
- **Modular Dioramas:** Distinct silhouettes and multi-tone procedural pixel textures (`roof-slate`, `roof-clay`, `timber`, `cobble`, `wood`, `stone-brick`, `foliage`, `parchment`, `warning`, `key-face`) across `ancient-village` (varied house footprints + stone well), `forest` (multi-tier canopies + mossy boulders), `inn` (stone hearth, patterned carpet, wall shelves), and `ancient-ruins`.
- **Insert Framing for Narrative Clues:** Key props (`signpost` prohibition icon, opened `book` rune spread, opened `chest` revealing golden `key`) use tight `insert` or `ots` framing so plot beats read visually without relying solely on narration.

## 4. Camera & Pacing Rules
- Prefer composed framing (`wide`, `medium`, `close-up`, `insert`, `tracking`, `push`, `pull`, `reveal`, `ots`) motivated by story beats rather than continuous artificial zoom.
- Insert deliberate spoken pauses (`speech-settings.json` `pauseAfterMs`) and unhurried silent breathing shots (`s01`, `s07`) so foley, footsteps, and lantern light register cleanly.

## 5. Audio Pacing & Soundscape (`v2.0.0`)
- **Voice Casting:** Measured narrator baseline (`narrator-vi-cinematic` `0.90x`), responsive `traveler` (`0.98x`), cautious `gatekeeper` (`0.91x`), and steady `villager` (`1.00x`).
- **Seamless Beds & Dynamic Score:** Stereo ambient beds (`46–52s`, `0 LSB` wrap jump) and 3-act folklore scores (`mystery-intro`, `lantern-tension`, `revelation-outro`) duck smoothly under dialogue and contact-locked Foley.

## 6. Subtitles & Safe Area (16:9)
- Default `captionMode: 'cinematic'`: no Shorts progress bar or top banner; `<= 2` semantic lines centered inside the landscape safe zone (`bottom: 62px`, `left/right: 180px`) over a subtle dark scrim band below character feet.
