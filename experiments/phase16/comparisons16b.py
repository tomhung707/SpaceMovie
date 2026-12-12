"""Generate human review excerpts directly from the old and revised previews."""
from pathlib import Path
import shutil
from PIL import Image,ImageDraw,ImageFont
from paths import OUT,STUDIO,CACHE,ROUTES,read,sha,save,measured
from polish import MARKS
from review_evidence import thumbnail,grid

BASE=STUDIO/'out/phase16-review'
TITLE={'galaxies':'Thiên hà','mars':'Sao Hỏa','supernova':'Siêu tân tinh','venus':'Sao Kim','vacuum':'Chân không','moonless':'Mặt Trăng'}
SUB=[('mars',30.067),('supernova',19.033),('venus',32.067),('vacuum',5.333),('vacuum',50.033),('moonless',32.167)]

def ff(stage,*args):
    if measured(stage,110,['ffmpeg','-v','error','-nostdin','-y',*map(str,args)]):raise RuntimeError(stage)

def old(route):
    evidence=read(BASE/ROUTES[route]/'preview-evidence.json')
    video=BASE/evidence['file']
    assert sha(video)==evidence['sha256']
    return video

def new(route):
    return OUT/ROUTES[route]/(route+'-c.mp4')

def join(parts,name):
    concat=CACHE/(name+'.txt')
    concat.write_text('\n'.join("file '"+p.as_posix()+"'" for p in parts)+'\n',encoding='utf8')
    ff(name,'-f','concat','-safe','0','-i',concat,'-c','copy','-movflags','+faststart',OUT/(name+'.mp4'))

def comparisons():
    folder=CACHE/'comparison-tiles'
    folder.mkdir(exist_ok=True)
    font=ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf',49)
    sound=[]; specs=[]
    for route,t in MARKS.items():
        start=max(0,t-.36);seconds=2.
        for mark,v in [('B · Trước',old(route)),('C · Sau',new(route))]:
            image=Image.new('RGB',(864,486),'#091827')
            d=ImageDraw.Draw(image)
            d.text((432,209),TITLE[route],anchor='mm',font=font,fill='#fff5dd')
            d.text((432,275),f'{mark} · {t:.2f} s',anchor='mm',font=font,fill='#e7b859')
            label=folder/(route+'-'+mark[0]+'.png')
            image.save(label)
            part=label.with_suffix('.mp4')
            ff('excerpt-'+route+'-'+mark[0],'-loop',1,'-i',label,'-ss',start,'-i',v,'-t',seconds,
               '-map','0:v:0','-map','1:a:0','-r',30,'-c:v','libx264','-preset','fast','-pix_fmt','yuv420p',
               '-c:a','aac','-b:a','160k',part)
            sound.append(part)
        specs.append({'episode':route,'atSec':t,'before':sha(old(route)),'after':sha(new(route)),'audioOrder':'B then C'})
    join(sound,'audio-masking-comparison')
    pics=[]; subtitle_checks=[]
    for route,t in SUB:
        frame=round(t*30+.4*30/2)
        for tag,v in [('B',old(route)),('C',new(route))]:
            pics.append((f'{TITLE[route]} {tag} · {frame/30:.2f}s',thumbnail(v,frame,150)))
        row={'episode':route,'oldCueSec':t}
        for version,root in [('b',BASE),('c',OUT)]:
            timeline=read(root/ROUTES[route]/'aligned-timeline.json')
            point=round(t*30)+4
            pages=[{**p,'start':p['startFrame']+s['globalStartFrame'],'end':p['endFrame']+s['globalStartFrame']}
                   for s in timeline['shots'] for p in s['captionPages']]
            row[version]=next((p for p in pages if p['start']<=point<p['end']),None)
        subtitle_checks.append(row)
    grid(pics,4,(167,268),OUT/'subtitle-comparison.webp',81)
    shots=[]
    for route,sec in [('venus',5.2),('venus',10.4),('mars',6.6),('vacuum',7.4)]:
        p=folder/(route+str(sec)+'.mp4')
        ff('visual-comp-'+route+str(sec),'-ss',sec,'-i',old(route),'-ss',sec,'-i',new(route),
           '-t',3.6,'-filter_complex','[0:v]scale=354:630[a];[1:v]scale=354:630[b];[a][b]hstack[out]',
           '-map','[out]','-map','1:a:0','-r',30,'-c:v','libx264','-preset','fast','-pix_fmt','yuv420p','-c:a','aac',p)
        shots.append(p)
    join(shots,'creative-comparison')
    save(OUT/'comparisons.json',{'audio':specs,'visual':'B on left, C on right; C audio','subtitle':subtitle_checks})

if __name__=='__main__':comparisons()

