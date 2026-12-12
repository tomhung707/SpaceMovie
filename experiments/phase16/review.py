"""Check every decoded frame and bind scene, narration, captions and rights to the actual preview."""
from bisect import bisect_right
from collections import Counter
import json
import shutil
import statistics
import subprocess
import sys

import cv2
from PIL import Image
from paths import HERE,ROOT,STUDIO,CACHE,OUT,ROUTES,PREVIOUS,sha,read,save,run
from benchmark import donor_paths
from review_evidence import grid,loudness

def box_intersection(a,b):
    x=max(0,min(a['x']+a['w'],b['x']+b['w'])-max(a['x'],b['x']))
    y=max(0,min(a['y']+a['h'],b['y']+b['h'])-max(a['y'],b['y']))
    return x*y

def label_box(l):
    return {'x':l['x']-l['width']/2,'y':l['y']-l['height']+9,'w':l['width'],'h':l['height']}

def contained(rect,margin=0):
    return rect['w']>0 and rect['h']>0 and rect['x']>=margin and rect['x']+rect['w']<=540-margin and rect['y']>=0 and rect['y']+rect['h']<=960

def inspect(route):
    folder=OUT/ROUTES[route]
    name=route+('-b' if route in PREVIOUS else '')
    v=folder/(name+'.mp4')
    receipt=read(folder/(name+'-render.json'))
    assert sha(v)==receipt['sha256']==read(folder/'checkpoint.json')['mp4Sha256']
    streams=json.loads(run('ffprobe','-v','error','-show_streams','-of','json',v,seconds=20))['streams']
    vmeta=next(s for s in streams if s['codec_type']=='video');ameta=next(s for s in streams if s['codec_type']=='audio')
    assert (vmeta['width'],vmeta['height'],vmeta['r_frame_rate'],vmeta['codec_name'],ameta['codec_name'])==(540,960,'30/1','h264','aac')
    assert abs(float(vmeta['duration'])-float(ameta['duration']))<=.075
    run('ffmpeg','-v','error','-nostdin','-xerror','-i',v,'-f','null','-',seconds=85)
    spec=read(folder/'resolved-spec.json')
    timeline=read(folder/'aligned-timeline.json')
    starts=[s['globalStartFrame'] for s in timeline['shots']]
    details={}
    track=Counter()
    alerts={}
    moments={}
    coverage={'captionShown':0,'hostShown':0,'annotationShown':0,'hookShown':0,'pct':0}
    for idx,(shot,scene,g) in enumerate(zip(timeline['shots'],spec['scenes'],receipt['scenes'],strict=True)):
        assert shot['id']==scene['id']==g['id']
        begin,end=shot['globalStartFrame'],shot['globalEndFrame']
        duration=end-begin
        moments.update({begin+round((duration-1)*p):s for p,s in [(0,scene['id']),(.27,'early'),(.57,'mid'),(.84,'late')]})
        frames=CACHE/'frames'/g['signature']
        shot_summary={'scene':shot['id'],'durationSec':round(duration/30,3),'camera':scene['camera'].get('recipe',scene['camera']['mode']),
                      'purpose':scene.get('objective'),'medianPixelDelta':0,'frames':duration}
        details[shot['id']]=shot_summary
        for f in range(begin,end):
            trace=read(frames/f'{f:05d}.json')
            local=f-begin
            assert trace['scene']==shot['id'] and trace['frame']==f
            expected=next((v for v in shot['captionPages'] if v['startFrame']<=local<v['endFrame']),None)
            actual=trace.get('caption')
            if bool(expected)!=bool(actual) or actual and (actual['text'],actual['lines'])!=(expected['text'],expected['lines']):
                raise ValueError(f'Caption trace differs at {route}:{f}')
            def flag(key):
                track[key]+=1
                alerts.setdefault(key,[])
                if len(alerts[key])<8:alerts[key].append({'frame':f,'seconds':round(f/30,3),'scene':shot['id']})
            host=trace.get('hostBounds')
            labels=[label_box(l) for l in trace['labels']]
            coverage['hookShown']+=bool(trace['hookCues'])
            if actual:
                coverage['captionShown']+=1
                if not contained(actual['box'],20):flag('CAPTION_OVERFLOW')
                if any(not contained(b,21) for b in actual['glyphs']):flag('CAPTION_LINE_OVERFLOW')
                if any(box_intersection(actual['box'],l)>30 for l in labels):flag('CAPTION_SCIENCE_LABEL_INTERSECTION')
            if host:
                coverage['hostShown']+=1
                if not all(contained(b) for b in host.values()):flag('HOST_CROPPED')
                if any(box_intersection(b,l)>80 for b in host.values() for l in labels):flag('HOST_SCIENCE_LABEL_INTERSECTION')
                if actual and any(box_intersection(b,actual['box'])>80 for b in host.values()):flag('HOST_CAPTION_INTERSECTION')
            if labels:
                coverage['annotationShown']+=1
                if any(not contained(b,10) for b in labels):flag('SCIENCE_LABEL_OUTSIDE_SAFE_ZONE')
                if any(box_intersection(a,b)>90 for i,a in enumerate(labels) for b in labels[i+1:]):flag('SCIENCE_LABEL_INTERSECTION')
    cap=cv2.VideoCapture(str(v))
    tiles=[];deltas={s:[] for s in details}
    frame=0;prev=None;previous_scene=None
    while True:
        ok,image=cap.read()
        if not ok:break
        sid=timeline['shots'][bisect_right(starts,frame)-1]['id']
        gray=cv2.cvtColor(cv2.resize(image,(90,160),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)
        if prev is not None and previous_scene==sid:deltas[sid].append(float(cv2.absdiff(gray,prev).mean()))
        prev=gray;previous_scene=sid
        if frame in moments:
            thumb=cv2.resize(image,(158,281),interpolation=cv2.INTER_AREA)
            tiles.append((f'{frame/30:.2f}s · {sid}',Image.fromarray(cv2.cvtColor(thumb,cv2.COLOR_BGR2RGB))))
        frame+=1
    cap.release()
    assert frame==timeline['totalFrames']==receipt['totalFrames']
    for sid,d in details.items():
        d['medianPixelDelta']=round(statistics.median(deltas[sid]),3)
        d['maxPixelDelta']=round(max(deltas[sid]),3)
    grid(tiles,4,(170,282),folder/'contact-sheet.webp',80)
    level=loudness(v)
    assert -15.2<=level['integratedLufs']<=-12.8 and level['truePeakDbtp']<-.9
    source,project=donor_paths(route)
    vo=read(project/'vo.manifest.json')
    alignment={}
    for spoken,t in zip(vo['utterances'],timeline['shots'],strict=True):
        assert spoken['shotId']==t['id'] and spoken['voiceId']=='voice-tomhung' and spoken['timingSource']=='aligned-vo'
        tokens=spoken['captions']
        alignment[t['id']]={'storedAlignedUnits':len(tokens),'confidenceBelow0_15':sum(x.get('confidence') is not None and x['confidence']<.15 for x in tokens),
          'shorterThan30ms':sum(x['endMs']-x['startMs']<30 for x in tokens),'endOfAlignedTextMs':max(x['endMs'] for x in tokens),
          'voiceMs':spoken['durationMs'],'shotSec':round((t['globalEndFrame']-t['globalStartFrame'])/30,4)}
    mix=OUT/'music/mixes'/route
    subprocess.run([sys.executable,'-X','utf8',str(HERE/'sound/direct.py'),'bind','--out',str(mix),'--preview',str(v)],
                   cwd=ROOT,timeout=110,check=True)
    for proof in ['music-license-gate.json','music-qa.json']:shutil.copy2(mix/proof,folder/proof)
    rights=read(OUT/'music/VOICE_LICENSE.json')
    voice=rights['episodes'][project.name]
    assert voice['status']=='VERIFIED_COMMERCIAL_PRESET' and voice['manifestSha256']==sha(project/'vo.manifest.json')
    audio=read(folder/'donor-audio-qa-v2-report.json')
    evidence={'file':v.relative_to(OUT).as_posix(),'sha256':sha(v),'bytes':v.stat().st_size,
      'decodedFrames':frame,'durationSec':round(frame/30,3),'encoding':'H.264/AAC, 540×960, 30 fps','render':receipt,
      'subtitleFileSha256':sha(folder/'subtitles.srt'),'subtitlePages':read(folder/'subtitle-qa.json'),
      'renderedCaptions':'Exact text and lines verified for every rendered frame using browser traces bound to the rendered receipt',
      'timelineSha256':sha(folder/'aligned-timeline.json'),'contactSha256':sha(folder/'contact-sheet.webp'),
      'shots':details,'coverage':coverage,'alerts':alerts,'alertCounts':dict(track),'audio':{**level,
       'alignmentStatus':audio['alignmentConfidenceStatus'],'lockedAlignment':alignment,'musicLicense':'PASS','voiceLicense':voice['status'],
       'humanListening':'HUMAN_REVIEW_PENDING'},'review':'HUMAN_REVIEW_PENDING'}
    if track.get('CAPTION_OVERFLOW') or track.get('CAPTION_LINE_OVERFLOW'):evidence['renderQa']='FAIL'
    elif track or audio['alignmentConfidenceStatus']=='AUDIO_QA_INCOMPLETE':evidence['renderQa']='PASS_WITH_WARNINGS'
    else:evidence['renderQa']='PASS'
    save(folder/'preview-evidence.json',evidence)
    print(route,frame,level,dict(track),flush=True)

if __name__=='__main__':
    for id in sys.argv[1:] or ROUTES:inspect(id)

