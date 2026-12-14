"""Experimental topic-to-preview runner for a researched brief supplied by the production skill."""
import argparse
import hashlib
import os
import re
import shutil
import sys
from pathlib import Path
from paths import HERE, ROOT, STUDIO, CACHE, OUT, checkout_text_fingerprints, read, save, sha, measured, route_lock
from render import render

sys.path.insert(0,str(HERE.parent/'phase15/episodes'))
import production as locked
from delivery import PREVIEW

def bounded(name,limit,*argv):
    if measured(name,limit,list(map(str,argv))):
        raise RuntimeError(name+' failed. Check corresponding log.')

def creative_runtime_sha():
    digest=hashlib.sha256()
    groups=('phase14b','phase14c','phase14d','phase15')
    for p in sorted(p for name in groups for p in (HERE.parent/name).rglob('*')
                    if p.is_file() and p.suffix in ('.mjs','.tsx','.ts','.json') and '.test.' not in p.name and 'episodes' not in p.parts):
        digest.update((p.relative_to(ROOT).as_posix()+':'+sha(p)+'\n').encode())
    for p in [HERE/'page.tsx',HERE/'teaching-layer.tsx',HERE/'tunnel-motion.mjs',HERE/'direction.mjs',HERE/'certify.py']:
        digest.update((p.name+':'+sha(p)+'\n').encode())
    return digest.hexdigest()


def prepare_voice(draft,slug):
    locked.HERE=draft
    locked.BACKEND='cosmic-tomhung-'
    locked.CACHE=CACHE
    locked.resource_links()
    locked.run(slug)

V3_ORIGINATE_DIGESTS={
    'b4104980afffd2071c628b7af9ce3bbc645178e1fdf5c1e83767c594f47aeb44',
    '95db7cd503b1980bf974321ccf94c711774043b399cce0bc12c2d2643ed9d3e3',
}


# This prior implementation generated the same artifacts. Only checkpoint matching changed.
V31_ORIGINATE_DIGEST='7dd4a2539f9cb3c016e620b4f3fca8efbbc0041ba6d3313cd99924bc2a1a5ed2'
CHECKOUT_AUTHORING_FILES={p.relative_to(ROOT).as_posix():p for p in
                         [HERE/'native-subtitles.mjs',HERE/'editorial-qa.mjs']}


def preview(draft,slug,check,channel=None,*,native=False,typography=None):
    project_id='cosmic-tomhung-'+slug
    project=ROOT/'projects'/project_id
    source=ROOT/'out'/project_id
    folder=CACHE/'planning'/slug if check else OUT/project_id
    output_name=Path(PREVIEW).stem
    video=folder/PREVIEW
    inputs={k:draft/(slug+'-'+k+'.json') for k in ['card','research','spec','sound']}
    folder.mkdir(parents=True,exist_ok=True)
    phase=folder/'checkpoint.json'
    hashes={k:sha(v) for k,v in inputs.items()}
    if native:
        from native_backend import NativeFilm
        renderer=typography or NativeFilm
        film=renderer(draft/'film.mjs',CACHE/'native')
        hashes['native']=film.identity()
        evidence_files_native=['native-events.json','native-visual-qa.json','asset-resolution.json','film.mjs']
    else:
        hashes['creativeRuntime']=creative_runtime_sha()
        evidence_files_native=[]
    hashes['authoringRuntime']={p.relative_to(ROOT).as_posix():sha(p) for p in
        [HERE/'display-captions.mjs',HERE/'native-subtitles.mjs',HERE/'editorial-qa.mjs',HERE/'originate.py',HERE/'sound/direct.py',HERE/'sound/score.py',HERE/'sound/voice.py',
         HERE/'compile-topic.mjs',HERE.parent/'phase14c/voice-bridge.py',ROOT/'assets/audio.registry.json',ROOT/'package-lock.json']}
    if (draft/'recipes').is_dir():hashes['factoryRecipes']={p.name:sha(p) for p in sorted((draft/'recipes').glob('*.json'))}
    override=draft/'sound-override.json'
    if native and override.is_file():hashes['soundOverride']=sha(override)
    caption_edits=draft/'display-caption-edits.json'
    if native and caption_edits.is_file():hashes['displayCaptionEdits']=sha(caption_edits)
    if phase.exists():
        old=read(phase)
        previous=old.get('inputHashes',{})
        previous_originate=previous.get('authoringRuntime',{}).get('experiments/phase16/originate.py')
        authoring=checkout_text_fingerprints(previous.get('authoringRuntime',{}),hashes['authoringRuntime'],
                                              CHECKOUT_AUTHORING_FILES)
        comparable={**hashes,'authoringRuntime':authoring}
        if native:
            scene=hashes['native']
            sources=checkout_text_fingerprints(previous.get('native',{}).get('source',{}),scene['source'],
                                                {'lib/world.mjs':film.sources()['lib/world.mjs']})
            comparable['native']={**scene,'source':sources}
        if previous_originate==V31_ORIGINATE_DIGEST or (typography is None and previous_originate in V3_ORIGINATE_DIGESTS):
            authoring['experiments/phase16/originate.py']=previous_originate
        if old.get('stage')=='RENDERED' and previous==comparable and not check:
            evidence_files=['resolved-spec.json','aligned-timeline.json','music-license-gate.json','VOICE_LICENSE.json',output_name+'-render.json',
                            'subtitles.srt','display-captions.srt','subtitle-qa.json','voice-transcript.txt','master-audio.m4a','audio-qa-v2-report.json']+evidence_files_native
            if video.exists() and old['previewSha256']==sha(video) and all((folder/p).is_file() and
                    old.get('artifactSha256',{}).get(p)==sha(folder/p) for p in evidence_files):
                print('Preview checkpoint hit')
                return folder
    bounded(slug+'-decision',45,'node',HERE/'select-direction.mjs',inputs['card'],folder/'originality.json',channel or CACHE/'channel-index.json')
    planned=read(inputs['spec'])
    if planned.get('creativeRoute')!=read(folder/'originality.json')['selected']:
        raise ValueError('The authored storyboard needs the winning creativeRoute from originality.json')
    if native:
        save(folder/'resolved-spec.json',{**planned,'visualBackend':'lemo-native'})
    else:
        os.environ['TOMHUNG_FACTORY_REVIEW']=str(folder/'asset-gallery')
        args=['node',HERE.parent/'phase15/plan-spec.mjs',inputs['spec'],folder]
        if (draft/'recipes').is_dir():args.append(draft/'recipes')
        bounded(slug+'-assets',240,*args)
    receipt={'stage':'PLANNED','inputHashes':hashes,'autoPublishAllowed':False,'humanApproval':'HUMAN_REVIEW_PENDING','master':'NOT_RUN'}
    save(phase,receipt)
    if check:return folder

    prepare_voice(draft,slug)
    for f in ['script.md','source-ledger.json','claim-ledger.json','hook-plan.json','comprehension-questions.json']:
        shutil.copy2(project/f,folder/f)
    caption_args=[source/'timeline.json',folder/'resolved-spec.json',folder]
    if native and caption_edits.is_file():caption_args.append(caption_edits)
    bounded(slug+'-captions',55,'node',HERE/'display-captions.mjs',*caption_args)
    if read(folder/'subtitle-qa.json')['status']=='FAIL':
        raise ValueError('Display subtitle QA failed. Review subtitle-qa.json before rendering.')
    mix_plan=inputs['sound']
    if native:
        scene=film.prepare(read(folder/'aligned-timeline.json'),folder)
        mix_plan=folder/'native-sound-plan.json'
        settings=read(override) if override.is_file() else {}
        if set(settings)-{'mood','score','arc','muteScoreShots','muteAmbienceShots','maskingWindows'}:
            raise ValueError('Unsupported Native sound override field')
        markers=read(folder/'native-events.json')['events']
        strong={'impact','landing','reveal','zoom'}
        local_windows=sorted({0.0,.2,*[round(max(0.,event['frame']/30-.15),3)
                           for event in markers if event['kind'] in strong]})
        save(mix_plan,{**read(inputs['sound']),'maskingWindows':local_windows,**settings,
                       'events':scene['cues'],'detectLocalMasking':True})
    lines=[row['text'] for row in read(inputs['research'])['script']]
    (folder/'voice-transcript.txt').write_text('\n\n'.join(lines)+'\n',encoding='utf8')
    shutil.copy2(source/'audio-qa-v2-report.json',folder/'audio-qa-v2-report.json')
    bounded(slug+'-voice-license',110,sys.executable,'-X','utf8',HERE/'sound/voice.py','--output',folder/'VOICE_LICENSE.json',
            project/'vo.manifest.json')
    if not (Path(os.environ['TOMHUNG_SCORE_ROOT'])/'score-registry.json').exists():
        with route_lock('music-registry'):
            if not (Path(os.environ['TOMHUNG_SCORE_ROOT'])/'score-registry.json').exists():
                bounded('original-score-registry',420,sys.executable,'-X','utf8',HERE/'sound/direct.py','audition')
    bounded(slug+'-music',370,sys.executable,'-X','utf8',HERE/'sound/direct.py','mix','--donor',source,
           '--plan',mix_plan,'--out',folder,'--public-root',ROOT/'public')
    if native:
        film.render(scene,folder/'master-audio.m4a',video)
    elif render(output_name,folder/'resolved-spec.json',folder/'aligned-timeline.json',folder/'master-audio.m4a',folder):
        raise RuntimeError('Preview failed')
    bounded(slug+'-license',110,sys.executable,'-X','utf8',HERE/'sound/direct.py','bind','--out',folder,'--preview',video)
    voice=read(folder/'VOICE_LICENSE.json')['episodes'][project_id]['status']
    evidence_files=['resolved-spec.json','aligned-timeline.json','music-license-gate.json','VOICE_LICENSE.json',output_name+'-render.json',
                    'subtitles.srt','display-captions.srt','subtitle-qa.json','voice-transcript.txt','master-audio.m4a','audio-qa-v2-report.json']+evidence_files_native
    receipt.update(stage='RENDERED',previewSha256=sha(video),voiceRights=voice,artifactSha256={p:sha(folder/p) for p in evidence_files},
                   productionReport='The skill completes visual/science review and review packaging before handoff.')
    save(phase,receipt)
    return folder

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('draft',type=Path)
    p.add_argument('slug')
    p.add_argument('--plan-only',action='store_true')
    args=p.parse_args()
    if not re.fullmatch('[a-z][a-z0-9-]{2,60}',args.slug):p.error('Invalid slug')
    os.environ.setdefault('TOMHUNG_SCORE_ROOT',str(CACHE/'music'))
    with route_lock('topic-'+args.slug):preview(args.draft.resolve(),args.slug,args.plan_only)

