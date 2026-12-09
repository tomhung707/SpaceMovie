# Phase 7 · Episode 01 V2 audio

The V2 brief has 29 shots and 22 spoken utterances. Offline VieNeu-TTS V3 Turbo and stable-ts with faster-whisper base produced and aligned the Vietnamese VO using the four locked presets. The first V2 pass had 0/22 synthesis hits and 0/22 alignment hits. Both delivery builds reused 22/22 syntheses and 22/22 alignments (100% for each cache). The cached Episode 01 manifest pass took 1.249 s.

## Smart editing

The source WAVs total 156,044 ms. Word-aligned source windows removed 8,364 ms (8.364 s) of leading and trailing silence, leaving 147,680 ms of VO source audio. No unexplained gap over 1.5 s was measured in the 22 aligned utterances. Alignment flagged 107 low-confidence tokens and three short tokens, and the caption stabilizer grouped 87 fallback phrases.

The compiled episode runs 4,918 frames at 30 fps (163.933 s). Four authored J-cuts and three authored L-cuts retain their frame offsets. The audio build resolved shot durations from real VO before calling the shared compiler.

| Shots | Frames before → after | Reason |
| --- | --- | --- |
| `s07`, `s11`, `s29` | 66 → 99, 75 → 130, 75 → 121 | Fit the carried speech and the authored exit hold in the intended receiving shots. |
| `s12`, `s22`, `s23` | 260 → 279, 320 → 354, 320 → 359 | The recordings exceeded the pre-production visual caps. The audio build extended the shots before compiling captions to avoid truncated captions and unplanned dialogue overlap. |

FFmpeg trimmed the original VO sources at 48 kHz sample boundaries. The final episode has zero overlapping adjacent VO spans. In the overlap regression test, both voices remained present and the outgoing tail played to its last sample. Each standalone subtitle file has 66 nonoverlapping cues built from global caption frames. The regression test also checked staggered subtitles for overlapping voices.

## Master QC

The six-stem mix used 105 SFX cues, including 58 Phase 6B takes, and a frame-driven ducking envelope. All six used ambience and score loops passed seam QC. The rendered score stem had no audible samples across the authored breaks in `s03` and `s20`. The Episode 01 PCM master and radio-play WAV have identical SHA-256 hashes.

| Output | Integrated loudness | True peak | Duration mismatch |
| --- | ---: | ---: | ---: |
| Stereo 48 kHz PCM24 WAV | −16.00 LUFS | −1.65 dBTP | 0 ms |
| Stereo 48 kHz AAC M4A | −16.01 LUFS | −1.60 dBTP | 0 ms |

PCM had zero clipped samples. The masters, stems, SRT/VTT, and radio play WAV, M4A and timestamped Vietnamese transcript are in the ignored `out/tomhung-ep01-last-guest/` directory.

## Commands and limits

```powershell
$env:HF_HUB_OFFLINE = '1'
node scripts/audio/manifest.ts projects/tomhung-ep01-last-guest/brief.json onnx faster-base projects/tomhung-ep01-last-guest/speech-settings.json --out-manifest=out/tomhung-ep01-last-guest/vo.manifest.json
node scripts/audio/ep01.ts
node scripts/audio/radio-play.ts
$assetRoot = 'out/tomhung-ep01-last-guest/validation/public'
node scripts/audio/ep01.ts "--public-dir=$assetRoot"
node scripts/audio/radio-play.ts "--public-dir=$assetRoot"
npm.cmd run typecheck
node --test tests/audio/*.test.ts
npm.cmd test
```

The manifest and typecheck commands exited 0. Both default build commands hit Windows `EPERM` on the worktree's Phase 6B rain ambience. Both builds and their master QC passed with the existing audited copies in `validation/public`. The direct audio tests passed 29/30 and the direct full suite passed 75/83, with seven failures and one skip. The ignored test snapshot with the audited WAVs passed all 30 audio tests. The full suite there passed 76/83, with six failures and one skip. Those six failures are in the existing Episode 01 visual tests, which expect the earlier 44-shot cut and refer to shots absent from V2. The optional WebGL test skipped under its default flag.

Rendered 960×540 previews around the `s03` → `s04` J-cut and the `s06` → `s07` L-cut in `out/tomhung-ep01-last-guest/phase7-previews/`. FFprobe measured 48 video frames and matching 1.600 s video and audio durations in both files. The eight inspected keyframes showed captions inside the landscape safe area. The L-cut splits the rendered caption “Đêm ấy” at the picture cut. Standalone subtitle export groups unambiguous carried speech across that boundary. The transcript has 22 speaker entries, four flashback boundary markers and 61 chronologically ordered entries.

Perceptual pronunciation and alignment, blind listening review, full-episode visual playback and commercial clearance for generated VO remain unverified.
