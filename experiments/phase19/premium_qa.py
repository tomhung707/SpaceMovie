"""Evaluate the decoded thumbnail and isolation renders, with proportion as a direction."""
from itertools import combinations

import cv2
import numpy as np
from PIL import Image


def pixels(file):
    with Image.open(file) as image:
        return np.asarray(image.convert('RGB')).astype(np.int16)


def changes(a,b):
    return np.max(np.abs(a-b),axis=2)


def mask(image):
    return np.max(np.abs(image-np.array([0,253,16])),axis=2)>36


def visible_inside(box,w,h):
    a,b,c,d=(box[k] for k in ('x','y','width','height'))
    return (max(0,min(w,a+c)-max(0,a))*max(0,min(h,b+d)-max(0,b)))/max(1,c*d)


def assess(directory,item,visual):
    id_=item['id']
    hero=pixels(directory/(id_+'.png'))
    nohost=pixels(directory/(id_+'.without-character.png'))
    solo=mask(pixels(directory/(id_+'.isolated-character.png')))
    notype=pixels(directory/(id_+'.without-title.png'))
    type_mask=mask(pixels(directory/(id_+'.isolated-title.png')))
    h,w=hero.shape[:2]
    flags=[]
    changed=changes(hero,nohost)[solo]
    show=float(np.mean(changed>24)) if changed.size else 0
    separation=float(np.mean(changed)) if changed.size else 0
    caption_diff=changes(hero,notype)[type_mask]
    text_presence=float(np.mean(caption_diff>32)) if caption_diff.size else 0
    if show<.74: flags.append('CHARACTER_OCCLUSION')
    if visual['divider'] and show<.84: flags.append('DIVIDER_CUTS_CHARACTER')
    if any(visible_inside(box,w,h)<.94 for box in visual['chars']): flags.append('UNINTENTIONAL_CHARACTER_CLIP')
    if separation<42 or not visual['chars']: flags.append('LOW_HERO_CONTRAST')
    if visual['ghost']: flags.append('BACKGROUND_GHOSTING')
    generous=max((box['height']/h for box in visual['chars']),default=0)
    art_w=max((box['width']/w for box in visual['heroes']),default=0)
    if generous<.19 and art_w<.34: flags.append('EXCESSIVE_EMPTY_SPACE')
    title_size=min((box['height']/h for box in visual['title']),default=0)
    if title_size<.048: flags.append('TEXT_TOO_SMALL')
    if any(visible_inside(box,w,h)<.995 or box['x']<w*.026 or box['x']+box['width']>w*.974
           for box in visual['title']): flags.append('TEXT_OVERFLOW')
    if text_presence<.77 or visual['overlays']: flags.append('DISTRACTING_OVERLAY')
    if not visual['fontsReady']: flags.append('FONT_LOAD_FAILED')
    outputs={}
    for crop,ratio in (('carré',1),('portrait-4-5',.8)):
        cut=round(w/ratio)
        top=max(0,(h-cut)//2)
        fraction=solo[top:top+cut].sum()/max(1,solo.sum())
        outputs[crop]={'visibleCharacterPixels':round(float(fraction),3),'cropBox':[0,top,w,top+cut],
                       'characterRecognizableApprox':bool(fraction>=.75)}
    direction='PASS' if not flags else 'FAIL'
    return {'id':id_,'status':direction,'failures':flags,'size':[w,h],
            'characterVisiblePixelFraction':round(show,3),'characterContrastPixelDelta':round(separation,2),
            'characterHeightIntent':round(generous,3),'mainArtifactWidthIntent':round(art_w,3),
            'minTitleBoxHeightPx':round(title_size*h,2),'titleVisiblePixelFraction':round(text_presence,3),
            'crops':outputs,'scienceReview':'REVIEW_PENDING' if not item.get('science') else 'EDITORIAL_SOURCE_RECORDED'}


def composition_pairs(files):
    fingerprints={}
    for id_,file in files.items():
        with Image.open(file) as image:
            absolute=image.crop((0,image.height//3,image.width,image.height*9//10))
            value=np.asarray(absolute.convert('L').resize((17,16)))
            fingerprints[id_]=(value[:,1:]>value[:,:-1]).flatten()
    return [{'a':a,'b':b,'distance':int(np.count_nonzero(fingerprints[a]!=fingerprints[b])),
             'repeated':bool(np.count_nonzero(fingerprints[a]!=fingerprints[b])<=14)}
            for a,b in combinations(fingerprints,2)]


def historical_mercury_divider(file):
    """Detect the known Phase 19 fault on the archived pixels, without stage metadata."""
    with Image.open(file) as source:
        image=np.asarray(source.convert('RGB').resize((540,960),Image.Resampling.BILINEAR))
    mono=cv2.cvtColor(image,cv2.COLOR_RGB2GRAY)
    candidates=cv2.HoughLinesP(cv2.Canny(mono,45,120),1,np.pi/180,70,minLineLength=245,maxLineGap=28)
    lines=[] if candidates is None else candidates.reshape(-1,4)
    for x1,y1,x2,y2 in lines:
        if abs(y1-y2)<220 or not .07<abs(x1-x2)/abs(y1-y2)<.25:
            continue
        counts=np.zeros(4,dtype=int)
        for y in range(500,700):
            x=round(x1+(y-y1)*(x2-x1)/(y2-y1))
            if not 12<=x<=527:
                continue
            r,g,b=image[y,x-11:x+11].T
            white=(r>199)&(g>199)&(b>185)
            yellow=(r>206)&(g>157)&(b<115)
            counts+=[white[:9].sum(),white[-9:].sum(),yellow[:9].sum(),yellow[-9:].sum()]
        white_left,white_right,crown_left,crown_right=map(int,counts)
        if white_left>220 and crown_left>100 and white_right<white_left*.08 and crown_right<crown_left*.08:
            return {'status':'FAIL','failures':['DIVIDER_CUTS_CHARACTER'],
                    'dividerLine540':[int(x1),int(y1),int(x2),int(y2)],
                    'whiteFacePixelsPerSide':[white_left,white_right],'yellowCrownPixelsPerSide':[crown_left,crown_right]}
    return {'status':'NO_DIVIDER_CUT_DETECTED','failures':[]}
