"""Create matched A/B comparisons and the six-short highlight reel."""
from pathlib import Path
import shutil
import subprocess
from PIL import Image,ImageDraw,ImageFont
from paths import OUT,PRIOR,CACHE,PREVIOUS,ROUTES,sha,read,save,measured,run

FONT='C:/Windows/Fonts/segoeuib.ttf'
def ff(stage, limit,*args):
    rc=measured(stage,limit,['ffmpeg','-v','error','-nostdin','-y',*map(str,args)])
    if rc:raise RuntimeError(stage)

def picture(route):
    folder=OUT/ROUTES[route]
    q=read(folder/'preview-evidence.json')
    return OUT/q['file'],q

def overlay():
    target=CACHE/'split-labels.png'
    img=Image.new('RGBA',(864,798),(0,0,0,0))
    d=ImageDraw.Draw(img)
    d.rectangle((0,0,864,43),fill=(7,18,32,255))
    d.rectangle((429,0,435,798),fill=(10,20,40,255))
    for x,label in [(214,'A · PHASE 15'),(646,'B · PHASE 16')]:
        d.text((x,22),label,anchor='mm',font=ImageFont.truetype(FONT,21),fill=(242,229,190,255))
    img.save(target)
    return target

def comparison(route,marks):
    dest=OUT/'comparisons';dest.mkdir(exist_ok=True)
    b,q=picture(route)
    a=PRIOR/PREVIOUS[route]/(route+'.mp4')
    expected=read(PRIOR/'delivery-manifest.json')['contents'][f'{PREVIOUS[route]}/{a.name}']['sha256']
    assert sha(a)==expected
    original=dest/(route+'-a.mp4')
    if not original.exists():shutil.copy2(a,original)
    assert sha(original)==expected
    target=dest/(route+'-ab.mp4')
    marks['comparisons'][route]={'originalA':str(original.relative_to(OUT)), 'shaA':expected,'sourceB':q['file'],
        'shaB':q['sha256'],'comparison':str(target.relative_to(OUT)),'audio':'B only. Separate A preserves its original soundtrack.',
        'compositionRevision':2}
    if target.exists() and (dest/(route+'-ab-source.json')).exists():
        old=read(dest/(route+'-ab-source.json'))
        if old.get('shaB')==q['sha256'] and old.get('sha256')==sha(target) and old.get('compositionRevision')==2:
            marks['comparisons'][route]=old
            return
    graph='[0:v]scale=426:754,setsar=1,pad=432:798:3:43:0x071220[a];[1:v]scale=426:754,setsar=1,pad=432:798:3:43:0x071220[b];[a][b]hstack=inputs=2[s];[s][2:v]overlay=0:0[out]'
    tmp=target.with_suffix('.pending.mp4')
    ff('compare-'+route,180,'-i',original,'-i',b,'-i',overlay(),'-filter_complex',graph,'-map','[out]','-map','1:a:0',
        '-t',f"{q['decodedFrames']/30:.6f}",'-r',30,'-c:v','libx264','-crf',24,'-preset','fast','-pix_fmt','yuv420p',
        '-af','apad','-c:a','aac','-b:a','160k','-movflags','+faststart',tmp)
    tmp.replace(target)
    marks['comparisons'][route]['sha256']=sha(target)
    save(dest/(route+'-ab-source.json'),marks['comparisons'][route])

SECTIONS=[('galaxies',18.5,5.4),('mars',12.2,5.0),('supernova',16.5,5.0),
          ('venus',31.9,5.2),('vacuum',18.0,6.1),('moonless',27.5,5.8)]
def highlights(marks):
    directory=CACHE/'highlights';directory.mkdir(exist_ok=True)
    shots=[];segments=[]
    for route,start,requested in SECTIONS:
        v,q=picture(route)
        duration=min(requested,q['durationSec']-start)
        assert duration>=3
        part=directory/(route+'-'+q['sha256'][:10]+'.mp4')
        if not part.exists() or part.stat().st_size<1024:
            pending=part.with_suffix('.pending.mp4')
            ff('highlight-'+route,70,'-ss',start,'-i',v,'-t',duration,'-map','0:v:0','-map','0:a',
               '-c:v','libx264','-crf',23,'-pix_fmt','yuv420p','-preset','fast','-af',
               f'afade=t=in:d=0.12,afade=t=out:st={duration-.15:.3f}:d=0.15',
               '-c:a','aac','-b:a','160k','-ar',48000,pending)
            pending.replace(part)
        shots.append('file '+chr(39)+part.as_posix()+chr(39))
        segments.append({'route':route,'fromSec':start,'durationSec':duration,'sourceSha256':q['sha256']})
    listing=directory/'concat.txt';listing.write_text('\n'.join(shots)+'\n',encoding='utf-8')
    f=OUT/'creative-highlights.mp4';temp=f.with_suffix('.pending.mp4')
    ff('highlights-join',85,'-f','concat','-safe','0','-i',listing,'-c','copy','-movflags','+faststart',temp)
    temp.replace(f)
    marks['highlight']={'file':f.name,'sha256':sha(f),'segments':segments}

if __name__=='__main__':
    marks={'comparisons':{}}
    for route in PREVIOUS:comparison(route,marks)
    highlights(marks)
    save(OUT/'reel-evidence.json',marks)

