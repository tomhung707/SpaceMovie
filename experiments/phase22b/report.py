"""Record release scope and available verification without estimating usage."""
import argparse
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'out/phase22b-review'


def read_log(name):
    raw = (ROOT / '.cache' / name).read_bytes()
    codec = 'utf-16' if raw.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig'
    return raw.decode(codec).replace('\r\n', '\n')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--delivery', type=Path, required=True)
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    log = read_log('phase22b-regression.log')
    regression = {key: int(value) for key, value in re.findall(r'^# (tests|pass|fail|skipped) (\d+)$', log, re.M)}
    if regression.get('fail') != 0 or regression.get('tests') != 312:
        raise ValueError('Regression incomplete or failed')
    verification = {'node': regression, 'typecheck': 'PASS', 'explorerBuild': 'PASS',
        'productionPython': 21, 'routingPython': 17, 'motionContinuityPython': 3,
        'readinessRegression': ['renderer-regression/ready-legacy.json', 'renderer-regression/ready-fixed.json'],
        'skipReasons': [line for line in log.splitlines() if '# SKIP' in line],
        'main': subprocess.check_output(['git', 'rev-parse', 'main'], cwd=ROOT, text=True).strip(),
        'productionTag': subprocess.check_output(['git', 'rev-parse', 'tomhung-production-v3.2^{}'], cwd=ROOT, text=True).strip(),
        'branch': subprocess.check_output(['git', 'branch', '--show-current'], cwd=ROOT, text=True).strip()}
    (OUT / 'REGRESSION_EVIDENCE.json').write_text(json.dumps(verification, indent=2), encoding='utf-8')
    model = {'policy': 'Sol High final creative direction', 'executionDepth': 1,
        'delegations': [{'task': task, 'requestedModel': 'gpt-6.2-sol', 'requestedEffort': 'high',
            'dispatch': 'Accepted by collaboration.spawn_agent', 'reportedBackendModel': 'NOT_AVAILABLE',
            'usage': 'NOT_AVAILABLE'} for task in ('creative22b', 'continuity22b')],
        'localScripts': ['TTS', 'alignment', 'render', 'FFmpeg', 'continuity QA', 'checksums', 'packaging'],
        'quotaSnapshot': 'NOT_AVAILABLE', 'totalModelTokens': 'NOT_AVAILABLE',
        'limits': 'The current collaboration interface does not expose per-turn usage or backend model counters.'}
    (OUT / 'MODEL_ROUTING_EVIDENCE.json').write_text(json.dumps(model, indent=2), encoding='utf-8')
    usage_path = args.delivery / 'usage-report.json'
    usage = json.loads(usage_path.read_text(encoding='utf-8-sig'))
    (OUT / 'USAGE_REPORT.json').write_text(json.dumps({'episode': usage, 'delegation': model,
        'measurementScope': 'Episode receipt describes the latest successful preview/resume. Earlier creative revisions and failed attempts are not a complete measured production total.',
        'phaseWallSeconds': 'NOT_AVAILABLE'}, ensure_ascii=False, indent=2), encoding='utf-8')
    (OUT / 'QUALITY_RESTORATION.md').write_text(
        '# Khôi phục chất lượng hình ảnh\n\n'
        'Version A dựng rừng đèn từ lưới 35 ellipse và minh họa dịch đỏ bằng một đường sóng riêng lẻ. '
        'File khai báo teaching-earth nhưng không dùng để dựng một hành động hoặc bối cảnh. '
        'Tham chiếu Phase 17A airplane dùng cabin, plane, human và chuyển góc nhìn cho cùng cú tung bóng.\n\n'
        'Đây là bằng chứng về lựa chọn dựng cảnh và mức dùng asset. Chưa có bằng chứng tách riêng ảnh hưởng nhân quả của compact context hoặc token optimization. '
        'Version B được Sol High viết riêng, kiểm tra key stills trước render. Kết quả final visual review và các giới hạn nằm trong báo cáo sáng tạo.\n', encoding='utf-8')


if __name__ == '__main__':
    main()
