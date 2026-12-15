"""Compare four readings using the same cached real speech and measured quiet spans."""
import argparse
import hashlib
import json
import math
from pathlib import Path
import re
import subprocess
import time
import unicodedata
import wave

import numpy as np
from scipy.signal import correlate

from director import audio_key

NAMES={'A':'original','B':'fast-natural','C':'dynamic-storyteller','D':'high-energy'}
SETS=(
 ('Hook và hài',11,('s01_hook','s06_ending'),('HOOK','PUNCHLINE')),
 ('Giải thích có số',1,('s02_orbit','s03_spin'),('EXPLANATION','COMPARISON')),
 ('Hồi hộp và reveal',4,('s01_hook','s03_rim'),('SUSPENSE','REVEAL')),
)
TEMPOS={'B':(1.10,1.10,1.10),'C':(1.16,1.18,1.08),'D':(1.22,1.25,1.13)}
RATE_HZ=24000


def read(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'))


def write(path,value):
    Path(path).write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf8')


def sha(path):
    with Path(path).open('rb') as handle:
        return hashlib.file_digest(handle,'sha256').hexdigest()


def syllables(text):
    return len(re.findall(r"[^\W\d_]+|\d+",unicodedata.normalize('NFC',text),re.UNICODE))


def pcm(path):
    with wave.open(str(path),'rb') as wav:
        if wav.getnchannels()==1 and wav.getsampwidth()==2 and wav.getframerate()==RATE_HZ:
            return np.frombuffer(wav.readframes(wav.getnframes()),dtype='<i2').astype(np.float64)/32768
    raw=ffmpeg('-loglevel','error','-i',path,'-ac',1,'-ar',RATE_HZ,'-f','f32le','-',stdout=subprocess.PIPE).stdout
    return np.frombuffer(raw,dtype='<f4').astype(np.float64)


def save(path,audio):
    if np.max(np.abs(audio),initial=0)>=1 or not np.isfinite(audio).all():
        raise ValueError('Audio would clip or contain invalid samples')
    with wave.open(str(path),'wb') as wav:
        wav.setparams((1,2,RATE_HZ,0,'NONE','not compressed'))
        wav.writeframes(np.round(audio*32767).astype('<i2').tobytes())


def ffmpeg(*args, **options):
    return subprocess.run(['ffmpeg','-hide_banner','-nostdin',*map(str,args)],check=True,**options)


def dbfs(value):
    return 20*math.log10(max(value,1e-8))


def quiet_spans(audio,db=-42):
    hop=RATE_HZ//100
    frames=audio[:len(audio)//hop*hop].reshape(-1,hop)
    quiet=np.sqrt(np.mean(frames**2,axis=1))<10**(db/20)
    edges=np.flatnonzero(np.diff(np.r_[False,quiet,False]))
    return [(left*hop,right*hop) for left,right in zip(edges[::2],edges[1::2],strict=True) if right-left>=8]


def summary(audio,text):
    spans=quiet_spans(audio)
    durations=np.array([(b-a)*1000/RATE_HZ for a,b in spans])
    seconds=len(audio)/RATE_HZ
    ratio=float(sum(durations)/1000/seconds)
    energy=[round(dbfs(np.sqrt(np.mean(samples**2))),1) for samples in np.array_split(audio,8)]
    f0=[]
    for offset in range(0,len(audio)-960,2400):
        frame=audio[offset:offset+960]
        centered=(frame-frame.mean())*np.hanning(len(frame))
        if np.linalg.norm(centered)<.44:
            continue
        corr=correlate(centered,centered,mode='full',method='fft')[len(frame)-1:]
        lag=60+np.argmax(corr[60:301])
        if corr[lag]/corr[0]>.55:
            f0.append(RATE_HZ/lag)
    confidence='ESTIMATE_VOICED_ONLY' if len(f0)>=15 else 'NOT_AVAILABLE'
    return {'seconds':round(seconds,3),'syllablesApprox':syllables(text),
            'syllablesPerSecond':round(syllables(text)/seconds,3),
            'activeSyllablesPerSecond':round(syllables(text)/(seconds*max(1-ratio,.01)),3),
            'silenceRatio':round(ratio,4),'silenceMedianMs':float(np.median(durations)) if len(durations) else 0,
            'silenceP95Ms':float(np.quantile(durations,.95)) if len(durations) else 0,
            'longestSilenceMs':float(max(durations,default=0)),
            'quietSpansMs':[[round(a*1000/RATE_HZ),round(b*1000/RATE_HZ)] for a,b in spans],
            'energyContourDbfs':energy,'f0Reliability':confidence,
            'f0HzP10MedianP90':[round(float(x),1) for x in np.quantile(f0,[.1,.5,.9])] if len(f0)>=15 else None}


def stretch(audio,speed):
    if len(audio)<RATE_HZ//3 or speed==1:
        return audio
    result=ffmpeg('-loglevel','error','-f','f32le','-ar',RATE_HZ,'-ac',1,'-i','-',
                  '-af',f'atempo={speed}','-f','f32le','-',input=audio.astype('<f4').tobytes(),
                  stdout=subprocess.PIPE)
    return np.frombuffer(result.stdout,dtype='<f4').astype(np.float64)


def phrase_anchors(captions):
    return [cap['endMs'] for cap in captions[:-1] if re.search(r'[.!?…]$',cap['text'].strip())
            and cap.get('confidence',0)>=.55]


def enhance(audio,utterance,variant,role):
    rate=TEMPOS[variant]
    anchors=phrase_anchors(utterance['captions'])
    # Cuts occur only inside a verified quiet region near an aligned sentence end.
    boundaries=[]
    for left,right in quiet_spans(audio,db=-47):
        mid=(left+right)/2*1000/RATE_HZ
        if right-left<RATE_HZ*.13 or not any(abs(mid-anchor)<=180 for anchor in anchors):
            continue
        guard=round(RATE_HZ*.036)
        if left<RATE_HZ*.55 or right>len(audio)-RATE_HZ*.55:
            continue
        boundaries.append((left+guard,right-guard))
    start=0
    parts=[]
    operations=[]
    for index,(left,right) in enumerate([*boundaries,(len(audio),len(audio))]):
        base=rate[0] if role in ('HOOK','REHOOK','REVEAL') else rate[1]
        if role in ('EXPLANATION','COMPARISON') and variant in ('C','D'):
            base=rate[2]
        if role=='SUSPENSE' and variant in ('C','D'):
            base=rate[0] if index==0 else rate[2]
        # Local speed yields a contrast between setup and a final punchline or number.
        if role in ('PUNCHLINE','HOOK') and variant in ('C','D') and index==len(boundaries) and index>0:
            base=rate[2]
        voice=stretch(audio[start:left],base)
        parts.append(voice)
        if left!=right:
            limit=260 if role in ('SUSPENSE','PUNCHLINE') else (155 if variant!='D' else 120)
            keep=max(0,min(right-left,round((limit-72)*RATE_HZ/1000)))
            keep_left=keep//2
            keep_right=keep-keep_left
            parts.extend((audio[left:left+keep_left],audio[right-keep_right:right]))
            operations.append({'atMs':round(left*1000/RATE_HZ),'removedMs':round((right-left-keep)*1000/RATE_HZ),'tempo':base})
        start=right
    result=np.concatenate(parts)
    return result,operations


def loudness(path):
    answer=ffmpeg('-i',path,'-af','loudnorm=I=-18:TP=-1.5:LRA=7:print_format=json','-f','null','-',
                  stdout=subprocess.DEVNULL,stderr=subprocess.PIPE).stderr.decode(errors='replace')
    data=json.loads(re.findall(r'\{[^{}]+\}',answer,re.S)[-1])
    return {'lufs':float(data['input_i']),'truePeakDbtp':float(data['input_tp'])}


def normalize(audio,temp):
    save(temp,audio)
    levels=loudness(temp)
    # Static gain, preserving the original dynamics.
    gain=min(-18-levels['lufs'],-1.5-levels['truePeakDbtp'])
    return audio*10**(gain/20),round(gain,3)


def sentence_rows(row):
    start=0
    run=[]
    result=[]
    for cap in row['captions']:
        if not run:
            start=cap['startMs']
        run.append(cap['text'])
        if re.search(r'[.!?…]$',cap['text'].strip()) or cap==row['captions'][-1]:
            end=cap['endMs']
            text=''.join(run).strip()
            result.append({'text':text,'startMs':start,'endMs':end,
                           'syllablesPerSecond':round(syllables(text)*1000/max(end-start,1),3)})
            run=[]
    return result


def originals(studio):
    audit=read(studio/'out/vu-tru-bi-an-series-audit/SERIES_AUDIT.json')
    for name,index,ids,roles in SETS:
        episode=audit['episodes'][index-1]
        manifest=read(Path(episode['projectPath'])/'vo.manifest.json')
        rows={row['shotId']:row for row in manifest['utterances']}
        frame_timeline=read(Path(episode['sourceOutPath'])/'timeline.json')
        frames={shot['id']:shot for shot in frame_timeline['shots']}
        selected=[]
        for id_,role in zip(ids,roles,strict=True):
            row=rows[id_]
            wav=studio/'public'/row['audioPath']
            if sha(wav)!=Path(row['audioPath']).stem:
                raise ValueError('Speech source checksum mismatched')
            frame=frames[id_]
            sentences=sentence_rows(row)
            padding=(frame['globalEndFrame']-frame['globalStartFrame'])*1000/frame_timeline['fps']-row['durationMs']
            confidences=[c['confidence'] for c in row['captions'] if c.get('confidence') is not None]
            selected.append((row,wav,role,{'shot':id_,'voiceSha256':sha(wav),'speed':row.get('speed'),
                          'sentenceRates':sentences,'gapsBetweenSentencesMs':[b['startMs']-a['endMs'] for a,b in zip(sentences,sentences[1:])],
                          'visualPaddingBeyondWavMs':round(padding,2),
                          'alignmentMedian':float(np.median(confidences)) if confidences else None,
                          'underConfidence055':sum(c<.55 for c in confidences)}))
        yield name,index,selected


def run(studio,output,cache):
    output.mkdir(parents=True,exist_ok=True)
    cache.mkdir(parents=True,exist_ok=True)
    profile=read(studio/'src/audio/tts/tomhung-voice-profile.json')
    tempo_version=ffmpeg('-version',capture_output=True).stdout.decode().splitlines()[0]
    tick=time.perf_counter()
    all_raw={side:[] for side in NAMES}
    text_by_side={side:[] for side in NAMES}
    trials=[]
    baseline=[]
    for index,(group,episode,utterances) in enumerate(originals(studio),1):
        original_audio=[]
        detail=[]
        for row,wav,role,proof in utterances:
            audio=pcm(wav)
            original_audio.append(audio)
            detail.append({**proof,**summary(audio,row['text'])})
        baseline.append({'group':group,'episode':episode,'shots':detail})
        text=' '.join(row['text'] for row,_,_,_ in utterances)
        for variant in NAMES:
            clips=[]
            settings=[]
            for row,wav,role,proof in utterances:
                start=time.perf_counter()
                config={'variant':variant,'role':role,'tempo':TEMPOS.get(variant),'method':'quiet-sentence-spans-v1',
                        'ffmpeg':tempo_version,'alignmentSha256':hashlib.sha256(json.dumps(row['captions'],sort_keys=True).encode()).hexdigest(),
                        'pronunciation':row.get('pronunciationMap',{}),'pcmRate':RATE_HZ}
                key=audio_key(proof['voiceSha256'],profile,profile['modelFingerprint'],row['text'],config)
                local=cache/(key+'.wav')
                record=cache/(key+'.json')
                valid=local.exists() and record.exists() and sha(local)==read(record).get('sha256')
                if valid:
                    audio=pcm(local)
                    edits=read(record)['pauseEdits']
                else:
                    source=pcm(wav)
                    audio,edits=(source,[]) if variant=='A' else enhance(source,row,variant,role)
                    save(local,audio)
                    write(record,{'sha256':sha(local),'pauseEdits':edits})
                clips.append(audio)
                settings.append({'role':role,'source':proof['voiceSha256'],'cacheKey':key,'cacheHit':valid,
                                 'processingSeconds':round(time.perf_counter()-start,4),'synthesisSeconds':0,
                                 'pauseEdits':edits,'roleTempo':TEMPOS.get(variant)})
            gap=np.zeros(round(RATE_HZ*(.24 if index==1 else .15)))
            audio=np.concatenate([clips[0],gap,clips[1]])
            calibrated,gain=normalize(audio,cache/'meter.wav')
            name=f'{variant}-{index}-section.wav'
            save(cache/name,calibrated)
            metrics=summary(calibrated,text)
            trials.append({'variant':variant,'group':group,'groupIndex':index,'audioLocalName':name,'text':text,
                           'gainDb':gain,'measuredLoudness':loudness(cache/name),'clippedSamples':0,
                           'measurements':metrics,'processing':settings})
            all_raw[variant].append(calibrated)
            text_by_side[variant].append(text)
    totals={}
    for variant,name in NAMES.items():
        combined=np.concatenate([part for i,clip in enumerate(all_raw[variant]) for part in ([clip] if not i else [np.zeros(RATE_HZ//3),clip])])
        file=output/f'{variant}-{name}.wav'
        save(file,combined)
        totals[variant]={**summary(combined,' '.join(text_by_side[variant])),'loudness':loudness(file),'sha256':sha(file)}
    baseline_speed=totals['A']['syllablesPerSecond']
    for result in totals.values():
        result['rateChangePercent']=round(100*(result['syllablesPerSecond']/baseline_speed-1),2)
        result['durationReductionPercent']=round(100*(1-result['seconds']/totals['A']['seconds']),2)
    data={'variants':totals,'trials':trials,'wallSeconds':round(time.perf_counter()-tick,3),
          'normalization':'Static gain to -18 LUFS subject to -1.5 dBTP. No pitch change.',
          'scope':'A uses untouched performance apart from loudness normalization and excerpt joins. B/C/D time-stretch and protect measured quiet boundaries.',
          'tokenUsage':'NOT_AVAILABLE','voiceProfile':'Xuân Vĩnh / voice-tomhung'}
    write(output/'VOICE_COMPARISON.json',data)
    write(output/'PAUSE_ANALYSIS.json',{'baseline':baseline,'thresholdDbfs':-42,'minimumPauseMs':80,
          'silenceMethod':'10 ms RMS windows. Edit threshold -47 dBFS with 36 ms protected on both edges.'})
    print({k:(x['seconds'],x['rateChangePercent']) for k,x in totals.items()},flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--studio',type=Path,required=True)
    p.add_argument('--output',type=Path,required=True)
    p.add_argument('--cache',type=Path,required=True)
    args=p.parse_args()
    run(args.studio,args.output,args.cache)
