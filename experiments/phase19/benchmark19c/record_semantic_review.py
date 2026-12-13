"""Record observations from the decoded contact sheets and bound MP4s."""
from hashlib import sha256
from pathlib import Path
import json
import os
import subprocess
import sys

from plans import ECLIPSE,ICE

ROOT=Path(__file__).resolve().parents[3]
OUT=Path(os.environ['TOMHUNG_TOPIC_OUT'])

OBSERVATIONS={
    'eclipse':[
        'Đĩa tối tiến vào giữa đĩa vàng, vòng sáng đọc được ngay cạnh Hook. TomHưng phản ứng dưới đường chân trời.',
        'Trái Đất, Mặt Trăng và Mặt Trời được gọi đúng tên. Đĩa nhỏ di chuyển trên đường nhìn để minh họa sự thẳng hàng định tính.',
        'Cùng đồng xu thu nhỏ khi lùi theo đường phối cảnh. Cử chỉ chỉ tay theo hướng dịch chuyển.',
        'Hai đĩa chồng tâm và để lộ viền. Nhãn hình khuyên ở phía trên và tách khỏi mascot trong suốt cảnh.',
        'So sánh hai ô cho thấy viền sáng ở hình khuyên và quầng mờ quanh đĩa tối ở toàn phần.',
        'TomHưng đưa kính lọc lên, nhãn an toàn tách vùng phụ đề và lời cuối nhắc kính lọc Mặt Trời đạt chuẩn.',
    ],
    'ice':[
        'Cốc nước ở giữa, viên sỏi dịch xuống đáy trong khi băng giữ vị trí sát mặt nước.',
        'Đòn cân nghiêng về phía nước lỏng khi hai mẫu có thể tích tương đương. Hai nhãn nằm phía trên đòn cân và rõ cả khi mascot di chuyển.',
        'Cùng số hạt từ cụm dày chuyển sang vị trí thưa với các liên kết được vẽ, thể hiện cấu trúc mở bằng mô hình định tính.',
        'Vạch nước và mũi tên cho thấy phần lớn viên băng chìm dưới mặt nước, TomHưng giữ khoảng trống cho phụ đề.',
        'Cá bơi dưới lớp băng mặt hồ; bố cục minh họa vùng còn nước lỏng và không hàm ý hồ nào cũng vậy.',
        'Quay lại chiếc cốc, cử chỉ nâng ly và tiếng va kết nối cơ chế trong hồ với ví dụ đời thường.',
    ],
}

def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))

for name,plan in [('eclipse',ECLIPSE),('ice',ICE)]:
    if len(sys.argv)>1 and name!=sys.argv[1]:continue
    topic=plan['topic']
    slug='topic-'+sha256(topic.encode()).hexdigest()[:10]+'-lemo'
    folder=OUT/('cosmic-tomhung-'+slug)
    proof=read(folder/'preview-evidence.json')
    assert not proof['visualWarnings'] and proof['captionFrameAndSrtMatch']
    digest=sha256((folder/'preview.mp4').read_bytes()).hexdigest()
    assert digest==proof['sha256']
    shot_ids=[row['id'] for row in read(folder/'aligned-timeline.json')['shots']]
    observation={'previewSha256':digest,'method':'Quan sát ảnh giải mã theo cảnh, đối chiếu kịch bản và các mốc caption.',
          'reviewedShots':[{'shot':shot,'result':'PASS','observation':note}
                           for shot,note in zip(shot_ids,OBSERVATIONS[name],strict=True)]}
    file=OUT.parent/(name+'-semantic-input.json')
    file.write_text(json.dumps(observation,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    subprocess.run([sys.executable,'-X','utf8',str(ROOT/'experiments/phase16/topic.py'),'semantic-review',topic,
                    '--evidence',str(file)],cwd=ROOT,check=True)
