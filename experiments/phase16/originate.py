"""Experimental topic-to-preview runner for a researched brief supplied by the production skill."""
import argparse
import os
import re
import shutil
import sys
from pathlib import Path
from paths import HERE, ROOT, STUDIO, CACHE, OUT, read, save, sha, measured
from render import render

sys.path.insert(0,str(HERE.parent/'phase15/episodes'))
import production as locked
from benchmark import route_lock

def bounded(name,limit,*argv):
    if measured(name,limit,list(map(str,argv))):
        raise RuntimeError(name+' failed. Check corresponding log.')

def preview(draft,slug,check):
    project_id='cosmic-phase14c-phase16-original-'+slug
    project=ROOT/'projects'/project_id
    source=ROOT/'out'/project_id
    folder=CACHE/'planning'/slug if check else STUDIO/'out/deliveries'/('phase16-'+slug)
    output_name=slug+'-preview'
    video=folder/(output_name+'.mp4')
    inputs={k:draft/(slug+'-'+k+'.json') for k in ['card','research','spec','sound']}
    folder.mkdir(parents=True,exist_ok=True)
    phase=folder/'checkpoint.json'
    hashes={k:sha(v) for k,v in inputs.items()}
    if phase.exists():
        old=read(phase)
        if old.get('stage')=='RENDERED' and old['inputHashes']==hashes and not check:
            if video.exists() and old['previewSha256']==sha(video):
                print('Preview checkpoint hit')
                return
    bounded(slug+'-decision',45,'node',HERE/'select-direction.mjs',inputs['card'],folder/'originality.json',OUT/'CHANNEL_MEMORY.json')
    planned=read(inputs['spec'])
    if planned.get('creativeRoute')!=read(folder/'originality.json')['selected']:
        raise ValueError('The authored storyboard needs the winning creativeRoute from originality.json')
    os.environ['TOMHUNG_FACTORY_REVIEW']=str(folder/'asset-gallery')
    args=['node',HERE.parent/'phase15/plan-spec.mjs',inputs['spec'],folder]
    if (draft/'recipes').is_dir():args.append(draft/'recipes')
    bounded(slug+'-assets',240,*args)
    receipt={'stage':'PLANNED','inputHashes':hashes,'autoPublishAllowed':False,'humanApproval':'HUMAN_REVIEW_PENDING','master':'NOT_RUN'}
    save(phase,receipt)
    if check:return

    locked.HERE=draft
    locked.BACKEND='cosmic-phase14c-phase16-original-'
    locked.CACHE=CACHE
    locked.resource_links()
    locked.run(slug)
    for f in ['script.md','source-ledger.json','claim-ledger.json','hook-plan.json','comprehension-questions.json']:
        shutil.copy2(project/f,folder/f)
    bounded(slug+'-captions',55,'node',HERE/'captions.mjs',source/'timeline.json',folder/'resolved-spec.json',folder)
    bounded(slug+'-voice-license',110,sys.executable,'-X','utf8',HERE/'sound/voice.py','--output',folder/'VOICE_LICENSE.json',
            project/'vo.manifest.json')
    if not (STUDIO/'out/phase16-review/music/score-registry.json').exists():
        bounded('phase16-original-scores',420,sys.executable,'-X','utf8',HERE/'sound/direct.py','audition')
    bounded(slug+'-music',370,sys.executable,'-X','utf8',HERE/'sound/direct.py','mix','--donor',source,
           '--plan',inputs['sound'],'--out',folder,'--public-root',ROOT/'public')
    if render(output_name,folder/'resolved-spec.json',folder/'aligned-timeline.json',folder/'master-audio.m4a',folder):
        raise RuntimeError('Preview failed')
    bounded(slug+'-license',110,sys.executable,'-X','utf8',HERE/'sound/direct.py','bind','--out',folder,'--preview',video)
    voice=read(folder/'VOICE_LICENSE.json')['episodes'][project_id]['status']
    receipt.update(stage='RENDERED',previewSha256=sha(video),voiceRights=voice,
                   productionReport='The skill completes visual/science review and review packaging before handoff.')
    save(phase,receipt)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('draft',type=Path)
    p.add_argument('slug')
    p.add_argument('--plan-only',action='store_true')
    args=p.parse_args()
    if not re.fullmatch('[a-z][a-z0-9-]{2,60}',args.slug):p.error('Invalid slug')
    with route_lock('topic-'+args.slug):preview(args.draft.resolve(),args.slug,args.plan_only)

