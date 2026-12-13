"""Measure phone-band stereo-to-mono speech margin against the actual mixed preview inputs."""
import argparse
from pathlib import Path
import numpy as np

from direct import DEST, RATE, SOURCES, load, read_audio, save, sha

ROUTES=('galaxies','mars','supernova','venus','vacuum','moonless')
def db(v):
    return float(20*np.log10(max(1e-10,float(v))))

def speech_band(clip):
    # About 300 Hz-3.5 kHz estimates speech presence on a small mono speaker.
    mono=np.mean(clip,axis=1)
    taper=np.hanning(len(mono))
    spectrum=np.fft.rfft(mono*taper)
    frequency=np.fft.rfftfreq(len(mono),1/RATE)
    sub=(frequency>=300)&(frequency<=3500)
    return float(np.sqrt(np.sum(np.abs(spectrum[sub])**2)*2/len(mono)/sum(taper*taper)))

def measure(route,donor,folder=None,storage=None):
    p=folder if folder is not None else DEST/'mixes'/route
    mix_storage=storage if storage is not None else SOURCES/'mixes'
    proof=load(p/'music-qa.json')
    raw=read_audio(mix_storage/proof['privateMixKey']/'input.wav')
    voice_path=donor/'stems/dialogue.wav'
    if sha(voice_path)!=proof['voiceSha256']:raise ValueError('Voice stem changed after mixing')
    voice=read_audio(voice_path)[:len(raw)]
    if len(voice)<len(raw):voice=np.pad(voice,((0,len(raw)-len(voice)),(0,0)))
    scale=.9/max(.9,10**(proof['preMasterPeakDbfs']/20))
    backing=raw-voice*scale
    aac=read_audio(p/'master-audio.m4a')
    # The old loudnorm invocation may trim up to two silent video frames at the tail.
    # Report actual timing without mutating a mixed AAC that may already be in a preview.
    time_samples=round(proof['durationSec']*RATE)
    delta=(time_samples-len(aac))/RATE
    if abs(delta)>.075:raise ValueError('Preview AAC duration moved beyond mux tolerance')
    dropped=raw[-max(1,time_samples-len(aac)):]
    tail=db(np.sqrt(np.mean(dropped*dropped))) if delta>0 else None
    active=[]
    span=round(.4*RATE);hop=round(.2*RATE)
    for start in range(0,len(voice)-span,hop):
        stop=start+span
        speaker=speech_band(voice[start:stop]*scale)
        nonspeech=speech_band(backing[start:stop])
        if db(speaker)>-33:
            active.append((start/RATE,db(speaker)-db(nonspeech)))
    if not active:raise ValueError('Missing measurable spoken windows')
    times,ratios=zip(*active)
    value={
      'route':route,'mixAacPayloadSha256':proof['audio']['aacPayloadSha256'],
      'activeWindowCount':len(active),'medianVoiceMarginDb':round(float(np.median(ratios)),2),
      'lowest10PercentVoiceMarginDb':round(float(np.quantile(ratios,.1)),2),
      'minimumWindow':{'timeSec':times[int(np.argmin(ratios))],'voiceMarginDb':round(min(ratios),2)},
      'phoneBandHz':[300,3500],'windowMs':400,'activeSelectionDbfs':-33,
      'decodedAacDurationSec':round(len(aac)/RATE,6),'aacTailTimeDifferenceMs':round(delta*1000,2),
      'trimmedMixTailRmsDbfs':round(tail,2) if tail is not None else None,
      'status':'PASS_SIGNAL_CHECK' if min(ratios)>=4 else 'REVIEW_LOCAL_MASKING',
      'humanPhoneListening':'HUMAN_REVIEW_PENDING'}
    if folder is not None:
        value['eventWindows']=[
            {'frame':cue['frame'],'asset':cue.get('asset'),
             'nearestSpeechWindow':{'timeSec':round(t,3),'voiceMarginDb':round(r,2)} if abs(t-time)<=.25 else None}
            for cue in proof['sfx']
            for time in [cue['frame']/30]
            for t,r in [min(active,key=lambda row:abs(row[0]+.2-time))]
        ]
    if sha(p/'master-audio.m4a')!=proof['audio']['aacFileSha256']:raise ValueError('AAC changed since mix')
    return value

def main():
    cli=argparse.ArgumentParser()
    cli.add_argument('donors',type=Path,nargs=6)
    args=cli.parse_args()
    values=[measure(r,d) for r,d in zip(ROUTES,args.donors,strict=True)]
    save(DEST/'PHONE_BAND_QA.json',{'method':'400ms Hann-window band projection after digital mono sum; speech vs remaining input mix',
         'status':'HUMAN_REVIEW_PENDING','episodes':values})
    print([(r['route'],r['minimumWindow'],r['status']) for r in values])
if __name__=='__main__':main()

