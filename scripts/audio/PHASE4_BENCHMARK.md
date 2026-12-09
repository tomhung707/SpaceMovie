# Phase 4 Gate A audio benchmark

Windows, Intel Core i5-12400F, RTX 3060 Ti, Node 22.23.4, Python 3.12.10, VieNeu 3.8.7 V3 Turbo at revision `b5daee790bf7f94da74232259b4d8388dd2b80a7`, Stable-ts 2.19.1 and FFmpeg `84779ade26`. Speech experiments used the existing local model caches with `HF_HUB_OFFLINE=1`.

## Persistent ONNX speech

```powershell
$env:HF_HUB_OFFLINE = '1'
node scripts/audio/benchmark-persistent.ts onnx 2
```

The benchmark bypasses the artifact cache. Each run synthesizes five different lines twice, alternating the legacy voice and the four production voices. Cold timing includes process creation, model loading, synthesis and WAV I/O for every shot. Persistent timing includes one process startup and model load, the same requests, WAV reads for hashing, and shutdown.

| Run | Ten cold requests | Ten persistent requests | Speedup | Cold median | Warm median | Identical cold and warm WAVs |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Initial | 49,078 ms | 16,233 ms | 3.02× | 4,722.5 ms | 1,175 ms | 10/10 |
| Final | 60,123 ms | 18,557 ms | 3.24× | 5,940.5 ms | 1,388 ms | 10/10 |

The final cold per-request times in ms were `6026, 7461, 5263, 5329, 6055, 5172, 7301, 5909, 5610, 5972`. The persistent times were `5479, 2414, 1443, 1264, 1483, 912, 1767, 1126, 1059, 1388`. The first request is excluded from the warm median. Both passes completed with zero request failures and matching hashes within each mode. Hải Đăng also matched the earlier Gate 2 fixture byte for byte.

| Registry voice | Bundled preset | Benchmark WAV |
| --- | --- | ---: |
| Hải Đăng | Hải Đăng | 1,360 ms |
| narrator-vi-cinematic | Thiện Minh | 3,436 ms |
| voice-traveler | Ngọc Huyền | 1,711 ms |
| voice-gatekeeper | Quang Sơn | 1,929 ms |
| voice-villager | Thùy Dung | 2,235 ms |

Multi-shot ONNX manifests start one persistent worker lazily on the first synthesis miss and close it after the manifest. Single-shot ONNX and CUDA keep the per-request worker. Stable-ts remains per-request. This benchmark covers ten requests per mode per pass. CUDA persistence, long-lived worker memory and independent voice-performer rights were outside the measurements.

## Vietnamese forced-alignment accuracy

```powershell
$env:HF_HUB_OFFLINE = '1'
node scripts/audio/benchmark-alignment.ts out/audio-real faster-base
```

The fixture records 39 selected onset or offset anchors marked by visual inspection of spectrograms against the known transcript before running the aligner. It pins the exact WAV bytes by SHA-256. Three samples use the original Gate 2 ONNX lines, which can be regenerated with `scripts/audio/benchmark.py tts onnx` as described in `BENCHMARK.md`. The fourth uses the prior local PCM conversion of Vietnamese FLEURS sample `vi_vn_0001`. The raw recordings stay out of Git. The benchmark bypasses the alignment cache, checks full syllable coverage and compares the adapter's delivered timestamps with the reference marks by syllable index.

| Material | Boundaries | MAE | Median absolute error | Max absolute error |
| --- | ---: | ---: | ---: | ---: |
| Synthetic Vietnamese 1 | 8 | 98.75 ms | 95 ms | 175 ms |
| Synthetic Vietnamese 2 | 12 | 92.08 ms | 95 ms | 185 ms |
| Synthetic Vietnamese 3 | 14 | 96.43 ms | 55 ms | 365 ms |
| Human Vietnamese FLEURS | 5 | 56.00 ms | 40 ms | 135 ms |
| **Overall** | **39** | **90.38 ms** | **75 ms** | **365 ms** |

The largest difference was the onset of `Nguyễn`. The pilot reference has one spectrogram annotation pass. Closely joined syllables are ambiguous, and these figures have no independent listening annotation or corpus-wide accuracy estimate. [FLEURS dataset and attribution](https://huggingface.co/datasets/google/fleurs)

## Original library and loop QC

```powershell
.\.venv-audio\Scripts\python.exe -X utf8 scripts/audio/make_cinematic_assets.py --update-registry
```

NumPy 2.5.5 and SciPy 1.18.1 produced all 22 original stereo 48 kHz PCM16 WAVs. The six beds have zero sample jump at the wrap in each channel. The largest change in slope was one PCM16 least significant bit and the largest absolute RMS change across the adjacent 50 ms windows was 2.067 dB. Each score contains four 12-beat sections with its own chord progression and arrangement.

| Bed | Duration | Wrap jump across both channels | Largest absolute RMS change |
| --- | ---: | ---: | ---: |
| night-village-ambience | 24.0 s | 0 LSB | 0.865 dB |
| forest-wind-ambience | 26.0 s | 0 LSB | 0.733 dB |
| inn-hearth-ambience | 24.0 s | 0 LSB | 2.067 dB |
| mystery-intro-score | 32.0 s | 0 LSB | 0.478 dB |
| lantern-tension-score | 28.8 s | 0 LSB | 1.148 dB |
| revelation-outro-score | 36.0 s | 0 LSB | 0.798 dB |

## End-to-end audio canary

```powershell
$env:HF_HUB_OFFLINE = '1'
node scripts/audio/manifest.ts .cache/phase4-audio-canary/brief.json onnx faster-base .cache/phase4-audio-canary/settings.json
node src/compiler/compile-cli.ts .cache/phase4-audio-canary/brief.json
npx.cmd --no-install remotion render src/index.ts Cinematic16x9 .cache/phase4-audio-canary/preview-video.mp4 --props=.cache/phase4-audio-canary/props.json --scale=0.5 --muted --concurrency=4 --log=error '--browser-executable=C:\Program Files\Google\Chrome\Application\chrome.exe'
node scripts/audio/mix-cinematic.ts .cache/phase4-audio-canary/timeline.json .cache/phase4-audio-canary/master.wav --video .cache/phase4-audio-canary/preview-video.mp4 --aac .cache/phase4-audio-canary/preview.mp4 --stems .cache/phase4-audio-canary/stems --subtitles .cache/phase4-audio-canary/captions
node scripts/audio/verify-master-qc.ts .cache/phase4-audio-canary/timeline.json .cache/phase4-audio-canary/master.wav .cache/phase4-audio-canary/preview.mp4 --require-video
```

The local canary emitted four real utterances with 11, 7, 6 and 10 timed captions. The fifth shot is a 75-frame silent hold. The timeline has 405 frames at 30 fps and five SFX cues. A cache replay reproduced the manifest byte for byte in 318 ms. The 960×540 Remotion preview used the existing SVG style. The contact sheet includes frames 12, 49, 141, 215, 278 and 365. The observed captions retained accents and the spelling `Arin`, remained in the landscape caption area, and cleared during the silent hold.

| Stream | Integrated loudness | True peak | Sample peak | Duration |
| --- | ---: | ---: | ---: | ---: |
| PCM24 master | −16.09 LUFS | −1.65 dBTP | −1.649776 dBFS | 13.500 s |
| AAC delivery | −16.09 LUFS | −1.63 dBTP | −1.644129 dBFS | 13.500 s |
| H.264 video | — | — | — | 13.500 s |

PCM and decoded AAC passed the clipping check. AAC and video start and end differences were both 0 ms. A 1.433 s video-end mismatch and a 0 dBFS clipped master were both rejected with exit code 1. A 75-frame fully silent project produced 2.500 s of digital silence and passed separate PCM and AAC QC. A 50-second render with 37 surface contacts and two looping beds passed the bounded FFmpeg input batching path at −16.04 LUFS / −1.65 dBTP for PCM and −16.05 LUFS / −1.61 dBTP for AAC. A/V QC measures stream clocks; visual lip sync and human listening review are outside this verification. The full cinematic visual renderer and 5–15 minute films remain unverified here.

`npm.cmd test` passed 37/37 with zero failures. `npm.cmd run typecheck` exited 0.

## CLI inputs

Keep `voiceId`, `role`, `speakerId` and `silent` in the brief. The optional fourth manifest argument accepts settings keyed by shot ID, for example:

```json
{
  "s02": {
    "speed": 1.08,
    "punctuationPauses": { "commaMs": 220, "sentenceMs": 380 },
    "pauseAfterMs": 140,
    "pronunciationMap": { "Arin": "A Rin" }
  }
}
```

Pauses insert silence between synthesized phrases. `pauseAfterMs` adds an explicit pause at the end. FFmpeg `atempo` changes speed without changing pitch. Alignment runs on the spoken spelling and transfers timing to the written name. Silent shots use their brief duration constraints and omit VO entirely. The optional cinematic stems are pre-duck float WAVs. Use the mastered PCM or AAC for playback. For audio-only delivery, omit `--video` and select an `.m4a` AAC output.
