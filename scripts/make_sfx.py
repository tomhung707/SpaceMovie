"""Create two original sound effects; no external audio or music."""
import math, random, struct, wave
from pathlib import Path
root = Path(__file__).resolve().parents[1] / 'public' / 'sfx'
root.mkdir(parents=True, exist_ok=True)
rate=48000
def save(name, duration, sample):
    rng=random.Random(42)
    with wave.open(str(root / (name+'.wav')), 'wb') as out:
        out.setparams((1,2,rate,0,'NONE','not compressed'))
        out.writeframes(b''.join(struct.pack('<h',int(32767*max(-1,min(1,sample(i/rate,rng))))) for i in range(round(rate*duration))))
save('footstep',.13,lambda t,r: .28*math.exp(-t*42)*(math.sin(2*math.pi*(115*t-150*t*t))+.23*r.uniform(-1,1)))
save('success',.35,lambda t,r: .24*math.exp(-t*10)*min(1,t*180)*(math.sin(2*math.pi*660*t)+.35*math.sin(2*math.pi*990*t)))
