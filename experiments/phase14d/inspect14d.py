"""Decode the review media, extract contact sheets and prove the locked soundtrack."""

import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys

from run import CACHE, HERE, OUT, PRIOR, PREVIEWS

sys.path.insert(0, str(HERE.parent / 'phase14c'))
from review_evidence import audio_packet_hash, digest, grid, loudness, load, save, thumbnail, video_evidence

REFERENCE = {'comet':'02-vi-sao-sao-choi-co-duoi.mp4','moon':'01-mat-trang-huong-mot-mat.mp4'}
PREVIEW = {'comet':'comet-B-phase14d.mp4','moon':'moon-phase14d.mp4'}


def packet_times(file):
    raw = subprocess.check_output(['ffprobe','-v','error','-select_streams','a:0','-show_packets',
      '-show_entries','packet=pts,dts,duration,size,side_data_list','-of','json',str(file)],timeout=30)
    return json.loads(raw)['packets']


def decoded_audio(file):
    raw=subprocess.check_output(['ffmpeg','-v','error','-nostdin','-i',str(file),'-map','0:a:0',
        '-c:a','pcm_s16le','-f','hash','-hash','sha256','-'],timeout=35)
    return raw.decode().strip().split('=')[1]


def describe_grid(video,timeline,name,starts=()):
    samples = [(i,f'{i/30:.2f}s') for i in starts]
    for s in timeline['shots']:
        a,b=s['globalStartFrame'],s['globalEndFrame']
        for u in (.22,.52,.84):
            f=a+round((b-a-1)*u)
            samples.append((f,f'{f/30:.2f}s · {f}'))
    grid([(label,thumbnail(video,f,155)) for f,label in samples],6,(164,276),OUT/f'contact-sheet-{name}.webp')
    return [f for f,_ in samples]


def reel():
    name='cinematic-test-reel'
    video=OUT/f'{name}.mp4'
    timeline=load(CACHE/'reel-timeline.json')
    notes=load(CACHE/'reel-spec.json')['scenes']
    evidence=video_evidence(video)
    assert 20<=evidence['durationSec']<=30 and evidence['frames']==timeline['totalFrames']
    mids=[round((s['globalStartFrame']+s['globalEndFrame']-1)*.5) for s in timeline['shots']]
    ground=[(notes[i]['layout']+' · '+f'{f/30:.2f}s',thumbnail(video,f,165)) for i,f in enumerate(mids)]
    grid(ground,6,(176,294),OUT/'camera-motion-gallery.webp')
    picks=[('Earth + Moon',mids[0]),('Earth atmosphere',mids[1]),('Comet wide',timeline['shots'][2]['globalStartFrame']+3),
      ('Comet macro',timeline['shots'][2]['globalEndFrame']-4),('Lunar highlands',timeline['shots'][4]['globalEndFrame']-5),
      ('Asteroid',mids[5]),('Planetary rings',timeline['shots'][6]['globalStartFrame']+12),('Black hole',mids[7]),
      ('Galaxy',mids[8]),('Sun + TomHung',mids[11]),('Earth cutaway',mids[12])]
    grid([(label,thumbnail(video,f,180)) for label,f in picks],5,(191,320),OUT/'premium-asset-gallery.webp')
    transitions=[]
    for scene,shot in zip(notes,timeline['shots'],strict=True):
        bridge=scene.get('bridge')
        if not bridge:
            continue
        first=shot['globalStartFrame']
        for offset in (-1,3,7,11,bridge['frames']):
            f=first+offset
            label=f'{bridge["type"]} · {f/30:.2f}s'
            transitions.append((label,thumbnail(video,f,157)))
    grid(transitions,5,(171,282),OUT/'transition-contact-sheet.webp')
    evidence['sampledFrames']=describe_grid(video,timeline,'reel')
    save(OUT/'reel-evidence.json',evidence)


def baseline(route):
    record=load(PREVIEWS/f'{route}-mp4-evidence.json')
    source=PREVIEWS/REFERENCE[route]
    assert digest(source)['sha256']==record['sha256']
    timeline=PRIOR/'out'/f'cosmic-phase14c-{route}'/'timeline.json'
    mix=PREVIEWS/f'{route}-license.json'
    music=load(mix)
    assert music['status']=='PASS' and music['previewSha256']==record['sha256']
    assert audio_packet_hash(source)==record['audioAacSha256']
    return source,timeline,music,record


def check(route):
    source,timeline_file,music,record=baseline(route)
    timeline=load(timeline_file)
    final=OUT/PREVIEW[route]
    res=video_evidence(final)
    assert res['frames']==timeline['totalFrames']==record['frames']
    assert res['fps']==record['fps']== '30/1'
    payload=audio_packet_hash(final)
    assert payload==record['audioAacSha256']
    source_times=packet_times(source)
    final_times=packet_times(final)
    pcm=decoded_audio(final)
    assert pcm==decoded_audio(source)
    res['lockedAudio']={'aacSha256':payload,'decodedPcmSha256':pcm,'aacPayloadMatch':True,'aacPacketTimingMatch':source_times==final_times,
      'phase14CFileSha256':record['sha256'],'loudness':loudness(final),'sourceCaptionMode':record['audio']['captionMode'],
      'alignment':record['audio']['alignmentStatus'],'sourceMixStatus':record['audio']['mixStatus'],'language':'vi','voiceId':'voice-tomhung'}
    res['lockedAudio']['soundCues']=[{k:cue[k] for k in ('sfxAssetId','globalFrame','shotId','volume')}
      for cue in timeline.get('sfxCues',[]) if all(k in cue for k in ('sfxAssetId','globalFrame','shotId','volume'))]
    res['timbreAndMix']='PCM identical to Phase 14C. Listening and subtitles pending human review.'
    res['timelineFileSha256']=digest(timeline_file)['sha256']
    res['musicBinding']={'status':'PASS','previewSha256':res['sha256'],'sourcePreviewSha256':music['previewSha256'],
      'licenseAssets':music['licenses']['assets'],'musicAacUnchanged':True}
    receipt=load(OUT/f'{final.stem}-render.json')
    assert receipt['sha256']==res['sha256']
    res['sampledFrames']=describe_grid(final,timeline,route,[0,16,28])
    res['scenes']=[{'id':s['id'],'startFrame':s['globalStartFrame'],'endFrameExclusive':s['globalEndFrame'],
      'signature':m['signature'],'sampleTrace':load(CACHE/'frames'/m['signature']/f"{(s['globalStartFrame']+s['globalEndFrame'])//2:05d}.json")}
      for s,m in zip(timeline['shots'],receipt['scenes'],strict=True)]
    save(OUT/f'{route}-evidence.json',res)
    if route=='comet':
        archived=OUT/'comet-A-phase14c.mp4'
        shutil.copyfile(source,archived)
        assert digest(archived)['sha256']==record['sha256']
        return timeline


def compare():
    file_a=OUT/'comet-A-phase14c.mp4'; file_b=OUT/PREVIEW['comet']; output=OUT/'comet-AB-comparison.mp4'
    pen=r"fontfile='C\:/Windows/Fonts/segoeuib.ttf'"
    filters=[]
    for i,label,out in [(0,'A  Phase 14C','left'),(1,'B  Phase 14D','right')]:
        filters.append(f"[{i}:v]scale=360:640:flags=lanczos,setsar=1,pad=360:682:0:42:0x10192a,drawtext={pen}:text='{label}':x=15:y=10:fontsize=18:fontcolor=white[{out}]")
    filters.append('[left][right]hstack=inputs=2[v]')
    subprocess.run(['ffmpeg','-v','error','-nostdin','-y','-i',str(file_a),'-i',str(file_b),'-filter_complex',';'.join(filters),
      '-map','[v]','-map','1:a:0','-c:a','copy','-c:v','libx264','-crf','24','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart',str(output)],check=True,timeout=90)
    assert audio_packet_hash(output)==audio_packet_hash(file_a)
    assert decoded_audio(output)==decoded_audio(file_a)
    stream=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_streams','-of','json',str(output)],timeout=30))['streams'][0]
    assert int(stream['nb_frames'])==load(OUT/'comet-evidence.json')['frames']
    frames=load(OUT/'comet-evidence.json')['sampledFrames']
    grid([(f'{f/30:.2f}s',thumbnail(output,f,360)) for f in frames],3,(367,342),OUT/'contact-sheet-comet-AB.webp')
    save(OUT/'comet-comparison-evidence.json', {**digest(output),'frames':int(stream['nb_frames']),'fps':stream['r_frame_rate'],
        'audioAacSha256':audio_packet_hash(output),'layout':'540×960 inputs scaled into 720×682 side by side'})


if __name__=='__main__':
    for target in sys.argv[1:]:
        (reel if target=='reel' else compare if target=='compare' else lambda: check(target))()
