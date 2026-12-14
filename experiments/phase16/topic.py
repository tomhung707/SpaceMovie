"""TomHung creative production CLI. The skill supplies verified editorial evidence."""
import argparse
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import unicodedata

from paths import CACHE,HERE,ROOT,OUT,checkout_text_fingerprints,read,save,sha,run,route_lock
from originate import bounded,preview,prepare_voice
from delivery import PREVIEW,batch_delivery,episode_delivery,duration_policy
from master_delivery import export_master, library_root, single_title, thumbnail_approval, verify_master_music
sys.path.insert(0,str(HERE.parent/'phase19'))
from typography import TypographyFilm, render_thumbnail
from universal.director import ASPECTS as THUMBNAIL_ASPECTS,SCHEMA as UNIVERSAL_ART,validate as validate_thumbnail_art


def topic_id(title):
    title=unicodedata.normalize('NFC',title.strip())
    if not title:raise ValueError('A topic title is required')
    return 'topic-'+hashlib.sha256(title.encode('utf8')).hexdigest()[:10]


def channel_index(folder,slug):
    history=ROOT/'memory/tomhung-channel.json'
    entries={x['id']:x for x in (read(history)['entries'] if history.exists() else [])}
    for path in sorted((CACHE/'channel').glob('topic-*.json')):
        row=read(path)
        entries[row['id']]=row
    output=folder/'channel-index.json'
    save(output,{'entries':[row for i,row in entries.items() if i!=slug]})
    return output


def delivery_status(folder,proof):
    defaults=read(ROOT/'memory/production-defaults.json')
    reason=read(folder/'editorial.json').get('durationExceptionReason','')
    return duration_policy(proof['seconds'],defaults,reason)


def refresh_evidence(folder):
    from certify import verify
    from time import perf_counter
    started=perf_counter()
    video=folder/PREVIEW
    proof=verify(folder,video)
    proof['audioAlignment']=read(folder/'audio-qa-v2-report.json')['alignmentConfidenceStatus']
    proof['previewQaWallSeconds']=round(perf_counter()-started,3)
    save(folder/'preview-evidence.json',proof)
    episode_delivery(folder,proof,delivery_status(folder,proof))


def technical_preflight(folder,slug):
    video=folder/PREVIEW
    state=read(folder/'checkpoint.json')
    digest=sha(video)
    if state['stage']!='RENDERED' or state['previewSha256']!=digest:
        raise ValueError('Current preview differs from the production checkpoint')
    if not state.get('artifactSha256') or not all(sha(folder/f)==expected for f,expected in state['artifactSha256'].items()):
        raise ValueError('Current production artifacts differ from the preview checkpoint')
    music=read(folder/'music-license-gate.json')
    if music['status']!='PASS' or music['previewSha256']!=digest or not music.get('mixedPreviewVerified'):
        raise ValueError('MUSIC_LICENSE_GATE_BLOCKED')
    if state['voiceRights']!='VERIFIED_COMMERCIAL_PRESET':
        raise ValueError('VOICE_LICENSE_GATE_BLOCKED')
    proof=read(folder/'preview-evidence.json')
    audio=read(folder/'audio-qa-v2-report.json')
    if (proof['sha256']!=digest or proof['musicGate']!='PASS' or proof['visualWarnings']
            or audio.get('mixQualityStatus') in ('FAIL','NOT_RUN') or audio.get('alignmentConfidenceStatus') in ('AUDIO_QA_FAIL','NOT_RUN')):
        raise ValueError('Current preview cannot pass technical preflight')
    return digest


def semantic_record(folder,slug,source):
    digest=technical_preflight(folder,slug)
    data=read(source)
    shot_ids=[s['id'] for s in read(folder/'aligned-timeline.json')['shots']]
    if data['previewSha256']!=digest or [r['shot'] for r in data['reviewedShots']]!=shot_ids:
        raise ValueError('Semantic review must cover all current rendered shots')
    for row in data['reviewedShots']:
        if row['result'] not in ('PASS','PASS_WITH_WARNINGS','FAIL') or not row['observation'].strip():
            raise ValueError('A semantic observation and result are required per shot')
    statuses={r['result'] for r in data['reviewedShots']}
    data['status']='FAIL' if 'FAIL' in statuses else 'PASS_WITH_WARNINGS' if 'PASS_WITH_WARNINGS' in statuses else 'PASS'
    save(folder/'semantic-qa.json',data)
    proof=read(folder/'preview-evidence.json')
    episode_delivery(folder,proof,delivery_status(folder,proof))


def release_preflight(folder,slug):
    digest=technical_preflight(folder,slug)
    report=folder/'semantic-qa.json'
    if not report.exists():raise ValueError('SEMANTIC_REVIEW_PENDING: compare rendered frames, narration and sourcing first')
    semantic=read(report)
    if semantic['status'] not in ('PASS','PASS_WITH_WARNINGS') or semantic['previewSha256']!=digest:
        raise ValueError('SEMANTIC_REVIEW_BLOCKED')
    qa=read(folder/'qa-report.json')
    if qa['previewSha256']!=digest or qa['overallStatus'] in ('FAIL','NOT_RUN'):
        raise ValueError('Release QA still requires a completed current episode')
    run(sys.executable,HERE/'sound/direct.py','bind','--out',folder,'--preview',folder/PREVIEW,seconds=95)
    return {'previewSha256':digest,'semanticSha256':sha(report),'autoPublishAllowed':False}


def approval_preflight(folder,slug):
    release=release_preflight(folder,slug)
    approval=folder/'approval.json'
    if not approval.exists():raise ValueError('HUMAN_REVIEW_PENDING')
    signed=read(approval)
    if not signed.get('approvedBy') or not signed.get('approvedAt') or any(signed.get(k)!=v for k,v in release.items()):
        raise ValueError('Approval is stale for the current preview or evidence')
    return release


def approved_native_scene(folder):
    from native_backend import NativeFilm
    expected=read(folder/'checkpoint.json')['inputHashes'].get('native')
    renderer=TypographyFilm if 'phase19-registry.json' in (expected or {}).get('source',{}) else NativeFilm
    film=renderer(folder/'film.mjs',CACHE/'native')
    identity=film.identity()
    sources=checkout_text_fingerprints((expected or {}).get('source',{}),identity['source'],
                                       {'lib/world.mjs':film.sources()['lib/world.mjs']})
    if {**identity,'source':sources}!=expected:
        raise ValueError('Native film or runtime differs from the approved preview. Rebuild preview and obtain approval.')
    return film


def verify_master_dimensions(video):
    report=json.loads(run('ffprobe','-v','error','-select_streams','v:0','-show_entries',
                          'stream=width,height,r_frame_rate','-of','json',video))
    stream=next(iter(report.get('streams',[])),{})
    if (stream.get('width'),stream.get('height'),stream.get('r_frame_rate'))!=(1080,1920,'30/1'):
        raise ValueError('Master resolution or rate mismatch')


def approved_upload(folder, release):
    approval = read(folder/'approval.json')
    current = thumbnail_approval(folder, release['previewSha256'])
    if approval.get('thumbnailSha256') != current or not approval.get('title'):
        raise ValueError('Approve the current 9:16 thumbnail and final title before exporting the master')
    return single_title(approval['title']), current


def reusable_master(folder, video, release, backend):
    receipt = folder/'master-receipt.json'
    if not receipt.is_file() or not video.is_file():
        return None
    record = read(receipt)
    if (any(record.get(key) != value for key, value in release.items())
            or record.get('visualBackend') != backend or record.get('resolution') != [1080,1920]
            or record.get('fps') != 30 or record.get('bytes') != video.stat().st_size
            or record.get('masterSha256') != sha(video)):
        return None
    if backend == 'lemo-native':
        verify_master_music(folder, record['masterSha256'])
    return record


def render_verified_master(folder, slug, video, release, backend):
    if backend == 'lemo-native':
        film = approved_native_scene(folder)
        # Keep the reviewed preview artifacts intact while preparing the master.
        private = CACHE/'master'/slug
        private.mkdir(parents=True, exist_ok=True)
        scene = film.prepare(read(folder/'aligned-timeline.json'), private)
        film.render(scene, folder/'master-audio.m4a', video, resolution=(1080,1920))
        for name in ('music-qa.json','master-audio.m4a'):
            shutil.copy2(folder/name, private/name)
        run(sys.executable,HERE/'sound/direct.py','bind','--out',private,'--preview',video,seconds=95)
        shutil.copy2(private/'music-license-gate.json',folder/'master-music-license-gate.json')
    else:
        from render import render
        os.environ['TOMHUNG_RENDER_SCALE'] = '2'
        os.environ.pop('TOMHUNG_REVIEW_FRAME_DONOR', None)
        if render(video.stem,folder/'resolved-spec.json',folder/'aligned-timeline.json',folder/'master-audio.m4a',folder):
            raise RuntimeError('Master render failed')
    verify_master_dimensions(video)
    run('ffmpeg','-v','error','-xerror','-i',video,'-f','null','-',seconds=150)
    digest = sha(video)
    if backend == 'lemo-native':
        verify_master_music(folder, digest)
    receipt = {**release,'masterSha256':digest,'bytes':video.stat().st_size,
               'visualBackend':backend,'resolution':[1080,1920],'fps':30}
    save(folder/'master-receipt.json',receipt)
    return receipt


def process(title,options):
    title=unicodedata.normalize('NFC',title.strip())
    native=options.visual_backend=='lemo-native'
    slug=topic_id(title)+('-lemo' if native else '')
    draft=CACHE/'topics'/slug
    dest=OUT/('cosmic-tomhung-'+slug)
    ticket=draft/'topic.json'
    thumbnail_size=(2160,3840) if getattr(options,'thumbnail_2160',False) else THUMBNAIL_ASPECTS[getattr(options,'thumbnail_aspect','9:16')]
    with route_lock(slug):
        if options.stage=='init':
            if not ticket.exists():
                release=read(ROOT/'memory/production-defaults.json')['productionRelease']
                save(ticket,{'topic':title,'id':slug,'input':'topic-only','stage':'RESEARCH_PENDING',
                    'visualBackend':options.visual_backend,'autoPublishAllowed':False,
                    **(release['nativeTicketProfiles'] if native else {})})
            print(slug,ticket.parent,flush=True)
            return
        if options.stage=='thumbnail-concept':
            from premium_composer import render_art
            concepts=read(options.evidence)
            concept=next((row for row in concepts if row.get('topic')==title),None)
            if not native or concept is None:
                raise ValueError('Thumbnail studies require a Native topic and matching artist brief')
            study=OUT/'thumbnail-studies'/slug
            size=thumbnail_size
            result=render_art([{**concept,'id':'thumbnail'}],study,size)
            save(study/'thumbnail-spec.json',{**concept,'output':'thumbnail.png','size':list(size),
                 'reviewStatus':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False})
            save(study/'thumbnail-qa.json',result)
            print(study,flush=True)
            return
        if not ticket.exists():raise ValueError(f'Initialize {title} first')
        if options.stage=='status':
            print(read(ticket),flush=True)
            return
        current=read(ticket)
        if options.stage in ('thumbnail','thumbnail-only','regenerate-thumbnail','thumbnail-variants'):
            if not native or not (dest/PREVIEW).is_file():
                raise ValueError('Thumbnail commands require a rendered Native episode')
            target=render_thumbnail(dest,force=options.stage=='regenerate-thumbnail',
                variants=options.stage=='thumbnail-variants',
                size=thumbnail_size,
                channel=channel_index(draft,slug))
            proof=read(dest/'preview-evidence.json')
            episode_delivery(dest,proof,delivery_status(dest,proof))
            print(target,flush=True)
            return dest
        if options.stage=='semantic-review':
            semantic_record(dest,slug,options.evidence)
            return
        if options.stage=='approve':
            release=release_preflight(dest,slug)
            if options.sha256!=release['previewSha256']:
                raise ValueError('Explicit approval must name the SHA-256 of the viewed preview')
            artwork = {}
            if native and current.get('thumbnailDirector'):
                digest = thumbnail_approval(dest, release['previewSha256'])
                if options.thumbnail_sha256 != digest:
                    raise ValueError('Explicit approval must name the SHA-256 of the viewed 9:16 thumbnail')
                artwork = {'thumbnailSha256': digest, 'title': single_title(options.title or read(dest/'hook-plan.json')['title'])}
            save(dest/'approval.json',{**release,**artwork,'approvedBy':options.by,'approvedAt':datetime.now(timezone.utc).isoformat()})
            return
        if options.stage in ('master-preflight','master'):
            release=approval_preflight(dest,slug)
            upload = approved_upload(dest, release) if native and current.get('thumbnailDirector') else None
            video = dest/(slug+'-1080x1920.mp4')
            receipt = reusable_master(dest, video, release, options.visual_backend)
            if options.stage=='master-preflight' and native and receipt is None:
                approved_native_scene(dest)
            if options.stage=='master':
                if receipt is None:
                    receipt = render_verified_master(dest, slug, video, release, options.visual_backend)
                if upload:
                    final_title, thumbnail_sha = upload
                    artwork = dest/'thumbnail'
                    cover = artwork/'cover-frame.json'
                    cover_record = read(cover)
                    if cover_record.get('masterSha256') != receipt['masterSha256']:
                        save(cover,{**cover_record,'masterSha256':receipt['masterSha256']})
                    manifest = dest/'delivery-manifest.json'
                    files = read(manifest).get('files',{}) if manifest.is_file() else {}
                    if files.get('thumbnail/cover-frame.json',{}).get('sha256') != sha(cover):
                        proof=read(dest/'preview-evidence.json')
                        episode_delivery(dest,proof,delivery_status(dest,proof))
                    package = export_master(library_root(),video,artwork/'thumbnail.png',final_title,
                                            master_sha=receipt['masterSha256'],thumbnail_sha=thumbnail_sha)
                    save(dest/'master-export.json',{**receipt,**package,'approvalSha256':sha(dest/'approval.json')})
                    print(package['folder'],flush=True)
            print(release,flush=True)
            return

        creative=draft/'editorial.json'
        if not creative.exists():raise ValueError(f'The skill completes research and editorial for {title} in {draft}')
        if native and current.get('thumbnailArtProfile')==UNIVERSAL_ART:
            editorial=read(creative)
            validate_thumbnail_art(editorial.get('thumbnailArt'),editorial)
        index=channel_index(draft,slug)
        os.environ['TOMHUNG_RENDER_SCALE']='1'
        bounded(slug+'-direction',75,'node',HERE/'compile-topic.mjs',ticket,creative,index,options.visual_backend)
        if options.stage=='voice':
            prepare_voice(draft,slug)
            old=read(ticket)
            if old['stage']!='PREVIEW_RENDERED':save(ticket,{**old,'stage':'VOICE_PREPARED'})
            print(draft,flush=True)
            return
        typography=TypographyFilm if native and current.get('typographyProfile') in ('phase19-candidate','v3.1-rc','v3.1') else None
        folder=preview(draft,slug,options.stage=='plan',index,native=native,typography=typography)
        if options.stage=='plan':return
        shutil.copy2(creative,folder/'editorial.json')
        thumbnail=None
        if native and current.get('thumbnailDirector'):
            thumbnail=render_thumbnail(folder,channel=index)
        refresh_evidence(folder)
        review=read(folder/'originality.json')
        chosen=next(x for x in review['alternatives'] if x['id']==review['selected'])
        video=folder/PREVIEW
        digest=sha(video)
        save(CACHE/'channel'/(slug+'.json'),{'id':slug,'topic':title,'status':'rendered','renderHash':digest,'lineage':slug,
            'structure':chosen['structure'],'demonstration':chosen['demonstration'],'takeaway':review['takeaway'],
            'renderedAt':datetime.now(timezone.utc).isoformat(),
            **({'thumbnailLayout':read(thumbnail/'thumbnail-spec.json')['concepts'][0]['layout']} if thumbnail else {})})
        save(ticket,{**current,'topic':title,'id':slug,'input':'topic-only','stage':'PREVIEW_RENDERED','autoPublishAllowed':False,
            'sha256':digest,'visualBackend':options.visual_backend,'humanApproval':'HUMAN_REVIEW_PENDING','delivery':str(folder)})
        if native:
            save(folder/'production-state.json',{k:v for k,v in read(ticket).items() if k!='delivery'})
        print(folder,flush=True)
        return folder


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('stage',choices=['init','plan','voice','preview','resume','status','semantic-review','approve','master-preflight','master',
                                       'thumbnail','thumbnail-only','regenerate-thumbnail','thumbnail-variants','thumbnail-concept'])
    parser.add_argument('topics',nargs='+')
    parser.add_argument('--evidence',type=Path)
    parser.add_argument('--sha256')
    parser.add_argument('--thumbnail-sha256', help='SHA-256 of the approved 9:16 thumbnail')
    parser.add_argument('--title', help='Final approved title, defaulting to the primary title shown for review')
    parser.add_argument('--by')
    parser.add_argument('--visual-backend',choices=['lemo-native','tomhung-v2'],default='lemo-native')
    parser.add_argument('--typography-candidate',action='store_true',help=argparse.SUPPRESS)
    parser.add_argument('--thumbnail-2160',action='store_true',help='Render a thumbnail at 2160×3840')
    parser.add_argument('--thumbnail-aspect',choices=tuple(THUMBNAIL_ASPECTS),default='9:16')
    args=parser.parse_args()
    if args.thumbnail_2160 and args.thumbnail_aspect!='9:16':parser.error('--thumbnail-2160 requires 9:16')
    if args.typography_candidate and (args.stage!='init' or args.visual_backend!='lemo-native'):
        parser.error('--typography-candidate requires Native init')
    if args.stage=='semantic-review' and (not args.evidence or len(args.topics)!=1):parser.error('Supply one topic and --evidence')
    if args.stage=='thumbnail-concept' and not args.evidence:parser.error('Supply the concept list with --evidence')
    if args.stage=='approve' and (not args.sha256 or not (args.by or '').strip() or len(args.topics)!=1):
        parser.error('Approval requires one topic, --sha256 and --by')
    os.environ.setdefault('TOMHUNG_SCORE_ROOT',str(CACHE/'music'))
    os.environ.setdefault('TOMHUNG_MIX_STORAGE',str(CACHE/'mix-storage'))
    folders=[]
    failures=[]
    for topic in args.topics:
        try:
            result=process(topic,args)
            if result:folders.append(result)
        except (OSError,RuntimeError,ValueError,AssertionError,subprocess.CalledProcessError) as error:
            detail=error.stderr.decode(errors='replace').strip()[-450:] if getattr(error,'stderr',None) else str(error)
            failures.append({'topic':topic,'error':detail or type(error).__name__})
            print(f'{topic} · {failures[-1]["error"]}',file=sys.stderr,flush=True)
    if len(folders)>1:print(batch_delivery(folders),flush=True)
    if failures:
        save(CACHE/'last-batch-failures.json',{'backend':args.visual_backend,'stage':args.stage,'failures':failures})
        raise SystemExit(1)
