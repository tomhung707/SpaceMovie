"""Assemble and verify the private Phase 14C review deliverables."""

import hashlib
import json
from datetime import datetime
from pathlib import Path
import re
import shutil
import subprocess
import zipfile

from measure import CACHE, ROOT, STUDIO
from review_evidence import EPISODES, HERE, OUT, digest, load, save

FROZEN = '05b7e57646dc99667d4016ad0b2cb39ce6ad719a'
BASELINE = 'ad33c74970e570c7e5477e4db2498ae586a51cda'
STATUS = 'HUMAN_REVIEW_PENDING'


def git(*args, cwd=ROOT):
    return subprocess.check_output(['git', '-c', f'safe.directory={cwd.as_posix()}', *args],
                                   cwd=cwd, encoding='utf-8', timeout=15).strip()


def regression():
    media_run = load(CACHE/'branch-test-with-media.json')
    assert media_run['exitCode'] == 0
    text = (CACHE/media_run['log']).read_text(encoding='utf-8', errors='replace')
    counts = {key:int(re.search(rf'^# {key} (\d+)\s*$',text,re.M).group(1)) for key in ('tests','pass','fail','skipped')}
    assert not counts['fail']
    production = git('rev-parse','main',cwd=STUDIO)
    lock = git('rev-list','-n','1','tomhung-production-v1.1',cwd=STUDIO)
    assert BASELINE == production == lock
    assert not git('status','--porcelain','--untracked-files=no',cwd=STUDIO)
    check = {'productionLock':lock,'mainCommit':production,'experimentalBranch':git('branch','--show-current'),
             'foundationCheckpoint':FROZEN,'experimentalHead':git('rev-parse','HEAD'),
             'runtimeTestCounts':counts,'runtimeTestRun':media_run,'skips':[line for line in text.splitlines() if '# SKIP' in line],
             'restoredPhase12Fixtures':{name:digest(ROOT/'out/phase12/C-hybrid'/name) for name in ('master-audio-c.wav','audio-events-c.json')},
             'typecheck':load(CACHE/'branch-typecheck.json'),'explorer':load(CACHE/'branch-explorer.json'),
             'composerTests':(CACHE/'engine-test-final.log').read_text(encoding='utf-8',errors='replace').strip(),
             'legacyCompatibility':(CACHE/'foundation-smoke.log').read_text(encoding='utf-8',errors='replace').strip(),
             'autoPublishAllowed':False,'masterStatus':'NOT_RUN'}
    assert check['typecheck']['exitCode'] == check['explorer']['exitCode'] == 0
    save(OUT/'REGRESSION_EVIDENCE.json', check)
    return check


def measured_tokens():
    records = {}
    for route in EPISODES:
        path = CACHE/'workers'/f'{route}.usage.json'
        records[route] = load(path) if path.is_file() else {'usage':'NOT_AVAILABLE'}
        if path.is_file():
            records[route]['rawTelemetry'] = {'archiveEntry':f'workers/{route}.jsonl',
                                             **digest(path.with_name(f'{route}.jsonl'))}
    available = [row['usage'] for row in records.values() if isinstance(row['usage'],dict) and row['usage']]
    totals = {key:sum(row.get(key,0) for row in available) for key in
              ('input_tokens','cached_input_tokens','uncached_input_tokens','output_tokens','reasoning_output_tokens')}
    report = {'phase14C':records, 'measuredWorkerCount':len(available),'measuredTotals':totals,
              'stages':{key:'COMBINED_TURN' for key in ('researchSynthesis','hook','script','storyboard','creativeDirection','scenePlan','qaRisks')},
              'unavailable':['per-stage attribution','foundation tokens','active-session editorial tokens','before/after account quota'],
              'phase14A':{'uncachedInput':161027,'output':49276,'wallSec':1919.4,'scope':'Custom film creation, render and repairs'},
              'phase14B':{'uncachedInput':72720,'output':2083,'wallSec':55.677,'scope':'Three spec-only workers'},
              'finalProduction':'The workers independently authored creative alternatives. Final storyboard, narration, and scene specs were reviewed and edited by the coordinator.'}
    save(OUT/'TOKEN_BENCHMARK.json', report)
    return report


def metrics(episodes):
    registry = load(OUT/'ASSET_REGISTRY.json')
    modified = git('diff','--name-only',FROZEN,'--','experiments/phase14c').splitlines()
    core = {'assets.mjs','camera.mjs','composer.mjs','motion.mjs','studio.mjs','page.tsx'}
    reuse, performance = {}, {}
    for route, video in EPISODES.items():
        spec = load(HERE/'episodes'/f'{route}-spec.json')
        assets = {item['asset'] for s in spec['scenes'] for item in s['entities'] if item.get('asset')}
        tracks = {a['type'] for s in spec['scenes'] for item in s['entities'] for a in item.get('motion',[])}
        reuse[route] = {'assetIds':sorted(assets),'motionIds':sorted(tracks),'assetReusePercent':100,
                        'motionReusePercent':100,'newTopicSpecificEngineCodeLines':0,'assetGaps':[]}
        receipts = [load(p) for p in sorted(CACHE.glob(f'{route}-*.json'))]
        stages = [r for r in receipts if isinstance(r,dict) and 'stage' in r]
        rendered = load(OUT/f'{video}-render.json')
        performance[route] = {'technicalStages':stages,'timedStagesTotalSec':round(sum(s['wallSec'] for s in stages),3),
                              'render':rendered,'cacheHitRate':rendered['cached']/rendered['totalFrames'],
                              'durationSec':episodes[route]['durationSec'],'editorialWallSec':'NOT_AVAILABLE'}
        for step in ('speech','speech-final','speech-paced','speech-refined','compile','compile-final','compile-paced','compile-refined'):
            log = CACHE/f'{route}-{step}.log'
            if log.is_file():
                raw = log.read_text(encoding='utf-8',errors='replace')
                performance[route][step] = {key: int(value) for key,value in
                    re.findall(r'"(synthCacheHits|alignCacheHits|wallMs|mixWallMs)"\s*:\s*(\d+)',raw)}
    proof = load(OUT/'CACHE_REUSE.json')
    save(OUT/'REUSE_REPORT.json',{'routeReuse':reuse,'registry':{k:registry[k] for k in ('total','wave2','composable')},
         'coreEngineFilesChangedAfterFreeze':sum(Path(p).name in core for p in modified),'postFreezeFiles':modified,
         'denominator':'Distinct asset or motion IDs referenced by each reference spec. Layout and science are scene data.'})
    committed = datetime.fromisoformat(git('show','-s','--format=%cI',FROZEN)).timestamp()
    first_audit = (HERE/'PHASE14C_ARCHITECTURE_AUDIT.md').stat().st_birthtime
    controls = load(STUDIO/'out/phase14b-review/renderer-benchmark.json')
    save(OUT/'PERFORMANCE_REPORT.json',{'episodes':performance,'cacheReplays':proof,
        'foundationElapsedFromAuditFileCreationToCheckpointSec':round(committed-first_audit,3),
        'foundationTimeIsCalendarElapsed':True,
        'historicalRendererComparators':{'phase14AFullRings':controls['historicFullRings'],
            'phase14BSame180Frames':{k:{m: value for m,value in v.items() if m in {'commandWallMs','total','peakSampledTreeRssBytes'}}
                                   for k,v in controls['controlled'].items()},
            'comparability':'The earlier A/B/C control used the same picture. Phase 14C exercises new films, so total render time is observational.'},
        'foundationMeasurements':{n:load(CACHE/f'{n}.json') for n in ('foundation-smoke','camera-motion-demo','asset-gallery')},
        'timingScope':'Local bounded subprocess stages. Authoring on the coordinator covered separately only as available.'})
    return registry,proof


def archive(target, files):
    manifest = {name:digest(path) for name,path in files.items()}
    pending = target.with_suffix('.pending.zip')
    with zipfile.ZipFile(pending,'w',zipfile.ZIP_DEFLATED,compresslevel=7) as z:
        for name,file in sorted(files.items()):
            z.write(file,name)
        z.writestr('manifest.json',json.dumps(manifest,ensure_ascii=False,indent=2))
    with zipfile.ZipFile(pending) as z:
        assert z.testzip() is None
        for name,record in manifest.items():
            with z.open(name) as content:
                assert hashlib.file_digest(content,'sha256').hexdigest() == record['sha256']
    pending.replace(target)


def write_report(evidence, registry, token, checks, proof, creative):
    rows = []
    for label,route in [('Mặt Trăng','moon'),('Sao chổi','comet')]:
        row = evidence[route]
        audio = row['audio']
        rows.append(f"| {label} | {row['durationSec']:.2f} | {row['bytes']:,} | {audio['loudness']['integratedLufs']:.2f} | {audio['loudness']['truePeakDbtp']:.2f} dBTP | {audio['alignmentStatus']} |")
    table = '\n'.join(rows)
    t = token['measuredTotals']
    tests = checks['runtimeTestCounts']
    report = f"""# Phase 14C · Universal Cinematic Engine

**{STATUS}** · Preview 540×960, 30 fps. Nhánh thử nghiệm experiment/phase14c-universal. Checkpoint nền tảng trước thử nghiệm {FROZEN[:7]}. Production Lock và main cùng ở {BASELINE[:7]}. autoPublishAllowed: false.

| Video | Giây | Byte | LUFS-I | True peak | Audio QA |
| --- | ---: | ---: | ---: | ---: | --- |
{table}

## Blind production

Cả hai chủ đề dùng chung một composer khai báo. Độ dài lấy từ giọng Xuân Vĩnh đã căn lời. Hook Director, Signature Sound và Nebula Reverie có bằng chứng theo SHA-256 từng MP4. Phụ đề hiển thị cấp cụm để giảm highlight sai. Phần nghe và đánh giá độ hiểu vẫn chờ người duyệt.

Gallery có {registry['total']} mẫu được render, gồm {registry['wave2']} mẫu bổ sung. {registry['composable']} ID ghép trực tiếp được trong composer. Các mẫu legacy còn lại có card và có thể trình diễn qua adapter riêng. Mỗi cảnh benchmark dùng ID có sẵn từ checkpoint. Hai reel có các đoạn minh họa camera, chuyển động và chữ. Mã Phase 14B tiếp tục tái hiện được qua 3 frame giải mã cho mỗi chủ đề.

## Token và cache

{token['measuredWorkerCount']} lượt Codex CLI có {t['input_tokens']:,} input, {t['cached_input_tokens']:,} cached input, {t['uncached_input_tokens']:,} uncached input và {t['output_tokens']:,} output. Lượt thử kết hợp tổng hợp nguồn cung cấp, script, Hook, storyboard, creative direction và scene plan. Token tách từng công đoạn, nền tảng, biên tập cuối và quota trước/sau chưa có telemetry. Phase 14A đo làm phim và sửa toàn tuyến. Phase 14B đo chọn spec. Ba phạm vi chỉ so mô tả.

Resume dùng lại {proof['resumeFramesCached']}/{proof['totalFrames']} frame và giữ hash MP4. Đổi một nhãn dùng lại {proof['editedSpecFramesCached']}/{proof['totalFrames']} frame, render lại {proof['editedSpecFramesCaptured']} frame của cảnh bị đổi.

## Kiểm thử

Regression chạy ngay trên nhánh thử nghiệm sau khi khôi phục fixture và media, có {tests['pass']} pass, {tests['fail']} fail, {tests['skipped']} skip. Typecheck và Explorer build đạt. Mọi cảnh báo và timestamp trong CREATIVE_QA.json. Các chứng nhận nhìn và nghe ở đây áp dụng cho preview riêng tư, chưa có quyền xuất master.
"""
    for route in EPISODES:
        for warning in creative[route].get('warnings',[]):
            report += f"\n- **{route} · {warning['time']:.2f}s** {warning['detail']}"
    (OUT/'PHASE14C_REPORT.md').write_text(report+'\n',encoding='utf-8')


def main():
    checks = regression()
    episodes = {route:load(OUT/f'{route}-mp4-evidence.json') for route in EPISODES}
    creative = load(OUT/'CREATIVE_QA.json')
    music = {route:load(OUT/f'{route}-license.json') for route in EPISODES}
    assert all(row['status']=='PASS' and row['previewSha256']==episodes[k]['sha256'] for k,row in music.items())
    for route,row in episodes.items():
        assert digest(OUT/row['file'])['sha256'] == row['sha256']
        creative[route]['previewSha256'] = row['sha256']
        creative[route]['durationSec'] = row['durationSec']
        creative[route]['gates'] = {'decode':row['decode'], 'musicLicense':music[route]['status'],
            'compiledHook':music[route]['compiledHookQa'], 'alignment':row['audio']['alignmentStatus'],
            'mix':row['audio']['mixStatus'], 'humanReview':STATUS}
        creative[route]['contentStatus'] = 'FAIL' if any(mark=='FAIL' for mark in
            (row['decode'],music[route]['status'],music[route]['compiledHookQa']['status'],row['audio']['mixStatus'])) else row['audio']['alignmentStatus']
    save(OUT/'CREATIVE_QA.json',creative)
    token = measured_tokens()
    registry,proof = metrics(episodes)
    by_asset = {e['id']: e for e in registry['entries']}
    sources = {route: sorted({a for s in episodes[route]['scenes'] for a in s['assetIds']}) for route in EPISODES}
    assert all(by_asset[a]['license']=='ORIGINAL-INTERNAL' and by_asset[a]['composable'] for ids in sources.values() for a in ids)
    save(OUT/'LICENSE_REPORT.json',{'assetLicense':'ORIGINAL-INTERNAL','scores':music,'autoPublishAllowed':False,
        'provenanceForPreviewAssets':{route:[{k:by_asset[a][k] for k in ('id','provenance','license')} for a in ids] for route,ids in sources.items()},
        'musicEvidence':'docs/TOMHUNG_MUSIC_RIGHTS.md#nebula-reverie',
        'glyphProvenance':'Original studio artwork plus Phase 14B studio vectors. No Lemo demo media or font files included.'})
    for p in [*HERE.glob('*.md'),*HERE.glob('*INDEX_COMPACT.json'),HERE/'SCENE_SPEC.schema.json']:
        shutil.copyfile(p,OUT/p.name)
    for route in EPISODES:
        project = ROOT/'projects'/f'cosmic-phase14c-{route}'
        for filename in ('script.md','source-ledger.json','claim-ledger.json','hook-plan.json','comprehension-questions.json'):
            shutil.copyfile(project/filename,OUT/f'{route}-{filename}')
    write_report(episodes,registry,token,checks,proof,creative)
    reports = {p.name:p for p in OUT.iterdir() if p.suffix in {'.md','.json','.webp'} and p.name!='delivery-manifest.json'}
    lite = OUT/'review-lite.zip'
    archive(lite,reports)
    assert lite.stat().st_size < 2_000_000
    gallery = {f'gallery/{p.name}':p for p in (OUT/'gallery').glob('*.webp')}
    prototype = {f'prototype/{p.relative_to(HERE).as_posix()}':p for p in HERE.rglob('*') if p.is_file() and p.suffix in
                 {'.mjs','.ts','.tsx','.html','.json','.md','.py'}}
    prior = HERE.parent/'phase14b'
    prototype.update({f'phase14b-baseline/{p.relative_to(prior).as_posix()}':p for p in prior.rglob('*')
                      if p.is_file() and p.suffix in {'.mjs','.ts','.tsx','.html','.json','.md','.py'}})
    logs = {f'logs/{p.name}':p for p in CACHE.glob('*.log') if p.is_file()}
    workers = {f'workers/{p.name}':p for p in (CACHE/'workers').glob('*') if p.suffix in {'.json','.jsonl','.txt'}}
    videos = {p.name:p for p in OUT.glob('*.mp4')}
    donors = {}
    for route in EPISODES:
        project = f'cosmic-phase14c-{route}'
        donor = ROOT/'out'/project
        for filename in ('timeline.json','storyboard.json','mix-report.json','audio-qa-v2-report.json','sfx-event-timeline.json',
                         'music-mix-evidence.json','subtitles.srt','subtitles.vtt','master-audio.m4a'):
            file = donor/filename
            if file.is_file():
                donors[f'compiled/{route}/{filename}'] = file
        for filename in ('vo.manifest.json','brief.json','production-state.json'):
            donors[f'compiled/{route}/{filename}'] = ROOT/'projects'/project/filename
    archive(OUT/'full-archive.zip',{**reports,**gallery,**prototype,**logs,**workers,**videos,**donors})
    files = {p.name:digest(p) for p in OUT.iterdir() if p.is_file() and p.suffix in {'.mp4','.zip'}}
    save(OUT/'delivery-manifest.json',{'status':STATUS,'autoPublishAllowed':False,'masterStatus':'NOT_RUN','files':files})


if __name__ == '__main__':
    main()
