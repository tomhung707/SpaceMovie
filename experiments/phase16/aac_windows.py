"""Audit the actual muxed excerpts in full-band stereo, mono and phone band."""
from pathlib import Path
import numpy as np
from paths import HERE,OUT,ROUTES,read,save,run,sha
from comparisons16b import old,new,MARKS
import sys
sys.path.insert(0,str(HERE/'sound'))
from masking import phone,db

def inspect(media,start,length=.4):
    raw=run('ffmpeg','-v','error','-nostdin','-ss',f'{start:.3f}','-i',media,'-t',str(length),'-vn',
            '-ac','2','-ar','48000','-f','f32le','-',seconds=30)
    audio=np.frombuffer(raw,dtype='<f4').reshape(-1,2)
    assert len(audio)>=.36*48000
    mono=audio.mean(axis=1)
    rms=lambda x:float(np.sqrt((x*x).mean()))
    return {'stereoRmsDbfs':db(rms(audio)),'monoRmsDbfs':db(rms(mono)),
            'phoneBandDbfs':db(phone(audio,48000)),'peakDbfs':db(float(np.max(np.abs(audio))))}

if __name__=='__main__':
    values={}
    for route,offset in MARKS.items():
        a,b=old(route),new(route)
        values[route]={'offsetSec':offset,'bSha256':sha(a),'cSha256':sha(b),
          'aacDecodedB':inspect(a,offset),'aacDecodedC':inspect(b,offset),
          'stems':read(OUT/ROUTES[route]/'music-qa.json')['localMasking']}
    save(OUT/'audio-masking-qa.json',{'episodes':values,'method':'400 ms 48 kHz decoded AAC and pre-master individual bus comparison. Values are signal measurements.',
           'phoneListening':'HUMAN_REVIEW_PENDING'})

