import json
import tempfile
import unittest
from contextlib import nullcontext
from types import SimpleNamespace
from pathlib import Path
from unittest.mock import patch

from paths import checkout_text_fingerprints, save, sha
from topic import approval_preflight, process, release_preflight, technical_preflight, topic_id, verify_master_dimensions
from delivery import PREVIEW, duration_policy, zip_review
from semantic_qa import unexpected_steps


class ReleaseGateTest(unittest.TestCase):
    def test_new_native_default_and_resume_do_not_rewrite_existing_ticket(self):
        with tempfile.TemporaryDirectory() as temp, patch('topic.route_lock', return_value=nullcontext()):
            cache = Path(temp)
            options = SimpleNamespace(stage='init', visual_backend='lemo-native')
            with patch('topic.CACHE', cache):
                process('Maintenance readiness fixture', options)
                ticket = cache/'topics'/(topic_id('Maintenance readiness fixture')+'-lemo')/'topic.json'
                initialized = json.loads(ticket.read_text(encoding='utf8'))
                self.assertEqual(initialized['nativeRenderProfile'], 'phase22b-ready')
                self.assertFalse(initialized['autoPublishAllowed'])
                self.assertEqual(initialized['voicePerformanceProfile'], 'dynamic-storyteller-c')
                # A historical ticket must not silently migrate, even when init is retried.
                initialized.pop('nativeRenderProfile')
                save(ticket, initialized)
                original = ticket.read_bytes()
                process('Maintenance readiness fixture', options)
                self.assertEqual(ticket.read_bytes(), original)
                options.visual_backend = 'tomhung-v2'
                process('Legacy readiness fixture', options)
                legacy = cache/'topics'/topic_id('Legacy readiness fixture')/'topic.json'
                self.assertNotIn('nativeRenderProfile', json.loads(legacy.read_text(encoding='utf8')))

    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.folder=Path(self.temp.name)
        self.slug=topic_id('Một tiêu đề?')
        self.video=self.folder/PREVIEW
        self.video.write_bytes(b'dummy preview identifier for gate unit test')
        self.digest=sha(self.video)
        self.put('resolved-spec.json',{'fixture':True})
        self.put('checkpoint.json',{'stage':'RENDERED','previewSha256':self.digest,'voiceRights':'VERIFIED_COMMERCIAL_PRESET',
                                    'artifactSha256':{'resolved-spec.json':sha(self.folder/'resolved-spec.json')}})
        self.put('music-license-gate.json',{'status':'PASS','previewSha256':self.digest,'mixedPreviewVerified':True})
        self.put('preview-evidence.json',{'sha256':self.digest,'musicGate':'PASS','visualWarnings':{}})
        self.put('audio-qa-v2-report.json',{'mixQualityStatus':'PASS','alignmentConfidenceStatus':'AUDIO_QA_INCOMPLETE'})
        self.put('semantic-qa.json',{'previewSha256':self.digest,'status':'PASS'})
        self.put('qa-report.json',{'previewSha256':self.digest,'overallStatus':'AUDIO_QA_INCOMPLETE'})

    def put(self,name,data):
        save(self.folder/name,data)

    def test_unverified_music_and_stale_scene_block(self):
        self.assertEqual(technical_preflight(self.folder,self.slug),self.digest)
        self.put('music-license-gate.json',{'status':'UNVERIFIED','previewSha256':self.digest,'mixedPreviewVerified':False})
        with self.assertRaisesRegex(ValueError,'MUSIC_LICENSE_GATE_BLOCKED'):
            technical_preflight(self.folder,self.slug)
        self.put('resolved-spec.json',{'fixture':False})
        with self.assertRaisesRegex(ValueError,'artifacts differ'):
            technical_preflight(self.folder,self.slug)

    def test_hard_semantic_fail_and_no_approval_block_even_with_rendered_preview(self):
        with patch('topic.run'):
            with self.assertRaisesRegex(ValueError,'HUMAN_REVIEW_PENDING'):
                approval_preflight(self.folder,self.slug)
        self.put('semantic-qa.json',{'previewSha256':self.digest,'status':'FAIL'})
        with self.assertRaisesRegex(ValueError,'SEMANTIC_REVIEW_BLOCKED'):
            release_preflight(self.folder,self.slug)

    def test_per_video_approval_is_invalidated_by_a_changed_review(self):
        with patch('topic.run'):
            release=release_preflight(self.folder,self.slug)
            self.put('approval.json',{**release,'approvedBy':'test fixture','approvedAt':'test fixture'})
            self.assertEqual(approval_preflight(self.folder,self.slug),release)
            self.put('semantic-qa.json',{'previewSha256':self.digest,'status':'PASS_WITH_WARNINGS'})
            with self.assertRaisesRegex(ValueError,'stale'):
                approval_preflight(self.folder,self.slug)

    def test_hard_audio_fail_blocks(self):
        self.put('audio-qa-v2-report.json',{'mixQualityStatus':'FAIL','alignmentConfidenceStatus':'AUDIO_QA_INCOMPLETE'})
        with self.assertRaisesRegex(ValueError,'technical preflight'):
            technical_preflight(self.folder,self.slug)

    def test_master_probe_ignores_extra_stream_side_data(self):
        stream={'width':1080,'height':1920,'r_frame_rate':'30/1','side_data_list':[{}]}
        with patch('topic.run',return_value=json.dumps({'streams':[stream]}).encode()) as probe:
            verify_master_dimensions(self.video)
            self.assertIn('json',probe.call_args.args)
        for incorrect in ({**stream,'width':540},{**stream,'r_frame_rate':'24/1'}):
            with patch('topic.run',return_value=json.dumps({'streams':[incorrect]}).encode()):
                with self.assertRaisesRegex(ValueError,'Master resolution or rate mismatch'):
                    verify_master_dimensions(self.video)

    def test_checkout_fingerprints_preserve_only_identical_text(self):
        file=self.folder/'world.mjs'
        key='lib/world.mjs'
        file.write_bytes(b'const x = 42;\r\n')
        expected={key:sha(file)}
        file.write_bytes(b'const x = 42;\n')
        self.assertEqual(checkout_text_fingerprints(expected,{key:sha(file)},{key:file}),expected)
        file.write_bytes(b'const x = 18;\n')
        actual={key:sha(file)}
        self.assertEqual(checkout_text_fingerprints(expected,actual,{key:file}),actual)

    def test_adjacent_object_jump_detected_unless_the_transition_is_declared(self):
        points=[(1060,82.43),(1061,85.01),(1062,456.42),(1063,454.03)]
        self.assertEqual(unexpected_steps(points,40),[{'fromFrame':1061,'toFrame':1062,'deltaPx':371.41}])
        self.assertEqual(unexpected_steps(points,40,cuts=[1062]),[])
        self.assertEqual(unexpected_steps([(1060,82.43),(1061,85.01),(1062,92.68),(1063,105.06)],40),[])

    def test_duration_exception_preserves_short_editorial_cut(self):
        defaults={'targetDurationSec':{'min':20,'defaultMin':40,'defaultMax':60}}
        self.assertEqual(duration_policy(44,defaults)['status'],'WITHIN_TARGET')
        self.assertEqual(duration_policy(31,defaults)['status'],'EDIT_REQUIRED')
        self.assertEqual(duration_policy(31,defaults,'Demonstration complete')['status'],'FORMAT_EXCEPTION')
        self.assertEqual(duration_policy(18,defaults,'Demonstration complete')['status'],'FORMAT_EXCEPTION')
        self.assertEqual(duration_policy(65,defaults,'Demonstration complete')['status'],'EDIT_REQUIRED')

    def test_archive_failure_preserves_existing_verified_bundle(self):
        target=self.folder/'review-lite.zip'
        zip_review(target,{'qa-report.json':self.folder/'qa-report.json'})
        digest=sha(target)
        with self.assertRaisesRegex(ValueError,'review limit'):
            zip_review(target,{'qa-report.json':self.folder/'qa-report.json'},1)
        self.assertEqual(sha(target),digest)


if __name__=='__main__':
    unittest.main()
