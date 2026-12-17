"""Produce Vietnamese review notes from the actual Phase 22 receipts."""
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'out/phase22-review'


def read(path):
    raw = path.read_bytes()
    return raw.decode('utf-16' if raw.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig').replace('\r\n', '\n')


def note(name, title, paragraphs):
    (OUT / name).write_text('# ' + title + '\n\n' + '\n\n'.join(paragraphs) + '\n', encoding='utf-8')


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    smoke = json.loads(read(OUT / 'USAGE_BREAKDOWN-smoke.json'))
    routed = json.loads(read(ROOT / 'out/phase22-routing-canary/model-routing-report.json'))
    usage = {
        'frameworkValidation': smoke,
        'productionRouting': routed['usageByRequestedModel'],
        'productionRoutingSeconds': routed['routingWallSeconds'],
        'productionPreviewSha256': routed['previewSha256'],
        'coordinatorSession': {'model': 'gpt-6.1-sol', 'usage': 'NOT_AVAILABLE'},
        'collaborationWorkers': [
            {'task': 'routing-implementation', 'requestedModel': 'gpt-6.2-sol', 'effort': 'high', 'usage': 'NOT_AVAILABLE'},
            {'task': 'creative-production', 'requestedModel': 'gpt-6.1-terra', 'effort': 'medium', 'usage': 'NOT_AVAILABLE'},
            {'task': 'capability-audit', 'requestedModel': 'gpt-6-luna', 'effort': 'medium', 'usage': 'NOT_AVAILABLE'}],
        'quotaConsumption': 'NOT_AVAILABLE',
        'limits': 'Measured CLI attempts only. Missing coordinator and collaboration usage prevents a full episode total. Framework validation is separate from production. No token-to-quota conversion.',
        'reasoningIncludedInOutput': True,
    }
    (OUT / 'USAGE_BREAKDOWN.json').write_text(json.dumps(usage, ensure_ascii=False, indent=2), encoding='utf-8')
    (OUT / 'MODEL_ROUTING_REPORT.json').write_text(json.dumps(routed, ensure_ascii=False, indent=2), encoding='utf-8')
    (OUT / 'MODEL_ROUTING_POLICY.md').write_bytes((ROOT / 'docs/MODEL_ROUTING_POLICY.md').read_bytes())
    log = read(ROOT / '.cache/phase22-regression-final.log')
    result = {key: int(value) for key, value in re.findall(r'^# (tests|pass|fail|skipped) (\d+)$', log, re.M)}
    if result.get('tests') != 312 or result.get('fail') != 0:
        raise ValueError('Full regression evidence is incomplete or failed')
    tests = {'nodeRegression': result, 'typescriptAndTestsNormalizedMatch': 256,
             'typecheck': 'PASS', 'explorerBuild': 'PASS', 'explorerWarning': 'Large minified chunks',
             'productionPython': {'passed': 21},
             'routingPython': {'passed': 16, 'command': 'python -X utf8 tests/test_model_routing.py'},
             'earlierAttempts': 'Two overlapping fixture executions failed. Repeated serially without changing thresholds.',
             'skipReasons': [line for line in log.splitlines() if '# SKIP' in line]}
    (OUT / 'REGRESSION_EVIDENCE.json').write_text(json.dumps(tests, ensure_ascii=False, indent=2), encoding='utf-8')
    note('QUALITY_REPORT.md', 'Chất lượng production canary', [
        'Một preview mới giải thích vì sao bầu trời vũ trụ tối. Kịch bản dựa trên tuổi hữu hạn của vũ trụ, khoảng thời gian ánh sáng truyền tới người quan sát và sự dịch đỏ.',
        'Lemo Native, Xuân Vĩnh Voice C, Typography 2.0, Thumbnail Director và các gate production v3.2 tiếp tục áp dụng. Báo cáo QA của preview được đóng gói cùng SHA-256.',
        'Cảnh báo căn giọng và nghe duyệt được giữ trong QA. Trạng thái video là HUMAN_REVIEW_PENDING.'])
    with (OUT / 'QUALITY_REPORT.md').open('a', encoding='utf-8') as stream:
        stream.write('\nVisual review ghi hình còn đơn giản, bố cục nhiều khoảng trống và kết thiên về giải thích. Canary chưa chứng minh routing cho camera phức tạp hoặc hình học mới. Các cảnh mẫu kiểm tra được ánh sáng truyền và bước sóng đổi, còn chất lượng điện ảnh cần người dùng xem preview.\n')
    note('ESCALATION_REPORT.md', 'Phân bổ và tăng cấp model', [
        'Công việc phát triển routing dùng Sol High, phần viết và dựng canary dùng Terra Medium, audit CLI dùng Luna Medium. Đây là các nhiệm vụ có context riêng và độ sâu một worker.',
        'Các lượt smoke chỉ kiểm tra khả năng gọi CLI và đọc usage. Không cộng chi phí phát triển framework vào chi phí sản xuất video.',
        'Báo cáo model-routing-report.json ghi riêng retry, escalation và lý do của từng nhiệm vụ production. Lỗi môi trường, transport và quota giữ khả năng resume.'])
    note('RELEASE_RECOMMENDATION.md', 'Khuyến nghị sau kiểm chứng', [
        'Giữ routing ở chế độ thử nghiệm tùy chọn trên experiment/phase22-model-routing. Workflow mặc định vẫn dùng Production v3.2.',
        'Chưa đủ bằng chứng để kết luận tiết kiệm usage hoặc quota. Smoke đo được input lớn so với output. JSONL không xác nhận model/effort áp dụng ở backend, vì vậy báo cáo ghi requested và reported riêng.',
        'Token coordinator của phiên hiện tại và các worker collaboration chưa có telemetry quy riêng. Các mục thiếu bằng chứng mang NOT_AVAILABLE. Không quy đổi token thành phần trăm quota.',
        'Lượt production có bằng chứng CLI được đo mới bao gồm metadata Luna. Phần viết và dựng cảnh do worker Terra thực hiện trong phiên collaboration. Router hiện xuất đề xuất JSON để coordinator kiểm chứng và áp dụng, chưa điều khiển tự động toàn bộ quy trình dựng cảnh qua CLI. Hai worker dừng vì hết credits sau khi preview đã render, phần bàn giao được coordinator hoàn tất từ checkpoint.',
        'MODEL_ROUTING_READY_FOR_REVIEW thể hiện mức sẵn sàng xem xét nhánh thử nghiệm. Quyết định chuyển mặc định production cần dựa trên bằng chứng của lần chạy thực tế.'])


if __name__ == '__main__':
    main()
