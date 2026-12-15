import unittest

from scripts.production.voice_performance import compile_plan, resolve_marks


class VoicePerformanceTest(unittest.TestCase):
    def setUp(self):
        self.voice = {'preset': 'Xuân Vĩnh', 'modelFingerprint': 'voice-fixture', 'pronunciationMap': {}}
        self.mark = {'phrase': 'mười mét', 'display': '10 m', 'motion': 'number-punch', 'color': 'science'}
        self.beat = {'speech': 'Chỉ khoảng mười mét.', 'objective': 'Show the thin ring',
                     'performance': {'role': 'REVEAL', 'emphasis': [self.mark]}}
        self.spec = {'scenes': [{'id': 'ring'}]}

    def plan(self):
        return compile_plan({'beats': [self.beat]}, self.spec, self.voice)

    def test_voice_fingerprint_changes_with_performance_settings(self):
        before = self.plan()['segments'][0]['performanceKey']
        self.beat['performance']['rate'] = 1.07
        after = self.plan()['segments'][0]['performanceKey']
        self.assertNotEqual(after, before)

    def test_emphasis_without_reliable_alignment_uses_observed_caption(self):
        timing = {'fps': 30, 'shots': [{'id': 'ring', 'captions': [
            {'text': 'mười', 'confidence': 0.70, 'startMs': 500},
            {'text': 'mét', 'confidence': 0.91, 'startMs': 580}],
            'captionPages': [{'text': 'Khoảng 10 m', 'startFrame': 13, 'endFrame': 36}]}]}
        fallback, = resolve_marks(self.plan(), timing)['ring']
        self.assertEqual((fallback['basis'], fallback['startFrame']), ('OBSERVED_PHRASE_WINDOW', 13))
        timing['shots'][0]['captions'][0]['confidence'] = 0.92
        exact, = resolve_marks(self.plan(), timing)['ring']
        self.assertEqual((exact['basis'], exact['startFrame']), ('OBSERVED_WORD_ALIGNMENT', 15))

    def test_rejects_motion_cue_for_unspoken_phrase(self):
        self.mark['phrase'] = 'trăm mét'
        with self.assertRaisesRegex(ValueError, 'Invalid shared emphasis'):
            self.plan()
