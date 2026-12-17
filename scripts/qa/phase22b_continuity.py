"""Build Phase 22B worker comparisons and scan the approved historical masters."""
import argparse
import json
from pathlib import Path
import statistics
import subprocess

import cv2
from motion_continuity import audit, decode, file_digest, probe, write_json


FIXTURES = (35, 105, 231, 448, 751)
ROOT = Path(__file__).resolve().parents[2]
DEFAULT_A = ROOT / 'out/phase22b-review/version-a.mp4'
DEFAULT_TIMELINE = ROOT / 'out/deliveries/cosmic-tomhung-topic-84158b2116-lemo/aligned-timeline.json'
DEFAULT_CACHE = ROOT / '.cache/phase22b-continuity'
COMPARISON_SIZE = (540, 960)


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def frame_delta(first, second):
    return float(cv2.absdiff(first, second).mean())


def compare(reference, target, total):
    a = read(reference / 'captured.json')['frames']
    b = read(target / 'captured.json')['frames']
    if len(a) != len(b) or len(a) != total:
        raise ValueError('Incomplete screenshot capture matrix')
    if [r['globalFrame'] for r in a] != [r['globalFrame'] for r in b] or any(
        row['globalFrame'] != index for index, row in enumerate(b)
    ):
        raise ValueError('Render frames are not in sequential order')
    paths = [p / 'video.mp4' for p in (reference, target)]
    pts = [probe(p)[3] for p in paths]
    decoded = [frame_delta(x, y) for x, y in zip(*(decode(p, *COMPARISON_SIZE) for p in paths), strict=True)]
    if len(decoded) != total or any(len(t) != total for t in pts):
        raise ValueError('Incomplete decoded capture matrix')
    markup_diff = [i for i in range(total) if a[i]['afterSha256'] != b[i]['afterSha256']]
    raw_diff = [i for i in range(total) if a[i]['jpegSha256'] != b[i]['jpegSha256']]
    jpeg_delta = {}
    for index in FIXTURES:
        left = cv2.imread(str(reference / f'frame-{index}.jpg'))
        right = cv2.imread(str(target / f'frame-{index}.jpg'))
        if left is None or right is None:
            raise ValueError(f'Missing archived pre-encode JPEG at frame {index}')
        jpeg_delta[index] = frame_delta(left, right)
    decoded_max = max(range(total), key=decoded.__getitem__)
    return {'reference': reference.name, 'render': target.name,
            'frames': total, 'mp4Sha256': file_digest(paths[1]),
            'firstWorkerFrames': [r['globalFrame'] for r in b if r['firstWorkerFrame']],
            'workerOpenedBeforeTypographyMarker': [r['globalFrame'] for r in b
                                                   if r['firstWorkerFrame'] and not r['initialWorkerState']['typography']],
            'snapshotsChangedDuringCapture': [r['globalFrame'] for r in b
                                              if r['beforeSha256'] != r['afterSha256']],
            'afterMarkupMismatchFrames': markup_diff, 'preEncodeJpegMismatchFrames': raw_diff,
            'maxPtsShiftSeconds': max(abs(x - y) for x, y in zip(*pts, strict=True)),
            'decodedRgbMae': {'mean': statistics.fmean(decoded), 'max': decoded[decoded_max],
                              'maxFrame': decoded_max, 'exactFrames': sum(not v for v in decoded),
                              'perFrame': [round(v, 6) for v in decoded]},
            'fixtures': [{'frame': index, 'sceneId': b[index]['shot'], 'localFrame': b[index]['localFrame'],
                          'worker': b[index]['worker'], 'firstWorkerFrame': b[index]['firstWorkerFrame'],
                          'progress': b[index]['progress'], 'beforeMarkupSha256': b[index]['beforeSha256'],
                          'afterMarkupSha256': b[index]['afterSha256'], 'jpegSha256': b[index]['jpegSha256'],
                          'preEncodeRgbMaeFromSequential': jpeg_delta[index],
                          'rgbMaeFromSequential': decoded[index]} for index in FIXTURES]}


def original_comparison(original, fixed, timeline):
    shots = read(timeline)['shots']
    pts_a, pts_b = probe(original)[3], probe(fixed)[3]
    fixed_starts = {}
    comparisons = []
    firsts = {row['globalStartFrame']: row['id'] for row in shots}
    for i, (legacy, current) in enumerate(zip(decode(original, 270, 480), decode(fixed, 270, 480), strict=True)):
        if i in firsts:
            shot = firsts[i]
            fixed_starts[shot] = current
        if i in FIXTURES:
            comparisons.append({'frame': i, 'sceneId': shot, 'timestampSeconds': pts_a[i],
                                'originalVsCorrectedSameFrameMae': frame_delta(legacy, current),
                                'originalVsCorrectedLocalZeroMae': frame_delta(legacy, fixed_starts[shot]),
                                'correctedLocalZeroVsCorrectedSameFrameMae': frame_delta(fixed_starts[shot], current)})
    return {'originalSha256': file_digest(original), 'correctedSha256': file_digest(fixed),
            'maxPtsShiftSeconds': max(abs(x - y) for x, y in zip(pts_a, pts_b, strict=True)),
            'fixtures': comparisons}


def export_corrected(original, capture, output):
    subprocess.run(['ffmpeg', '-v', 'error', '-nostdin', '-y', '-i', str(capture),
                    '-i', str(original), '-map', '0:v:0', '-map', '1:a:0', '-c', 'copy',
                    '-movflags', '+faststart', str(output)], check=True)


def historical_masters():
    batches = ROOT / 'out/deliveries/batches'
    first = batches / 'vu-tru-bi-an-batch-01-master'
    final = batches / 'vu-tru-bi-an-batch-01-final'
    for clip in sorted(first.glob('*/master.mp4')):
        folder = clip.parent
        yield int(folder.name[:2]), clip, final / folder.name / 'aligned-timeline.json', folder / 'master-render.json', None
    report = read(ROOT / 'out/tomhung-master-library/approved-06-15/MASTER_BATCH_REPORT.json')
    for number, row in report['episodes'].items():
        clip = Path(row['master']['path'])
        yield int(number), clip, clip.parent / 'aligned-timeline.json', clip.with_name(clip.stem + '-render.json'), row['master']['sha256']


def audit_history(output):
    result = []
    for number, video, timeline, receipt, expected_digest in historical_masters():
        if not video.is_file():
            result.append({'episode': number, 'video': str(video), 'status': 'MISSING'})
            continue
        before = video.stat()
        workers = read(receipt).get('workers', 4) if receipt.is_file() else 4
        manifest = timeline if timeline.is_file() else None
        record = audit(video, manifest, workers=workers, triptychs=output / 'historic-triptychs' / str(number))
        after = video.stat()
        verified = expected_digest or (read(receipt).get('sha256') if receipt.is_file() else None)
        record.update(episode=number, matchesApprovedDigest=record['sha256'] == verified if verified else None,
                      originalUnchanged=(before.st_size, before.st_mtime_ns) == (after.st_size, after.st_mtime_ns))
        write_json(output / 'historic' / f'{number:02d}.json', record)
        boundary = [r for r in record['candidates'] if r['chunkStart']]

        plausible_resets = []
        strong = [r for r in boundary if r['metrics']['peak13x13'] >= 20]
        if strong and manifest:
            starts = {s['id']: s['globalStartFrame'] for s in read(manifest)['shots']}
            lookup = {r['frame']: r for r in strong}
            targets = {starts[r['sceneId']] for r in strong}
            targets.update(j for frame in lookup for j in (frame - 1, frame, frame + 1))
            sampled = {i: image for i, image in enumerate(
                decode(video, *record['analysisResolution'])) if i in targets}
            for frame, row in lookup.items():
                scene_start = starts[row['sceneId']]
                zero = frame_delta(sampled[scene_start], sampled[frame])
                adjacent = min(frame_delta(sampled[frame - 1], sampled[frame]),
                               frame_delta(sampled[frame], sampled[frame + 1]))
                if zero < .55 * adjacent:
                    plausible_resets.append({'frame': frame, 'sceneId': row['sceneId'],
                                             'toSceneStartRgbMae': zero, 'toAdjacentRgbMae': adjacent,
                                             'triptych': row.get('triptych')})
        result.append({'episode': number, 'video': str(video), 'sha256': record['sha256'],
                       'frames': record['frames'], 'status': record['status'],
                       'originalUnchanged': record['originalUnchanged'], 'matchesApprovedDigest': record['matchesApprovedDigest'],
                       'candidateFrames': [r['frame'] for r in record['candidates']],
                       'workerBoundaryCandidates': [r['frame'] for r in boundary],
                       'sceneStartResetSuspects': plausible_resets,
                       'detail': str(output / 'historic' / f'{number:02d}.json')})
        print(f"master {number:02d}: {record['frames']} frames, {len(boundary)} boundary suspects, "
              f"{len(plausible_resets)} resemble initial frame", flush=True)
        write_json(output / 'HISTORICAL_MASTER_SCAN.json', {'readOnly': True, 'episodes': result})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=('compare', 'history', 'corrected'))
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--cache', type=Path, default=DEFAULT_CACHE)
    parser.add_argument('--original', type=Path, default=DEFAULT_A)
    parser.add_argument('--timeline', type=Path, default=DEFAULT_TIMELINE)
    args = parser.parse_args()
    if args.action == 'history':
        audit_history(args.output)
        return
    if args.action == 'corrected':
        export_corrected(args.original, args.cache / 'fixed-4/video.mp4', args.output)
        return
    total = read(args.timeline)['totalFrames']
    modes = ('legacy', 'fixed')
    comparisons = [compare(args.cache / f'{mode}-1', args.cache / f'{mode}-{workers}', total)
                   for mode in modes for workers in (1, 2, 4)]
    historical = original_comparison(args.original, args.cache / 'fixed-4/video.mp4', args.timeline)
    write_json(args.output, {'captureSettings': 'pinned Lemo browser and JPEG 95, x264 CRF 14, 540x960, 30 fps',
                            'decodedComparisonResolution': list(COMPARISON_SIZE),
                            'originalReleaseComparisonResolution': [270, 480],
                            'workers': comparisons, 'originalReleaseComparison': historical})


if __name__ == '__main__':
    main()
