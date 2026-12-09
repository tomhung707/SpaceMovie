# Phase 6A TomHưng visual benchmark

Run from the visual worktree with `node tests/visual/render-tomhung-preview.mjs`. The script validates the silent [18-second brief](tomhung-preview.brief.json), uses the production Remotion composition, and writes into the ignored `out/tomhung-v1/` directory. `--stills-only` runs the review-sheet and repeat-render checks without encoding the clip.

## Render measurements

Windows, Node v22.23.4, Intel i5-12400F, RTX 3060 Ti, Chrome ANGLE D3D11, four render workers.

| Measurement | Result |
| --- | --- |
| Remotion bundle | 5.99 s |
| `tomhung-preview-sheet.png` | 1320 × 590, 0.57 s |
| Three low-resolution review stills | 3.17 s total |
| `tomhung-motion-test-18s.mp4` | H.264, 960 × 540, 30 fps, 540 frames, 18.000 s |
| Render and encode wall time | 54.92 s, 9.83 frames/s |
| `tomhung-motion-keyframes.png` | 960 × 720, 12 frames sampled from the encoded clip |

Compass insert frame 282 rendered twice with identical decoded RGBA SHA-256 `0875ec135b6af04dd485d02203f226cc84bd521c620d0d3727a84d2b4ba91e26`. The encoded MP4 SHA-256 was `ffdf5b58f60d173c7d5d0edea2e968d13026cda0cc22383bfa773e3b693148c0`.

The walk, lantern carry, compass lift, book reach, door, and key shots contributed 527 adjacent planted-foot comparisons. Maximum drift was `5.55e-16` world units, within floating-point precision. Automated tests also cover walk, run, and carry in all six facings and the five prop contacts.

## Visual review and verification

- Inspected the labeled sprite sheet, full-size 960 × 540 walk and compass stills, and the 12-frame contact sheet. The sheet shows both hood states, all six facings and six expressions. The clip changes the hood pose across a cut. The T remains legible on the compass before and after the lift.
- Sampled global frames 15, 42, 107, 144, 200, 256, 285, 335, 402, 419, 473, and 524. These cover the walk, turn, hood-up, lantern carry, compass on the table and in the hand, reading, door swing and crossing, key pickup, and final reaction.
- `npm.cmd test` passed 52 tests. `npm.cmd run typecheck` passed. `npm.cmd run explorer:build` built 220 modules and reported Rollup dependency annotation and bundle size warnings.
- All 16 native pixel samples for the four Phase 5 characters match the pre-change sprite code. Both stickman and flat cartoon matched all three sampled legacy midpoint frames. Each of the three paper-cutout frames matched an existing or fresh Phase 5 render. The original paper-cutout bundle itself produced different RGBA values in repeat Chrome renders of the same walk frame (11,187 changed channels out of 2,073,600).
- The Explorer Chrome smoke check exercised character selection, six distinct facing images, both hood states, six distinct expression images, the compass insert URL, and the WebGL and Canvas renderers at desktop and mobile viewport widths. WebGL renders logged the existing Three.js `THREE.Clock` deprecation.
- `ffmpeg -hide_banner -v error -i out/tomhung-v1/tomhung-motion-test-18s.mp4 -f null NUL` decoded the whole clip cleanly. `git check-ignore` confirmed that all three deliverables match the repository's `out/` rule.

The review sampled the encoded motion with stills. Continuous human playback review, full fallback motion, other GPUs, voice and timing, commercial clearance, and artistic approval remain unverified.
