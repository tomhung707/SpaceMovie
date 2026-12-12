# Advanced Cinematic Zoom

The experimental director uses the 14B right/up/ahead basis, the 14C scene graph and 14D projected materials. Every recipe returns a camera pose for one normalized shot frame. Lens values are horizontal focal lengths in pixels on the 540-pixel stage. The reported horizontal field of view is `2 atan(270/f)`. The point of interest may move independently of camera position. Adobe describes this separation in its camera controls. [After Effects camera documentation](https://helpx.adobe.com/after-effects/desktop/work-with-layers/camera-layer/cameras-lights-points-interest.html)

| Technique | Implementation | Observable test |
| --- | --- | --- |
| Dolly | Change observer position along a world path | Foreground and background move differently |
| Optical zoom | Change focal length while holding the eye fixed | Magnification changes and relative depth ratios persist |
| Digital enlargement | Enlarge already rasterized pixels | Excluded from recipe and capability counts |
| Perspective | Each camera-space point projects to `c + f (x/z, −y/z)` | Equal objects at different depths project to different screen sizes |
| Dolly zoom | Vary lens and range with `f/d` held constant | A target plane maintains its size while other depths change |
| Semantic zoom | Follow named detail anchors and introduce surface geometry, local material, or interior layers | A geological feature, embedded system or material becomes readable |

With a three-dimensional subject, the exact dolly-zoom invariant applies to the plane of interest. Relief in front of or behind that plane can shift slightly. The projection distinguishes optical scale from translations that alter perspective. [Adobe dolly zoom](https://www.adobe.com/creativecloud/video/production/cinematography/camera-shots-and-angles/dolly-zoom-shot.html) · [Blender camera manual](https://docs.blender.org/UATEST/manual/en/4.5/render/cameras.html)

Use `mode: "path"`, a camera `recipe`, world-space `target` and optional `stops`. The controls `subjectRadius`, `rangeFactor`, `lensFactor`, `yawBias` and `pitchBias` adjust the starting geometry. The screen center is still set in the director. For a moving target, anchor positions are sampled at every frame. For cross-section work, `semanticLayers` builds smooth registered opacity tracks for the actual interior geometry. `infinite-zoom` is a bounded illustration through explicitly authored levels.

`node --test experiments/phase15/cinematography/camera.test.mjs` checks the entire path at two subject sizes, projected focus, finite vectors, unique sampled trajectories, bounded per-frame movement, exact target-plane scale, real geometry detail for Moon/comet/asteroid and deterministic transition endpoints. `node experiments/phase15/cinematography/reels.mjs <directory>` exports six spec/timeline pairs. The four group tests include every camera recipe. The two shorter showcases emphasize readable comparisons and editing.

A point-of-interest transfer aims the lens. It does not blur an optical focal plane. Opacity-tracked semantic layers are conceptual, including the movement from a galaxy to an illustrative system. The display has a painter’s-order depth model and local near-plane clipping. Large body silhouettes extending outside the frame, meshes overlapping another asset, typography and motion comfort still require inspection of the rendered preview.
