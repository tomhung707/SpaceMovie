"""Deterministic original scores. Each piece has its own motif, meter and orchestration."""
from dataclasses import dataclass
from pathlib import Path
import math
import wave

import numpy as np

RATE=48_000
TAU=2*np.pi

@dataclass(frozen=True)
class Score:
    name: str
    mood: str
    bpm: int
    beats: int
    form: str
    chords: tuple
    instruments: tuple
    style: str

SCORES={
    'orbital-ink': Score('Orbital Ink','cosmic curiosity',94,4,'AABA with final question',(
        (45,52,59,60,64),(43,50,57,62,66),(41,48,55,57,60),(40,47,55,59,62),
        (38,45,53,57,60),(43,50,55,59,64),(41,48,57,60,64),(45,52,60,62,69)),
        ('felt','glassy pluck','soft filtered bass'),'syncopated pluck'),
    'spectral-traces': Score('Spectral Traces','scientific discovery',117,5,'Asymmetric A/B exchange and ascending answer',(
        (50,57,62,65,69),(46,53,58,62,65),(45,52,55,59,64),(48,55,60,64,67),
        (43,50,57,59,62),(41,48,53,57,60),(45,52,57,60,64),(50,57,64,65,69)),
        ('wooden mallet','pin percussion','answering felt keys'),'five beat discovery'),
    'quiet-aperture': Score('Quiet Aperture','mystery',72,4,'Drone with interrupted answers and open last chord',(
        (38,45,50,53),(38,44,49,55),(38,45,51,57),(38,43,50,56),
        (41,48,53,60),(39,46,49,55),(38,45,52,58),(38,45,52,57)),
        ('bowed glass','sparse sine bell','low suspended drone'),'silent gaps'),
    'through-the-cloud-deck': Score('Through the Cloud Deck','adventure',126,6,'Two climbing six-eighth figures then a half-time bridge',(
        (40,47,52,55,59),(43,50,55,59,62),(38,45,50,54,57),(45,52,55,60,64),
        (36,43,48,55,60),(40,47,52,57,62),(47,54,59,62,66),(40,47,52,55,59)),
        ('reed','pulse bass','brush percussion'),'compound meter'),
    'inverse-square': Score('Inverse Square','tension and danger',112,4,'Close pulse, widening release, unresolved cadence',(
        (38,45,50,53),(37,44,49,56),(35,42,47,54),(36,43,48,55),
        (41,48,54,57),(39,46,52,56),(37,44,51,56),(38,45,50,52)),
        ('muted string','low pulse','metal decay'),'staggered three-three-two'),
    'the-tidal-clock': Score('The Tidal Clock','calm wonder',81,3,'Waltz question and sustained plagal answer',(
        (48,55,60,64,67),(45,52,57,60,64),(41,48,53,57,60),(43,50,55,59,65),
        (40,47,52,55,59),(45,52,57,60,64),(41,48,53,57,62),(48,55,60,64,67)),
        ('felt piano','breath strings','high celeste'),'waltz'),
}
MOODS={t.mood:k for k,t in SCORES.items()}

def tone(pitch, length, voice):
    n=max(8, round(length*RATE))
    t=np.arange(n,dtype=np.float64)/RATE
    f=440*2**((pitch-69)/12)
    x=t*(TAU*f)
    if voice=='pad':
        a=(np.sin(x)+.24*np.sin(x*2.003)+.16*np.sin(x*.996)+.06*np.sin(x*3.02))/1.42
        envelope=np.minimum(t/.30,1)*np.minimum(t[::-1]/.34,1)
    elif voice=='reed':
        a=(np.sin(x+.11*np.sin(TAU*5.7*t))+.32*np.sin(3*x)+.13*np.sin(5*x))/1.46
        envelope=np.minimum(t/.045,1)*np.exp(-1.4*t)*np.minimum(t[::-1]/.11,1)
    elif voice=='pluck':
        a=(np.sin(x)+.38*np.sin(2*x)*np.exp(-7*t)+.18*np.sin(3*x)*np.exp(-12*t))/1.56
        envelope=np.minimum(t/.007,1)*np.exp(-3.7*t)*np.minimum(t[::-1]/.065,1)
    elif voice=='mallet':
        a=np.sin(x)+.23*np.sin(x*3.96)*np.exp(-18*t)+.08*np.sin(x*6.14)*np.exp(-25*t)
        envelope=np.minimum(t/.003,1)*np.exp(-5*t)*np.minimum(t[::-1]/.060,1)
    elif voice=='bell':
        a=np.sin(x)+.28*np.sin(x*2.006)*np.exp(-2*t)+.14*np.sin(x*2.77)*np.exp(-3*t)
        envelope=np.minimum(t/.023,1)*np.exp(-2.3*t)*np.minimum(t[::-1]/.120,1)
    elif voice=='tick':
        a=(np.sin(x*np.exp(-7*t)+x*.7)+.23*np.sin(x*.27)+.07*np.sin(x*.61))
        envelope=np.minimum(t/.008,1)*np.exp(-24*t)*np.minimum(t[::-1]/.024,1)
    elif voice=='bass':
        a=.86*np.sin(x)+.19*np.sin(2*x)+.10*np.sin(3*x)
        envelope=np.minimum(t/.030,1)*np.exp(-1.7*t)*np.minimum(t[::-1]/.09,1)
    else:
        a=(np.sin(x)+.22*np.sin(2.001*x)*np.exp(-5*t)+.11*np.sin(3.002*x)*np.exp(-9*t))
        envelope=np.minimum(t/.010,1)*np.exp(-2.8*t)*np.minimum(t[::-1]/.10,1)
    return (a*envelope).astype(np.float32)

def pattern(name, bar, chord):
    root,*higher=chord
    middle, top=higher[-2:]
    if name=='orbital-ink':
        yield from [(0,root,2.3,'bass',.18,0),(2.75,root+12,.95,'bass',.09,0)]
        yield from [(p,n,1.25,'pluck',.15-i*.013,(-1)**i*.35) for i,(p,n) in
                    enumerate(zip((.5,1.25,2.5,3.25),(top+12,middle+12,higher[0]+12,top)))]
        yield from [(0,n,3.9,'pad',.071,i*.35-.35) for i,n in enumerate(higher[:3])]
    elif name=='spectral-traces':
        yield from [(0,root,2,'bass',.16,0),(3,root+7,1.15,'bass',.087,0)]
        motif=(top,middle,top+7,top+12) if bar%2==0 else (higher[0]+12,top+12,middle+12,top)
        yield from [(p,n,1.3,'mallet',.20 if i==0 else .145,(-1)**i*.44) for i,(p,n) in enumerate(zip((.25,1.,2.,3.5),motif))]
        yield from [(p,pitch,.27,'tick',.055,pan) for p,pitch,pan in [(.0,47,0),(2.5,64,.56),(4.5,66,-.55)]]
        yield (3,middle,1.7,'felt',.11,.27)
    elif name=='quiet-aperture':
        yield (0,root,7.3,'pad',.16,0)
        yield (1,higher[1],3.55,'pad',.092,-.36)
        if bar%4 in (1,2):
            yield (.25,top+12,2.7,'bell',.15,.32)
        if bar%4==3:
            yield (2.3,middle+12,1.8,'bell',.145,-.39)
            yield (3.1,top+7,2.2,'pad',.074,.40)
    elif name=='through-the-cloud-deck':
        yield from [(p,n,1.6,'bass',.19,0) for p,n in [(0,root),(1.5,root),(3,root+12),(4.5,root+7)]]
        notes=(middle,top,top+5,top+7) if bar%4!=3 else (top+12,middle+7,top,root+12)
        yield from [(p,n,1.12,'reed',.155,(-1)**i*.36) for i,(p,n) in enumerate(zip((.75,1.5,3.25,4.7),notes))]
        yield from [(p,51 if p in (0,3) else 83,.32,'tick',.118 if p in (0,3) else .025,0 if p in (0,3) else .54)
                    for p in (0,1,2,3,4,5)]
        yield (.05,higher[0],5.8,'pad',.086,-.39)
    elif name=='inverse-square':
        yield from [(p,root if p<2.8 else root+12,.95,'bass',.21 if p==0 else .14,0) for p in (0,1.5,3)]
        yield from [(p,42,.25,'tick',.095,0) for p in (0,1.5,3)]
        yield from [(0,n,4.,'pad',.105,(-1)**i*.40) for i,n in enumerate(higher[:2])]
        if 2<=bar%8<=5:
            yield (2.8,top+19,2.5,'bell',.13,.25)
        if bar%4==3:
            yield (3.55,middle+12,1.6,'mallet',.091,-.45)
    else:
        yield (0,root,2.65,'felt',.18,-.17)
        yield from [(p,n,1.82,'felt',.15,(-1)**i*.30) for i,(p,n) in enumerate(zip((.0,.75,1.5,2.25),(higher[0],middle,top,top+12)))]
        if bar%4 in (2,3):
            yield (1,middle+12,2.9,'bell',.092,.46)
        yield (0,higher[1],4.05,'pad',.09,-.36)

def synthesize(name,seconds=64):
    score=SCORES[name]
    audio=np.zeros((round(seconds*RATE),2),dtype=np.float32)
    beat=60/score.bpm
    bars=math.ceil(seconds/(beat*score.beats))
    for bar in range(bars):
        weight=(.82,.95,1.02,1.06)[min(3,bar*4//bars)]
        if bar>=bars-2:weight*=.88
        for offset,pitch,duration,voice,gain,pan in pattern(name,bar,score.chords[bar%len(score.chords)]):
            start=round((bar*score.beats+offset)*beat*RATE)
            signal=tone(pitch,duration*beat,voice)*gain*weight
            for delay,echo in [(0,1),(round(beat*.61*RATE),.16),(round(beat*1.27*RATE),.085)]:
                first=start+delay
                count=max(0,min(signal.size,len(audio)-first))
                if not count:continue
                angle=(1+(pan if delay==0 else -pan))*np.pi/4
                audio[first:first+count]+=signal[:count,None]*echo*np.array([np.cos(angle),np.sin(angle)])
    fade=min(RATE*2,len(audio)//6)
    audio[:fade//2]*=np.linspace(0,1,fade//2)[:,None]
    audio[-fade:]*=np.linspace(1,0,fade)[:,None]
    audio*=.82/max(.82,np.abs(audio).max())
    return audio

def wav(path: Path,audio):
    with wave.open(str(path),'wb') as out:
        out.setnchannels(2)
        out.setsampwidth(2)
        out.setframerate(RATE)
        out.writeframes(np.round(np.clip(audio,-1,1)*32767).astype('<i2').tobytes())

