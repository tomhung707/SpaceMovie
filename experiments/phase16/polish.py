"""Selective Phase 16B revision using the approved narration, source shots and original scores."""
import copy
import os
import shutil
import sys

from paths import HERE,STUDIO,ROOT,CACHE,OUT,ROUTES,sha,read,save,measured
from benchmark import donor_paths,route_lock
from render import render

BASE=STUDIO/'out/phase16-review'
MIX_STORAGE=CACHE/'mix-storage'
MARKS={'galaxies':13.6,'mars':28.4,'supernova':0.0,'venus':5.8,'vacuum':39.8,'moonless':.2}

def polish(spec,route):
    spec=copy.deepcopy(spec)
    scenes=spec['scenes']
    if route=='mars':
        s=scenes[1]
        s['host']={'motion':'explain','action':'inspect-sample','side':'left','target':'rock','y':627,'scale':.45,'start':.29,'end':.78}
        if not any(e['id']=='rock' for e in s['entities']):s['host'].pop('target')
    if route=='vacuum':
        s=scenes[1]
        s['host']={'motion':'explain','action':'press-console','side':'right','y':636,'scale':.50,'start':.08,'end':.46}
    if route=='venus':
        s=scenes[0]
        s['camera']['center']=[277,415]
        s['environment']='atmosphere'
        s['entities'].extend([
            {'id':'nearHaze','asset':'interstellar-dust','position':[-1.9,-.45,1.5],'radius':1.25,'layer':2,
             'motion':[{'type':'keys','property':'opacity','keys':[{'t':0,'value':0},{'t':.54,'value':.18},{'t':1,'value':.48}]}]},
            {'id':'cloudBank','asset':'interstellar-dust','position':[2.1,1.34,-.52],'radius':1.8,'layer':2,'opacity':.3},
        ])
        for idx in (1,2,3,4):
            shot=scenes[idx]
            for e in shot['entities']:
                if e.get('asset') in ('basalt-columns','shield-volcano','rift-escarpment'):
                    e['radius']*=2.15
                    e['position'][1]-=.78
                    e['position'][2]-=.9
            shot['entities'].insert(0,{'id':'farTerrain','asset':'mountain-horizon','position':[0,-1.48,-2.7],'radius':5.5,'layer':-6,'opacity':.55})
            if idx in (1,4):
                shot['entities'].insert(1,{'id':'rimForeground','asset':'rocky-canyon','position':[2.6,-2.8,1.4],'radius':3.6,'layer':-2,'opacity':.63})
        scenes[1]['host']={'motion':'explain','action':'eva-check','side':'right','y':668,'scale':.65,'start':.18,'end':.81}
        scenes[2]['host']['screenPath']=[{'t':0,'x':414,'y':645,'scale':.60},{'t':1,'x':398,'y':634,'scale':.65}]
    return spec

def command(name,timeout,*args):
    if measured(name,timeout,list(map(str,args))):raise RuntimeError(name)

def revise(route):
    if route not in MARKS:raise ValueError(route)
    source=BASE/ROUTES[route];dest=OUT/ROUTES[route];dest.mkdir(parents=True,exist_ok=True)
    donor,project=donor_paths(route)
    spec=polish(read(source/'resolved-spec.json'),route)
    save(dest/'resolved-spec.json',spec)
    for name in ('script.md','claim-ledger.json','source-ledger.json','originality.json','science-verification.json','hook-plan.json'):
        shutil.copy2(source/name,dest/name)
    command('captions-c-'+route,45,'node',HERE/'captions.mjs',donor/'timeline.json',dest/'resolved-spec.json',dest)
    plan=read(HERE/'sound/plans'/(route+'.json'))
    plan['maskingWindows']=[MARKS[route]]
    save(dest/'mix-plan.json',plan)
    os.environ['TOMHUNG_MIX_STORAGE']=str(MIX_STORAGE)
    mix_receipt=dest/'mix-input.json'
    mix_input={'plan':sha(dest/'mix-plan.json'),'algorithm':sha(HERE/'sound/masking.py'),
               'voice':sha(donor/'stems/dialogue.wav')}
    if not (dest/'master-audio.m4a').exists() or not mix_receipt.exists() or read(mix_receipt)!=mix_input:
        command('mix-c-'+route,160,sys.executable,HERE/'sound/direct.py','mix','--donor',donor,'--plan',dest/'mix-plan.json',
                '--out',dest,'--public-root',project.parents[1]/'public')
        save(mix_receipt,mix_input)
    os.environ['PHASE_SCENE_EXISTING_FRAMES']=str(STUDIO/'.cache/phase16-run/frames')
    name=route+'-c';video=dest/(name+'.mp4')
    if render(name,dest/'resolved-spec.json',dest/'aligned-timeline.json',dest/'master-audio.m4a',dest):
        raise RuntimeError('render '+name)
    command('license-c-'+route,95,sys.executable,HERE/'sound/direct.py','bind','--out',dest,'--preview',video)
    save(dest/'checkpoint.json',{'stage':'RENDERED','previewSha256':sha(video),'audioAlignment':read(source/'preview-evidence.json')['audio']['alignmentStatus'],
          'master':'NOT_RUN','autoPublishAllowed':False,'humanApproval':'HUMAN_REVIEW_PENDING'})
if __name__=='__main__':
    for route in sys.argv[1:] or ROUTES:
        with route_lock(route):revise(route)

