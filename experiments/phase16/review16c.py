"""Selective Phase 16C review using the Phase 16B narration, AAC and frame receipts."""
import argparse
import copy
import os
from pathlib import Path
import re
import shutil
import sys

os.environ.setdefault('TOMHUNG_TOPIC_CACHE',str(Path(__file__).resolve().parents[4]/'.cache/phase16c-run'))
from paths import CACHE, HERE, ROOT, read, run, save, sha
from render import render

STUDIO = ROOT.parents[1]
BASE = STUDIO/'out/phase16b-review'
REVIEW = STUDIO/'out/phase16c-review'
BASE_FRAMES = STUDIO/'.cache/phase16b-run/frames'
TUNNEL = 'topic-2b283609cf'
SKY = 'topic-7b3617952a'
NIGHT = 'topic-8bf50dc8f9'
EDIT = read(HERE/'phase16c-caption-edits.json')


def first_phrase(timeline, scene, beginning):
    shot = next(s for s in timeline['shots'] if s['id']==scene)
    page = next(p for p in shot['captionPages'] if p['text'].startswith(beginning))
    return shot['globalStartFrame']+page['startFrame']


def original_script(path, timeline):
    parts=re.split(r'^## (s\d+_\w+)\s*$',path.read_text(encoding='utf-8-sig'),flags=re.M)
    lines={parts[i]:parts[i+1].strip() for i in range(1,len(parts),2)}
    assert list(lines)==[s['id'] for s in timeline['shots']],path
    return lines


def revise(spec, timeline, episode):
    final = copy.deepcopy(spec)
    scenes = {s['id']:s for s in final['scenes']}

    def layer(scene_id, kind, **extra):
        scene=scenes[scene_id]
        scene['teaching']={'kind':kind,**extra}
        return scene

    if episode==TUNNEL:
        mouth=layer('s02_fall','tunnel-mouth')
        center=layer('s03_center','tunnel-center',cueFrame=first_phrase(timeline,'s03_center','không, nhưng'))
        end=layer('s05_return','tunnel-return',cueFrame=first_phrase(timeline,'s05_return','Nếu không ai đón'),
                  dragFrame=first_phrase(timeline,'s05_return','Nếu mất năng lượng'))
        for s in (mouth,center,end):
            s['annotations']=[]
            for e in s['entities']:
                if e['id'] in ('ball','tube','earth'):e['opacity']=0
        for e in scenes['s04_time']['annotations']:
            e['start']=.69
    elif episode==SKY:
        for sid,kind in (('s01_hook','sky-day'),('s03_scatter','sky-ray'),('s04_eye','sky-pov'),('s05_sunset','sky-sunset')):
            s=layer(sid,kind)
            if kind=='sky-ray':
                # Keep the air molecule generic. Water is not the cause of daylight blue.
                s['entities']=[e for e in s['entities'] if e['id']=='gas']
                s['entities'][0]['opacity']=0
                s['links']=[]
            s['annotations']=[{**a,'position':[270,124]} for a in s['annotations']] if kind=='sky-ray' else []
        # Retain the instrument and host in the unmodified color/prism shot.
    elif episode==NIGHT:
        for sid,kind,recipe,center in (
            ('s02_moon','moon','surface-descent',[380,300]),('s03_sun','sun','reveal-pull-back',[59,355]),
            ('s04_star','star','fast-push-in',[414,252]),('s05_deep','galaxy','nested-semantic-zoom',[170,325]),
        ):
            endpoint=[kind,'earth'] if kind in ('moon','sun') else [kind]
            s=layer(sid,'delay-'+kind,anchors=endpoint)
            s['camera'].update(recipe=recipe,center=center,rangeFactor=.99 if kind=='galaxy' else 1.04)
            s['annotations']=[{**a,'position':[270,139]} for a in s['annotations']]
            for e in s['entities']:
                if e['id']=='beam':e['opacity']=0
            s['links']=[]
    return final


def episode_paths(source):
    old=next(source.glob('*.mp4'))
    return old, REVIEW/source.relative_to(BASE), source.name


def prepare(source):
    old,dest,key=episode_paths(source)
    dest.mkdir(parents=True,exist_ok=True)
    receipt=read(source/(old.stem+'-render.json'))
    assert receipt['sha256']==sha(old)==read(source/'music-license-gate.json')['previewSha256']
    inherited=read(source/'preview-evidence.json')
    base_timeline=read(source/'aligned-timeline.json')
    base_spec=read(source/'resolved-spec.json')
    donor={'cache':str(BASE_FRAMES),'data':{'mode':'show','spec':base_spec,'timeline':base_timeline},'receipt':receipt}
    current=next(dest.glob('*.mp4'),None)
    previous=dest/'revision-state.json'
    if current and previous.exists() and read(previous).get('sha256')==sha(current):
        current_receipt=read(dest/(current.stem+'-render.json'))
        assert current_receipt['sha256']==sha(current)
        donor={'cache':str(CACHE/'frames'),'data':{'mode':'show','spec':read(dest/'resolved-spec.json'),
                                                 'timeline':read(dest/'aligned-timeline.json')},'receipt':current_receipt}
    script=original_script(source/'script.md',base_timeline)
    for name in ('script.md','source-ledger.json','claim-ledger.json','hook-plan.json','originality.json','asset-resolution.json',
                 'science-verification.json','science-visual-evidence.json','comprehension-questions.json','VOICE_LICENSE.json','music-qa.json'):
        if (source/name).exists():shutil.copy2(source/name,dest/name)
    damp_source={'id':'openstax-damping','url':'https://openstax.org/books/university-physics-volume-1/pages/15-5-damped-oscillations',
                 'publisher':'OpenStax','title':'University Physics Volume 1. Damped Oscillations','httpStatus':200,
                 'factsSupported':['An underdamped oscillator loses amplitude over time. The visualization is qualitative.']}
    if key==TUNNEL:
        ledger=read(dest/'source-ledger.json')
        ledger['sources'].append(damp_source)
        save(dest/'source-ledger.json',ledger)
        claims=read(dest/'claim-ledger.json')
        affected=next(c for c in claims['claims'] if 's05_return' in c['shotIds'])
        affected['sourceIds'].append(damp_source['id'])
        affected['sourceUrls'].append(damp_source['url'])
        save(dest/'claim-ledger.json',claims)
    (dest/'voice-transcript.txt').write_text('\n\n'.join(script.values())+'\n',encoding='utf-8')
    pinned={}
    for shot in base_timeline['shots']:
        for index,replacement in EDIT[key].get(shot['id'],{}).items():
            p=shot['captionPages'][int(index)]
            joined=isinstance(replacement,list)
            before=p['text']+(' '+shot['captionPages'][int(index)+1]['text'] if joined else '')
            pinned.setdefault(shot['id'],{})[index]={'before':before,'after':replacement[0] if joined else replacement,'joinNext':joined}
    save(dest/'editorial-caption-review.json',pinned)
    spec=revise(base_spec,base_timeline,key)
    save(dest/'resolved-spec.json',spec)
    run('node',HERE/'display-captions.mjs',source/'aligned-timeline.json',dest/'resolved-spec.json',dest,dest/'editorial-caption-review.json')
    assert (dest/'subtitles.srt').read_text(encoding='utf8')==(source/'subtitles.srt').read_text(encoding='utf8')
    save(dest/'frame-donor.private.json',donor)
    save(dest/'revision-state.json',{'beforeSha256':sha(old),'originalFile':old.name,'reviewStatus':'HUMAN_REVIEW_PENDING',
         'audioAlignment':inherited.get('audioAlignment',inherited.get('audio',{}).get('alignmentStatus','AUDIO_QA_INCOMPLETE')),
         'master':'NOT_RUN','autoPublishAllowed':False})


def finish(source):
    old,dest,key=episode_paths(source)
    name=old.stem.replace('-c','-final') if old.stem.endswith('-c') else old.stem
    video=dest/(name+'.mp4')
    receipt=dest/(name+'-render.json')
    tracked=['aligned-timeline.json','resolved-spec.json','frame-donor.private.json']
    current={f:sha(dest/f) for f in tracked}
    state=read(dest/'revision-state.json')
    previous=state.get('inputs')==current and video.exists() and receipt.exists() and state.get('sha256')==sha(video)
    if not previous:
        os.environ['TOMHUNG_REVIEW_FRAME_DONOR']=str(dest/'frame-donor.private.json')
        if render(name,dest/'resolved-spec.json',dest/'aligned-timeline.json',old,dest,stage='16c-render-'+key):
            raise RuntimeError(f'Failed rendering {key}')
    gate=read(source/'music-license-gate.json')
    sys.path.insert(0,str(HERE/'sound'))
    from direct import pcm_hash
    assert gate['status']=='PASS' and gate['previewSha256']==sha(old)
    assert gate['verifiedAacPayloadSha256']==pcm_hash(video)==pcm_hash(old)
    gate.update(previewSha256=sha(video),previousPreviewSha256=sha(old),audioPacketReuseVerified=True)
    save(dest/'music-license-gate.json',gate)
    save(dest/'revision-state.json',{**state,'inputs':current,'sha256':sha(video),'stage':'RENDERED'})
    from certify import verify,local_bundle
    proof=verify(dest,video)
    proof['audioAlignment']=state['audioAlignment']
    proof['originalAudioPayloadSha256']=gate['verifiedAacPayloadSha256']
    save(dest/'preview-evidence.json',proof)
    local_bundle(dest)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('stage',choices=['prepare','render'])
    parser.add_argument('episodes',nargs='*')
    options=parser.parse_args()
    for parent in sorted(BASE.glob('**/resolved-spec.json')):
        if not options.episodes or parent.parent.name in options.episodes:
            print(options.stage,parent.parent.name,flush=True)
            (prepare if options.stage=='prepare' else finish)(parent.parent)
