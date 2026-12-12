"""Decode entire camera reel and save timestamp-bound samples for direct visual inspection."""
import hashlib
import json
import math
import subprocess
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image,ImageDraw,ImageFont

from render_reels import REELS, REVIEW, SPECS

def review(name):
    clip=REVIEW/(name+'.mp4')
    receipt=json.loads((REVIEW/(name+'-render.json')).read_text(encoding='utf8'))
    data=json.loads((SPECS/(name+'-timeline.json')).read_text(encoding='utf8'))
    spec=json.loads((SPECS/(name+'-spec.json')).read_text(encoding='utf8'))
    metadata=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(clip)],timeout=25))
    stream=metadata['streams'][0]
    assert stream['codec_name']=='h264' and (stream['width'],stream['height'])==(540,960)
    assert len(metadata['streams'])==1
    sha=hashlib.sha256(clip.read_bytes()).hexdigest()
    assert sha==receipt['sha256']
    dst=REVIEW/'camera-stress'
    dst.mkdir(exist_ok=True)
    targets={}
    for s,shot in zip(spec['scenes'],data['shots'],strict=True):
        assert s['id']==shot['id']
        a,b=shot['globalStartFrame'],shot['globalEndFrame']
        frame_ids=[a+round((b-a-1)*f) for f in [.14,.53,.91]]
        if s.get('bridge'):
            frame_ids[0]=a+min(b-a-1,s['bridge']['frames']//2)
        for i,f in enumerate(frame_ids):
            targets[f]=(s['camera']['recipe'],i,a)
    vw,vh=98,174
    tiles_per_line=4
    tab=Image.new('RGB',(tiles_per_line*3*vw,math.ceil(len(spec['scenes'])/tiles_per_line)*(vh+26)),(7,13,23))
    draw=ImageDraw.Draw(tab)
    font=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',12)
    cap=cv2.VideoCapture(str(clip))
    assert cap.isOpened()
    rows=[];n=0;previous=None;differences=[];sheet_row=-1
    while True:
        ok,frame=cap.read()
        if not ok:break
        gray=cv2.cvtColor(cv2.resize(frame,(90,160),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2GRAY)
        if previous is not None:differences.append(float(cv2.absdiff(gray,previous).mean()))
        previous=gray
        if n in targets:
            recipe,i,start=targets[n]
            if i==0:
                sheet_row+=1
                rows.append({'recipe':recipe,'startSeconds':round(start/30,3),'sampleSeconds':[]})
            x=(sheet_row%tiles_per_line)*3*vw
            y=(sheet_row//tiles_per_line)*(vh+26)
            im=Image.fromarray(cv2.cvtColor(cv2.resize(frame,(vw,vh),interpolation=cv2.INTER_AREA),cv2.COLOR_BGR2RGB))
            tab.paste(im,(x+i*vw,y+24))
            if i==0:draw.text((x+3,y+2),f'{recipe}  {start/30:.2f} s',font=font,fill='#fee3b1')
            rows[-1]['sampleSeconds'].append(round(n/30,3))
        n+=1
    cap.release()
    assert n==data['totalFrames']==receipt['totalFrames']
    target=dst/(name+'-decoded.webp')
    tab.save(target,quality=84)
    return {'name':name,'file':clip.name,'sha256':sha,'bytes':clip.stat().st_size,'decodedFrames':n,'seconds':round(n/30,3),
            'format':'H.264 540×960 30 fps','audio':'intentional silent camera technique demonstration','cacheFrames':receipt['cached'],
            'capturedFrames':receipt['captured'],'renderWallMs':receipt['wallMs'],'maxMeanLumaChange':round(max(differences),3),
            'medianMeanLumaChange':round(float(np.median(differences)),3),'samples':rows,
            'sheet':'camera-stress/'+target.name,'sheetSha256':hashlib.sha256(target.read_bytes()).hexdigest()}

if __name__=='__main__':
    rows=[review(n) for n in sys.argv[1:] or REELS]
    (REVIEW/'camera-stress'/'camera-video-evidence.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print([(r['name'],r['decodedFrames'],r['bytes']) for r in rows])
