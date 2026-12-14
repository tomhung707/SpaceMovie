"""Compact review and strict read-only warm checkpoint verification."""

import hashlib
import json
from pathlib import Path
import subprocess

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
ARTIFACTS = ('preview.mp4','checkpoint.json','preview-evidence.json','qa-report.json','subtitle-qa.json',
    'native-visual-qa.json','music-license-gate.json','aligned-timeline.json','thumbnail/thumbnail.png',
    'thumbnail/thumbnail-qa.json','thumbnail/thumbnail-spec.json','delivery-manifest.json','review-lite.zip','full-archive.zip')
PRIORITY = {'reveal':6,'science':5,'zoom':4,'interaction':3,'impact':2,'landing':1}


def digest(path):
    with path.open('rb') as source:
        return hashlib.file_digest(source,'sha256').hexdigest()


def dependencies(folder, draft, names):
    checkpoint = json.loads((folder/'checkpoint.json').read_text(encoding='utf8'))
    production = ROOT/'experiments/phase17a'
    runtime = [ROOT/name for name in checkpoint['inputHashes']['authoringRuntime']]
    runtime.extend((production/'stage.mjs',production/'index.html',production/'inspect.mjs',production/'lemo-lock.json',
                    ROOT/'memory/production-defaults.json', ROOT/'memory/tomhung-channel.json',
                    ROOT/'experiments/phase19/typography.py', ROOT/'experiments/phase19/universal/director.py',
                    ROOT/'experiments/phase19/premium_composer.py',ROOT/'assets/fonts/phase19/registry.json'))
    runtime.extend((production/'lib').glob('*.mjs'))
    material = [draft/'editorial.json',draft/'film.mjs',*sorted((draft/'film-modules').glob('*.mjs'))]
    material.extend(path for path in (draft/'sound-override.json',draft/'display-caption-edits.json') if path.is_file())
    targets = [folder/name for name in {*names,*checkpoint['artifactSha256']}]
    return {'delivery':targets,'authoring':material, 'runtime':runtime}


def fingerprint(folder, draft, names):
    return {'groups': {category:{str(p):digest(p) for p in files}
                        for category, files in dependencies(folder,draft,names).items()}, 'artifacts':list(names)}


def verify_reuse(folder, draft, snapshot):
    current = fingerprint(folder,draft,snapshot['artifacts'])
    if current != snapshot:
        raise ValueError('Warm checkpoint changed. Resume using the standard QA route.')
    checkpoint = json.loads((folder/'checkpoint.json').read_text(encoding='utf8'))
    evidence = json.loads((folder/'preview-evidence.json').read_text(encoding='utf8'))
    if (checkpoint['stage'] != 'RENDERED' or evidence['sha256'] != checkpoint['previewSha256']
            or evidence['visualWarnings'] or evidence['musicGate'] != 'PASS'):
        raise ValueError('Warm checkpoint lacks current passing technical evidence')


def keyframes(timeline, events):
    shots = timeline['shots']
    if len(shots) != 6:
        raise ValueError('This pilot sampler expects the six-shot review fixture')
    selected = [{'frame':0,'scene':shots[0]['id'],'reason':'frame đầu'}]
    for shot in shots:
        start,end = shot['globalStartFrame'],shot['globalEndFrame']
        candidates = [item for item in events if start < item['frame'] < end-1]
        event = max(candidates,key=lambda item: PRIORITY.get(item['kind'],0),default=None)
        if event:
            frame = min(end-2, event['frame']+max(2, round(.08*(end-start))))
            reason = event['kind']
        else:
            frame = start+(end-start)//2
            reason = 'không có sự kiện trong cảnh'
        selected.append({'frame':frame,'scene':shot['id'],'reason':reason})
    selected.append({'frame':timeline['totalFrames']-1,'scene':shots[-1]['id'],'reason':'callback cuối'})
    return selected


def decode(video, selection):
    width,height = 225,400
    expr = '+'.join(f'eq(n,{row["frame"]})' for row in selection)
    data = subprocess.check_output(['ffmpeg','-v','error','-i',str(video),'-vf',f"select='{expr}',scale={width}:{height}",
                                    '-fps_mode','passthrough','-f','rawvideo','-pix_fmt','rgb24','pipe:1'],timeout=75)
    size = width*height*3
    if len(data) != size*len(selection):
        raise ValueError('Decoded keyframe count differs from the review plan')
    return [Image.frombytes('RGB',(width,height),data[i:i+size]) for i in range(0,len(data),size)]


def contact(images, selection, target):
    if len(images) != 8:
        raise ValueError('Compact contact sheet requires eight image tiles')
    sheet = Image.new('RGB',(900,848),'#111C33')
    font = ImageFont.truetype(str(ROOT/'assets/fonts/phase19/bevietnampro/BeVietnamPro-Bold.ttf'),13)
    draw = ImageDraw.Draw(sheet)
    for index,(frame,info) in enumerate(zip(images,selection,strict=True)):
        x,y = index%4*225,index//4*424
        sheet.paste(frame.resize((225,400),Image.Resampling.LANCZOS),(x,y))
        draw.text((x+6,y+403),f'{info["scene"]} · {info["frame"]/30:.2f}s',font=font,fill='#E7F0FF')
    sheet.save(target,quality=82)
