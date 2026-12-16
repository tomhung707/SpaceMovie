"""Audit tracked Markdown and local links without reading private caches or logs."""
import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import unquote


def tracked(root):
    return subprocess.check_output(['git', 'ls-files', '-z'], cwd=root).decode('utf8').rstrip('\0').split('\0')


def links(text):
    # Examples inside code fences are not actual Markdown links.
    text = re.sub(r'^```[^\n]*\n.*?^```[^\n]*$', '', text, flags=re.M | re.S)
    for match in re.finditer(r'!?\[[^\]\n]*\]\((<[^>]+>|[^\s)]+)(?:\s+"[^"]*")?\)', text):
        value = match.group(1).strip('<>')
        if not value or value.startswith(('#', '/', 'http:', 'https:', 'mailto:', 'data:', 'plugin:', 'app:')):
            continue
        yield value


def classify(name):
    if name.startswith('projects/'):
        return 'PROJECT_EVIDENCE_PRESERVE'
    if name.startswith('docs/archive/'):
        return 'HISTORY'
    if name in ('README.md', 'AGENTS.md') or name.startswith('.agents/'):
        return 'CURRENT_PRODUCTION'
    if name.startswith('skills/') or 'QUICK_START' in name or name.endswith('SKILL.md'):
        return 'OPERATIONS'
    if re.search(r'PHASE\d|BENCHMARK|_AUDIT|_REPORT|BEFORE_AFTER', name):
        return 'HISTORICAL_OR_BENCHMARK_REVIEW_CONSUMERS'
    return 'TECHNICAL_REFERENCE'


def audit(root):
    files = tracked(root)
    documents, hashes, broken, invalid = [], defaultdict(list), [], []
    for name in files:
        path = root / name
        if path.suffix.lower() != '.md' or not path.is_file():
            continue
        raw = path.read_bytes()
        try:
            text = raw.decode('utf-8-sig')
        except UnicodeDecodeError:
            invalid.append(name)
            continue
        hashes[hashlib.sha256(raw).hexdigest()].append(name)
        documents.append({'path': name, 'category': classify(name), 'bytes': len(raw)})
        for value in links(text):
            target = unquote(value.split('#')[0].split('?')[0])
            if not target:
                continue
            resolved = path.parent / target
            if not resolved.exists():
                broken.append({'file': name, 'target': value})
    return {'markdownCount': len(documents), 'documents': documents,
            'exactDuplicates': [v for v in hashes.values() if len(v) > 1],
            'brokenLocalLinks': broken, 'invalidUtf8': invalid,
            'scope': 'Tracked Markdown; inline relative links outside code fences; external URLs and anchors are not fetched.'}


def archive(root):
    """Move only historical docs with no non-Markdown filename consumer; repair links."""
    files = tracked(root)
    texts = {}
    for name in files:
        path = root / name
        if path.is_file() and path.stat().st_size < 2_000_000:
            try:
                texts[name] = path.read_text(encoding='utf-8-sig')
            except (UnicodeDecodeError, OSError):
                pass
    mapping, held = {}, []
    for name in files:
        path = Path(name)
        historical = (name.startswith('docs/PHASE') or name in (
            'docs/PACING_AUDIT_EP01.md', 'docs/PACING_AUDIT_EP01_V2.md',
            'docs/REA_VIDEO_AUDIT.md', 'docs/LEMO_OPUSCAR_TECHNICAL_AUDIT.md'))
        if not historical or path.suffix != '.md':
            continue
        consumers = [n for n, content in texts.items() if not n.endswith('.md') and path.name in content]
        if consumers:
            held.append({'path': name, 'consumers': consumers})
        else:
            mapping[name] = 'docs/archive/' + path.name
    for old, new in mapping.items():
        destination = root / new
        if destination.exists():
            raise ValueError('Archive collision: ' + new)
        destination.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(['git', 'mv', '--', old, new], cwd=root, check=True)
    import os
    for old, content in texts.items():
        if not old.endswith('.md'):
            continue
        new = mapping.get(old, old)

        def repair(match):
            value = match.group(1)
            if value.startswith(('#', '/', 'http:', 'https:', 'mailto:', 'data:')):
                return match.group(0)
            base, sep, anchor = value.partition('#')
            target = (root / old).parent / unquote(base)
            try:
                key = target.resolve().relative_to(root.resolve()).as_posix()
            except ValueError:
                return match.group(0)
            if old not in mapping and key not in mapping:
                return match.group(0)
            relative = Path(os.path.relpath(root / mapping.get(key, key), (root / new).parent)).as_posix()
            return match.group(0).replace(value, relative + (sep + anchor if sep else ''))

        changed = re.sub(r'\]\(([^\s)]+)\)', repair, content)
        if changed != content:
            (root / new).write_text(changed, encoding='utf8')
    return {'moves': mapping, 'heldByNonMarkdownConsumers': held}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workspace', type=Path, default=Path.cwd())
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--archive-history', action='store_true')
    args = parser.parse_args()
    root = args.workspace.resolve()
    changes = archive(root) if args.archive_history else None
    result = audit(root)
    if changes:
        result['archiveChanges'] = changes
    args.output.write_text(json.dumps(result, indent=2, ensure_ascii=False) + '\n', encoding='utf8')
    print(json.dumps({k: len(v) if isinstance(v, list) else v for k, v in result.items()
                      if k != 'documents' and k != 'archiveChanges'}, ensure_ascii=False))
