"""Momentary voice-priority bus repair with signal evidence."""
import numpy as np

def db(x):
    return round(float(20*np.log10(max(x,1e-9))),2)

def phone(x,rate):
    w=np.hanning(len(x));mono=x.mean(axis=1)*w
    bins=np.fft.rfftfreq(len(x),1/rate)
    f=np.fft.rfft(mono)
    return float(np.sqrt(2*np.sum(np.abs(f[(bins>=300)&(bins<=3500)])**2)/(len(w)*sum(w*w))))

def meters(voice,others,rate):
    rms=lambda s:float(np.sqrt(np.mean(s*s)))
    return {'stereoDb':round(db(rms(voice))-db(rms(others)),2),
      'monoDb':round(db(rms(voice.mean(axis=1)))-db(rms(others.mean(axis=1))),2),
      'phoneDb':round(db(phone(voice,rate))-db(phone(others,rate)),2)}

def find_masked_windows(voice,buses,rate):
    """Find active phone-band windows where the backing still masks consonants."""
    backing=buses['music']+buses['sfx']+buses['ambience']*.68
    span,hop=round(.4*rate),round(.2*rate)
    result=[]
    for i in range(0,len(voice)-span,hop):
        lead=phone(voice[i:i+span],rate)
        if db(lead)>-33 and db(lead)-db(phone(backing[i:i+span],rate))<4.5:
            result.append(i/rate)
    return result

def duck_conflicts(voice,buses,windows,rate):
    if not windows:return []
    weights={'music':1.,'sfx':1.,'ambience':.68}
    evidence=[]
    for seconds in windows:
        i=int(seconds*rate);j=min(len(voice),i+int(.4*rate))
        if j-i<rate*.1:continue
        speaker=voice[i:j]
        slices={k:x[i:j]*weights[k] for k,x in buses.items()}
        before=meters(speaker,sum(slices.values()),rate)
        gains={k:1. for k in slices}
        if phone(speaker,rate)>=.010 and before['phoneDb']<5:
            contributions={k:phone(v,rate) for k,v in slices.items()}
            floor={'music':.14,'sfx':.21 if seconds<1 else .17,'ambience':.18}
            for step in range(18):
                if meters(speaker,sum(v*gains[k] for k,v in slices.items()),rate)['phoneDb']>=5:break
                available=[k for k in gains if gains[k]>floor[k]+.001]
                if not available:break
                key=max(available,key=lambda k:contributions[k]*gains[k])
                gains[key]=max(floor[key],gains[key]*.83)
            fade=round(.12*rate);a=max(0,i-fade);b=min(len(voice),j+fade)
            def ramp(n):return .5-.5*np.cos(np.linspace(0,np.pi,n,endpoint=False))
            shape=np.concatenate((ramp(i-a),np.ones(j-i),1-ramp(b-j))).astype(np.float32)
            for key,gain in gains.items():
                buses[key][a:b]*=(1-(1-gain)*shape[:,None])
        measured=meters(speaker,sum(buses[k][i:j]*weights[k] for k in buses),rate)
        evidence.append({'startSec':seconds,'durationSec':round((j-i)/rate,3),'before':before,'after':measured,
          'inputBusPhoneDbfs':{k:db(phone(v,rate)) for k,v in slices.items()},'voicePhoneDbfs':db(phone(speaker,rate)),
          'gainDbByBus':{k:db(v) for k,v in gains.items()}})
    return evidence

