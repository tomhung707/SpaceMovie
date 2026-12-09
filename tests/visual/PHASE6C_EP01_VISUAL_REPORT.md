# Episode 01 visual audit

The Phase 6C audit used the checked-in film, storyboard and clue-payoff map. It sampled the production `Cinematic16x9` composition at 960×540 with the preview profile, Chrome and ANGLE. The storyboard compiles to 44 shots and 9,434 frames at 30 fps. All 44 shots had manual durations and the compiled timeline contained zero VO spans.

## Chapter findings

| Chapter | Stills inspected | Findings |
| --- | --- | --- |
| 1 | `s01–s11` | The hood-up silhouette and hand-held lantern read against the storm and blue curfew lighting. The porch facade ties the door into the set. The opening insert shows the brass **T** and a jittering needle. In `s03`, the lantern stays in the opposite hand during three knuckle contacts. The cut from `s08` to `s09` takes the hood down as authored. |
| 2 | `s12–s23` | The ledger's wet ink and half-**T** wax seal are visible in `s14–s15`. The lantern moves off the page and the compass settles beside the ledger in the following insert. The cloaked figure carries the wick in `s17` and leaves it on the barrel amid the rain in `s18`. The hood goes back up at `s23`. |
| 3 | `s24–s35` | The ruins keep a cool ambient base with local lantern light. In `s32` the compass and key are in separate hands. The key stays at the front lock in `s33`, and the authored chest is already open in both shots. The reveal uses the robe and hood at the start of `s34`, then switches to Anh Thư during the head dip. TomHưng stands clear of her silhouette and to the side of the chest in `s34–s35`. |
| 4 | `s36–s44` | The cut to the inn lowers TomHưng's hood at `s36`. The warm reconciliation and memorial lantern give way to daylight. The `s42` insert shows three **T** marks on the open route map, with the compass and north pointer over the right page. The pull-back in `s44` restores the wider forest framing. |

The six requested framings follow the film. Exterior village shutters stay dark during the night and storm shots, with localized light at the porch and in the lantern pools. The darkest still is the closed-chest exchange in `s31` (mean luma 27.6/255). The barrel and chest confirmation are also deliberately low-key (near 31/255). Their pale wick and brass clues stand out at 960×540. The overhead ledger insert is near 62/255 and the daylight route map is near 72/255. These are whole-frame measurements using weighted RGB luma, with the percentage of pixels below 32/255 recorded per shot in `metrics.json`.

## Contact and acting checks

- The frame audit compared 24,327 adjacent planted-foot pairs across the episode. Maximum world-space drift was approximately `1.78e-15` units. The contact tests also check the door, lantern, ledger, wick, compass and key at their authored or rendered contact beats, with `1e-9` world-unit tolerance.
- The preview renders use deterministic head nods, mouth openings and held-prop breathing in the spoken idle and talk beats. Narration and listeners do not drive mouth movement. The preview cadence is procedural when word timing is unavailable.
- The existing Phase 5 sprite digest regression and the locked TomHưng palette, silhouette and anchor tests passed. Rerenders of the Phase 6A walk (frame 15) and compass insert (frame 282) matched the decoded pixels of their existing baseline PNGs. Eight Episode 01 stills were rerendered in reverse order and matched their decoded RGBA hashes. The browser log contained only the known `THREE.Clock` deprecation.

## Reproduction and limits

- `node tests/visual/render-ep01-audit.mjs` writes 44 shot stills, three additional contact and reveal stills, four chapter sheets, `ep01-audit-sheet.png` and `metrics.json` to the Git-ignored `out/tomhung-ep01-last-guest/visual-check/` folder. It requires Chrome and FFmpeg and uses ANGLE by default.
- `npm.cmd test` runs the frame, registry and contact regressions. Setting `EP01_WEBGL=1` includes the full browser render and decoded-pixel comparison. `npm.cmd run typecheck` and `npm.cmd run explorer:build` also run from the worktree root.
- The visual review used keyframes and chapter sheets. Full playback, physical-device brightness, final-profile 1080p output, and layered-fallback renders are outside the verification performed here. The storyboard supplied no real Episode 01 VO or timed captions, so spoken mouth movement, knock sound synchronization and subtitle placement with live dialogue await audio integration.
