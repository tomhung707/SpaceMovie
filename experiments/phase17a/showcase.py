"""Rebuild the A/B/C review and reusable gallery from explicitly supplied inputs."""
import argparse
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image
import cv2

PHASE = Path(__file__).resolve().parent
sys.path.insert(0,str(PHASE.parent/'phase16'))
from paths import CACHE, HERE, ROOT, STUDIO, read, run, save, sha
from native_backend import NativeFilm, mux_native
from certify import verify
from review_evidence import grid


def stream_hash(path, selector):
    return run('ffmpeg','-v','error','-i',path,'-map',selector,'-c','copy','-f','hash','-hash','sha256','-').decode().strip().split('=',1)[1]


def benchmark(orig, common, donor, dest):
    work=dest/'benchmark-evidence'
    work.mkdir(parents=True,exist_ok=True)
    for name in ('display-captions.srt','subtitles.srt','subtitle-qa.json','aligned-timeline.json'):
        shutil.copy2(common/'caption-compile'/name,work/name)
    shutil.copy2(donor/'audio-qa-v2-report.json',work/'audio-qa-v2-report.json')
    script=read(orig/'common-script.json')
    save(work/'common-script.json',script)
    (work/'voice-transcript.txt').write_text('\n\n'.join(beat['speech'] for beat in script['beats'])+'\n',encoding='utf-8')
    timeline=read(work/'aligned-timeline.json')
    film=NativeFilm(PHASE/'episodes/gravity/film.mjs',CACHE/'native')
    scene=film.prepare(timeline,work)
    save(work/'sound-plan.json',{'route':'phase17a-shared-gravity','mood':'scientific discovery','events':scene['cues']})
    sound=HERE/'sound/direct.py'
    run(sys.executable,'-X','utf8',sound,'mix','--donor',donor,'--plan',work/'sound-plan.json','--out',work,
        '--public-root',STUDIO/'public',seconds=300)
    full=work/'C2-tomhung-lemo-full.mp4'
    picture=film.render(scene,work/'master-audio.m4a',full)
    run(sys.executable,'-X','utf8',sound,'bind','--out',work,'--preview',full,seconds=90)
    proof=verify(work,full)
    save(work/'preview-evidence.json',proof)
    if proof['visualWarnings']:
        print('C2 visual warnings:',proof['visualWarnings'],flush=True)
    voice=dest/'C1-tomhung-lemo-voice-only.mp4'
    mux_native(picture,common/'voice.m4a',voice)
    for input_,target in [('tomhung-preview.mp4','A-tomhung-v2.mp4'),('lemo-preview.mp4','B-lemo-native.mp4')]:
        shutil.copy2(orig/input_,dest/target)
        assert sha(orig/input_)==sha(dest/target)
    final=dest/full.name
    shutil.copy2(full,final)
    names=('A-tomhung-v2.mp4','B-lemo-native.mp4',voice.name,final.name)
    audio_hashes={n:stream_hash(dest/n,'0:a:0') for n in names}
    assert len({audio_hashes[n] for n in names[:3]})==1
    timing=[]
    for n in names[:3]:
        packets=run('ffprobe','-v','error','-select_streams','a','-show_packets','-show_entries','packet=pts,duration,size',
                    '-of','json',dest/n)
        timing.append(packets)
    assert timing[0]==timing[1]==timing[2]
    assert stream_hash(voice,'0:v:0')==stream_hash(final,'0:v:0')
    compare=dest/'ABC-comparison.mp4'
    font=Path(os.environ.get('WINDIR', 'C:/Windows'))/'Fonts/segoeui.ttf'
    face="fontfile='"+font.as_posix().replace(':',r'\:')+"'" if font.exists() else 'font=Sans'
    pad=';'.join(f'[{i}:v]scale=360:640,pad=360:680:0:40:color=0x10213A,drawtext={face}:'
        f"text={label}:fontsize=21:fontcolor=white:x=(w-text_w)/2:y=8[v{i}]" for i,label in enumerate(
        ('A  TOMHUNG V2','B  LEMO NATIVE','C1  TOMHUNG x LEMO')))
    filters=pad+';[v0][v1][v2]hstack=inputs=3[v]'
    inputs=[v for n in names[:3] for v in ('-i',dest/n)]
    subprocess.run(['ffmpeg','-v','error','-nostdin','-y',*map(str,inputs),'-filter_complex',filters,
        '-map','[v]','-map','2:a:0','-c:v','libx264','-preset','fast','-crf','21','-c:a','copy','-movflags','+faststart',str(compare)],
        cwd=ROOT,check=True,timeout=120)
    for path in (voice,compare):
        run('ffmpeg','-v','error','-nostdin','-xerror','-i',path,'-f','null','-',seconds=90)
    save(work/'parity.json',{'variants':{n:sha(dest/n) for n in names},'aacPacketPayloadSha256':audio_hashes,
         'voicePacketTimingIdenticalABC1':True,'c1AndC2IdenticalH264':True,
         'alignedTimelineSha256':sha(work/'aligned-timeline.json'),'durationFrames':timeline['totalFrames'],'fps':30,
         'pictureBackend':'lemo-native','humanApproval':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False})
    print('A/B/C ready',flush=True)


def sequence(ids,frames):
    return {'fps':30,'totalFrames':len(ids)*frames,'shots':[{'id':f's{i+1:02d}_{item}','globalStartFrame':i*frames,
         'globalEndFrame':(i+1)*frames,'captionAnchor':'bottom','captionPages':[]} for i,item in enumerate(ids)]}


def gallery(dest):
    out=dest/'gallery-evidence'
    out.mkdir(exist_ok=True,parents=True)
    film=NativeFilm(PHASE/'episodes/gallery/film.mjs',CACHE/'native')
    acts=('idle floating thinking surprised pointing explaining walking running jumping landing holding measuring inspecting '
          'telescope button observing reaction demonstrating').split()
    reel=sequence(acts,48)
    planned=film.prepare(reel,out)
    sound=out/'silent-reel.m4a'
    run('ffmpeg','-v','error','-nostdin','-y','-f','lavfi','-i','anullsrc=r=48000:cl=stereo',
        '-t',reel['totalFrames']/30,'-c:a','aac',sound)
    name=dest/'character-motion-reel.mp4'
    film.render(planned,sound,name)
    shutil.copy2(out/'native-visual-qa.json',out/'character-qa.json')
    gallery_ids='backpack ball court scale flight cabin diagrams camera'.split()
    planned=film.prepare(sequence(gallery_ids,30),out)
    pictures=dest/'reusable-asset-gallery.mp4'
    gallery_sound=out/'silent-gallery.m4a'
    run('ffmpeg','-v','error','-nostdin','-y','-f','lavfi','-i','anullsrc=r=48000:cl=stereo',
        '-t',len(gallery_ids),'-c:a','aac',gallery_sound)
    film.render(planned,gallery_sound,pictures)
    cap=cv2.VideoCapture(str(pictures))
    thumbs=[]
    thumbs_dir=dest/'asset-thumbnails'
    thumbs_dir.mkdir(exist_ok=True)
    thumb_ids=['backpack','practice-ball','court','tower','airliner','cabin','comparison-meter','flat-camera']
    for i,label in enumerate(('Ba lô','Quả bóng','Sân','Thước','Máy bay','Khoang','Thanh thời gian','Zoom')):
        cap.set(cv2.CAP_PROP_POS_FRAMES,30*i+14)
        ok,img=cap.read()
        if not ok:raise RuntimeError('Gallery decode failed: '+label)
        thumb=Image.fromarray(cv2.cvtColor(cv2.resize(img,(140,248)),cv2.COLOR_BGR2RGB))
        thumb.save(thumbs_dir/(thumb_ids[i]+'.webp'),quality=88)
        thumbs.append((label,thumb))
    cap.release()
    grid(thumbs,4,(151,250),dest/'reusable-asset-gallery.webp',86)
    for id_,reuse in {'demonstrator':'court','ruler':'tower'}.items():
        shutil.copyfile(thumbs_dir/(reuse+'.webp'),thumbs_dir/(id_+'.webp'))
    cap=cv2.VideoCapture(str(name))
    cap.set(cv2.CAP_PROP_POS_FRAMES,7*48+24)
    ok,img=cap.read()
    cap.release()
    if not ok:raise RuntimeError('Character thumbnail decode failed')
    Image.fromarray(cv2.cvtColor(cv2.resize(img,(140,248)),cv2.COLOR_BGR2RGB)).save(thumbs_dir/'tomhung.webp',quality=88)
    save(dest/'asset-gallery-index.json',{'entries':[{**entry,'thumbnail':f'asset-thumbnails/{entry["id"]}.webp',
        'sha256':sha(thumbs_dir/(entry['id']+'.webp'))} for entry in read(PHASE/'asset-index.json')['entries']]})
    for video in (name,pictures):
        run('ffmpeg','-v','error','-nostdin','-xerror','-i',video,'-f','null','-',seconds=90)
    print('18 actions and 8 asset illustrations ready',flush=True)


if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('action',choices=['benchmark','gallery'])
    cli.add_argument('dest',type=Path)
    cli.add_argument('--benchmark-original',type=Path)
    cli.add_argument('--benchmark-common',type=Path)
    cli.add_argument('--benchmark-audio-donor',type=Path)
    args=cli.parse_args()
    os.environ.setdefault('TOMHUNG_SCORE_ROOT',str(CACHE/'music'))
    os.environ.setdefault('TOMHUNG_MIX_STORAGE',str(CACHE/'mix-storage'))
    args.dest.mkdir(parents=True,exist_ok=True)
    if args.action=='benchmark':
        if not all((args.benchmark_original,args.benchmark_common,args.benchmark_audio_donor)):
            cli.error('The three original benchmark input directories are required')
        benchmark(args.benchmark_original,args.benchmark_common,args.benchmark_audio_donor,args.dest)
    else:
        gallery(args.dest)
