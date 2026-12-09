# Phase 6A TomHưng voice lock candidate

`voice-tomhung` uses **Xuân Vĩnh**, a bundled Northern Vietnamese male preset labeled natural speech in VieNeu-TTS 3.8.7. The local V3 Turbo ONNX snapshot is `pnnbao-ump/VieNeu-TTS-v3-Turbo@b5daee790bf7f94da74232259b4d8388dd2b80a7`. Lock version `1.0.0` binds the preset and snapshot to `tomhung-v1`. The registry records Apache-2.0 for the model distribution. Commercial clearance for the voice and output was outside this audit.

## Bundled voice audit

Audited 25 bundled presets. Five Northern male presets labeled natural speech were synthesized with the same line and tempo for comparison. Thiện Minh (calm narrator) and Quang Sơn (Central gatekeeper) were the references. Female presets, including Ngọc Huyền and Thùy Dung, were outside the character brief.

| Bundled candidate | Speaker-embedding cosine with Thiện Minh | Speaker-embedding cosine with Quang Sơn |
| --- | ---: | ---: |
| **Xuân Vĩnh** | **0.096** | **0.299** |
| Hải Đăng | 0.297 | 0.414 |
| Adam bựa | 0.440 | 0.475 |
| Phạm Tuyên | 0.319 | 0.576 |
| Quốc Tuấn | 0.467 | 0.538 |

Xuân Vĩnh had the lowest cosine similarity to both reference speakers among the five candidates. In an unprompted faster-whisper check, Xuân Vĩnh retained the question and most of the line, with errors on the name and one question word. The locked spelling is `TomHưng`. Synthesis and forced alignment use the Vietnamese phonetic form `Tôm Hưng`, and caption restoration combines both aligned syllables into the original spelling.

## Measured samples

```powershell
$env:HF_HUB_OFFLINE = '1'
node scripts/audio/generate-tomhung-samples.ts
npm.cmd run typecheck
npm.cmd test
```

The generator writes the six mono 48 kHz PCM16 WAVs and `samples-manifest.json` to `out/tomhung-v1/voice-samples/`. All six use “TomHưng đây. Khoan, ai vừa mở cửa?” The emotion profiles use tempo, punctuation pauses, and a final pause to shape delivery. The comparison uses the registered narrator's delivery. Loudness values are measured on the unmastered WAVs.

| WAV | Delivery | Duration (ms) | LUFS | dBTP | Cold synthesis / alignment (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| `tomhung-normal.wav` | Conversational inquiry | 2,890 | −20.63 | −6.16 | 7,295 / 4,952 |
| `tomhung-worried.wav` | Slower and hesitant | 3,541 | −20.76 | −6.23 | 1,661 / 4,383 |
| `tomhung-surprised.wav` | Quicker with short pauses | 2,601 | −20.76 | −6.16 | 1,689 / 4,493 |
| `tomhung-determined.wav` | Steady and firm | 3,001 | −20.55 | −6.16 | 1,796 / 4,502 |
| `tomhung-relieved.wav` | More relaxed with a longer final rest | 3,328 | −20.96 | −6.16 | 2,075 / 4,792 |
| `narrator-comparison.wav` | Thiện Minh narration | 3,355 | −21.13 | −2.41 | 1,811 / 4,446 |

All six samples missed both result caches on the first complete run. The first synthesis includes ONNX initialization. The repeat hit both caches for every sample, with 3–10 ms per synthesis lookup and 2–3 ms per alignment lookup. WAV SHA-256 values and caption arrays matched across the two runs.

The WAV check found zero clipped PCM samples. In all five character deliveries, measured silence at the sentence break, comma and end matched the configured pause to within 0.2 ms. The normal/narrator waveform preview showed distinct phrase spacing. Stable-ts 2.19.1 with faster-whisper-base generated seven non-overlapping captions per sample, all within the associated WAV. Each caption sequence reproduced the written line after trimming alignment whitespace. Mean token confidences ranged from 0.259 to 0.478, and the shortest token spanned 20 ms. Human review remains open for spoken name pronunciation, perceived age, emotion, audible separation, and the accuracy of individual word boundaries. This audio-only check used a waveform preview. Cinematic previews and keyframes were outside the scope of this run.

`npm.cmd run typecheck` exited 0. `npm.cmd test` passed 48/48. Git ignores the generated WAVs, sample manifest, and cache records.
