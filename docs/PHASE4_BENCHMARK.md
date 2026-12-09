# Phase 4 Gate A & Gate B Measured Benchmark Report

**Hardware & Software Environment:**
- OS: Windows, Node `v22.23.4`, Python `3.12.10` (`.venv-audio`), Chrome `158.0.8127.108` (`angle` WebGL)
- CPU / RAM / GPU: Intel Core `i5-12400F` (12 logical CPUs), `32 GB` RAM, NVIDIA GeForce `RTX 3060 Ti` (`8192 MiB` VRAM)
- Dependencies: `remotion@4.0.549`, `@remotion/three@4.0.549`, `@react-three/fiber@9.8.2`, `three@0.187.0`, `vieneu==3.8.7`, `stable-ts==2.19.1`, `FFmpeg 84779ade26`

---

## 1. Gate A — Visual HD-2D Benchmark (`tests/visual/HD2D_BENCHMARK.md`)
- **Resolution / Profile:** `960x540 @ 30fps`, `preview` profile, `concurrency=2` (excl. 4.18s bundle).
- **WebGL (`hd2d-three`, ANGLE):**
  - 12.60s Canary (378f): **28.83s** (`13.11 fps`), peak CPU `298%` (of 1 core), peak tree RAM `1,442.86 MiB`, peak GPU `32%`, peak device VRAM `1,649 MiB`, **0 WebGL errors / context losses**.
  - 4 Motion Clips (`forest-fog-walk`, `night-village-lantern-walk`, `open-door-into-inn`, `close-up-prop-interaction`): `7.89s – 8.76s` (`10.96 – 11.43 fps`).
  - Frame 45 determinism: repeated render RGBA SHA-256 identical (`3d1eebf4...52a01675`).
- **2.5D Layered Fallback (`hd2d-25d`, Canvas):**
  - 12.60s Canary (378f): **29.22s** (`12.94 fps`), peak CPU `339.95%`, RAM `1,411.74 MiB`, GPU `35%`, VRAM `1,781 MiB`, 0 warnings.
  - Note: WebGL (`hd2d-three`) provides true 3D shadows, fog depth, and dynamic lantern point lighting at virtually identical speed to Canvas fallback, so `hd2d-three` stands as primary renderer.

---

## 2. Gate A — Audio Benchmark (`scripts/audio/PHASE4_BENCHMARK.md`)
- **Persistent ONNX vs Cold Start (10 Vietnamese lines):** `60.123s` cold vs `18.557s` persistent (**3.24x speedup**, `10/10` byte-identical WAVs).
- **Vietnamese Forced Alignment Accuracy (`faster-base`):** 39 spectrogram-anchored boundaries -> **90.38 ms MAE**, **75 ms median**, **365 ms max** (Human FLEURS subset: 56.00 ms MAE, 40 ms median).
- **Original Library Seam QC (6 beds):** `0 LSB` wrap jump across all ambience (`24–26s`) & multi-section evolving scores (`28.8–36.0s`).

---

## 3. Gate B — Cinematic Pilot (`projects/lantern-village-pilot`)
**Title:** *"Ngôi làng không được thắp đèn sau nửa đêm"* (`1920x1080`, 16:9, `30 fps`, **62.93s / 1,888 frames**, 3 chapters, 13 shots, 9 cameras).

| Metric | Measured Result |
|---|---|
| First-run VieNeu-TTS + `stable-ts` synthesis (10 utterances) | `93,988 ms` (~94s cold model + 10 shots) |
| Warm audio rebuild (100% TTS & alignment cache hit) | `340 ms` |
| 6-track Audio Mix + SRT/VTT Export | `10,861 ms` |
| Storyboard & Compile Time | `25.66 ms` (38% faster cache-backed pipeline) |
| Segment Cache Hit Test (`s12` edit -> preview re-render) | **5 / 6 segments hit cache (`83.3%`)**; only `ch3-seg-005` re-rendered (`33.9s`) |
| Final `1920x1080` Render (6 segments, `crf=18`, `concurrency=2`, ANGLE) | **151,226 ms** segment sum (`~12.48 fps`), total wall time ~`2m 35s`, **0 WebGL errors** |
| Final MP4 File Size | `49,208,890 bytes` (**~46.9 MiB**, `6,054 kbps` H.264 High + 192k AAC) |
| Master Loudness QC (PCM24) | **-16.01 LUFS**, **-1.65 dBTP**, 0 clipping |
| Final MP4 Loudness QC (Decoded AAC) | **-16.01 LUFS**, **-1.62 dBTP**, 0 clipping, **0 ms A/V start/end delta** |

### Worker Token Usage & Wall Times (Codex CLI Logs)
| Worker | Status | Wall Time | Input Tokens | Cached Input | Output Tokens | Quota Status |
|---|---|---:|---:|---:|---:|---|
| Codex Visual (`worker/visual`) | Completed | `1,782,295 ms` (29m42s) | `12,357,398` | `12,200,704` | `66,149` | `ok` (official exit 0) |
| Codex Audio (`worker/audio`) | Completed | `1,385,969 ms` (23m06s) | `4,317,135` | `4,210,816` | `53,266` | `ok` (official exit 0) |

*Note: Exact 5-hour quota percentage is not extrapolated from token counts.*

## 4. Verification Limits
- Human artistic visual & listening review (`humanApproval.status = "pending"`) awaits user approval of Gate B before starting Gate C (5–8 min film).
- Multi-minute long-form render resume (interrupt mid-episode across 5–8 min) is tested at Gate B segment scale & unit-test level and will be stress-tested end-to-end in Gate C.
