"""Opt-in model routing for explicitly scoped TomHưng v3.2 production tasks."""

import argparse
from collections import Counter
from contextlib import contextmanager
from datetime import datetime, timezone
import math
import os
from pathlib import Path
import sys
import tempfile
import time

from model_routing_codex import (
    NA, USAGE_KEYS, choose_executable, empty_usage, make_prompt, quota_snapshot, run_turn, validate_reply,
)
from model_routing_policy import (
    DEFAULT_POLICY, RESUMABLE, ROOT, digest_file, encode, read_json, route_task, settings_for,
    sha_bytes, token_id, validate_plan, validate_policy,
)

REPORT = 'model-routing-report.json'
CHECKPOINT = 'routing-checkpoint.json'
REPAIRABLE = {'artifact_invalid', 'capability_gap', 'worker_failed'}


def now():
    return datetime.now(timezone.utc).isoformat()


def write_json(path, value):
    with tempfile.NamedTemporaryFile(dir=path.parent, prefix=path.name + '.', delete=False) as stream:
        temporary = Path(stream.name)
        try:
            stream.write(encode(value))
            stream.flush()
            os.fsync(stream.fileno())
        except BaseException:
            stream.close()
            temporary.unlink(missing_ok=True)
            raise
    try:
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


@contextmanager
def run_lock(folder):
    with (folder / 'routing.lock').open('a+b') as stream:
        if os.name == 'nt':
            import msvcrt
            if stream.seek(0, os.SEEK_END) == 0:
                stream.write(b'0')
                stream.flush()
            stream.seek(0)
            try:
                msvcrt.locking(stream.fileno(), msvcrt.LK_NBLCK, 1)
            except OSError as error:
                raise ValueError('This routing run is already active') from error
        else:
            import fcntl
            try:
                fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError as error:
                raise ValueError('This routing run is already active') from error
        yield


def evidence_path(relative):
    if Path(relative).is_absolute():
        raise ValueError('Evidence must identify a workspace-relative file')
    candidate = (ROOT / relative).resolve(strict=True)
    allowed = any(candidate.is_relative_to(ROOT / name) for name in ('out', 'projects', 'assets'))
    if not allowed or not candidate.is_file():
        raise ValueError('Evidence must be an existing production artifact in out, projects or assets')
    return candidate


def scoped_script(files):
    evidence = []
    for relative in files:
        path = evidence_path(relative)
        evidence.append({'path': path.relative_to(ROOT).as_posix(), 'bytes': path.stat().st_size, 'sha256': digest_file(path)})
    return evidence


def initial_state(plan, policy):
    mode = plan['mode']
    return {
        'version': 1, 'episodeId': plan['episodeId'], 'mode': mode, 'startedAt': now(),
        'planSha256': sha_bytes(encode(plan)), 'policySha256': sha_bytes(encode(policy)),
        'tasks': [
            {
                'id': task['id'], 'kind': task['kind'], 'role': task.get('role', 'worker') if 'signals' in task else 'script',
                'route': route_task(task, mode, policy), 'status': 'pending', 'attempts': [],
                'repairCount': 0, 'resumeCount': 0, 'escalations': [],
            }
            for task in plan['tasks']
        ],
    }


def usage_summary(attempts):
    # Reasoning is included in output. Only aggregate homogeneous requested-model groups.
    groups = {}
    for row in attempts:
        key = row['requestedModel']
        if key not in groups:
            groups[key] = []
        groups[key].append(row)
    results = {}
    for model, group in groups.items():
        fields = {}
        for key in USAGE_KEYS:
            numbers = [row.get('telemetry', {}).get('usage', {}).get(key) for row in group]
            fields[key] = {
                'total': sum(numbers) if all(type(value) is int for value in numbers) else NA,
                'observedSubtotal': sum(value for value in numbers if type(value) is int)
                if any(type(value) is int for value in numbers) else NA,
                'measuredAttempts': sum(type(value) is int for value in numbers),
            }
        results[model] = {
            'attempts': len(group), 'tokenFields': fields,
            'reportedModels': sorted({row.get('telemetry', {}).get('model', NA) for row in group}),
            'requestedEfforts': sorted({row['requestedEffort'] for row in group}),
            'reportedEfforts': sorted({row.get('telemetry', {}).get('reasoningEffort', NA) for row in group}),
        }
    return results


def routing_report(state, production_evidence=None):
    tasks = state['tasks']
    attempts = [{**attempt, 'task': task['id'], 'role': task['role']} for task in tasks for attempt in task['attempts']]
    ids = {attempt['id'] for attempt in attempts}
    if len(ids) != len(attempts):
        raise ValueError('Routing report contains a repeated attempt')
    wall = state.get('routingWallSeconds', elapsed_wall_seconds(state))
    return {
        'version': 1, 'episodeId': state['episodeId'], 'mode': state['mode'],
        'planSha256': state['planSha256'], 'policySha256': state['policySha256'],
        'status': 'complete' if all(row['status'] == 'passed' for row in tasks) else 'incomplete',
        'startedAt': state['startedAt'], 'updatedAt': state['updatedAt'],
        'taskDistribution': dict(Counter(row['kind'] for row in tasks)),
        'taskStatus': dict(Counter(row['status'] for row in tasks)),
        'coordinatorModels': sorted({row['requestedModel'] for row in attempts if row['role'] == 'coordinator'}),
        'workerModels': sorted({row['requestedModel'] for row in attempts if row['role'] == 'worker'}),
        'workerLaunches': sum(row['role'] == 'worker' and row.get('launchAttempted') is True for row in attempts),
        'coordinatorLaunches': sum(row['role'] == 'coordinator' and row.get('launchAttempted') is True for row in attempts),
        'launchesUnconfirmed': sum(row.get('launchAttempted') == NA for row in attempts),
        'retryCount': sum(row['cause'] in ('repair', 'resume') for row in attempts),
        'escalationCount': sum(len(row['escalations']) for row in tasks),
        'usageByRequestedModel': usage_summary(attempts),
        'usageByRole': {role: usage_summary([row for row in attempts if row['role'] == role])
                        for role in ('coordinator', 'worker')},
        'routingWallSeconds': round(wall, 3), 'reasoningIncludedInOutput': True,
        'productionWallSeconds': (production_evidence or {}).get('productionWallSeconds', NA),
        'assetReuse': (production_evidence or {}).get('assetReuse', NA),
        'previewSha256': (production_evidence or {}).get('previewSha256', NA),
        'quotaSnapshot': state.get('quotaSnapshot', NA), 'quotaConsumedByEpisode': NA,
        'scope': 'Model usage covers this router only. Production and human approval use the existing v3.2 workflow.',
        'tasks': tasks, 'attempts': attempts,
    }


def batch_report(reports):
    ids = [row['episodeId'] for row in reports]
    if len(set(ids)) != len(ids):
        raise ValueError('Each episode may appear only once in a batch report')
    attempts = [attempt for row in reports for attempt in row['attempts']]
    if len({row['id'] for row in attempts}) != len(attempts):
        raise ValueError('Batch contains duplicate attempt IDs')
    return {
        'version': 1, 'episodeCount': len(reports),
        'episodes': [{key: row[key] for key in ('episodeId', 'status', 'taskStatus', 'routingWallSeconds',
                                               'productionWallSeconds', 'assetReuse', 'previewSha256', 'quotaSnapshot')}
                     for row in reports],
        'usageByRequestedModel': usage_summary(attempts), 'reasoningIncludedInOutput': True,
        'workerLaunches': sum(row['workerLaunches'] for row in reports),
        'coordinatorLaunches': sum(row['coordinatorLaunches'] for row in reports),
        'launchesUnconfirmed': sum(row['launchesUnconfirmed'] for row in reports),
        'retryCount': sum(row['retryCount'] for row in reports),
        'escalationCount': sum(row['escalationCount'] for row in reports),
        'taskDistribution': dict(Counter(task['kind'] for row in reports for task in row['tasks'])),
        'quotaConsumedByBatch': NA,
    }


def execute(folder, plan, policy, *, resume=False, launcher=None, production_evidence=None, quota=None):
    began = time.monotonic()
    initial = initial_state(plan, policy)
    checkpoint = folder / CHECKPOINT
    if resume:
        state = read_json(checkpoint)
        for key in ('version', 'planSha256', 'policySha256'):
            if state[key] != initial[key]:
                raise ValueError('Resume requires the same plan and routing policy')
        verify_completed(folder, state)
        if production_evidence is None:
            production_evidence = state.get('productionEvidence')
        previous_time = state.get('routingWallSeconds', elapsed_wall_seconds(state))
    else:
        if checkpoint.exists():
            raise ValueError('Run already exists. Use resume to continue it.')
        state = initial
        previous_time = 0
    if quota is not None:
        state['quotaSnapshot'] = quota
    if production_evidence is not None:
        state['productionEvidence'] = production_evidence

    def save():
        state['updatedAt'] = now()
        state['routingWallSeconds'] = round(previous_time + time.monotonic() - began, 3)
        write_json(checkpoint, state)
        write_json(folder / REPORT, routing_report(state, production_evidence))

    save()
    for task, row in zip(plan['tasks'], state['tasks'], strict=True):
        if row['status'] == 'passed':
            continue
        if row['route']['level'] == 0:
            try:
                row['scriptEvidence'] = scoped_script(task['files'])
                row['status'] = 'passed'
                row.pop('stopReason', None)
            except (OSError, ValueError):
                row.update(status='paused', stopReason='script_pending')
            save()
        else:
            run_task(folder, task, row, state, policy, launcher, save)
        if row['status'] != 'passed':
            break
    return routing_report(state, production_evidence)


def elapsed_wall_seconds(state):
    return (datetime.fromisoformat(state['updatedAt']) - datetime.fromisoformat(state['startedAt'])).total_seconds()


def verify_completed(folder, state):
    for row in state['tasks']:
        if row['status'] != 'passed':
            continue
        if 'artifact' in row:
            stored = row['artifact']
            path = (folder / stored['path']).resolve(strict=True)
            if not path.is_relative_to(folder) or digest_file(path) != stored['sha256']:
                raise ValueError('Accepted worker artifact changed after checkpoint')
        else:
            evidence = row['scriptEvidence']
            if scoped_script([file['path'] for file in evidence]) != evidence:
                raise ValueError('Previously accepted deterministic evidence changed after checkpoint')


def run_task(folder, task, row, state, policy, launcher, save):
    limits = policy['limits']
    if row['status'] == 'in_flight':
        row['attempts'][-1].update(status='interrupted', telemetry=empty_usage())
        row.update(status='paused', stopReason='interrupted')
        save()
    if row['status'] == 'blocked':
        return
    if row['status'] == 'paused':
        if row['resumeCount'] >= limits['resumeAttemptsPerTask']:
            return
        row['resumeCount'] += 1
        cause, hint = 'resume', None
    elif row['status'] == 'queued':
        cause, hint = row['nextAttempt']['cause'], row['nextAttempt']['hint']
    else:
        cause, hint = 'initial', None
    level = row.get('activeLevel', row['route']['level'])
    while True:
        model = settings_for(policy, level, state['mode'])
        attempt_number = len(row['attempts']) + 1
        attempt = {
            'id': f'{state["episodeId"]}/{task["id"]}/{attempt_number}', 'cause': cause, 'level': level,
            'status': 'in_flight', 'startedAt': now(), 'requestedModel': model['id'],
            'requestedEffort': model['effort'], 'launchAttempted': NA,
        }
        row.update(status='in_flight', activeLevel=level)
        row.pop('nextAttempt', None)
        row.pop('stopReason', None)
        row['attempts'].append(attempt)
        save()
        outcome = launcher(task, model, limits, hint)
        reply = outcome.pop('reply', None)
        status, result, hint = outcome['status'], None, None
        if status == 'candidate':
            telemetry = outcome['telemetry']
            if telemetry['model'] not in (NA, model['id']) or telemetry['reasoningEffort'] not in (NA, model['effort']):
                status = 'model_mismatch'
            else:
                status, result, hint = validate_reply(reply, task, limits['artifactBytes'])
        attempt.update(outcome, status=status, finishedAt=now())
        if result is not None:
            attempt['decisions'] = result['decisions']
            attempt['warnings'] = result['warnings']
        if status == 'passed':
            artifact = Path('artifacts') / f'{task["id"]}-{attempt_number}.json'
            target = folder / artifact
            target.parent.mkdir(exist_ok=True)
            if not target.resolve().is_relative_to(folder):
                raise ValueError('Artifact path escapes the routing output')
            write_json(target, result['artifact'])
            row.update(status='passed', artifact={'path': artifact.as_posix(), 'sha256': digest_file(target),
                                                  'bytes': target.stat().st_size})
            if result['reuseCandidateIds']:
                row['reuseReview'] = {'status': 'pending_coordinator_review', 'candidateIds': result['reuseCandidateIds']}
            save()
            return
        if status in REPAIRABLE and row['repairCount'] < limits['selfRepairsPerTask']:
            row['repairCount'] += 1
            cause = 'repair'
        elif (status == 'capability_gap' and task.get('allowEscalation') and state['mode'] != 'single-model'
              and level < 3 and len(row['escalations']) < limits['capabilityEscalationsPerTask']):
            row['escalations'].append({'fromLevel': level, 'toLevel': level + 1, 'reason': status, 'attempt': attempt['id']})
            level += 1
            cause = 'escalation'
        else:
            row.update(status='paused' if status in RESUMABLE else 'blocked', stopReason=status)
            save()
            return
        row.update(status='queued', activeLevel=level, nextAttempt={'cause': cause, 'hint': hint or status})
        save()


def read_production_evidence(options):
    if options.delivery is None:
        if options.production_seconds is not None:
            raise ValueError('--production-seconds requires --delivery')
        return None
    if (options.production_seconds is not None and
            (not math.isfinite(options.production_seconds) or options.production_seconds < 0)):
        raise ValueError('--production-seconds must be nonnegative and finite')
    proof = read_json(options.delivery / 'preview-evidence.json')
    preview = options.delivery / 'preview.mp4'
    if digest_file(preview) != proof['sha256']:
        raise ValueError('Production evidence refers to a different preview')
    assets = read_json(options.delivery / 'asset-resolution.json')
    return {
        'previewSha256': proof['sha256'],
        'assetReuse': sorted({row['id'] for row in assets['modules'] if token_id(row['id'])}),
        'productionWallSeconds': options.production_seconds if options.production_seconds is not None else NA,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    for name in ('plan', 'run', 'resume'):
        sub = commands.add_parser(name)
        sub.add_argument('plan', type=Path)
        sub.add_argument('--policy', type=Path, default=DEFAULT_POLICY)
        if name != 'plan':
            sub.add_argument('--output', type=Path, required=True)
            sub.add_argument('--executable', help='Native Codex executable. Defaults to installed Codex on PATH.')
            sub.add_argument('--delivery', type=Path, help='Optional completed v3.2 preview delivery folder.')
            sub.add_argument('--production-seconds', type=float, help='Separately measured full production elapsed time.')
            sub.add_argument('--quota', action='store_true', help='Capture one optional account-wide quota snapshot.')
    batch = commands.add_parser('batch')
    batch.add_argument('reports', type=Path, nargs='+')
    batch.add_argument('--output', type=Path, required=True)
    options = parser.parse_args()
    try:
        if options.command == 'batch':
            output = checked_output(options.output)
            output.parent.mkdir(parents=True, exist_ok=True)
            write_json(output, batch_report([read_json(path) for path in options.reports]))
            return 0
        policy = validate_policy(read_json(options.policy))
        plan = validate_plan(read_json(options.plan), policy)
        check_prompt_lengths(plan, policy)
        if options.command == 'plan':
            sys.stdout.buffer.write(encode(initial_state(plan, policy)['tasks']))
            return 0
        folder = checked_output(options.output)
        folder.mkdir(parents=True, exist_ok=True)
        executable = None

        def launch(task, model, limits, hint):
            nonlocal executable
            if executable is None:
                try:
                    executable = choose_executable(options.executable)
                except ValueError:
                    return {'status': 'environment', 'telemetry': empty_usage(), 'wallSeconds': 0,
                            'launchAttempted': False}
            return run_turn(executable, task, model, limits, hint)

        with run_lock(folder):
            snapshot = None
            if options.quota:
                try:
                    executable = choose_executable(options.executable)
                except ValueError:
                    pass
                snapshot = quota_snapshot(executable)
            report = execute(folder, plan, policy, resume=options.command == 'resume', launcher=launch,
                             production_evidence=read_production_evidence(options), quota=snapshot)
        print(f'{report["status"]} {folder / REPORT}')
        return 0 if report['status'] == 'complete' else 1
    except (OSError, ValueError, KeyError) as error:
        parser.exit(2, f'{error}\n')


def checked_output(path):
    resolved = path.resolve()
    out = ROOT / 'out'
    if resolved == out or not resolved.is_relative_to(out):
        raise ValueError('Routing output must be a child of the workspace out directory')
    return resolved


def check_prompt_lengths(plan, policy):
    for task in plan['tasks']:
        if 'signals' in task and len(make_prompt(task)) > policy['limits']['promptBytes']:
            raise ValueError(f'Prompt exceeds the configured byte limit for {task["id"]}')


if __name__ == '__main__':
    sys.exit(main())
