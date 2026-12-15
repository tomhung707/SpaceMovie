"""Assemble Phase 20B evidence, with explicit scope for every measured stage."""

import argparse
import hashlib
from pathlib import Path
import shutil
from zipfile import ZipFile,ZIP_DEFLATED

from cache_review import digest, stamp, target_steps, use_or_recover
from context import ROOT
from editorial import EDITORIAL, TOPIC
from usage import NA, aggregate, batch_report, episode_report, inspect_attempt, read, write
from visual import review, targeted


def file_record(path):
    return {'bytes':path.stat().st_size,'sha256':digest(path)}


def package(path, files):
    records={item.name:file_record(item) for item in files}
    with ZipFile(path,'w',ZIP_DEFLATED,compresslevel=5) as archive:
        import json
        archive.writestr('manifest.json',json.dumps(records,ensure_ascii=False,indent=2))
        for file in files:
            archive.write(file,file.name)
    with ZipFile(path) as archive:
        for name,record in records.items():
            with archive.open(name) as stream:
                if hashlib.file_digest(stream,'sha256').hexdigest()!=record['sha256']:
                    raise ValueError('Archive checksum mismatch '+name)


def cache_check(folder, case, evidence, output):
    draft=next((case/'topic-cache/topics').iterdir())
    inputs={p.name:p for p in (draft/'film.mjs',draft/'editorial.json',ROOT/'memory/production-defaults.json',
                               ROOT/'assets/audio.registry.json',ROOT/'assets/fonts/phase19/registry.json',
                               ROOT/'experiments/phase16/certify.py',ROOT/'experiments/phase16/native-subtitles.mjs',
                               ROOT/'experiments/phase17a/inspect.mjs')}
    for path in sorted((ROOT/'assets/fonts/phase19').rglob('*.ttf')):
        inputs['font/'+path.relative_to(ROOT/'assets/fonts/phase19').as_posix()]=path
    state=read(folder/'checkpoint.json')
    runtime={'native':state['inputHashes']['native'],'qa':digest(inputs['certify.py'])}
    snapshot=stamp(folder,inputs,runtime)
    recoveries=[]
    identical=use_or_recover(folder,snapshot,inputs,runtime,lambda:recoveries.append('unneeded'))
    changed=use_or_recover(folder,snapshot,inputs,{**runtime,'qa':'negative fixture'},
                           lambda:recoveries.append('run unchanged full QA'))
    if not identical['cacheHit'] or changed['cacheHit'] or recoveries!=['run unchanged full QA']:
        raise ValueError('Cache fallback failed to route invalid runtime')
    return {'identicalCheckpoint':identical,'modifiedRuntime':changed,'fingerprintedFileCount':len(snapshot['artifacts'])+len(snapshot['inputs']),
            'fallbackInvoked':True,'approvalGate':'UNCHANGED','previewSha256':evidence['sha256'],
            'editPlans':[target_steps(name) for name in ('thumbnail','title','music','caption','voice-line','shot-motion')]}


def collect(output, resources):
    output.mkdir(parents=True,exist_ok=True)
    local=ROOT/'.cache'
    smoke=resources/'.cache/phase20b-telemetry-smoke'
    smoke_report,_=inspect_attempt(smoke/'smoke.jsonl',read(smoke/'receipt.json'))
    smoke_report.update(cliVersion='0.175.0',modelObserved=NA,reasoningEffortObserved=NA,subscriptionRoute='ChatGPT',
                        quotaCapability=read(local/'phase20b-quota-capability.json'))
    write(output/'TELEMETRY_SMOKE_TEST.json',smoke_report)
    topics={}
    runtimes={}
    frames={}
    caches={}
    reviewers={}
    episode_reports=[]
    excluded=[]
    for result in sorted((local/'phase20b-authoring').glob('*/*-usage.json')):
        record=read(result)
        excluded.append({**record,'attempt':'setup-'+record['attempt'],'exclusion':'Benchmark harness selected the earlier marble fixture. Not a Bennu comparison.'})

    for side in ('A','B'):
        small=read(local/'phase20b-small'/side/f'{side}-small-usage.json')
        tests=local/'phase20b-bennu-pair'/side
        case=local/'phase20b-production'/side
        author=read(tests/(side+'-author-usage.json'))
        reviewer=read(tests/(side+'-visual-review-usage.json'))
        folder=next((case/'deliveries').glob('cosmic-tomhung-*'))
        evidence=read(folder/'preview-evidence.json')
        qa=read(folder/'qa-report.json')
        attempts=[author,reviewer]
        records=[read(p) for p in sorted(case.glob('preview-*-performance.json'))]
        warm=[]
        for file in sorted(case.glob('resume-review-*-performance.json')):
            row=read(file)
            log=(case/row['log']).read_text(encoding='utf8')
            if 'privateReviewCacheHit' not in row:
                continue
            picture_reused=row['privateReviewCacheHit'] or 'Preview checkpoint hit' in log
            warm.append({k:row[k] for k in ('wallSeconds','logBytes','privateReviewCacheHit','previewSha256')}
                        | {'pictureReused':picture_reused,'nativeRenderSeconds':0 if picture_reused else row['nativeRenderSeconds']})
        runtimes[side]={'runs':records,'totalRenderRouteWallSeconds':round(sum(row['wallSeconds'] for row in records),3),
                        'nativeRenderSecondsLast':evidence['render']['renderWallSeconds'],'coordinatorWallTime':NA,'warmRuns':warm}
        topics[side]={'small':small,'video':episode_report(TOPIC,attempts,folder),
                      'workerAuthoringAndReview':aggregate(attempts),'title':EDITORIAL['topic']}
        caches[side]={**cache_check(folder,case,evidence,output),'testedWarmRuns':warm}
        scratch=tests/'visual-final'
        current=review(folder,scratch)
        if current['picture']['borders']:
            risk=max(current['picture']['borders'],key=lambda row:row['meanAbsoluteLumaDelta'])
            targeted(folder/'preview.mp4',risk['frame'],scratch/'targeted-onion.webp')
        frames[side]={**current,'modelInputs':{k:reviewer[k] for k in ('imageInputs','imageWidth','imageHeight','imagePixels','imageBytes')},
                      'modelActuallyReadContent':NA,'imageTokens':NA,'fullGateFailureTypes':sorted(evidence['visualWarnings']),
                      'reportedManualObservations':read(tests/'visual-review.json')['observations']}
        reviewers[side]={'previewSha256':evidence['sha256'],'qaStatus':qa['overallStatus'],'visualWarnings':evidence['visualWarnings'],
             'captionStatus':evidence['caption']['status'],'maxDisplayCps':evidence['caption']['maxCps'],
             'audio':evidence['audio'],'alignment':evidence['audioAlignment'],'musicLicense':evidence['musicGate'],
             'semantic':qa['semantic'],'thumbnail':read(folder/'thumbnail/thumbnail-qa.json')['status'],
             'frameCount':evidence['decodedFrames'],'targetedCorrectionProposed':reviewer.get('proposedPatchStored',False),
             'targetedCorrectionApplied':len(records)>1 and (tests/'film-revised.mjs').is_file() and
                 digest(folder/'film.mjs')==digest(tests/'film-revised.mjs'), 'reviewStatus':'HUMAN_REVIEW_PENDING'}
        for source,name in ((folder/'preview.mp4','preview.mp4'),(folder/'contact-sheet.webp','full-contact.webp'),
                            (folder/'thumbnail/thumbnail.png','thumbnail.png'),(scratch/'compact.webp','compact.webp'),
                            (folder/'display-captions.srt','display.srt'),(tests/'storyboard.json','storyboard.json'),
                            (scratch/'targeted-onion.webp','targeted-onion.webp')):
            if source.is_file():
                shutil.copyfile(source,output/(side+'-'+name))
    voice=next((local/'phase20b-production/common').glob('*-audio-receipt.json'))
    donor=read(voice)
    wall={'sides':runtimes,'commonVoice':{'frames':donor['totalFrames'],'wallSeconds':donor['elapsedSec'],
        'synthCacheHits':donor['speechCache'].get('synthCacheHits',NA),'alignCacheHits':donor['speechCache'].get('alignCacheHits',NA)},
        'isolatedRenderCaches':True,'outputPhase':'HUMAN_REVIEW_PENDING','excludedCoordinatorAndDevelopmentTime':True}
    for side in ('A','B'):
        topics[side]['video']['productionWallTime']=NA
        topics[side]['video']['ttsCacheHits']=wall['commonVoice']['synthCacheHits']
        topics[side]['video']['ttsScope']='One shared frozen voice donor; exclude from side totals.'
        topics[side]['video']['renderTime']=runtimes[side]['nativeRenderSecondsLast']
        item={'episodeId':'bennu-'+side,**topics[side]['video']}
        episode_reports.append(item)
        write(output/(side+'-EPISODE_USAGE_REPORT.json'),item)
    write(output/'BATCH_USAGE_REPORT.json',{'scope':'Two arms of one benchmark. Do not extrapolate to a production quota.',
          **batch_report(episode_reports)})
    write(output/'REAL_TOKEN_BENCHMARK.json',{'topic':TOPIC,'sides':topics,'excludedSetupAttempts':excluded,
          'officialTurnUsage':True,'reasoningIncludedInOutput':True,'coordinatorUsage':NA,'quotaAttribution':NA,
          'qualityEvidence':'QUALITY_EVIDENCE.json','sameModelAndEffortRequested':True,
          'providerModelReportedInCliEvents':NA,'measuredPairs':1,'modelCacheOrder':'A then B by stage; prompt cache cannot be reset through CLI.'})
    write(output/'IMAGE_REVIEW_BENCHMARK.json',frames)
    write(output/'CACHE_VALIDATION.json',{'status':'PASS','sides':caches,'invalidationsCoveredByUnitTests':[
          'missing thumbnail','malformed checkpoint JSON','changed film','changed font','stale QA','changed QA runtime'],
          'scope':'Private review only. Recovery invoked through explicit callback. No approval/master reuse.'})
    write(output/'PERFORMANCE_REPORT.json',wall)
    write(output/'QUALITY_EVIDENCE.json',reviewers)
    print('Prepared benchmark evidence for',len(topics),'independent episodes')


def delivery(output):
    media=sorted(path for path in output.iterdir() if path.suffix in ('.mp4','.png'))
    evidence=sorted(path for path in output.iterdir() if path.suffix in ('.json','.md','.webp','.srt') and path.name!='SHA256_MANIFEST.json')
    names={'phase20b-chatgpt-review.zip':evidence,'phase20b-full-archive.zip':evidence+media}
    if media:
        names['phase20b-videos.zip']=media
    for name, files in names.items():
        package(output/name,files)
    if (output/'phase20b-chatgpt-review.zip').stat().st_size>=5_000_000:
        raise ValueError('Review ZIP exceeds the 5 MB Lite budget')
    write(output/'SHA256_MANIFEST.json',{file.name:file_record(file) for file in [*evidence,*media,*(output/name for name in names)]})
    print({name:file_record(output/name) for name in names})


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('stage',choices=('collect','package'))
    p.add_argument('--output',type=Path,required=True)
    p.add_argument('--resources',type=Path,required=True)
    args=p.parse_args()
    if args.stage=='collect':
        collect(args.output,args.resources)
    else:
        delivery(args.output)
