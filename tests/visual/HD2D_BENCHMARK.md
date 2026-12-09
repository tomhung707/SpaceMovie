# Phase 4 Gate A visual benchmark

Measured on December 9, 2026, on Windows with Node 22.23.4, Chrome 158.0.8127.108, an Intel Core i5-12400F (12 logical CPUs), 32 GB RAM and an NVIDIA GeForce RTX 3060 Ti (driver 617.42, 8192 MiB). Chrome reported hardware ANGLE over Direct3D 11.

## Render and measurements

```powershell
node tests/visual/render-hd2d-benchmark.mjs
node tests/visual/render-hd2d-benchmark.mjs out/hd2d-final-stills --stills-only
```

The comparison uses the shared `Film` composition, a 960 × 540 H.264 preview at 30 fps, the preview quality profile and two render workers. The 378-frame canary runs for 12.60 seconds. Forest, village and inn run for 96 frames each. The prop insert runs for 90 frames. FFprobe confirmed the resolution, frame rate and frame counts across all ten clips. Bundling took 4.18 s and is excluded from the per-clip wall times. The script saves videos, keyframes and JSON metrics under `out/hd2d-benchmark/`. FFmpeg on PATH decodes the PNGs into raw RGBA for hashing. `REMOTION_CHROME_EXECUTABLE`, `HD2D_GL` and `HD2D_FFMPEG` can select other local binaries or a Chrome GL backend.

| Backend | Clip | Wall (s) | Render fps | CPU peak (% of one core) | Tree RAM peak (MiB) | GPU peak (%) | Device VRAM peak (MiB) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| WebGL | Canary | 28.83 | 13.11 | 298.00 | 1442.86 | 32 | 1649 |
| WebGL | Forest fog walk | 8.76 | 10.96 | 110.24 | 1070.70 | 32 | 1624 |
| WebGL | Night village lantern walk | 8.44 | 11.37 | 126.73 | 1024.38 | 35 | 1654 |
| WebGL | Open door into inn | 8.40 | 11.43 | 106.15 | 997.64 | 28 | 1647 |
| WebGL | Close-up prop interaction | 7.89 | 11.41 | 111.42 | 1045.61 | 31 | 1629 |
| Canvas | Canary | 29.22 | 12.94 | 339.95 | 1411.74 | 35 | 1781 |
| Canvas | Forest fog walk | 8.42 | 11.40 | 276.45 | 1174.72 | 30 | 1697 |
| Canvas | Night village lantern walk | 9.71 | 9.89 | 185.41 | 1189.79 | 33 | 1661 |
| Canvas | Open door into inn | 8.37 | 11.47 | 130.08 | 1087.22 | 31 | 1627 |
| Canvas | Close-up prop interaction | 7.39 | 12.18 | 95.66 | 1033.34 | 30 | 1612 |

CPU uses sampled process-tree CPU deltas from Windows CIM for processes present in successive samples. Short-lived processes can be undercounted. RAM is summed working set and can count shared pages more than once. NVIDIA utilization and VRAM are device-wide snapshots from `nvidia-smi`, including desktop and browser activity. The 1.5-second sample interval can miss short peaks.

## Determinism and inspection

Two separate render calls produced the same decoded RGBA SHA-256 for frame 45 within each backend. Frame 74 produced different pixels in both backends. The final stills-only run reproduced both frame 45 preview hashes.

| Backend | Frame 45 decoded RGBA SHA-256 |
| --- | --- |
| WebGL | `3d1eebf4c6b3978b5152666a74e8a4968572dc4d7965620e5acf9fec52a01675` |
| Canvas | `64c65d139c9a8869a365bd18555d8ea54d7fa476e59c86ab53810abca61f6859` |

Inspected the decoded canary contact sheets and shot keyframes for both backends, including the lantern, the gatekeeper passing through the opening door and the hand contacting and lifting the key. Canvas uses flatter shading and approximate depth sorting and shadows. WebGL completed all five clips with zero captured WebGL errors or context-loss messages and logged 25 Three.js Clock deprecation warnings from the rendering dependency. Canvas completed with zero captured browser warnings. The Explorer was exercised in desktop Chrome and at 390 px width. Disabling WebGL context creation in Chrome exposed the Canvas recovery control and the scene rendered after switching.

Rendered and inspected one 1920 × 1080 final-profile still per backend at frame 52. Full final-profile clip performance, cross-device pixel hashes, long-running context stability and Gate B artistic approval remain unverified.

The clips were silent on this branch. The visual preview retains contact markers when the local audio registry lacks an ID. A read-only compile against the audio registry at `main` (`d4d1c02eed92c15d6896c4858c850b799748e54d`) resolved all eight canary Foley cues. Its generic footstep, four surface footsteps, cloth, door, pickup and placement entries still need `hd2d-sprite-v1` in `compatibleRigs` for the audio registry test.

## Verification

| Command | Result |
| --- | --- |
| `npm.cmd run typecheck` | Exit 0 |
| `node --test tests/visual/*.test.ts` | 9 passed |
| `npm.cmd run explorer:build` | Exit 0, with Vite bundle-size and dependency annotation warnings |
| `npm.cmd run render:preview` | Exit 0, all 360 frames encoded. The MP4 was byte-identical to a fresh render from the starting commit, SHA-256 `aa5eefc970c0c635c5b5e7def4833f82dd03985c7ff9dbdab00e89a020a41d91`. |
| `npm.cmd test` | 36 passed, 1 failed in the audio registry test for contact coverage and rig compatibility |
