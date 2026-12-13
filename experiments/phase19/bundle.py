"""Validate and package the local Phase 19 review deliverables."""
import argparse
import json
from pathlib import Path
import shutil

from typography import HERE, read, run, save, sha
from delivery import file_record, zip_review


def package(studio):
    folder=studio/'out/phase19-review'
    final=studio/'out/deliveries/batches/vu-tru-bi-an-batch-01-final'
    masters=studio/'out/deliveries/batches/vu-tru-bi-an-batch-01-master'
    manifest=read(masters/'MASTER_MANIFEST.json')
    episodes=[row['episode'] for row in manifest['masters']]
    assert len(episodes)==len(set(episodes))==5
    assert sha(final/'vu-tru-bi-an-batch-01-final-review.zip')==manifest['approvedBatchReviewSha256']
    for row in manifest['masters']:
        e=row['episode']
        assert sha(masters/e/'master.mp4')==row['master']['sha256']
        assert sha(final/e/'preview.mp4')==row['previewSha256']
        assert sha(masters/e/'approval.json')==read(masters/e/'master-preflight.json')['approvalSha256']

    report={'status':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False,'fontLock':'PENDING',
            'physicalPhoneReview':'NOT_RUN','simulatedMobileResolutions':[[360,640],[180,320]],
            'sourceMastersPreviewsAndApprovalsVerified':True,'pilots':{}}
    files={}
    def add(path):
        if not path.is_file(): raise FileNotFoundError(path)
        files[path.relative_to(folder).as_posix()]=path
    for name in (
        'typography-comparison.png','thumbnail-font-comparison.png','typography-phone-360.jpg','vietnamese-diacritics.png',
        'thumbnail-abc-gallery.jpg','subtitle-font-comparison.mp4','text-motion-reel.mp4','old-new-typography.mp4',
        'font-license-report.json','font-qa-full.json','font-qa-phone.json','font-qa-small.json',
        'performance-images.json','performance-demos.json','performance-pilots.json','production-smoke.json','regression.json',
    ):
        add(folder/name)
    for size,count in [('full',20),('phone',20),('small',20)]:
        qa=read(folder/f'font-qa-{size}.json')
        assert len(qa)==count and all(q['status']=='PASS' and q['fontLoaded'] for q in qa)
    for e in episodes:
        sub=folder/'thumbnails'/e
        for name in ('A.png','B.png','C.png','B.jpg','C.jpg','thumbnail-spec.json','thumbnail-qa.json'): add(sub/name)
    for e in ('03-sao-thien-vuong','04-sao-thuy'):
        sub=folder/'pilots'/e
        for name in ('preview.mp4','contact-sheet.webp','typography-pilot-qa.json','subtitles.srt','display-captions.srt'): add(sub/name)
        q=read(sub/'typography-pilot-qa.json')
        assert q['sha256']==sha(sub/'preview.mp4') and q['sourcePreviewSha256']==sha(final/e/'preview.mp4')
        assert q['aacBitstreamMatchesFinal'] and not q['visualWarnings'] and q['captionFrameAndSrtMatch']
        report['pilots'][e]={'previewSha256':q['sha256'],'decodedFrames':q['decodedFrames'],
                              'audioAlignment':q['audioAlignment'],'subtitle':q['caption']['status'],'musicLicense':q['musicGate']}
    for name in ('subtitle-font-comparison.mp4','text-motion-reel.mp4','old-new-typography.mp4'):
        run('ffmpeg','-v','error','-nostdin','-xerror','-i',folder/name,'-f','null','-',seconds=90)
    report['regression']=read(folder/'regression.json')
    save(folder/'phase19-qa-report.json',report)
    save(folder/'token-report.json',{'status':'NOT_AVAILABLE','officialUsageForThisRun':None,
         'note':'Phiên làm việc không cung cấp telemetry token cho tác vụ này.'})
    (folder/'REVIEW.md').write_text(
        '# Phase 19 · Duyệt typography TomHưng\n\n'
        'Mở typography-comparison.png để xem 5 câu ở 180×320. Thumbnail-font-comparison.png đặt bốn font '
        'trên cùng cảnh và cùng màu. Typography-phone-360.jpg trình bày lại ở 360×640.\n\n'
        'Reel phụ đề dùng bốn lượt của cùng đoạn 8 giây. A ở 00:00, B ở 00:08, C ở 00:16 và D ở 00:24. '
        'Cảnh, âm thanh, timing và chuyển động cấp cụm giống nhau. Reel chữ cũ và mới đặt bản cũ bên trái '
        'và ứng viên bên phải, theo thứ tự Sao Thiên Vương rồi Sao Thủy.\n\n'
        'Anton có dáng cao hẹp, phù hợp số lớn và Hook ngắn. Paytone One có khoảng chữ thoáng hơn ở phụ đề. '
        'Bungee có dáng vuông và chiếm ngang nhiều. Be Vietnam Pro Black là mốc so sánh, '
        'Be Vietnam Pro Bold dành cho nhãn khoa học. Viền đen và highlight theo cụm đã được kiểm tra '
        'trên ảnh thực tế. Vẫn chờ duyệt font và thử đọc trên điện thoại thật.\n',
        encoding='utf8')
    shutil.copy2(HERE/'QUICK_START.md',folder/'QUICK_START.md')
    for name in ('REVIEW.md','QUICK_START.md','phase19-qa-report.json','token-report.json'): add(folder/name)
    zip_path=folder/'phase19-chatgpt-review.zip'
    zip_review(zip_path,files,40_000_000)
    save(folder/'package-sha256.json',file_record(zip_path))
    print(json.dumps(file_record(zip_path)))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('studio',type=Path)
    package(parser.parse_args().studio.resolve())
