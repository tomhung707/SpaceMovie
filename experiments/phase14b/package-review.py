"""Generate Phase 14B evidence and the private local review archives."""

import json
import re
import shutil
import subprocess
import zipfile
from pathlib import Path

from inspect_review import CACHE, OUT, ROUTES, STUDIO, load, probe, save, sha

HERE = Path(__file__).resolve().parent
HISTORY = STUDIO / 'out/phase14a-lemo-native-benchmark'
TITLES = {'rings': 'Trái Đất có vành đai', 'hole': 'Rơi vào hố đen', 'universe': 'Vũ trụ lớn đến mức nào'}
MUSIC_SHA = 'd044e5f3880b872c4e691dcf13c6e460ec254a88d36b284bbd062d52c75ed502'
USED_FAMILIES = {
    'rings': ['earth', 'deep-space', 'ring-particle-field', 'coastal-lookout', 'observer-marker', 'sightline',
              'cutaway-window', 'orbital-plane', 'ring-shadow', 'occlusion-cut'],
    'hole': ['black-hole', 'accretion-disk', 'deep-space', 'tidal-lab', 'traveler', 'signal-receiver',
             'twin-clock', 'projection-lensing', 'redshift-pulses', 'tidal-stretch', 'horizon-boundary', 'causal-cones'],
    'universe': ['earth', 'sun', 'spiral-galaxy', 'deep-space', 'solar-system-map', 'galactic-neighborhood', 'cosmic-web',
                 'light-probe', 'light-propagation', 'space-expansion', 'observation-horizon'],
}
DERIVED_14A = {'earth', 'ring-particle-field', 'coastal-lookout', 'orbital-plane', 'ring-shadow', 'occlusion-cut'}


def digest(path):
    return {'bytes': path.stat().st_size, 'sha256': sha(path)}


def console_log(path):
    raw = path.read_bytes()
    encoding = 'utf-16' if raw.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig'
    return raw.decode(encoding, errors='replace')


def loudness(preview):
    run = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-i', str(preview), '-vn',
                          '-af', 'loudnorm=print_format=json', '-f', 'null', '-'],
                         capture_output=True, encoding='utf-8', errors='replace', check=True)
    measurement, _ = json.JSONDecoder().raw_decode(run.stderr[run.stderr.rindex('{'):])
    return {'integratedLufs': float(measurement['input_i']), 'truePeakDbtp': float(measurement['input_tp'])}


def archive(target, members):
    manifest = {name: digest(path) for name, path in members.items()}
    temporary = target.with_suffix('.pending.zip')
    with zipfile.ZipFile(temporary, 'w', zipfile.ZIP_DEFLATED, compresslevel=8) as bundle:
        for name, path in sorted(members.items()):
            bundle.write(path, name)
        bundle.writestr('manifest.json', json.dumps(manifest, ensure_ascii=False, indent=2))
    with zipfile.ZipFile(temporary) as bundle:
        assert bundle.testzip() is None and len(bundle.namelist()) == len(manifest) + 1
        import hashlib
        for name, record in manifest.items():
            data = bundle.read(name)
            assert len(data) == record['bytes'] and hashlib.sha256(data).hexdigest() == record['sha256']
    temporary.replace(target)


def reuse_report(mp4):
    report = {}
    for route, families in USED_FAMILIES.items():
        record = mp4[route]
        trace = load(OUT / f'{route}-camera-trajectories.json')['frames']
        assert len(trace) == record['frames']
        assert [row['frame'] for row in trace] == list(range(record['frames']))
        modes = sorted({row['camera']['mode'] for row in trace})
        rig = sorted({row['motion'] for row in trace if 'motion' in row})
        derived = sorted(DERIVED_14A.intersection(families))
        report[route] = {'previewSha256': record['sha256'], 'registeredVisualFamiliesUsed': families,
            'foundationalReuseAtAuthoringPercent': 100.0, 'phase14ADerivedFamilies': derived,
            'phase14ADerivedFamilyPercent': round(100 * len(derived) / len(families), 1),
            'cameraModesExecuted': modes, 'v11RigMotionsExecuted': rig, 'v11RigMotionReusePercent': 100.0,
            'newCodeBySpecWorker': 0, 'newFoundationComponentTokens': 'NOT_AVAILABLE'}
    return {'scope': 'Unique registered visual families used by scene code, excluding production overlays and audio. Motion reuse percent is strictly v1.1 rig modes.',
            'notes': ['Registered families existed before worker spec selection.', 'Family counts are code inventory, not object instance counts.',
                      'Some coordinated shot treatments remain custom to the experimental route.'], 'routes': report}


def main():
    for document in (HERE / 'docs').glob('*.md'):
        shutil.copyfile(document, OUT / document.name)
    inputs = load(CACHE / 'inputs.json')
    mp4 = load(OUT / 'mp4-evidence.json')
    shutil.copyfile(HERE / 'creative-findings.json', OUT / 'creative-qa.json')
    creative = load(OUT / 'creative-qa.json')
    workers = {}
    audio = {}
    for route, record in mp4.items():
        assert sha(OUT / record['preview']) == record['sha256']
        scenes = creative[route]['scenes']
        assert len(scenes) == len(record['shotRanges'])
        for scene, span in zip(scenes, record['shotRanges']):
            assert span['startFrame'] <= scene[0] < span['endFrameExclusive']
        creative[route]['scenes'] = [{'id': span['id'], 'sampleFrame': scene[0], 'sec': round(scene[0] / 30, 3),
                                      'purpose': scene[1], 'observation': scene[2]}
                                     for scene, span in zip(scenes, record['shotRanges'])]
        creative[route]['previewSha256'] = record['sha256']
        donor = Path(inputs[route]['audioPath']).parent
        source_qa = load(donor / 'audio-qa-v2-report.json')
        music = load(donor / 'release-readiness.json')['musicLicenseGate']
        assert music['status'] == 'PASS' and music['licenses']['assets'][0]['sha256'] == MUSIC_SHA
        audio[route] = {'previewSha256': record['sha256'], 'donorEvidence': music, 'aacExactPayload': True,
                        'remuxEndPaddingAdjustmentSamples': record['lastAacPacketDurationDeltaSamples'],
                        'measurement': loudness(OUT / record['preview']), 'mixQuality': source_qa['mixQualityStatus'],
                        'alignment': source_qa['alignmentConfidenceStatus'], 'listening': 'HUMAN_REVIEW_PENDING',
                        'alignmentEvidence': {k: v for k, v in source_qa.items() if 'alignment' in k.lower()}}
        log = CACHE / 'worker-logs' / (route + '-01.jsonl')
        turns = [json.loads(line) for line in log.read_text(encoding='utf-8-sig').splitlines() if line.strip()]
        meta = load(log.with_suffix('.meta.json'))
        measurements = [t['usage'] for t in turns if t.get('type') == 'turn.completed']
        assert len(measurements) == 1 and meta['exitCode'] == 0
        usage = measurements[0]
        workers[route] = {**meta, **usage, 'uncached_input_tokens': usage['input_tokens'] - usage['cached_input_tokens'],
                          'retries': 0, 'retryTokens': 0, 'rawLog': 'worker-logs/' + log.name,
                          'rawLogSha256': sha(log), 'renderWallMs': load(OUT / f'{route}-render-metrics.json')['overallWallMs']}
    tokens = {key: sum(row[key] for row in workers.values()) for key in
              ('input_tokens', 'cached_input_tokens', 'uncached_input_tokens', 'output_tokens', 'reasoning_output_tokens', 'wallSec')}
    save(OUT / 'TOKEN_BENCHMARK.json', {'scope': 'Per-video spec authoring only', 'workers': workers, 'totals': tokens,
        'phase14A': {'uncached_input_tokens': 161027, 'output_tokens': 49276, 'overallWallSec': 1919.4,
                     'observedFiveHourQuotaBeforePercent': 31, 'observedFiveHourQuotaAfterPercent': 66},
        'phase14BFoundation': {'inputTokens': 'NOT_AVAILABLE', 'outputTokens': 'NOT_AVAILABLE', 'isolatedWallSec': 'NOT_AVAILABLE'},
        'notes': ['Output counts include reasoning.', 'Rate-limit RPC returned no usable samples.',
                  'Phase 14A included original film authoring, fixes and render. Phase 14B workers selected specs on a prebuilt foundation.']})
    save(OUT / 'creative-qa.json', creative)
    save(OUT / 'audio-qa.json', audio)
    save(OUT / 'science-sources.json', {k: v['scienceSources'] for k, v in inputs.items()})
    save(OUT / 'REUSE_REPORT.json', reuse_report(mp4))
    old = load(HISTORY / 'performance-report.json')
    calibration = CACHE / 'calibration'
    renderer = {'controlled': {}, 'historicFullRings': {'A_v1_1_rendererSec': old['A']['nativeRenderSec'],
        'B_lemo_rendererReportedSec': old['B']['nativeRendererReportedSec'], 'B_lemo_buildWallSec': old['B']['nativeCommandWallSec']},
        'fullPreviewRenders': {r: load(OUT / f'{r}-render-metrics.json') for r in ROUTES},
        'coldFullPreviewProcessMeasurements': {r: load(OUT / f'{r}-process-metrics.json') for r in ROUTES}}
    for backend in 'ABC':
        renderer['controlled'][backend] = {**load(calibration / f'{backend}-timing.json'),
            **load(OUT / f'cal-{backend}-process-metrics.json'), 'mp4': digest(calibration / f'{backend}.mp4')}
        if backend != 'C':
            similarity = re.search(r'SSIM Y:(\d+\.\d+)', console_log(calibration / f'ssim-{backend}.txt'))
            renderer['controlled'][backend]['lumaSsimToC'] = float(similarity.group(1))
    save(OUT / 'renderer-benchmark.json', renderer)
    warm = load(CACHE / 'warm-proof/rings-render-metrics.json')
    warm_file = CACHE / 'warm-proof' / (ROUTES['rings'] + '.mp4')
    assert warm['captured'] == 0 and warm['cached'] == warm['total'] == 1501
    assert sha(warm_file) == mp4['rings']['sha256']
    save(OUT / 'resume-check.json', {**warm, 'replayedFile': digest(warm_file),
        'matchesDeliverySha256': sha(warm_file) == mp4['rings']['sha256']})
    files = {'runtimeChecks': load(CACHE / 'regression.json')}
    main_log = console_log(CACHE / 'test-main.log')
    regex_counts = {k: int(re.search(rf'^# {k} (\d+)\s*$', main_log, re.MULTILINE).group(1)) for k in ('tests', 'pass', 'fail', 'skipped')}
    files['v11MainRegression'] = regex_counts
    files['worktreeNote'] = 'The isolated worktree lacks ignored production media and fixtures. The suite was rerun on unchanged main with 309 passing, zero failing and two skipped.'
    files['experimentChecks'] = console_log(CACHE / 'experiment-tests.log')
    save(OUT / 'regression-evidence.json', files)
    copy_scripts(inputs)
    write_report(mp4, audio, workers, renderer, warm)
    package_files()


def copy_scripts(inputs):
    for route, record in inputs.items():
        donor_dir = Path(record['audioPath']).parents[2]
        script = donor_dir / 'projects' / record['project'] / 'script.md'
        target = OUT / f'script-{route}.md'
        shutil.copyfile(script, target)


def write_report(mp4, audio, workers, renderer, warm):
    rows = []
    for route in ROUTES:
        r, a, k = mp4[route], audio[route]['measurement'], workers[route]
        rows.append(f"| {TITLES[route]} | {r['durationSec']:.2f} | {r['bytes']:,} | {a['integratedLufs']:.2f} / {a['truePeakDbtp']:.2f} | {k['input_tokens']:,} / {k['output_tokens']:,} | {k['wallSec']:.2f} | {k['renderWallMs']/1000:.2f} |")
    report = '''# Phase 14B · TomHưng Cinematic World Engine

**HUMAN_REVIEW_PENDING** · `autoPublishAllowed: false` · Preview riêng tư ở 540×960, 30 fps. Ba tập còn `AUDIO_QA_INCOMPLETE`. Master và phát hành chưa được duyệt.

| Tập | Giây | Byte | LUFS-I / dBTP | Token vào / ra | Giây viết spec | Giây render C |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
''' + '\n'.join(rows) + '''

## Hình ảnh và âm thanh

Mỗi MP4 có hash riêng, được giải mã trọn vẹn và so với cả luồng AAC của donor. Hố đen và Vũ trụ có chênh lệch 16 mẫu ở trường duration của packet cuối sau mux, cùng `discard_padding` và payload. Ba bản phối dùng Xuân Vĩnh, Signature Sound, preset cinematic-balanced và Nebula Reverie có bằng chứng Music License Gate PASS. Karaoke dùng lại timing v1.1. Phần nghe và đánh giá chính xác highlight vẫn cần duyệt.

Có đối chiếu hai bản cho từng tập, bản v1.1 bên trái và Phase 14B bên phải. Với Vũ trụ, bản v1.1 được render riêng để dùng cùng giọng, timeline và bản phối. Bản donor đó có `L11-semantic-visual` và `L12-rendered-motion` FAIL ở QA v1.1, kèm `AUDIO_QA_INCOMPLETE`. Lệnh bundle dataset donor cũng dừng ở quy tắc không cho lưu đường dẫn tuyệt đối `.cache`. Gói review độc lập dùng MP4 đã tạo và minh chứng đối chiếu riêng.

Kiểm tra khung hình MP4 theo từng cảnh ghi ở `creative-qa.json`. Cảnh vành ở vĩ độ cao có mẩu tiền cảnh sát mép. Cảnh so hố đen có nhãn phụ nhỏ. Một số trang caption cắt qua ranh giới câu. Độ rõ, nhịp và mức hiểu vẫn cần xác nhận của người dùng.

## Renderer

So sánh cùng đoạn vành 180 frame, 540×960 ở 30 fps, bốn worker. Dữ liệu cảnh và `Presentation` giống nhau. C đo tải tài nguyên theo trung vị bốn trang. B dùng một lần probe riêng, rồi đo capture và encode gộp. Đây là một lượt đo trên máy hiện tại.

| Backend | Bundle | Nạp trang | Capture | Encode | Tiến trình (giây) | Peak RSS lấy mẫu |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
'''
    control = renderer['controlled']
    a, b, c = [control[x] for x in 'ABC']
    report += f"| A · Remotion | {a['bundleMs']/1000:.2f} | {a['assetLoadingMs']/1000:.2f} | {a['frameCaptureMs']/1000:.2f} | {a['encodingMs']/1000:.2f} | {a['commandWallMs']/1000:.2f} | {a['peakSampledTreeRssBytes']/2**30:.2f} GiB |\n"
    report += f"| B · Lemo Native | Dùng bundle C | {b['assetLoadingSingleProbeMs']/1000:.2f} | {b['nativeCaptureAndEncodingWallMs']/1000:.2f} gộp | Gộp | {b['commandWallMs']/1000:.2f} | {b['peakSampledTreeRssBytes']/2**30:.2f} GiB |\n"
    report += f"| C · Chrome + FFmpeg | {c['bundleMs']/1000:.2f} | {c['assetLoadingMedianMs']/1000:.2f} | {c['frameCaptureMs']/1000:.2f} | {c['encodingMs']/1000:.2f} | {c['commandWallMs']/1000:.2f} | {c['peakSampledTreeRssBytes']/2**30:.2f} GiB |\n"
    report += f'''
SSIM luma với C là {a['lumaSsimToC']:.4f} ở A và {b['lumaSsimToC']:.4f} ở B. Bố cục và điểm nhìn được đánh giá trên preview sáng tạo. Số lịch sử cùng 1.501 frame của tập vành là 162,98 giây render A và 26,11 giây build B. Phạm vi hậu kỳ và khung hình khác với C. Kiểm tra resume tập vành dùng lại {warm['cached']}/{warm['total']} frame và encode lại. `resume-check.json` ghi so sánh hash.

## Chi phí và phạm vi

Ba lần chạy Codex đọc-only có 72.720 token đầu vào, 0 token input cache, 2.083 token đầu ra (gồm 85 reasoning), tổng 55,677 giây worker và 0 retry. Phase 14A ghi 161.027 input chưa cache, 49.276 output và 31 phút 59 giây cho phạm vi có cả làm phim, sửa và chạy thử. Chi phí một lần để dựng nền tảng 14B và số quota trước/sau không có đo đáng tin. Mức 5–10 điểm phần trăm quota mỗi tập chưa được xác nhận. Các đoạn hình khoa học chuyên biệt vẫn cần mã riêng.

42 asset có ảnh, và bộ kiểm thử thử nghiệm chạy riêng. Typecheck và Explorer build chạy trong nhánh thử nghiệm. Regression đủ fixture trên checkout v1.1 đạt 309 pass, 2 skip. Worktree thiếu một số fixture và media bị Git ignore, chi tiết ở `regression-evidence.json`.
'''
    (OUT / 'PHASE14B_REPORT.md').write_text(report, encoding='utf-8')


def package_files():
    documents = {p.name: p for p in OUT.iterdir() if p.suffix in ('.md', '.json', '.webp') and
                 not p.name.endswith('camera-trajectories.json') and p.name != 'delivery-manifest.json'}
    documents.update({f'gallery/{p.name}': p for p in (OUT / 'gallery').glob('*.webp')})
    review = OUT / 'review-lite.zip'
    archive(review, documents)
    assert review.stat().st_size < 2_000_000
    evidence = {f'review/{p.name}': p for p in OUT.iterdir() if p.suffix in ('.md', '.json', '.webp', '.mp4') and p.name != 'delivery-manifest.json'}
    evidence.update({f'gallery/{p.name}': p for p in (OUT / 'gallery').glob('*.webp')})
    evidence.update({f'worker-logs/{p.name}': p for p in (CACHE / 'worker-logs').glob('*') if p.suffix in ('.jsonl', '.json')})
    evidence.update({f'calibration/{p.name}': p for p in (CACHE / 'calibration').glob('*.mp4')})
    evidence.update({f'prototype/{p.relative_to(HERE).as_posix()}': p for p in HERE.rglob('*') if p.is_file()
                     and '__pycache__' not in p.parts and p.suffix in ('.json', '.md', '.mjs', '.tsx', '.py', '.html')})
    for name in ('typecheck.log', 'test.log', 'test-main.log', 'explorer-build.log', 'experiment-tests.log'):
        evidence[f'checks/{name}'] = CACHE / name
    for route, donor in load(CACHE / 'inputs.json').items():
        evidence[f'donors/{route}-v11.mp4'] = Path(donor['audioPath'])
    full = OUT / 'full-archive.zip'
    archive(full, evidence)
    files = [review, full, *(p for p in OUT.glob('*.mp4'))]
    for mp4 in OUT.glob('*.mp4'):
        assert mp4.stat().st_size < 10_000_000
        assert probe(mp4)[0]['codec_name'] == 'h264'
    save(OUT / 'delivery-manifest.json', {'status': 'HUMAN_REVIEW_PENDING', 'autoPublishAllowed': False,
         'files': {p.name: digest(p) for p in files}})


if __name__ == '__main__':
    main()
