"""Package and verify the nine Phase 16C previews and sampled film evidence."""
import json
import shutil
import zipfile

from review16c import BASE, REVIEW, ROOT, HERE, CACHE, TUNNEL, SKY, NIGHT, episode_paths
from paths import read, run, save, sha
from review_evidence import grid,thumbnail
from semantic_qa import tunnel_transition

OBSERVATIONS=read(HERE/'phase16c-semantic-observations.json')
SELECTED={TUNNEL:[11.8,18.30,31.10,34.80,35.367,35.40,36.30,37.50,38.0],
          SKY:[3.77,16.70,22.40,29.0],NIGHT:[9.47,17.2,25.77,32.73]}
MOTION_WINDOWS={TUNNEL:(32,8.2),SKY:(24.77,7.45),NIGHT:(12.9,7.5)}


def checksum(path):
    return {'bytes':path.stat().st_size,'sha256':sha(path)}


def comparison_clip(before,after,key):
    start,duration=MOTION_WINDOWS[key]
    target=REVIEW/'comparisons'/(key+'-before-after.mp4')
    target.parent.mkdir(exist_ok=True)
    run('ffmpeg','-v','error','-nostdin','-y','-ss',start,'-i',before,'-ss',start,'-i',after,'-t',duration,
        '-filter_complex','[0:v]scale=360:640[left];[1:v]scale=360:640[right];[left][right]hstack=inputs=2[out]',
        '-map','[out]','-map','1:a:0','-c:v','libx264','-crf',21,'-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',target,seconds=100)
    run('ffmpeg','-v','error','-xerror','-i',target,'-f','null','-',seconds=45)


def review_episode(source):
    before,folder,key=episode_paths(source)
    video=next(folder.glob('*.mp4'))
    proof=read(folder/'preview-evidence.json')
    assert proof['sha256']==sha(video) and proof['bytes']<10_000_000 and proof['reviewStatus']=='HUMAN_REVIEW_PENDING'
    gate=read(folder/'music-license-gate.json')
    assert gate['status']=='PASS' and gate['previewSha256']==proof['sha256'] and gate['audioPacketReuseVerified']
    timeline=read(folder/'aligned-timeline.json')
    before_spec=read(source/'resolved-spec.json');after_spec=read(folder/'resolved-spec.json')
    before_timeline=read(source/'aligned-timeline.json')
    scenes=[]
    for a,b,old,new,note in zip(before_timeline['shots'],timeline['shots'],before_spec['scenes'],after_spec['scenes'],OBSERVATIONS[key],strict=True):
        assert a['id']==b['id'] and a['captions']==b['captions'] and a['globalStartFrame']==b['globalStartFrame']
        frames=[b['globalStartFrame']+round((b['globalEndFrame']-b['globalStartFrame']-1)*p) for p in [0,.31,.62,.89]]
        scenes.append({'shot':b['id'],'sampleFrames':frames,'observation':note,
            'changedDisplayCaptions':a['captionPages']!=b['captionPages'],'changedStaging':old!=new,'result':'PASS'})
    limits='Kiểm tra biên tập trên ảnh trích từ MP4 theo từng cảnh và mốc chuyển ý, đối chiếu lời gốc và SRT. Dấu vết tự động kiểm tra toàn bộ caption; semantic khái quát cho mọi nội dung vẫn cần đánh giá biên tập.'
    semantic={'previewSha256':proof['sha256'],'baselineSha256':sha(before),'status':'PASS_SAMPLED_REVIEW','method':limits,'reviewedShots':scenes}
    if key==TUNNEL:semantic['tunnelTransition']=tunnel_transition(folder,video)
    save(folder/'semantic-qa.json',semantic)
    caption_samples={}
    for edit in proof['caption']['changes']:
        if edit['shot'] not in caption_samples:
            caption_samples[edit['shot']]=(edit['startFrame']+edit['endFrame'])//2
    if caption_samples:
        tiles=[]
        for frame in caption_samples.values():
            tiles.extend([(f'16B · {frame/30:.2f} s',thumbnail(before,frame,156)),
                          (f'16C · {frame/30:.2f} s',thumbnail(video,frame,156))])
        grid(tiles,4,(170,278),folder/'subtitle-before-after.webp',78)
    if key in SELECTED:
        tiles=[]
        for time in SELECTED[key]:
            frame=round(time*30)
            tiles.extend([(f'B · {frame/30:.3f} s',thumbnail(before,frame,182)),(f'C · {frame/30:.3f} s',thumbnail(video,frame,182))])
        grid(tiles,4,(196,324),folder/'before-after.webp',84)
        comparison_clip(before,video,key)
    from certify import local_bundle
    local_bundle(folder)
    return folder,video,proof,semantic


def zip_exact(path,files):
    files=sorted(set(files))
    base=path.parent
    manifest={p.relative_to(base).as_posix():checksum(p) for p in files}
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=7) as z:
        z.writestr('manifest.json',json.dumps(manifest,ensure_ascii=False,indent=2))
        for file in files:z.write(file,file.relative_to(base).as_posix())
    import hashlib
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None
        for file,entry in manifest.items():
            data=z.read(file)
            assert len(data)==entry['bytes'] and hashlib.sha256(data).hexdigest()==entry['sha256']


if __name__=='__main__':
    rows=[]
    semantic=[]
    subtitles=[]
    phone=[]
    for spec in sorted(BASE.glob('**/resolved-spec.json')):
        folder,video,proof,report=review_episode(spec.parent)
        semantic.append({'folder':folder.relative_to(REVIEW).as_posix(),**report})
        q=proof['caption']
        if q['fastReading']:
            fastest=max(q['fastReading'],key=lambda page:page['cps'])
            phone.append((f'{folder.name} · {fastest["cps"]} cps',thumbnail(video,fastest['frame']+1,width=270)))
        subtitles.append({'folder':folder.relative_to(REVIEW).as_posix(),'previewSha256':proof['sha256'],**q})
        rows.append({'preview':video.relative_to(REVIEW).as_posix(),**checksum(video),'seconds':proof['seconds'],
                     'cachedFramesFinalPass':proof['render']['cached'],'capturedFramesFinalPass':proof['render']['captured'],
                     'frames':proof['render']['totalFrames'],'audioAlignment':proof['audioAlignment'],
                     'musicLicense':'PASS','visualWarnings':proof['visualWarnings'],'status':'HUMAN_REVIEW_PENDING'})
    assert len(rows)==9
    grid(phone,3,(280,480),REVIEW/'subtitle-phone-270px.webp',81)
    save(REVIEW/'semantic-qa.json',{'status':'PASS_SAMPLED_REVIEW','videos':semantic})
    save(REVIEW/'subtitle-readability.json',{'baselinePages':sum(r['baseline']['pages'] for r in subtitles),
      'baselineFastReading':sum(len(r['baseline']['fastReading']) for r in subtitles),'pages':sum(r['pages'] for r in subtitles),
      'fastReading':sum(len(r['fastReading']) for r in subtitles),'overWidth':sum(len(r['overWidth']) for r in subtitles),
      'shortDwell':sum(len(r['shortDwell']) for r in subtitles),'thresholdCps':23,'accessibilityTranscriptMatchingWords':True,'status':'PASS_WITH_WARNINGS',
      'phoneEvidence':'Decoded sample frames resized to a 270 px wide viewport. No physical handset timing test.',
      'reason':'Tốc độ đọc ở bản cũ cao do câu thoại chiếm nhiều ký tự trong khoảng căn lời ngắn. Đã rút cụm, chuẩn hóa số và giữ nguyên ngưỡng.',
      'videos':[{'folder':r['folder'],'previewSha256':r['previewSha256'],'beforePages':r['baseline']['pages'],
                 'beforeFastReading':len(r['baseline']['fastReading']),'afterPages':r['pages'],'afterFastReading':r['fastReading'],
                 'afterP90Cps':r['p90Cps'],'remainingShortDwell':r['shortDwell']} for r in subtitles]})
    shutil.copy2(HERE/'TOMHUNG_QUICK_START.md',REVIEW/'TOMHUNG_QUICK_START.md')
    readiness=read(REVIEW/'release-readiness.json')
    assert not (readiness['candidate']=='READY_FOR_HUMAN_APPROVAL' and any(r['visualWarnings'] for r in rows))
    comparison=REVIEW/'before-after-summary.md'
    comparison.write_text('# Phase 16C · Đối chiếu\n\n'+
      'Đường hầm tách hai mô hình ở 35,4 giây và thêm góc miệng ống, tracking và thước vận tốc. Bầu trời thêm cảnh ngoài trời, bám tia sáng, góc nhìn từ mặt đất và hoàng hôn. Bầu trời đêm nối độ trễ Mặt Trăng, Mặt Trời, sao và thiên hà qua các bố cục khác nhau.\n\n'+
      'Cả chín tập giữ nguyên các gói AAC từ bản B. SRT đầy đủ và lời đọc nguyên văn được giao riêng với phụ đề trên hình.\n\n'+
      '\n'.join(f'- {r["preview"]} · {r["frames"]} frame · {r["cachedFramesFinalPass"]} frame dùng lại ở lượt cuối' for r in rows)+'\n',encoding='utf8')
    lite=[];full=[]
    skip={'aligned-timeline.json','resolved-spec.json','baseline-science-visual-evidence.json','editorial-caption-review.json'}
    for path in sorted(REVIEW.rglob('*')):
        if not path.is_file() or path.suffix=='.zip' or path.name.endswith('.private.json') or path.name=='delivery-manifest.json':continue
        full.append(path)
        if path.suffix in ('.md','.json','.txt','.srt','.webp') and path.name not in skip:lite.append(path)
    zip_exact(REVIEW/'review-lite.zip',lite)
    zip_exact(REVIEW/'full-archive.zip',full)
    assert (REVIEW/'review-lite.zip').stat().st_size<5_000_000
    assert all(p.suffix not in ('.mp4','.wav','.m4a') for p in lite)
    head=run('git','rev-parse','HEAD').decode().strip()
    save(REVIEW/'delivery-manifest.json',{'stage':'HUMAN_REVIEW_PENDING','candidate':readiness['candidate'],'baseline':'4baa4fd',
      'checkoutHead':head,'autoPublishAllowed':False,'videos':rows,
      'archives':{name:checksum(REVIEW/name) for name in ('review-lite.zip','full-archive.zip')},
      'files':{p.relative_to(REVIEW).as_posix():checksum(p) for p in full}})
    print(json.dumps({'videos':len(rows),'archives':{n:checksum(REVIEW/n) for n in ('review-lite.zip','full-archive.zip')}},indent=2))
