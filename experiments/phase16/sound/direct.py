"""Phase 16 score generation, semantic mixing and verification. Run from the studio worktree."""
import argparse
from dataclasses import asdict
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

import numpy as np

from score import SCORES, MOODS, RATE, wav, synthesize
from masking import duck_conflicts, find_masked_windows

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
STUDIO=Path(os.environ.get('TOMHUNG_RESOURCE_ROOT',ROOT)).resolve()
DEST=Path(os.environ.get('TOMHUNG_SCORE_ROOT',ROOT/'.cache/tomhung-production/music')).resolve()
SOURCES=DEST/'private-sources'
MIX_STORAGE=Path(os.environ.get('TOMHUNG_MIX_STORAGE',SOURCES/'mixes'))
MUSIC={'galaxies':'cosmic curiosity','mars':'scientific discovery','supernova':'tension and danger',
       'venus':'adventure','vacuum':'mystery','sound':'mystery','moon':'calm wonder','moonless':'calm wonder'}
DYNAMICS={
    'cosmic curiosity': [(0,.50),(.12,.90),(.66,.78),(.83,.94),(1,.58)],
    'scientific discovery': [(0,.61),(.22,.68),(.48,.91),(.75,1.),(1,.48)],
    'mystery': [(0,.69),(.20,.45),(.52,.36),(.72,1.),(1,.45)],
    'adventure': [(0,.80),(.19,.92),(.40,.67),(.76,.95),(1,.59)],
    'tension and danger': [(0,.50),(.17,.89),(.39,.62),(.58,.87),(.80,.55),(1,.33)],
    'calm wonder': [(0,.39),(.15,.54),(.42,.70),(.70,.82),(1,.58)],
}

def sha(file):
    with Path(file).open('rb') as handle:
        return hashlib.file_digest(handle,'sha256').hexdigest()

def read(file):
    return Path(file).read_bytes().decode('utf-8-sig')

def load(file):
    return json.loads(read(file))

def save(file, value):
    path=Path(file)
    with tempfile.NamedTemporaryFile(mode='w',encoding='utf-8',dir=path.parent,delete=False) as handle:
        temp=Path(handle.name)
        json.dump(value,handle,indent=2,ensure_ascii=False)
        handle.write('\n')
    try:
        os.replace(temp,path)
    finally:
        temp.unlink(missing_ok=True)

def command(args,timeout=45):
    result=subprocess.run([str(a) for a in args],capture_output=True,timeout=timeout)
    if result.returncode:
        raise RuntimeError(result.stderr.decode('utf-8',errors='replace')[-4500:])
    return result

def ff(*args, timeout=45):
    return command(['ffmpeg','-hide_banner','-nostdin','-y',*args],timeout)

def pcm_hash(media):
    return ff('-loglevel','error','-i',media,'-map','0:a:0','-c:a','copy','-f','hash','-hash','sha256','-').stdout.decode().strip().split('=')[1]

def read_audio(file):
    r=ff('-loglevel','error','-i',file,'-vn','-ac','2','-ar',RATE,'-f','f32le','-')
    return np.frombuffer(r.stdout,dtype='<f4').reshape((-1,2)).copy()

def loudness(file):
    r=ff('-i',file,'-vn','-af','loudnorm=I=-14:TP=-2:LRA=7:print_format=json','-f','null','-')
    log=r.stderr.decode('utf-8',errors='replace')
    value,_=json.JSONDecoder().raw_decode(log[log.rfind('{'):])
    return value

def checked_audio(root, file):
    f=root.resolve()/Path(file)
    if not f.resolve().is_relative_to(root.resolve()) or not f.is_file():
        raise ValueError('Missing or out-of-scope audio asset '+str(file))
    return f

def claims():
    return {name:{'id':'phase16-'+name,'path':'bgm/phase16-'+name+'.wav',
        'preview':'music/'+name+'.m4a','durationMs':64000,'bpm':t.bpm,'mood':t.mood,'trackRole':'score','loopable':False,
        'version':'1.0.0','source':'experiments/phase16/sound/score.py','license':'ORIGINAL-INTERNAL',
        'commercialRights':'VERIFIED_COMMERCIAL','licenseEvidence':'experiments/phase16/sound/RIGHTS.md#original-scores',
        'author':'Animation Studio','attribution':t.name+' — original score by Animation Studio for TomHưng.',
        'sha256':sha(SOURCES/'public/bgm'/('phase16-'+name+'.wav')),'arrangement':asdict(t),
        'usesThirdPartySamples':False} for name,t in SCORES.items()}

def audition():
    public=SOURCES/'public/bgm'
    public.mkdir(parents=True,exist_ok=True)
    for name in SCORES:
        target=public/('phase16-'+name+'.wav')
        if not target.exists():wav(target,synthesize(name))
        clip=DEST/(name+'.m4a')
        if not clip.exists():
            ff('-loglevel','error','-ss','2','-i',target,'-t','20','-af','loudnorm=I=-17:TP=-2:LRA=9,afade=t=out:st=19:d=1',
               '-ar',RATE,'-c:a','aac','-b:a','160k',clip)
        measured=loudness(clip)
        assert float(measured['input_tp'])<-.9 and -20<float(measured['input_i'])<-14
        print('AUDITION',name,measured['input_i'],measured['input_tp'],flush=True)
    registry=claims()
    for name,asset in registry.items():
        f=DEST/(name+'.m4a')
        asset['auditionSha256']=sha(f)
        asset['auditionBytes']=f.stat().st_size
        asset['auditionLufs']=float(loudness(f)['input_i'])
    save(DEST/'score-registry.json',registry)

def envelope(points, length):
    points=[(float(x),float(y)) for x,y in points]
    if points[0][0]!=0 or points[-1][0]!=1 or any(a[0]>=b[0] for a,b in zip(points,points[1:])):
        raise ValueError('Arc needs increasing positions from 0 to 1')
    if not all(0<=v<=1.2 for _,v in points):raise ValueError('Unbounded arc gain')
    return np.interp(np.arange(length)/max(1,length-1),*(zip(*points))).astype(np.float32)

def fitted(audio, length):
    if len(audio)<length:
        if len(audio)<length-RATE//15:raise ValueError(f'Stem shorter than compiled timeline: {len(audio)} vs {length}')
        return np.pad(audio,((0,length-len(audio)),(0,0)))
    return audio[:length]

def rms(audio):
    return np.sqrt(np.mean(np.square(audio), dtype=np.float64))

def relative(audio, reference):
    return round(float(20*np.log10(max(1e-9,rms(audio))/max(1e-9,rms(reference)))),2)

def mute_ranges(channel, ranges, fade=.08):
    for start,end in ranges:
        first,last=int(start*RATE),int(end*RATE)
        if not 0<=first<last<=len(channel):raise ValueError('Mute range is outside timeline')
        ramp=min(round(RATE*fade),(last-first)//2)
        channel[first:first+ramp]*=np.linspace(1,0,ramp)[:,None]
        channel[first+ramp:last-ramp]=0
        channel[last-ramp:last]*=np.linspace(0,1,ramp)[:,None]

def shot_mutes(timeline, regions):
    result=[]
    shots={s['id']:s for s in timeline['shots']}
    for region in regions:
        shot=shots[region['shot']]
        first,stop=shot['globalStartFrame'],shot['globalEndFrame']
        start,end=region['range']
        if not 0<=start<end<=1:raise ValueError('Invalid mute fraction')
        result.append([(first+(stop-first)*start)/timeline['fps'],(first+(stop-first)*end)/timeline['fps']])
    return result

def render_effects(donor,timeline,plan,public_root,length):
    sound=load(donor/'sfx-event-timeline.json')
    entries=load(ROOT/'assets/audio.registry.json')['sfx']
    assets={entry['id']:entry for entry in entries}
    shots={s['id']:s for s in timeline['shots']}
    cues=plan.get('events',[])
    sig=next((s for s in sound['sfxTimeline'] if s['assetId'].startswith('tomhung-hook-')),None)
    if not sig:raise ValueError('Registered signature cue absent')
    source=[{'asset':sig['assetId'],'frame':sig['globalFrame'],'motivation':'signature keyword hit',
                    'gain':max(.55,float(sig['volume'])),'pan':0}]
    for cue in cues:
        shot=shots[cue['shot']]
        at=float(cue['at'])
        if not 0<=at<1 or not cue['motivation']:raise ValueError('SFX must have an action and an in-shot time')
        f=shot['globalStartFrame']+round((shot['globalEndFrame']-shot['globalStartFrame']-1)*at)
        source.append({**cue,'frame':f})
    effects=np.zeros((length,2),dtype=np.float32)
    for cue in source:
        entry=assets.get(cue['asset'])
        if not entry or entry['license'] not in ['ORIGINAL-INTERNAL','ORIGINAL-SYNTH','CC0-1.0','CC-BY-4.0','CC-BY-3.0']:
            raise ValueError('Effect missing verified asset license '+cue['asset'])
        path=checked_audio(public_root,entry['path'])
        if entry.get('sha256') and sha(path)!=entry['sha256']:
            raise ValueError('Effect asset changed '+cue['asset'])
        cue['sourceSha256']=sha(path)
        cue['license']=entry['license']
        cue['source']=entry.get('source')
        cue['credit']=entry.get('attribution') or entry.get('author')
        x=read_audio(path)
        pos=round(cue['frame']*RATE/timeline['fps'])
        span=min(len(x),length-pos)
        gain,pan=float(cue.get('gain',.35)),float(cue.get('pan',0))
        if not 0<gain<=1 or not -1<=pan<=1 or span<=0:raise ValueError('Invalid SFX bounds')
        weights=np.sqrt([1-pan,1+pan])*gain
        effects[pos:pos+span]+=x[:span]*weights
    return effects,source

def callback_compat(registry):
    return {'schemaVersion':'1.0','bgm':[{k:v for k,v in entry.items() if k not in
         ('arrangement','preview','auditionLufs','auditionBytes','auditionSha256','usesThirdPartySamples')}
          for entry in registry.values()]}

def mix(donor,plan,out,public_root):
    timeline=load(donor/'timeline.json')
    fps=timeline['fps'];total=timeline['totalFrames'];length=round(total*RATE/fps)
    mood=plan.get('mood') or MUSIC.get(plan.get('route'))
    name=plan.get('score') or MOODS.get(mood)
    index=load(DEST/'score-registry.json')
    if name not in index:raise ValueError('Unverified music ID '+str(name))
    asset=index[name]
    source=checked_audio(SOURCES/'public',asset['path'])
    if asset['commercialRights']!='VERIFIED_COMMERCIAL' or asset['sha256']!=sha(source):
        raise ValueError('Music source license or checksum mismatch')
    if fps!=30 or round(length/RATE,1)>64:raise ValueError('Phase 16 preview duration out of range')
    voice=fitted(read_audio(donor/'stems/dialogue.wav'),length)
    ambience=fitted(read_audio(donor/'stems/ambience.wav'),length)
    fx,cues=render_effects(donor,timeline,plan,public_root,length)
    bone=read_audio(source)
    bed=bone[:length].copy()
    launch=np.linspace(0,1,RATE//6)
    close=np.linspace(1,0,min(RATE,(length//6)))
    bed[:len(launch)]*=launch[:,None];bed[-len(close):]*=close[:,None]
    mood=asset['mood']; arc=plan.get('arc',DYNAMICS[mood])
    bed*=envelope(arc,length)[:,None]
    # Check 10 ms dialogue windows. This preserves music in actual rests while aligned speech gets priority.
    hop=RATE//100
    levels=np.array([rms(chunk) for chunk in np.array_split(voice,np.arange(hop,length,hop))])
    active=levels>max(.008,float(np.quantile(levels,.8))*.18)
    target=np.where(active,.39,1.)
    curve=np.empty_like(target)
    prev=0.58
    for i,next_level in enumerate(target):
        prev+=(next_level-prev)*(.43 if next_level<prev else .095)
        curve[i]=prev
    duck=np.interp(np.arange(length),np.arange(len(curve))*hop,curve).astype(np.float32)
    mask=active[np.minimum(len(active)-1,np.arange(length)//hop)]
    # Normalize score to the same target lead gap before the duck curve, allowing track character to differ.
    scale=np.clip(rms(voice)*.53/max(1e-6,rms(bed)),.06,.77)
    bed*=scale
    before=bed.copy()
    bed*=duck[:,None]
    muted_score=[*plan.get('muteScoreSec',[]),*shot_mutes(timeline,plan.get('muteScoreShots',[]))]
    muted_ambience=[*plan.get('muteAmbienceSec',[]),*shot_mutes(timeline,plan.get('muteAmbienceShots',[]))]
    mute_ranges(bed,muted_score)
    mute_ranges(ambience,muted_ambience)
    masking_buses={'music':bed,'sfx':fx,'ambience':ambience}
    local_report=duck_conflicts(voice,masking_buses,plan.get('maskingWindows',[]),RATE)
    if plan.get('detectLocalMasking'):
        detected=find_masked_windows(voice,masking_buses,RATE)
        local_report.extend(duck_conflicts(voice,masking_buses,detected,RATE))
    dialogue_peak=float(np.max(np.abs(voice)))
    assert 0<dialogue_peak<1
    gap=relative(bed[mask],voice[mask])
    if not -29<=gap<=-9:raise ValueError('Ducked episodic score out of range '+str(gap))
    masks=voice[mask];competing=(bed+fx+ambience*.68)[mask]
    masking=relative(competing,masks)
    if masking>-6:raise ValueError('Combined background masks voice '+str(masking))
    proof={'schemaVersion':'phase16-audio-1','score':asset,'arc':arc,'sfx':cues,
        'sampleRate':RATE,'durationSec':length/RATE,'sourceTimelineSha256':sha(donor/'timeline.json'),'voiceSha256':sha(donor/'stems/dialogue.wav'),
        'voicePolicyStatus':'See VOICE_LICENSE.json','soundDirection':'Motivated per-shot cues; original signature; independent BGM envelope',
        'localMasking':local_report,
        'ducking':{'attackMsApprox':20,'releaseMsApprox':110,'meanDuckedGain':float(duck[mask].mean()),
            'voiceActiveScoreRelativeDb':gap,'voiceActiveOtherBusesRelativeDb':round(masking,2),
            'scoreDuckingMeanDeltaDb':relative(bed[mask],before[mask])},
        'scoreMuteRangesSec':muted_score,'ambienceMuteRangesSec':muted_ambience,
        'humanPhoneListening':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False,'sourceCommercialRights':'VERIFIED_COMMERCIAL'}
    raw=voice+bed+ambience*.68+fx
    proof['preMasterPeakDbfs']=round(float(20*np.log10(np.abs(raw).max())),2)
    if np.abs(raw).max()>1.2:raise ValueError('Pre-master summation overload')
    raw*=.90/max(.9,np.abs(raw).max())
    out.mkdir(parents=True,exist_ok=True)
    route=plan.get('route','episode')
    key=hashlib.sha256(json.dumps(proof,sort_keys=True,ensure_ascii=False).encode('utf-8')).hexdigest()
    stash=MIX_STORAGE/key
    stash.mkdir(parents=True,exist_ok=True)
    master=stash/'master.wav'
    aac=out/'master-audio.m4a'
    wav(stash/'input.wav',raw)
    stats=loudness(stash/'input.wav')
    correction=('loudnorm=I=-14:TP=-2:LRA=7:print_format=summary:linear=true'
       f":measured_I={stats['input_i']}:measured_TP={stats['input_tp']}:measured_LRA={stats['input_lra']}"
       f":measured_thresh={stats['input_thresh']}:offset={stats['target_offset']}")
    ff('-loglevel','error','-i',stash/'input.wav','-af',correction,'-ar',RATE,'-t',f'{length/RATE:.9f}',
       '-c:a','pcm_s24le',master)
    ff('-loglevel','error','-i',master,'-af','apad','-t',f'{length/RATE:.9f}','-ar',RATE,'-c:a','aac','-b:a','192k','-movflags','+faststart',aac)
    audio=loudness(aac)
    proof['audio']={'inputI':float(audio['input_i']),'truePeakDbtp':float(audio['input_tp']),'lraLu':float(audio['input_lra']),
                    'aacPayloadSha256':pcm_hash(aac),'aacFileSha256':sha(aac),'masterSha256':sha(master)}
    if not -15<=proof['audio']['inputI']<=-13 or proof['audio']['truePeakDbtp']>-1:
        raise ValueError('AAC loudness or true peak violation '+str(proof['audio']))
    saved={**timeline,'scoreSpans':[{'assetId':asset['id'],'volume':1,'globalStartFrame':0,'globalEndFrame':total}]}
    save(stash/'timeline.json',saved)
    proof['privateMixKey']=key
    proof['route']=route
    proof['mixStatus']='AUTOMATED_PASS'
    save(out/'music-qa.json',proof)
    registry_file=SOURCES/'gate-registry.json'
    registry_data=callback_compat(index)
    if not registry_file.exists() or load(registry_file)!=registry_data:
        save(registry_file,registry_data)
    print('MIX',route,asset['id'],proof['audio'],'duck',proof['ducking'],flush=True)

def bind(out, preview):
    proof=load(out/'music-qa.json')
    aac=out/'master-audio.m4a'
    key=proof['privateMixKey']
    if not key.isascii() or len(key)!=64 or any(c not in '0123456789abcdef' for c in key):raise ValueError('Bad mix key')
    stash=MIX_STORAGE/key
    decoded=pcm_hash(preview)
    if decoded!=proof['audio']['aacPayloadSha256'] or decoded!=pcm_hash(aac) or sha(aac)!=proof['audio']['aacFileSha256']:
        raise ValueError('Video AAC does not match mixed preview')
    if sha(stash/'master.wav')!=proof['audio']['masterSha256']:raise ValueError('WAV drift')
    output=command(['node',HERE/'music-gate.ts',SOURCES,stash,preview],timeout=40)
    gate=json.loads(output.stdout)
    if gate['status']!='PASS' or gate['previewSha256']!=sha(preview):
        raise ValueError('Music License Gate blocked the active preview '+str(gate))
    save(out/'music-license-gate.json',{**gate,'verifiedAacPayloadSha256':decoded})
    print('MUSIC_LICENSE_PASS',preview.name,gate['previewSha256'],flush=True)

def main():
    cli=argparse.ArgumentParser()
    sub=cli.add_subparsers(dest='action',required=True)
    sub.add_parser('audition')
    m=sub.add_parser('mix')
    m.add_argument('--donor',required=True,type=Path)
    m.add_argument('--plan',type=Path)
    m.add_argument('--route',choices=MUSIC)
    m.add_argument('--out',required=True,type=Path)
    m.add_argument('--public-root',type=Path,default=ROOT/'public')
    b=sub.add_parser('bind')
    b.add_argument('--out',required=True,type=Path)
    b.add_argument('--preview',required=True,type=Path)
    args=cli.parse_args()
    if args.action=='audition':audition()
    elif args.action=='mix':mix(args.donor,load(args.plan) if args.plan else {'route':args.route},args.out,args.public_root)
    else:bind(args.out,args.preview)
if __name__=='__main__':
    main()

