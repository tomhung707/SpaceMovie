"""Bind review evidence to the rendered MP4 and decode every frame before sampling."""
from pathlib import Path
from collections import Counter
import hashlib
import json
import re
import shutil
import statistics
import subprocess
import sys

import cv2
from PIL import Image

from prepare import HERE, ROOT, STUDIO, CACHE, REVIEW

BENCH = STUDIO / 'out/phase15-benchmark'
ROUTES = {'galaxies': '01-galaxies', 'mars': '02-mars', 'supernova': '03-supernova', 'reuse-proof': '04-reuse-proof'}
NAMES = ['zoom-focus','zoom-spatial','zoom-semantic','zoom-transition','advanced-zoom-reel','cinematic-camera-reel',
         'character-motion-reel','motion-motion-reel',*ROUTES]
sys.path.insert(0, str(HERE.parent / 'phase14c'))
from review_evidence import grid, loudness, audio_packet_hash

def read(file):
    return json.loads(file.read_text(encoding='utf-8-sig'))

def save(file, obj):
    file.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')

def sha(file):
    with file.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()

def ff(command, *arguments, timeout=75):
    return subprocess.check_output([command, *map(str, arguments)], timeout=timeout)

def captions(file, duration):
    blocks=re.split(r'\r?\n\s*\r?\n',file.read_text(encoding='utf-8-sig').strip())
    stamp=lambda raw:sum(int(x)*unit for x,unit in zip(re.split('[:,]',raw),(3600000,60000,1000,1),strict=True))
    overlaps=[];duplicates=[];previous_end=0;previous_text=None;max_line=0
    for i,block in enumerate(blocks):
        _,window,*lines=block.splitlines()
        start,end=map(stamp,window.split(' --> '))
        text=' '.join(lines).casefold().strip()
        if start<previous_end:overlaps.append(i+1)
        if text==previous_text:duplicates.append(i+1)
        assert end>start and end<=duration*1000+2
        previous_end=end;previous_text=text
        max_line=max(max_line,*map(len,lines))
    return {'tracks':'SRT phrase pages from v1.1 compiled timing','count':len(blocks),'exactAdjacentDuplicates':duplicates,
            'overlapIndexes':overlaps,'maximumLineCharacters':max_line,'karaoke':False}

def clip(name):
    source = REVIEW / (name+'.mp4')
    receipt_file = REVIEW/(name+'-render.json')
    receipt=read(receipt_file)
    target=REVIEW/ROUTES[name] if name in ROUTES else REVIEW
    video=target/source.name
    if target!=REVIEW and source.exists():
        assert sha(source)==receipt['sha256']
        source.replace(video)
    assert sha(video)==receipt['sha256']
    media=json.loads(ff('ffprobe','-v','error','-show_streams','-of','json',video))['streams']
    picture=next(s for s in media if s['codec_type']=='video')
    assert (picture['width'],picture['height'],picture['r_frame_rate'],picture['codec_name'])==(540,960,'30/1','h264')
    has_voice=name in ('galaxies','mars','supernova')
    by_hash=target/(name+'-evidence.json')
    info={'file':video.relative_to(REVIEW).as_posix(),'sha256':sha(video),'bytes':video.stat().st_size,
          'durationSec':round(int(picture['nb_frames'])/30,4),'render':receipt,'reviewStatus':'HUMAN_REVIEW_PENDING'}
    if has_voice:
        id='cosmic-phase14c-phase15-'+name
        donor=BENCH/'out'/id
        project=BENCH/'projects'/id
        timeline=read(donor/'timeline.json')
        spec=read(target/'resolved-spec.json')
        shot_docs=['script.md','source-ledger.json','claim-ledger.json','hook-plan.json','comprehension-questions.json']
        mix_docs=['audio-qa-v2-report.json','sfx-event-timeline.json','mix-report.json','subtitles.srt','timeline.json']
        for f in shot_docs:shutil.copy2(project/f,target/f)
        for f in mix_docs:shutil.copy2(donor/f,target/f)
        assert media[1]['codec_name']=='aac' and audio_packet_hash(video)==audio_packet_hash(donor/'master-audio.m4a')
        bind=subprocess.check_output(['node','experiments/phase14c/bind-license.ts',id,str(video)],
                                     cwd=BENCH,timeout=60)
        gate=json.loads(bind);save(target/'license-hook-evidence.json',gate)
        assert gate['status']=='PASS'
        mix=read(target/'audio-qa-v2-report.json')
        info['audio']={**loudness(video),'payloadSha256':audio_packet_hash(video),'musicLicense':gate['status'],
          'alignment':mix['alignmentConfidenceStatus'],'mix':mix['mixQualityStatus'],'humanListening':'HUMAN_REVIEW_PENDING'}
        perf=read(CACHE/'episodes'/f'{name}-audio-receipt.json')
        assert sha(donor/'timeline.json')==perf['timelineSha256']
        info['production']=perf
        info['captionChecks']=captions(target/'subtitles.srt',info['durationSec'])
        pacing=[]
        for s,v in zip(timeline['shots'],perf['utterances'],strict=True):
            duration=(s['globalEndFrame']-s['globalStartFrame'])/30
            pacing.append({'shotId':s['id'],'screenSec':round(duration,3),'voiceSec':v['durationMs']/1000,
              'compiledPaddingSec': round(duration-v['durationMs']/1000,3),'alignedTailMs':v['durationMs']-v['lastAlignedMs']})
        save(target/'pacing-report.json',pacing)
    elif name=='reuse-proof':
        timeline=read(HERE/'episodes/reuse-proof-timeline.json');spec=read(target/'resolved-spec.json')
    else:
        dataset=CACHE/('reel-specs' if name.endswith('motion-reel') else 'camera-specs')
        spec=read(dataset/(name+'-spec.json'));timeline=read(dataset/(name+'-timeline.json'))
    assert receipt['totalFrames']==timeline['totalFrames']==int(picture['nb_frames'])
    shots=timeline['shots']
    frames={}
    for shot,scene in zip(shots,spec['scenes'],strict=True):
        low,high=shot['globalStartFrame'],shot['globalEndFrame']
        positions=[0.,.25,.54,.84,1.] if has_voice else [.14,.53,.91]
        for p in positions:
            frame=low+round((high-low-1)*p)
            frames[frame]=f'{frame/30:.2f}s '+(scene['id'] if has_voice else scene['camera'].get('recipe',scene['id']))
    scan=cv2.VideoCapture(str(video))
    entries=[];motion=[];index=0;previous=None
    while True:
        ok,img=scan.read()
        if not ok:break
        gray=cv2.cvtColor(cv2.resize(img,(90,160),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)
        if previous is not None:motion.append(float(cv2.absdiff(gray,previous).mean()))
        previous=gray
        if index in frames:
            width=143 if has_voice else 94
            tile=cv2.resize(img,(width,round(width*960/540)),interpolation=cv2.INTER_AREA)
            entries.append((frames[index],Image.fromarray(cv2.cvtColor(tile,cv2.COLOR_BGR2RGB))))
        index+=1
    scan.release()
    assert index==receipt['totalFrames'] and len(entries)==len(frames)
    ff('ffmpeg','-v','error','-xerror','-nostdin','-i',video,'-f','null','-')
    sheet=target/(name+'-contact.webp')
    grid(entries,5 if has_voice else 9,(148,255) if has_voice else (99,167),sheet,79)
    info.update(decodedFrames=index,decode='PASS',format='H.264 540x960 30 fps'+('/ AAC' if has_voice else ' / silent demonstration'),
                motionFrameDelta={'median':round(statistics.median(motion),4),'max':round(max(motion),4)},
                samples=[{'frame':f,'atSec':round(f/30,3),'label':frames[f]} for f in sorted(frames)],
                contactSheet=sheet.relative_to(REVIEW).as_posix(),contactSheetSha256=sha(sheet))
    save(by_hash,info)
    print(name,info['durationSec'],info['bytes'],info.get('audio'),flush=True)
    return info

if __name__=='__main__':
    for name in sys.argv[1:] or NAMES:
        if name not in NAMES:raise ValueError(name)
        clip(name)

