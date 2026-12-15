"""Frozen common narration and facts. Independent Codex sessions author the visuals."""

from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path

prior = spec_from_file_location('shared_editorial', Path(__file__).resolve().parents[1]/'phase20a/editorial.py')
api = module_from_spec(prior)
prior.loader.exec_module(api)
TOPIC = 'Nếu bạn nhảy trên một tiểu hành tinh thì sao?'
NASA = 'https://science.nasa.gov/solar-system/asteroids/101955-bennu/facts/'
FAQ = 'https://science.nasa.gov/mission/osiris-rex/osiris-rex-faq/'
TAKEAWAY = 'Trên Bennu, cú bật dưới tốc độ thoát có thể kết thúc bằng một lượt rơi rất chậm. Tốc độ và hướng đẩy quyết định quỹ đạo.'
LIMIT = 'Ví dụ tư duy trong đồ bảo hộ. Điều kiện Bennu không đại diện cho mọi tiểu hành tinh. Chuyển động minh họa định tính.'


def beat(name, speech, claim, question, refs, objective, acting=False):
    return {**api.beat(name,speech,claim,question,refs,objective,acting),'limits':LIMIT}


EDITORIAL = {
    'topic':TOPIC,'hook':['NHẢY TRÊN','TIỂU HÀNH TINH?!'],'terms':['tiểu hành tinh'],'mood':'scientific discovery',
    'audience':'Người Việt xem Shorts khoa học trên điện thoại','verifiedAt':'2026-12-15','legacyHero':'earth',
    'takeaway':TAKEAWAY,'misconception':'Bật chân là chắc chắn bay mất trên mọi tiểu hành tinh.',
    'altTitles':['Một cú nhảy trên tiểu hành tinh kéo dài thế nào?','Nhảy trên tiểu hành tinh Bennu có bay mất không?'],
    'durationExceptionReason':'Kết thúc ngay khi nhịp chờ chạm đất đã trọn ý.',
    'sources':[
        dict(id='bennu',publisher='NASA Science',title='Bennu Facts',url=NASA,httpStatus=200,
             facts=['Bennu rộng khoảng nửa cây số và không giữ được khí quyển đáng kể.','Hạt đá bắn ra có thể rơi lại, tạm quay quanh hoặc thoát.']),
        dict(id='osiris',publisher='NASA Science',title='OSIRIS-REx FAQ',url=FAQ,httpStatus=200,
             facts=['Bennu là một khối đá vụn liên kết lỏng lẻo bởi lực hút yếu.']),
    ],
    'routes':[
        {'id':name,'structure':structure,'angle':angle,'demonstration':'Nhảy dưới lực hút yếu và thay đổi hướng bật.',
         'discovery':TAKEAWAY,'emotion':'bất ngờ','ending':'TomHưng muốn bước từ từ sau khi rơi xuống.',
         'rationale':'Tách rơi lại, quay quanh một thời gian và thoát.','scores':dict.fromkeys(('curiosity','clarity','accuracy','visual','difference','reuse'),score)}
        for name,structure,angle,score in [('episode-native','first-person-experience','TomHưng tự theo dõi cú bật',5),
            ('diagram','visual-comparison','Hai quỹ đạo',3),('narrate','mystery-discovery','Bắt đầu bằng hạt đá',2)]
    ],
    'beats':[
        beat('hook',TOPIC+' Tôi vừa bật chân rất nhẹ. Sao cái mốc hạ cánh cứ ở xa thế này?',
             'Bật chân trong trường hấp dẫn yếu tạo chuyển động khác xa trên Trái Đất.', 'Liệu có hạ cánh lại?', 'bennu osiris',
             'Giữ TomHưng, mốc hạ cánh và mặt đá trong khung khi cú bật bắt đầu.',True),
        beat('world','Đây là Bennu. Nó chỉ rộng khoảng nửa cây số. Lực hút yếu đến mức nó không giữ được một bầu khí quyển đáng kể.',
             'Bennu rộng khoảng 0,5 km, lực hút yếu.', 'Bennu lớn bao nhiêu?', 'bennu', 'Nhìn rõ hình dáng và tỉ lệ thay đổi.'),
        beat('return','Trên Trái Đất, bạn trở lại mặt đất rất nhanh. Với cùng một cú bật nhẹ trên Bennu, lực kéo xuống yếu hơn nhiều. Bạn có thể lơ lửng lâu hơn.',
             'Với cú bật đủ nhẹ và có rơi lại, gia tốc nhỏ cho thời gian bay lâu hơn.', 'Vì sao rơi lâu?', 'bennu osiris',
             'Cho TomHưng thử hai môi trường, dấu thời điểm về mặt đất.',True),
        beat('branch','Nhưng nhảy mạnh hơn thì sao? Quỹ đạo còn phụ thuộc hướng và nơi bật. Đủ nhanh theo đường thoát, bạn có thể bay xa mà không rơi trở lại.',
             'Vận tốc, hướng và vị trí ảnh hưởng quỹ đạo. Không khẳng định mọi cú nhảy đều thoát.', 'Có khi nào đi luôn?', 'bennu',
             'Đổi góc và tách đường cong rơi lại khỏi đường thoát. Không ghi vận tốc giả.'),
        beat('evidence','Tàu của NASA từng thấy hạt đá bật ra khỏi Bennu. Có hạt rơi về. Có hạt tạm bay vòng quanh. Một số còn thoát hẳn ra ngoài.',
             'NASA quan sát ba trường hợp đối với các hạt, không phải người nhảy thật.', 'Điều gì được quan sát?', 'bennu',
             'Minh họa ba đường đi rõ ràng, tránh đè chữ lên nhân vật.'),
        beat('ending','Cuối cùng cũng chạm đất! Nếu còn được chọn, lần tới tôi sẽ đi từng bước. Cái mốc hạ cánh đợi tôi lâu quá rồi.',
             'Cú bật nhẹ trong ví dụ quay về bề mặt.', 'Cú nhảy trong ví dụ kết thúc thế nào?', 'bennu',
             'TomHưng đáp gần mốc, đứng vững rồi bước thử. Nhịp kết gọi lại hình mở đầu.',True),
    ],
    'thumbnailArt':{
        **api.EDITORIAL['thumbnailArt'],'lines':['NHẢY TRÊN','TIỂU HÀNH TINH?!'],
        'marks':[[],[{'text':'TIỂU HÀNH TINH','color':'yellow'}]],'sourceIds':['bennu','osiris'],
        'subject':'TomHưng nhấc khỏi mặt đá','phenomenon':'Gia tốc nhỏ trên Bennu','curiosity':'Bạn có đáp lại được không?',
        'visualContrast':'Dáng bay và nền đá','characterIntent':'Đang lơ lửng','camera':'Góc rộng xiên qua mặt đá',
        'foreground':'Mặt đá','backgroundIntent':'Xanh tím không gian','scaleRelationship':'Bennu nhỏ, mốc đáp thấp',
        'metaphor':'Một cú nhảy kéo dài','science':'Kết quả phụ thuộc tốc độ và hướng bật',
        'composition':'low-angle','background':'terrain','layers':[
            api.layer('background','orbit',.52,.48,1.55,color='#8178B0'),api.layer('subject','rock',.57,.59,1.34),
            api.layer('character','floating',.40,.52,1.12),api.layer('foreground','surface',.53,.88,1.48,color='#8A75A0')]
    },
}
