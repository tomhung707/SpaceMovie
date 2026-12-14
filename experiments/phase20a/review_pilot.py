"""Bind observed picture and science review to the two decoded pilot MP4s."""

import argparse
import os
from pathlib import Path
import sys
from types import SimpleNamespace

from editorial import TOPIC

ROOT = Path(__file__).resolve().parents[2]

OBSERVATIONS = (
    'Trái Đất lớn xuất hiện ngay cạnh TomHưng. Cụm chữ Hook đọc được khi tắt tiếng. Hình thu về mẫu trên bàn, lời kể hỏi về hạt bụi.',
    'Thước và mốc 2 cm nằm cùng viên bi. Nhãn cùng khối lượng riêng ghi rõ điều kiện của phép so sánh.',
    'Khối tám đơn vị được so với một đơn vị dưới cùng góc chiếu. Các khối phía sau bị che một phần, nhãn 8 phần và 1 phần giữ rõ ý chính.',
    'Hai hình cầu có bán kính trực quan khác nhau, mũi tên biểu diễn mức hút giảm. Nhãn một nửa tách khỏi vùng động tác của TomHưng.',
    'Kính cho thấy hạt bụi cạnh Trái Đất nhỏ. Mốc hơn 600 triệu lần khớp tỉ số bán kính 6.371 km và 1 cm trong mô hình cùng mật độ.',
    'TomHưng đổi sang chờ cạnh buồng chân không, với biến thiên vị trí hạt bụi rất nhỏ. Cảnh kết nhắc lại câu hỏi mở đầu.',
)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('side',choices=('A','B'))
    parser.add_argument('--resources',type=Path,required=True)
    args = parser.parse_args()
    case = ROOT/'.cache/phase20a-pilot/controlled'/args.side
    cache = case/'topic-cache'
    os.environ.update(TOMHUNG_RESOURCE_ROOT=str(args.resources.resolve()),TOMHUNG_TOPIC_CACHE=str(cache),
                      TOMHUNG_TOPIC_OUT=str(case/'deliveries'),TOMHUNG_MIX_STORAGE=str(case/'mix-storage'),
                      TOMHUNG_SCORE_ROOT=str(args.resources.resolve()/'.cache/tomhung-production/music'))
    sys.path.insert(0,str(ROOT/'experiments/phase16'))
    from paths import read, save, sha
    from topic import process, topic_id

    slug = topic_id(TOPIC)+'-lemo'
    folder = case/'deliveries'/('cosmic-tomhung-'+slug)
    proof = read(folder/'preview-evidence.json')
    video_hash = sha(folder/'preview.mp4')
    if proof['sha256'] != video_hash or proof['visualWarnings'] or proof['caption']['status']=='FAIL':
        raise ValueError('Visual review needs the same clean decoded preview')
    timeline = read(folder/'aligned-timeline.json')
    record = case/'manual-review.json'
    save(record,{'previewSha256':video_hash,'method':'Đối chiếu ảnh từ MP4 đã giải mã với lời đọc, nguồn chung và trace Native.',
                 'reviewedShots':[dict(shot=s['id'],observation=o,result='PASS_WITH_WARNINGS' if index==2 else 'PASS')
                                  for index,(s,o) in enumerate(zip(timeline['shots'],OBSERVATIONS,strict=True))]})
    process(TOPIC,SimpleNamespace(stage='semantic-review',visual_backend='lemo-native',evidence=record))
    try:
        process(TOPIC,SimpleNamespace(stage='master-preflight',visual_backend='lemo-native'))
    except ValueError as error:
        if str(error) != 'HUMAN_REVIEW_PENDING':
            raise
        print(args.side,'HUMAN_REVIEW_PENDING',video_hash)
    else:
        raise ValueError('Unapproved benchmark unexpectedly passed master preflight')


if __name__ == '__main__':
    main()
