"""Build a single documented six-track listening reel from the rendered auditions."""
from pathlib import Path
import tempfile

from PIL import Image, ImageDraw, ImageFont
from direct import DEST, ff, load, save, sha

FONT=Path('C:/Windows/Fonts')
COLOURS=['#7198e0','#75d0ca','#9f86ba','#e6b775','#e47769','#a7bbf6']
MOOD_VI=['TÒ MÒ VŨ TRỤ','KHÁM PHÁ KHOA HỌC','BÍ ẨN',
        'PHIÊU LƯU','CĂNG THẲNG VÀ HIỂM NGUY','KỲ QUAN ÊM DỊU']

def reel():
    registry=load(DEST/'score-registry.json')
    output=DEST/'music-audition-reel.mp4'
    clips=[];timeline=[]
    fnt=lambda size,bold=False:ImageFont.truetype(str(FONT/('segoeuib.ttf' if bold else 'segoeui.ttf')),size)
    with tempfile.TemporaryDirectory(prefix='audition-',dir=DEST/'private-sources') as tmp:
        root=Path(tmp)
        for i,((slug,row),c,mood) in enumerate(zip(registry.items(),COLOURS,MOOD_VI,strict=True)):
            still=root/(slug+'.png'); segment=root/(slug+'.mp4')
            art=Image.new('RGB',(540,960),'#091021')
            d=ImageDraw.Draw(art)
            for j in range(12):
                x,y=270,660
                w=80+32*j;h=20+13*j
                d.ellipse((x-w,y-h,x+w,y+h),outline=c,width=2)
            d.text((270,304),mood,font=fnt(22,True),fill=c,anchor='mm')
            words=row['arrangement']['name'].split()
            if len(row['arrangement']['name'])>20:
                title=' '.join(words[:len(words)//2])+'\n'+' '.join(words[len(words)//2:])
            else:title=' '.join(words)
            d.multiline_text((270,377),title,font=fnt(43,True),fill='#fff4e1',anchor='mm',align='center')
            d.text((270,515),'TomHưng · Animation Studio',font=fnt(21),fill='#b4c7e2',anchor='mm')
            d.text((270,848),f"{row['bpm']} BPM · {row['arrangement']['beats']} nhịp con mỗi ô",font=fnt(17),fill='#bfcbda',anchor='mm')
            art.save(still)
            ff('-loglevel','error','-loop','1','-i',still,'-i',DEST/(slug+'.m4a'),'-t','20',
               '-map','0:v:0','-map','1:a:0','-c:v','libx264','-preset','veryfast','-tune','stillimage',
               '-r','30','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-movflags','+faststart',segment)
            clips.append(segment)
            timeline.append({'score':row['id'],'startSec':20*i,'endSec':20*i+20,'title':row['arrangement']['name']})
        concat=root/'tracks.txt'
        concat.write_text('\n'.join("file '"+p.as_posix()+"'" for p in clips),encoding='utf-8')
        ff('-loglevel','error','-f','concat','-safe','0','-i',concat,'-c','copy','-movflags','+faststart',output)
    ff('-loglevel','error','-xerror','-i',output,'-f','null','-')
    save(DEST/'music-audition-reel.json',{'segments':timeline,'sha256':sha(output),'bytes':output.stat().st_size,
          'status':'HUMAN_REVIEW_PENDING','scope':'Individual music clips are original studio synthesis. Episodic mixes are separate.'})
    print(output,output.stat().st_size,sha(output),flush=True)
if __name__=='__main__':reel()

