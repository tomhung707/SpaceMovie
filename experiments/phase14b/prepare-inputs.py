"""Read locked preview inputs and build minimal, relocatable frame-page data."""
from hashlib import sha256
import json
from pathlib import Path

experiment=Path(__file__).resolve().parent
working=experiment.parents[1]
studio=working.parents[1]
run=studio/'.cache/phase14b-run'
data=run/'data'
data.mkdir(exist_ok=True)


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def file_hash(path):
    return sha256(path.read_bytes()).hexdigest()


episodes={
    'rings':(studio,'cosmic-v11-03-trai-dat-co-vanh-dai'),
    'hole':(studio,'cosmic-v11-04-roi-vao-ho-den'),
    'universe':(working,'cosmic-phase14b-universe-voice'),
}
receipt={}
for route,(workspace,pid) in episodes.items():
    project=workspace/'projects'/pid
    donor=workspace/'out'/pid
    if not (donor/'timeline.json').is_file():
        continue
    t=read(donor/'timeline.json')
    spec=read(experiment/'specs'/f'{route}.json')
    manifest=read(project/'vo.manifest.json')
    music=read(donor/'music-mix-evidence.json')
    sha=file_hash(studio/'public/bgm/tomhung-nebula-reverie.wav')
    assert sha=='d044e5f3880b872c4e691dcf13c6e460ec254a88d36b284bbd062d52c75ed502'
    assert {u['voiceId'] for u in manifest['utterances']}=={'voice-tomhung'}
    assert {span['assetId'] for span in t['scoreSpans']}=={'tomhung-nebula-reverie'}
    assert t['timingSource']=='aligned-vo' and t.get('captionMode')=='karaoke'
    audio=donor/'preview.mp4'
    readiness=read(donor/'release-readiness.json') if (donor/'release-readiness.json').is_file() else None
    if not audio.is_file():
        audio=donor/'master-audio.m4a'
    if audio.suffix=='.mp4' and readiness:
        assert readiness['musicLicenseGate']['status']=='PASS'
    assert audio.is_file()
    shots=[]
    for s in t['shots']:
        shot={k:s[k] for k in ('id','globalStartFrame','globalEndFrame','captions')}
        shot['motionScene']={'textCues':[c for c in s.get('motionScene',{}).get('textCues',[]) if c['id'].startswith('hook-title-')]}
        shots.append(shot)
    slim={k:t[k] for k in ('fps','totalFrames','captionStyle','captionMode','title')}
    slim['shots']=shots
    assert shots[0]['motionScene']['textCues'], f'Missing Hook Director cues for {route}'
    (data/f'{route}.json').write_text(json.dumps({'spec':spec,'timeline':slim}, ensure_ascii=False),encoding='utf-8')
    receipt[route]={'project':pid,'voiceId':'voice-tomhung','timing':'aligned-vo','audioPath':str(audio),
        'audioContainerSha256':file_hash(audio),'audioQa':read(donor/'audio-qa-v2-report.json')['alignmentConfidenceStatus'],
        'timingSource':str(donor/'timeline.json'),'audioMusicEvidence':music,'musicAssetSha256':sha,
        'scienceSources':read(project/'source-ledger.json'),'frameCount':t['totalFrames'],'fps':30,'autoPublishAllowed':False}
(run/'inputs.json').write_text(json.dumps(receipt,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print({k:(v['frameCount'],Path(v['audioPath']).name) for k,v in receipt.items()})
