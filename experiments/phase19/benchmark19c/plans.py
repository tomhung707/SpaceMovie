"""Art plans authored after the blind draw; these data never dispatch inside the renderer."""
import json
from pathlib import Path

ROOT=Path(__file__).resolve().parent

def layer(role,asset,x,y,scale,**fields):
    return {'role':role,'pose' if role=='character' else 'asset':asset,'x':x,'y':y,'scale':scale,**fields}

def plan(id_,domain,topic,headline,emphasis,composition,background,palette,story,layers,source):
    keys=('subject','phenomenon','curiosity','visualContrast','characterIntent','camera','foreground',
          'backgroundIntent','scaleRelationship','metaphor','science')
    marks=[[{'text':text,'color':color} for text,color in emphasis if text in line] for line in headline]
    return {'id':id_,'domain':domain,'topic':topic,'schema':'universal-thumbnail-v1','lines':headline,
            'marks':marks,'composition':composition,'background':background,
            'palette':dict(zip(('top','bottom','accent'),palette,strict=True)),
            **dict(zip(keys,story,strict=True)),'layers':layers,'sourceIds':[source[0]],
            'sources':[{'id':source[0],'publisher':source[1],'url':source[2]}]}

ECLIPSE=plan('01-astronomy','astronomy','Vì sao nhật thực có khi tạo ra một vòng lửa?',
    ['NHẬT THỰC NÀO','CÓ VÒNG LỬA?'],[('VÒNG LỬA','yellow')],'close-up','space',
    ['#442542','#592940','#FF9C52'],
    ['Đĩa Mặt Trời và đĩa Mặt Trăng','Che khuất phần giữa đĩa sáng','Viền sáng vẫn còn quanh bóng đen?',
     'Một vòng màu cam rực bao lấy đĩa đen','TomHưng chỉ lên từ dưới vùng tối','Nhìn ngược lên bầu trời qua bóng râm',
     'Nhân vật và một mảnh cảnh quan thấp','Nền chạng vạng tím đậm','Vòng chiếm phần lớn tầng trời, nhân vật ở dưới',
     'Vòng lửa là viền đĩa Mặt Trời','Chiếc vòng do phần quang cầu còn lộ. Vị trí và kích cỡ biểu diễn theo góc nhìn.'],
    [layer('background','surface',.49,.91,1.94,color='#723750'),
     layer('subject','annular-solar-disc',.49,.33,1.72),
     layer('support','spark',.18,.63,.30,color='#FFD078',opacity=.65),
     layer('character','pointing',.68,.74,1.13,rotation=-7,flip=True,aspects={'1:1':{'x':.68,'y':.76,'scale':1.38}}),
     layer('foreground','rock',.06,.97,.57,color='#392B45',rotation=12)],
    ('eclipse','NASA Science','https://science.nasa.gov/eclipses/types/'))

ICE=plan('02-everyday-physics','everyday-physics','Vì sao đá nổi trên nước?',
    ['VÌ SAO','BĂNG NỔI?!'],[('BĂNG NỔI','cyan')],'depth-stack','laboratory',
    ['#172649','#174664','#81EDFA'],
    ['Cốc nước, viên băng và viên sỏi','Khối lượng riêng của băng thấp hơn nước lỏng','Băng ở mặt mà sỏi lại dưới đáy',
     'Khối băng sáng ở trên vạch nước, sỏi tối ở dưới','TomHưng đưa tay sát vạch nước','Nhìn ngang, hơi thấp hơn vành cốc',
     'TomHưng và cạnh bàn có vệt sáng','Nền thí nghiệm xanh sâu','Cốc lớn, viên băng nhỏ hơn nhiều',
     'Cốc như mặt cắt của một cái hồ nhỏ','Vạch mặt nước phân biệt phần nổi và phần chìm. Sỏi chỉ là đối chứng minh họa.'],
    [layer('background','grid',.83,.62,1.5,color='#66B9DE',opacity=.5),
     layer('subject','water-tumbler',.61,.48,1.79),
     layer('support','faceted-ice-cube',.65,.421,.68,rotation=13),
     layer('support','rock',.65,.64,.27,color='#7F7785',rotation=13),
     layer('character','curious',.26,.67,1.11,rotation=-10),
     layer('foreground','ripple',.64,.86,1.09,color='#5499C0',opacity=.42)],
    ('density','USGS','https://www.usgs.gov/water-science-school/science/water-density'))

OCEAN=plan('03-ocean','ocean','Vì sao biển phát sáng vào ban đêm?',
    ['SÓNG BIỂN','PHÁT SÁNG?!'],[('PHÁT SÁNG','cyan')],'low-angle','abyss',['#081D3C','#203D73','#66FFEE'],
    ['Ngọn sóng xanh phát quang','Sinh vật nhỏ phát sáng khi bị khuấy động','Ai bật đèn trong sóng?',
     'Xanh sáng dọc mào sóng đối lập chân nước tối','TomHưng giật mình lùi khỏi mép nước','Máy thấp sát mặt nước',
     'Vài đốm lóe và chân nước','Biển đêm sâu','Sóng cao hơn TomHưng','Mào sóng như một nét điện',
     'Đốm xanh minh họa sinh vật phát quang cục bộ khi mặt nước xao động.'],
    [layer('subject','noctiluca-wave',.59,.44,1.78,rotation=-7),
     layer('support','ripple',.63,.72,1.5,color='#43CFEC',opacity=.68),
     layer('character','shocked',.32,.72,1.20,rotation=-6),
     layer('foreground','spark',.87,.88,.3,color='#9EFFFF'),
     layer('foreground','spark',.55,.92,.18,color='#A4FFF1')],
    ('glow','NOAA Ocean Exploration','https://oceanexplorer.noaa.gov/ocean-fact/bioluminescence/'))

OCTOPUS=plan('04-animals','animals','Vì sao bạch tuộc có máu xanh?',
    ['BẠCH TUỘC','MÁU XANH?!'],[('MÁU XANH','cyan')],'asymmetric','abyss',['#222246','#56365B','#6FE3DF'],
    ['Bạch tuộc và giọt minh họa','Hemocyanin chứa đồng vận chuyển oxy','Tại sao màu máu khác chúng ta?',
     'Thân hồng tím và giọt xanh bão hòa','TomHưng dùng kính phóng đại cạnh giọt','Cận cảnh sát rạn',
     'Đá rạn thấp','Tầng nước tím sẫm','Giọt lớn theo quy ước đồ họa',
     'Giọt tách riêng như ô phóng to','Hemocyanin chứa đồng có màu xanh khi gắn với oxy. Giọt phóng đại là minh họa, không phải động vật đang chảy máu.'],
    [layer('background','rock',.91,.87,1.75,color='#765283'),
     layer('subject','reef-octopus',.57,.40,1.57,rotation=-11),
     layer('support','droplet',.75,.68,.53,color='#4EDCF9'),
     layer('support','ripple',.76,.77,.66,color='#63B1E2',opacity=.45),
     layer('character','curious',.29,.73,1.12,rotation=-8),
     layer('foreground','rock',.09,.99,.76,color='#593A75')],
    ('copper','Smithsonian Ocean','https://ocean.si.edu/ocean-life/invertebrates/octopuses-squids-and-relatives'))

FINGERS=plan('05-human-body','human-body','Vì sao ngón tay nhăn khi ngâm nước?',
    ['NGÓN TAY','NHĂN VÌ NƯỚC?!'],[('NHĂN','yellow')],'view-through','laboratory',['#48234C','#234C68','#8FE7F6'],
    ['Bàn tay ướt và nếp nhăn đầu ngón','Co mạch liên quan đến phản ứng thần kinh giao cảm','Vì sao đầu ngón đổi hình?',
     'Da ấm với các rãnh sẫm, nước xanh làm đối chứng','TomHưng đưa tay lên kiểm tra','Ảnh cận lòng bàn tay từ phía trước',
     'Hạt nước và một vòng nước nhỏ','Ánh hồng phía sau, nền phòng tắm xanh','Tay được phóng to để xem vân',
     'Bàn tay như một bề mặt có nếp gấp','Co mạch và thần kinh giao cảm góp phần tạo nhăn; hình không đưa ra lời khuyên y khoa.'],
    [layer('background','droplet',.74,.54,1.62,color='#39739C',opacity=.49),
     layer('subject','wrinkled-hand',.57,.41,1.55,rotation=13),
     layer('support','droplet',.83,.64,.37,color='#65D6F7'),
     layer('support','ripple',.47,.75,1.1,color='#6DDDFA',opacity=.55),
     layer('character','holding-head',.25,.74,1.12,rotation=-10),
     layer('foreground','droplet',.93,.87,.21,color='#A2FAFF')],
    ('wrinkles','Clinical Autonomic Research / PubMed','https://pubmed.ncbi.nlm.nih.gov/12635117/'))

HALO=plan('06-natural-phenomena','natural-phenomena','Vì sao có quầng sáng quanh Mặt Trăng?',
    ['VÒNG SÁNG','QUANH TRĂNG?!'],[('VÒNG SÁNG','cyan')],'comparison','sky',['#1D214E','#514C7D','#C4DCFF'],
    ['Mặt Trăng và quầng tinh thể','Ánh sáng đổi hướng qua tinh thể băng trong không khí','Vòng này ở bầu khí quyển hay quanh Mặt Trăng?',
     'Mặt Trăng gọn nằm giữa vòng mờ rộng','TomHưng đưa kính ngước nhìn quầng','Nhìn từ đường chân trời lên',
     'Sườn đồi và một biểu tượng tinh thể','Trời tối hơi mây','Quầng có bán kính lớn hơn đĩa trăng rõ rệt',
     'Tinh thể như các lăng kính nhỏ','Đây là quầng băng khí quyển, không phải vòng vật chất của Mặt Trăng.'],
    [layer('background','cloud',.15,.41,1.22,color='#7786AA',opacity=.39),
     layer('subject','ice-halo-ring',.56,.36,1.62),
     layer('support','moon',.56,.36,.46),
     layer('support','spark',.81,.62,.29,color='#BCEBFF',opacity=.83),
     layer('character','looking-through-telescope',.37,.73,1.15,rotation=-9),
     layer('foreground','surface',.19,.99,1.38,color='#322E6A')],
    ('halo','NOAA National Weather Service','https://www.weather.gov/owlie/weird-weather'))

CHARGE=plan('07-technology','technology','Vì sao sạc không dây truyền được điện?',
    ['SẠC KHÔNG DÂY','ĐIỆN ĐI QUA ĐÂU?'],[('ĐIỆN','yellow')],'cause-and-effect','laboratory',['#211C42','#3B445D','#81F4A9'],
    ['Điện thoại và đế sạc có hai cuộn dây','Từ trường biến thiên gây cảm ứng','Điện được chuyển qua khe giữa hai thiết bị ra sao?',
     'Cuộn đồng ấm, các đường trường xanh và màn hình sáng','TomHưng chỉ vào khe thấp giữa hai cuộn','Góc nhìn nghiêng vào tầng cắt lớp',
     'Một cạnh bàn thấp','Nền phòng kỹ thuật ít chi tiết','Tăng khoảng cách giữa lớp theo quy ước đồ họa',
     'Đường trường như cầu nối','Dòng xoay chiều ở đế tạo trường biến thiên. Hình vẽ phóng đại khe, hai cuộn thực tế ở gần nhau.'],
    [layer('background','grid',.60,.49,1.74,color='#7588D5',opacity=.67),
     layer('subject','qi-phone-and-pad',.55,.44,1.72,rotation=-5),
     layer('support','spark',.82,.59,.27,color='#B7FFD6'),
     layer('character','pointing',.28,.73,1.19,rotation=-7),
     layer('foreground','ripple',.65,.88,1.32,color='#74BAD3',opacity=.43)],
    ('qi','Wireless Power Consortium','https://www.wirelesspowerconsortium.com/knowledge-base/magnetic-induction/principle-of-inductive-power/'))

SINK=plan('08-hypothetical','hypothetical','Nếu băng chìm thay vì nổi thì sao?',
    ['NẾU BĂNG','CHÌM XUỐNG?!'],[('CHÌM','cyan')],'cross-section','terrain',['#332D66','#243B63','#A7DDF5'],
    ['Mặt cắt hồ và các khối băng','Giả định băng đặc hơn nước lỏng','Hồ có thể khác thế nào nếu mất lớp băng trên mặt?',
     'Mặt hồ không có lớp băng và nhiều khối sáng dưới vạch','TomHưng chỉ vào vùng khối băng phía dưới','Nhìn xuống và nghiêng để thấy các tầng',
     'Rìa đá trước khung','Hồ mùa đông và không khí tím lạnh','Khối băng phóng đại để cần thấy vị trí',
     'Một lát cắt cho thí nghiệm tưởng tượng','Đây là giả định thay đổi khối lượng riêng. Mức đóng băng tùy độ sâu, nhiệt độ và trao đổi nhiệt.'],
    [layer('subject','winter-lake-cutaway',.52,.42,2.0),
     layer('support','faceted-ice-cube',.42,.493,.37,rotation=-14),
     layer('support','faceted-ice-cube',.62,.50,.32,rotation=32),
     layer('support','faceted-ice-cube',.54,.58,.24,rotation=15),
     layer('support','ripple',.51,.65,.99,color='#73CFE8',opacity=.56),
     layer('character','confused',.77,.745,1.10,rotation=-12),
     layer('foreground','rock',.09,.96,.61,color='#404C7D')],
    ('lake','University of Idaho','https://iwrri.uidaho.edu/what-happens-beneath-the-ice/'))

PLANS=[ECLIPSE,ICE,OCEAN,OCTOPUS,FINGERS,HALO,CHARGE,SINK]

def save_plans(out,plans):
    out.write_text(json.dumps(plans,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
