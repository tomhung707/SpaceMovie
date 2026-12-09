# Local audio pipeline

Run from the repo root in PowerShell. Use Python 3.12 and FFmpeg on `PATH`.

```powershell
py -3.12 -m venv .venv-audio
$python = '.\.venv-audio\Scripts\python.exe'
& $python -m pip install torch==2.8.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cpu
& $python -m pip install -r scripts/audio/requirements.txt
```

If the launcher cannot see an installed Python 3.12, run its `python.exe -m venv .venv-audio` directly. For RTX CUDA use `https://download.pytorch.org/whl/cu128` in the PyTorch install command. If CPU wheels are already installed, uninstall `torch` and `torchaudio` from `.venv-audio` before installing the CUDA build. ONNX uses the CPU even with CUDA PyTorch installed. The first run downloads public model weights. After warming the model cache, set `HF_HUB_OFFLINE=1` for offline inference.

Set `timingSource` to `aligned-vo` in the brief and provide spoken Vietnamese `dialogueText` for every shot. Omit `voiceId` to use Hải Đăng or register the exact preset ID. Use spoken-out numbers and abbreviations in dialogue so the speech model and aligner receive the same transcript.

```powershell
node scripts/audio/manifest.ts projects/my-short/brief.json onnx faster-base
node src/compiler/compile-cli.ts projects/my-short/brief.json
node scripts/audio/mix.ts projects/my-short/timeline.json out/my-short.wav
node scripts/audio/loudness.ts out/my-short.wav
```

The manifest is written beside the brief after every shot has a validated alignment. WAVs are published under gitignored `public/audio/vo/` using their content hashes so an older manifest can still play. Cache entries use normalized NFC dialogue and model settings for TTS, and WAV bytes, dialogue and aligner version for alignment. Audio duration comes from WAV samples and rounds up to milliseconds. Karaoke follows Vietnamese orthographic syllables as returned by the aligner, preserving accents and punctuation. A lexical word or name spanning several syllables can therefore highlight one syllable at a time. A zero-length, missing or out-of-range span fails generation.

The timeline compiler looks up contact types by SFX asset ID. `walk` emits `footstep` and `celebrate` emits `success`. The original WAVs are in `public/sfx/`. The offline mixer consumes the compiler's global frame positions and trims cues to timeline spans. An optional third argument selects registered BGM, looped at 20% gain before ducking. SFX and BGM share the timeline's attack, hold and release against VO. Loudness QA targets −16 LUFS ±1 and caps true peak at −1 dBTP. The WAV master is published only if it passes. Check loudness again after final video encoding.

For the Remotion preview, pass `--props` a JSON object containing the compiled timeline under its `timeline` key. The render log should report the frame count from that timeline. To preview the mastered audio, mux the WAV into the rendered video and run `scripts/audio/loudness.ts` on the resulting MP4.

See [BENCHMARK.md](../../scripts/audio/BENCHMARK.md) for hardware, commands and measured results.

## Phase 6B sound library

Use `libraryGroup` and `tags` in [audio.registry.json](../../assets/audio.registry.json) to discover a sound, then use its ID in the brief. Motion contacts select a surface from `audioCues.surface`. Use `audioCues.ambience` for registered beds and `audioCues.cinematicSfx` for timed props or fantasy cues. The latter takes `id` and a shot-local `frame`, with optional `pan`, `distance` and `volume`.

The cinematic CLI reads `variantIds` and `reverbPreset` from the registry. Presets for one-shots are `dry`, `wood-room`, `stone-hall` and `forest`. An explicitly prepared compiled timeline can override one cue via `spatial.environment` values such as `reverb:dry`. Use the asset-level preset for normal brief authoring.

To materialize the Phase 6B WAVs on a new checkout, use Python with NumPy and SciPy, plus FFmpeg on `PATH`. The registry contains the source URLs and byte hashes for the nine source OGG files. Place them under `out/phase6b/sources/` or pass a local source directory using `--source-dir`.

```powershell
$registry = Get-Content assets/audio.registry.json -Raw -Encoding UTF8 | ConvertFrom-Json
New-Item -ItemType Directory -Force out/phase6b/sources | Out-Null
foreach ($sound in ($registry.sfx | Where-Object sourceFile)) {
    curl.exe -fLsS --retry 2 -o "out/phase6b/sources/$($sound.sourceFile)" $sound.sourceDownloadUrl
    if ($LASTEXITCODE -ne 0) { throw "Download failed for $($sound.id)" }
}
python scripts/audio/sound_library.py build
python scripts/audio/sound_library.py audit
node scripts/audio/benchmark-sound-library.ts
```

The build verifies source SHA-256, writes the new sounds to ignored `public/audio/phase6b/`, and checks for identical decoded PCM across the catalogue before publishing staged files. New registry durations round up from the measured sample count. The audit saves per-asset format, size, credit and PCM hashes to `out/phase6b/library-audit.json`. The cinematic mixer reports missing optional takes and continues with the available family members. An explicit cue for a new sound requires its WAV. The [sound-design skill](skills/sound-design/SKILL.md) records the authoring workflow.
