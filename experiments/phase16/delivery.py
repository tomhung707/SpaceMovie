"""Publish the local, SHA-bound review artifacts for one episode or a batch."""
import hashlib
import json
import shutil
import zipfile

from paths import OUT, read, save, sha

PREVIEW='preview.mp4'
LITE={ 'contact-sheet.webp','voice-transcript.txt','subtitles.srt','display-captions.srt','title-options.md',
    'description.md','sources.json','asset-resolution.json','qa-report.json','semantic-qa.json','subtitle-qa.json',
    'hook-plan.json','claim-ledger.json','comprehension-questions.json','script.md','music-license-gate.json','music-qa.json',
    'audio-qa-v2-report.json','originality.json','before-after.webp','native-events.json','native-visual-qa.json',
    'alignment-review.json','phone-band-qa.json','production-state.json','compact-contact.webp','compact-contact.json',
    'usage-report.json','voice-performance.json','typography-qa.json'}
FULL=LITE|{PREVIEW,'preview-render.json','preview-evidence.json','resolved-spec.json','aligned-timeline.json','film.mjs'}
THUMB_LITE={'thumbnail/thumbnail.jpg','thumbnail/thumbnail-spec.json','thumbnail/thumbnail-qa.json','thumbnail/cover-frame.json'}


def file_record(file):
    return {'bytes':file.stat().st_size,'sha256':sha(file)}


def zip_review(target, members, limit=None):
    pending=target.with_suffix('.pending.zip')
    files={name:file_record(file) for name,file in members.items()}
    try:
        with zipfile.ZipFile(pending,'w',zipfile.ZIP_DEFLATED) as archive:
            archive.writestr('manifest.json',json.dumps(files,ensure_ascii=False,indent=2)+'\n')
            for name,file in members.items():archive.write(file,name)
        with zipfile.ZipFile(pending) as archive:
            for name,expected in files.items():
                with archive.open(name) as file:
                    if hashlib.file_digest(file,'sha256').hexdigest()!=expected['sha256']:
                        raise RuntimeError(f'Archive checksum mismatch: {name}')
        if limit and pending.stat().st_size>=limit:raise ValueError(f'{target.name} exceeds its {limit}-byte review limit')
        pending.replace(target)
    finally:
        pending.unlink(missing_ok=True)


def episode_delivery(folder, proof, duration):
    hook=read(folder/'hook-plan.json')
    originality=read(folder/'originality.json')
    semantic_file=folder/'semantic-qa.json'
    semantic=read(semantic_file) if semantic_file.exists() else {}
    semantic_status=semantic.get('status','NOT_RUN') if semantic.get('previewSha256')==proof['sha256'] else 'NOT_RUN'
    audio=read(folder/'audio-qa-v2-report.json')
    subtitle=proof['caption']['status']
    flag=proof['audioAlignment']
    hard_fail=(proof['visualWarnings'] or proof['hook']['status']!='PASS' or proof['musicGate']!='PASS'
        or subtitle=='FAIL' or semantic_status=='FAIL' or audio['mixQualityStatus']=='FAIL' or flag=='AUDIO_QA_FAIL'
        or duration['status']=='EDIT_REQUIRED')
    pending=semantic_status=='NOT_RUN' or audio['mixQualityStatus']=='NOT_RUN' or flag=='NOT_RUN'
    warnings=subtitle=='PASS_WITH_WARNINGS' or semantic_status=='PASS_WITH_WARNINGS' or audio['mixQualityStatus']=='PASS_WITH_WARNINGS' or duration['status']=='FORMAT_EXCEPTION'
    status='FAIL' if hard_fail else 'NOT_RUN' if pending else flag if flag=='AUDIO_QA_INCOMPLETE' else 'PASS_WITH_WARNINGS' if warnings else 'PASS'
    qa={'overallStatus':status,'previewSha256':proof['sha256'],'reviewStatus':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False,
        'audioAlignment':flag,'audioMix':audio['mixQualityStatus'],'previewAudio':proof['audio'],'duration':duration,
        'subtitle':subtitle,'semantic':semantic_status,'hook':proof['hook'],'musicLicense':proof['musicGate'],
        'visualWarnings':proof['visualWarnings']}
    save(folder/'qa-report.json',qa)
    titles=list(dict.fromkeys([hook['title'],*hook.get('alternateTitles',[])]))
    (folder/'title-options.md').write_text('# Tiêu đề để duyệt\n\n'+'\n'.join(f'- {title}' for title in titles)+'\n',encoding='utf8')
    shutil.copy2(folder/'source-ledger.json',folder/'sources.json')
    sources=read(folder/'sources.json')['sources']
    score=read(folder/'music-qa.json')['score']
    description=[hook['title'],originality['takeaway'],'Nguồn khoa học',
                 *[f'- {s["publisher"]} · {s["title"]} · {s["url"]}' for s in sources],score['attribution']]
    (folder/'description.md').write_text('\n\n'.join(description)+'\n',encoding='utf8')
    members={name:folder/name for name in sorted(FULL) if (folder/name).is_file()}
    if proof.get('visualBackend')=='lemo-native':
        publish=folder/'publish-package'
        publish.mkdir(exist_ok=True)
        for name in ('title-options.md','description.md','subtitles.srt','sources.json'):
            shutil.copy2(folder/name,publish/name)
            members[f'publish-package/{name}']=publish/name
        save(publish/'status.json',{'status':'DRAFT','previewSha256':proof['sha256'],
                                  'reviewStatus':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False})
        members['publish-package/status.json']=publish/'status.json'
    members.update({f'film-modules/{p.name}':p for p in (folder/'film-modules').glob('*.mjs')})
    for directory in ('thumbnail','thumbnail-2160','thumbnail-4x5','thumbnail-1x1','thumbnail-16x9'):
        image_folder=folder/directory
        thumbnail_report=image_folder/'thumbnail-qa.json'
        if not thumbnail_report.is_file():
            continue
        thumbnail_qa=read(thumbnail_report)
        if thumbnail_qa.get('previewSha256')!=proof['sha256']:
            continue
        accepted={'thumbnail-spec.json','thumbnail-qa.json','cover-frame.json'}
        accepted.update(item['id']+suffix for item in thumbnail_qa['rendered'] for suffix in ('.png','.jpg'))
        members.update({f'{directory}/{name}':image_folder/name for name in sorted(accepted)
                        if (image_folder/name).is_file()})
    zip_review(folder/'review-lite.zip',{n:f for n,f in members.items() if n in LITE|THUMB_LITE},5_000_000)
    zip_review(folder/'full-archive.zip',members)
    for name in ('review-lite.zip','full-archive.zip'):members[name]=folder/name
    save(folder/'delivery-manifest.json',{'projectId':folder.name,'previewSha256':proof['sha256'],
        'stage':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False,'files':{n:file_record(f) for n,f in members.items()}})


def batch_delivery(folders):
    ids=list(dict.fromkeys(folder.name for folder in folders))
    key=hashlib.sha256('\n'.join(ids).encode()).hexdigest()[:12]
    batch=OUT/'batches'/('batch-'+key)
    batch.mkdir(parents=True,exist_ok=True)
    members={f'{folder.name}/{name}':file for folder in folders for name in sorted(LITE|THUMB_LITE|{'delivery-manifest.json'})
             if (file:=folder/name).is_file()}
    target=batch/'review-lite.zip'
    # Prioritize evidence for every episode even when a large batch exceeds the contact sheet budget.
    try:zip_review(target,members,5_000_000)
    except ValueError:
        essential={'qa-report.json','delivery-manifest.json','title-options.md','semantic-qa.json'}
        zip_review(target,{n:f for n,f in members.items() if f.name in essential},5_000_000)
    save(batch/'delivery-manifest.json',{'projects':ids,'stage':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False,
                                        'review-lite.zip':file_record(target)})
    return batch


def duration_policy(seconds, defaults, reason=''):
    target=defaults['targetDurationSec']
    if target['defaultMin']<=seconds<=target['defaultMax']:
        return {'seconds':seconds,'status':'WITHIN_TARGET'}
    if 0<seconds<target['defaultMin'] and reason.strip():
        return {'seconds':seconds,'status':'FORMAT_EXCEPTION','reason':reason.strip()}
    return {'seconds':seconds,'status':'EDIT_REQUIRED','reason':'Short episodes require a concrete editorial reason. Long episodes need a shorter edit.'}
