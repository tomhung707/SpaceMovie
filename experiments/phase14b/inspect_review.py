"""Compare the encoded previews with their donors and build review images."""

import hashlib
import io
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

STUDIO = Path(__file__).resolve().parents[4]
OUT = STUDIO / 'out/phase14b-review'
CACHE = STUDIO / '.cache/phase14b-run'
ROUTES = {'rings': '01-vong-dai-trai-dat', 'hole': '02-roi-vao-ho-den', 'universe': '03-vu-tru-lon-den-muc-nao'}
EXTRA = {'rings': [22, 330, 552, 569, 592, 738, 889, 1060], 'hole': [22, 865, 877], 'universe': [22, 680, 1190]}
FONT = 'C:/Windows/Fonts/segoeui.ttf'


def run(tool, args):
    return subprocess.check_output([tool, *map(str, args)])


def ffmpeg(*args):
    return run('ffmpeg', ['-v', 'error', '-nostdin', *args])


def load(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def save(path, content):
    path.write_text(json.dumps(content, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def probe(path):
    return json.loads(run('ffprobe', ['-v', 'error', '-show_streams', '-of', 'json', path]))['streams']


def audio_identity(path):
    packets = json.loads(run('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_packets',
        '-show_entries', 'packet=pts,duration,size,side_data_list', '-of', 'json', path]))['packets']
    sample_hash = ffmpeg('-i', path, '-map', '0:a:0', '-c:a', 'copy', '-f', 'hash', '-hash', 'sha256', '-')
    return {'packetPayloadSha256': sample_hash.decode().strip().split('=')[1], 'packets': len(packets),
            'packetTimingBeforeTailSha256': hashlib.sha256(json.dumps(packets[:-1], sort_keys=True).encode()).hexdigest(),
            'lastPacket': packets[-1]}


def compare_audio(reference, destination):
    assert {k: v for k, v in reference.items() if k != 'lastPacket'} == {k: v for k, v in destination.items() if k != 'lastPacket'}
    first, second = reference['lastPacket'], destination['lastPacket']
    assert {k: v for k, v in first.items() if k != 'duration'} == {k: v for k, v in second.items() if k != 'duration'}
    delta = second['duration'] - first['duration']
    padding = sum(x.get('discard_padding', 0) for x in first.get('side_data_list', []))
    assert delta in (0, padding), f'Unexpected last AAC packet adjustment: {delta}'
    return delta


def comparison(baseline, preview, target, metadata):
    font = "fontfile='C\\:/Windows/Fonts/segoeuib.ttf'"
    filters = []
    for index, title, label in [(0, 'A  TomHung v1.1', 'left'), (1, 'B  Phase 14B', 'right')]:
        filters.append(f'[{index}:v]scale=360:640:flags=lanczos,setsar=1,pad=360:682:0:42:0x10192a,'
                       f"drawtext={font}:text='{title}':x=15:y=10:fontsize=18:fontcolor=white[{label}]")
    ffmpeg('-y', '-i', baseline, '-i', preview, '-filter_complex', ';'.join([*filters, '[left][right]hstack=inputs=2[v]']),
           '-map', '[v]', '-map', '1:a:0', '-c:a', 'copy', '-c:v', 'libx264', '-crf', '24', '-preset', 'fast',
           '-pix_fmt', 'yuv420p', '-movflags', '+faststart', target)
    assert int(probe(target)[0]['nb_frames']) == metadata['frames']
    return compare_audio(metadata['audio'], audio_identity(target))


def frame_at(video, frame, width=177):
    image = ffmpeg('-ss', f'{frame / 30:.8f}', '-i', video, '-frames:v', '1', '-vf', f'scale={width}:-2',
                   '-f', 'image2pipe', '-vcodec', 'mjpeg', '-threads', '1', '-')
    return Image.open(io.BytesIO(image)).convert('RGB')


def sheet(entries, target, columns, cell_width, image_height):
    tall = image_height + 26
    img = Image.new('RGB', (columns * cell_width, ((len(entries) + columns - 1) // columns) * tall), '#081122')
    dr = ImageDraw.Draw(img)
    font = ImageFont.truetype(FONT, 13)
    for i, (label, tile) in enumerate(entries):
        x, y = i % columns * cell_width, i // columns * tall
        img.paste(tile, (x + (cell_width - tile.width) // 2, y))
        dr.text((x + 7, y + image_height + 4), label, fill='#d9edfb', font=font)
    img.save(target, 'WEBP', quality=80, method=6)


def collect():
    inputs = load(CACHE / 'inputs.json')
    evidence = {}
    for route, name in ROUTES.items():
        donor = inputs[route]
        baseline = Path(donor['audioPath'])
        preview = OUT / f'{name}.mp4'
        assert sha(baseline) == donor['audioContainerSha256']
        av = probe(preview)
        audio = audio_identity(preview)
        tail_delta = compare_audio(audio_identity(baseline), audio)
        v = av[0]
        assert (v['width'], v['height'], v['r_frame_rate'], int(v['nb_frames'])) == (540, 960, '30/1', donor['frameCount'])
        assert v['codec_name'] == 'h264' and av[1]['codec_name'] == 'aac'
        ffmpeg('-xerror', '-i', preview, '-f', 'null', '-')
        timeline = load(Path(donor['timingSource']))
        shots = timeline['shots']
        frame_by_shot = [(s['globalStartFrame'] + s['globalEndFrame']) // 2 for s in shots]
        review_frames = sorted(set(frame_by_shot + EXTRA[route]))
        contact = OUT / f'contact-sheet-{route}.webp'
        sheet([(f'{f / 30:05.2f} s · f{f}', frame_at(preview, f)) for f in review_frames], contact, 5, 185, 314)
        item = {'preview': preview.name, 'sha256': sha(preview), 'bytes': preview.stat().st_size,
                'baselineSha256': sha(baseline), 'baselineProject': donor['project'],
                'frames': int(v['nb_frames']), 'fps': 30, 'width': v['width'], 'height': v['height'],
                'durationSec': float(v['duration']), 'audio': audio, 'lastAacPacketDurationDeltaSamples': tail_delta, 'fullDecode': 'PASS',
                'audioQa': donor['audioQa'], 'contactSheet': contact.name, 'reviewFrames': review_frames,
                'shotRanges': [{'id': s['id'], 'startFrame': s['globalStartFrame'], 'endFrameExclusive': s['globalEndFrame']} for s in shots]}
        target = OUT / f'ab-{name}.mp4'
        comparison_delta = comparison(baseline, preview, target, item)
        item['comparison'] = {'path': target.name, 'sha256': sha(target), 'bytes': target.stat().st_size,
                              'lastAacPacketDurationDeltaSamples': comparison_delta}
        evidence[route] = item
        print(route, item['sha256'], len(review_frames), flush=True)
    gallery = []
    for jpg in sorted((OUT / 'gallery').glob('*.jpg')):
        image = Image.open(jpg).convert('RGB')
        image.save(jpg.with_suffix('.webp'), 'WEBP', quality=84, method=6)
        image.thumbnail((117, 208))
        gallery.append((jpg.stem, image))
    sheet(gallery, OUT / 'asset-gallery.webp', 7, 140, 208)
    assert len(gallery) == 42
    for backend in 'ABC':
        file = CACHE / 'calibration' / (backend + '.mp4')
        v = probe(file)[0]
        assert (v['width'], v['height'], int(v['nb_frames']), v['r_frame_rate']) == (540, 960, 180, '30/1')
    save(OUT / 'mp4-evidence.json', evidence)


if __name__ == '__main__':
    collect()
