"""Package the final Phase 22B evidence and preserve original review media."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'out/phase22b-review'
EXCLUDED = {'local-rollback', 'raw', 'renders', 'worker-renders', 'matrix', 'private', 'frames'}


def sha(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def package(name, files):
    manifest = {member: {'bytes': path.stat().st_size, 'sha256': sha(path)} for member, path in files.items()}
    with ZipFile(OUT / name, 'w', ZIP_DEFLATED, compresslevel=5) as archive:
        for member, path in files.items():
            archive.write(path, member)
        archive.writestr('manifest.json', json.dumps(manifest, ensure_ascii=False, indent=2))
    with ZipFile(OUT / name) as archive:
        assert archive.testzip() is None
        for member, proof in manifest.items():
            assert hashlib.sha256(archive.read(member)).hexdigest() == proof['sha256']


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--delivery', type=Path, required=True)
    args = parser.parse_args()
    delivery = args.delivery.resolve()
    qa = json.loads((delivery / 'qa-report.json').read_text(encoding='utf-8-sig'))
    digest = sha(delivery / 'preview.mp4')
    assert qa['previewSha256'] == digest and qa['overallStatus'] not in ('FAIL', 'NOT_RUN')
    assert qa['reviewStatus'] == 'HUMAN_REVIEW_PENDING' and not qa['autoPublishAllowed']
    motion = json.loads((OUT / 'MOTION_CONTINUITY_QA.json').read_text(encoding='utf-8-sig'))['versionB']
    assert motion['sha256'] == digest and motion['status'] == 'PASS_CONTINUITY_WITH_REVIEWED_FLAGS'
    (OUT / 'version-b.mp4').write_bytes((delivery / 'preview.mp4').read_bytes())
    for name in ('qa-report.json', 'semantic-qa.json', 'subtitle-qa.json', 'audio-qa-v2-report.json',
                 'voice-performance.json', 'music-license-gate.json', 'script.md', 'source-ledger.json',
                 'claim-ledger.json', 'asset-resolution.json', 'usage-report.json', 'contact-sheet.webp'):
        source = delivery / name
        if source.is_file():
            (OUT / name).write_bytes(source.read_bytes())
    (OUT / 'thumbnail.png').write_bytes((delivery / 'thumbnail/thumbnail.png').read_bytes())
    assert sha(OUT / 'version-a.mp4') == 'b309f36df1a7bea5ff76c63bd96a5096a839a32c784b1bd5220203fe16258402'
    assert (OUT / 'ab-comparison.mp4').is_file()
    files = {}
    scan = json.loads((OUT / 'continuity-version-b.json').read_text(encoding='utf-8-sig'))
    current_triptychs = {Path(row['triptych']).resolve() for row in scan['candidates'] if row.get('triptych')}
    allowed = {'.json', '.md', '.png', '.jpg', '.webp', '.mp4', '.srt'}
    for path in sorted(OUT.rglob('*')):
        relative = path.relative_to(OUT)
        staged = any(part.startswith(('ready-fixed-', 'ready-legacy-')) for part in relative.parts[:-1])
        if 'continuity-b-triptychs' in relative.parts and path.resolve() not in current_triptychs:
            continue
        if path.is_file() and path.suffix in allowed and not set(relative.parts) & EXCLUDED and not staged and path.name != 'PACKAGE_SHA256.json':
            files[relative.as_posix()] = path
    package('phase22b-chatgpt-review.zip', files)
    lite = {key: path for key, path in files.items()
            if path.suffix in {'.json', '.md', '.webp', '.srt'}
            and not set(Path(key).parts) & {'historic', 'historic-triptychs'}}
    package('phase22b-review-lite.zip', lite)
    assert (OUT / 'phase22b-review-lite.zip').stat().st_size < 5_000_000
    full = dict(files)
    if (delivery / 'full-archive.zip').is_file():
        full['episode-full-archive.zip'] = delivery / 'full-archive.zip'
    package('phase22b-full-archive.zip', full)
    report = {path.name: {'bytes': path.stat().st_size, 'sha256': sha(path)} for path in OUT.glob('*.zip')}
    report.update({path.name: {'bytes': path.stat().st_size, 'sha256': sha(path)} for path in OUT.glob('*.mp4')})
    (OUT / 'PACKAGE_SHA256.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
