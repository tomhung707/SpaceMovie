"""Run independent authoring through the unchanged Native preview and QA path."""

import argparse
import contextlib
import os
from pathlib import Path
import shutil
import sys
import time
from types import SimpleNamespace

from context import ROOT
from editorial import EDITORIAL, TOPIC


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('stage',choices=('voice','preview','semantic-review','resume-review'))
    p.add_argument('--resources',type=Path,required=True)
    p.add_argument('--side',choices=('A','B','C'),default='A')
    p.add_argument('--work-root',type=Path,default=ROOT/'.cache/phase20b-production')
    p.add_argument('--common',type=Path)
    p.add_argument('--editorial',type=Path,help='Use a frozen common editorial brief for a new paired study')
    p.add_argument('--film',type=Path)
    p.add_argument('--phrases',type=Path)
    p.add_argument('--evidence',type=Path)
    args=p.parse_args()
    root=args.work_root.resolve()
    common=args.common.resolve() if args.common else root/'common'
    if args.stage=='voice' and args.common:
        p.error('Use a fresh local common directory for voice synthesis')
    case=root/args.side
    cache=common if args.stage=='voice' else case/'topic-cache'
    os.environ.update(TOMHUNG_RESOURCE_ROOT=str(args.resources.resolve()),TOMHUNG_TOPIC_CACHE=str(cache),
                      TOMHUNG_TOPIC_OUT=str(case/'deliveries'),TOMHUNG_MIX_STORAGE=str(case/'mix-storage'),
                      TOMHUNG_SCORE_ROOT=str(args.resources.resolve()/'.cache/tomhung-production/music'))
    sys.path.insert(0,str(ROOT/'experiments/phase16'))
    from paths import read, save, sha
    from topic import TypographyFilm, process, topic_id
    from cache_review import production_inputs, stamp, use_or_recover
    import originate

    editorial_input=read(args.editorial) if args.editorial else EDITORIAL
    topic=editorial_input['topic'] if args.editorial else TOPIC

    slug=topic_id(topic)+'-lemo'
    draft=cache/'topics'/slug
    folder_path=case/'deliveries'/('cosmic-tomhung-'+slug)
    snapshot=case/'review-fingerprint.json'
    def private_fingerprint():
        return TypographyFilm(draft/'film.mjs',cache/'native').identity()
    if args.stage=='semantic-review':
        process(topic,SimpleNamespace(stage=args.stage,visual_backend='lemo-native',evidence=args.evidence))
        try:
            process(topic,SimpleNamespace(stage='master-preflight',visual_backend='lemo-native'))
        except ValueError as error:
            if str(error)!='HUMAN_REVIEW_PENDING':
                raise
            print(args.side,'HUMAN_REVIEW_PENDING · Master correctly blocked',flush=True)
        else:
            raise ValueError('Unapproved benchmark bypassed master preflight')
        save(snapshot,stamp(folder_path,production_inputs(draft),private_fingerprint()))
        return
    target = common if args.stage=='voice' else case
    target.mkdir(parents=True,exist_ok=True)
    existing=len(list(target.glob(f'{args.stage}-*.log')))
    log=target/f'{args.stage}-{existing+1}.log'
    start=time.perf_counter()
    folder=None
    failure=None
    decision=None
    with log.open('w',encoding='utf8',buffering=1) as sink,contextlib.redirect_stdout(sink),contextlib.redirect_stderr(sink):
        try:
            process(topic,SimpleNamespace(stage='init',visual_backend='lemo-native'))
            if args.stage=='voice':
                save(draft/'editorial.json',editorial_input)
                process(topic,SimpleNamespace(stage='voice',visual_backend='lemo-native'))
                if args.editorial:
                    donor=ROOT/'out'/('cosmic-tomhung-'+slug)
                    save(common/(slug+'-audio-receipt.json'),{'timelineSha256':sha(donor/'timeline.json'),
                         'audioSha256':sha(donor/'master-audio.m4a')})
            elif args.stage=='preview':
                editorial=read(common/'topics'/slug/'editorial.json')
                if args.phrases:
                    phrases=read(args.phrases)
                    for beat in editorial['beats']:
                        beat['displayPhrases']=phrases[beat['id']]
                save(draft/'editorial.json',editorial)
                shutil.copyfile(args.film.resolve(),draft/'film.mjs')
            if args.stage in ('preview','resume-review'):
                donor=ROOT/'out'/('cosmic-tomhung-'+slug)
                receipt=read(common/(slug+'-audio-receipt.json'))
                frozen=common/'topics'/slug

                def use_donor(ticket,name):
                    if (name!=slug or sha(ticket/(name+'-research.json'))!=sha(frozen/(name+'-research.json'))
                            or sha(donor/'timeline.json')!=receipt['timelineSha256']
                            or sha(donor/'master-audio.m4a')!=receipt['audioSha256']):
                        raise ValueError('The common voice, timing or research input changed')
                originate.prepare_voice=use_donor
                if args.stage=='preview':
                    folder=process(topic,SimpleNamespace(stage='preview',visual_backend='lemo-native'))
                else:
                    try:
                        old=read(snapshot)
                    except (ValueError,OSError):
                        old=None
                    decision=use_or_recover(folder_path,old,production_inputs(draft),private_fingerprint(),
                              lambda:process(topic,SimpleNamespace(stage='resume',visual_backend='lemo-native')))
                    folder=folder_path
                    print({'privateReviewCacheHit':decision['cacheHit'],'reason':decision['reason']},flush=True)
        except Exception as error:
            import traceback
            traceback.print_exc()
            failure=error
    result={'side':args.side,'stage':args.stage,'status':'FAIL' if failure else 'PASS',
            'wallSeconds':round(time.perf_counter()-start,3),'logBytes':log.stat().st_size,
            'log':log.name,'attempt':existing+1}
    if folder:
        evidence=read(folder/'preview-evidence.json')
        resumed=bool(decision and decision['cacheHit'])
        picture_reused=resumed or 'Preview checkpoint hit' in log.read_text(encoding='utf8')
        result.update(output=folder.name,nativeRenderSeconds=0 if picture_reused else evidence['render']['renderWallSeconds'],
                      cacheHits=len(evidence['render']['shotCache']) if picture_reused else sum(x['cacheHit'] for x in evidence['render']['shotCache']),
                      warningCount=sum(evidence['visualWarnings'].values())+len(evidence['caption'].get('fastReading',[]))
                                   +int(evidence['audioAlignment']=='AUDIO_QA_INCOMPLETE'),audioAlignment=evidence['audioAlignment'],
                      previewSha256=evidence['sha256'])
        if decision is not None:
            result['privateReviewCacheHit']=resumed
    save(target/f'{args.stage}-{existing+1}-performance.json',result)
    print(result,flush=True)
    if failure:
        print('\n'.join(log.read_text(encoding='utf8').splitlines()[-20:]),file=sys.stderr)
        raise SystemExit(1)


if __name__=='__main__':
    main()
