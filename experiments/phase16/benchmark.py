"""Stage researched episodes, reuse a donor VO timeline, and resume a SHA-bound preview."""
import argparse
from contextlib import contextmanager
import msvcrt
import os
from pathlib import Path
import shutil
import time
from paths import HERE,ROOT,STUDIO,OUT,PRIOR,CACHE,PREVIOUS,NEW,ROUTES,sha,read,save,measured
from render import render

def donor_paths(route):
    stage='phase15-benchmark' if route in PREVIOUS else 'phase16-new-worktree'
    ID='cosmic-phase14c-'+('phase15-' if route in PREVIOUS else 'phase16-')+route
    top=STUDIO/'out'/stage
    return top/'out'/ID,top/'projects'/ID

def episode_source(route):
    if route in PREVIOUS:
        return HERE/'episodes/revisions'/(route+'-b-spec.json')
    return HERE/'episodes/new'/(route+'-spec.json')

def validate_ids(path):
    spec=read(path)
    assert spec['version']=='14c.1' and spec['title']
    ids=[s['id'] for s in spec['scenes']]
    assert len(ids)==len(set(ids)) and 4<=len(ids)<=10
    assert len({s['layout'] for s in spec['scenes']})>=3

@contextmanager
def route_lock(route):
    directory=CACHE/'locks'
    directory.mkdir(parents=True,exist_ok=True)
    with (directory/(route+'.lock')).open('a+b') as lock:
        deadline=time.monotonic()+700
        while True:
            lock.seek(0)
            try:
                msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
                break
            except OSError:
                if time.monotonic()>=deadline:
                    raise RuntimeError('Another preview is still active for '+route)
                print(route,'waiting for existing preview',flush=True)
                time.sleep(8)
        try:
            yield
        finally:
            lock.seek(0)
            msvcrt.locking(lock.fileno(),msvcrt.LK_UNLCK,1)

def prepare(route):
    target=OUT/ROUTES[route]
    target.mkdir(parents=True,exist_ok=True)
    original,project=donor_paths(route)
    spec=episode_source(route)
    validate_ids(spec)
    begun=time.perf_counter()
    os.environ['TOMHUNG_FACTORY_REVIEW']=str(OUT/'asset-gallery')
    if measured('prepare-'+route,125,['node',str(HERE.parent/'phase15/plan-spec.mjs'),str(spec),str(target),
                                    str(HERE/'episodes/revisions/recipes')]):
        raise RuntimeError('Asset resolution failed for '+route)
    if measured('captions-'+route,35,['node',str(HERE/'captions.mjs'),str(original/'timeline.json'),
                                    str(target/'resolved-spec.json'),str(target)]):
        raise RuntimeError('Caption compiler failed for '+route)
    for name in ['script.md','source-ledger.json','claim-ledger.json','hook-plan.json','comprehension-questions.json']:
        shutil.copy2(project/name,target/name)
    for name in ['audio-qa-v2-report.json','sfx-event-timeline.json']:
        shutil.copy2(original/name,target/('donor-'+name))
    save(target/'checkpoint.json',{'episode':route,'stage':'PREPARED','master':'NOT_RUN','autoPublishAllowed':False,
      'humanApproval':'HUMAN_REVIEW_PENDING','specSha256':sha(spec),'donorTimelineSha256':sha(original/'timeline.json'),
      'donorMixSha256':sha(original/'master-audio.m4a'),'alignedTimelineSha256':sha(target/'aligned-timeline.json'),
      'prepareWallSec':round(time.perf_counter()-begun,3)})
    return target

def run_preview(route,force=False,picture_only=False):
    target=OUT/ROUTES[route]
    c=target/'checkpoint.json'
    if not c.exists() or read(c)['specSha256']!=sha(episode_source(route)):
        prepare(route)
    checkpoint=read(c)
    original,_=donor_paths(route)
    name=route+('-b' if route in PREVIOUS else '')
    render_name=name+('-picture-check' if picture_only else '')
    working=target if not picture_only else CACHE/'checks'
    final=working/(render_name+'.mp4')
    music=OUT/'music/mixes'/route/'master-audio.m4a'
    if not picture_only and not music.exists():
        raise RuntimeError('Directed mix still pending '+route)
    audio=sha(music) if music.exists() and not picture_only else None
    if not force and not picture_only and final.exists() and checkpoint.get('mp4Sha256')==sha(final) and checkpoint.get('directedMixSha256')==audio:
        print(route,'preview checkpoint hit',flush=True)
        return
    if render(render_name,target/'resolved-spec.json',target/'aligned-timeline.json',
              None if picture_only else music,working):
        raise RuntimeError('Preview render failed '+route)
    if not picture_only:
        checkpoint.update(stage='RENDERED',mp4Sha256=sha(final),directedMixSha256=audio)
        save(c,checkpoint)

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('action',choices=['prepare','preview','picture-check','force'])
    p.add_argument('routes',nargs='*')
    args=p.parse_args()
    for route in args.routes or ROUTES:
        if route not in ROUTES:p.error('Unknown route '+route)
        with route_lock(route):
            if args.action=='prepare':prepare(route)
            else:run_preview(route,force=args.action=='force',picture_only=args.action=='picture-check')

