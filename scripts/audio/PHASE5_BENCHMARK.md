# Phase 5 cinematic audio benchmark

Windows, Node 22.23.4, Python 3.12.10, NumPy 2.5.5, SciPy 1.18.1, VieNeu-TTS 3.8.7 V3 Turbo, stable-ts 2.19.1 and FFmpeg `84779ade26`. Audio used the local ONNX and faster-whisper model caches with `HF_HUB_OFFLINE=1`. The pilot was built from its checked-in brief in a scratch checkout outside the worktree.

## Library and loop QC

```powershell
.\.venv-audio\Scripts\python.exe -X utf8 scripts/audio/make_cinematic_assets.py --update-registry
```

Two runs produced byte-identical SHA-256 hashes for all 22 generated WAVs. The 16 existing generated SFX also matched the branch baseline. The six updated loops are version `2.0.0`, stereo PCM16 at 48 kHz, and retain the registered rig compatibility. The unchanged master QC script checked both channels of every registered loop.

| Loop | Seconds | BPM | Wrap jump L / R (LSB) | Largest slope change (LSB) | Largest 50 ms RMS change (dB) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `forest-wind-ambience` | 52 | — | 0 / 0 | 1 | 0.149 |
| `night-village-ambience` | 48 | — | 0 / 0 | 0 | 0.673 |
| `inn-hearth-ambience` | 46 | — | 0 / 0 | 1 | 1.233 |
| `mystery-intro-score` | 45 | 64 | 0 / 0 | 0 | 0.000 |
| `lantern-tension-score` | 40 | 72 | 0 / 0 | 0 | 0.000 |
| `revelation-outro-score` | 45 | 64 | 0 / 0 | 0 | 0.000 |

The ambience side-to-mid RMS ratios were −8.07 dB for forest, −8.87 dB for village and −8.59 dB for hearth. Forest gusts move across the canopy at unequal times. The village has localized cricket clusters and shutter creaks. The hearth has alternating crackle bursts and quieter passages beside low timber resonance. The mystery cue uses a descending flute phrase over open fifths, the lantern cue uses sparse plucks against close dissonances, and the revelation cue opens into sustained major harmony. The three cues have 11, 12 and 12 lead notes respectively over their 40–45 second runs. All three end in a written rest across the loop boundary.

## Real speech and caption verification

```powershell
$env:HF_HUB_OFFLINE = '1'
node scripts/audio/manifest.ts projects/lantern-village-pilot/brief.json onnx faster-base
node src/compiler/compile-cli.ts projects/lantern-village-pilot/brief.json
```

The persistent ONNX manifest run produced 10 utterances and 167 stable-ts caption tokens. Every utterance's token text concatenated to its normalized brief text, including accents and punctuation. A repeat manifest run matched the original SHA-256 in 554 ms. The compiler reported 13 shots, 1,957 frames at 30 fps, 65.23 seconds and 30 SFX cues.

| Preset | Speed | Comma / clause / sentence / ellipsis (ms) | Pilot utterances | Canary WAV / tokens |
| --- | ---: | ---: | ---: | ---: |
| `narrator-vi-cinematic` | 0.90 | 235 / 345 / 475 / 590 | 7 | 5,571 ms / 14 |
| `voice-traveler` | 0.98 | 125 / 220 / 295 / 390 | 1 | 1,873 ms / 7 |
| `voice-gatekeeper` | 0.91 | 195 / 295 / 410 / 550 | 2 | 2,008 ms / 6 |
| `voice-villager` | 1.00 | 140 / 215 / 305 / 405 | 0 | 2,545 ms / 10 |

The four-preset canary used the Phase 4 audio canary brief in `out/voice-canary`. The narrator line was “Trời đã tối, chờ một lát nhé — đèn vẫn sáng… Rồi mới mở cổng.” The only shot override was `{"s02":{"pronunciationMap":{"Arin":"A Rin"}}}`. `node scripts/audio/manifest.ts out/voice-canary/brief.json onnx faster-base out/voice-canary/settings.json` reproduced all four written transcripts exactly, including `Arin`. Zero-valued sample runs in the narrator WAV measured 235.1, 345.1 and 590.1 ms for the comma, dash and ellipsis. The villager's question-to-sentence gap measured 305.1 ms.

## Six-track mix and contact audit

The Foley gain is `0.86 × sqrt(voice ducking gain)`. At the pilot's active VO ratio of `0.25 / 0.65`, the Foley contribution is −5.46 dB from its stem and ambience, score and cinematic SFX are −8.30 dB from their stems. Foley settles to −1.31 dB between lines. The span-based envelope holds through punctuation pauses so the beds stay quiet across a spoken phrase.

The pilot cues six of the eight requested sounds. A scratch copy of the compiled pilot substituted wood and stone for the second and third dirt steps in shot `s12` at frames 1667 and 1691. The motion-contact types and cue durations were updated to match. The audit used the regular mixer and exported all six stems.

```powershell
node scripts/audio/mix-cinematic.ts out/foley-audit.timeline.json out/foley-audit.wav --aac out/foley-audit.m4a --stems out/foley-audit-stems
node scripts/audio/verify-master-qc.ts out/foley-audit.timeline.json out/foley-audit.wav out/foley-audit.m4a
```

The table measures the first cue of each kind in the audit stem, with the sample-interpolated Foley gain applied. Onset is the first sample above 1% of that cue's peak. Crest is peak minus RMS over the cue window.

| Sound | Audit cues | First frame | Onset after contact (ms) | Peak (dBFS) | Crest (dB) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `footstep-dirt` | 10 | 763 | 0.94 | −13.93 | 17.56 |
| `footstep-wood` | 1 | 1667 | 0.96 | −13.93 | 18.92 |
| `footstep-grass` | 6 | 123 | 1.00 | −13.93 | 16.96 |
| `footstep-stone` | 1 | 1691 | 0.73 | −13.93 | 18.20 |
| `wooden-door` | 1 | 1100 | 3.21 | −15.57 | 21.59 |
| `object-pick` | 2 | 684 | 1.27 | −14.77 | 19.76 |
| `object-place` | 1 | 1283 | 1.33 | −15.24 | 20.67 |
| `cloth` | 2 | 365 | 6.25 | −19.78 | 18.37 |

## Mastering and preview

```powershell
node --input-type=module -e "import fs from 'node:fs'; const timeline=JSON.parse(fs.readFileSync('projects/lantern-village-pilot/timeline.json','utf8')); fs.writeFileSync('out/pilot.props.json',JSON.stringify({timeline,qualityProfile:'preview'}));"
npx.cmd --no-install remotion render src/index.ts Cinematic16x9 out/pilot-preview-video.mp4 --props=out/pilot.props.json --scale=0.5 --muted --concurrency=4 --log=error '--browser-executable=C:\Program Files\Google\Chrome\Application\chrome.exe'
node scripts/audio/mix-cinematic.ts projects/lantern-village-pilot/timeline.json out/pilot-master.wav --video out/pilot-preview-video.mp4 --aac out/pilot-preview.mp4 --stems out/pilot-stems --subtitles out/pilot-captions
node scripts/audio/verify-master-qc.ts projects/lantern-village-pilot/timeline.json out/pilot-master.wav out/pilot-preview.mp4 --require-video
npm.cmd run typecheck
npm.cmd test
```

| Export | PCM24 (LUFS / dBTP) | AAC (LUFS / dBTP) | QC |
| --- | ---: | ---: | --- |
| Pilot preview | −16.00 / −1.65 | −16.00 / −1.63 | Pass, no clipping, 0 ms A/V start and end deltas |
| Foley audit | −16.00 / −1.65 | −16.00 / −1.63 | Pass, no clipping |

Both mixes measured −20.05 LUFS and −4.63 dBTP before mastering and passed on attempt 1 with +4.05 dB makeup gain. Independent `verify-master-qc.ts` checks returned `pass: true` for both. The pilot output was 960×540 at 30 fps. PCM, AAC and video each ran 65.233 seconds. The mixer also exported six float WAV stems and SRT and VTT subtitles.

A contact sheet extracted from the muxed preview covered frames 60, 145, 385, 473, 684, 936, 1100, 1283, 1430, 1580, 1760 and 1860. The inspected landscape captions were legible and within the lower safe area. The three sampled silent shots had no on-screen captions. The audition files and keyframes are outside Git. Human listening, continuous lip-sync review, a 1920×1080 final render and long-form loop fatigue remain unverified.

`npm.cmd run typecheck` exited 0. `npm.cmd test` passed 42/42.
