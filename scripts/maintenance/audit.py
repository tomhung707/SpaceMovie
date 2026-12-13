"""Read-only Windows workspace inventory and cleanup-plan revalidation."""
import argparse
from collections import defaultdict
import hashlib
import importlib.util
import json
import os
from pathlib import Path, PurePosixPath
import re
import stat
import subprocess
import sys

import psutil

REPARSE = getattr(stat, 'FILE_ATTRIBUTE_REPARSE_POINT', 0x400)
SPECIAL_ALLOCATION = 0x200 | 0x800  # sparse and compressed
MEDIA = {'.mp4', '.webp', '.png', '.jpg', '.m4a', '.wav', '.ogg', '.mp3', '.zip'}
PROTECTED = (
    '.cache/audio-tts', '.cache/audio-align', '.cache/tomhung-production',
    '.cache/huggingface', '.cache/speech-models', '.cache/phase14a-lemo-native',
    '.cache/lemo-opuscar', '.cache/phase17a-studio', '.cache/phase17a-runtime',
    '.cache/phase17b-runtime', '.cache/phase17c-runtime', '.venv-audio',
    'public', 'assets', 'projects', 'out/deliveries', 'out/phase17a-lemo-review',
    'out/phase17a-verification', 'out/phase17b-review', 'out/phase17c-review',
    'out/phase18-review', 'out/phase12', 'out/demo-preview.mp4', 'out/cosmic-earth-stop-spin',
)
JOB = re.compile(r'^(node|pythonw?|ffmpeg|ffprobe|robocopy|chrome|chromium|git)(\.exe)?$', re.I)


def under(value, prefix):
    return value == prefix or value.startswith(prefix + '/')


def reparse(info):
    return stat.S_ISLNK(info.st_mode) or bool(getattr(info, 'st_file_attributes', 0) & REPARSE)


def inside(root, relative, missing=False):
    """Check each component before opening or creating a path."""
    parts = PurePosixPath(relative)
    if (parts.is_absolute() or len(parts.parts) == 0 or '\\' in relative or ':' in relative
            or '..' in parts.parts or parts.as_posix() != relative):
        raise ValueError('Expected a normalized relative path')
    path = root
    for part in parts.parts:
        path = path / part
        try:
            if reparse(path.lstat()):
                raise ValueError('Reparse point in path')
        except FileNotFoundError:
            if not missing:
                raise
    if not path.resolve().is_relative_to(root):
        raise ValueError('Path escapes workspace')
    return path


def git(root, *args, strip=True):
    result = subprocess.check_output(
        ['git', '--no-optional-locks', '-c', f'safe.directory={root.as_posix()}', *args],
        cwd=root, stderr=subprocess.DEVNULL, timeout=45,
    ).decode('utf8', errors='replace')
    return result.strip() if strip else result


def worktree_paths(root):
    paths = []
    external = 0
    for row in git(root, 'worktree', 'list', '--porcelain').splitlines():
        if row.startswith('worktree '):
            path = Path(row[9:])
            if not path.is_relative_to(root):
                external += 1
            elif path != root:
                paths.append(path.relative_to(root).as_posix().casefold())
    return paths, external


def entry_class(relative, flags):
    name = relative.casefold().rstrip('/')
    if flags not in {'??', '!!'}:
        return 'UNCOMMITTED_SOURCE'
    if name == 'node_modules':
        return 'REINSTALLABLE_DEPENDENCY'
    if name in {'dist', 'out/explorer', 'out/explorer-before', 'out/explorer-after'}:
        return 'REPRODUCIBLE_BUILD'
    if name in {'.cache', '.venv-audio', '.venv-reference'} or name.startswith('.cache/'):
        return 'CACHE_OR_LOCAL_RUNTIME'
    if name.startswith(('out/', 'public/audio/vo/')) or name == 'out':
        return 'USER_OUTPUT_OR_MIXED_ARTIFACTS'
    if name.startswith(('projects/', 'public/', 'assets/')):
        return 'POTENTIALLY_UNIQUE_PROJECT_DATA'
    return 'UNKNOWN'


def checkout_entries(status):
    counts = defaultdict(int)
    items = iter(status.rstrip('\0').split('\0') if status else ())
    for item in items:
        flags, relative = item[:2], item[3:]
        counts[entry_class(relative, flags)] += 1
        if 'R' in flags or 'C' in flags:
            next(items, None)  # porcelain -z puts the original path in the next field
    return dict(counts)


def upstream_snapshot(root, live):
    if not live:
        return 'Local origin tracking refs', set(git(root, 'rev-list', '--remotes=origin').splitlines())
    refs = git(root, 'ls-remote', '--heads', '--tags', 'origin')
    commits = []
    for line in refs.splitlines():
        sha, ref = line.split('\t')
        if ref.startswith('refs/heads/') or ref.endswith('^{}'):
            try:
                git(root, 'cat-file', '-e', sha + '^{commit}')
            except subprocess.CalledProcessError:
                continue
            commits.append(sha)
    reachable = set(git(root, 'rev-list', *commits).splitlines()) if commits else set()
    return 'Live GitHub refs whose commit objects are available locally', reachable


def worktree_plan(root, workspace_jobs, live_remote=False):
    """Report only; a dirty, ignored, detached-risk or active tree stays on hold."""
    blocks = git(root, 'worktree', 'list', '--porcelain').split('\n\n')
    remote_basis, known_remote = upstream_snapshot(root, live_remote)
    result = []
    activity = workspace_jobs.get('worktreeActivity', {})
    for block in blocks:
        lines = block.splitlines()
        path = Path(lines[0][9:])
        head = next(line[5:] for line in lines if line.startswith('HEAD '))
        branch = next((line[7:] for line in lines if line.startswith('branch ')), None)
        row = {'head': head, 'branch': branch, 'removalEligible': False, 'reasons': []}
        reasons = row['reasons']
        if not path.is_relative_to(root):
            row['path'] = 'external Git worktree'
            reasons.append('Outside maintenance scan boundary')
            result.append(row)
            continue
        relative = path.relative_to(root).as_posix()
        row['path'] = relative
        row['directRuntimeProcesses'] = activity.get(relative, {})
        row['remoteReachable'] = head in known_remote
        row['activity'] = 'ACTIVE' if row['directRuntimeProcesses'] else (
            'UNKNOWN' if workspace_jobs['inspectionUnavailable'] else 'NO_DIRECT_MATCH')
        if relative == '.' or branch in {'refs/heads/main', 'refs/heads/maintenance/phase18-cleanup',
                                        'refs/heads/maintenance/phase18b-storage-release',
                                        'refs/heads/experiment/phase17c-editorial-release'}:
            reasons.append('Active release or maintenance checkout')
        elif 'rollback' in relative.casefold() or any(line.startswith('locked') for line in lines):
            reasons.append('Rollback or locked checkout')
        try:
            same = root if relative == '.' else inside(root, relative)
            status = git(same, 'status', '--porcelain=v1', '-z', '--untracked-files=normal',
                         '--ignored=matching', strip=False)
            row['gitEntryClasses'] = checkout_entries(status)
            if row['gitEntryClasses']:
                reasons.append('Tracked, untracked or ignored entries need owner review')
        except (OSError, ValueError, subprocess.SubprocessError):
            reasons.append('Status unavailable within workspace')
        if not row['remoteReachable']:
            reasons.append('Commit not reachable from verified ref objects')
        if row['activity'] == 'ACTIVE':
            reasons.append('Observed process activity in this checkout')
        elif row['activity'] == 'UNKNOWN':
            reasons.append('Process inspection incomplete')
        if not reasons:
            row['removalEligible'] = True
            row['recovery'] = {'branch': branch, 'pinnedCommit': head,
                               'method': 'Recreate with git worktree add and retained branch or detached commit'}
        result.append(row)
    return {'mode': 'DRY_RUN', 'remoteBasis': remote_basis, 'worktrees': result,
            'sharedRuntimeMatches': workspace_jobs.get('sharedRuntimeMatches', 0),
            'uninspectableProcesses': workspace_jobs['inspectionUnavailable'],
            'processEvidence': 'Process cwd and absolute command argument paths; no complete Windows open-handle census'}


def matching_checkouts(cwd, args, roots):
    """Attribute each path to its most specific checkout, not to parent checkouts."""
    seen = set()
    for value in [cwd, *args]:
        normalized = value.replace('\\', '/').casefold()
        matches = {}
        for absolute, relative in roots:
            for match in re.finditer(re.escape(absolute) + r"(?=$|[/\s\"'])", normalized):
                old = matches.get(match.start())
                if old is None or len(absolute) > old[0]:
                    matches[match.start()] = (len(absolute), relative)
        seen.update(relative for _, relative in matches.values())
    return seen


def running_jobs(root):
    ancestors = {proc.pid for proc in psutil.Process().parents()} | {os.getpid()}
    worktrees, _ = worktree_paths(root)
    prefix = root.as_posix().casefold()
    roots = [(prefix, '.')] + [(prefix+'/'+path, path) for path in worktrees]
    related = defaultdict(int)
    activity = defaultdict(lambda: defaultdict(int))
    unavailable = 0
    shared = 0
    independent = 0
    excluded = 0
    for proc in psutil.process_iter(['name'], ad_value=None):
        name = proc.info['name']
        if not JOB.fullmatch(name or ''):
            continue
        if proc.pid in ancestors:
            excluded += 1
            continue
        try:
            cwd = proc.cwd()
            args = proc.cmdline()
        except (psutil.ZombieProcess, psutil.NoSuchProcess):
            continue
        except psutil.AccessDenied:
            unavailable += 1
            continue
        normalized = [arg.replace('\\', '/').casefold() for arg in args]
        if any('scripts/maintenance/audit.py' in arg for arg in normalized):
            excluded += 1
            continue
        matches = matching_checkouts(cwd, args, roots)
        if matches:
            related[name] += 1
            for key in matches:
                activity[key][name] += 1
            shared += int(any(any(prefix+'/'+p in a for p in ('node_modules/', 'public/', '.cache/speech-models/'))
                              for a in normalized))
        else:
            independent += 1
    return {'related': dict(related), 'inspectionUnavailable': unavailable,
            'worktreeActivity': {name:dict(entries) for name,entries in activity.items()},
            'sharedRuntimeMatches': shared, 'unrelatedProcesses': independent, 'auditProcessesExcluded': excluded}


def category(relative, worktrees):
    name = relative.casefold()
    if any(under(name, path) for path in worktrees):
        return 'F_WORKTREE'
    if name.startswith('out/') and (
        under(name, 'out/deliveries') or re.search(r'(?:-review|-deliveries|release|/review)(?:/|$)', name)
    ):
        return 'D_DELIVERY'
    if any(under(name, path) for path in PROTECTED):
        if name.startswith(('out/phase12', 'out/demo', 'out/cosmic-earth-stop-spin')):
            return 'E_TEST_EVIDENCE'
        return 'A_PROTECTED'
    if name.startswith('.cache/'):
        return 'B_CACHE'
    if under(name, 'out/explorer'):
        return 'C_REGENERABLE_BUILD'
    return 'F_UNKNOWN'


def walk(root, scopes, worktrees):
    totals = defaultdict(lambda: {'files': 0, 'uniqueLogicalBytes': 0, 'hardlinkAliases': 0,
                                  'reparseSkipped': 0, 'readErrors': 0})
    identity = set()
    media = defaultdict(list)
    candidates = []
    stack = list(reversed(scopes))
    while stack:
        key = stack.pop()
        path = root / key
        try:
            info = path.lstat()
        except OSError:
            totals[key]['readErrors'] += 1
            continue
        parts = PurePosixPath(key).parts
        buckets = [totals['/'.join(parts[:depth])] for depth in range(1, min(2, len(parts))+1)]
        if reparse(info):
            for row in buckets:
                row['reparseSkipped'] += 1
            continue
        if stat.S_ISDIR(info.st_mode):
            try:
                directory = inside(root, key)
                with os.scandir(directory) as entries:
                    stack.extend(sorted((f'{key}/{e.name}' for e in entries
                                         if e.name.casefold() not in {'.git', '.codex'}), reverse=True))
            except (OSError, ValueError):
                for row in buckets:
                    row['readErrors'] += 1
            continue
        if not stat.S_ISREG(info.st_mode):
            continue
        file_id = (info.st_dev, info.st_ino)
        alias = bool(info.st_ino and file_id in identity)
        if info.st_ino:
            identity.add(file_id)
        for row in buckets:
            row['files'] += 1
            row['uniqueLogicalBytes'] += 0 if alias else info.st_size
            row['hardlinkAliases'] += int(alias)
        kind = category(key, worktrees)
        if path.suffix.casefold() in MEDIA and info.st_size >= 65536 and not alias and key.startswith(('out/', '.cache/')):
            media[info.st_size].append((key, kind))
        if kind in {'B_CACHE', 'F_UNKNOWN', 'C_REGENERABLE_BUILD'} and path.suffix == '.pyc':
            candidate = bytecode(root, key, worktrees)
            if candidate:
                candidates.append(candidate)
    return dict(totals), media, candidates


def digest(root, name):
    path = inside(root, name)
    before = path.stat()
    with path.open('rb') as stream:
        value = hashlib.file_digest(stream, 'sha256').hexdigest()
    after = path.stat()
    if (before.st_ino, before.st_size, before.st_mtime_ns) != (after.st_ino, after.st_size, after.st_mtime_ns):
        raise ValueError('File changed while hashing')
    return value


def bytecode(root, relative, worktrees):
    path = PurePosixPath(relative)
    if (len(path.parts) < 4 or path.parts[0] not in {'out', '.cache'} or path.parent.name != '__pycache__'
            or 'locks' in (part.casefold() for part in path.parts)
            or category(relative, worktrees) not in {'B_CACHE', 'F_UNKNOWN', 'C_REGENERABLE_BUILD'}):
        return None
    match = re.fullmatch(r'([^/]+)\.cpython-\d+(?:\.opt-\d+)?\.pyc', path.name)
    if not match:
        return None
    source = (path.parent.parent / (match[1] + '.py')).as_posix()
    try:
        file = inside(root, relative)
        source_path = inside(root, source)
        info = file.stat()
        if (not source_path.is_file() or not stat.S_ISREG(info.st_mode)
                or info.st_nlink != 1 or not info.st_ino
                or getattr(info, 'st_file_attributes', 0) & SPECIAL_ALLOCATION):
            return None
        with file.open('rb') as stream:
            if stream.read(4) != importlib.util.MAGIC_NUMBER:
                return None
        sha = digest(root, relative)
        source_sha = digest(root, source)
    except (OSError, ValueError):
        return None
    return {'path': relative, 'bytes': info.st_size, 'sha256': sha, 'fileId': info.st_ino,
            'category': 'C_REGENERABLE_BYTECODE', 'risk': 'LOW', 'referencedBy': [source],
            'sourceSha256': source_sha, 'reason': 'Generated interpreter cache with matching local source',
            'recovery': 'Normal import regenerates bytecode from the adjacent Python source',
            'estimatedReclaimableLogicalBytes': info.st_size}


def duplicates(root, groups):
    result = []
    errors = []
    for size, items in groups.items():
        if len(items) < 2:
            continue
        by_hash = defaultdict(list)
        for path, kind in items:
            try:
                by_hash[digest(root, path)].append({'path': path, 'category': kind})
            except (OSError, ValueError) as error:
                errors.append({'path': path, 'errorType': type(error).__name__})
        for sha, files in by_hash.items():
            if len(files) > 1:
                result.append({'sha256': sha, 'bytesPerFile': size, 'copies': files,
                               'estimatedReclaimableLogicalBytes': 0, 'risk': 'NEEDS_CONSUMER_REVIEW'})
    return {'scope': 'Media/archive files ≥64 KiB under out and .cache, excluding reparse points and hardlink aliases',
            'hashErrors': len(errors), 'unhashed': errors, 'groups': result,
            'redundantLogicalBytes': sum(x['bytesPerFile']*(len(x['copies'])-1) for x in result)}


def save(directory, name, data):
    file = directory / name
    tmp = directory / (name+'.pending')
    if file.is_symlink() or tmp.is_symlink() or tmp.exists():
        raise ValueError('Unexpected report target')
    with tmp.open('x', encoding='utf8') as stream:
        json.dump(data, stream, indent=2, ensure_ascii=False)
        stream.write('\n')
    tmp.replace(file)


def plan(root, candidates, worktrees):
    jobs = running_jobs(root)
    blocked = bool(jobs['related'] or jobs['inspectionUnavailable'])
    return {'mode': 'DRY_RUN', 'status': 'HOLD_FOR_ACTIVE_OR_UNVERIFIED_JOBS' if blocked else 'OWNER_REVIEW_REQUIRED',
            'activeJobs': jobs, 'candidates': sorted(candidates, key=lambda row: row['path']),
            'potentialReclaimableLogicalBytes': sum(row['bytes'] for row in candidates),
            'eligibleNowLogicalBytes': 0 if blocked else sum(row['bytes'] for row in candidates),
            'archiveOrDeleteExecutions': 0, 'localWorktreeCountIncludingRoot': len(worktrees)+1}


def verify(root, directory, name, worktrees):
    source = inside(root, name)
    data = json.loads(source.read_text(encoding='utf8'))
    matches = []
    invalid = []
    for row in data['candidates']:
        current = bytecode(root, row['path'], worktrees)
        if current == row:
            matches.append(current)
        else:
            invalid.append(row['path'])
    result = plan(root, matches, worktrees)
    result['invalidatedPaths'] = invalid
    if invalid:
        result['eligibleNowLogicalBytes'] = 0
        result['status'] = 'STALE_PLAN'
    save(directory, 'PLAN_REVALIDATION.json', result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action', choices=['audit', 'cleanup'])
    parser.add_argument('--dry-run', action='store_true')
    parser.add_argument('--workspace', type=Path, default=Path.cwd())
    parser.add_argument('--report-dir', default='out/maintenance-audit')
    parser.add_argument('--verify-plan')
    parser.add_argument('--check-remote', action='store_true', help='Check live origin refs for the worktree report')
    args = parser.parse_args()
    if not args.report_dir.startswith('out/') or (args.verify_plan and args.action != 'cleanup'):
        parser.error('Reports and plan verification require workspace-relative paths under out/')
    if args.verify_plan and not args.verify_plan.startswith('out/'):
        parser.error('Use a workspace-relative plan inside out/')
    root = args.workspace.resolve(strict=True)
    if Path(git(root, 'rev-parse', '--show-toplevel')).resolve() != root:
        parser.error('Workspace must be a Git checkout root')
    directory = inside(root, args.report_dir, missing=True)
    directory.mkdir(parents=True, exist_ok=True)
    directory = inside(root, args.report_dir)
    worktrees, external = worktree_paths(root)
    if args.verify_plan:
        verify(root, directory, args.verify_plan, worktrees)
    else:
        scopes = [p for p in ('out', '.cache', 'node_modules', '.venv-audio', '.venv-reference',
                              'assets', 'projects', 'public', 'src', 'experiments', 'scripts', 'docs')
                  if (root / p).exists() or (root / p).is_symlink()]
        totals, media, candidates = walk(root, scopes, worktrees)
        save(directory, 'DISK_USAGE_REPORT.json', {'groups': totals, 'outsideWorkspaceWorktrees': external,
             'accounting': 'Logical file sizes, each observed file identity counted once; reparse targets excluded'})
        proposed = plan(root, candidates, worktrees)
        save(directory, 'SAFE_CLEANUP_PLAN.json', proposed)
        save(directory, 'WORKTREE_DRY_RUN.json', worktree_plan(root, proposed['activeJobs'], args.check_remote))
        if args.action == 'audit':
            save(directory, 'DUPLICATE_REPORT.json', duplicates(root, media))
    print(f'Maintenance reports written to {args.report_dir}')


if __name__ == '__main__':
    main()
