"""Build compact, preview-bound evidence without rereading animation source."""
import argparse
from pathlib import Path
import math
import sys

import cv2
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'experiments/phase16'))
from paths import ROOT,read,save,sha

PRIORITY={'reveal':4,'science':4,'landing':3,'zoom':3,'jump':2,'interaction':1}


def choose(timeline,events):
    shots=timeline['shots']
    if not 1<=len(shots)<=9:
        raise ValueError('Review requires a production timeline')
    selected={0:'hook',timeline['totalFrames']-1:'ending'}
    for shot in shots:
        start,end=shot['globalStartFrame'],shot['globalEndFrame']
        active=[event for event in events if start<=event['frame']<end and event['kind'] in PRIORITY]
        key=max(active,key=lambda row:(PRIORITY[row['kind']],row['frame']),default=None)
        frame=min(end-1,key['frame']+4) if key else (start+end)//2
        selected[frame]=shot['id']
    if len(selected)<5:
        for i in range(1,5):
            selected.setdefault(round((timeline['totalFrames']-1)*i/5),'sample')
    return sorted(selected.items())


def sampled(video, frames):
    stream=cv2.VideoCapture(str(video))
    evidence={}
    try:
        for frame in sorted(set(frames)):
            stream.set(cv2.CAP_PROP_POS_FRAMES,frame)
            ok,image=stream.read()
            if not ok:
                raise ValueError(f'Unable to decode review frame {frame}')
            evidence[frame]=Image.fromarray(cv2.cvtColor(image,cv2.COLOR_BGR2RGB))
    finally:
        stream.release()
    return evidence


def review(folder,target=None,crop=None):
    video=folder/'preview.mp4'
    proof=read(folder/'preview-evidence.json')
    if sha(video)!=proof['sha256']:
        raise ValueError('Review proof belongs to another preview')
    timing=read(folder/'aligned-timeline.json')
    if target is not None and not 0<=target<timing['totalFrames']:
        raise ValueError('Review frame is outside the approved timeline')
    events=read(folder/'native-events.json')['events']
    selection=choose(timing,events) if target is None else [(frame,'targeted')
                for frame in sorted({max(0,target-3),target,min(target+3,timing['totalFrames']-1)})]
    images=sampled(video,[frame for frame,_ in selection])
    if crop:
        x,y,w,h=crop
        if min(x,y)<0 or min(w,h)<24 or x+w>540 or y+h>960:
            raise ValueError('Target area is outside the Native preview')
        images={frame:image.crop((x,y,x+w,y+h)) for frame,image in images.items()}
    columns=4 if len(selection)>6 else 3
    cell_w,cell_h=(225,400) if not crop else (225,180)
    montage=Image.new('RGB',(columns*cell_w,math.ceil(len(selection)/columns)*(cell_h+23)),'#11182D')
    draw=ImageDraw.Draw(montage)
    font=ImageFont.truetype(str(ROOT/'assets/fonts/phase19/bevietnampro/BeVietnamPro-Bold.ttf'),12)
    for index,(frame,role) in enumerate(selection):
        x,y=index%columns*cell_w,index//columns*(cell_h+23)
        picture=images[frame]
        picture.thumbnail((cell_w,cell_h),Image.Resampling.LANCZOS)
        montage.paste(picture,(x+(cell_w-picture.width)//2,y))
        draw.text((x+7,y+cell_h+4),f'{role} · {frame/timing["fps"]:.2f}s',font=font,fill='#E9F8FF')
    name='compact-contact.webp' if target is None else f'targeted-{target}.webp'
    montage.save(folder/name,quality=84)
    save((folder/name).with_suffix('.json'),{'previewSha256':proof['sha256'],'mode':'compact' if target is None else 'targeted',
         'size':list(montage.size),'frames':selection,'crop':crop,'imageSha256':sha(folder/name),
         'semanticQAStillRequired':True})
    return folder/name

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('delivery',type=Path)
    parser.add_argument('--target-frame',type=int)
    parser.add_argument('--crop',type=int,nargs=4)
    args=parser.parse_args()
    print(review(args.delivery,args.target_frame,args.crop))
