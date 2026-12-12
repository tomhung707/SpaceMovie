import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from paths import save, sha
from topic import approval_preflight, release_preflight, technical_preflight, topic_id


class ReleaseGateTest(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.folder=Path(self.temp.name)
        self.slug=topic_id('Một tiêu đề?')
        self.video=self.folder/(self.slug+'-preview.mp4')
        self.video.write_bytes(b'dummy preview identifier for gate unit test')
        self.digest=sha(self.video)
        self.put('resolved-spec.json',{'fixture':True})
        self.put('checkpoint.json',{'stage':'RENDERED','previewSha256':self.digest,'voiceRights':'VERIFIED_COMMERCIAL_PRESET',
                                    'artifactSha256':{'resolved-spec.json':sha(self.folder/'resolved-spec.json')}})
        self.put('music-license-gate.json',{'status':'PASS','previewSha256':self.digest,'mixedPreviewVerified':True})
        self.put('preview-evidence.json',{'sha256':self.digest,'musicGate':'PASS','visualWarnings':{}})
        self.put('audio-qa-v2-report.json',{'mixQualityStatus':'PASS','alignmentConfidenceStatus':'AUDIO_QA_INCOMPLETE'})
        self.put('semantic-qa.json',{'previewSha256':self.digest,'status':'PASS'})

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


if __name__=='__main__':
    unittest.main()
