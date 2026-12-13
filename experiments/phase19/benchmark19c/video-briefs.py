"""Research and editorial for the two full-length blind-draw productions."""
ECLIPSE='Vì sao nhật thực có khi tạo ra một vòng lửa?'
ICE='Vì sao đá nổi trên nước?'

def source(id_,publisher,title,url,*facts):
    return {'id':id_,'publisher':publisher,'title':title,'url':url,'httpStatus':200,'facts':list(facts)}

def beat(id_,speech,claim,question,refs,objective,acting,phrases,limits=None):
    return {'id':id_,'speech':speech,'claim':claim,'question':question,'sources':refs,'objective':objective,
            'nativeActing':acting,'displayPhrases':[{'spoken':a,'text':b} for a,b in phrases],
            **({'limits':limits} if limits else {})}

def brief(topic,hook,mood,takeaway,misconception,terms,alts,sources,beats):
    routes=[]
    for i,(name,mode,angle) in enumerate([
        ('scene-film','visual-comparison',beats[2]['objective']),
        ('simple-diagram','mystery-discovery','Đối chiếu hai sơ đồ ở cùng tỉ lệ rồi trở lại câu hỏi.'),
        ('direct-guide','visual-comparison','Giải thích tuần tự bằng một mô hình đơn giản và ví dụ quen thuộc.')
    ]):
        routes.append({'id':name,'structure':mode,'angle':angle,'demonstration':angle,'discovery':takeaway,
                       'emotion':'Bất ngờ, tò mò','ending':beats[-1]['objective'],'rationale':'Minh họa đúng những gì lời đọc mô tả.',
                       'scores':dict.fromkeys(('curiosity','clarity','accuracy','visual','difference','reuse'),5 if i==0 else 3)})
    return {'topic':topic,'hook':hook,'mood':mood,'takeaway':takeaway,'misconception':misconception,
            'terms':terms,'altTitles':alts,'sources':sources,'beats':beats,'routes':routes,'verifiedAt':'2026-12-13',
            'legacyHero':'earth','audience':'Người Việt xem Shorts khoa học trên điện thoại'}

def eclipse():
    return brief(ECLIPSE,['NHẬT THỰC','VÒNG LỬA?!'],'mystery',
      'Nhật thực hình khuyên xảy ra khi Mặt Trăng trông nhỏ hơn đĩa Mặt Trời và che phần giữa, chừa viền sáng.',
      'Vòng lửa là Mặt Trăng bốc cháy.',['nhật thực'],
      ['Chiếc vòng lửa của nhật thực đến từ đâu?','Khi nào nhật thực để lại một vòng sáng?'],
      [source('eclipse','NASA Science','Types of Solar Eclipses','https://science.nasa.gov/eclipses/types/',
              'Nhật thực hình khuyên để lại một viền sáng khi đĩa Mặt Trăng trông nhỏ hơn đĩa Mặt Trời.',
              'Nhật thực toàn phần xảy ra khi Mặt Trăng che toàn bộ đĩa Mặt Trời với người trong vùng bóng toàn phần.'),
       source('safe','NASA Science','Eclipse Viewing Safety','https://science.nasa.gov/eclipses/safety/',
              'Cần kính quan sát Mặt Trời phù hợp khi nhìn trực tiếp nhật thực hình khuyên.')],
      [
       beat('hook',ECLIPSE+' Quanh chiếc đĩa đen vẫn sáng rực, như thể có ai vẽ một vòng lửa giữa trời.',
         'Đĩa tối giữa vòng sáng là Mặt Trăng trước Mặt Trời.','Vòng sáng nằm quanh vật thể nào?',['eclipse'],
         'Từ frame đầu, vòng sáng lớn, nhật thực bắt đầu chạm nhau, TomHưng giơ tay ngạc nhiên.',True,[
          (ECLIPSE,'Nhật thực có vòng lửa vì sao?'),
          ('Quanh chiếc đĩa đen vẫn sáng rực,','Quanh đĩa đen vẫn sáng rực,'),('như thể có ai vẽ một vòng lửa giữa trời.','như một vòng lửa giữa trời.')]),
       beat('align','Trong nhật thực, Mặt Trăng đi qua trước Mặt Trời. Cái quyết định ta có thấy vòng sáng là hai vật trông lớn tới đâu trên bầu trời.',
         'Nhật thực phụ thuộc vào vị trí và độ lớn biểu kiến.','Vật nào đi qua trước Mặt Trời?',['eclipse'],
         'Sơ đồ hai đĩa dịch chậm vào một đường nhìn, không theo tỉ lệ khoảng cách thật.',False,[
          ('Trong nhật thực, Mặt Trăng đi qua trước Mặt Trời.','Mặt Trăng đi qua trước Mặt Trời.'),
          ('Cái quyết định ta có thấy vòng sáng','Vòng sáng phụ thuộc vào'),
          ('là hai vật trông lớn tới đâu trên bầu trời.','hai đĩa trông lớn đến đâu.')]),
       beat('coin','Thử đưa một đồng xu ra xa mắt. Nó trông nhỏ đi dù chẳng hề co lại. Mặt Trăng cũng trông nhỏ hơn khi nó ở xa Trái Đất.',
         'Độ lớn biểu kiến giảm khi khoảng cách tăng.','Đồng xu có thay đổi đường kính thật không?',['eclipse'],
         'TomHưng cầm hai hình chiếu của cùng một đồng xu trên thước phối cảnh.',True,[
          ('Thử đưa một đồng xu ra xa mắt.','Đưa một đồng xu ra xa mắt.'),
          ('Nó trông nhỏ đi dù chẳng hề co lại.','Nó trông nhỏ đi dù không co lại.'),
          ('Mặt Trăng cũng trông nhỏ hơn','Trăng trông nhỏ hơn'),
          ('khi nó ở xa Trái Đất.','khi ở xa Trái Đất.')]),
       beat('annular','Khi hai đĩa gần thẳng hàng, Mặt Trăng che phần giữa. Viền Mặt Trời vẫn lộ ra xung quanh. Đó chính là nhật thực hình khuyên.',
         'Vòng sáng là phần rìa đĩa Mặt Trời chưa bị che.','Vì sao vẫn lộ ra viền sáng?',['eclipse'],
         'Cận hai đĩa chồng lên nhau. TomHưng chỉ vào viền sáng bên ngoài.',True,[
          ('Khi hai đĩa gần thẳng hàng,','Hai đĩa gần thẳng hàng,'),
          ('Mặt Trăng che phần giữa.','Trăng che phần giữa.'),
          ('Viền Mặt Trời vẫn lộ ra xung quanh.','Viền Mặt Trời vẫn lộ ra.'),
          ('Đó chính là nhật thực hình khuyên.','Đó là nhật thực hình khuyên.')]),
       beat('compare','Còn khi đĩa Mặt Trăng trông đủ lớn để che kín Mặt Trời, người đứng đúng vùng bóng mới thấy nhật thực toàn phần. Khác biệt nằm ở chỗ ấy.',
         'Nhật thực toàn phần chỉ nhìn thấy từ vùng bóng thích hợp.','Hình khuyên khác toàn phần ở điểm nào?',['eclipse'],
         'So sánh hai trường hợp theo chiều dọc. Quai âm che khuất đĩa tách bạch.',False,[
          ('Còn khi đĩa Mặt Trăng trông đủ lớn để che kín Mặt Trời,','Trăng che kín Mặt Trời,'),
          ('người đứng đúng vùng bóng mới thấy nhật thực toàn phần.','Vùng bóng thấy nhật thực toàn phần.'),
          ('Khác biệt nằm ở chỗ ấy.','Khác biệt nằm ở chỗ ấy.')]),
       beat('ending','Vậy là vòng lửa đến từ chính viền Mặt Trời. Nếu gặp nhật thực hình khuyên, đừng nhìn trực tiếp bằng mắt thường. Hãy dùng kính quan sát Mặt Trời đạt chuẩn.',
         'Dùng kính quan sát phù hợp khi quan sát trực tiếp nhật thực hình khuyên.','Quan sát trực tiếp cần dụng cụ gì?',['safe','eclipse'],
         'TomHưng trượt một tấm kính tối trước hình chiếu và giơ hai tay, vòng sáng còn lại phía trên.',True,[
          ('Vậy là vòng lửa đến từ chính viền Mặt Trời.','Vòng lửa là viền Mặt Trời.'),
          ('Nếu gặp nhật thực hình khuyên,','Gặp nhật thực hình khuyên,'),
          ('đừng nhìn trực tiếp bằng mắt thường.','Đừng nhìn bằng mắt thường.'),
          ('Hãy dùng kính quan sát Mặt Trời đạt chuẩn.','Dùng kính lọc Mặt Trời đạt chuẩn.')])
      ])

def ice():
    return brief(ICE,['VÌ SAO','BĂNG NỔI?!'],'scientific discovery',
      'Băng có cấu trúc mở, cùng một khối lượng chiếm nhiều chỗ hơn nên băng có khối lượng riêng thấp hơn nước lỏng.',
      'Viên băng nổi vì nước lạnh tự đẩy nó lên mạnh hơn mọi vật khác.',['nổi'],
      ['Viên đá lạnh nổi bằng cách nào?','Vì sao băng nổi, còn sỏi chìm?'],
      [source('density','USGS Water Science School','Water Density','https://www.usgs.gov/water-science-school/science/water-density',
              'Băng có khối lượng riêng thấp hơn nước lỏng khoảng chín phần trăm và nổi.'),
       source('molecule','Purdue University','Properties of Liquids','https://chemed.chem.purdue.edu/genchem/topicreview/bp/ch14/property.php',
              'Liên kết hiđrô duy trì một cấu trúc mở trong băng.'),
       source('lake','University of Idaho','What happens beneath the ice?','https://iwrri.uidaho.edu/what-happens-beneath-the-ice/',
              'Lớp băng mặt hồ làm chậm sự mất nhiệt của nước phía dưới.')],
      [
       beat('hook',ICE+' Thả một viên đá lạnh vào cốc. Nó nổi ở mặt nước, còn viên sỏi cạnh bên chìm thẳng xuống đáy.',
         'Viên băng nổi còn sỏi trong ví dụ chìm.','Vật nào nổi?',['density'],
         'Một cốc lớn, viên băng bob ở vạch nước và sỏi xuyên qua bọt. TomHưng bất ngờ.',True,[
          (ICE,ICE),('Thả một viên đá lạnh vào cốc.','Thả viên đá lạnh vào cốc.'),
          ('Nó nổi ở mặt nước,','Nó nổi ở mặt nước,'),('còn viên sỏi cạnh bên chìm thẳng xuống đáy.','còn viên sỏi chìm xuống đáy.')]),
       beat('compare','Mấu chốt là nhìn cùng một thể tích. Một miếng băng nhẹ hơn chỗ nước lỏng có cùng kích thước. Nói cách khác, băng có khối lượng riêng thấp hơn.',
         'Cùng thể tích, băng có khối lượng thấp hơn nước lỏng.','So sánh khối lượng ở điều kiện nào?',['density'],
         'Cân hai hộp bằng nhau, kim cân nghiêng về nước. TomHưng đẩy nhẹ phía băng.',True,[
          ('Mấu chốt là nhìn cùng một thể tích.','Hãy xét cùng một thể tích.'),
          ('Một miếng băng nhẹ hơn','Băng nhẹ hơn'),
          ('chỗ nước lỏng có cùng kích thước.','nước lỏng cùng thể tích.'),
          ('Nói cách khác, băng có khối lượng riêng thấp hơn.','Băng có khối lượng riêng thấp hơn.')]),
       beat('lattice','Điều lạ là băng vẫn làm từ những phân tử nước ấy. Khi đóng băng, chúng xếp thành mạng có nhiều khoảng trống hơn, như đổi cách xếp đồ trong hộp.',
         'Cấu trúc phân tử trong băng có nhiều khoảng trống hơn.','Điều gì đổi khi nước đóng băng?',['molecule'],
         'Zoom vào cùng số hạt. Chúng chuyển từ cụm xáo động sang mạng mở.',False,[
          ('Điều lạ là băng vẫn làm từ những phân tử nước ấy.','Băng vẫn từ những phân tử nước ấy.'),
          ('Khi đóng băng, chúng xếp thành mạng có nhiều khoảng trống hơn,','Đóng băng, các hạt xếp thưa hơn.'),
          ('như đổi cách xếp đồ trong hộp.','Như khi xếp đồ vào hộp.')]),
       beat('float','Cùng lượng nước đó, khi đông thành băng lại chiếm nhiều chỗ hơn. Khi thả vào cốc, viên băng nổi với phần lớn nằm dưới mặt nước.',
         'Băng nổi với phần lớn thể tích chìm trong nước ngọt.','Phần lớn viên băng ở đâu?',['density'],
         'Máy nhìn ngang qua vạch mặt nước, phần lớn viên băng dưới vạch, mascot chỉ lên sát mép.',True,[
          ('Cùng lượng nước đó,','Cùng lượng nước,'),
          ('khi đông thành băng lại chiếm nhiều chỗ hơn.','khi đông lại chiếm nhiều chỗ hơn.'),
          ('Khi thả vào cốc,','Thả vào cốc,'),
          ('viên băng nổi với phần lớn nằm dưới mặt nước.','phần lớn viên băng ở dưới mặt nước.')]),
       beat('lake','Và chuyện này còn giúp nhiều hồ qua mùa đông. Băng nằm trên mặt, làm nước ở dưới mất nhiệt chậm hơn. Cá vẫn có thể bơi trong phần chưa đóng băng.',
         'Băng mặt hồ làm chậm mất nhiệt. Nhiều hồ còn nước lỏng ở bên dưới.','Vì sao còn nước lỏng dưới băng?',['lake'],
         'Match từ vạch cốc sang mặt hồ. Bên dưới lớp băng là các con cá bơi.',False,[
          ('Và chuyện này còn giúp nhiều hồ qua mùa đông.','Chuyện này giúp hồ qua mùa đông.'),
          ('Băng nằm trên mặt, làm nước ở dưới mất nhiệt chậm hơn.','Băng trên mặt giúp nước mất nhiệt chậm hơn.'),
          ('Cá vẫn có thể bơi trong phần chưa đóng băng.','Cá vẫn bơi được dưới lớp băng.')]),
       beat('ending','Lần tới nghe tiếng đá lanh canh trong ly, bạn đang nghe một viên băng nổi của riêng mình. Cùng một mẹo của nước, từ cốc nhỏ đến cả mặt hồ.',
         'Viên băng và lớp băng mặt hồ đều liên quan đến khối lượng riêng thấp hơn nước lỏng.','Tại sao băng nổi ở cả hai nơi?',['density','lake'],
         'Trở về chiếc cốc. TomHưng nâng ly và phần băng nổi va nhẹ vào thành.',True,[
          ('Lần tới nghe tiếng đá lanh canh trong ly,','Nghe đá lanh canh trong ly,'),
          ('bạn đang nghe một viên băng nổi của riêng mình.','đó là viên băng đang nổi.'),
          ('Cùng một mẹo của nước,','Cùng một cơ chế,'),
          ('từ cốc nhỏ đến cả mặt hồ.','từ cốc nhỏ đến mặt hồ.')])
      ])
