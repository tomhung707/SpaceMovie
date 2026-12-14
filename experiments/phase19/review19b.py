"""Render Phase 19B art, reproduce original faults, and build the private review."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
from time import perf_counter
from zipfile import ZipFile

import cv2
from PIL import Image,ImageDraw,ImageFont
from premium_composer import ASSETS, CACHE, CONCEPTS, PREMIUM, ROOT, read, render_art, save, sha
from premium_qa import changes, composition_pairs, historical_mercury_divider, pixels
from delivery import file_record,zip_review

BASELINE_NOTES=[
    ['Nhân vật nhỏ nhưng bánh dễ đọc.', 'Lịch và bánh đè lên bề mặt Sao Kim.', 'Hai lớp bán trong suốt khiến bánh bị chìm.'],
    ['Quầng xanh rõ, nhân vật nhỏ.', 'Phép chia chéo lặp bố cục và chủ thể thấp.', 'Headline chạm vào TomHưng.'],
    ['Dawn và 60 tuổi rõ.', 'Cửa bị chia chéo, cặp độ tuổi không hiện đủ.', 'Nhân vật nhỏ, không có đối chứng 60 tuổi.'],
    ['Bề mặt nóng rõ, chưa thấy băng trong cùng ảnh.', 'Đường chia cắt vương miện, mặt và chữ T.', 'Khối băng rõ hơn nhưng headline chạm nhân vật.'],
    ['Thước dây và 3,8 cm/năm đọc được.', 'Mặt Trăng bị tối và gần mép.', 'Vị trí và cỡ các chủ thể thay đổi ít so với B.'],
]
POSES=['shocked','confused','terrified','surprised','curious','pulling-hard','being-dragged','falling',
       'floating','holding-giant-object','pointing','running-away','sweating','freezing','sleeping',
       'aging','celebrating','looking-through-telescope','holding-head','losing-crown']
POSE_LABELS=['Sững sờ','Bối rối','Hoảng hốt','Bất ngờ','Tò mò','Kéo hết sức','Bị kéo đi','Đang rơi',
             'Lơ lửng','Ôm vật khổng lồ','Chỉ tay','Chạy trốn','Toát mồ hôi','Lạnh cóng','Đang ngủ',
             'Già đi','Ăn mừng','Dùng kính thiên văn','Ôm đầu','Bay vương miện']


def gallery(tiles,columns,cell,output):
    w,h=cell
    rows=(len(tiles)+columns-1)//columns
    outer=16
    image=Image.new('RGB',(columns*(w+outer)+outer,rows*(h+49)+outer),'#171A31')
    draw=ImageDraw.Draw(image)
    font=ImageFont.truetype(str(ASSETS/'bevietnampro/BeVietnamPro-Bold.ttf'),15)
    for i,(caption,file,crop) in enumerate(tiles):
        x=outer+(i%columns)*(w+outer)
        y=outer+(i//columns)*(h+49)
        with Image.open(file) as raw:
            raw=raw.crop(crop) if crop else raw.copy()
            raw.thumbnail((w,h),Image.Resampling.LANCZOS)
            image.paste(raw,(x+(w-raw.width)//2,y+21+(h-raw.height)//2))
        draw.text((x,y-1),caption,font=font,fill='#F4F7FF')
    image.save(output,quality=90,optimize=True)


def baseline(studio,out,concepts):
    prior=studio/'out/phase19-review'
    selected=concepts[:5]
    checks=[]
    with ZipFile(prior/'phase19-chatgpt-review.zip') as archive:
        hashes=json.loads(archive.read('manifest.json'))
        for concept,notes in zip(selected,BASELINE_NOTES,strict=True):
            for choice,note in zip('ABC',notes,strict=True):
                rel=f"thumbnails/{concept['id']}/{choice}.png"
                file=prior/rel
                assert sha(file)==hashes[rel]['sha256']
                checks.append({'episode':concept['id'],'option':choice,'sha256':sha(file),'renderedImageReview':note})
        assert sha(out/'phase19-baseline-abc.jpg')==hashes['thumbnail-abc-gallery.jpg']['sha256']
    save(out/'baseline-audit.json',{'reviewedThumbnails':checks,'gallerySha256':sha(out/'phase19-baseline-abc.jpg')})
    return prior


def images(studio,out):
    started=perf_counter()
    concepts=read(CONCEPTS)
    prior=baseline(studio,out,concepts)
    originals=out/'thumbnails'
    native=render_art(concepts,originals)
    phone=CACHE/'phase19b-review-phone'
    mobile={}
    for size in ((360,640),(180,320)):
        mobile[str(size[0])]=render_art(concepts,phone/str(size[0]),size)
    checks={row['id']:row for row in native['results']}
    rows=[]
    crop=[]
    names=['Sao Kim','Sao Hỏa','Sao Thiên Vương','Sao Thủy','Mặt Trăng','Hai Mặt Trời','Rơi vào Sao Mộc','Nhảy như trên Trăng']
    for i,(item,name) in enumerate(zip(concepts,names,strict=True)):
        path=originals/(item['id']+'.png')
        if i<5:
            rows.extend([('Phase 19 B · '+name,prior/'thumbnails'/item['id']/'B.png',None),
                         ('Phase 19 C · '+name,prior/'thumbnails'/item['id']/'C.png',None),
                         ('Phase 19B · '+name,path,None)])
        for ratio,key in [('Vuông','carré'),('4:5','portrait-4-5')]:
            crop.append((f'{name} · {ratio}',path,tuple(checks[item['id']]['crops'][key]['cropBox'])))
    gallery(rows,3,(220,391),out/'before-after.jpg')
    gallery([(name,phone/'180'/(item['id']+'.png'),None) for item,name in zip(concepts,names,strict=True)],
            4,(180,320),out/'mobile-180.jpg')
    gallery([(name,phone/'360'/(item['id']+'.png'),None) for item,name in zip(concepts,names,strict=True)],
            4,(360,640),out/'mobile-360.jpg')
    gallery(crop,4,(212,265),out/'square-and-4x5.jpg')
    poses=out/'poses'
    render_art([{'id':name,'poseGallery':name} for name in POSES],poses,(360,640))
    gallery([(label,poses/(name+'.png'),(0,110,360,518)) for name,label in zip(POSES,POSE_LABELS,strict=True)],
            5,(218,248),out/'character-pose-gallery.jpg')
    dups=composition_pairs({item['id']:originals/(item['id']+'.png') for item in concepts})
    assert not any(row['repeated'] for row in dups)
    save(out/'thumbnail-visual-qa.json',{'status':'PASS','humanQA':'HUMAN_REVIEW_PENDING',
         'native':native,'phone':mobile,'compositionComparisons':dups,
         'scienceNotes':{item['id']:{k:item[k] for k in ('science','source','sceneIntent')} for item in concepts},
         'publishedRetentionOrCtr':'UNMEASURED','actualPhoneReview':'PENDING',
         'cropMethod':'Centered decoded image crop with visible character area; visual review remains required.'})
    save(out/'thumbnail-art-plans.json',concepts)
    save(out/'performance-images.json',{'wallSeconds':round(perf_counter()-started,3),'thumbnails':8,'poseStills':20,
         'qaResolutionGroups':[[1080,1920],[360,640],[180,320]],'nativeCacheHit':native['cacheHit']})


def negative(studio,out):
    art=read(CONCEPTS)[3]
    failures={
        'legacy-divider':'DIVIDER_CUTS_CHARACTER','foreground-occlusion':'CHARACTER_OCCLUSION',
        'out-of-frame':'UNINTENTIONAL_CHARACTER_CLIP','low-contrast':'LOW_HERO_CONTRAST',
        'ghosting':'BACKGROUND_GHOSTING','empty-space':'EXCESSIVE_EMPTY_SPACE',
        'tiny-title':'TEXT_TOO_SMALL','overlay':'DISTRACTING_OVERLAY',
    }
    concepts=[{**art,'id':name,'fixture':name} for name in failures]
    target=out/'negative-fixtures'
    actual=studio/'out/phase19-review/thumbnails/04-sao-thuy/B.png'
    trace=historical_mercury_divider(actual)
    assert trace['failures']==['DIVIDER_CUTS_CHARACTER'],trace
    trace['sha256']=sha(actual)
    results=render_art(concepts,target,(360,640),allow_negative=True)
    for result in results['results']:
        assert failures[result['id']] in result['failures'],result
    repeated=composition_pairs({'fixture-1':actual,'fixture-2':actual})[0]
    assert repeated['repeated']
    corrected=historical_mercury_divider(out/'thumbnails/04-sao-thuy.png')
    assert not corrected['failures'],corrected
    save(out/'negative-fixture-results.json',{'status':'PASS','archiveMercuryB':trace,'fixedMercury':corrected,
         'injected':results['results'],'repeatedCompositionFixture':repeated})


def smoke(studio,out):
    concepts=read(CONCEPTS)[5:]
    work=out/'production-cli'
    env={**os.environ,'TOMHUNG_RESOURCE_ROOT':str(studio),'TOMHUNG_TOPIC_OUT':str(work),
         'TOMHUNG_TOPIC_CACHE':str(CACHE/'phase19b-study-canary')}
    cmd=[sys.executable,'-X','utf8',str(ROOT/'experiments/phase16/topic.py'),'thumbnail-concept',
         *(row['topic'] for row in concepts),'--evidence',str(CONCEPTS)]
    results=[]
    for _ in range(2):
        started=perf_counter()
        run=subprocess.run(cmd,env=env,cwd=ROOT,encoding='utf8',capture_output=True,timeout=170)
        if run.returncode:raise RuntimeError(run.stderr)
        reports=[read(path) for path in sorted((work/'thumbnail-studies').glob('*/thumbnail-qa.json'))]
        assert len(reports)==3 and all(row['results'][0]['status']=='PASS' for row in reports)
        results.append({'wallSeconds':round(perf_counter()-started,3),'cacheHits':sum(row['cacheHit'] for row in reports),
                        'artifactDigests':[row['images']['thumbnail.png'] for row in reports]})
    assert results[1]['cacheHits']==3
    assert results[0]['artifactDigests']==results[1]['artifactDigests']
    data=[]
    for img in (work/'thumbnail-studies').glob('*/thumbnail.png'):
        spec=read(img.parent/'thumbnail-spec.json')
        gallery=out/'thumbnails'/(spec['id']+'.png')
        delta=changes(pixels(img),pixels(gallery))
        assert int(delta.max())<=2 and float(delta.mean())<.01
        data.append({'topic':spec['topic'],'art':spec['art'],'pngSha256':sha(img),
                     'galleryPngSha256':sha(gallery),'maximumChannelDelta':int(delta.max()),
                     'meanChannelDelta':round(float(delta.mean()),7)})
    assert not list(work.rglob('*.mp4'))
    save(out/'production-integration.json',{'status':'PASS','entrypoint':'npm run tomhung -- thumbnail-concept',
         'defaultProjectRoutes':['preview','resume','thumbnail-only','thumbnail-variants','master'],
         'studies':data,'productionCliPasses':results,'decodedPixelParityWithGallery':True,
         'noTtsNoVideo':True,'autoPublishAllowed':False,'fontApproval':'APPROVED_FOR_EXPERIMENT_ONLY'})


def typography_gallery(studio,out):
    choices=(
        ('03-sao-thien-vuong',[(5.50,'Hook · Anton'),(17.67,'Nhãn · Be Vietnam Pro Bold'),(45.60,'Cụm thoại · Paytone One')]),
        ('04-sao-thuy',[(3.47,'Hook · Anton'),(29.40,'Nhãn · Be Vietnam Pro Bold'),(42.60,'Cụm thoại · Paytone One')]),
    )
    rows=[]
    evidence=[]
    directory=CACHE/'phase19b-type-gallery'
    directory.mkdir(parents=True,exist_ok=True)
    for episode,points in choices:
        clip=out/'pilots'/episode/'preview.mp4'
        video=cv2.VideoCapture(str(clip))
        try:
            for second,note in points:
                frame=round(30*second)
                video.set(cv2.CAP_PROP_POS_FRAMES,frame)
                ok,array=video.read()
                if not ok: raise ValueError(f'Cannot decode {episode} frame {frame}')
                still=directory/f'{episode}-{frame}.png'
                Image.fromarray(cv2.cvtColor(array,cv2.COLOR_BGR2RGB)).save(still)
                rows.append((note,still,None))
                evidence.append({'episode':episode,'note':note,'frame':frame,'previewSha256':sha(clip),'frameSha256':sha(still)})
        finally: video.release()
    gallery(rows,3,(308,547),out/'typography-final.jpg')
    save(out/'typography-evidence.json',{'candidateRoles':{'hook':'Anton','subtitle':'Paytone One',
         'scientificLabel':'Be Vietnam Pro Bold','optionalEffects':'Bungee'},
         'reviewStatus':'HUMAN_REVIEW_PENDING','frames':evidence})


def package(studio,out):
    master=studio/'out/deliveries/batches/vu-tru-bi-an-batch-01-master'
    final=studio/'out/deliveries/batches/vu-tru-bi-an-batch-01-final'
    manifest=read(master/'MASTER_MANIFEST.json')
    for row in manifest['masters']:
        name=row['episode']
        assert sha(master/name/'master.mp4')==row['master']['sha256']
        assert sha(final/name/'preview.mp4')==row['previewSha256']
        assert sha(master/name/'approval.json')==read(master/name/'master-preflight.json')['approvalSha256']
    save(out/'token-report.json',{'status':'NOT_AVAILABLE','inputTokens':None,'outputTokens':None,'reason':'No official task-scope usage telemetry.'})
    shutil.copy2(PREMIUM/'registry.json',out/'premium-asset-registry.json')
    files={}
    for name in ('phase19-baseline-abc.jpg','baseline-audit.json','before-after.jpg','mobile-180.jpg','mobile-360.jpg',
                 'square-and-4x5.jpg','character-pose-gallery.jpg','typography-final.jpg','old-new-typography.mp4',
                 'thumbnail-visual-qa.json','negative-fixture-results.json','font-license-report.json','thumbnail-art-plans.json','typography-evidence.json',
                 'performance-images.json','performance-pilots.json','token-report.json','production-integration.json',
                 'production-resume.json','premium-asset-registry.json','regression.json','REVIEW.md'):
        files[name]=out/name
    for folder in ('thumbnails','poses','negative-fixtures'):
        files.update({p.relative_to(out).as_posix():p for p in (out/folder).glob('*.png')})
    for name in ('03-sao-thien-vuong','04-sao-thuy'):
        sub=out/'pilots'/name
        for fn in ('preview.mp4','display-captions.srt','subtitles.srt','contact-sheet.webp','typography-pilot-qa.json'):
            path=sub/fn
            files[path.relative_to(out).as_posix()]=path
        q=read(sub/'typography-pilot-qa.json')
        assert q['sha256']==sha(sub/'preview.mp4') and q['aacBitstreamMatchesFinal'] and not q['visualWarnings']
    result=out/'phase19b-chatgpt-review.zip'
    zip_review(result,files)
    save(out/'package-sha256.json',file_record(result))
    print(json.dumps(file_record(result)))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('studio',type=Path)
    parser.add_argument('part',choices=['images','negative','smoke','typography','package'])
    args=parser.parse_args()
    root=args.studio.resolve()
    folder=root/'out/phase19b-review'
    folder.mkdir(parents=True,exist_ok=True)
    {'images':images,'negative':negative,'smoke':smoke,'typography':typography_gallery,'package':package}[args.part](root,folder)
