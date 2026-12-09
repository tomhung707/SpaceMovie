# HD-2D Original Style Bible (`cinematic-pixel-v1`)

> **Originality & License Notice:** Authored from first-principles HD-2D diorama design guidelines and our project's internal visual benchmarks. No third-party characters, spritesheets, tilesets, plots, or CC BY-NC documentation were copied.

## 1. Visual Pillars
- **Low-Res Pixel Integrity Inside 3D Depth:** Pixel art sprites and modular props render with crisp `THREE.NearestFilter` (mipmaps disabled) placed inside shaded 3D miniature dioramas.
- **Tactile Scale & Framing:** High 3/4 miniature viewpoint (`cameraFovDeg: ~38`, `cameraPitchDeg: ~24`) combined with controlled depth fog and subtle top/bottom edge softening (`tiltShift`).
- **Warm/Cool Contrast Grammar:** Moonlight, storm indigo, and deep slate shadows (`#0E1420`, `#1B263B`, `#33415C`) balanced against amber oil lantern, hearth candlelight, and ember highlights (`#F4A261`, `#FFD166`, `#E76F51`).

## 2. Character & Silhouette Grammar
- Shared modular pixel sprite spec: bottom-center pivot `(0.5, 1.0)`, world bounds consistent across archetypes (`traveler`, `villager`, `gatekeeper`, `mysterious`), palette swaps + modular attachments (cloak, hood, hat, carried lantern) preserving instant silhouette recognition in dark scenes.

## 3. Camera & Pacing Rules
- Prefer composed framing (`wide`, `medium`, `close-up`, `insert`, `tracking`, `reveal`, `ots`) motivated by narrative beats rather than continuous artificial zoom.
- Silent shots hold atmosphere and allow foley, footsteps, and lantern shadow play to breathe between spoken lines.

## 4. Subtitles & Safe Area (16:9)
- Default `captionMode: 'cinematic'`: no Shorts progress bar or top title banner; <= 2 lines semantic chunking centered cleanly in the bottom safe band (`bottom: 62px`, `left/right: 180px`) with subtle translucent backing so dark scenes remain legible without blocking sprites.
