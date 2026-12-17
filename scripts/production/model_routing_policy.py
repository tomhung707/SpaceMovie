"""Validate and classify explicit Phase 22 production task batches."""

import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_POLICY = ROOT / 'memory/model-routing-policy.json'
MODELS = ('luna', 'terra', 'sol')
MODES = ('economy', 'balanced', 'cinematic', 'single-model')
EFFORTS = ('low', 'medium', 'high', 'xhigh', 'max', 'ultra')
SAFE_ID = re.compile(r'[a-z0-9][a-z0-9-]{0,63}\Z')
MODEL_ID = re.compile(r'[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}\Z')
COVERAGE = ('covered', 'partial', 'missing')
GRADES = ('low', 'medium', 'high')
RESUMABLE = {'model_unavailable', 'quota', 'transport', 'environment', 'interrupted', 'script_pending'}
LIMIT_BOUNDS = {
    'selfRepairsPerTask': (0, 1),
    'capabilityEscalationsPerTask': (0, 2),
    'resumeAttemptsPerTask': (0, 2),
    'promptBytes': (1000, 24000),
    'artifactBytes': (100, 64000),
    'timeoutSeconds': (5, 600),
}


def read_json(path):
    return json.loads(Path(path).read_text(encoding='utf-8-sig'), parse_constant=invalid_constant)


def invalid_constant(_):
    raise ValueError('Expected finite JSON values')


def encode(value):
    return (json.dumps(value, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False) + '\n').encode()


def sha_bytes(data):
    return hashlib.sha256(data).hexdigest()


def digest_file(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def object_keys(value, required, optional=()):
    if not isinstance(value, dict) or not set(required) <= value.keys() or not value.keys() <= set(required) | set(optional):
        raise ValueError('Missing or unexpected fields. Required ' + ', '.join(required))


def is_text(value, limit):
    return isinstance(value, str) and bool(value.strip()) and len(value) <= limit


def text_list(values, max_items=12, max_length=2400):
    return isinstance(values, list) and len(values) <= max_items and all(is_text(x, max_length) for x in values)


def token_id(value):
    return isinstance(value, str) and bool(SAFE_ID.fullmatch(value))


def validate_policy(policy):
    object_keys(policy, ('version', 'models', 'singleModel', 'limits', 'work'), ('creativeDirectorKinds',))
    if policy['version'] != 1 or policy['singleModel'] not in MODELS:
        raise ValueError('Unsupported routing policy version or single model')
    object_keys(policy['models'], MODELS)
    for settings in policy['models'].values():
        object_keys(settings, ('id', 'effort'))
        if not isinstance(settings['id'], str) or not MODEL_ID.fullmatch(settings['id']) or settings['effort'] not in EFFORTS:
            raise ValueError('Invalid explicit model ID or effort')
        if settings['id'] == 'gpt-6-luna' and settings['effort'] == 'ultra':
            raise ValueError('The audited Luna model does not advertise ultra effort')
    object_keys(policy['work'], ('0', '1', '2', '3'))
    kinds = []
    for values in policy['work'].values():
        if not isinstance(values, list) or not values or not all(token_id(value) for value in values):
            raise ValueError('Each work level requires valid task kinds')
        kinds.extend(values)
    if len(set(kinds)) != len(kinds):
        raise ValueError('Task kinds must be unique across work levels')
    director = policy.get('creativeDirectorKinds', [])
    if not isinstance(director, list) or len(director) != len(set(director)) or any(kind not in policy['work']['3'] for kind in director):
        raise ValueError('Creative director tasks must belong to Sol level')
    object_keys(policy['limits'], LIMIT_BOUNDS)
    for name, (low, high) in LIMIT_BOUNDS.items():
        value = policy['limits'][name]
        if type(value) is not int or not low <= value <= high:
            raise ValueError(f'Policy limit {name} must be between {low} and {high}')
    return policy


def validate_plan(plan, policy):
    object_keys(plan, ('version', 'episodeId', 'mode', 'tasks'))
    if plan['version'] != 1 or not token_id(plan['episodeId']) or plan['mode'] not in MODES:
        raise ValueError('Invalid plan version, episode ID or mode')
    tasks = plan['tasks']
    if not isinstance(tasks, list) or not 1 <= len(tasks) <= 25:
        raise ValueError('A plan needs one to twenty-five explicitly scoped tasks')
    kinds = {kind: int(level) for level, values in policy['work'].items() for kind in values}
    ids = set()
    for task in tasks:
        if not isinstance(task, dict) or not token_id(task.get('id')) or task['id'] in ids:
            raise ValueError('Every task needs a unique safe ID')
        ids.add(task['id'])
        if not isinstance(task.get('kind'), str) or task['kind'] not in kinds:
            raise ValueError(f'Unknown task kind for {task["id"]}')
        if kinds[task['kind']] == 0:
            object_keys(task, ('id', 'kind', 'files'))
            if not text_list(task['files'], 12, 400) or not task['files']:
                raise ValueError('A deterministic task must identify its existing production evidence files')
            continue
        validate_model_task(task)
    return plan


def validate_model_task(task):
    object_keys(task, ('id', 'kind', 'task', 'acceptanceCriteria', 'signals', 'artifact'),
                ('context', 'allowEscalation', 'role'))
    if task.get('role', 'worker') not in ('coordinator', 'worker'):
        raise ValueError('Invalid task role')
    if type(task.get('allowEscalation', False)) is not bool:
        raise ValueError('allowEscalation must be boolean')
    if not is_text(task['task'], 2600) or not text_list(task['acceptanceCriteria'], 10, 400) or not task['acceptanceCriteria']:
        raise ValueError('A model task requires scoped instructions and explicit acceptance criteria')
    context = task.get('context', {})
    object_keys(context, (), ('sceneSpec', 'assetReferences', 'contracts', 'qaEvidence'))
    if not all(text_list(value) for value in context.values()):
        raise ValueError('Context must consist of short, explicit excerpts')
    artifact = task['artifact']
    object_keys(artifact, ('requiredKeys',), ('stringLimits',))
    keys = artifact['requiredKeys']
    if not text_list(keys, 12, 64) or not keys or len(set(keys)) != len(keys):
        raise ValueError('Specify unique required JSON artifact keys')
    string_limits = artifact.get('stringLimits', {})
    if (not isinstance(string_limits, dict) or not string_limits.keys() <= set(keys)
            or any(type(limit) is not int or not 1 <= limit <= 8000 for limit in string_limits.values())):
        raise ValueError('String limits must name required keys and specify maximum character counts')
    signals = task['signals']
    grades = {
        'complexity': ('routine', 'standard', 'complex'),
        'assetCoverage': COVERAGE,
        'motionCoverage': COVERAGE,
        'novelty': GRADES,
        'scientificUncertainty': GRADES,
        'creativeReasoning': GRADES,
    }
    object_keys(signals, (*grades, 'criticalBeat', 'recipeAvailable', 'priorCapabilityFailures'))
    if any(signals[key] not in values for key, values in grades.items()):
        raise ValueError('Invalid task signal grade')
    if type(signals['criticalBeat']) is not bool or type(signals['recipeAvailable']) is not bool:
        raise ValueError('criticalBeat and recipeAvailable must be boolean')
    failures = signals['priorCapabilityFailures']
    if type(failures) is not int or not 0 <= failures <= 2 or failures and not context.get('qaEvidence'):
        raise ValueError('Prior capability failures require QA evidence')


def settings_for(policy, level, mode):
    if level == 3 and policy.get('creativeDirectorKinds'):
        return dict(policy['models']['sol'])
    key = policy['singleModel'] if mode == 'single-model' else MODELS[level - 1]
    return dict(policy['models'][key])


def route_task(task, mode, policy):
    kind = task['kind']
    base = next(int(level) for level, kinds in policy['work'].items() if kind in kinds)
    if base == 0:
        return {'level': 0, 'model': None, 'reason': 'existing_production_script'}
    if kind in policy.get('creativeDirectorKinds', []):
        return {'level': 3, 'model': dict(policy['models']['sol']), 'reason': 'sol_creative_director_required'}
    if mode == 'single-model':
        return {'level': MODELS.index(policy['singleModel']) + 1,
                'model': settings_for(policy, 1, mode), 'reason': 'explicit_single_model'}
    signals = task['signals']
    covered = signals['assetCoverage'] == signals['motionCoverage'] == 'covered'
    reusable = covered and signals['recipeAvailable'] and signals['novelty'] == 'low'
    complex_need = (
        signals['complexity'] == 'complex'
        or signals['scientificUncertainty'] == 'high'
        or signals['novelty'] == 'high' and not signals['recipeAvailable'] and not covered
    )
    if complex_need:
        level, reason = 3, 'verified_task_signals_require_expert'
    elif base == 3 and kind in ('complex-camera', 'advanced-zoom') and reusable and not policy.get('creativeDirectorKinds'):
        level, reason = 2, 'existing_camera_recipe_covers_scope'
    else:
        level, reason = base, 'configured_task_kind'
    if mode == 'economy' and level == 2 and reusable and signals['complexity'] == 'routine' and signals['creativeReasoning'] == 'low':
        level, reason = 1, 'routine_with_existing_reuse'
    if mode == 'cinematic' and signals['criticalBeat'] and level < 3:
        if signals['creativeReasoning'] == 'high' and not reusable:
            level, reason = 3, 'critical_creative_beat_without_reuse'
        elif level == 1:
            level, reason = 2, 'critical_creative_beat'
    if signals['priorCapabilityFailures'] and level < 3:
        level, reason = level + 1, 'prior_capability_failure_with_qa_evidence'
    return {'level': level, 'model': settings_for(policy, level, mode), 'reason': reason}
