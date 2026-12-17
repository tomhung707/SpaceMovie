"""Targeted offline exercises for the experimental Phase 22 router."""

from copy import deepcopy
import json
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts/production'))
import model_routing as routing
from model_routing_codex import NA, cli_args, empty_usage, quota_snapshot, trace_summary
from model_routing_policy import DEFAULT_POLICY, ROOT, read_json, route_task, validate_plan, validate_policy


def task(kind='metadata', task_id='metadata-copy', **overrides):
    return {
        'id': task_id, 'kind': kind, 'task': 'Draft a scoped metadata title.',
        'acceptanceCriteria': ['Return a nonempty title.'], 'role': 'worker',
        'signals': {'complexity': 'routine', 'assetCoverage': 'covered', 'motionCoverage': 'covered',
                    'recipeAvailable': True, 'novelty': 'low', 'scientificUncertainty': 'low',
                    'creativeReasoning': 'low', 'priorCapabilityFailures': 0, 'criticalBeat': False},
        'artifact': {'requiredKeys': ['title']},
        **overrides,
    }


def response(status='passed', artifact=None):
    value = {'title': 'Bầu trời đêm'} if artifact is None else artifact
    return {'status': 'candidate', 'telemetry': empty_usage(), 'launchAttempted': True,
            'reply': json.dumps({'status': status, 'artifactJson': json.dumps(value),
                                 'warnings': ['Capability evidence'] if status == 'capability_gap' else [],
                                 'decisions': []})}


class RoutingTests(unittest.TestCase):
    def setUp(self):
        self.policy = validate_policy(read_json(DEFAULT_POLICY))
        self.plan = {'version': 1, 'episodeId': 'phase22-test', 'mode': 'balanced', 'tasks': [task()]}
        scratch = tempfile.TemporaryDirectory()
        self.addCleanup(scratch.cleanup)
        self.folder = Path(scratch.name)
        self.calls = []

    def mock(self, *outcomes):
        results = iter(outcomes)

        def launch(_task, model, _limits, hint):
            self.calls.append((model['id'], hint))
            outcome = next(results)
            if isinstance(outcome, BaseException):
                raise outcome
            return deepcopy(outcome)

        return launch

    def run_route(self, launcher, resume=False):
        return routing.execute(self.folder, validate_plan(self.plan, self.policy), self.policy,
                               launcher=launcher, resume=resume)

    def test_modes_prefer_reuse_and_allow_direct_sol(self):
        creative = task('creative-writing')
        self.assertEqual(route_task(creative, 'economy', self.policy)['level'], 3)
        self.assertEqual(route_task(creative, 'balanced', self.policy)['level'], 3)
        creative['signals'].update(criticalBeat=True, creativeReasoning='high', recipeAvailable=False)
        self.assertEqual(route_task(creative, 'cinematic', self.policy)['level'], 3)
        advanced = task('complex-camera')
        self.assertEqual(route_task(advanced, 'balanced', self.policy)['level'], 3)
        advanced['signals']['complexity'] = 'complex'
        self.assertEqual(route_task(advanced, 'balanced', self.policy)['level'], 3)
        self.assertEqual(route_task(advanced, 'single-model', self.policy)['level'], 3)
        self.policy['models']['terra'] = {'id': 'explicit-alternate', 'effort': 'low'}
        self.assertEqual(route_task(creative, 'balanced', self.policy)['model'], self.policy['models']['sol'])
        self.assertEqual(route_task(task('data-normalization'), 'balanced', self.policy)['model'],
                         {'id': 'explicit-alternate', 'effort': 'low'})

    def test_creative_director_cannot_be_downgraded_by_mode(self):
        self.policy['singleModel'] = 'luna'
        for kind in self.policy['creativeDirectorKinds']:
            for mode in ('economy', 'balanced', 'cinematic', 'single-model'):
                routed = route_task(task(kind), mode, self.policy)
                self.assertEqual(routed['model'], self.policy['models']['sol'])
                self.assertEqual(routed['reason'], 'sol_creative_director_required')
                self.assertEqual(routing.settings_for(self.policy, routed['level'], mode), self.policy['models']['sol'])

    def test_level_zero_verifies_script_proof_without_launching(self):
        evidence = 'assets/visual.registry.json'
        self.plan['tasks'] = [{'id': 'qa', 'kind': 'technical-qa', 'files': [evidence]}]
        report = self.run_route(self.mock())
        self.assertEqual(report['status'], 'complete')
        self.assertEqual(report['tasks'][0]['scriptEvidence'][0]['sha256'], routing.digest_file(ROOT / evidence))
        self.assertEqual(self.calls, [])

    def test_level_zero_pending_never_invokes_worker(self):
        self.plan['tasks'] = [{'id': 'qa', 'kind': 'technical-qa', 'files': ['projects/phase22-absent/qa-report.json']}]
        report = self.run_route(self.mock())
        self.assertEqual(report['tasks'][0]['stopReason'], 'script_pending')
        self.assertEqual(self.calls, [])

    def test_accepted_artifact_with_missing_telemetry_does_not_escalate(self):
        report = self.run_route(self.mock(response()))
        row = report['tasks'][0]
        self.assertEqual(row['status'], 'passed')
        self.assertEqual(row['attempts'][0]['telemetry']['model'], NA)
        self.assertEqual(report['usageByRequestedModel']['gpt-6-luna']['tokenFields']['input_tokens']['total'], NA)
        self.assertEqual(report['escalationCount'], 0)
        self.assertEqual(self.calls, [('gpt-6-luna', None)])
        self.assertEqual(read_json(self.folder / row['artifact']['path']), {'title': 'Bầu trời đêm'})

    def test_model_unavailable_and_quota_resume_same_tier(self):
        for status in ('model_unavailable', 'quota', 'transport'):
            with self.subTest(status=status), tempfile.TemporaryDirectory() as scratch:
                self.folder = Path(scratch)
                self.calls.clear()
                report = self.run_route(self.mock({'status': status, 'telemetry': empty_usage(), 'launchAttempted': True}))
                self.assertEqual(report['tasks'][0]['stopReason'], status)
                self.assertEqual(report['escalationCount'], 0)
                report = self.run_route(self.mock(response()), resume=True)
                self.assertEqual(report['status'], 'complete')
                self.assertEqual(self.calls, [('gpt-6-luna', None), ('gpt-6-luna', None)])

    def test_worker_failure_and_invalid_artifact_have_bounded_same_tier_repairs(self):
        for outcome in ({'status': 'worker_failed', 'telemetry': empty_usage()}, response(artifact={})):
            with self.subTest(outcome=outcome['status']), tempfile.TemporaryDirectory() as scratch:
                self.folder = Path(scratch)
                self.calls.clear()
                self.plan['tasks'][0]['allowEscalation'] = True
                report = self.run_route(self.mock(outcome, outcome))
                self.assertEqual(report['tasks'][0]['status'], 'blocked')
                self.assertEqual(report['escalationCount'], 0)
                self.assertEqual(report['retryCount'], 1)
                self.assertEqual([model for model, _ in self.calls], ['gpt-6-luna', 'gpt-6-luna'])
                self.assertFalse((self.folder / 'artifacts').exists())

    def test_only_explicit_capability_gap_escalates(self):
        self.plan['tasks'][0]['allowEscalation'] = True
        gap = response('capability_gap', {})
        report = self.run_route(self.mock(gap, gap, response()))
        self.assertEqual(report['status'], 'complete')
        self.assertEqual(report['escalationCount'], 1)
        models = [model for model, _ in self.calls]
        self.assertEqual(models, ['gpt-6-luna', 'gpt-6-luna', 'gpt-6.1-terra'])

    def test_single_model_never_escalates_even_with_capability_gap(self):
        self.plan['mode'] = 'single-model'
        self.plan['tasks'][0]['allowEscalation'] = True
        gap = response('capability_gap', {})
        report = self.run_route(self.mock(gap, gap))
        self.assertEqual(report['tasks'][0]['status'], 'blocked')
        self.assertEqual(report['escalationCount'], 0)
        self.assertEqual(len(self.calls), 2)

    def test_resume_guards_against_changed_plan_and_accepted_artifact(self):
        report = self.run_route(self.mock(response()))
        path = self.folder / report['tasks'][0]['artifact']['path']
        self.plan['tasks'][0]['task'] = 'Changed'
        with self.assertRaisesRegex(ValueError, 'same plan'):
            self.run_route(self.mock(), resume=True)
        self.plan['tasks'][0]['task'] = task()['task']
        path.write_text('{}', encoding='utf8')
        with self.assertRaisesRegex(ValueError, 'artifact changed'):
            self.run_route(self.mock(), resume=True)

    def test_interruption_does_not_repeat_completed_task(self):
        self.plan['tasks'].append(task(task_id='follow-up'))
        with self.assertRaises(KeyboardInterrupt):
            self.run_route(self.mock(response(), KeyboardInterrupt()))
        report = self.run_route(self.mock(response()), resume=True)
        self.assertEqual(report['status'], 'complete')
        self.assertEqual(len(report['tasks'][0]['attempts']), 1)
        self.assertEqual(len(report['tasks'][1]['attempts']), 2)
        self.assertEqual(report['tasks'][1]['attempts'][0]['status'], 'interrupted')
        self.assertEqual(report['launchesUnconfirmed'], 1)
        batch = routing.batch_report([report])
        self.assertEqual(batch['workerLaunches'], 2)
        with self.assertRaisesRegex(ValueError, 'once'):
            routing.batch_report([report, report])

    def test_tool_and_model_mismatches_block_without_repair(self):
        actual = response()
        actual['telemetry']['model'] = 'gpt-6.2-sol'
        report = self.run_route(self.mock(actual))
        self.assertEqual(report['tasks'][0]['stopReason'], 'model_mismatch')
        self.assertEqual(report['retryCount'], 0)
        trace = self.folder / 'events.jsonl'
        events = [{'type': 'turn.started'}, {'type': 'item.completed', 'item': {'type': 'command_execution'}},
                  {'type': 'turn.completed'}]
        trace.write_text('\n'.join(json.dumps(event) for event in events), encoding='utf8')
        stderr = self.folder / 'stderr'
        stderr.touch()
        self.assertEqual(trace_summary(trace, stderr, 0)['status'], 'scope_violation')

    def test_cli_trace_reuses_official_usage_and_drops_duplicate_completion(self):
        trace = self.folder / 'events.jsonl'
        stderr = self.folder / 'stderr'
        stderr.touch()
        usage = {'input_tokens': 120, 'cached_input_tokens': 100, 'output_tokens': 20, 'reasoning_output_tokens': 3}
        complete = {'type': 'turn.completed', 'usage': usage}
        events = [{'type': 'turn.started'}, complete]
        trace.write_text('\n'.join(json.dumps(event) for event in events), encoding='utf8')
        self.assertEqual(trace_summary(trace, stderr, 0)['telemetry']['usage']['uncached_input_tokens'], 20)
        events.append(complete)
        trace.write_text('\n'.join(json.dumps(event) for event in events), encoding='utf8')
        outcome = trace_summary(trace, stderr, 0)
        self.assertEqual(outcome['status'], 'transport')
        self.assertEqual(outcome['telemetry']['usage']['input_tokens'], NA)

    def test_cli_flags_bind_model_and_no_persistent_context(self):
        argv = cli_args('codex.exe', self.folder, self.policy['models']['luna'])
        self.assertEqual(argv[argv.index('--model') + 1], 'gpt-6-luna')
        self.assertIn('model_reasoning_effort="medium"', argv)
        self.assertIn('--ephemeral', argv)
        self.assertIn('--ignore-user-config', argv)
        self.assertIn('--output-schema', argv)
        self.assertIn('multi_agent', argv)
        self.assertIn('read-only', argv)
        self.assertEqual(argv[-1], '-')

    def test_quota_snapshot_success_and_unavailable(self):
        value = {'status': 'MEASURED_ACCOUNT_SNAPSHOT', 'windows': {'primary': {'usedPercent': 12}}}

        def result(argv, **_):
            output = Path(argv[argv.index('--output') + 1])
            output.write_text(json.dumps(value), encoding='utf8')
            return SimpleNamespace(returncode=0)

        with patch('model_routing_codex.subprocess.run', side_effect=result):
            self.assertEqual(quota_snapshot('codex.exe'), value)
        with patch('model_routing_codex.subprocess.run', return_value=SimpleNamespace(returncode=1)):
            self.assertEqual(quota_snapshot('codex.exe')['status'], NA)
        self.assertEqual(quota_snapshot(None)['status'], NA)

    def test_artifact_contract_enforces_configured_string_limit(self):
        self.plan['tasks'][0]['artifact']['stringLimits'] = {'title': 3}
        report = self.run_route(self.mock(response(), response(artifact={'title': 3})))
        self.assertEqual(report['tasks'][0]['stopReason'], 'artifact_invalid')
        self.assertEqual(report['escalationCount'], 0)

    def test_reuse_candidates_need_review(self):
        candidate = {'id': 'compound-zoom', 'description': 'Reuses camera curves',
                     'cameraRequirements': 'Anchored center', 'example': 'Reveal beat',
                     'knownLimitations': 'Works on planar scene', 'previewReference': 'preview receipt',
                     'validationEvidence': 'QA digest', 'parameters': ['duration'],
                     'compatibleScenes': ['reveal'], 'detailLevels': ['fine']}
        report = self.run_route(self.mock(response(artifact={'title': 'Example', 'reuseCandidates': [candidate]})))
        self.assertEqual(report['tasks'][0]['reuseReview'],
                         {'status': 'pending_coordinator_review', 'candidateIds': ['compound-zoom']})


if __name__ == '__main__':
    unittest.main()
