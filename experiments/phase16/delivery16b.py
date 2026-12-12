"""Verify final files, collect post-render evidence, and create the two local review archives."""
from pathlib import Path
import json
import re
import shutil
import subprocess
from zipfile import ZipFile,ZIP_DEFLATED
from hashlib import file_digest
from paths import CACHE,HERE,OUT,ROUTES,ROOT,STUDIO,read,save,sha,run
from polish import MARKS
from certify import verify,local_bundle

BASE=STUDIO/'out/phase16-review'
def ref(folder,name):
    return subprocess.check_output(['git','-c','safe.directory='+folder.as_posix(),'-C',str(folder),'rev-parse',name],
                                   text=True,timeout=15).strip()
def manifest(files):
    return {name:{'bytes':p.stat().st_size,'sha256':sha(p)} for name,p in files.items()}

def zip_review(name,files):
    p=OUT/name
    t=p.with_suffix('.pending.zip')
    expected=manifest(files)
    with ZipFile(t,'w',ZIP_DEFLATED,compresslevel=7) as z:
        z.writestr('manifest.json',json.dumps(expected,ensure_ascii=False,indent=2)+'\n')
        for key,value in files.items():z.write(value,key)
    with ZipFile(t) as z:
        assert z.testzip() is None
        for n,d in expected.items():
            with z.open(n) as f:assert file_digest(f,'sha256').hexdigest()==d['sha256']
    t.replace(p)
    return p

def final_inputs():
    clips=[]
    for route,folder in ROUTES.items():
        path=OUT/folder
        video=path/(route+'-c.mp4')
        q=verify(path,video)
        orig=BASE/folder
        source=read(orig/'preview-evidence.json')
        plan=read(path/'music-qa.json')
        q['audioAlignment']=source['audio']['alignmentStatus']
        q['sameNarrationSha256']=plan['voiceSha256']==read(orig/'music-qa.json')['voiceSha256']
        assert q['sameNarrationSha256']
        q['localMasking']=plan['localMasking']
        q['hostScenes']=sum(bool(s.get('host')) for s in read(path/'resolved-spec.json')['scenes'])
        q['specChange']=sha(orig/'resolved-spec.json')!=sha(path/'resolved-spec.json')
        clips.append({'title':read(path/'resolved-spec.json')['title'],'folder':folder,'kind':'C','episode':route,**q})
        save(path/'preview-evidence.json',q)
        local_bundle(path)
    for item in sorted((CACHE/'topics').glob('*/topic.json')):
        topic=read(item)
        p=OUT/'new'/topic['id']
        assert topic['stage']=='PREVIEW_RENDERED',topic['id']
        q=read(p/'preview-evidence.json')
        assert q['sha256']==sha(p/q['file'])==topic['sha256']
        spec=read(p/'resolved-spec.json')
        for e in spec['scenes']:
            assert e['entities'] and e['objective']
        research=read(item.parent/(topic['id']+'-research.json'))
        shutil.copy2(item,p/'topic-ticket.json')
        shutil.copy2(item.parent/'editorial.json',p/'editorial.json')
        known={s['id'] for s in research['sources']}
        assert all(set(line['sourceIds'])<=known for line in research['script'])
        save(p/'science-visual-evidence.json',{'title':topic['topic'],'renderSha256':q['sha256'],'sources':research['sources'],
            'beats':[{'shot':s['id'],'claim':v['claim'],'kind':v['evidenceType'],'visual':s['objective'],'assets':[e['asset'] for e in s['entities'] if e.get('asset')],
              'limits':v['qualification'],'sourceIds':v['sourceIds']} for s,v in zip(spec['scenes'],research['script'],strict=True)],
             'status':'HUMAN_REVIEW_PENDING'})
        local_bundle(p)
        clips.append({'title':topic['topic'],'folder':'new/'+topic['id'],'kind':'TOPIC','episode':topic['id'],**q})
    assert sum(c['kind']=='TOPIC' for c in clips)==3
    return clips

def reports(clips):
    main=ref(STUDIO,'main');lock=ref(STUDIO,'tomhung-production-v1.1^{commit}')
    assert main==lock and main.startswith('ad33c74')
    regress={}
    for name in ['regression','experimental','typecheck','explorer','polish-tests','sound-tests','inherited-sound-tests']:
        e=read(CACHE/(name+'.json'))
        assert e['exitCode']==0
        e['logSha256']=sha(CACHE/e['log'])
        e['counts']=dict(re.findall(r'^# (tests|pass|fail|skipped) (\d+)\s*$',(CACHE/e['log']).read_text(encoding='utf8',errors='replace'),re.M))
        regress[name]=e
    new=[c for c in clips if c['kind']=='TOPIC']
    memory=read(BASE/'CHANNEL_MEMORY.json')
    for c in clips:
        p=OUT/c['folder']
        spec=read(p/'resolved-spec.json')
        memory['entries'].append({'id':c['episode']+'-16b','topic':c['title'],'status':'rendered',
             'renderHash':c['sha256'],'hook':read(p/'hook-plan.json')['spokenText'],
             'claims':[r['statement'] for r in read(p/'claim-ledger.json')['claims']],
             'summary':[s['objective'] for s in spec['scenes']],
             'hostActions':[s['host'].get('action',s['host']['motion']) for s in spec['scenes'] if s.get('host')],
             'cameras':[s['camera'].get('recipe',s['camera']['mode']) for s in spec['scenes']],
             'music':read(p/'music-qa.json')['score']['id']})
    save(OUT/'CHANNEL_MEMORY.json',memory)
    save(OUT/'regression-evidence.json',{'head':ref(ROOT,'HEAD'),'productionLock':lock,'main':main,'checks':regress})
    stages={}
    for c in clips:
        label=c['episode']; measured={}
        for task in CACHE.glob('*'+label+'*.json'):
            e=read(task)
            if 'wallSec' in e:measured[task.stem]={k:e[k] for k in ['wallSec','exitCode','timedOut']}
        stages[label]={'stageMeasurements':measured,'renderFrames':{k:c['render'][k] for k in ['captured','cached','wallMs']}}
    save(OUT/'performance-report.json',{'measuredStages':stages,'externalApiCallsDuringLocalRenderAndQa':0,
         'batchResumption':read(CACHE/'topic-resume.json'),
         'wallScope':'Individual local subprocesses, including retries. Authoring time and gaps between stages are excluded.'})
    save(OUT/'token-benchmark.json',{'status':'NOT_AVAILABLE_FOR_INDEPENDENT_TOPIC_ATTRIBUTION','coordinator':'NOT_AVAILABLE',
        'workers':{'count':0,'usage':'NOT_APPLICABLE'},'cachedInput':None,'uncachedInput':None,'output':None,'reasoning':None,
        'reason':'Single Codex turn shared research and production work. Local rendering, QA, and audio/toolchain did not meter API usage.',
        'separateWallTimeEvidence':'performance-report.json'})
    save(OUT/'end-to-end-production.json',{'topicOnlyTickets':[c['title'] for c in new],
         'entrypoint':'experiments/phase16/topic.py','workflow':'Agent sourced and authored editorial briefs through the normal skill; shared compiler generated the scene spec.',
         'episodes':[{'title':c['title'],'file':c['folder']+'/'+c['file'],'sha256':c['sha256'],'scenes':len(c['motion']),
           'audioAlignment':c['audioAlignment'],'visualWarnings':c['visualWarnings'],'editorial':'HUMAN_REVIEW_PENDING'} for c in new],
         'manualBoundary':'Assistant authored and checked research, creative choices and story beats. No independently metered topic-to-draft model service or interactive IDE UI invocation was exercised.',
         'status':'RENDERED_AND_VERIFIED_HUMAN_REVIEW_PENDING'})
    save(OUT/'release-readiness.json',{'stage':'HUMAN_REVIEW_PENDING','productionPromotion':'HOLD',
         'master':'NOT_RUN','autoPublishAllowed':False,'open':['Human playback and review','Independent per-topic token telemetry unavailable',
          'Antigravity UI workflow has no separate end-to-end recording','Underlying force-alignment confidence notices remain visible'],
         'evidence':'PHASE16B_REPORT.md'})
    (OUT/'REMAINING_LIMITATIONS.md').write_text(
       '# Phần còn mở\n\n'
       '- Chờ người dùng nghe các cửa sổ SFX trên điện thoại và duyệt diễn xuất trong MP4.\n'
       '- Cảnh báo AUDIO_QA_INCOMPLETE giữ nguyên từ bộ căn lời. Những trang dưới 0,65 giây còn lại được ghi trong báo cáo từng video.\n'
       '- Từ topic đến bản nháp vẫn có khâu model kiểm chứng nguồn, chọn cách kể và biên tập lời đọc. Ba topic đều dùng compiler và renderer chung.\n'
       '- Không có telemetry token độc lập theo đề tài hoặc lần chạy UI Antigravity riêng. Số đo thời gian lấy từ tiến trình local.\n'
       '- Duyệt master, public release và điều kiện kiếm tiền nằm ngoài trạng thái preview.\n',encoding='utf8')
    notes=['# Phase 16B · TomHưng','','**HUMAN_REVIEW_PENDING**','','| Video | Thời lượng | Preview |','|---|---:|---|']
    for e in clips:notes.append(f"| {e['title']} | {e['seconds']:.2f} giây | [{e['kind']}]({e['folder']}/{e['file']}) |")
    notes+=['','Sáu bản C dùng lại lời đọc và bản nhạc đã có. Điều chỉnh các bus cạnh tranh trong cửa sổ lời nói tại sáu mốc kiểm tra. Vẫn giữ Signature Sound.',
      '', 'Các trang phụ đề sử dụng cùng một timeline cho SRT và chữ trên hình. Từ lẻ được ghép theo câu. Những trang ngắn còn lại và tốc độ đọc cao được ghi theo tập. AUDIO_QA_INCOMPLETE được giữ.',
      '', 'Ba ticket mới khởi tạo bằng chuỗi chủ đề. Agent biên tập nghiên cứu, lời dẫn và vật chứng, sau đó compiler chung tạo scene spec. Asset đường hầm được nhánh thử nghiệm đăng ký và render gallery.',
      '', 'Đối chiếu full regression, SDK/voice và Music License Gate theo từng MP4. Không có telemetry độc lập về token theo đề tài. Lệnh skill đã chạy trong workspace Codex, chưa thử thao tác UI Antigravity riêng.',
      '', 'Production Lock v1.1 ở ad33c74. Phase 16B chờ người dùng duyệt. Master NOT_RUN, autoPublishAllowed false.','']
    (OUT/'PHASE16B_REPORT.md').write_text('\n'.join(notes),encoding='utf8')

def package():
    clips=final_inputs()
    for reel in ['creative-comparison.mp4','audio-masking-comparison.mp4']:
        run('ffmpeg','-v','error','-nostdin','-xerror','-i',OUT/reel,'-f','null','-',seconds=100)
    reports(clips)
    shutil.copy2(HERE/'TOMHUNG_QUICK_START.md',OUT/'TOMHUNG_QUICK_START.md')
    all_files={}
    for p in OUT.rglob('*'):
        if not p.is_file() or p.suffix in ('.m4a','.wav','.zip') or p.name.endswith('.pending.mp4') or p.name=='delivery-manifest.json':continue
        all_files[p.relative_to(OUT).as_posix()]=p
    lite={n:p for n,p in all_files.items() if p.suffix in ('.md','.json','.webp','.srt') and p.name not in
             ('aligned-timeline.json','resolved-spec.json','CHANNEL_MEMORY.json')}
    all_files['review-lite.zip']=zip_review('review-lite.zip',lite)
    assert all_files['review-lite.zip'].stat().st_size<5_000_000
    all_files['full-archive.zip']=zip_review('full-archive.zip',all_files)
    save(OUT/'delivery-manifest.json',{'status':'HUMAN_REVIEW_PENDING','master':'NOT_RUN','autoPublishAllowed':False,
         'head':ref(ROOT,'HEAD'),'contents':manifest(all_files)})
    print([(n,all_files[n].stat().st_size,sha(all_files[n])) for n in ['review-lite.zip','full-archive.zip']])

if __name__=='__main__':package()

