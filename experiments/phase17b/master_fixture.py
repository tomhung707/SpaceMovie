"""Real Native resolution and shot-cache smoke test on a synthetic two-shot fixture."""
import argparse
import json
from pathlib import Path
import sys

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'phase16'))
from native_backend import NativeFilm
from paths import CACHE, read, run, save, sha

FIXTURE="""import {rect} from './lib/art.mjs';
export const assets=[];
export const events=[];
export const scenes={
  stripes:(p)=>rect(0,0,540,960,'#263755')+Array.from({length:44},(_,i)=>
    rect(170+i,390,.5,135,'#FAEAAA')).join(''),
  moving:(p)=>rect(0,0,540,960,'#182540')+rect(95+280*p,338,81,169,'#89DBB9'),
};
"""


def info(video):
    streams=json.loads(run('ffprobe','-v','error','-select_streams','v:0','-show_streams','-of','json',video))['streams']
    s=streams[0]
    return {'width':s['width'],'height':s['height'],'fps':s['r_frame_rate'],'frames':int(s['nb_frames'])}


def test(dest):
    dest.mkdir(parents=True,exist_ok=True)
    source=dest/'film.mjs'
    audio=dest/'tone.m4a'
    run('ffmpeg','-v','error','-y','-f','lavfi','-i','sine=frequency=440:sample_rate=48000',
        '-t','2','-c:a','aac',audio)
    timeline={'fps':30,'totalFrames':60,'shots':[
        {'id':f's{i+1:02d}_{name}','globalStartFrame':30*i,'globalEndFrame':30*(i+1),
         'captionAnchor':'bottom','captionPages':[]} for i,name in enumerate(('stripes','moving'))]}
    arrivals={}
    for variant,resolution,script in (
        ('preview',(540,960),FIXTURE),('master',(1080,1920),FIXTURE),
        ('shot-edit',(540,960),FIXTURE.replace('#89DBB9','#F39578'))):
        editor=dest/variant
        editor.mkdir(exist_ok=True)
        source.write_text(script,encoding='utf-8')
        film=NativeFilm(source,CACHE/'fixture-native')
        scene=film.prepare(timeline,editor)
        video=editor/'fixture.mp4'
        film.render(scene,audio,video,resolution=resolution,workers=2)
        media=info(video)
        assert (media['width'],media['height'],media['fps'],media['frames'])==(*resolution,'30/1',60)
        arrivals[variant]={**media,**read(editor/'fixture-render.json')}
    keys=lambda mode:[s['sha256'] for s in arrivals[mode]['shotCache']]
    assert keys('preview')[0]==keys('shot-edit')[0] and keys('preview')[1]!=keys('shot-edit')[1]
    assert keys('preview')!=keys('master')
    hd=dest/'master/fixture.mp4'
    sd=dest/'preview/fixture.mp4'
    ref=run('ffmpeg','-v','error','-i',sd,'-vf','scale=1080:1920:flags=neighbor,crop=88:120:340:800,format=gray',
        '-frames:v','1','-f','rawvideo','-')
    true=run('ffmpeg','-v','error','-i',hd,'-vf','crop=88:120:340:800,format=gray',
        '-frames:v','1','-f','rawvideo','-')
    delta=sum(abs(a-b) for a,b in zip(ref,true,strict=True))/len(true)
    assert delta>8,'Fixture did not resolve half-pixel stripes at native scale'
    source.write_text(FIXTURE,encoding='utf-8')
    film=NativeFilm(source,CACHE/'fixture-native')
    scene=film.prepare(timeline,dest/'preview')
    new_audio=dest/'alternate.m4a'
    run('ffmpeg','-v','error','-y','-f','lavfi','-i','sine=frequency=550:sample_rate=48000',
        '-t','2','-c:a','aac',new_audio)
    audio_edit=dest/'preview'/'audio-edit.mp4'
    film.render(scene,new_audio,audio_edit,workers=2)
    mix=read(audio_edit.with_name('audio-edit-render.json'))
    assert mix['pictureCacheHit'] and mix['samePictureSha256']==arrivals['preview']['samePictureSha256']
    assert mix['sha256']!=arrivals['preview']['sha256']
    save(dest/'fixture-proof.json',{'syntheticOnly':True,'resolutions':arrivals,'nativeStripeMeanDeltaAgainstNearestUpscale':delta,
         'unchangedShotReused':True,'oneChangedShotIsolated':True,'audioOnlyPictureReused':True,'phase17bUserMasterCount':0})
    print('Native master/preview, single-shot edit and audio-only cache verified',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('dest',type=Path)
    test(parser.parse_args().dest)
