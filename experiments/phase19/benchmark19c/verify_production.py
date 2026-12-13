"""Validate the two real RC tickets after decoded visual and semantic review."""
import json
import os
from pathlib import Path
import subprocess
import sys
from hashlib import file_digest,sha256
from time import perf_counter

from plans import ECLIPSE,ICE

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
STUDIO=Path(os.environ['TOMHUNG_RESOURCE_ROOT']).resolve()
CACHE=Path(os.environ['TOMHUNG_TOPIC_CACHE']).resolve()
OUT=STUDIO/'out/phase19c-review'
VIDEOS=Path(os.environ['TOMHUNG_TOPIC_OUT']).resolve()

def load(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def file_hash(p):
    with p.open('rb') as stream:return file_digest(stream,'sha256').hexdigest()

def cli(stage,*topics,options=(),expected=0):
    begun=perf_counter()
    command=[sys.executable,'-X','utf8',str(ROOT/'experiments/phase16/topic.py'),stage,*topics,*options]
    result=subprocess.run(command,cwd=ROOT,env=os.environ,capture_output=True,text=True,encoding='utf8',timeout=300)
    if expected!=result.returncode:raise RuntimeError(result.stdout+'\n'+result.stderr)
    return result,round(perf_counter()-begun,3)

def snapshots(folder):
    return {key:file_hash(folder/key) for key in ['preview.mp4','master-audio.m4a','checkpoint.json',
              'subtitles.srt','display-captions.srt','film.mjs']}

def main():
    selected=[row['topic'] for row in (ECLIPSE,ICE)]
    approved={}
    preserved={}
    os.environ.setdefault('PLAYWRIGHT_CHROME','C:/Program Files/Google/Chrome/Application/chrome.exe')
    lemo=STUDIO/'.cache/lemo-opuscar'
    for plan in (ECLIPSE,ICE):
        title=plan['topic']
        slug='topic-'+sha256(title.encode()).hexdigest()[:10]+'-lemo'
        folder=VIDEOS/('cosmic-tomhung-'+slug)
        ticket=load(CACHE/'topics'/slug/'topic.json')
        assert ticket['typographyProfile']=='v3.1-rc' and ticket['thumbnailArtProfile']=='universal-thumbnail-v1'
        current=load(folder/'qa-report.json')
        digest=file_hash(folder/'preview.mp4')
        assert digest==current['previewSha256']==ticket['sha256']
        assert current['overallStatus'] in ('PASS','PASS_WITH_WARNINGS','AUDIO_QA_INCOMPLETE') and current['musicLicense']=='PASS'
        subtitle=load(folder/'subtitle-qa.json')
        assert subtitle['maxCps']<=23 and not subtitle['shortDwell'] and not subtitle['nativeFallbackShots']
        render=load(folder/'preview-render.json')
        stage=CACHE/'native'/render['nativeSceneKey']
        subprocess.run(['node',str(HERE/'font-audit.mjs'),str(lemo),str(stage),str(folder/'typography-audit.json')],
                       cwd=ROOT,env=os.environ,check=True,timeout=130)
        thumb=load(folder/'thumbnail/thumbnail-spec.json')
        assert thumb['artPlanProfile']=='universal-thumbnail-v1' and thumb['previewSha256']==digest
        assert load(folder/'thumbnail/thumbnail-qa.json')['status']=='PASS'
        assert thumb['concepts'][0]['composition']==plan['composition']
        assert load(folder/'semantic-qa.json')['previewSha256']==digest
        blocked,_=cli('master-preflight',title,expected=1)
        assert 'HUMAN_REVIEW_PENDING' in blocked.stderr and not (folder/'approval.json').exists()
        preserved[folder]=snapshots(folder)
        approved[slug]={'topic':title,'previewSha256':digest,'lengthSeconds':load(folder/'preview-evidence.json')['seconds'],
                        'voice':'voice-tomhung','subtitleMaxCps':subtitle['maxCps'],'qaStatus':current['overallStatus'],
                        'typography':load(folder/'typography-audit.json'),'thumbSha256':file_hash(folder/'thumbnail/thumbnail.png'),
                        'approvalGate':'HUMAN_REVIEW_PENDING','nativePictureRenderSeconds':render['renderWallSeconds']}
    resumed,resume_seconds=cli('resume',*selected)
    assert resumed.stdout.count('Preview checkpoint hit')==2
    aspect_runs={}
    for aspect in ['4:5','1:1','16:9','9:16']:
        process,seconds=cli('thumbnail-only',*selected,options=['--thumbnail-aspect',aspect])
        assert 'native-shot-' not in process.stdout and '-speech-' not in process.stdout
        aspect_runs[aspect]=seconds
    assert all(snapshots(folder)==evidence for folder,evidence in preserved.items())
    assert all(load(folder/'thumbnail/thumbnail-qa.json')['cacheHit'] for folder in preserved)
    assert (VIDEOS/'batches').is_dir() and list((VIDEOS/'batches').rglob('review-lite.zip'))
    proof={'status':'READY_FOR_HUMAN_APPROVAL','videos':approved,'resumeCheckpointHits':2,'resumeWallSeconds':resume_seconds,
           'aspectThumbnailOnlyWallSeconds':aspect_runs,'previewAudioAndCaptionHashesUnchanged':True,
           'thumbnailCacheHitsOnRepeat':2,'autoPublishAllowed':False,
           'requestForm':'$tomhung-production Làm Short về [chủ đề]'}
    (OUT/'production-validation.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(json.dumps(proof,ensure_ascii=False,indent=2))

if __name__=='__main__':main()
