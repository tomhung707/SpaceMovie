#!/usr/bin/env python3
"""
Phase 11C Rendered Motion Quality Analyzer (FFmpeg + NumPy optical flow & ROI separation).
Computes global and ROI-separated pixel diffs, dense Lucas-Kanade optical flow magnitude,
static dwell streaks, loop seam discontinuities, and text stability on rendered MP4s.
"""
import json
import math
import subprocess
import sys
from pathlib import Path

import numpy as np


def decode_frames(video_path: str, ffmpeg_exe: str, sample_fps: float, width: int, height: int) -> np.ndarray:
    cmd = [
        ffmpeg_exe,
        "-v", "error",
        "-i", video_path,
        "-vf", f"fps={sample_fps},scale={width}:{height}:flags=bilinear",
        "-f", "rawvideo",
        "-pix_fmt", "rgb24",
        "-",
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"ffmpeg decode failed ({proc.returncode}): {proc.stderr.decode('utf-8', 'replace')}")
    frame_bytes = width * height * 3
    n_frames = len(proc.stdout) // frame_bytes
    if n_frames <= 0:
        raise RuntimeError(f"No frames decoded from {video_path}")
    raw = np.frombuffer(proc.stdout[: n_frames * frame_bytes], dtype=np.uint8)
    return raw.reshape((n_frames, height, width, 3))


def to_luma(frames: np.ndarray) -> np.ndarray:
    f = frames.astype(np.float32)
    return 0.299 * f[..., 0] + 0.587 * f[..., 1] + 0.114 * f[..., 2]


def box_sum(arr: np.ndarray, k: int = 5) -> np.ndarray:
    pad = k // 2
    p = np.pad(arr, ((pad, pad), (pad, pad)), mode="edge")
    cs = np.cumsum(np.cumsum(p, axis=0), axis=1)
    cs = np.pad(cs, ((1, 0), (1, 0)), mode="constant", constant_values=0.0)
    h, w = arr.shape
    return cs[k : k + h, k : k + w] - cs[:h, k : k + w] - cs[k : k + h, :w] + cs[:h, :w]


def lucas_kanade_mag(prev_y: np.ndarray, curr_y: np.ndarray) -> np.ndarray:
    ix = 0.5 * (np.roll(curr_y, -1, axis=1) - np.roll(curr_y, 1, axis=1))
    iy = 0.5 * (np.roll(curr_y, -1, axis=0) - np.roll(curr_y, 1, axis=0))
    it = curr_y - prev_y

    ixx = box_sum(ix * ix, 5) + 1e-2
    iyy = box_sum(iy * iy, 5) + 1e-2
    ixy = box_sum(ix * iy, 5)
    ixt = box_sum(ix * it, 5)
    iyt = box_sum(iy * it, 5)

    det = ixx * iyy - ixy * ixy + 1e-2
    u = (-iyy * ixt + ixy * iyt) / det
    v = (ixy * ixt - ixx * iyt) / det

    # Suppress flat uniform areas with low spatial gradient texture
    grad_energy = ixx + iyy
    valid = grad_energy > 25.0
    mag = np.sqrt(u * u + v * v) * valid.astype(np.float32)
    return np.clip(mag, 0.0, 24.0)


def roi_mask(shape_hw, boxes, pad_px: int = 2) -> np.ndarray:
    h, w = shape_hw
    mask = np.zeros((h, w), dtype=bool)
    for b in boxes:
        x0 = max(0, int(math.floor(b["x0"] * w)) - pad_px)
        y0 = max(0, int(math.floor(b["y0"] * h)) - pad_px)
        x1 = min(w, int(math.ceil(b["x1"] * w)) + pad_px)
        y1 = min(h, int(math.ceil(b["y1"] * h)) + pad_px)
        if x1 > x0 and y1 > y0:
            mask[y0:y1, x0:x1] = True
    return mask


def mask_stats(diff: np.ndarray, flow: np.ndarray, mask: np.ndarray, has_roi_boxes: bool = True):
    if not has_roi_boxes:
        return {"roiStatus": "missing-bounding-boxes", "coveragePct": None, "meanDiff": None, "activePixelPct": None, "meanFlowPx": None, "p95FlowPx": None}
    if not np.any(mask):
        return {"roiStatus": "empty-mask", "coveragePct": 0.0, "meanDiff": None, "activePixelPct": None, "meanFlowPx": None, "p95FlowPx": None}
    d = diff[mask]
    fl = flow[mask]
    return {
        "roiStatus": "measured",
        "coveragePct": round(float(np.mean(mask) * 100.0), 2),
        "meanDiff": round(float(np.mean(d)), 3),
        "activePixelPct": round(float(np.mean(d > 3.5) * 100.0), 2),
        "meanFlowPx": round(float(np.mean(fl)), 4),
        "p95FlowPx": round(float(np.percentile(fl, 95)), 4),
    }


def analyze(manifest_path: str, video_path: str, ffmpeg_exe: str, out_path: str):
    manifest = json.loads(Path(manifest_path).read_text(encoding="utf-8"))
    sample_fps = float(manifest.get("sampleFps", 6))
    src_w = int(manifest.get("width", 540))
    src_h = int(manifest.get("height", 960))
    target_w = 270 if src_w <= src_h else 480
    target_h = int(round(target_w * src_h / max(1, src_w)))
    if target_h % 2 == 1:
        target_h += 1

    frames = decode_frames(video_path, ffmpeg_exe, sample_fps, target_w, target_h)
    luma = to_luma(frames)
    n_frames = luma.shape[0]
    src_fps = float(manifest.get("fps", 30))

    frame_lookup = {}
    for entry in manifest.get("frames", []):
        sec = float(entry["globalFrame"]) / src_fps
        idx = min(n_frames - 1, max(0, int(round(sec * sample_fps))))
        frame_lookup[idx] = entry

    shot_acc = {s["shotId"]: {
        "shotId": s["shotId"],
        "justifiedHold": bool(s.get("justifiedHold", False)),
        "pairs": 0,
        "globalDiffSum": 0.0,
        "globalFlowSum": 0.0,
        "subjectDiffSum": 0.0,
        "subjectFlowSum": 0.0,
        "subjectActivePctSum": 0.0,
        "subjectPairs": 0,
        "tomHungDiffSum": 0.0,
        "tomHungFlowSum": 0.0,
        "tomHungPairs": 0,
        "backgroundDiffSum": 0.0,
        "backgroundFlowSum": 0.0,
        "backgroundPairs": 0,
        "textMaxDiff": 0.0,
        "textPairs": 0,
        "textCenterJitterCount": 0,
        "staticRun": 0,
        "maxStaticRun": 0,
    } for s in manifest.get("shots", [])}

    subtitle_band = [{"x0": 0.05, "y0": 0.72, "x1": 0.95, "y1": 0.89}]
    all_pairs = []

    for i in range(1, n_frames):
        diff = np.abs(luma[i] - luma[i - 1])
        flow = lucas_kanade_mag(luma[i - 1], luma[i])

        sec = i / sample_fps
        meta = frame_lookup.get(i)
        if meta is None:
            # Nearest manifest sample
            best_key = min(frame_lookup.keys(), key=lambda k: abs(k - i)) if frame_lookup else None
            meta = frame_lookup[best_key] if best_key is not None else None

        subj_boxes = (meta or {}).get("mainSubjectBoxes", [])
        tom_boxes = (meta or {}).get("tomHungBoxes", [])
        text_boxes = (meta or {}).get("textBoxes", []) + subtitle_band
        shot_id = (meta or {}).get("shotId")
        prev_meta = frame_lookup.get(i - 1)
        prev_shot_id = (prev_meta or {}).get("shotId")
        is_shot_cut = prev_shot_id is not None and shot_id is not None and prev_shot_id != shot_id

        has_manifest_frames = len(frame_lookup) > 0
        m_subj = roi_mask((target_h, target_w), subj_boxes)
        m_tom = roi_mask((target_h, target_w), tom_boxes)
        m_text = roi_mask((target_h, target_w), text_boxes)
        m_bg = ~(m_subj | m_tom | m_text)

        st_global = mask_stats(diff, flow, np.ones((target_h, target_w), dtype=bool), True)
        st_subj = mask_stats(diff, flow, m_subj, has_manifest_frames)
        st_tom = mask_stats(diff, flow, m_tom, has_manifest_frames)
        st_bg = mask_stats(diff, flow, m_bg, True)
        st_text = mask_stats(diff, flow, m_text, True)

        all_pairs.append({
            "sampleIndex": i,
            "timestampSec": round(sec, 2),
            "shotId": shot_id,
            "isShotCut": is_shot_cut,
            "global": st_global,
            "mainSubjects": st_subj,
            "tomHung": st_tom,
            "background": st_bg,
            "textAndSubtitles": st_text,
        })

        if shot_id in shot_acc and not is_shot_cut:
            acc = shot_acc[shot_id]
            acc["pairs"] += 1
            acc["globalDiffSum"] += st_global["meanDiff"]
            acc["globalFlowSum"] += st_global["meanFlowPx"]
            if np.any(m_bg) and st_bg["meanDiff"] is not None:
                acc["backgroundPairs"] += 1
                acc["backgroundDiffSum"] += st_bg["meanDiff"]
                acc["backgroundFlowSum"] += st_bg["meanFlowPx"]
            if np.any(m_subj):
                acc["subjectPairs"] += 1
                acc["subjectDiffSum"] += st_subj["meanDiff"]
                acc["subjectFlowSum"] += st_subj["meanFlowPx"]
                acc["subjectActivePctSum"] += st_subj["activePixelPct"]
            if np.any(m_tom):
                acc["tomHungPairs"] += 1
                acc["tomHungDiffSum"] += st_tom["meanDiff"]
                acc["tomHungFlowSum"] += st_tom["meanFlowPx"]
            if len((meta or {}).get("textBoxes", [])) > 0:
                acc["textPairs"] += 1
                acc["textMaxDiff"] = max(acc["textMaxDiff"], st_text["meanDiff"])
                if st_text["meanFlowPx"] > 1.85 and st_global["meanFlowPx"] > 0.15:
                    acc["textCenterJitterCount"] += 1

            subj_still = (not np.any(m_subj) or ((st_subj["meanDiff"] or 0.0) < 0.75 and (st_subj["meanFlowPx"] or 0.0) < 0.08))
            global_still = st_global["meanDiff"] < 0.55 and st_global["meanFlowPx"] < 0.07
            if subj_still and global_still:
                acc["staticRun"] += 1
                acc["maxStaticRun"] = max(acc["maxStaticRun"], acc["staticRun"])
            else:
                acc["staticRun"] = 0

    shot_summaries = []
    max_unintended_dwell = 0.0
    for s in manifest.get("shots", []):
        acc = shot_acc[s["shotId"]]
        p = max(1, acc["pairs"])
        bp = max(1, acc["backgroundPairs"])
        sp = max(1, acc["subjectPairs"])
        tp = max(1, acc["tomHungPairs"])
        dwell_sec = round(acc["maxStaticRun"] / sample_fps, 2)
        if not acc["justifiedHold"]:
            max_unintended_dwell = max(max_unintended_dwell, dwell_sec)
        shot_summaries.append({
            "shotId": acc["shotId"],
            "justifiedHold": acc["justifiedHold"],
            "sampledPairs": acc["pairs"],
            "globalMeanDiff": round(acc["globalDiffSum"] / p, 3),
            "globalMeanFlowPx": round(acc["globalFlowSum"] / p, 4),
            "mainSubjectMeanDiff": round(acc["subjectDiffSum"] / sp, 3) if acc["subjectPairs"] > 0 else None,
            "mainSubjectMeanFlowPx": round(acc["subjectFlowSum"] / sp, 4) if acc["subjectPairs"] > 0 else None,
            "mainSubjectActivePct": round(acc["subjectActivePctSum"] / sp, 2) if acc["subjectPairs"] > 0 else None,
            "tomHungMeanDiff": round(acc["tomHungDiffSum"] / tp, 3) if acc["tomHungPairs"] > 0 else None,
            "tomHungMeanFlowPx": round(acc["tomHungFlowSum"] / tp, 4) if acc["tomHungPairs"] > 0 else None,
            "backgroundMeanDiff": round(acc["backgroundDiffSum"] / bp, 3) if acc["backgroundPairs"] > 0 else None,
            "backgroundMeanFlowPx": round(acc["backgroundFlowSum"] / bp, 4) if acc["backgroundPairs"] > 0 else None,
            "maxStaticDwellSec": dwell_sec,
            "textJitterEvents": acc["textCenterJitterCount"],
        })

    # Loop continuity seam check if loopPeriodSec is specified in manifest
    loop_reports = []
    for lp in manifest.get("loopChecks", []):
        period_samples = max(2, int(round(float(lp["periodSec"]) * sample_fps)))
        start_idx = max(1, int(round(float(lp["startSec"]) * sample_fps)))
        end_idx = min(n_frames - 1, int(round(float(lp["endSec"]) * sample_fps)))
        if start_idx + period_samples <= end_idx:
            seam_diffs = []
            intra_diffs = []
            for idx in range(start_idx, start_idx + period_samples):
                if idx + period_samples < end_idx:
                    seam_diffs.append(float(np.mean(np.abs(luma[idx] - luma[idx + period_samples]))))
                if idx + 1 < end_idx:
                    intra_diffs.append(float(np.mean(np.abs(luma[idx + 1] - luma[idx]))))
            mean_intra = max(0.05, float(np.mean(intra_diffs)) if intra_diffs else 0.05)
            seam_delta = float(np.mean(seam_diffs)) if seam_diffs else 0.0
            loop_reports.append({
                "id": lp["id"],
                "periodSec": lp["periodSec"],
                "meanSeamDelta": round(seam_delta, 3),
                "meanIntraDelta": round(mean_intra, 3),
                "seamJumpRatio": round(seam_delta / mean_intra, 2),
            })

    report = {
        "schemaVersion": "1.0",
        "videoPath": video_path,
        "sampleFps": sample_fps,
        "analysisResolution": {"width": target_w, "height": target_h},
        "totalSampledFrames": n_frames,
        "durationSec": round((n_frames - 1) / sample_fps, 2),
        "roiBoundingBoxesProvided": len(frame_lookup) > 0,
        "maxUnintendedStaticDwellSec": max_unintended_dwell,
        "shots": shot_summaries,
        "loopContinuity": loop_reports,
        "framePairs": all_pairs,
    }
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    Path(out_path).write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps({
        "totalSampledFrames": n_frames,
        "maxUnintendedStaticDwellSec": max_unintended_dwell,
        "shots": len(shot_summaries),
    }))


if __name__ == "__main__":
    if len(sys.argv) != 5:
        print("Usage: analyze_rendered_motion.py <manifest.json> <video.mp4> <ffmpeg_exe> <out.json>", file=sys.stderr)
        sys.exit(2)
    analyze(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4])
