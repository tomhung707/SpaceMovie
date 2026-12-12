"""Re-render only the requested release corrections from the verified Phase 16C previews."""
import os
from pathlib import Path
import shutil
import sys

from paths import HERE, read, run, save, sha
from render import render
from certify import verify
from review_evidence import audio_packet_hash, grid, thumbnail
from semantic_qa import decoded_tunnel_path, tunnel_transition, unexpected_steps


def revise(baseline, prior_frames, root, route):
    source=baseline/'new'/route
    before=next(source.glob('*.mp4'))
    latest=root/'new'/route
    latest.mkdir(parents=True,exist_ok=True)
    receipt=read(source/(before.stem+'-render.json'))
    gate=read(source/'music-license-gate.json')
    assert receipt['sha256']==sha(before)==gate['previewSha256'] and gate['status']=='PASS'
    for filename in ('script.md','source-ledger.json','claim-ledger.json','hook-plan.json','originality.json','asset-resolution.json',
                     'science-verification.json','comprehension-questions.json','VOICE_LICENSE.json','music-qa.json',
                     'aligned-timeline.json','resolved-spec.json','subtitles.srt','display-captions.srt','subtitle-qa.json','voice-transcript.txt'):
        if (source/filename).is_file():shutil.copy2(source/filename,latest/filename)
    donor={'cache':str(prior_frames),'data':{'mode':'show','spec':read(source/'resolved-spec.json'),
                                           'timeline':read(source/'aligned-timeline.json')},'receipt':receipt}
    if route=='topic-2b283609cf':
        spec=read(latest/'resolved-spec.json')
        next(s for s in spec['scenes'] if s['id']=='s05_return')['teaching']['continuity']='match-position-and-velocity'
        save(latest/'resolved-spec.json',spec)
    else:
        run('node',HERE/'display-captions.mjs',source/'aligned-timeline.json',latest/'resolved-spec.json',latest,
            source/'editorial-caption-review.json')
        assert 'Ví dụ,' in (latest/'subtitles.srt').read_text(encoding='utf8')
        assert 'Ví dụ,' not in (latest/'display-captions.srt').read_text(encoding='utf8')
    assert sha(source/'subtitles.srt')==sha(latest/'subtitles.srt')
    assert sha(source/'voice-transcript.txt')==sha(latest/'voice-transcript.txt')
    save(latest/'frame-donor.private.json',donor)
    os.environ['TOMHUNG_REVIEW_FRAME_DONOR']=str(latest/'frame-donor.private.json')
    after=latest/'preview.mp4'
    if render('preview',latest/'resolved-spec.json',latest/'aligned-timeline.json',before,latest,stage='release-'+route):
        raise RuntimeError('Targeted revision failed')
    assert gate['verifiedAacPayloadSha256']==audio_packet_hash(before)==audio_packet_hash(after)
    gate.update(previewSha256=sha(after),previousPreviewSha256=sha(before),audioPacketReuseVerified=True)
    save(latest/'music-license-gate.json',gate)
    proof=verify(latest,after)
    assert not proof['visualWarnings']
    proof['audioAlignment']=read(source/'preview-evidence.json')['audioAlignment']
    proof['originalAudioPayloadSha256']=gate['verifiedAacPayloadSha256']
    save(latest/'preview-evidence.json',proof)
    report=read(source/'semantic-qa.json')
    report.update(previewSha256=sha(after),baselineSha256=sha(before))
    if route=='topic-2b283609cf':
        continuity=tunnel_transition(latest,after)
        report['tunnelTransition']=continuity
        baseline_jumps=unexpected_steps(decoded_tunnel_path(before,1057,1068),40)
        assert any(j['fromFrame']==1061 and j['toFrame']==1062 for j in baseline_jumps)
        report['faultInjection']={'rejectedBaselineSha256':sha(before),'unexpectedSteps':baseline_jumps}
        report['reviewedShots'][-1]['observation']='Vị trí và vận tốc được nối qua mốc lực cản. Hình thực cho thấy bóng tiếp tục từ đầu trái và dao động hẹp dần.'
        frames=[1060,1061,1062,1063,1065,1070]
    else:
        frames=[175,178,184,188,225]
    save(latest/'semantic-qa.json',report)
    tiles=[]
    for frame in frames:
        tiles.extend([(f'16C · frame {frame}',thumbnail(before,frame,180)),(f'v2.0 · frame {frame}',thumbnail(after,frame,180))])
    grid(tiles,4,(194,320),latest/'before-after.webp',84)
    return latest


if __name__=='__main__':
    baseline,frames,destination=map(lambda x:Path(x).resolve(),sys.argv[1:4])
    for route in ('topic-2b283609cf','topic-8bf50dc8f9'):
        print(revise(baseline,frames,destination,route),flush=True)
