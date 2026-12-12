/** Map authored alternatives to the experimental Originality Director interface. */
import fs from 'node:fs/promises';

const stage = {
  "venus": [
    [
      "Một bộ câu hỏi truyền từ kính xuống máy đo và quay lên tầng mây.",
      "Biên giới của điều kiện sống hiện ra bằng áp suất và nhiệt độ đo được.",
      "Bỏ nhịp căng thẳng để nhường chỗ cho dữ kiện thật.",
      "Đọc lại số liệu tại trạm đáp.",
      "Tách được kiến thức vật lý, giới hạn giả định và chứng cứ hạ cánh thực."
    ],
    [
      "Hai thước áp suất và nhiệt độ đặt trên cùng nền đá và so với hai đối tượng quen thuộc.",
      "Đại dương sâu giúp hình dung áp suất; chì giúp đọc thang nhiệt.",
      "Kinh ngạc rồi học qua đối chiếu.",
      "Nhắc lại cả hai thang.",
      "Rõ ngay từ khung đầu, nhưng bớt cảm giác di chuyển qua các lớp khí."
    ],
    [
      "Mở bằng dấu hiệu của một thiết bị hạ cánh và suy ngược trở lên tầng mây.",
      "Thử xác định điều kiện địa phương qua đài phát.",
      "Tò mò, truy vết, tôn trọng thử nghiệm.",
      "Trở về đầu dò và thời gian làm việc.",
      "Chứng cứ thật dẫn chuyện tốt, nhưng cần giải thích nhiều hơn trước khi đáp câu hỏi đứng trên Sao Kim."
    ]
  ],
  "vacuum": [
    [
      "Hai nửa giữ nguyên bộ phát và đầu thu. Chỉ môi trường khí đổi.",
      "Nguồn vẫn rung nhưng không có dao động lan qua chân không.",
      "Mở như dự đoán rồi đối chiếu kết quả; mở rộng đến truyền vô tuyến.",
      "Kết bằng phân biệt sóng cơ và sóng điện từ.",
      "Một phép thử phù hợp với câu hỏi và loại được nhầm giữa vật phát và đường truyền."
    ],
    [
      "Cho người xem thấy hiệu ứng điện ảnh rồi thu nhỏ cảnh vào lớp khí vắng.",
      "Tiếng động điện ảnh cần quy ước sáng tạo, không minh họa đường truyền thật.",
      "Giật mình nhẹ, ngờ vực rồi chỉnh lại giải thích.",
      "Trở lại sự kiện với cặp hình trước/sau.",
      "Mở mạnh, nhưng chuyển hướng chủ đề sang quy ước thu âm."
    ],
    [
      "Theo hành trình từ micrô, qua vệ tinh, đến loa trong mũ.",
      "Thông tin vẫn vượt được khoảng trống dù âm gốc được tạo lại ở cuối.",
      "Tò mò và lần ra các bộ phận.",
      "Chỉ hai đầu có tựa âm.",
      "Phù hợp minh họa radio, nhưng thí nghiệm trực tiếp làm chính xác lý do âm không truyền hơn."
    ]
  ],
  "moonless": [
    [
      "Theo bình minh, bờ biển và một đêm ít ánh trăng.",
      "Một chu kỳ ngày đêm, một lực tạo triều và ánh trăng là ba vấn đề khác nhau.",
      "Đi từ hẫng hụt sang yên tâm rồi đọng lại ở đêm tối.",
      "Kết về nhịp quay và nơi đặt thước đo nước.",
      "Trình tự thời gian giúp tách hiện tượng tức thì và trạng thái biển địa phương."
    ],
    [
      "Hai Trái Đất dưới cùng một Mặt Trời. Chỉ một bên còn Mặt Trăng.",
      "Hai mô hình vẫn tự quay, chỉ một mô hình có cả hai tác nhân gây triều.",
      "Tò mò, theo dõi, xác nhận.",
      "Chốt cùng một giờ trên cả hai mô hình.",
      "Giữ đối chứng rõ, nhưng khó chuyển mượt sang góc người quan sát trên bờ và lúc đêm."
    ],
    [
      "Bắt đầu từ một đêm tối rồi lùi về gần cửa biển và giờ bình minh.",
      "Một dấu hiệu ban đêm không suy ra độ dài của ngày.",
      "Hơi bất an rồi hiểu cơ chế.",
      "Trở lại bầu trời sau khi xác định từng nguồn ảnh hưởng.",
      "Có điểm nhìn khác biệt nhưng khó định mốc thời gian ngay lúc mở."
    ]
  ]
};
export async function authorCard(route) {
  const read = suffix => fs.readFile(new URL('./'+route+'-'+suffix+'.json',import.meta.url),'utf8').then(JSON.parse);
  const [plan,research]=await Promise.all([read('direction'),read('research')]);
  if(!stage[route])throw new Error('Unknown Phase 16 new topic '+route);
  return {
    topic:plan.coreQuestion, question:plan.coreQuestion,
    audience:plan.audienceKnowledge, misconception:plan.commonMisconception,
    takeaway:plan.viewerTakeaway, sources:research.sources.map(source=>({url:source.url,claim:source.factsSupported.join(' ')})),
    alternatives:plan.approaches.map((a,index)=>{
      const [demonstration,discovery,emotion,ending,rationale]=stage[route][index];
      const {distinctness,...scores}=a.scores;
      return {id:a.id,structure:a.structure,angle:a.premise,demonstration,discovery,emotion,ending,rationale,
              scores:{...scores,difference:distinctness}};
    }),
  };
}

