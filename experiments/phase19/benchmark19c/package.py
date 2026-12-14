"""Assemble the private release-candidate review from verified production outputs."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import sys

from plans import PLANS

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent.parent/'phase16'))
from paths import read,save,sha
from delivery import file_record,zip_review

def package(root):
    out=root/'out/phase19c-review'
    qa=read(out/'thumbnail-qa.json')
    e2e=read(out/'production-validation.json')
    draw=read(out/'blind-draw.json')
    regression=read(out/'regression.json')
    rc=read(out/'GIT_VERIFICATION.json')
    defaults=read(HERE.parents[2]/'memory/production-defaults.json')
    assert qa['status']=='PASS' and e2e['status']=='READY_FOR_HUMAN_APPROVAL' and regression['test']['fail']==0
    assert rc['preDrawCommit']==draw['checkpointBeforeDraw'] and rc['main']==rc['productionV3Tag']
    header=['# Generalization · TomHưng v3.1 RC','',
            f"Checkpoint trước khi bốc đề: {rc['preDrawCommit']}. Commit kiểm thử sau benchmark: {rc['remoteExperiment']}.",
            '', 'Mỗi lĩnh vực rút một đề tài từ pool lưu trong blind-draw.json. Agent dựng art plan từ nghiên cứu cùng tập, chọn tài sản trong index và đăng ký hình mới khi thiếu. Tám art plan đều được gọi trực tiếp bằng schema phổ thông.',
            '', '| Đề tài | Bố cục | Pose | Hình mới | Ảnh 9:16 |','|---|---|---|---:|---:|']
    assets=read(out/'asset-reuse-report.json')
    for row in draw['topics']:
        id_=row['id']
        doc=assets['topics'][id_]
        assert doc['genericFallback'] is False
        data=qa['technicalEvidence']['9:16']['results'][id_]
        header.append(f"| {row['topic']} | {doc['composition']} | {', '.join(doc['posesReused'])} | {len(doc['assetsCreatedAndRegistered'])} | {data['wallSeconds']:.2f} s |")
    header+=['','Bốn tỷ lệ tạo từ cùng art plan. Khung ngang đặt chữ cạnh nhân vật và đạo cụ, còn hình vuông và 4:5 xếp lại khoảng cách theo vùng ảnh. Gallery 180×320 là mô phỏng màn hình nhỏ.','',
             'Lần kiểm tra đầu phát hiện lề chữ 16:9 quá sát với headline dài. Điều chỉnh áp dụng chung cho mọi bố cục 16:9. Riêng ảnh sóng biển được sửa ở art plan để mascot nằm trọn khung. Không thêm luật nhận diện theo tên đề tài.','',
             'Tám mẫu cho thấy hệ thống dựng được các tổ hợp art do agent lập kế hoạch. Chất lượng vẫn phụ thuộc vào nghiên cứu, bố cục và QA từng chủ đề. Chưa đo hành vi người xem hay CTR.']
    (out/'GENERALIZATION_REPORT.md').write_text('\n'.join(header)+'\n',encoding='utf8')
    save(out/'token-benchmark.json',{'status':'NOT_AVAILABLE','coordinatorTokens':None,'perTopicTokens':None,
                                  'note':'Phiên hiện tại không cung cấp telemetry token theo từng đề tài.'})
    save(out/'production-defaults.json',defaults)
    shutil.copy2(HERE/'QUICK_START_V3.1.md',out/'QUICK_START_V3.1.md')
    ready={'status':'READY_FOR_HUMAN_APPROVAL','productionVersion':'3.1.0-rc','productionTagCreated':False,
           'defaultBackend':'lemo-native','humanApprovalPerVideo':True,'autoPublishAllowed':False,
           'published':False,'previewMasterApproval':'HUMAN_REVIEW_PENDING','preservedLocks':rc,
           'requiresActualMobileReview':True,'rendererTopicMappingAdded':False,
           'knownLimitations':['AUDIO_QA_INCOMPLETE remains on the two previews when forced alignment evidence is insufficient.',
                               'Legacy WebGL opt-in is outside this Native RC validation.',
                               'Scope of evidence is the eight recorded blind subjects.']}
    save(out/'RELEASE_READINESS.json',ready)
    batch_meta=read(out/'batch01-thumbnails.json')
    masters=root/'out/deliveries/batches/vu-tru-bi-an-batch-01-master'
    assert len(batch_meta['images'])==5
    members={}
    for row in batch_meta['images']:
        file=masters/row['thumbnail']
        master=masters/'READY-TO-UPLOAD'/(row['episode']+'.mp4')
        assert sha(file)==row['sha256'] and sha(master)==row['masterSha256']
        members['batch01/THUMBNAILS/'+file.name]=file
    for name in ('GENERALIZATION_REPORT.md','RELEASE_READINESS.json','production-defaults.json',
                 'QUICK_START_V3.1.md','GIT_VERIFICATION.json','regression.json','token-benchmark.json',
                 'production-validation.json','thumb-legacy-compatibility.json','blind-draw.json','benchmark-art-plans.json','asset-reuse-report.json',
                 'thumbnail-qa.json','batch01-thumbnails.json','gallery-mobile.jpg','gallery-aspects-portrait.jpg','gallery-aspects-wide.jpg'):
        members[name]=out/name
    for item in PLANS:
        file=out/'thumbnails/9x16'/(item['id']+'.png')
        assert sha(file)==qa['technicalEvidence']['9:16']['results'][item['id']]['pngSha256']
        members['blind-thumbnails/'+file.name]=file
    for number,(slug,reference) in enumerate(e2e['videos'].items(),1):
        folder=out/'videos'/('cosmic-tomhung-'+slug)
        assert sha(folder/'preview.mp4')==reference['previewSha256']
        for name in ('preview.mp4','contact-sheet.webp','editorial.json','script.md','sources.json','title-options.md','description.md',
                     'subtitles.srt','display-captions.srt','qa-report.json','semantic-qa.json','subtitle-qa.json','music-license-gate.json',
                     'typography-audit.json','thumbnail/thumbnail.png','thumbnail/thumbnail-spec.json','thumbnail/thumbnail-qa.json'):
            members[f'videos/{number:02d}-{slug}/'+name]=folder/name
    archive=out/'phase19c-chatgpt-review.zip'
    zip_review(archive,members)
    record=file_record(archive)
    save(out/'package-sha256.json',record)
    print(json.dumps(record))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('studio',type=Path)
    package(parser.parse_args().studio.resolve())
