"""Verify and bundle the approved private review files and local archive."""

import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import zipfile

from run import CACHE, HERE, OUT, ROOT, STUDIO
from inspect14d import digest, load, save

STATUS='HUMAN_REVIEW_PENDING'
PRODUCTION='ad33c74970e570c7e5477e4db2498ae586a51cda'
SAFETY={'status':STATUS,'autoPublishAllowed':False,'masterStatus':'NOT_RUN'}


def git(*args,cwd=ROOT):
    return subprocess.check_output(['git','-c',f'safe.directory={cwd.as_posix()}',*args],cwd=cwd,
                                   timeout=15,encoding='utf-8').strip()


def archive(target,files):
    manifests={k:digest(v) for k,v in files.items()}
    temp=target.with_suffix('.pending.zip')
    with zipfile.ZipFile(temp,'w',zipfile.ZIP_DEFLATED,compresslevel=7) as bundle:
        for name,source in sorted(files.items()):
            bundle.write(source,name)
        bundle.writestr('manifest.json',json.dumps(manifests,indent=2))
    with zipfile.ZipFile(temp) as bundle:
        assert bundle.testzip() is None
        for name,receipt in manifests.items():
            with bundle.open(name) as stream:
                assert hashlib.file_digest(stream,'sha256').hexdigest()==receipt['sha256']
    temp.replace(target)


def collect_regression():
    log=(CACHE/'runtime-regression-final.log').read_text(encoding='utf-8',errors='replace')
    counts={k:int(re.search(rf'^# {k} (\d+)\s*$',log,re.M).group(1)) for k in ('tests','pass','fail','skipped')}
    assert counts['fail']==0
    reports={k:load(CACHE/f'{k}.json') for k in ('runtime-regression-final','runtime-typecheck-final','runtime-explorer-final','composer-tests')}
    assert all(r['exitCode']==0 for r in reports.values())
    payload={**SAFETY,'runtimeCounts':counts,'skips':[l for l in log.splitlines() if '# SKIP' in l],
       'stages':reports,'branch':git('branch','--show-current'),'head':git('rev-parse','HEAD'),
       'experimentalBaseline':git('rev-parse','6cb2b80'),'productionV11':git('rev-list','-n','1','tomhung-production-v1.1',cwd=STUDIO),
       'main':git('rev-parse','main',cwd=STUDIO)}
    assert payload['main']==payload['productionV11']==PRODUCTION
    assert not git('status','--porcelain','--untracked-files=no',cwd=STUDIO)
    assert not git('tag','--list','tomhung-production-v1.2',cwd=STUDIO)
    save(OUT/'REGRESSION_EVIDENCE.json',payload)
    return payload


def collect_tokens():
    stages={key:'NOT_AVAILABLE' for key in ('foundationUpgrade','premiumAssetCreation','sceneDirection','sceneSpec','editorialRevisions','coordinatorQA','retryEditorial')}
    stages.update({'localRenderDeterministicAiCalls':0,'localMediaQaDeterministicAiCalls':0,'externalWorkers':0})
    details={'tokensByStage':stages,'coordinatorInputTokens':'NOT_AVAILABLE','coordinatorOutputTokens':'NOT_AVAILABLE',
      'quotaBefore':'NOT_AVAILABLE','quotaAfter':'NOT_AVAILABLE',
      'measurementBoundary':'The coordinator authored the foundation, specs, refinements and visual QA in the active session. The workspace has no authorized per-stage usage export for that session. Local deterministic processes have wall/RSS logs.',
      'oneTimeVsPerShort':'Premium geometry and director hooks are one-time foundation effort. Topic treatment and revisions also consumed coordinator work and are unmeasured in tokens.',
      'noClaim':'Phase 14C worker figures measured separate draft trials, not the full cost of rendering or authoring this phase.'}
    save(OUT/'TOKEN_BENCHMARK.json',details)


def collect_performance(routes):
    receipts={p.stem:load(p) for p in CACHE.glob('*.json') if p.name not in {'reel-spec.json','reel-timeline.json'}}
    stages={k:v for k,v in receipts.items() if isinstance(v,dict) and 'stage' in v}
    rendered={r:load(OUT/f'{name}-render.json') for r,name in routes.items()}
    edits={p.relative_to(HERE).as_posix():{'createdUtcEpochSec':p.stat().st_birthtime,'lastWriteUtcEpochSec':p.stat().st_mtime}
           for p in [HERE/'premium.mjs',HERE/'director.mjs',*sorted((HERE/'specs').glob('*.json'))]}
    res={'measurements':stages,'reel':load(OUT/'cinematic-test-reel-render.json'),'previewRender':rendered,
       'warmResume':load(OUT/'warm-resume.json'),'assetFoundationCalendar':{
        'premiumAssetFileCreatedUtcEpochSec':(HERE/'premium.mjs').stat().st_birthtime,
        'directionFileCreatedUtcEpochSec':(HERE/'director.mjs').stat().st_birthtime,
        'reelCheckpointFileCreatedUtcEpochSec':(OUT/'reel-gate.json').stat().st_birthtime},
       'editorialFileClockEvidence':edits,'editorialActiveWallByStage':'NOT_AVAILABLE',
       'sampledPeakProcessTreeMemory':True,'orchestration':'Incremental frame hashes include incoming/outgoing scenes linked by a bridge. Render command wall excludes script editing.'}
    save(OUT/'PERFORMANCE_REPORT.json',res)
    return res


def write_report(qa,previews,reg,performance):
    comparison=qa['comet']['internalVisualGate']
    measure=performance['measurements']; warm=performance['warmResume']
    draft=f'''# Phase 14D · Cinematic Quality Finalization

**{STATUS}** · 540×960, 30 fps · Preview riêng tư. `main` và `tomhung-production-v1.1` ở `ad33c74`. `autoPublishAllowed: false`.

Checkpoint reel có {performance['reel']['totalFrames']} frame. Đã kiểm tra hình giải mã và duyệt nội bộ trước khi render lại Sao chổi. Bộ thử nghiệm tái thiết bề mặt theo góc quan sát, tạo chi tiết mới khi máy tiến gần, phân lớp tiền cảnh và hỗ trợ 12 bố cục. Các cảnh đặc tả reuse qua camera, asset và layer; renderer và voice giữ bản đã khóa. Đọc `CINEMATIC_ARCHITECTURE_AUDIT.md` để đối chiếu với 14A/B/C.

## Sao chổi A/B

A là chính tệp 14C. B dùng cùng {previews['comet']['frames']} frame, AAC và mẫu PCM giải mã giống A. Bản ghép giữ cùng một luồng tiếng. Kịch bản, giọng Xuân Vĩnh, hợp âm Nebula Reverie, Hook Director, Signature Sound và phụ đề cấp cụm đều lấy từ 14C. Kiểm tra âm thanh còn `{previews['comet']['lockedAudio']['alignment']}`.

Gate hình ảnh nội bộ **{comparison}** chỉ đủ để thử lại capability trên Mặt Trăng. Riêng chất lượng phát hành và trải nghiệm điện thoại chờ người duyệt. Cỡ chữ, chi tiết khi zoom, độ rõ đuôi ion/bụi và cảnh lên chữ có mốc trong `CREATIVE_QA.json`.

Cảnh COMA giữ khung rộng trước khi đi vào cùng hạt nhân để bộc lộ bề mặt và tia khí. Hai panel tách ion và bụi ở chung góc máy. Reel có các khung trước, trong và sau bốn chuyển cảnh. Các lượt chỉnh đã mở rộng thể tích bụi chiếu ra màn hình, căn tâm cắt theo cùng điểm neo và bỏ bóng kép do pha hai khung.

## Hiệu suất

Comet capture và encode riêng trong `PERFORMANCE_REPORT.json`. Lệnh cold của bản giao đo {measure['comet-delivery-cold']['wallSec']:.2f} giây, warm {measure['comet-warm']['wallSec']:.2f} giây. Lượt warm dùng lại {warm['warm']['cached']}/{warm['warm']['totalFrames']} frame và cho tệp byte-identical. RSS lấy mẫu theo cây tiến trình. Nhạc, lời và alignment được giữ từ 14C.

Chi phí token của coordinator, kể cả phân bước nền tảng, asset, biên tập và QA, không có telemetry. Các lệnh local xác định dùng 0 lượt AI. Dữ liệu không suy ra mức tiết kiệm quota. Số liệu các phiên 14A–14C khác phạm vi với 14D.

Full regression trực tiếp trên nhánh thử nghiệm đạt {reg['runtimeCounts']['pass']} pass, {reg['runtimeCounts']['fail']} fail, {reg['runtimeCounts']['skipped']} skip. Typecheck, Explorer build và kiểm thử composer 14C/14D hoàn tất.
'''
    if 'moon' in previews:
        moon=previews['moon']
        draft+=f"\nMặt Trăng có {moon['frames']} frame, giữ AAC và PCM của 14C, dùng lại bố cục, bề mặt, điểm chiếu và camera chung. Đã sửa mốc góc bắt đầu khiến vệ tinh đứng trong hai cảnh đối chứng rồi kiểm lại quỹ đạo trong MP4. Phụ đề và timing kế thừa `{moon['lockedAudio']['alignment']}`.\n"
    (OUT/'CINEMATIC_QUALITY_REPORT.md').write_text(draft,encoding='utf-8')


def main():
    reg=collect_regression()
    collect_tokens()
    qa=load(OUT/'CREATIVE_QA.json')
    paths={'comet':'comet-B-phase14d'}
    if (OUT/'moon-evidence.json').exists():paths['moon']='moon-phase14d'
    preview={k:load(OUT/f'{k}-evidence.json') for k in paths}
    gate=load(OUT/'reel-gate.json')
    assert digest(OUT/'cinematic-test-reel.mp4')['sha256']==gate['previewSha256']
    qa['reel']=gate
    q_music={}
    for route,name in paths.items():
        assert digest(OUT/f'{name}.mp4')['sha256']==preview[route]['sha256']
        assert preview[route]['lockedAudio']['aacPayloadMatch']
        qa[route]['previewSha256']=preview[route]['sha256']
        qa[route]['audioAlignment']=preview[route]['lockedAudio']['alignment']
        qa[route]['musicLicenseStatus']=preview[route]['musicBinding']['status']
        q_music[route]=preview[route]['musicBinding']
    save(OUT/'CREATIVE_QA.json',qa)
    save(OUT/'LICENSE_REPORT.json',{'musicByPreview':q_music,'geometry':'Original Studio procedural SVG and locked Phase 14A/B/C Studio components.',
         'lemo':'Reference MP4 used for internal viewing only. No demo media shipped.',
         'font':'System Segoe UI; no font binary in archive.','musicReceipt':'Exact AAC and decoded PCM of the verified 14C MP4.'})
    assets={}
    for route in paths:
        spec=load(HERE/'specs'/f'{route}.json')
        assets[route]={'assetIds':sorted({e['asset'] for scene in spec['scenes'] for e in scene['entities'] if e.get('asset')}),
            'layouts':[s['layout'] for s in spec['scenes']], 'topicSpecificRuntimeRoute':False,
            'notes':'Original registry IDs and one premium renderer profile shared by both topics.'}
    save(OUT/'ASSET_REUSE_REPORT.json',{'episodes':assets,'newLibraryIdsAdded':0,'humanApproval':STATUS,
         'reusedBrand':['tomhung-cosmic-v1','voice-tomhung','Hook Director','Signature Sound','CaptionLayer','Nebula Reverie']})
    p=collect_performance(paths)
    write_report(qa,preview,reg,p)
    shutil.copyfile(HERE/'CINEMATIC_ARCHITECTURE_AUDIT.md',OUT/'CINEMATIC_ARCHITECTURE_AUDIT.md')
    for f in (HERE.parent/'phase14c').glob('*INDEX_COMPACT.json'):
        shutil.copyfile(f,OUT/f.name)
    versions=load(CACHE/'reel-spec.json')['scenes']
    shots=load(CACHE/'reel-timeline.json')['shots']
    save(OUT/'CINEMATIC_INDEX_COMPACT.json',{'profiles':[{k:item[k] for k in ('id','layout','objective')}|
      {'camera':item['camera']['mode'],'from':shot['globalStartFrame'],'toExclusive':shot['globalEndFrame'],
       'transition':item.get('bridge',{}).get('type'),'typography':sorted({a['type'] for a in item['annotations']})}
      for item,shot in zip(versions,shots,strict=True)],'evidence':'cinematic-test-reel.mp4','sourceIdsStable':True})
    docs={p.name:p for p in OUT.iterdir() if p.suffix in {'.md','.json','.webp'} and p.name!='delivery-manifest.json'}
    videos={p.name:p for p in OUT.glob('*.mp4')}
    archive(OUT/'review-lite.zip',docs)
    for video in videos.values():assert video.stat().st_size<10_000_000,video.name
    source={f'source/{p.relative_to(HERE).as_posix()}':p for p in HERE.rglob('*') if p.is_file() and p.suffix in {'.mjs','.html','.tsx','.py','.md','.json'}}
    for p in ('phase14b/world-camera.mjs','phase14c/composer.mjs','phase14c/studio.mjs','phase14c/measure.py'):
        source[f'engine-seams/{p}']=HERE.parent/p
    for route in paths:
        donor=STUDIO/'out/phase14c-worktree/out'/f'cosmic-phase14c-{route}'
        for name in ('timeline.json','subtitles.srt','sfx-event-timeline.json','audio-qa-v2-report.json'):
            if (donor/name).is_file():source[f'locked-input/{route}/{name}']=donor/name
    source.update({f'checkpoints/{p.name}':p for p in CACHE.glob('reel-*.json')})
    source.update({f'qa-history/{p.relative_to(CACHE).as_posix()}':p for folder in ('first-review','second-review')
       for p in (CACHE/folder).glob('*') if p.suffix in {'.json','.webp'}})
    source.update({f'logs/{p.name}':p for p in CACHE.glob('*.log')})
    archive(OUT/'full-archive.zip',{**docs,**videos,**source})
    files={k:digest(p) for k,p in {**videos,**{n:OUT/n for n in ('full-archive.zip','review-lite.zip')}}.items()}
    save(OUT/'delivery-manifest.json',{**SAFETY,'files':files})


if __name__=='__main__':
    main()
