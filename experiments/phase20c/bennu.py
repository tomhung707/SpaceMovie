"""Prepare a one-scene correction and compare decoded orbit evidence."""
import argparse
import hashlib
from pathlib import Path
import re
import sys

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sys.path.insert(0,str(HERE.parent/'phase20b'))
from usage import read, write

FRAMES=(941, 987, 1027)
COLOR={ 'return':('#72FFE1', '#8DF1EA', (36,276,245,456)),
        'orbit':('#E9BEFF', '#C8AEFF', (100,460,454,578)),
        'escape':('#FFD06D', '#FFD485', (347,222,512,367)) }
INK='#0B1122'


def sha(path):
    with Path(path).open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


def scene_only(source):
    start=source.index('function evidence(')
    stop=source.index('function ending(',start)
    return source[:start],source[start:stop],source[stop:]


def rgb(hex_value):
    return tuple(bytes.fromhex(hex_value[1:]))


def contrast(a,b):
    def luminance(color):
        srgb=np.array(rgb(color))/255
        linear=np.where(srgb<=.04045,srgb/12.92,((srgb+.055)/1.055)**2.4)
        return float(linear @ [.2126,.7152,.0722])
    light,dark=sorted([luminance(a),luminance(b)],reverse=True)
    return round((light+.05)/(dark+.05),3)


def decode(path, frames=FRAMES):
    video=cv2.VideoCapture(str(path))
    images={}
    try:
        for frame in frames:
            video.set(cv2.CAP_PROP_POS_FRAMES,frame)
            ok,bgr=video.read()
            if not ok:
                raise ValueError(f'Unable to decode frame {frame} in {path.name}')
            images[frame]=cv2.cvtColor(bgr,cv2.COLOR_BGR2RGB)
    finally:
        video.release()
    return images


def strip(paths, output):
    grid=Image.new('RGB',(540*len(FRAMES),610*len(paths)),'#0B1122')
    font=ImageFont.truetype(str(ROOT/'assets/fonts/phase19/bevietnampro/BeVietnamPro-Bold.ttf'),19)
    draw=ImageDraw.Draw(grid)
    results={}
    for row,(side,path) in enumerate(paths.items()):
        images=decode(path)
        results[side]={'previewSha256':sha(path),'frames':list(images)}
        for column,(frame,pixels) in enumerate(images.items()):
            x,y=540*column,610*row
            grid.paste(Image.fromarray(pixels[65:645]),(x,y))
            draw.text((x+12,y+584),f'{side} · frame {frame} · {frame/30:.2f} s',font=font,fill='white')
    grid.save(output,quality=88)
    return results


def corrected_source(original, destination):
    front,_,tail=scene_only(original.read_text(encoding='utf8'))
    replacement=(HERE/'bennu-evidence.mjs').read_text(encoding='utf8')
    destination.parent.mkdir(parents=True,exist_ok=True)
    destination.write_text(front+replacement.rstrip()+'\n\n'+tail,encoding='utf8')


def verify_source(source):
    _,evidence,_=scene_only(source)
    ratio={hue:contrast(new,INK) for hue,(new,_,_) in COLOR.items()}
    callouts=re.findall(r"caption:'([^']+)',x:(\d+),y:(\d+),w:(\d+),link:\[\[[^\]]+\],point\((\w+),[.\d]+\)\],hue:(\w+)",evidence)
    expected={'Rơi về':('back','returnHue'),'Tạm bay vòng':('orbitB','orbitHue'),'Thoát hẳn':('out','escapeHue')}
    contracts = (len(callouts)==3 and all(expected.get(caption)==(track,hue) and
                 14 <= int(x)-int(w)/2 < int(x)+int(w)/2 <= 526 and int(y)+19<650
                 for caption,x,y,w,track,hue in callouts))
    vertically_separated=len({int(row[2]) for row in callouts})==3
    safe_palette=all(color in evidence for color,_,_ in COLOR.values()) and "'#0B1122'" in evidence
    styled='stroke(d,ink,12' in evidence and 'stroke(d,hue,6' in evidence
    return {'paletteContrastAgainstUnderstroke':ratio,'labelAssociation':contracts,'verticalSeparation':vertically_separated,
            'understrokeAndThickness':styled,'contrastPass': safe_palette and min(ratio.values())>=4.5}


def pixel_counts(images, variant):
    result={}
    for frame,values in images.items():
        counts={}
        for name,(new,old,(x1,y1,x2,y2)) in COLOR.items():
            region=values[y1:y2,x1:x2].astype(np.int16)
            color=np.array(rgb(new if variant=='C' else old))
            counts[name]=int((np.max(np.abs(region-color),axis=2)<=27).sum())
        result[str(frame)]=counts
    return result


def decoded_links(image):
    # Start, midpoint and endpoint of the fixture leader lines, in native frame coordinates.
    routes={'return':((98,263),(107,299),(116,335)),
            'orbit':((286,589),(286,567),(286,546)),
            'escape':((415,205),(441,227),(468,247))}
    verdict={}
    for name,points in routes.items():
        color=np.array(rgb(COLOR[name][0]))
        has_colored_lead=[]
        for x,y in points:
            patch=image[y-7:y+8,x-7:x+8].astype(np.int16)
            has_colored_lead.append(int((np.max(np.abs(patch-color),axis=2)<=28).sum())>=3)
        verdict[name]=all(has_colored_lead)
    return verdict


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage',choices=('prepare','strip','verify'))
    parser.add_argument('--original',type=Path)
    parser.add_argument('--source',type=Path)
    parser.add_argument('--a',type=Path)
    parser.add_argument('--b',type=Path)
    parser.add_argument('--c',type=Path)
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    args.output.parent.mkdir(parents=True,exist_ok=True)
    if args.stage=='prepare':
        corrected_source(args.original,args.output)
    elif args.stage=='strip':
        records=strip({key:path for key,path in (('A',args.a),('B',args.b),('C',args.c)) if path},args.output)
        if args.b and not args.a and not args.c:
            records={'sample':records['B'],'mappedShot':'s05_evidence','scope':'three decoded crops from original B. No audio attached.',
                     'unchangedAudits':{'captionReadability':'PASS','musicLicense':'PASS','audioAlignment':'AUDIO_QA_INCOMPLETE'},
                     'requiredMeaning':'Observed debris can fall back, circle temporarily, or escape. Trajectories are qualitative.'}
        write(args.output.with_suffix('.json'),records)
    else:
        original_images=decode(args.b)
        corrected_images=decode(args.c)
        report={'original':verify_source(args.original.read_text(encoding='utf8')),
                'C':verify_source(args.source.read_text(encoding='utf8')),
                'originalPixels':pixel_counts(original_images,'B'),
                'correctedPixels':pixel_counts(corrected_images,'C'),
                'originalDecodedLinks':decoded_links(original_images[FRAMES[-1]]),
                'correctedDecodedLinks':decoded_links(corrected_images[FRAMES[-1]])}
        report['pass']=all(report['C'][key] for key in ('labelAssociation','verticalSeparation',
                                                       'understrokeAndThickness','contrastPass')) and all(
            count>=45 for count in report['correctedPixels'][str(FRAMES[-1])].values()) and all(
                report['correctedDecodedLinks'].values()) and not any(report['originalDecodedLinks'].values())
        write(args.output,report)
        if not report['pass']:
            raise SystemExit('Corrected orbit failed targeted regression')

if __name__=='__main__':
    main()
