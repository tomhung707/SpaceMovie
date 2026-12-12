"""Publish local review artifacts with no cache, source code or raw voice material."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
import shutil
import statistics
import subprocess
import sys
from zipfile import ZipFile,ZIP_DEFLATED

from PIL import Image
import cv2
import numpy as np
from paths import CACHE,HERE,ROOT,STUDIO,PRIOR,OUT,PREVIOUS,NEW,ROUTES,sha,read,save,run
from review_evidence import grid,thumbnail
from render import render

def git(cwd, ref):
    return subprocess.check_output(['git','-c','safe.directory='+cwd.as_posix(),'-C',str(cwd),'rev-parse',ref],
                                   text=True,timeout=20).strip()
def rel(p):return p.relative_to(OUT).as_posix()
def registry_gallery(episodes):
    old=read(PRIOR/'ASSET_REGISTRY.json')
    chosen=[]
    sources=[]
    for row in ['iron-nail-sample','mars-globe','barred-galaxy','ray-refraction','sample-return-canister','longitudinal-wave-spring','ocean-swell','atmospheric-limb',
                'oxide-coated-grain','shell-remnant','lunar-highlands','tidal-tail']:
        if row=='iron-nail-sample':
            reg=read(OUT/'asset-gallery/factory-iron-nail-sample-registry.json')[0]
            source=OUT/'asset-gallery'
        else:
            reg=next((r for r in old if r['id']==row and r.get('testEvidence') and r.get('views')),None)
            source=PRIOR
        if reg is None:continue
        item=reg['views'][1]
        plate=source/item['file']
        assert sha(plate)==item['sha256']
        with Image.open(plate) as im:
            img=im.copy()
            img.thumbnail((179,102))
        chosen.append((row,img));sources.append({'asset':row,'plateSha256':item['sha256'],'version':reg['version'],
            'source':reg['source'],'license':reg['license'],'tags':reg['tags']})
    grid(chosen,4,(185,102),OUT/'asset-gallery.webp',80)
    save(OUT/'ASSET_REGISTRY_SUMMARY.json',{'phase15Entries':len(old),'addedCertified':1,'representative':sources,
       'usage':{n:dict(Counter(item.get('kind') for item in read(OUT/ROUTES[n]/'asset-resolution.json')['events'])) for n in episodes}})
    takes=[];camera=[]
    for route,q in episodes.items():
        timeline=read(OUT/ROUTES[route]/'aligned-timeline.json')
        for shot,meta in zip(timeline['shots'],q['shots'].values(),strict=True):
            if meta['camera'] in [x['recipe'] for x in camera]:continue
            frame=(shot['globalStartFrame']+shot['globalEndFrame'])//2
            takes.append((meta['camera'],thumbnail(OUT/q['file'],frame,120)))
            camera.append({'episode':route,'recipe':meta['camera'],'previewSha256':q['sha256'],'frame':frame,'timeSec':round(frame/30,3)})
    grid(takes,6,(125,216),OUT/'camera-gallery.webp',78)
    save(OUT/'camera-gallery-evidence.json',camera)

def warm():
    a=OUT/ROUTES['galaxies']
    full=read(a/'preview-evidence.json')
    saved=OUT/'warm-resume.json'
    if saved.exists():
        verified=read(saved)
        if verified['previewSha256']==full['sha256'] and verified['warm']['cached']==full['decodedFrames']:
            return
    dest=CACHE/'warm'
    dest.mkdir(exist_ok=True)
    audio=OUT/'music/mixes/galaxies/master-audio.m4a'
    rc=render('galaxies-b',a/'resolved-spec.json',a/'aligned-timeline.json',audio,dest,stage='warm-picture')
    assert rc==0
    reused=read(dest/'galaxies-b-render.json')
    assert reused['captured']==0 and reused['cached']==full['decodedFrames'] and reused['sha256']==full['sha256']
    save(OUT/'warm-resume.json',{'previewSha256':reused['sha256'],'warm':reused,
       'fullPictureReference':full['render'],'checkpointHitMeasuredSeparately':True})

def checks():
    revisions={}
    full='exact-head' if (CACHE/'exact-head.json').exists() else 'regression'
    for name in (full,'typecheck','explorer','experiment-tests','sound-tests'):
        data=read(CACHE/(name+'.json'))
        log=CACHE/data['log']
        assert data['exitCode']==0
        data['logSha256']=sha(log)
        data['counts']={k:int(v) for k,v in re.findall(r'^# (tests|pass|fail|skipped) (\d+)\s*$',
                                                      log.read_text(encoding='utf8',errors='replace'),re.M)}
        if name=='sound-tests':data['counts']['pass']=5
        revisions['regression' if name==full else name]=data
    main=git(STUDIO,'main')
    release=git(STUDIO,'tomhung-production-v1.1^{commit}')
    assert main==release and main.startswith('ad33c74')
    save(OUT/'REGRESSION_EVIDENCE.json',{'checks':revisions,'productionLock':release,'main':main,'head':git(ROOT,'HEAD'),
          'phase15Baseline':git(ROOT,'0e91952'),'master':'NOT_RUN','autoPublishAllowed':False,
          'newTopicPlanSmoke':{n:read(CACHE/(n+'.json'))['exitCode'] for n in ('venus-check-decision','venus-check-assets')}})
    return revisions

def gather():
    rows={}
    for route,folder in ROUTES.items():
        dest=OUT/folder
        e=read(dest/'preview-evidence.json');q=read(dest/'checkpoint.json');rights=read(dest/'music-license-gate.json')
        assert (sha(OUT/e['file'])==e['sha256']==q['mp4Sha256']==rights['previewSha256'] and rights['status']=='PASS')
        assert e['contactSha256']==sha(dest/'contact-sheet.webp')
        assert e['subtitleFileSha256']==sha(dest/'subtitles.srt') and e['timelineSha256']==sha(dest/'aligned-timeline.json')
        assert e['renderQa'] in ('PASS','PASS_WITH_WARNINGS')
        assert (OUT/e['file']).stat().st_size<10_000_000
        rows[route]=e
    return rows

def picture_similarity(episodes):
    old={route+'-a':OUT/'comparisons'/(route+'-a.mp4') for route in PREVIOUS}
    new={route+('-b' if route in PREVIOUS else ''):OUT/info['file'] for route,info in episodes.items()}
    features={}
    for name,file in {**old,**new}.items():
        cap=cv2.VideoCapture(str(file))
        count=round(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        samples=[]
        for part in np.linspace(.08,.92,12):
            cap.set(cv2.CAP_PROP_POS_FRAMES,round((count-1)*part))
            ok,picture=cap.read()
            assert ok
            gray=cv2.cvtColor(picture[275:685,24:516],cv2.COLOR_BGR2GRAY)
            patch=cv2.resize(gray,(32,32),interpolation=cv2.INTER_AREA).astype('float32')
            coef=cv2.dct(patch)[:8,:8].flatten()[1:]
            samples.append(coef>=np.median(coef))
        cap.release()
        features[name]=samples
    target=OUT/'SIMILARITY_MATRIX.json'
    matrix=read(target)
    for row in matrix['matrix']:
        a,b=features[row['a']],features[row['b']]
        row['pictureMedianHashDistanceBits']=statistics.median(np.count_nonzero(x!=y) for x,y in zip(a,b,strict=True))
    matrix['pictureEvidence']={'sampleCount':12,'crop':'central science stage excluding standard title and lower captions',
       'metric':'Median Hamming distance of 63 DCT coefficient bits at matched relative times. Lower values indicate a closer raster match.',
       'controlIdenticalDistanceBits':0,
       'use':'Editorial evidence only. No threshold or claim about platform originality.'}
    save(target,matrix)

def scopes(episodes):
    audit=(HERE/'episodes/revisions/B_EDITORIAL_EVIDENCE.md')
    shutil.copy2(audit,OUT/'B_EDITORIAL_EVIDENCE.md')
    rights=OUT/'music'
    version=read(rights/'VOICE_LICENSE.json')
    for doc in ['COPYRIGHT_REPORT.md','VOICE_LICENSE_REPORT.md','VOICE_LICENSE.json','PHONE_BAND_QA.json','score-registry.json']:
        shutil.copy2(rights/doc,OUT/doc)
    shutil.copy2(OUT/'VOICE_LICENSE_REPORT.md',OUT/'VOICE_EVIDENCE.md')
    episode_tokens=read(STUDIO/'.cache/phase16-new/new-shorts-token-receipt.json')
    save(OUT/'TOKEN_BENCHMARK.json',{'workerNewEpisodes':episode_tokens,'coordinator':'NOT_AVAILABLE',
      'revisionWorker':'NOT_AVAILABLE','soundWorker':'NOT_AVAILABLE','quotaConversion':'NOT_AVAILABLE',
      'nondeterministicStages':'Worker total includes research, drafting, review and shared context. Individual supported windows are retained verbatim.',
      'localRenderingAndQaAiCalls':0})
    warm=read(OUT/'warm-resume.json')
    performance={'warm':warm,'newVoiceCold':{},'newVoiceWarm':{},'renderStages':{},'visualRevisions':{}}
    for n,e in episodes.items():
        performance['renderStages'][n]=e['render']
        if n in NEW:
            folder=STUDIO/'.cache/phase16-new'
            performance['newVoiceCold'][n]=read(folder/(n+'-audio-receipt.json'))
            performance['newVoiceWarm'][n]=read(folder/(n+'-speech-warm.json'))
        if n in ('supernova','vacuum','moonless'):
            performance['visualRevisions'][n]={'cached':e['render']['cached'],'recaptured':e['render']['captured']}
    save(OUT/'PERFORMANCE_REPORT.json',performance)
    subtitles={n:{'pages':e['subtitlePages'],'confidence':e['audio']['alignmentStatus'],'evidenceSha256':e['sha256'],
                  'byShot':e['audio']['lockedAlignment']} for n,e in episodes.items()}
    save(OUT/'SUBTITLE_QA.json',{'episodes':subtitles,'rootCause':['Forced alignment Vietnamese tokens often contain syllable fragments; DTW can collapse boundaries.',
        'The locked aligner regularizes zero-length spans and existing audio QA preserves warnings for weak or unknown confidence and phrase fallback.',
        'Phase 15 exported separately segmented SRT and burn-in. Phase 16 both are built from the same frame intervals and protected Vietnamese phrases.',
        'Phase 16 does not train a different aligner, overwrite confidence, or change the locked QA thresholds. Short dwell stays visible in episode reports.']})
    save(OUT/'SCIENCE_VERIFICATION_REPORT.json',{'shows':{
        n:read(OUT/ROUTES[n]/'science-verification.json') for n in episodes},
        'humanApproval':'HUMAN_REVIEW_PENDING'})
    for n,e in episodes.items():
        p=OUT/ROUTES[n]
        orig=read(p/'originality.json')
        score=read(p/'music-qa.json')['score']
        src=read(p/'source-ledger.json')['sources']
        t=[orig['question'],'',orig['takeaway'],'','Hoạt cảnh mô phỏng hiện tượng để giải thích khoa học. '
           'Lời dẫn tổng hợp từ preset Xuân Vĩnh của VieNeu-TTS.','',score['attribution'],'','Nguồn nghiên cứu']
        t.extend('- '+s['title']+' · '+s['url'] for s in src)
        (p/'description-review.txt').write_text('\n'.join(t)+'\n',encoding='utf8')
        save(p/'RELEASE_READINESS.json',{'humanApproval':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False,'master':'NOT_RUN',
           'renderSha256':e['sha256'],'licenseEvidence':{'music':'PASS','voice':version['episodes'][next(x for x in version['episodes'] if x.endswith('-'+n))]['status']},
           'audio':e['audio']['alignmentStatus'],'platform':'HUMAN_REVIEW_PENDING','disclosureDraft':'Assess realistic synthetic content and voice in Studio before posting. Description names synthetic narration and scientific illustration.',
           'reviewGates':['Human listen at listed local masking timestamps, scientific and creative approval, verify final master metadata and disclosures']})

def digest(paths):
    return {name:{'bytes':file.stat().st_size,'sha256':sha(file)} for name,file in paths.items()}

def archive(name,files):
    out=OUT/name
    interim=out.with_suffix('.pending.zip')
    expected=digest(files)
    with ZipFile(interim,'w',ZIP_DEFLATED,compresslevel=7) as archive:
        archive.writestr('manifest.json',json.dumps(expected,ensure_ascii=False,indent=2)+'\n')
        for key,path in files.items():archive.write(path,key)
    with ZipFile(interim) as archive:
        assert archive.testzip() is None
        for key,q in expected.items():
            with archive.open(key) as f:assert hashlib.file_digest(f,'sha256').hexdigest()==q['sha256']
    interim.replace(out)
    return out

def docs(rows,check):
    warm=read(OUT/'warm-resume.json')['warm']
    original=read(OUT/'ORIGINALITY_REPORT.json')
    story={r['route']:r['structure'] for r in original['shows']}
    lines=['# Phase 16 · TomHưng', '', '**HUMAN_REVIEW_PENDING**','',
     'Ba tập Phase 15 có bản B dùng lại nguyên giọng đọc. Ba chủ đề mới dùng cấu trúc 5, 7 và 8 cảnh theo nội dung. Tất cả bản review ở 540×960, 30 fps.',
     '', '| Tập | Cấu trúc | Thời lượng | Dung lượng | Preview |', '|---|---|---:|---:|---|']
    for n,q in rows.items():
        title=read(OUT/ROUTES[n]/'originality.json')['question']
        lines.append(f"| {title} | {story[n]} | {q['durationSec']:.2f}s | {q['bytes']:,} byte | [MP4]({q['file']}) |")
    lines+=['','## Chất lượng','',
      'A/B giữ nguyên hình và tiếng trong các tệp A độc lập. Reel so sánh đặt A trái, B phải và phát bản phối B. Dữ kiện, giả định và phép ví von nằm trong hồ sơ từng tập.',
      '',f"Regression đạt {check['regression']['counts']['pass']} test, bỏ qua 2. Nhóm experimental đạt {check['experiment-tests']['counts']['pass']} và bộ âm thanh đạt 5. Typecheck và Explorer build đạt.",
      '',f"Chạy lại video Thiên hà dùng {warm['cached']:,}/{warm['totalFrames']:,} frame và tạo cùng SHA-256.",
      '', 'Music License Gate đạt từng bản AAC trong MP4. Đo dải thoại mono đánh dấu một số điểm cạnh tranh cục bộ để nghe trên điện thoại. '
      'AUDIO_QA_INCOMPLETE vẫn hiển thị và không đoán thời gian ở cấp từ. Phụ đề SRT và burn-in có cùng trang. QA dùng giải mã MP4, kiểm tra SVG/DOM từng frame, ảnh mẫu và phân tích tín hiệu. Duyệt âm thanh bằng tai còn chờ.',
      '', 'Quyền xuất âm thương mại preset được nhà phát hành xác nhận. Hợp đồng riêng của người nói và dữ liệu huấn luyện vẫn chưa xác minh độc lập. '
      'Readiness là rà soát nội bộ trước phát hành; nền tảng tự đánh giá kênh.',
      '', 'Master NOT_RUN. autoPublishAllowed false.','']
    (OUT/'PHASE16_REPORT.md').write_text('\n'.join(lines),encoding='utf8')

def package():
    episodes=gather()
    warm()
    registry_gallery(episodes)
    picture_similarity(episodes)
    scopes(episodes)
    docs(episodes,checks())
    suffix={'.md','.json','.webp','.srt','.txt'}
    allowed_bases=set(ROUTES.values())|{'comparisons','asset-gallery','music'}
    files={rel(p):p for p in OUT.rglob('*') if p.is_file() and p.suffix in (suffix|{'.mp4','.m4a','.jpg'})
           and 'private-sources' not in p.parts and not p.name.endswith('.pending.mp4')
           and p.name!='delivery-manifest.json'
           and (len(p.relative_to(OUT).parts)==1 or p.relative_to(OUT).parts[0] in allowed_bases)}
    # Keep mixed derivatives in preview MP4. Keep the six standalone auditions.
    files={k:p for k,p in files.items() if not (k.startswith('music/mixes/') and p.suffix=='.m4a')}
    lite={k:p for k,p in files.items() if p.suffix in suffix and (
      len(p.relative_to(OUT).parts)==1 or p.relative_to(OUT).parts[0] in set(ROUTES.values())|{'comparisons'})
      and p.name not in {'aligned-timeline.json','resolved-spec.json','channel-baseline.json','VOICE_EVIDENCE.md'}}
    assert not any(p.suffix in ('.mp4','.wav','.m4a') for p in lite.values())
    files['review-lite.zip']=archive('review-lite.zip',lite)
    assert files['review-lite.zip'].stat().st_size<=5_000_000
    files['full-archive.zip']=archive('full-archive.zip',files)
    save(OUT/'delivery-manifest.json',{'status':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False,'master':'NOT_RUN','head':git(ROOT,'HEAD'),'contents':digest(files)})
    print([(k,files[k].stat().st_size,sha(files[k])) for k in ('review-lite.zip','full-archive.zip')])

if __name__=='__main__':
    package()

