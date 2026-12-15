"""Build one isolated Bennu ticket with the existing Native production runner."""
import argparse
from copy import deepcopy
import os
from pathlib import Path
import shutil
import sys
from types import SimpleNamespace

from director import performance, settings, story_route

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sys.path.insert(0,str(HERE.parent/'phase20b'))
from editorial import EDITORIAL, TOPIC
from usage import read, write

STAGE=(
 ('hook','HOOK','excited',TOPIC+' Tôi thử nhé. Bật nhẹ thôi mà chân đã rời mặt đá!',('Bật nhẹ',),'Bật chân trước mốc hạ cánh','Signature và click lúc bật',1.21),
 ('world','REACTION','confused','Ủa? Sao tôi chưa rơi xuống? Đây là Bennu, rộng cỡ nửa cây số. Nhìn từ đây, cái mốc bé tí!',('chưa rơi','nửa cây số'),'Thoáng nhìn xuống mốc rồi kéo máy ra toàn Bennu','Giữ khoảng trống sau câu hỏi',1.10),
 ('return','COMPARISON','conversational','Ở nhà, bật nhẹ là chạm đất ngay. Trên Bennu, lực kéo xuống yếu hơn nhiều. Cú bật nhẹ như của tôi có thể mất lâu hơn mới đáp.',('lực kéo xuống yếu','mới đáp'),'Một cú bật nhanh trên Trái Đất, một cú dài trên Bennu','Hai tiếng chạm đất ở hai mốc',1.12),
 ('branch','REHOOK','curious','Khoan, nếu tôi đạp mạnh hơn thì sao? Còn tùy hướng và chỗ bật. Đủ nhanh theo hướng thoát, tôi có thể bay luôn!',('hướng','bay luôn'),'Chia đường rơi lại và đường thoát','Hạ mật độ trước đường thoát',1.17),
 ('evidence','REVEAL','amazed','Tàu thăm dò từng thấy đá bật khỏi Bennu. Hạt này rơi về. Hạt kia bay vòng một lúc. Có hạt thoát hẳn!',('rơi về','bay vòng','thoát hẳn'),'Ba đường đi có màu và kiểu nét riêng','Accent ở các đợt hé lộ',1.16),
 ('ending','PUNCHLINE','playful','Chạm đất rồi! Lần sau tôi đi bộ thôi. Cái mốc đứng yên mà tôi đuổi mãi mới kịp!',('Chạm đất rồi','đi bộ'),'Đáp, đứng vững rồi rón rén về mốc','Giữ một nhịp trống trước lời đùa',1.10),
)
DISPLAY=(
 ((TOPIC,'Nhảy trên tiểu hành tinh?'),('Tôi thử nhé. Bật nhẹ thôi mà chân đã rời mặt đá!','Bật nhẹ mà đã rời mặt đá!')),
 (('Ủa? Sao tôi chưa rơi xuống?','Ủa? Sao chưa rơi xuống?'),('Đây là Bennu, rộng cỡ nửa cây số.','Bennu rộng cỡ 500 m.'),('Nhìn từ đây, cái mốc bé tí!','Cái mốc bé tí!')),
 (('Ở nhà, bật nhẹ là chạm đất ngay.','Ở nhà, chạm đất ngay.'),('Trên Bennu, lực kéo xuống yếu hơn nhiều.','Bennu kéo xuống yếu hơn.'),('Cú bật nhẹ như của tôi có thể mất lâu hơn mới đáp.','Bật nhẹ, có thể lâu mới đáp.')),
 (('Khoan, nếu tôi đạp mạnh hơn thì sao?','Nếu tôi đạp mạnh hơn?'),('Còn tùy hướng và chỗ bật.','Hướng và chỗ bật.'),('Đủ nhanh theo hướng thoát, tôi có thể bay luôn!','Đủ nhanh, có thể bay luôn!')),
 (('Tàu thăm dò từng thấy đá bật khỏi Bennu.','Tàu thấy đá bật khỏi Bennu.'),('Hạt này rơi về. Hạt kia bay vòng một lúc. Có hạt thoát hẳn!','Có hạt rơi, bay vòng hoặc thoát.')),
 (('Chạm đất rồi! Lần sau tôi đi bộ thôi.','Đáp rồi! Lần sau đi bộ.'),('Cái mốc đứng yên mà tôi đuổi mãi mới kịp!','Mốc đứng yên mà đuổi mãi!')),
)


def inputs():
    data=deepcopy(EDITORIAL)
    data['durationExceptionReason']='Kết ở phản ứng chạm đất. Giữ thời lượng theo lời đọc đã căn và khoảng nghỉ có chủ đích.'
    data['altTitles']=['Một cú nhảy trên tiểu hành tinh kéo dài bao lâu?','Nhảy trên tiểu hành tinh Bennu có bay mất không?']
    data['storytelling']={'structure':'first-person-experience','secondary':'callback','hook':'Bật nhẹ khỏi mặt đá',
                          'reHook':'Nếu đạp mạnh hơn thì sao?','payoff':'Đủ nhẹ thì có thể đáp lại, lực kéo xuống rất yếu',
                          'ending':'Cái mốc đứng yên mà TomHưng đuổi mãi mới kịp'}
    data['routes'][0].update(angle='TomHưng tưởng đã sắp đáp, rồi nhận ra còn lơ lửng',ending=data['storytelling']['ending'])
    data['routes'][0]=story_route(data['routes'][0],data['storytelling']['structure'])
    plans=[]
    for beat,row,phrases in zip(data['beats'],STAGE,DISPLAY,strict=True):
        identifier,role,intent,text,marks,visual,sound,rate=row
        assert identifier==beat['id']
        beat.update(speech=text,displayPhrases=[dict(spoken=spoken,text=display) for spoken,display in phrases])
        if identifier=='world':
            beat.update(nativeActing=True,objective='Phản ứng chưa chạm đất, rồi lùi máy ra toàn Bennu.')
        plans.append(performance(identifier,text,role,intent,marks=marks,visual=visual,sound=sound,rate=rate))
    return data,plans


def run(args):
    studio=args.resources.resolve()
    case=args.case.resolve()
    cache=case/'ticket-cache'
    os.environ.update(TOMHUNG_RESOURCE_ROOT=str(studio),TOMHUNG_TOPIC_CACHE=str(cache),
                      TOMHUNG_TOPIC_OUT=str(case/'deliveries'),TOMHUNG_MIX_STORAGE=str(case/'mix'),
                      TOMHUNG_SCORE_ROOT=str(studio/'.cache/tomhung-production/music'))
    sys.path.insert(0,str(ROOT/'experiments/phase16'))
    from topic import process, topic_id
    import originate
    slug=topic_id(TOPIC)+'-lemo'
    draft=cache/'topics'/slug
    data,plans=inputs()
    opts=lambda stage: SimpleNamespace(stage=stage,visual_backend='lemo-native',evidence=args.evidence)
    if args.stage=='semantic-review':
        process(TOPIC,opts('semantic-review'))
        try:
            process(TOPIC,opts('master-preflight'))
        except ValueError as error:
            if str(error)!='HUMAN_REVIEW_PENDING':
                raise
            print('HUMAN_REVIEW_PENDING')
            return
        raise ValueError('Master gate did not stop the unapproved pilot')
    process(TOPIC,opts('init'))
    def spoken_identity(value):
        frozen=deepcopy(value)
        for beat in frozen['beats']:
            beat.pop('displayPhrases',None)
        return frozen

    plan={'profile':'C audition candidate','model':'VieNeu V3 Turbo ONNX',
          'preset':'Xuân Vĩnh','storytelling':data['storytelling'],'segments':plans}
    if args.stage=='preview' and (spoken_identity(read(draft/'editorial.json'))!=spoken_identity(data)
                                  or read(case/'voice-performance.json')!=plan):
        raise ValueError('Pilot speech changed. Run voice before preview.')
    write(draft/'editorial.json',data)
    write(case/'voice-performance.json',plan)
    if args.stage=='voice':
        original=originate.locked.load_module

        def load_module(name):
            module=original(name)
            if name=='voice-bridge':
                build=module.build

                def build_with_settings(research,spec,project):
                    build(research,spec,project)
                    write(project/'speech-settings.json',{scene['id']:settings(plan)
                            for scene,plan in zip(spec['scenes'],plans,strict=True)})
                module.build=build_with_settings
            return module
        originate.locked.load_module=load_module
        process(TOPIC,opts('voice'))
    else:
        from paths import sha
        receipt=read(cache/(slug+'-audio-receipt.json'))
        donor=ROOT/'out'/('cosmic-tomhung-'+slug)
        if sha(donor/'timeline.json')!=receipt['timelineSha256'] or sha(donor/'master-audio.m4a')!=receipt['audioSha256']:
            raise ValueError('Pilot voice receipt no longer matches')
        if receipt['project']!='cosmic-tomhung-'+slug:
            raise ValueError('Pilot voice bound to a different project')

        def reuse_verified_voice(ticket,name):
            if ticket!=draft or name!=slug:
                raise ValueError('Unrelated voice donor')
        originate.prepare_voice=reuse_verified_voice
        shutil.copyfile(args.film,draft/'film.mjs')
        folder=process(TOPIC,opts('preview'))
        shutil.copyfile(case/'voice-performance.json',folder/'voice-performance.json')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage',choices=('voice','preview','semantic-review'))
    parser.add_argument('--resources',type=Path,required=True)
    parser.add_argument('--case',type=Path,required=True)
    parser.add_argument('--film',type=Path)
    parser.add_argument('--evidence',type=Path)
    run(parser.parse_args())
