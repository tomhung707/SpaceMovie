"""One independent A/C production pair, with a common Mars scale voice and science."""
import argparse
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import shutil

from small_benchmark import cli, context_for, encode, read, stable_prompt, write
from benchmark import ART_API
from editorial import EDITORIAL as BENNU

TOPIC='Lên Sao Hỏa, chiếc cân sẽ chỉ bao nhiêu?'
MARS='https://www.jpl.nasa.gov/news/press_kits/insight/launch/facts/mars-at-a-glance/'
WEIGHT='https://imagine.gsfc.nasa.gov/observatories/learning/swift/classroom/law_grav_guide.html'
LIMIT='Cân lực lý tưởng, đứng yên, giữ hiệu chuẩn Trái Đất, bỏ qua ảnh hưởng nhỏ tại từng địa điểm. Tình huống trong trạm giả tưởng.'
TAKEAWAY='Một người có khối lượng 60 kg lên Sao Hỏa vẫn có khối lượng 60 kg. Cân lực giữ hiệu chuẩn Trái Đất sẽ chỉ tương đương khoảng 23 kg.'
BEATS=(
    ('hook',TOPIC+' Bạn nặng sáu mươi ký. Vừa bước lên cân ở Sao Hỏa, màn hình nhảy xuống còn khoảng hai mươi ba!',
     'Số chỉ thay đổi khi cùng một cân lực giữ hiệu chuẩn Trái Đất.','Chiếc cân chỉ bao nhiêu?','Bước lên cân, mở bằng một câu hỏi lớn.',True),
    ('earth','Trên Trái Đất, cân cảm nhận lực bàn chân ép xuống. Nó đổi lực đó ra số ký theo mức trọng lực ở nhà.',
     'Cân lực đo lực ép ở trạng thái đứng yên rồi quy đổi theo gia tốc địa phương dùng để hiệu chuẩn.','Cân thực sự đo gì?','Nhìn cận bàn cân lún và mũi tên chỉ lực ép.',True),
    ('mars','Trọng lực ở mặt Sao Hỏa chỉ khoảng ba mươi tám phần trăm của Trái Đất. Cùng một người đứng yên, lực ép lên cân cũng giảm theo.',
     'Tỉ số gia tốc bề mặt khoảng 0,38. Lực ép đứng yên giảm theo cùng tỉ số.','Lực ép giảm ra sao?','Thay môi trường hoặc thay thang đo có chủ đích.',False),
    ('ref','Cơ thể bạn vẫn có khối lượng sáu mươi ký. Thử cân đối trọng với quả cân chuẩn. Hai bên cùng bị kéo yếu đi, nên cân vẫn thăng bằng.',
     'Hai vật cùng khối lượng ở cùng nơi cân bằng trên cân đòn lý tưởng.','Làm sao vẫn đo được 60 kg?','Hai bên cân đối trọng cân bằng. Cùng giảm độ dài hai mũi tên.',True),
    ('payoff','Nếu chiếc cân điện tử được chỉnh riêng cho Sao Hỏa, nó sẽ báo lại sáu mươi ký. Con số hai mươi ba đến từ hiệu chuẩn mang theo từ Trái Đất.',
     'Quy đổi theo gia tốc Sao Hỏa khôi phục số đo khối lượng, với một cân lực phù hợp.','Khi nào số chỉ trở lại 60?','Bấm hiệu chuẩn mới và số hiển thị đổi lại.',True),
    ('ending','Tôi vừa định khoe là mình giảm cân thần tốc. Thôi, cất chiếc cân Trái Đất đi trước khi bạn tôi xin mượn!',
     'Câu đùa nhắc lại sự khác nhau giữa số chỉ lệch và khối lượng.','Có thật là vừa giảm khối lượng không?','Nét mặt và hành động cất cân chốt trò đùa.',True)
)


def editorial():
    data=deepcopy(BENNU)
    data.update(topic=TOPIC,hook=['LÊN SAO HỎA','CÂN CÒN BAO NHIÊU?'],terms=['sao hỏa','cân'],
                takeaway=TAKEAWAY,misconception='Số chỉ giảm nghĩa là cơ thể mất khối lượng.',
                altTitles=['Cùng 60 ký, cân trên Sao Hỏa chỉ bao nhiêu?','Chiếc cân mang từ Trái Đất sẽ chỉ gì trên Sao Hỏa?'],
                durationExceptionReason='Giữ nhịp phản ứng cuối ngay sau khi giải thích xong phép đo.')
    data['sources']=[
        {'id':'mars','publisher':'NASA JPL','title':'InSight Mars at a Glance','url':MARS,'httpStatus':200,
         'facts':['Gia tốc hấp dẫn bề mặt Sao Hỏa khoảng 38% Trái Đất.']},
        {'id':'weight','publisher':'NASA GSFC','title':'Universal Gravitation','url':WEIGHT,'httpStatus':200,
         'facts':['Trọng lượng là lực hấp dẫn tác dụng lên vật có khối lượng.']},
    ]
    data['beats']=[dict(id=name,speech=speech,claim=claim,question=question,sources=['mars','weight'],
                        objective=purpose,nativeActing=acting,limits=LIMIT)
                   for name,speech,claim,question,purpose,acting in BEATS]
    for route,angle in zip(data['routes'],('TomHưng cân ngay trong trạm','Mũi tên lực ép','Thử với đối trọng')):
        route.update(angle=angle,demonstration='Cân lực và cân đối trọng trong hai mức trọng lực.',
                     discovery=TAKEAWAY,ending='Giấu cân khi bạn chuẩn bị hỏi mượn.',
                     rationale='Minh họa 60 kg khối lượng và khoảng 23 kg số chỉ khi giữ hiệu chuẩn.')
    data['thumbnailArt'].update(lines=['LÊN SAO HỎA','CÂN CÒN BAO NHIÊU?'],marks=[[{'text':'SAO HỎA','color':'yellow'}],[]],
        sourceIds=['mars','weight'],subject='TomHưng giật mình nhìn con số trên cân',phenomenon='Lực ép yếu trên Sao Hỏa',
        curiosity='Khối lượng có thật sự giảm không?',visualContrast='Số 23 và mặt đỏ Sao Hỏa',
        characterIntent='Ngạc nhiên khi nhìn chiếc cân',camera='Cận thấp nhìn lên mặt TomHưng',
        foreground='Mặt sàn trạm',backgroundIntent='Đỏ hồng Sao Hỏa',scaleRelationship='Cân quen thuộc so với TomHưng',
        metaphor='Một cái cân hai kết quả',science='Giữ khối lượng, đổi lực ép')
    return data


def run(args):
    data=editorial()
    frozen=args.case/'editorial.json'
    if frozen.is_file() and read(frozen)!=data:
        raise ValueError('Frozen pair editorial differs from the configured study')
    write(frozen,data)
    if args.action=='prepare':
        return
    from context import search
    api=ART_API.split('Work in 540×960')[0].replace('Bennu','Mars')
    instruction=(
        'Independently author a Vietnamese Lemo Native Short from the frozen six-beat brief. '
        'Output only JSON with plan (hook, reHook, ending, assetIds, storyboard with six ordered id/camera/action entries) and film (JS text). '
        'Max 160 lines. No tools. No reading other workers. Import from the provided API only. Use audited label() and title(). '
        'Make typography clearly legible on phones, use regular labels above y=630. Hook immediately in two lines. '
        'Mascot must have at least 3 clearly visible action beats and 2 poses. Keep full moving body above y=722, well within x=14..526, '
        'keep all text outside body through motion and text inside horizontal boundary. Position labels on a distinct band. '
        'Represent one stable focus and flowing depth per scene with camera transitions motivated by the action. '
        'Scene names equal beat IDs. Frame 540×960, p in [0,1], t is local seconds. Exports assets string IDs, '
        'events list of {shot,at,kind,reason} with scene ID and supported kind jump/landing/impact/zoom/reveal/interaction/science, '
        'scenes maps each ID to SVG function. Use physical cause and effect, avoid implying 23 kg true mass. '+api
    )
    episode={k:data[k] for k in ('topic','hook','sources','beats','takeaway')}
    episode['cameraSafeBands']='Text can use center y below 190 or science overlays at y 500–620. Keep character mostly y 260–520.'
    if args.side=='C':
        episode['selectedAssets']=search('scale comparison camera meter tomhung reaction demonstration mars ruler',7)['matches']
        prompt=stable_prompt('animation-authoring',instruction,episode)
    else:
        context,_=context_for('A','author')
        prompt=f'{instruction}\n{encode(episode)}\n\n{context}'
    tag=args.side+'-mars-author'
    row,response=cli(args.executable,prompt,args.case,tag,cwd=args.case/'fixed-cwd')
    value=json.loads(response)
    plan,film=value.get('plan'),value.get('film')
    if not isinstance(plan,dict) or not isinstance(film,str) or len(film.splitlines())>160 or [
        item['id'] for item in plan.get('storyboard',[])]!=[beat['id'] for beat in data['beats']]:
        raise ValueError('Invalid or mismatched authored output')
    film_path=args.case/(args.side+'-film.mjs')
    film_path.write_text(film+'\n',encoding='utf8')
    write(args.case/(args.side+'-storyboard.json'),plan)
    row.update(role='worker',stages=['storyboard','animation-authoring'],filmSha256=hashlib.sha256(film_path.read_bytes()).hexdigest())
    write(args.case/(tag+'-usage.json'),row)
    print(tag,row['usage'],flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=('prepare','author'))
    parser.add_argument('--case',type=Path,required=True)
    parser.add_argument('--side',choices=('A','C'))
    parser.add_argument('--executable',default=shutil.which('codex.cmd') or shutil.which('codex'))
    args=parser.parse_args()
    args.case=args.case.resolve()
    (args.case/'fixed-cwd').mkdir(parents=True,exist_ok=True)
    if args.action=='author' and not args.side:
        parser.error('author requires --side')
    run(args)
