# Security & License Audit — `JuneYaooo/rea-video`

- **Repository:** `https://github.com/JuneYaooo/rea-video`
- **Audited Commit:** `c02a5b71758c57a59cab84f9803d0121a201591e`
- **License:** **Apache-2.0** (`LICENSE` + `NOTICE` verified). Safe for commercial & internal tooling use with attribution preserved.

## 1. Dependency Audit (`pyproject.toml`)
- **Python requirement:** `>=3.10` (installed into isolated `.venv-reference` via `py -3.12`, gitignored).
- **Core Python dependencies:**
  - `numpy>=1.24,<3`
  - `opencv-python-headless>=4.8,<5`
  - `Pillow>=9.0`
  - `PyYAML>=6.0`
  - `videomd>=1.2`
  - `onnxruntime>=1.16`
- **Excluded optional dependencies (not installed to avoid unnecessary weights/conflicts):**
  - `ocr` (`rapidocr-onnxruntime` / `rapidocr` — not needed; we avoid downloading external OCR weights).
  - `asr` (`sherpa-onnx` — not needed; audio transcription/alignment belongs to Codex B's local Vietnamese pipeline).

## 2. Security & Network Inspection (`rea_video/*.py`)
- **Subprocess calls:** Uses `subprocess.run(["ffmpeg", ...])` with argument lists (`shell=False` default), no shell string interpolation in core decomposition.
- **No `eval` / `exec` / telemetry beacons** found in `rea_video/`.
- **Optional external network calls identified:**
  1. `rea_video/vlm.py`: POSTs to `/chat/completions` **only** when VLM mode is enabled (`--vlm` or `prefs` `vlm=on` + API keys).
  2. `rea_video/stems.py` & `rea_video/effects.py`: Auto-downloads ONNX weights (`UVR MDX-Net ~67MB`, `BandIt v2 ~149MB`) on first run if stem/packaging separation is enabled.
- **File writes:** Writes strictly inside the `-o <outDir>` directory (plus user prefs/model cache if enabled).

## 3. Mitigations Enforced by Our Adapter (`src/reference/rea-video-adapter.ts`)
1. **Isolated environment:** Installed into `.venv-reference/` (gitignored), separate from Codex B's `.venv-audio/`.
2. **Strict offline & zero-paid-API invocation:** Always passes `--no-vlm --no-whole --no-ocr --no-asr --no-speakers --no-stems --no-packaging --no-survey --no-moments --lang en` and explicitly scrubs `REA_VLM_BASE_URL`, `REA_VLM_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY` from the child process environment.
3. **Path validation:** Rejects non-local or missing video paths before invoking Python/FFmpeg (`execFileSync` with argument arrays only, never `shell: true`).
4. **Deterministic local FFmpeg augmentation & fallback:** Paired with `src/reference/ffmpeg-analyzer.ts` (`ffprobe`, `scdet`, `volumedetect`, quantized frame RGB palette & bottom-band caption contrast) so palette/audio/caption metrics stay deterministic and offline even if `.venv-reference` is absent on another machine.

## 4. Verdict
**APPROVED** for isolated local offline integration (`Apache-2.0`, zero paid APIs, zero third-party source copied into `src/`).
