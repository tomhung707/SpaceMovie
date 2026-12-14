"""Shared authored input for the first Phase 20A controlled pair."""

TOPIC = 'Nếu Trái Đất nhỏ bằng một viên bi thì sao?'
NASA = 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/earthfact.html'
GRAVITY = 'https://openstax.org/books/university-physics-volume-1/pages/13-2-gravitation-near-earths-surface'


def beat(name, speech, claim, question, source, objective, acting=False):
    return dict(id=name, speech=speech, claim=claim, question=question, sources=source.split(),
                objective=objective, nativeActing=acting,
                limits='Mô hình hình cầu, giữ khối lượng riêng trung bình, viên bi xét riêng trong không gian.')


def layer(role, subject, x, y, scale, **style):
    return {'role':role, 'pose' if role == 'character' else 'asset':subject,
            'x':x,'y':y,'scale':scale, **style}


TAKEAWAY = 'Ở cùng khối lượng riêng, gia tốc hấp dẫn bề mặt tỉ lệ với bán kính. Một Trái Đất cỡ viên bi hút rất yếu.'
ENDING = 'TomHưng thả hạt bụi nhẹ, nó hầu như đứng yên trong khoảnh khắc quan sát.'
EDITORIAL = {
    'topic':TOPIC, 'hook':['TRÁI ĐẤT NHỎ','BẰNG VIÊN BI?!'], 'terms':['trái đất'], 'mood':'scientific discovery',
    'takeaway':TAKEAWAY, 'misconception':'Thu nhỏ Trái Đất mà vẫn giữ lực hút như cũ.',
    'altTitles':['Trái Đất cỡ viên bi còn hút được gì?', 'Điều gì xảy ra khi Trái Đất lọt vào lòng bàn tay?'],
    'durationExceptionReason':'Câu chuyện hoàn chỉnh ở 39,6 giây. Kéo dài đoạn hạt bụi sẽ làm hỏng nhịp kết.',
    'audience':'Người Việt xem Shorts khoa học trên điện thoại', 'verifiedAt':'2026-12-15', 'legacyHero':'earth',
    'sources':[
        {'id':'earth','publisher':'NASA NSSDC','title':'Earth Fact Sheet','url':NASA,'httpStatus':200,
         'facts':['Bán kính trung bình khoảng 6.371 km. Khối lượng riêng trung bình khoảng 5.513 kg/m³.']},
        {'id':'surface-g','publisher':'OpenStax','title':'Gravitation Near Earth’s Surface','url':GRAVITY,'httpStatus':200,
         'facts':['g = GM/R² tại bề mặt hình cầu. Với cùng khối lượng riêng, M tỉ lệ R³, nên g tỉ lệ R.']},
    ],
    'beats':[
        beat('hook', TOPIC+' Tôi có thể đặt cả hành tinh lên bàn. Nhưng liệu nó còn kéo nổi hạt bụi không?',
             'Một viên bi đường kính hai xăng ti mét là quy mô của mô hình.', 'Viên bi còn hút được bụi không?', 'earth surface-g',
             'TomHưng mở tay bên cạnh địa cầu, máy lùi về viên bi trên bàn rồi hiện hạt bụi.',True),
        beat('measure','Viên bi rộng hai xăng ti mét. Ta thu nhỏ Trái Đất và giữ nguyên khối lượng riêng trung bình. Cứ tưởng tượng mọi lớp đá đều nhỏ đi.',
             'Giữ khối lượng riêng, cho bán kính giảm từ khoảng 6.371 km xuống 1 cm.', 'Đại lượng nào được giữ nguyên?', 'earth',
             'Đường kính Trái Đất chuyển thành đường kính viên bi, thước dừng ở hai xăng ti mét.',True),
        beat('volume','Nếu đường kính giảm một nửa, thể tích chỉ còn một phần tám. Cùng loại vật chất, khối lượng cũng chỉ còn một phần tám.',
             'Cùng khối lượng riêng, khi chiều dài giảm hai lần, khối lượng giảm tám lần.', 'Vì sao mất khối lượng nhanh?', 'surface-g',
             'Tám ô xếp thành một khối rồi thu lại thành một ô cùng thể tích đơn vị.'),
        beat('reveal','Đứng sát tâm hơn thì lực hút đáng lẽ mạnh lên. Nhưng khối lượng mất nhanh hơn. Gộp hai hiệu ứng, lực hút trên bề mặt chỉ còn một nửa.',
             'Trong mô hình giữ khối lượng riêng, giảm bán kính hai lần thì gia tốc bề mặt cũng giảm hai lần.', 'Hai hiệu ứng cộng lại ra sao?', 'surface-g',
             'Thước khoảng cách và cặp mũi tên biểu diễn gia tốc ở hai bề mặt.',True),
        beat('payoff','Với viên bi, lực hút yếu đi hơn sáu trăm triệu lần. Không khí chuyển động còn dễ làm hạt bụi bay đi. Thử đặt nó trong chân không nhé.',
             'Tỉ số bán kính khoảng 637 triệu. Gió là tác nhiễu nên tình huống cuối dùng mô hình cách ly.', 'Lực hút yếu đi bao nhiêu?', 'earth surface-g',
             'Một hạt bụi lớn nhìn qua kính, đồ họa nêu tỉ số hơn sáu trăm triệu lần.',True),
        beat('ending','Tôi thả hạt bụi rồi. Chờ mãi vẫn thấy nó ở gần chỗ cũ. Trái Đất này cần một chút kiên nhẫn đấy!',
             'Trong thời gian ngắn, gia tốc rất nhỏ chỉ làm dịch chuyển một khoảng khó thấy trong mô hình.', 'Vì sao khó thấy bụi dịch chuyển?', 'surface-g',
             ENDING,True),
    ],
    'routes':[
        {'id':name,'structure':structure,'angle':angle,'demonstration':'So sánh kích thước, khối lượng và lực hút.',
         'discovery':TAKEAWAY,'emotion':'ngạc nhiên','ending':ENDING,'rationale':'Một thí nghiệm từ vật quen thuộc.',
         'scores':dict.fromkeys(('curiosity','clarity','accuracy','visual','difference','reuse'),score)}
        for name,structure,angle,score in [('episode-native','first-person-experience','Viên bi Trái Đất trên bàn',5),
            ('diagram','visual-comparison','Hai hình cầu',3),('narrate','mystery-discovery','Bắt đầu từ dữ kiện',2)]
    ],
    'thumbnailArt':{
        'schema':'universal-thumbnail-v1','lines':['TRÁI ĐẤT','CỠ VIÊN BI?!'],'marks':[[],[{'text':'VIÊN BI','color':'yellow'}]],
        'composition':'comparison','background':'laboratory','palette':{'top':'#15223F','bottom':'#384D76','accent':'#84ECE5'},
        'sourceIds':['earth','surface-g'],'subject':'Viên bi hình Trái Đất','phenomenon':'Lực hút khi giảm bán kính',
        'curiosity':'Viên bi còn hút bụi không?','visualContrast':'Địa cầu lớn và mẫu nhỏ','characterIntent':'TomHưng chỉ vào mẫu',
        'camera':'Cận cảnh xiên xuống mặt bàn','foreground':'Viên bi','backgroundIntent':'Màu xanh phòng thí nghiệm',
        'scaleRelationship':'Hai cỡ minh họa','metaphor':'Giữ một hành tinh trong tay','science':'Giữ khối lượng riêng trung bình',
        'layers':[layer('background','orbit',.54,.44,1.72,color='#6388BD'),layer('subject','earth',.64,.43,1.34),
                  layer('support','earth',.39,.66,.43),layer('character','pointing',.25,.76,1.05),
                  layer('foreground','spark',.85,.7,.25,color='#84ECE5')],
    },
}
