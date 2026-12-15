"""Summarize a measured pilot and package an allowlisted local handoff."""

import argparse
import ast
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import time

import cv2
import numpy as np
from PIL import Image, ImageDraw

from compact import ROOT, contact, decode, digest, keyframes
from editorial import EDITORIAL, NASA, GRAVITY, TOPIC
from telemetry import NA, deterministic_stage


def load(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def save(path, value):
    path.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf8')


def write(path, body):
    path.write_text(body.strip()+'\n',encoding='utf8')


def record(path):
    return {'bytes':path.stat().st_size,'sha256':digest(path)}


def ffmpeg(*args):
    return subprocess.check_output(['ffmpeg','-v','error','-nostdin',*map(str,args)],timeout=130)


def median(values):
    values = sorted(values)
    return values[len(values)//2]


def diagnostics(folder, storage, timeline, evidence):
    native = storage/'native'/evidence['render']['nativeSceneKey']
    bounds = []
    for frame in range(timeline['totalFrames']):
        entry = load(native/'traces'/f'{frame:05}.json')
        hosts = (entry.get('hostBounds') or {}).values()
        if hosts:
            occupancy = max(max(0,min(b['x']+b['w'],540)-max(0,b['x']))*
                            max(0,min(b['y']+b['h'],960)-max(0,b['y']))/(540*960) for b in hosts)
            bounds.append(occupancy)
    moving = evidence['motion']
    shots = [{'shot':s['id'],'frames':s['globalEndFrame']-s['globalStartFrame'],
              'movingFrames':moving[s['id']]['movingFrames'],'pixelChangeSum':moving[s['id']]['pixelChangeSum']}
             for s in timeline['shots']]
    return {'basis':'DOM box, full decoded frame motion counters, paired decoded frames.',
            'hostVisibleFrames':len(bounds),'hostBoxOccupancyMedian':round(median(bounds),4),
            'hostBoxOccupancyMax':round(max(bounds),4),'motion':shots,'cameraTrajectorySource':'Authored SVG transforms in film.mjs',
            'hookCameraZoom':[1.08,.95],'macroCameraZoom':[1,1.17],
            'declaredCuts':[s['globalStartFrame'] for s in timeline['shots'][1:]],'fullDecodeFrames':evidence['decodedFrames'],
            'clippingAndIntersection':evidence['visualWarnings'],
            'limits':'No camera optics solver, automatic cross-scene object matching, or pixel-segmented foreground parallax metric.'}


def media_evidence(video):
    return {'decodedVideoSha256':ffmpeg('-i',video,'-map','0:v:0','-c:v','rawvideo','-threads','1','-f','hash','-hash','sha256','-').decode().strip().split('=',1)[1],
            'aacPayloadSha256':hashlib.sha256(ffmpeg('-i',video,'-map','0:a:0','-c:a','copy','-f','adts','-')).hexdigest()}


def picture_difference(a, b):
    left,right = (cv2.VideoCapture(str(p)) for p in (a,b))
    errors = []
    largest = 0
    try:
        while True:
            has_left,frame_left = left.read()
            has_right,frame_right = right.read()
            if has_left != has_right:
                raise ValueError('Controlled previews do not contain the same number of decoded frames')
            if not has_left:
                break
            difference = cv2.absdiff(frame_left,frame_right)
            errors.append(sum(cv2.mean(difference)[:3])/3)
            largest = max(largest,int(difference.max()))
    finally:
        left.release()
        right.release()
    return {'pairedFrames':len(errors),'differentFrames':sum(x!=0 for x in errors),
            'meanAbsoluteChannelDelta':round(float(np.mean(errors)),6),
            'p95FrameMeanAbsoluteChannelDelta':round(float(np.percentile(errors,95)),6),
            'maxFrameMeanAbsoluteChannelDelta':round(max(errors),6),'maxSingleChannelDelta':largest,
            'channelRange':[0,255]}


def camera_chart(output):
    from PIL import ImageFont
    canvas = Image.new('RGB',(900,366),'#15213A')
    draw = ImageDraw.Draw(canvas)
    font_file = ROOT/'assets/fonts/phase19/bevietnampro/BeVietnamPro-Bold.ttf'
    bold = ImageFont.truetype(str(font_file),19)
    small = ImageFont.truetype(str(font_file),13)
    draw.text((35,17),'Camera trong pilot viên bi',font=bold,fill='#EAF2FA')
    draw.text((35,45),'Hệ số zoom theo tiến độ từng cảnh. Hai bản A và B dùng chung đường đi.',font=small,fill='#AAC0DA')
    for index,(shot,name,color,start,end,initial,delta) in enumerate((
        ('s01_hook','Lùi về viên bi','#83FAF5',.28,.82,1.08,-.13),
        ('s05_payoff','Tiến vào kính lúp','#FFD26E',.24,.81,1,.17),
    )):
        left = 53+index*445
        draw.text((left,81),f'{shot} · {name}',font=small,fill=color)
        for tick, caption in ((0,'0%'),(.5,'50%'),(1,'100%')):
            x = left+int(350*tick)
            draw.line((x,114,x,304),fill='#425678',width=1)
            draw.text((x-8,315),caption,font=small,fill='#AAC0DA')
        for z in (.95,1,1.05,1.10,1.15):
            y = round(304-(z-.93)/.26*190)
            draw.line((left,y,left+350,y),fill='#344969',width=1)
            draw.text((left+357,y-8),f'{z:.2f}×',font=small,fill='#AAC0DA')
        curve=[]
        for n in range(101):
            position = n/100
            f = min(1,max(0,(position-start)/(end-start)))
            zoom = initial+delta*f*f*(3-2*f)
            curve.append((left+round(350*position),round(304-(zoom-.93)/.26*190)))
        draw.line(curve,fill=color,width=4)
    canvas.save(output/'camera-trajectories.webp',quality=88)


def context_example(output):
    refs = ROOT/'.agents/skills/tomhung-production/references'
    names = ('production-v3.md','lemo-authoring.md','quality-assurance.md','camera-preset-catalog.md',
             'scene-recipe-library.md','audio-and-subtitles.md','thumbnail-art-v31.md')
    baseline = '\n\n'.join((refs/name).read_text(encoding='utf8') for name in names)
    concise = '''# Chỉ dẫn tác vụ · kiểm motion trên preview

Mở `preview-evidence.json` và compact sheet tám mốc theo sự kiện. So SHA-256 với `preview.mp4`. Kiểm chủ thể, continuity và phụ đề từ khung giải mã. Mở clip hoặc crop quanh mốc có nghi vấn. Giữ Music License Gate, QA audio và cảnh báo alignment. Nếu hash đầu vào đổi, chạy luồng QA đầy đủ. Lưu quan sát theo shot cho đúng preview, giữ HUMAN_REVIEW_PENDING.

Tham chiếu khi cần kiểm chi tiết: quality-assurance.md và lemo-authoring.md. Camera đi theo chuyển động cần giải thích, giữ nhãn tách vùng tay và phụ đề.'''
    write(output/'context-before.md',baseline)
    write(output/'context-after.md',concise)
    return {'basis':'Constructed context examples. This is payload size, not measured model usage.',
            'beforeUtf8Bytes':(output/'context-before.md').stat().st_size,'afterUtf8Bytes':(output/'context-after.md').stat().st_size,
            'beforeReferenceFiles':len(names),'afterReferenceFilesEager':0}


def manifest_zip(target, members):
    import zipfile
    manifest = {name:record(file) for name,file in members.items()}
    with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=5) as archive:
        archive.writestr('manifest.json',json.dumps(manifest,ensure_ascii=False,indent=2))
        for name,file in members.items():
            archive.write(file,name)
    with zipfile.ZipFile(target) as archive:
        for name,expectation in manifest.items():
            with archive.open(name) as file:
                if hashlib.file_digest(file,'sha256').hexdigest() != expectation['sha256']:
                    raise ValueError('ZIP archive checksum mismatch '+name)


def prepare(output, shared):
    output.mkdir(parents=True,exist_ok=True)
    pilot = ROOT/'.cache/phase20a-pilot'
    historical = load(shared/'out/tomhung-v2-vs-lemo-benchmark/token-comparison.json')
    common = load(next((pilot/'common').glob('*-audio-receipt.json')))
    trial = {'scope':'setup diagnostic, excluded from controlled timing'}
    trial_a = next((pilot/'A/deliveries').glob('*/preview-evidence.json'),None)
    if trial_a:
        raw = load(trial_a)
        trial.update(visualWarnings=raw['visualWarnings'],maxSubtitleCps=raw['caption']['maxCps'])
    report = {'batchStatus':'EFFICIENCY_AUDIT_READY_FOR_REVIEW','topic':TOPIC,'baseline':'2e10ad3',
              'firstPairOnly':True,'commonVoice':{'wallSeconds':common['elapsedSec'],
                 'frames':common['totalFrames'],'speechCache':{k:common['speechCache'].get(k) for k in
                      ('cacheStatus','synthCacheHits','alignCacheHits','wallMs')},
                 'stageSeconds':{k:v['wallSec'] for k,v in common['stages'].items()}},'sides':{},'trialExcluded':trial}
    for side in ('A','B'):
        case = pilot/'controlled'/side
        folder = next((case/'deliveries').glob('cosmic-tomhung-topic-*'))
        preview = folder/'preview.mp4'
        evidence = load(folder/'preview-evidence.json')
        quality = load(folder/'qa-report.json')
        timeline = load(folder/'aligned-timeline.json')
        events = load(folder/'native-events.json')['events']
        selection = keyframes(timeline,events)
        diag = diagnostics(folder,case/'topic-cache',timeline,evidence)
        images = decode(preview, selection)
        compact = output/f'{side}-compact.webp'
        began = time.perf_counter()
        contact(images,selection,compact)
        compact_seconds = round(time.perf_counter()-began,3)
        for source,target in ((preview,f'{side}-preview.mp4'),(folder/'contact-sheet.webp',f'{side}-baseline-sheet.webp'),
                              (folder/'thumbnail/thumbnail.png',f'{side}-thumbnail.png'),
                              (folder/'display-captions.srt',f'{side}-display-captions.srt')):
            shutil.copyfile(source,output/target)
        if side == 'B':
            for name in ('style-frame.webp','early-contact.webp'):
                shutil.copyfile(case/name,output/name)
            frames = [selection[1]['frame']-3,selection[1]['frame'],selection[1]['frame']+3]
            images = decode(preview,[{'frame':frame} for frame in frames])
            mix = Image.blend(Image.blend(images[0],images[1],.5),images[2],.33)
            drift = Image.new('RGB',(900,425),'#152242')
            for index,frame in enumerate([*images,mix]):
                drift.paste(frame,(index*225,0))
                ImageDraw.Draw(drift).text((index*225+8,403),str(frames[index]) if index<3 else 'Onion skin',fill='white')
            drift.save(output/'onion-skin.webp',quality=83)
        media = media_evidence(preview)
        diag['keyframes']=selection
        diag['previewSha256']=digest(preview)
        save(output/f'{side}-motion-qa.json',diag)
        cold,warm = [load(case/f'{mode}-performance.json') for mode in ('cold','warm')]
        cold['rawStageLogBytes'] = sum(p.stat().st_size for p in (case/'topic-cache').glob('*.log'))
        cold['nativeRenderSeconds'] = evidence['render']['renderWallSeconds']
        cold['previewQaSeconds'] = evidence.get('previewQaWallSeconds',NA)
        cold['nativeCacheHits'] = sum(item['cacheHit'] for item in evidence['render']['shotCache'])
        cold['nativeShots'] = len(evidence['render']['shotCache'])
        cold['nativeRetries'] = sum(max(0,item['attempts']-1) for item in evidence['render']['shotCache'])
        cold['compactComposeSeconds'] = compact_seconds
        cold['stages'] = [{k:result[k] for k in ('stage','wallSec','exitCode','timedOut')}
                          for row in (case/'cold.log').read_text(encoding='utf8').splitlines()
                          if row.startswith("{'stage':") for result in (ast.literal_eval(row),)]
        for label,path in [('baselineSheet',output/f'{side}-baseline-sheet.webp'),('compactSheet',compact)]:
            with Image.open(path) as image:
                cold[label] = {'width':image.width,'height':image.height,**record(path)}
        save(output/f'{side}-qa.json',{'previewSha256':digest(preview),'subtitle':evidence['caption']['status'],
            'maxDisplayCps':evidence['caption']['maxCps'],'voiceAudio':evidence['audio'],'audioAlignment':evidence['audioAlignment'],
            'musicLicense':evidence['musicGate'],'visualWarnings':evidence['visualWarnings'],'hook':quality['hook']['status'],
            'thumbnailStatus':load(folder/'thumbnail/thumbnail-qa.json')['status'],
            'allFramesDecoded':evidence['decodedFrames'],'semantic':quality['semantic'],'qaStatus':quality['overallStatus'],**media})
        report['sides'][side] = {'cold':cold,'warm':warm,'preview':record(preview),'media':media,
            'motion':{'hostVisibleFrames':diag['hostVisibleFrames'],
                                                          'hostBoxOccupancyMedian':diag['hostBoxOccupancyMedian']}}

        one_line = (f'{side} · 540x960 · 30 fps · {evidence["decodedFrames"]} frames · '
                    f'visual {"WARNINGS" if evidence["visualWarnings"] else "PASS"} · '
                    f'subtitle {evidence["caption"]["status"]} · music {evidence["musicGate"]} · {evidence["audioAlignment"]}')
        write(output/f'{side}-compact-console.txt',one_line)
        cold['compactSummaryBytes'] = (output/f'{side}-compact-console.txt').stat().st_size

    a,b = [report['sides'][side] for side in ('A','B')]
    report['shared']={'renderer':'Lemo Native','voice':'Xuân Vĩnh','fps':30,'frameSize':[540,960],
        'matchDecodedPictureAndAac':a['media']==b['media'],'beginningNativeCacheHits':[a['cold']['nativeCacheHits'],b['cold']['nativeCacheHits']],
        'excluded':'Common research, script, VO and Phase 20A development. One run in order A then B. OS or browser cold cache was not reset.'}
    native_folders = [pilot/'controlled'/side/'topic-cache'/'native' for side in ('A','B')]
    inspections = [load(next(root.glob('*/inspection.json'))) for root in native_folders]
    report['shared']['sameNativeMarkupByShot'] = inspections[0]['shotHashes'] == inspections[1]['shotHashes']
    report['shared']['sameAacPayload'] = a['media']['aacPayloadSha256'] == b['media']['aacPayloadSha256']
    report['shared']['sameDecodedPicture'] = a['media']['decodedVideoSha256'] == b['media']['decodedVideoSha256']
    report['shared']['sameThumbnails'] = digest(output/'A-thumbnail.png') == digest(output/'B-thumbnail.png')
    report['shared']['sameDisplaySubtitles'] = digest(output/'A-display-captions.srt') == digest(output/'B-display-captions.srt')
    report['shared']['decodedPictureDifference'] = picture_difference(output/'A-preview.mp4',output/'B-preview.mp4')
    report['contextExamples']=context_example(output)
    camera_chart(output)
    ffmpeg('-y','-i',output/'A-preview.mp4','-i',output/'B-preview.mp4','-filter_complex',
           '[0:v][1:v]hstack=inputs=2[v]','-map','[v]','-map','0:a','-c:v','libx264','-preset','fast','-crf','22',
           '-c:a','copy','-movflags','+faststart',output/'camera-comparison.mp4')
    save(output/'PERFORMANCE_REPORT.json',report)
    save(output/'TOKEN_BENCHMARK.json',{'status':NA,'reason':'Coordinator has no per-arm usage. No independent model session in this controlled pair.',
        'sameModelAndEffort':NA,'coordinator':NA,'worker':NA,'quotaBefore':NA,'quotaAfter':NA,
        'reasoningIncludedInOutput':True,'mediaReviewEstimatesAreNotTokens':True,
        'perSide':{side:{mode:deterministic_stage(wallSeconds=value['wallSeconds'],
            stdoutBytes=value['consoleBaselineBytes'], fileReads=NA,toolCalls=NA,
            retries=value.get('nativeRetries',0), renderSeconds=value.get('nativeRenderSeconds',0))
            for mode,value in report['sides'][side].items() if mode in ('cold','warm')} for side in ('A','B')},
        'historicalOnly':{'scope':historical['scope'],'modelEffort':historical['sameObservedModelAndEffort'],
            'comparison':historical['comparisons'],'source':'Prior v2 vs Lemo token-comparison.json. Different experiment and topic.'}})
    write(output/'common-sources.md',f'# {TOPIC}\n\n- NASA Earth Fact Sheet: {NASA}\n- OpenStax: {GRAVITY}\n\nGiả định cùng khối lượng riêng, đường kính viên bi 2 cm. Gia tốc bề mặt tỷ lệ bán kính. Độ dài mô hình chỉ dùng để so định tính.')
    script = [f'# {TOPIC}', '', 'Hai nhánh dùng cùng lời đọc và phân cảnh.']
    for beat in EDITORIAL['beats']:
        script.extend(['',f'## {beat["id"]}','',beat['speech'],'',f'Hình ảnh · {beat["objective"]}'])
    write(output/'COMMON_SCRIPT.md','\n'.join(script))
    print('Measured media prepared',report['shared']['matchDecodedPictureAndAac'])


def package(output):
    required = ('PIPELINE_AUDIT.md','TOKEN_BENCHMARK.json','TOKEN_BREAKDOWN.md','CONTEXT_AUDIT.md','CACHE_ANALYSIS.md',
                'MOTION_RECIPE_INVENTORY.md','QUALITY_COMPARISON.md','PERFORMANCE_REPORT.json','OPTIMIZATION_ROADMAP.md',
                'REGRESSION_EVIDENCE.json','common-sources.md','COMMON_SCRIPT.md','context-before.md','context-after.md')
    audit = {name:output/name for name in required}
    audit.update({p.name:p for p in output.iterdir() if p.suffix in ('.webp','.srt') or p.name.endswith('-qa.json')})
    audit.update({p.name:p for p in output.glob('*-compact-console.txt')})
    videos = {name:output/name for name in ('A-preview.mp4','B-preview.mp4','camera-comparison.mp4','A-thumbnail.png','B-thumbnail.png')}
    archives = {'phase20a-chatgpt-review.zip':audit,'phase20a-videos.zip':videos,'phase20a-full-archive.zip':{**audit,**videos}}
    for name,members in archives.items():
        manifest_zip(output/name,members)
    review = output/'phase20a-chatgpt-review.zip'
    if review.stat().st_size >= 5_000_000:
        raise ValueError('Review ZIP exceeds the Studio Lite requirement')
    files = {**audit,**videos,**{name:output/name for name in archives}}
    save(output/'SHA256_MANIFEST.json',{name:record(file) for name,file in files.items()})
    print(json.dumps({name:record(output/name) for name in archives},ensure_ascii=False))


if __name__ == '__main__':
    p = argparse.ArgumentParser()
    p.add_argument('stage',choices=('prepare','package'))
    p.add_argument('--output',type=Path,required=True)
    p.add_argument('--resources',type=Path,required=True)
    args = p.parse_args()
    if args.stage=='prepare':
        prepare(args.output,args.resources)
    else:
        package(args.output)
