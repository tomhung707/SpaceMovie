"""Check rendered science transitions, retaining sampled MP4 evidence for editorial review."""
from paths import CACHE, read, sha
import cv2


def unexpected_steps(points, limit, cuts=()):
    return [{'fromFrame':a,'toFrame':b,'deltaPx':round(abs(y-x),2)}
            for (a,x),(b,y) in zip(points,points[1:]) if b==a+1 and b not in cuts and abs(y-x)>limit]


def decoded_tunnel_path(video, first, end):
    """Track the bright ball fill in the horizontal tunnel lane of the decoded image."""
    cap=cv2.VideoCapture(str(video))
    observations=[]
    try:
        assert cap.set(cv2.CAP_PROP_POS_FRAMES,first)
        for frame in range(first,end):
            valid,decoded=cap.read()
            assert valid,f'Missing decoded frame {frame}'
            lane=decoded[407:433,63:477]
            mask=cv2.inRange(lane,(190,201,185),(255,255,255))
            count,_,stats,centers=cv2.connectedComponentsWithStats(mask)
            assert count>1,f'Ball not visible in decoded frame {frame}'
            index=1+stats[1:,cv2.CC_STAT_AREA].argmax()
            assert stats[index,cv2.CC_STAT_AREA]>280,f'Ball not distinguishable in decoded frame {frame}'
            observations.append((frame,float(centers[index,0]+63)))
    finally:
        cap.release()
    return observations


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
    path=decoded_tunnel_path(video,shot['globalStartFrame'],shot['globalEndFrame'])
    # Ideal peak is radius × angular frequency = 30.9 px/frame. Allow codec centroid variance.
    jumps=unexpected_steps(path,40)
    assert not jumps,f'Unexpected position discontinuity in decoded preview: {jumps}'
    pixels=dict(path)
    assert all(abs(pixels[f]-positions[f])<2 for f in frames)
    return {'pivotFrame':pivot,'pivotSeconds':pivot/30,'framesChecked':len(frames),'idealExcursionPx':ideal,
            'dampedExcursionPx':damping,'receiptSha256':sha(folder/(video.stem+'-render.json')),
            'continuity':{'status':'PASS','consecutiveFramePairs':len(path)-1,'limitPx':40,
                          'pivotDeltaPx':round(abs(pixels[pivot]-pixels[pivot-1]),2),
                          'maxDeltaPx':round(max(abs(b-a) for (_,a),(_,b) in zip(path,path[1:])),2),
                          'pivotSamples':[{"frame":f,"x":round(pixels[f],2)} for f in range(pivot-4,pivot+5)],
                          'declaredCuts':[]},
            'traceMethod':'SVG label and position traces plus independent ball tracking on decoded H.264 frames.'}
