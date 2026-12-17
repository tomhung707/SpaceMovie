"""Inspect every decoded MP4 frame for visible temporal discontinuities."""
import argparse
from bisect import bisect_right
from fractions import Fraction
import hashlib
import json
import math
from pathlib import Path
import subprocess

import cv2
import numpy as np
from PIL import Image, ImageDraw


def probe(video):
    raw = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'v:0',
                                   '-show_entries', 'stream=width,height,avg_frame_rate:frame=best_effort_timestamp_time',
                                   '-of', 'json', str(video)])
    data = json.loads(raw)
    stream = data['streams'][0]
    times = [float(f['best_effort_timestamp_time']) for f in data['frames']]
    return float(Fraction(stream['avg_frame_rate'])), stream['width'], stream['height'], times


def decode(video, width, height):
    command = ['ffmpeg', '-v', 'error', '-nostdin', '-threads', '2', '-i', str(video),
               '-map', '0:v:0', '-filter_threads', '1', '-vf', f'scale={width}:{height}:flags=area',
               '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-']
    with subprocess.Popen(command, stdout=subprocess.PIPE) as process:
        size = width * height * 3
        while frame := process.stdout.read(size):
            if len(frame) != size:
                raise ValueError('Incomplete decoded frame')
            yield np.frombuffer(frame, np.uint8).reshape(height, width, 3)
        if process.wait():
            raise RuntimeError(f'FFmpeg decode failed for {video}')


def exact_duplicate_frames(video, expected_count):
    decoded = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-nostdin', '-threads', '2', '-i', str(video),
        '-map', '0:v:0', '-fps_mode', 'passthrough', '-f', 'framemd5', '-',
    ], text=True)
    checksums = [line.rsplit(',', 1)[1].strip() for line in decoded.splitlines()
                 if line and not line.startswith('#')]
    if len(checksums) != expected_count:
        raise ValueError('Full-resolution frame hash count differs from the continuity scan')
    return [i for i, (previous, current) in enumerate(zip(checksums, checksums[1:]), 1)
            if previous == current]


def pixel_metrics(before, current, after):
    first = cv2.absdiff(before, current).max(axis=2)
    second = cv2.absdiff(current, after).max(axis=2)
    bridge = cv2.absdiff(before, after).max(axis=2)
    excursion = cv2.subtract(cv2.min(first, second), bridge)
    local = cv2.blur(excursion.astype(np.float32), (13, 13))
    _, peak, _, center = cv2.minMaxLoc(local)
    return {'entryMean': float(first.mean()), 'exitMean': float(second.mean()),
            'bridgeMean': float(bridge.mean()), 'excursionMean': float(excursion.mean()),
            'peak13x13': float(peak), 'excursionPixelsOver12': int((excursion > 12).sum()),
            'regionCenter': [int(v) for v in center],
            'entryChangedFraction': float((first > 4).mean()),
            'exitChangedFraction': float((second > 4).mean())}


def transform(reference, target):
    source = cv2.cvtColor(reference, cv2.COLOR_RGB2GRAY)
    dest = cv2.cvtColor(target, cv2.COLOR_RGB2GRAY)
    points = cv2.goodFeaturesToTrack(source, 140, .015, 5)
    if points is None:
        return None
    tracked, valid, _ = cv2.calcOpticalFlowPyrLK(source, dest, points, None, winSize=(17, 17), maxLevel=3)
    back, reverse_valid, _ = cv2.calcOpticalFlowPyrLK(dest, source, tracked, None, winSize=(17, 17), maxLevel=3)
    keep = valid.ravel().astype(bool) & reverse_valid.ravel().astype(bool)
    keep &= np.linalg.norm(points - back, axis=2).ravel() < 1
    if keep.sum() < 6:
        return None
    matrix, inliers = cv2.estimateAffinePartial2D(points[keep], tracked[keep], ransacReprojThreshold=1.5)
    if matrix is None or inliers.sum() < 6:
        return None
    scale = math.hypot(matrix[0, 0], matrix[1, 0])
    center = np.array([source.shape[1] / 2, source.shape[0] / 2])
    shift = matrix[:, :2] @ center + matrix[:, 2] - center
    return {'centerShift': shift.tolist(), 'scale': scale, 'matchedFeatures': int(keep.sum()),
            'inlierFraction': float(inliers.mean())}


def describe_spike(before, current, after, metrics):
    evidence = {'referenceToCurrent': transform(before, current),
                'referenceToNext': transform(before, after)}
    tags = ['single-frame-spike']
    position = evidence['referenceToCurrent']
    bridge = evidence['referenceToNext']
    if position and bridge:
        movement = float(np.linalg.norm(np.array(position['centerShift']) - np.array(bridge['centerShift']) / 2))
        scale = abs(position['scale'] - math.sqrt(bridge['scale']))
        evidence.update(positionResidualPixels=movement, scaleResidual=scale)
        if movement > 2:
            tags.append('position-discontinuity')
        if scale > .012:
            tags.append('scale-discontinuity')
        if (movement > 2 or scale > .012) and position['inlierFraction'] > .60:
            tags.append('camera-or-transform-reset-candidate')
    x, y = metrics['regionCenter']
    box = np.s_[max(0, y - 10):y + 11, max(0, x - 10):x + 11]
    surround = np.minimum(cv2.cvtColor(before[box], cv2.COLOR_RGB2GRAY),
                          cv2.cvtColor(after[box], cv2.COLOR_RGB2GRAY))
    center = cv2.cvtColor(current[box], cv2.COLOR_RGB2GRAY)
    missing = float((cv2.subtract(surround, center) >= 20).mean())
    evidence['localDarkeningFraction'] = missing
    if missing > .075:
        tags.append('object-disappearance-candidate')
    return tags, evidence


def timeline_ranges(timeline_path, workers, total):
    if not timeline_path:
        return [0], ['unknown'], set(), set(), []
    timeline = json.loads(timeline_path.read_text(encoding='utf-8-sig'))
    shots = timeline['shots']
    starts = [int(s['globalStartFrame']) for s in shots]
    ends = [int(s['globalEndFrame']) for s in shots]
    if starts[0] != 0 or ends[-1] != total or ends[:-1] != starts[1:]:
        raise ValueError(f'Timeline does not cover {total} frames contiguously: {timeline_path}')
    chunk_starts = {j for a, b in zip(starts, ends) for j in range(a + math.ceil((b-a) / workers),
                                                               b, math.ceil((b-a) / workers))}
    captions = {a + caption[edge] for a, shot in zip(starts, shots)
                for caption in shot.get('captionPages', []) for edge in ('startFrame', 'endFrame')}
    return starts, [shot['id'] for shot in shots], chunk_starts, captions, shots


def write_triptych(output, frames, row, title):
    width, height = frames[0].shape[1], frames[0].shape[0]
    sheet = Image.new('RGB', (width * 3, 52 + height), '#0c1022')
    draw = ImageDraw.Draw(sheet)
    draw.text((8, 5), f"{title} | {row['sceneId']} | {row['timestampSeconds']:.3f} s", fill='white')
    metric = row.get('metrics', {}).get('peak13x13', 0)
    draw.text((8, 20), f"Frame {row['frame']}   peak excursion {metric:.2f}   "
              f"{'worker chunk start' if row['chunkStart'] else ''}", fill='#f8db85')
    for i, frame in enumerate(frames):
        draw.text((i * width + 8, 36), str(row['frame'] + i - 1), fill='white')
        sheet.paste(Image.fromarray(frame), (width * i, 52))
    sheet.save(output, 'WEBP', quality=88, method=4)


def audit(video, timeline=None, *, workers=4, width_limit=180, reviewed_frames=(),
          no_spike_frames=(), triptychs=None, intentional=()):
    fps, native_width, native_height, times = probe(video)
    scale = width_limit / min(native_width, native_height)
    width, height = round(native_width * scale), round(native_height * scale)
    starts, scenes, chunks, captions, shots = timeline_ranges(timeline, workers, len(times))
    cuts = sorted(set(starts[1:]) | set(intentional))
    reviewed = set(reviewed_frames)
    corrected = set(no_spike_frames)
    candidates, observations, visual_budget = [], [], []
    still = []
    still_triplets = {}
    metrics_per_frame = {}
    input_frames = iter(decode(video, width, height))
    before, current = next(input_frames), next(input_frames)
    checked = 2
    for i, after in enumerate(input_frames, start=1):
        metric = pixel_metrics(before, current, after)
        scene_index = bisect_right(starts, i) - 1
        scene_id = scenes[scene_index]
        intentional_cut = i in cuts or i + 1 in cuts
        if not intentional_cut and metric['entryMean'] <= .12 and metric['entryChangedFraction'] <= .001:
            if triptychs and (not still or still[-1] != i - 1):
                still_triplets[i] = (before, current, after)
            still.append(i)
        visual_budget.append(metric['entryMean'])
        peak, pixels = metric['peak13x13'], metric['excursionPixelsOver12']
        caption_band = metric['regionCenter'][1] / height
        upper = shots and shots[scene_index].get('captionAnchor') == 'upper'
        title_card_change = (i in captions or i + 1 in captions) and (
            .14 <= caption_band <= .32 if upper else .70 <= caption_band <= .88)
        spike = (peak >= 10 and pixels >= 36) or (peak >= 6 and pixels >= 110) or (
            metric['excursionMean'] >= .20 and pixels >= 48)
        # A caption/cut is considered intentional only with explicit timeline
        # evidence. Never suppress a supplied visual regression fixture.
        emitted = (spike and not intentional_cut and not title_card_change) or i in reviewed or i in corrected
        if emitted:
            labels, transform_evidence = describe_spike(before, current, after, metric)
            row = {'frame': i, 'timestampSeconds': times[i], 'sceneId': scene_id,
                   'chunkStart': i in chunks, 'spikeDetected': spike and not intentional_cut and not title_card_change,
                   'declaredIntentionalCut': intentional_cut, 'captionEdgeRegion': title_card_change,
                   'tags': labels if spike else [], 'metrics': metric, 'transform': transform_evidence}
            if row['spikeDetected']:
                candidates.append(row)
            if i in reviewed or i in corrected:
                observations.append(row)
            if triptychs:
                triptychs.mkdir(parents=True, exist_ok=True)
                filename = f'frame-{i:05d}.webp'
                write_triptych(triptychs / filename, (before, current, after), row, video.stem)
                row['triptych'] = str(triptychs / filename)
        if i in chunks or i in corrected or i in reviewed:
            metrics_per_frame[str(i)] = metric
        before, current = current, after
        checked += 1
    if checked != len(times):
        raise ValueError(f'PTS list ({len(times)}) differs from decoded frame count ({checked})')
    if reviewed | corrected != {row['frame'] for row in observations}:
        raise ValueError('Some fixture frames are outside the decodable triplet range')

    static_runs = []
    for frame in still:
        if static_runs and frame == static_runs[-1][-1] + 1:
            static_runs[-1].append(frame)
        else:
            static_runs.append([frame])
    dwells = []
    for span in static_runs:
        start, end = span[0], span[-1]
        shot = bisect_right(starts, start) - 1
        around = visual_budget[max(0, start - 6):start - 1] + visual_budget[end:end + 5]
        if len(span) >= max(6, round(fps / 4)) or max(around, default=0) >= .8:
            classification = 'frozen-motion-candidate' if len(span) >= max(6, round(fps / 4)) else 'unexpected-duplicate-candidate'
            row = {'frame': start, 'firstRepeatedFrame': start, 'lastRepeatedFrame': end, 'count': len(span),
                   'timestampSeconds': times[start], 'sceneId': scenes[shot],
                   'chunkStart': any(i in chunks for i in span), 'tag': classification,
                   'nearbyMotionMax': max(around, default=0)}
            if triptychs and start in still_triplets:
                triptychs.mkdir(parents=True, exist_ok=True)
                filename = triptychs / f'still-{start:05d}.webp'
                write_triptych(filename, still_triplets[start], row, video.stem)
                row['triptych'] = str(filename)
            dwells.append(row)

    timing_issues = [{'frame': i, 'timestampSeconds': t, 'stepSeconds': round(t - last, 6),
                      'chunkStart': i in chunks}
                     for i, (last, t) in enumerate(zip(times, times[1:]), 1)
                     if abs(t - last - 1 / fps) > .001]
    measured = {row['frame']: row['spikeDetected'] for row in observations}
    regression_pass = all(measured[i] for i in reviewed) and not any(measured[i] for i in corrected)
    return {'video': str(video), 'sha256': file_digest(video), 'frames': checked, 'fps': fps,
            'resolution': [native_width, native_height], 'analysisResolution': [width, height],
            'declaredSceneCuts': cuts, 'expectedWorkerChunkStarts': sorted(chunks),
            'hasCutManifest': timeline is not None, 'candidates': candidates,
            'staticAndDuplicateCandidates': dwells, 'timestampIssues': timing_issues,
            'testFixtures': observations, 'checkedChunkMetrics': metrics_per_frame,
            'regressionPassed': regression_pass,
            'status': 'FAIL' if timing_issues or not regression_pass or reviewed else
                      'REVIEW' if candidates or dwells else 'PASS'}


def file_digest(path):
    with path.open('rb') as data:
        return hashlib.file_digest(data, 'sha256').hexdigest()


def write_json(path, result):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('video', type=Path)
    parser.add_argument('--timeline', type=Path)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--triptychs', type=Path)
    parser.add_argument('--workers', type=int, default=4, choices=(1, 2, 4))
    parser.add_argument('--exact-duplicates', action='store_true', help='Also compare full-resolution decoded frame checksums')
    parser.add_argument('--reviewed-frame', type=int, action='append', default=[])
    parser.add_argument('--corrected-frame', type=int, action='append', default=[])
    parser.add_argument('--intentional-cut', type=int, action='append', default=[])
    args = parser.parse_args()
    result = audit(args.video, args.timeline, workers=args.workers, reviewed_frames=args.reviewed_frame,
                   no_spike_frames=args.corrected_frame, triptychs=args.triptychs, intentional=args.intentional_cut)
    if args.exact_duplicates:
        result['exactDuplicateFrames'] = exact_duplicate_frames(args.video, result['frames'])
    write_json(args.output, result)
    print(json.dumps({key: result[key] for key in ('frames', 'status', 'regressionPassed')}))
    if not result['regressionPassed']:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
