"""Build a three-tier delivery with verifiable outputs and separate previews."""
from collections import Counter
from hashlib import file_digest
import json
from pathlib import Path
import re
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED

from PIL import Image
from prepare import ROOT, STUDIO, HERE, REVIEW, CACHE
from review import sha, read, save, ROUTES, NAMES, grid

TITLES={'galaxies':'Điều gì xảy ra khi hai thiên hà va chạm?', 'mars':'Vì sao Sao Hỏa có màu đỏ?',
        'supernova':'Điều gì xảy ra nếu một ngôi sao phát nổ gần Trái Đất?'}
FREEZE='d4c0b57'
def rel(file):
    return file.relative_to(REVIEW).as_posix()

def manifest(files):
    return {key:{'bytes':val.stat().st_size,'sha256':sha(val)} for key,val in files.items()}

def ref(name, root=ROOT):
    return subprocess.check_output(['git','-c','safe.directory='+root.as_posix(),'-C',str(root),'rev-parse',name],
                                   timeout=15,text=True).strip()

def archive(name,files):
    destination=REVIEW/name
    payload=manifest(files)
    pending=destination.with_suffix('.pending.zip')
    with ZipFile(pending,'w',ZIP_DEFLATED,compresslevel=9) as output:
        output.writestr('manifest.json',json.dumps(payload,ensure_ascii=False,indent=2)+'\n')
        for key,src in files.items():output.write(src,key)
    with ZipFile(pending) as check:
        assert not check.testzip()
        for key,expected in payload.items():
            with check.open(key) as member:
                assert file_digest(member,'sha256').hexdigest()==expected['sha256']
    pending.replace(destination)
    print(name,destination.stat().st_size,sha(destination),flush=True)
    return destination

def galleries():
    assets=read(REVIEW/'ASSET_REGISTRY.json')
    coverage={}
    new=sorted([r for r in assets if r.get('testEvidence')],key=lambda a:(a['wave'],a['id']))
    for r in new:
        coverage.setdefault(str(r['wave']),[]).append(r['id'])
        for view in r['views']:assert sha(REVIEW/view['file'])==view['sha256']
    def plate(r,i,w):
        with Image.open(REVIEW/r['views'][i]['file']) as original:
            im=original.copy()
            im.thumbnail((w,round(w*9/16)))
            return im
    grid([(a['wave']+' · '+a['id'],plate(a,1,160)) for a in new],8,(168,92),REVIEW/'mega-asset-gallery.webp',77)
    ids=['mars-globe','io-globe','ceres-globe','shell-remnant','stellar-nursery-knot','barred-galaxy',
         'barchan-dunes','ocean-swell','oxide-coated-grain','abraded-oxide-grain','mars-rover','ray-refraction']
    premium=[next(a for a in new if a['id']==id) for id in ids]
    grid([(a['id']+' · '+view,plate(a,i,177)) for a in premium for i,view in enumerate(['Xa','Quỹ đạo','Góc nghiêng','Cận'])],
         4,(182,100),REVIEW/'premium-asset-gallery.webp',80)
    save(REVIEW/'ASSET_COVERAGE_MATRIX.json',{'newVerifiedByWave':coverage,'inherited':len(assets)-len(new),
      'character':{'existingRig':'tomhung-cosmic-v1','experimentalActions':18},
      'limits':['Views are actual camera plates; individual plates are not unique geometric asset families.',
       'Some named bodies have no surface POV or cutaway. Layered terrain coverage, full EVA outfit and general asset extension beyond assemblies remain partial.',
       'Infinite zoom is a finite authored hierarchy.']})

def regression():
    items={}
    for group in ['final-regression','final-typecheck','final-explorer','phase15-tests']:
        row=read(CACHE/(group+'.json'))
        log=CACHE/row['log'];assert row['exitCode']==0
        row['logSha256']=sha(log)
        row['summary']={k:int(v) for k,v in re.findall(r'^# (tests|pass|fail|skipped) (\d+)\s*$',log.read_text(encoding='utf-8',errors='replace'),re.M)}
        items[group]=row
    base=ref('main',STUDIO)
    assert base==ref('tomhung-production-v1.1^{commit}',STUDIO) and base.startswith('ad33c74')
    save(REVIEW/'REGRESSION_EVIDENCE.json',{'results':items,'freeze':ref(FREEZE),'phase15Head':ref('HEAD'),
        'mainAndProductionLock':base,'master':'NOT_RUN','autoPublishAllowed':False})
    return items

def media():
    output={}
    for name in NAMES:
        folder=REVIEW/ROUTES[name] if name in ROUTES else REVIEW
        r=read(folder/(name+'-evidence.json'))
        f=REVIEW/r['file']
        assert sha(f)==r['sha256'] and f.stat().st_size<10_000_000
        assert sha(REVIEW/r['contactSheet'])==r['contactSheetSha256']
        output[name]=r
    return output

def found(obj,asset_id):
    if isinstance(obj,dict):
        if obj.get('id')==asset_id:return obj
        values=obj.values()
    elif isinstance(obj,list):values=obj
    else:return None
    return next((r for value in values if (r:=found(value,asset_id))),None)

def reports(clips,checks):
    stats=read(REVIEW/'registry-stats.json')
    warm=read(REVIEW/'warm-resume.json')
    reuse={};revisions={};licenses={}
    qa=read(REVIEW/'CREATIVE_QA.json')
    for n in NAMES:qa['clips'][n]['sha256']=clips[n]['sha256']
    save(REVIEW/'CREATIVE_QA.json',qa)
    for name in TITLES:
        folder=REVIEW/ROUTES[name]; evidence=clips[name]
        proof=read(folder/'asset-resolution.json')
        old=read(CACHE/'before-picture-review'/(name+'-render.json'))
        revisions[name]={'before':old['sha256'],'after':evidence['sha256'],'audioReused':True}
        reuse[name]={'previewSha256':evidence['sha256'],'counts':dict(Counter(x['kind'] for x in proof['events'])),
            'uniqueAssets':sorted({k for e in proof['events'] for k in e['ids']}),
            'composedScenes':len(proof['compositions']),'motion':proof['motion'],'camera':proof['camera'],
            'sceneDataOnly':True,'newTopicSpecificRenderers':0}
        gate=read(folder/'license-hook-evidence.json')
        assert gate['status']=='PASS' and gate['previewAac'].endswith(evidence['audio']['payloadSha256'])
        licenses[name]={'previewSha256':evidence['sha256'],'receipt':rel(folder/'license-hook-evidence.json'),'status':gate['status']}
    patch=found(read(HERE/'factory/catalog.json'),'abraded-oxide-grain')
    save(REVIEW/'REUSE_REPORT.json',{'benchmark':reuse,'factoryInBenchmark':{'newExtensions':1,'project':'mars',
         'registered':patch,'gap':'02-mars/gap-abraded-oxide-grain.json','crossFilmProof':'04-reuse-proof/asset-resolution.json'},
         'freeze':FREEZE,'revisions':revisions})
    score=found(read(ROOT/'assets/audio.registry.json'),'tomhung-nebula-reverie')
    assert score['commercialRights']=='VERIFIED_COMMERCIAL' and sha(ROOT/'public'/score['path'])==score['sha256']
    save(REVIEW/'LICENSE_REPORT.json',{'score':score,'perPreview':licenses,'newVisualAssets':'ORIGINAL-INTERNAL',
        'musicLicenseEvidence':'docs/TOMHUNG_MUSIC_RIGHTS.md','automaticPublicRelease':False})
    save(REVIEW/'PERFORMANCE_REPORT.json',{'benchmark':[{'route':n,'durationSec':clips[n]['durationSec'],
        'voice':clips[n]['production']['stages'],'render':clips[n]['render']} for n in TITLES],'warmResume':warm,
        'warmSpeechLogSha256':sha(CACHE/'pc-warm-speech.log'),
        'scope':'Measured local stages; excludes paused time and unmetered coordinator planning.'})
    lines=['# Phase 15 · TomHưng','','**HUMAN_REVIEW_PENDING**','',
        'Nhánh thử nghiệm bắt đầu từ 210d48b. Benchmark khóa tại d4c0b57. Production Lock v1.1 ở ad33c74.','',
        '## Ba preview','']
    for n,title in TITLES.items():
        v=clips[n]
        lines.append(f"- {title} · {v['durationSec']:.2f} giây · {v['bytes']:,} byte · [{n}]({v['file']})")
    lines+=['','## Thư viện và kiểm tra','',
        f"{stats['newAssets']} triển khai asset có {stats['certifiedViews']} ảnh kiểm chứng. "
        f"Có {stats['newCameraRecipes']} recipe camera mới, {stats['newObjectMotions']} motion vật thể mới và "
        f"{stats['characterActions']} hành động TomHưng. Các mốc 250–300 family, 600+ biến thể và 60+ motion vẫn còn mở.",
        '',f"Regression đạt {checks['final-regression']['summary']['pass']} test. Bộ thử nghiệm đạt {checks['phase15-tests']['summary']['pass']} test.",
        '', 'Cả ba preview dùng Xuân Vĩnh, Signature Sound và Nebula Reverie. Music License Gate đạt từng MP4. '
        'AUDIO_QA_INCOMPLETE còn mở và phụ đề hiển thị theo cụm. Phần nghe và duyệt sáng tạo dành cho người xem.',
        '',f"Resume Thiên hà dùng lại {warm['resume']['cached']:,}/{warm['original']['totalFrames']:,} frame và cho cùng SHA-256.",
        '', 'Master NOT_RUN. autoPublishAllowed false.','']
    (REVIEW/'PHASE15_REVIEW.md').write_text('\n'.join(lines),encoding='utf8')

def package():
    galleries()
    reports(media(),regression())
    root_names={'PHASE15_REVIEW.md','ASSET_COVERAGE_MATRIX.json','ASSET_REGISTRY.json','CAMERA_REGISTRY.json','COMPOSITION_REGISTRY.json',
      'MOTION_REGISTRY.json','TRANSITION_REGISTRY.json','REUSE_REPORT.json','CREATIVE_QA.json','PERFORMANCE_REPORT.json','LICENSE_REPORT.json',
      'REGRESSION_EVIDENCE.json','TOKEN_BENCHMARK.json','warm-resume.json','SCENE_SPEC.schema.json','zoom-research.md','SKILL.md',
      'mega-asset-gallery.webp','premium-asset-gallery.webp'}
    lite={rel(f):f for f in REVIEW.iterdir() if f.is_file() and (f.name in root_names or f.name.endswith('_INDEX_COMPACT.json'))}
    for folder in ROUTES.values():
        for f in (REVIEW/folder).iterdir():
            if f.suffix in ('.json','.md','.srt','.webp') and f.name not in ('timeline.json','resolved-spec.json'):
                lite[rel(f)]=f
    for name in ['advanced-zoom-reel','cinematic-camera-reel','motion-motion-reel','character-motion-reel']:
        p=REVIEW/(name+'-contact.webp');lite[rel(p)]=p
    assert all(f.suffix not in {'.mp4','.m4a','.wav'} for f in lite.values())
    main={rel(f):f for f in REVIEW.rglob('*') if f.is_file() and f.suffix!='.zip' and not f.name.endswith('.pending.mp4')
          and f.name!='delivery-manifest.json'}
    source={'source/phase15/'+p.relative_to(HERE).as_posix():p for p in HERE.rglob('*') if p.is_file() and p.suffix!='.pyc'}
    for f in ['premium.mjs','director.mjs','page.tsx','extensions.mjs']:source['source/phase14d/'+f]=HERE.parent/'phase14d'/f
    log_files={p.name:p for p in CACHE.glob('*.log')}
    logs={'checks/'+n:p for n,p in log_files.items() if n in ['final-regression.log','final-typecheck.log','final-explorer.log','phase15-tests.log','pc-warm-speech.log']}
    main['review-lite.zip']=archive('review-lite.zip',lite)
    main['full-archive.zip']=archive('full-archive.zip',{**main,**source,**logs})
    save(REVIEW/'delivery-manifest.json',{'experimentalHead':ref('HEAD'),'status':'HUMAN_REVIEW_PENDING','master':'NOT_RUN',
        'autoPublishAllowed':False,'contents':manifest(main)})
if __name__=='__main__':
    package()

