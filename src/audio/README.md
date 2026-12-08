# Audio Module (`src/audio/`)

Owned by **Codex B (`worker/audio`)**.
- Strictly no imports from `src/visual/` or `src/compiler/`.
- Imports only from `contracts/`.
- Local TTS target: `pnnbao97/VieNeu-TTS` (V3 Turbo) inside dedicated Python 3.12 venv (`.venv-audio`).
- Must keep `computeDuckingGain` pure and deterministic as a function of frame.
- Must output `@remotion/captions`-compatible `Caption[]` and set `timingSource: "aligned-vo"` only for real aligned audio.
