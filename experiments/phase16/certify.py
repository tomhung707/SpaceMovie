"""Rendered-frame, SRT, motion and audio verification for any Phase 16B preview folder."""
from collections import Counter
import json
import re
from pathlib import Path
import sys
import zipfile
import cv2
from PIL import Image
from paths import CACHE,read,sha,save,run
from review_evidence import grid,loudness
from review import box_intersection, label_box

def verify(folder, video, frames_cache=CACHE/'frames'):
    receipt=read(folder/(video.stem+'-render.json'))
    assert sha(video)==receipt['sha256']
    timed=read(folder/'aligned-timeline.json')
    run('ffmpeg','-v','error','-nostdin','-xerror','-i',video,'-f','null','-',seconds=110)
    streams=json.loads(run('ffprobe','-v','error','-show_streams','-of','json',video,seconds=20))['streams']
    assert streams[0]['codec_name']=='h264' and streams[1]['codec_name']=='aac'
    assert (streams[0]['width'],streams[0]['height'],streams[0]['r_frame_rate'])==(540,960,'30/1')
    gate=read(folder/'music-license-gate.json')
    assert gate['status']=='PASS' and gate['previewSha256']==sha(video)
    q=read(folder/'subtitle-qa.json')
    native=receipt.get('visualBackend')=='lemo-native'
    if native:
        frames_cache=CACHE/'native'
        dom=read(folder/'native-visual-qa.json')
        assert dom['checkedFrames']==timed['totalFrames'] and dom['deterministicSeek'] and not dom['issues']
        acts=[dom['hostActions'][shot['id']] for shot in timed['shots']]
        if len(acts)>=4:
            assert acts[0] and acts[-1] and any(acts[1:-1]), 'Missing Native hook, explanation or payoff acting'
            assert len({action for shot in acts for action in shot})>=2, 'Native visual needs distinct host actions'
    voice=folder/'voice-transcript.txt'
    access=folder/'subtitles.srt'
    if voice.exists():
        words=lambda value:re.findall(r'\w+',value.casefold())
        chunks=re.split(r'\r?\n\s*\r?\n',access.read_text(encoding='utf8').strip())
        assert words(voice.read_text(encoding='utf8'))==words(' '.join(' '.join(c.splitlines()[2:]) for c in chunks))
    expected_lines=[x for s in timed['shots'] for x in s['captionPages']]
    srt=folder/'display-captions.srt'
    if not srt.exists():srt=folder/'subtitles.srt'
    chunks=re.split(r'\r?\n\s*\r?\n',srt.read_text(encoding='utf8').strip())
    assert len(chunks)==len(expected_lines)
    timed_pages=[(p,s['globalStartFrame']) for s in timed['shots'] for p in s['captionPages']]
    def ms(value):
        hh,mm,ss,part=map(int,re.split('[:,]',value))
        return ((hh*60+mm)*60+ss)*1000+part
    for chunk,(page,offset) in zip(chunks,timed_pages,strict=True):
        _,time,*lines=chunk.splitlines()
        assert lines==page['lines']
        expected_times=[round((offset+page[k])*1000/timed['fps']) for k in ('startFrame','endFrame')]
        assert [ms(t) for t in time.split(' --> ')]==expected_times
    image_points={}; scene_positions={}; warnings=Counter(); hook_frames=0
    for shot,scene in zip(timed['shots'],receipt['scenes'],strict=True):
        first,end=shot['globalStartFrame'],shot['globalEndFrame']
        traces=frames_cache/scene['signature']
        if native:
            traces=traces/'traces'
        for p in [0,.31,.62,.89]:
            frame=first+round((end-first-1)*p)
            image_points[frame]=shot['id']
        for f in range(first,end):
            meta=read(traces/f'{f:05d}.json')
            if shot is timed['shots'][0] and meta.get('hookCues'):hook_frames+=1
            local=f-first
            expected=next((p for p in shot['captionPages'] if p['startFrame']<=local<p['endFrame']),None)
            shown=meta.get('caption')
            assert bool(shown)==bool(expected) and (not shown or shown['lines']==expected['lines'])
            scene_positions[f]=shot['id']
            if shown:
                box=shown['box']
                if box['x']<18 or box['x']+box['w']>522:warnings['captionOverflow']+=1
                if any(box_intersection(box,label_box(l))>80 for l in meta['labels']):warnings['captionLabelIntersection']+=1
                if any(box_intersection(box,l)>80 for l in (meta.get('teaching') or {}).get('labels',[])):
                    warnings['captionTeachingIntersection']+=1
            host=meta.get('hostBounds')
            if host and any(box_intersection(b,label_box(l))>90 for b in host.values() for l in meta['labels']):
                warnings['hostLabelIntersection']+=1
    capture=cv2.VideoCapture(str(video))
    frame=0;thumbs=[];prior=None;moving=Counter();diff_sum=Counter()
    while True:
        ok,a=capture.read()
        if not ok:break
        gray=cv2.cvtColor(cv2.resize(a,(84,148)),cv2.COLOR_BGR2GRAY)
        sid=scene_positions[frame]
        if prior is not None and sid==scene_positions[frame-1]:
            diff=float(cv2.absdiff(gray,prior).mean())
            diff_sum[sid]+=diff
            if diff>.16:moving[sid]+=1
        prior=gray
        if frame in image_points:
            tile=cv2.resize(a,(145,258),interpolation=cv2.INTER_AREA)
            thumbs.append((f'{frame/30:.2f} s · {sid}',Image.fromarray(cv2.cvtColor(tile,cv2.COLOR_BGR2RGB))))
        frame+=1
    capture.release()
    assert frame==receipt['totalFrames']==timed['totalFrames']
    grid(thumbs,4,(154,260),folder/'contact-sheet.webp',79)
    levels=loudness(video)
    assert -15.2<=levels['integratedLufs']<=-12.8 and levels['truePeakDbtp']<-1
    music=read(folder/'music-qa.json')
    signatures=[cue for cue in music['sfx'] if str(cue.get('assetId') or cue.get('asset')).startswith('tomhung-hook-')]
    assert hook_frames>0 and len(signatures)==1 and signatures[0]['frame']<timed['shots'][0]['globalEndFrame']
    return {'file':video.name,'sha256':sha(video),'bytes':video.stat().st_size,'decodedFrames':frame,'seconds':round(frame/30,3),
      'musicGate':'PASS','caption':q,'captionFrameAndSrtMatch':True,'render':receipt,'audio':levels,
      'hook':{'status':'PASS','renderTraceFrames':hook_frames,'signatureCue':signatures[0]},
      'motion':{s:{'movingFrames':int(moving[s]),'pixelChangeSum':round(diff_sum[s],3)} for s in set(scene_positions.values())},
      'visualWarnings':dict(warnings),'unmeasured':'Human viewing and listening', 'reviewStatus':'HUMAN_REVIEW_PENDING',
      **({'visualBackend':'lemo-native','nativeVisualQa':dom} if native else {})}

def local_bundle(folder):
    files=[p for p in folder.iterdir() if p.is_file() and p.suffix in ('.json','.md','.webp','.srt','.txt') and
           not p.name.endswith('.private.json') and p.name not in ('aligned-timeline.json','resolved-spec.json','approval.json')]
    with zipfile.ZipFile(folder/'review-lite.zip','w',zipfile.ZIP_DEFLATED) as z:
        z.writestr('manifest.json',json.dumps({p.name:{'bytes':p.stat().st_size,'sha256':sha(p)} for p in files},indent=2))
        for p in files:z.write(p,p.name)

if __name__=='__main__':
    folder=Path(sys.argv[1]);v=folder/sys.argv[2]
    save(folder/'preview-evidence.json',verify(folder,v))
    local_bundle(folder)

