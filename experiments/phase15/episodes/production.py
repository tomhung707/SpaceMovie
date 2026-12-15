"""Prepare offline voice resources, then produce each approved benchmark through the locked local audio CLI."""
from pathlib import Path
import argparse
import hashlib
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import time

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
STUDIO = Path(os.environ.get('TOMHUNG_RESOURCE_ROOT') or ROOT.parent.parent).resolve()
CACHE = STUDIO / '.cache/phase15-run/episodes'
ROUTES = ('galaxies','mars','supernova')
BACKEND = 'cosmic-phase14c-phase15-'
BRIDGE = HERE.parents[1] / 'phase14c'
os.environ.setdefault('PHASE_SCENE_CACHE',str(CACHE))
os.environ['PYTHONUTF8'] = '1'
sys.path.insert(0,str(BRIDGE))
from measure import measured

def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

def save(path,value):
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_suffix('.pending.json')
    tmp.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    os.replace(tmp,path)

def digest(path):
    with path.open('rb') as source:
        return hashlib.file_digest(source,'sha256').hexdigest()

def resource_links():
    CACHE.mkdir(parents=True,exist_ok=True)
    for rel in ('node_modules','.venv-audio','.cache/speech-models','.cache/reference'):
        target,link=STUDIO/rel,ROOT/rel
        if link.exists():
            continue
        if not target.exists() and rel in ('node_modules','.venv-audio'):
            raise RuntimeError(f'Missing local production dependency {target}. See TOMHUNG_QUICK_START.md.')
        if not target.exists():
            continue
        link.parent.mkdir(parents=True,exist_ok=True)
        subprocess.run(['powershell','-NoProfile','-Command',
                        f"New-Item -Type Junction -Path '{link}' -Target '{target}' | Out-Null"],
                       check=True,timeout=30,cwd=ROOT)
    for rel in ('public/sfx','public/bgm','public/ambience','public/audio/phase6b'):
        if STUDIO==ROOT or not (STUDIO/rel).exists():
            continue
        result=subprocess.run(['robocopy',str(STUDIO/rel),str(ROOT/rel),
                               '/E','/XC','/XN','/XO','/R:1','/W:1'],stdout=subprocess.DEVNULL,timeout=180)
        if result.returncode>=8:
            raise RuntimeError(f'Could not restore {rel}: {result.returncode}')

def call(route,stage,timeout,argv):
    n=1
    while (CACHE/f'{route}-{stage}-{n}.json').exists():
        n+=1
    name=f'{route}-{stage}-{n}'
    if measured(name,timeout,list(map(str,argv))):
        raise RuntimeError(f'Failed {name}; see {CACHE/name}.log')
    return read(CACHE/(name+'.json'))

def load_module(name):
    spec=importlib.util.spec_from_file_location(name,BRIDGE/(name+'.py'))
    module=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def donor_files(project,out,voice):
    local=['brief.json','vo.manifest.json','script.md','source-ledger.json','claim-ledger.json','hook-plan.json',
           'comprehension-questions.json','speech-settings.json']
    compiled=['timeline.json','audio-qa-v2-report.json','sfx-event-timeline.json','master-audio.m4a',
              'stems/dialogue.wav','stems/ambience.wav']
    return [*(project/file for file in local),*(out/file for file in compiled),
            *(ROOT/'public'/row['audioPath'] for row in voice['utterances'])]


def voice_input_key(spec,research):
    runtime=[Path(__file__),BRIDGE/'voice-bridge.py',BRIDGE/'apply-events.py',ROOT/'scripts/audio/manifest.ts',
             ROOT/'scripts/audio/local.py',ROOT/'src/audio/tts/vieneu.ts',ROOT/'src/audio/tts/voices.ts',
             ROOT/'src/audio/tts/tomhung-voice-profile.json',ROOT/'assets/audio.registry.json',ROOT/'package-lock.json']
    scenes=[{key:value for key,value in scene.items() if key!='displayPhrases'} for scene in spec['scenes']]
    plan=spec['voicePerformance']
    audio_spec={**spec,'scenes':scenes,'voicePerformance':{'profile':plan['profile'],
                'keys':[segment['performanceKey'] for segment in plan['segments']]}}
    context=[audio_spec,research,*[digest(file) for file in runtime]]
    return hashlib.sha256(json.dumps(context,sort_keys=True,ensure_ascii=False).encode()).hexdigest()

def run(route):
    t=time.perf_counter()
    name=BACKEND+route
    project=ROOT/'projects'/name
    relative=project.relative_to(ROOT).as_posix()
    spec=read(HERE/f'{route}-spec.json')
    research=read(HERE/f'{route}-research.json')
    out=ROOT/'out'/name
    receipt_path=CACHE/(route+'-audio-receipt.json')
    precompiled=voice_input_key(spec,research) if spec.get('voicePerformance') else None
    if precompiled and receipt_path.is_file():
        try:
            previous=read(receipt_path)
            expected=previous.get('donorSha256',{})
            current=donor_files(project,out,read(project/'vo.manifest.json'))
            if (previous.get('voiceInputKey')==precompiled and len(current)==len(expected)
                    and all(file.stat().st_size>0 and expected.get(file.relative_to(ROOT).as_posix())==digest(file)
                            for file in current)):
                print(route,'verified voice donor checkpoint hit',flush=True)
                return
        except (OSError,ValueError,KeyError):
            pass
    checkpoints={}
    npm=['npm.cmd','run','produce','--']
    if not project.exists():
        checkpoints['init']=call(route,'init',70,npm+['init',relative,'--topic='+spec['title'],'--mode=quality'])
    load_module('voice-bridge').build(research,spec,project)
    if performance := spec.get('voicePerformance'):
        save(project/'speech-settings.json',{segment['shot']:segment['settings'] for segment in performance['segments']})
    checkpoints['preflight']=call(route,'preflight',90,npm+['--preflight','--project='+relative])
    checkpoints['speech']=call(route,'speech',720,npm+['speech',relative])
    load_module('apply-events').events(spec,project)
    compile_args=npm+['compile',relative,'--audio-preset=cinematic-balanced','--bgm=tomhung-nebula-reverie']
    if route.endswith('-lemo'):
        compile_args.append('--native-donor-stems')
    checkpoints['mix']=call(route,'compile',450,compile_args)
    timeline=read(out/'timeline.json')
    voice=read(project/'vo.manifest.json')
    assert timeline['captionMode']=='cinematic' and len(voice['utterances'])==len(spec['scenes'])
    linguistic=[]
    for scene,utterance,shot in zip(spec['scenes'],voice['utterances'],timeline['shots'],strict=True):
        assert scene['id']==utterance['shotId']==shot['id'] and utterance['voiceId']=='voice-tomhung'
        tokens=utterance['captions']
        assert utterance['timingSource']=='aligned-vo'
        previous=0
        for token in tokens:
            assert token['startMs']>=previous and token['endMs']>=token['startMs'] and token['endMs']<=utterance['durationMs']+2
            previous=token['endMs']
        linguistic.append({'id':scene['id'],'durationMs':utterance['durationMs'],'lastAlignedMs':previous,
                            'wordOrPhraseCount':len(tokens),'underConfidence0_55':sum(k.get('confidence',1)<.55 for k in tokens),
                            'speechSha256':digest(ROOT/'public'/utterance['audioPath'])})
    log=(CACHE/checkpoints['speech']['log']).read_text(encoding='utf-8',errors='replace')
    result=json.loads(log[log.rindex('\n{'):])
    receipt={'project':name,'specSha256':digest(HERE/f'{route}-spec.json'),'timeline':str(out/'timeline.json'),
             'audio':str(out/'master-audio.m4a'),'audioSha256':digest(out/'master-audio.m4a'),
             'timelineSha256':digest(out/'timeline.json'),'totalFrames':timeline['totalFrames'],'fps':timeline['fps'],
             'elapsedSec':round(time.perf_counter()-t,3),'stages':checkpoints,'speechCache':result,'utterances':linguistic,
             'captionMode':'cinematic (phrase)','audioVerdict':'AUDIO_QA_INCOMPLETE','approval':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False}
    if precompiled:
        receipt.update(voiceInputKey=precompiled,donorSha256={file.relative_to(ROOT).as_posix():digest(file)
                       for file in donor_files(project,out,voice)})
    save(receipt_path,receipt)
    print(route,receipt['totalFrames'],'frames',round(receipt['elapsedSec'],2),'s',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('action',choices=('prepare','produce'))
    parser.add_argument('routes',nargs='*',default=[])
    args=parser.parse_args()
    if args.action=='prepare':
        resource_links()
    else:
        for selected in args.routes or ROUTES:
            if selected not in ROUTES:
                parser.error('Unknown benchmark route')
            run(selected)

