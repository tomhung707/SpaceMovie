"""Run one bounded Codex CLI turn and keep only allowlisted telemetry."""

from collections import Counter
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import time

from model_routing_policy import EFFORTS, MODEL_ID, ROOT, encode, invalid_constant, is_text, read_json, sha_bytes, text_list, token_id

spec = spec_from_file_location('phase20a_telemetry', ROOT / 'experiments/phase20a/telemetry.py')
telemetry = module_from_spec(spec)
spec.loader.exec_module(telemetry)
NA = telemetry.NA
USAGE_KEYS = (*telemetry.USAGE, 'uncached_input_tokens')
RESULT_SCHEMA = {
    'type': 'object',
    'properties': {
        'status': {'type': 'string', 'enum': ['passed', 'capability_gap']},
        'artifactJson': {'type': 'string'},
        'decisions': {'type': 'array', 'items': {'type': 'string'}},
        'warnings': {'type': 'array', 'items': {'type': 'string'}},
    },
    'required': ['status', 'artifactJson', 'decisions', 'warnings'],
    'additionalProperties': False,
}
FAILURE_PATTERNS = {
    'quota': r'rate.?limit|too many requests|status(?: code)?\D{0,10}429|usage limit|quota|insufficient credits|capacity limit',
    'model_unavailable': r'(?:unsupported|unknown|invalid) model|model_not_found|model.{0,120}(?:not supported|not found|does not exist|not available|unavailable|not enabled|do not have access)',
    'environment': r'codex_home|home directory|no such file|access is denied|not logged in|unauthorized|failed to initialize|unexpected argument|unknown feature|unsupported argument|credential|status(?: code)?\D{0,10}401|sandbox setup',
    'transport': r'connection|transport|disconnect|timeout|timed out|stream error|failed to send|status(?: code)?\D{0,10}50[0234]',
}
ALLOWED_ITEMS = {'reasoning', 'agent_message'}
REUSE_TEXT_FIELDS = ('description', 'cameraRequirements', 'example', 'knownLimitations', 'previewReference', 'validationEvidence')
REUSE_LIST_FIELDS = ('parameters', 'compatibleScenes', 'detailLevels')


def empty_usage():
    return {
        'status': NA, 'usage': dict.fromkeys(USAGE_KEYS, NA), 'model': NA, 'reasoningEffort': NA,
        'completedTurnsWithUsage': 0, 'reasoningIncludedInOutput': True,
    }


def choose_executable(explicit=None):
    executable = explicit or shutil.which('codex.exe') or shutil.which('codex')
    if not executable:
        raise ValueError('The installed Codex CLI is unavailable. Supply its executable with --executable.')
    executable = Path(executable)
    if not executable.is_file() or executable.suffix.lower() in ('.ps1', '.bat', '.cmd'):
        raise ValueError('Use the installed native Codex binary, not a shell wrapper.')
    return str(executable.resolve())


def make_prompt(task, repair_reason=None):
    context = {
        'task': task['task'],
        'acceptanceCriteria': task['acceptanceCriteria'],
        'context': task.get('context', {}),
        'artifactRequirements': task['artifact'],
    }
    if repair_reason:
        context['previousValidation'] = repair_reason
    return (
        'Complete this single isolated TomHưng Production v3.2 task. Use only the supplied excerpts. '
        'Use no tools, file access, external calls, or other agents. Preserve the defined quality requirements. '
        'Return a compact structured response. For passed, put a JSON object encoded as a string in artifactJson. '
        'Use capability_gap only for a specific unmet task capability after considering the supplied references. '
        'For capability_gap use {} as artifactJson and explain the unmet requirement in warnings. '
        'Never claim an external validation, a file write or a video approval.\n' + encode(context).decode()
    ).encode()


def cli_args(executable, case, model):
    return [
        executable, '--ask-for-approval', 'never', 'exec', '--ignore-user-config', '--ephemeral',
        '--skip-git-repo-check', '--sandbox', 'read-only', '--disable', 'multi_agent',
        '--color', 'never', '--json', '--output-schema', str(case / 'reply-schema.json'),
        '--model', model['id'], '-c', f'model_reasoning_effort="{model["effort"]}"', '-C', str(case), '-',
    ]


def trace_summary(trace, stderr, exit_code):
    counts = Counter()
    errors = []
    replies = []
    outside_scope = False
    seen_models = set()
    seen_efforts = set()
    # Files stay in the temporary case. Do not persist commands, messages, or stderr.
    with trace.open(encoding='utf-8-sig', errors='replace') as stream:
        for line in stream:
            try:
                event = json.loads(line)
            except ValueError:
                continue
            if not isinstance(event, dict):
                continue
            kind = event.get('type')
            if kind in ('thread.started', 'turn.started', 'turn.completed', 'turn.failed', 'error'):
                counts[kind] += 1
            if kind in ('turn.failed', 'error'):
                errors.append(json.dumps(event)[:2000])
            if kind in ('thread.started', 'turn.completed', 'turn_context'):
                fields = event.get('payload', {}) if kind == 'turn_context' else event
                if isinstance(fields, dict):
                    model = fields.get('model')
                    effort = fields.get('reasoning_effort', fields.get('effort'))
                    if isinstance(model, str) and MODEL_ID.fullmatch(model):
                        seen_models.add(model)
                    if effort in EFFORTS:
                        seen_efforts.add(effort)
            if kind in ('item.started', 'item.updated', 'item.completed') and isinstance(event.get('item'), dict):
                item = event['item']
                if item.get('type') not in ALLOWED_ITEMS:
                    outside_scope = True
                if kind == 'item.completed' and item.get('type') == 'agent_message':
                    replies.append(item.get('text'))
    compatible = counts['turn.completed'] == 1 and counts['turn.started'] <= 1 and counts['thread.started'] <= 1
    usage = empty_usage()
    if compatible:
        try:
            measured = telemetry.codex_attempt(trace)
            usage = {key: measured[key] for key in usage}
        except (UnicodeError, ValueError):
            pass
    if seen_models:
        usage['model'] = next(iter(seen_models)) if len(seen_models) == 1 else NA
    if seen_efforts:
        usage['reasoningEffort'] = next(iter(seen_efforts)) if len(seen_efforts) == 1 else NA
    result = {'telemetry': usage, 'events': dict(counts), 'cliExitCode': exit_code}
    if exit_code != 0 or counts['turn.failed']:
        with stderr.open(encoding='utf-8-sig', errors='replace') as stream:
            details = '\n'.join((*errors, stream.read(16000))).lower()
        return {**result, 'status': classify_failure(details), 'reply': None}
    if outside_scope:
        return {**result, 'status': 'scope_violation', 'reply': None}
    if not compatible:
        return {**result, 'status': 'transport', 'reply': None}
    return {**result, 'status': 'candidate', 'reply': replies[-1] if replies else None}


def classify_failure(details):
    for status, pattern in FAILURE_PATTERNS.items():
        if re.search(pattern, details):
            return status
    return 'worker_failed'


def run_turn(executable, task, model, limits, repair_reason=None):
    prompt = make_prompt(task, repair_reason)
    if len(prompt) > limits['promptBytes']:
        return {'status': 'input_too_large', 'telemetry': empty_usage(), 'wallSeconds': 0, 'launchAttempted': False}
    began = time.monotonic()
    with tempfile.TemporaryDirectory(prefix='tomhung-phase22-') as folder:
        case = Path(folder)
        (case / 'reply-schema.json').write_bytes(encode(RESULT_SCHEMA))
        trace = case / 'events.jsonl'
        stderr = case / 'stderr.txt'
        started = False
        with trace.open('wb') as events, stderr.open('wb') as errors:
            try:
                with subprocess.Popen(cli_args(executable, case, model), cwd=case, stdin=subprocess.PIPE,
                                      stdout=events, stderr=errors) as proc:
                    started = True
                    try:
                        proc.communicate(prompt, timeout=limits['timeoutSeconds'])
                        exit_code = proc.returncode
                    except subprocess.TimeoutExpired:
                        proc.kill()
                        proc.communicate()
                        exit_code = 124
            except OSError:
                exit_code = 127
        result = trace_summary(trace, stderr, exit_code)
    if exit_code == 124:
        result['status'] = 'transport'
    if not started:
        result['status'] = 'environment'
    return {**result, 'wallSeconds': round(time.monotonic() - began, 3), 'promptBytes': len(prompt),
            'promptSha256': sha_bytes(prompt), 'launchAttempted': started}


def quota_snapshot(executable):
    """Reuse the Phase 20B app-server quota reader for an opt-in account snapshot."""
    if not executable:
        return {'status': NA, 'reason': 'Native Codex CLI unavailable'}
    with tempfile.TemporaryDirectory(prefix='tomhung-phase22-quota-') as folder:
        output = Path(folder) / 'quota.json'
        helper = ROOT / 'experiments/phase20b/quota.py'
        try:
            proc = subprocess.run([sys.executable, '-X', 'utf8', str(helper), '--executable', executable,
                                   '--output', str(output)], cwd=folder, stdin=subprocess.DEVNULL,
                                  stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=40)
            if proc.returncode == 0 and output.is_file():
                return read_json(output)
        except (OSError, ValueError, subprocess.TimeoutExpired):
            pass
    return {'status': NA, 'reason': 'Phase 20B quota snapshot unavailable'}


def reuse_ids(artifact):
    entries = artifact.get('reuseCandidates', [])
    if not isinstance(entries, list) or len(entries) > 5:
        raise ValueError('Invalid reuse candidates')
    ids = []
    for candidate in entries:
        if (not isinstance(candidate, dict) or candidate.keys() != {'id', *REUSE_TEXT_FIELDS, *REUSE_LIST_FIELDS}
                or not token_id(candidate['id']) or not all(is_text(candidate[key], 500) for key in REUSE_TEXT_FIELDS)
                or not all(text_list(candidate[key], 10, 250) for key in REUSE_LIST_FIELDS)):
            raise ValueError('Invalid reuse candidate')
        ids.append(candidate['id'])
    if len(set(ids)) != len(ids):
        raise ValueError('Duplicate reuse candidates')
    return ids


def validate_reply(reply, task, artifact_limit):
    if not isinstance(reply, str) or len(reply.encode()) > artifact_limit * 3:
        return 'artifact_invalid', None, 'Missing or oversized structured worker response'
    try:
        result = json.loads(reply, parse_constant=invalid_constant)
        if not isinstance(result, dict) or result.keys() != RESULT_SCHEMA['properties'].keys():
            raise ValueError
        status = result['status']
        if status not in ('passed', 'capability_gap'):
            raise ValueError
        for field in ('warnings', 'decisions'):
            if not text_list(result[field], 8, 350):
                raise ValueError
        if not isinstance(result['artifactJson'], str):
            raise ValueError
        artifact = json.loads(result['artifactJson'], parse_constant=invalid_constant)
        if not isinstance(artifact, dict) or len(encode(artifact)) > artifact_limit:
            raise ValueError
    except (ValueError, RecursionError, UnicodeError):
        return 'artifact_invalid', None, 'Malformed structured response or artifact'
    if status == 'capability_gap':
        if not result['warnings'] or artifact:
            return 'artifact_invalid', None, 'A capability gap needs a warning and an empty artifact'
        return 'capability_gap', {'warnings': result['warnings'], 'decisions': result['decisions']}, 'Explicit capability gap'
    keys = task['artifact']['requiredKeys']
    if not all(key in artifact and artifact[key] not in (None, '', [], {})
               and (not isinstance(artifact[key], str) or artifact[key].strip()) for key in keys):
        return 'artifact_invalid', None, 'Artifact lacks required nonempty keys'
    if not all(is_text(artifact[key], maximum) for key, maximum in task['artifact'].get('stringLimits', {}).items()):
        return 'artifact_invalid', None, 'Artifact field exceeds its string limit or has the wrong type'
    try:
        candidates = reuse_ids(artifact)
    except ValueError:
        return 'artifact_invalid', None, 'Artifact reuse candidate metadata is incomplete or invalid'
    return 'passed', {'artifact': artifact, 'warnings': result['warnings'], 'decisions': result['decisions'],
                      'reuseCandidateIds': candidates}, None
