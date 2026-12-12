"""Check rendered science transitions, retaining sampled MP4 evidence for editorial review."""
from paths import CACHE, read, sha


def tunnel_transition(folder, video):
    receipt=read(folder/(video.stem+'-render.json'))
    assert receipt['sha256']==sha(video)
    timeline=read(folder/'aligned-timeline.json')
    shot=next(s for s in timeline['shots'] if s['id']=='s05_return')
    spoken=next(p for p in shot['captionPages'] if p['text'].startswith('Nếu mất năng lượng vì lực cản'))
    pivot=shot['globalStartFrame']+spoken['startFrame']
    rendered=next(s for s in receipt['scenes'] if s['id']==shot['id'])
    traces=CACHE/'frames'/rendered['signature']
    frames=range(shot['globalStartFrame'],shot['globalEndFrame'])
    positions={}
    for frame in frames:
        trace=read(traces/f'{frame:05d}.json')
        assert trace['frame']==frame and 'teaching' in trace
        chart=trace['teaching']
        expected=('ideal','KHÔNG CÓ LỰC CẢN') if frame<pivot else ('damped','CÓ LỰC CẢN')
        assert chart['state']==expected[0] and expected[1] in [l['text'] for l in chart['labels']],frame
        other='KHÔNG CÓ LỰC CẢN' if frame>=pivot else 'CÓ LỰC CẢN'
        assert other not in [l['text'] for l in chart['labels']],frame
        positions[frame]=float(chart['ballX'])
    def excursion(start, end):
        return round(max(abs(positions[f]-270) for f in range(start,end)),2)
    ideal=[excursion(pivot-80,pivot-42),excursion(pivot-42,pivot-4)]
    damping=[excursion(pivot+i*38,pivot+(i+1)*38) for i in range(3)]
    assert abs(ideal[0]-ideal[1])<2
    assert damping[0]>damping[1]>damping[2]>0
    return {'pivotFrame':pivot,'pivotSeconds':pivot/30,'framesChecked':len(frames),'idealExcursionPx':ideal,
            'dampedExcursionPx':damping,'receiptSha256':sha(folder/(video.stem+'-render.json')),
            'traceMethod':'Actual rendered SVG labels and ball coordinates. Review decoded before/after independently.'}
