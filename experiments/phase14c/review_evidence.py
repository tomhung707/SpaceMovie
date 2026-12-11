"""Build contact sheets from decoded frames and collect sound and package evidence."""

import hashlib
import io
import json
from pathlib import Path
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

from measure import CACHE, ROOT, STUDIO

OUT = STUDIO / 'out/phase14c-review'
HERE = Path(__file__).resolve().parent
EPISODES = {'moon': '01-mat-trang-huong-mot-mat', 'comet': '02-vi-sao-sao-choi-co-duoi'}
FONT = 'C:/Windows/Fonts/segoeui.ttf'


def load(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def save(path, obj):
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def digest(path):
    with path.open('rb') as stream:
        sha = hashlib.file_digest(stream, 'sha256').hexdigest()
    return {'bytes': path.stat().st_size, 'sha256': sha}


def run(ff, *args, **opts):
    return subprocess.run([ff, '-v', 'error', *map(str, args)], timeout=65, check=True, capture_output=True, **opts).stdout


def thumbnail(video, f, width=160):
    blob = run('ffmpeg', '-nostdin', '-ss', f'{f/30:.8f}', '-i', video, '-frames:v', 1,
               '-vf', f'scale={width}:-2', '-vcodec', 'mjpeg', '-threads', 1, '-f', 'image2pipe', '-')
    return Image.open(io.BytesIO(blob)).convert('RGB')


def grid(entries, columns, size, output, quality=82):
    width, height = size
    row_h = height + 24
    canvas = Image.new('RGB', (width * columns, row_h * ((len(entries) + columns - 1) // columns)), '#071123')
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype(FONT, 13)
    for i, (caption, frame) in enumerate(entries):
        x, y = i % columns * width, i // columns * row_h
        canvas.paste(frame, (x + (width-frame.width)//2, y))
        while draw.textlength(caption,font=font)>width-10 and len(caption)>4:
            caption=caption[:-2]+'…'
        draw.text((x+5, y+height+3), caption, fill='#D7E1F7', font=font)
    canvas.save(output, 'WEBP', quality=quality, method=6)


def loudness(video):
    measured = subprocess.run(['ffmpeg', '-hide_banner', '-nostdin', '-i', str(video), '-vn',
        '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], capture_output=True, timeout=45, check=True)
    log = measured.stderr.decode(errors='replace')
    metrics, _ = json.JSONDecoder().raw_decode(log[log.rfind('{'):])
    return {'integratedLufs': float(metrics['input_i']), 'truePeakDbtp': float(metrics['input_tp'])}


def audio_packet_hash(video):
    output = run('ffmpeg', '-nostdin', '-i', video, '-map', '0:a:0', '-c:a', 'copy', '-f', 'hash', '-hash', 'sha256', '-')
    return output.decode().strip().split('=')[1]


def video_evidence(video):
    media = json.loads(run('ffprobe', '-show_streams', '-of', 'json', video))['streams']
    v = next(x for x in media if x['codec_type'] == 'video')
    assert v['codec_name'] == 'h264' and v['width'] == 540 and v['height'] == 960
    run('ffmpeg', '-nostdin', '-xerror', '-i', video, '-f', 'null', '-')
    return {**digest(video), 'file': video.name, 'frames': int(v['nb_frames']), 'width': v['width'], 'height': v['height'],
            'fps': v['r_frame_rate'], 'durationSec': round(int(v['nb_frames'])/30, 4), 'decode': 'PASS'}


def inspect_episode(route):
    name = EPISODES[route]
    video = OUT / f'{name}.mp4'
    id = f'cosmic-phase14c-{route}'
    donor = ROOT / 'out' / id
    timeline = load(donor / 'timeline.json')
    manifest = load(ROOT / 'projects' / id / 'vo.manifest.json')
    spoken = {u['shotId']: u for u in manifest['utterances']}
    assert {u['voiceId'] for u in spoken.values()} == {'voice-tomhung'}
    rendered = load(OUT / f'{name}-render.json')
    spec = load(HERE / 'episodes' / f'{route}-spec.json')
    ag = load(donor / 'audio-qa-v2-report.json')
    gate = subprocess.check_output(['node', str(HERE / 'bind-license.ts'), id, str(video)], cwd=ROOT, timeout=75)
    save(OUT / f'{route}-license.json', json.loads(gate))
    scan = video_evidence(video)
    assert scan['frames'] == timeline['totalFrames']
    assert scan['sha256'] == rendered['sha256']
    assert audio_packet_hash(video) == audio_packet_hash(donor / 'master-audio.m4a')
    scan['audioAacSha256'] = audio_packet_hash(video)
    scan['audio'] = {'loudness': loudness(video), 'alignmentStatus': ag['alignmentConfidenceStatus'],
        'alignmentEvidence': {k: v for k, v in ag.items() if 'alignment' in k.lower()},
        'busLevels': {k: {m: value for m, value in level.items() if m != 'path'} for k, level in ag.get('busLevels', {}).items()},
        'mixStatus': ag['mixQualityStatus'], 'captionMode': timeline.get('captionMode'),
        'listeningStatus': 'HUMAN_REVIEW_PENDING'}
    events = timeline['sfxCues']
    scan['signatureSfx'] = [e for e in events if 'tomhung-hook-' in e.get('sfxAssetId','')]
    assert scan['signatureSfx']
    accents = load(CACHE / ('moon-events-paced.log' if route == 'moon' else 'comet-events.log'))
    placed = {(a['shot'],a['role']): a['assetId'] for a in accents}
    rows = []
    samples = [(0,'Hook 0,00 s'),(16,'Hook 0,53 s'),(29,'Hook 0,97 s')]
    for scene, shot, evidence in zip(spec['scenes'], timeline['shots'],rendered['scenes'],strict=True):
        start, end = shot['globalStartFrame'], shot['globalEndFrame']
        count = end - start
        target_frames = [start + round((count - 1)*fraction) for fraction in (.27,.55,.84)]
        samples.extend((f,f'{f/30:.2f}s · f{f}') for f in target_frames)
        traces = []
        for f in (start, *target_frames, end-1):
            trace = load(CACHE / 'frames' / evidence['signature'] / f'{f:05d}.json')
            traces.append(trace)
        digest_cam = [{key: t['camera'][key] for key in ('mode', 'position', 'forward', 'up', 'metric')} for t in traces]
        directions = []
        for cue in scene.get('sfx', []):
            planned = start + round(cue['at'] * (count-1))
            asset = placed.get((shot['id'],cue['role']))
            if cue['role'] == 'hook':
                asset = scan['signatureSfx'][0]['sfxAssetId']
            matched = [e for e in events if e['shotId']==shot['id'] and e['sfxAssetId']==asset and
                       abs(e['globalFrame']-planned)<=10]
            directions.append({'role': cue['role'], 'plannedFrame': planned, 'expectedAssetId': asset,
                               'status': 'WITHIN_10_FRAMES' if matched else 'CHECK_SYNC', 'matchingMixEvents': matched})
        voice = spoken[shot['id']]
        cue_end = max((c['endMs'] for c in voice.get('captions', [])), default=None)
        rows.append({'id': scene['id'], 'objective': scene['objective'], 'startFrame': start, 'endFrameExclusive': end,
                     'sampleFrames': target_frames, 'camera': digest_cam, 'labelSamples': [t['labels'] for t in traces],
                     'hostSamples': [bool(t['host']) for t in traces], 'sfx': directions,
                     'timing': {'speechMs': voice['durationMs'], 'lastAlignedCaptionEndMs': cue_end,
                                'shotMs': round(count/30*1000), 'tailAfterLastAlignedCaptionMs': None if cue_end is None else round(count/30*1000)-cue_end},
                     'assetIds': sorted({a for t in traces for a in t['visibleAssets']})})
    scan['scenes'] = rows
    sheet = OUT / f'contact-sheet-{route}.webp'
    grid([(t, thumbnail(video, f, 155)) for f, t in samples], 6, (164, 276), sheet)
    scan['contactSheet'] = sheet.name
    save(OUT / f'{route}-mp4-evidence.json', scan)


def inspect_gallery():
    files = sorted((OUT / 'gallery').glob('*.jpg'))
    pairs = []
    for jpg in files:
        image = Image.open(jpg).convert('RGB')
        image.thumbnail((235, 420))
        image.save(jpg.with_suffix('.webp'), 'WEBP', quality=81, method=5)
        image.thumbnail((88,156))
        pairs.append((jpg.stem, image))
    assert len(files) >= 80
    grid(pairs, 9, (113, 156), OUT / 'asset-gallery-wave2.webp', 81)
    demos = {}
    for key in ('camera','motion'):
        file = OUT / f'{key}-demonstration-reel.mp4'
        demos[key] = video_evidence(file)
        cover = [(f'{f/30:.2f}s',thumbnail(file,f,114)) for f in range(20,demos[key]['frames'],40)]
        grid(cover, 7, (122, 204), OUT / f'contact-sheet-{key}.webp')
    save(OUT / 'reel-evidence.json', demos)


if __name__ == '__main__':
    for type in sys.argv[1:]:
        inspect_gallery() if type == 'gallery' else inspect_episode(type)
