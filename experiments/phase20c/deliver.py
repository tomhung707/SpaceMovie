"""Collect small upload-safe reports and preserve full media in a local archive."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

from bennu import sha
from production_usage import batch,episode,read,write
from small_benchmark import report as study_report

PROJECT='cosmic-tomhung-topic-cb07d1887e-lemo'
BENNU='cosmic-tomhung-topic-a171adf038-lemo'


def qa_digest(folder):
    proof=read(folder/'preview-evidence.json')
    qa=read(folder/'qa-report.json')
    if sha(folder/'preview.mp4')!=proof['sha256'] or qa['previewSha256']!=proof['sha256']:
        raise ValueError('Attempt to package stale QA')
    rendered=proof['render']
    thumbnail_path=folder/'thumbnail/thumbnail-qa.json'
    thumbnail=read(thumbnail_path) if thumbnail_path.is_file() else {}
    native=read(folder/'native-visual-qa.json')
    return {'previewSha256':proof['sha256'],'bytes':proof['bytes'],'frames':proof['decodedFrames'],
            'seconds':proof['seconds'],'resolution':rendered['resolution'],
            'renderWallSeconds':rendered['renderWallSeconds'],'cacheHits':[r['shot'] for r in rendered['shotCache'] if r['cacheHit']],
            'pictureCacheHit':rendered['pictureCacheHit'],'audioSha256':rendered['audioSha256'],
            'audio':proof['audio'],'audioMix':qa['audioMix'],'alignment':proof['audioAlignment'],
            'subtitle':{'status':qa['subtitle'],'maxCps':proof['caption']['maxCps'],'fastReadingCount':len(proof['caption']['fastReading']),
                        'duplicates':len(proof['caption']['duplicates'])},
            'visualWarnings':proof['visualWarnings'],'nativeCheckedFrames':native['checkedFrames'],
            'nativeGeometryIssues':len(native['issues']),'deterministicSeek':native['deterministicSeek'],
            'semantic':qa['semantic'],'overall':qa['overallStatus'],'musicLicense':qa['musicLicense'],
            'thumbnail':thumbnail.get('status','NOT_AVAILABLE'),'reviewStatus':qa['reviewStatus']}


def copy_media(folder,output,prefix):
    for filename,target in (('preview.mp4','preview.mp4'),('contact-sheet.webp','contact-sheet.webp'),
                            ('thumbnail/thumbnail.png','thumbnail.png'),('display-captions.srt','display.srt')):
        source=folder/filename
        if source.is_file():
            shutil.copyfile(source,output/f'{prefix}-{target}')


def collect(root,output,mars,prior,bennu,study,tts):
    compare=study_report(study)
    compare['scope']='18 balanced tasks and one independent Mars preview pair. Coordinator and account quota are not attributed.'
    compare['qualityScope']='Structured checks verified all small responses. See qualitative review in QUALITY_COMPARISON.md.'
    compare['pairOrder']='C then A, one common research brief and frozen voice'
    phase20b=root/'out/phase20b-review'
    for side in 'AB':
        for name,rendered_name in (('preview.mp4','preview.mp4'),('compact.webp','contact-sheet.webp'),
                                   ('thumbnail.png','thumbnail.png')):
            source=phase20b/f'{side}-{name}'
            manifest=read(phase20b/'SHA256_MANIFEST.json')
            if sha(source)!=manifest[source.name]['sha256']:
                raise ValueError('Original Phase 20B evidence changed')
            shutil.copyfile(source,output/f'bennu-{side}-{rendered_name}')
    c=bennu/'C/deliveries'/BENNU
    copy_media(c,output,'bennu-C')
    preview_evidence={}
    for side in 'AB':
        delivery=prior/'B/deliveries'/BENNU if side=='B' else prior/'A/deliveries'/BENNU
        preview_evidence[f'bennu-{side}']=qa_digest(delivery)
    preview_evidence['bennu-C']=qa_digest(c)
    write(output/'BENNU_VISUAL_COMPARISON.json',preview_evidence)
    write(output/'bennu-C-usage-report.json',episode('bennu-C',c,[]))
    write(output/'bennu-C-semantic.json',read(c/'semantic-qa.json'))
    episodes=[]
    readings={}
    for side in 'AC':
        delivery=mars/'production'/side/'deliveries'/PROJECT
        observed=read(mars/f'{side}-mars-author-usage.json')
        readings[side]={key:observed[key] for key in ('usage','completedTurnsWithUsage','wallSeconds','modelRequested',
                                 'reasoningEffortRequested','model','reasoningEffort','toolCalls','imageInputs',
                                 'promptUtf8Bytes','explicitRetries','status')}
        item=episode(f'mars-{side}',delivery,[observed])
        write(delivery/'usage-report.json',item)
        write(output/f'mars-{side}-usage-report.json',item)
        episodes.append(item)
        copy_media(delivery,output,'mars-'+side)
        shutil.copyfile(mars/f'{side}-storyboard.json',output/f'mars-{side}-storyboard.json')
        readings[side]['preview']=qa_digest(delivery)
        semantic=delivery/'semantic-qa.json'
        if semantic.exists():
            write(output/f'mars-{side}-semantic.json',read(semantic))
    compare['productionPair']=readings
    compare['benchmarkModelCalls']=sum(r['completedTurnsWithUsage'] for r in compare['runs'])+sum(
        arm['completedTurnsWithUsage'] for arm in readings.values())
    compare['benchmarkModelCallsBasis']='Completed CLI turns. Provider internal calls may not be observable.'
    write(output/'REAL_TOKEN_BENCHMARK.json',compare)
    combined=batch(episodes,[])
    write(output/'batch-usage-report.json',combined)
    write(mars/'production/batch-usage-report.json',combined)
    write(output/'TELEMETRY_COVERAGE.json',{'controlledTasks':len(compare['runs']),
          'controlledTasksMeasured':sum(r['status']=='MEASURED' for r in compare['runs']),
          'pair':combined['episodeCoverage'],'BennuCorrection':episode('bennu-C',c,[])['coverage'],
          'coordinatorUsage':'NOT_AVAILABLE','quotaConsumed':'NOT_AVAILABLE',
          'quotaAttribution':'Account snapshots cannot be assigned to an episode. No quota snapshots collected for Phase 20C.'})
    write(output/'MARS_SCRIPT_AND_SOURCES.json',read(mars/'editorial.json'))
    tts_metrics={mode:read(tts/(mode+'.json')) for mode in ('cold','shared')}
    tts_metrics['identicalWavHashes']=all(cold['sha256']==shared['sha256'] for cold,shared in
                                         zip(tts_metrics['cold']['rows'],tts_metrics['shared']['rows']))
    write(output/'TTS_REUSE.json',tts_metrics)


def package(output):
    evidence=sorted(p for p in output.iterdir() if p.is_file() and p.suffix in ('.md','.json','.webp','.srt')
                    and p.name!='SHA256_MANIFEST.json')
    media=sorted(p for p in output.iterdir() if p.is_file() and p.suffix in ('.mp4','.png'))
    record=lambda p:{'sha256':sha(p),'bytes':p.stat().st_size}
    records={p.name:record(p) for p in [*evidence,*media]}
    bundles=[]
    for name,entries in (('phase20c-chatgpt-review.zip',evidence),('phase20c-full-archive.zip',evidence+media)):
        archive=output/name
        with ZipFile(archive,'w') as zipfile:
            for file in entries:
                zipfile.write(file,file.name,compress_type=ZIP_STORED if file.suffix in ('.webp','.mp4','.png') else ZIP_DEFLATED)
            manifest={file.name:records[file.name] for file in entries}
            zipfile.writestr('manifest.json',json.dumps(manifest,indent=2)+'\n',compress_type=ZIP_DEFLATED)
        if len(entries)==len(evidence) and archive.stat().st_size>=5_000_000:
            raise ValueError('Review Lite exceeds 5 MB')
        with ZipFile(archive) as zipfile:
            for filename,item in manifest.items():
                if hashlib.sha256(zipfile.read(filename)).hexdigest()!=item['sha256']:
                    raise ValueError(f'Archive digest mismatch: {filename}')
        bundles.append(archive)
    write(output/'SHA256_MANIFEST.json',{**records,**{archive.name:record(archive) for archive in bundles}})
    print({file.name:record(file) for file in bundles})


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=('collect','package'))
    parser.add_argument('--output',type=Path,required=True)
    for option in ('root','mars','prior','bennu','study','tts'):
        parser.add_argument('--'+option,type=Path)
    args=parser.parse_args()
    args.output.mkdir(parents=True,exist_ok=True)
    if args.action=='collect':
        collect(args.root,args.output,args.mars,args.prior,args.bennu,args.study,args.tts)
    else:
        package(args.output)
