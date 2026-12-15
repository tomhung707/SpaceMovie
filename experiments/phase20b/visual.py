"""Choose semantic anchors before removing perceptually redundant review frames."""

import argparse
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from context import ROOT
from usage import read, write

PRIORITY={'reveal':9,'zoom':8,'science':8,'landing':8,'jump':7,'impact':6,'interaction':5,'text':3}


@dataclass(frozen=True)
class Point:
    frame: int
    scene: str
    reason: str
    priority: int
    protected: bool = False


def candidates(timeline,events):
    shots=timeline['shots']
    if not shots or timeline['totalFrames']<1:
        raise ValueError('A decoded timeline is required')
    by_frame={}
    def put(frame,scene,reason,priority,protected=False):
        row=Point(frame,scene,reason,priority,protected)
        if frame not in by_frame or (protected,priority)>(by_frame[frame].protected,by_frame[frame].priority):
            by_frame[frame]=row
    put(0,shots[0]['id'],'hook',20,True)
    put(timeline['totalFrames']-1,shots[-1]['id'],'ending',20,True)
    for index,shot in enumerate(shots):
        start,end=shot['globalStartFrame'],shot['globalEndFrame']
        scene=shot['id']
        size=end-start
        for ratio in (.20,.50,.83):
            put(start+round((size-1)*ratio),scene,'scene sample',2)
        local=[event for event in events if start<=event['frame']<end and event.get('kind') in PRIORITY]
        for event in local:
            kind=event['kind']
            put(min(end-1,event['frame']+max(1,round(size*.072))),scene,kind,PRIORITY[kind])
        role=scene.split('_',1)[-1]
        if role=='hook':
            jump=next((event for event in local if event['kind']=='jump'),None)
            if jump:
                put(min(end-1,jump['frame']+max(1,round(size*.19))),scene,'hook jump',14,True)
        if role=='return':
            put(start+round((size-1)*.67),scene,'return comparison',14,True)
        if role in {'reveal','rehook','branch','payoff','evidence'}:
            primary=max(local,key=lambda item:(PRIORITY[item['kind']],item['frame'] if role=='evidence' else -item['frame']),default=None)
            frame=min(end-1,primary['frame']+max(1,round(size*.072))) if primary else start+size//2
            put(frame,scene,role,13,True)
        if index:
            put(start,scene,'transition inspection',1)
    return sorted(by_frame.values(),key=lambda p:p.frame)


def analyze(video,timeline,sample_points,deliberate_holds=()):
    source=cv2.VideoCapture(str(video))
    frame=0
    starts={s['globalStartFrame'] for s in timeline['shots']}
    results={'borders':[],'longStillSpans':[]}
    wanted={point.frame for point in sample_points}
    images={}
    prior=None
    stall=None
    def finish(end):
        if stall is not None and end-stall>=timeline['fps']*1.5:
            planned=any(span['startFrame']<=stall and end<=span['endFrame'] for span in deliberate_holds)
            results['longStillSpans'].append({'startFrame':stall,'endFrame':end,'status':'DECLARED_HOLD' if planned else 'INSPECT_FOR_FREEZE'})
    try:
        while True:
            ok,img=source.read()
            if not ok:
                break
            tiny=cv2.cvtColor(cv2.resize(img,(54,96),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)
            if prior is not None:
                difference=float(cv2.absdiff(tiny,prior).mean())
                if frame in starts:
                    results['borders'].append({'frame':frame,'meanAbsoluteLumaDelta':round(difference,3),'status':'SHOT_BOUNDARY_INSPECT_IF_CONTINUOUS'})
                if frame in starts or difference>.10:
                    finish(frame)
                    stall=None
                elif stall is None:
                    stall=frame-1
            if frame in wanted:
                images[frame]=cv2.cvtColor(img,cv2.COLOR_BGR2RGB)
            prior=tiny
            frame+=1
        finish(frame)
    finally:
        source.release()
    if frame!=timeline['totalFrames'] or len(images)!=len(wanted):
        raise ValueError('Decoded MP4 frame count does not match the timeline')
    results['decodedFrames']=frame
    return images,results


def thumb_hash(rgb):
    reduced=cv2.resize(cv2.cvtColor(rgb,cv2.COLOR_RGB2GRAY),(9,8),interpolation=cv2.INTER_AREA)
    return reduced[:,1:]>reduced[:,:-1]


def choose(points,images,limit):
    if not 5<=limit<=12:
        raise ValueError('Compact review supports 5–12 frames')
    required=[row for row in points if row.protected]
    if len(required)>limit:
        raise ValueError('Increase limit or use Targeted review for additional protected anchors')
    hashes={row.frame:thumb_hash(images[row.frame]) for row in points}
    chosen=list(required)
    near=0
    deferred=[]
    for row in sorted((s for s in points if not s.protected),key=lambda p:(-p.priority,p.frame)):
        if len(chosen)>=limit:
            break
        repeated=any(row.scene==p.scene and np.count_nonzero(hashes[row.frame]!=hashes[p.frame])<=4 for p in chosen)
        if repeated:
            near+=1
            deferred.append(row)
            continue
        chosen.append(row)
    for row in deferred:
        if len(chosen)>=min(limit,5):
            break
        chosen.append(row)
    return sorted(chosen,key=lambda p:p.frame),near


def sheet(rows,images,fps,output):
    tile_w,tile_h,footer=225,400,24
    columns=4 if len(rows)>6 else 3
    height=((len(rows)+columns-1)//columns)*(tile_h+footer)
    canvas=Image.new('RGB',(columns*tile_w,height),'#142138')
    font=ImageFont.truetype(str(ROOT/'assets/fonts/phase19/bevietnampro/BeVietnamPro-Bold.ttf'),12)
    draw=ImageDraw.Draw(canvas)
    for index,row in enumerate(rows):
        x,y=(index%columns)*tile_w,(index//columns)*(tile_h+footer)
        image=Image.fromarray(images[row.frame]).resize((tile_w,tile_h),Image.Resampling.LANCZOS)
        canvas.paste(image,(x,y))
        draw.text((x+6,y+404),f'{row.scene} · {row.frame/fps:.2f}s',font=font,fill='#E9F4FF')
    canvas.save(output,quality=83)
    return {'width':canvas.width,'height':canvas.height,'pixels':canvas.width*canvas.height,'bytes':output.stat().st_size}


def review(folder,output,limit=None,hold_spans=()):
    output.mkdir(parents=True,exist_ok=True)
    timeline=read(folder/'aligned-timeline.json')
    events=read(folder/'native-events.json')['events']
    points=candidates(timeline,events)
    images,picture=analyze(folder/'preview.mp4',timeline,points,hold_spans)
    complexity=min(3,1+len({event['kind'] for event in events})//5)
    suggested=min(12,max(5,len(timeline['shots'])+complexity))
    rows,near=choose(points,images,limit or suggested)
    generated=sheet(rows,images,timeline['fps'],output/'compact.webp')
    proof=read(folder/'preview-evidence.json')
    if proof['decodedFrames']!=picture['decodedFrames']:
        raise ValueError('Full production decode evidence does not match this review')
    with Image.open(folder/'contact-sheet.webp') as image:
        old={'width':image.width,'height':image.height,'pixels':image.width*image.height,'bytes':(folder/'contact-sheet.webp').stat().st_size}
    value={'level':'COMPACT','previewSha256':proof['sha256'],'candidates':len(points),'skippedNearDuplicates':near,
           'selection':[row.__dict__ for row in rows],'baselineSheet':old,'compactSheet':generated,'picture':picture,
           'visualWarnings':proof['visualWarnings'],'audioAlignment':proof['audioAlignment'],'musicGate':proof['musicGate'],
           'requiredDecodedQaRetained':True}
    write(output/'image-review.json',value)
    return value


def targeted(video,frame,output):
    source=cv2.VideoCapture(str(video))
    result=[]
    try:
        count=int(source.get(cv2.CAP_PROP_FRAME_COUNT))
        if not 0<=frame<count:
            raise ValueError('Requested review frame is outside the video')
        for index in (max(0,frame-3),frame,min(count-1,frame+3)):
            source.set(cv2.CAP_PROP_POS_FRAMES,index)
            ok,array=source.read()
            if not ok:
                raise ValueError('Cannot decode target frame')
            result.append(Image.fromarray(cv2.cvtColor(array,cv2.COLOR_BGR2RGB)))
    finally:
        source.release()
    result.append(Image.blend(Image.blend(result[0],result[1],.5),result[2],1/3))
    canvas=Image.new('RGB',(900,400))
    for index,image in enumerate(result):
        canvas.paste(image.resize((225,400),Image.Resampling.LANCZOS),(225*index,0))
    canvas.save(output,quality=86)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('folder',type=Path)
    p.add_argument('--output',required=True,type=Path)
    p.add_argument('--limit',type=int)
    p.add_argument('--target-frame',type=int)
    args=p.parse_args()
    if args.target_frame is None:
        result=review(args.folder,args.output,args.limit)
        print('COMPACT',len(result['selection']),result['compactSheet']['bytes'])
    else:
        args.output.mkdir(parents=True,exist_ok=True)
        targeted(args.folder/'preview.mp4',args.target_frame,args.output/'targeted-onion.webp')
