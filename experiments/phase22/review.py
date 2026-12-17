"""Package the measured Phase 22 artifacts without raw CLI transcripts."""
import hashlib
import json
from pathlib import Path
import subprocess
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'out/phase22-review'
EPISODE = ROOT / 'out/deliveries/cosmic-tomhung-topic-84158b2116-lemo'


def read(path):
    raw = path.read_bytes()
    codec = 'utf-16' if raw.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig'
    return json.loads(raw.decode(codec))


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def package(name, members):
    manifest = {key: {'bytes': value.stat().st_size, 'sha256': sha(value)} for key, value in members.items()}
    with ZipFile(OUT / name, 'w', ZIP_DEFLATED, compresslevel=5) as archive:
        for key, value in members.items():
            archive.write(value, key)
        archive.writestr('manifest.json', json.dumps(manifest, ensure_ascii=False, indent=2))
    with ZipFile(OUT / name) as archive:
        assert archive.testzip() is None
        for key, value in manifest.items():
            assert hashlib.sha256(archive.read(key)).hexdigest() == value['sha256']


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    media = {'preview.mp4': EPISODE / 'preview.mp4',
             'thumbnail.png': EPISODE / 'thumbnail/thumbnail.png'}
    preview_sha = sha(media['preview.mp4'])
    qa = read(EPISODE / 'qa-report.json')
    assert qa['previewSha256'] == preview_sha
    assert qa['overallStatus'] not in ('NOT_RUN', 'FAIL')
    assert qa['reviewStatus'] == 'HUMAN_REVIEW_PENDING' and not qa['autoPublishAllowed']
    for name in ('script.md', 'source-ledger.json', 'claim-ledger.json', 'qa-report.json', 'semantic-qa.json',
                 'subtitle-qa.json', 'audio-qa-v2-report.json', 'music-license-gate.json', 'asset-resolution.json',
                 'usage-report.json', 'voice-performance.json', 'contact-sheet.webp', 'typography-qa.json'):
        source = EPISODE / name
        if source.is_file():
            (OUT / name).write_bytes(source.read_bytes())
    for name, source in media.items():
        (OUT / name).write_bytes(source.read_bytes())
    summary = {'previewSha256': preview_sha, 'qa': qa, 'approval': 'HUMAN_REVIEW_PENDING',
               'autoPublishAllowed': False, 'main': subprocess.check_output(['git', 'rev-parse', 'main'], cwd=ROOT, text=True).strip(),
               'branch': subprocess.check_output(['git', 'branch', '--show-current'], cwd=ROOT, text=True).strip()}
    (OUT / 'QUALITY_EVIDENCE.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding='utf-8')
    allowed = ('.md', '.json', '.webp', '.png')
    small = {p.name: p for p in OUT.iterdir() if p.is_file() and p.suffix in allowed and p.name != 'PACKAGE_SHA256.json'}
    package('phase22-review-lite.zip', small)
    package('phase22-chatgpt-review.zip', {**small, 'preview.mp4': OUT / 'preview.mp4'})
    full = {**small, 'preview.mp4': OUT / 'preview.mp4'}
    if (EPISODE / 'full-archive.zip').is_file():
        full['episode-full-archive.zip'] = EPISODE / 'full-archive.zip'
    package('phase22-full-archive.zip', full)
    receipt = {p.name: {'bytes': p.stat().st_size, 'sha256': sha(p)} for p in OUT.glob('*.zip')}
    (OUT / 'PACKAGE_SHA256.json').write_text(json.dumps(receipt, indent=2), encoding='utf-8')
    print(json.dumps(receipt, indent=2))


if __name__ == '__main__':
    main()
