---
name: hd-2d
description: Original HD-2D Pixel Art diorama rendering and long-form storytelling guidelines for Animation Studio (cinematic-pixel-v1).
---

# HD-2D Original Skill (`cinematic-pixel-v1`)

1. **Renderer & Determinism:** Render pixel sprites inside 3D miniature dioramas via `@remotion/three` + `@react-three/fiber` (or `hd2d-25d` fallback). Every motion, light flicker, fog drift, and sprite frame MUST be a pure function of `(localFrame, durationFrames, fps, seed)`.
2. **Texture Fidelity:** Always configure pixel-art canvas/atlas textures with `NearestFilter` and `generateMipmaps = false` so sprite edges stay crisp without muddy bilinear blur.
3. **Interaction Anchors:** Bind `pick-up`, `carry`, `open-door`, and `place-object` motions directly to prop anchors; emit matching `extractMotionContacts` contact events for surface footsteps and prop foley.
4. **Originality:** Only use verified internal/permissive registered assets. Never import IP, assets, or CC BY-NC documents from external study references.
