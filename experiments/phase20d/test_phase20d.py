import unittest

import numpy as np

from audition import quiet_spans, summary
from director import INTENTS, ROLES, STORIES, audio_key, performance, settings, story_route
from retime import cue


class VoiceDirectorTests(unittest.TestCase):
    def test_intent_stays_out_of_tts_and_numbers_can_slow(self):
        plan=performance('science','Bennu rộng nửa cây số.','EXPLANATION','conversational',
                         marks=('nửa cây số',),visual='Camera kéo ra',sound='Không đệm',rate=1.06)
        self.assertEqual(settings(plan)['speed'],1.06)
        self.assertNotIn('Camera',plan['spokenText'])
        self.assertNotIn('emotion',settings(plan))
        with self.assertRaises(ValueError):
            performance('bad','[thở] Bennu','HOOK','curious')
        with self.assertRaises(ValueError):
            performance('bad','Bennu','HOOK','curious',marks=('Sao Hỏa',))

    def test_story_routes_use_existing_originality_shape(self):
        candidate=dict(angle='Tò mò',demonstration='Bật nhẹ',discovery='Rơi chậm',ending='Mốc đợi',scores={'curiosity':4})
        self.assertEqual((len(STORIES),len(ROLES),len(INTENTS)),(12,12,12))
        self.assertEqual({story_route(candidate,name)['structure'] for name in STORIES},set(STORIES))
        with self.assertRaises(ValueError):
            story_route(candidate,'unknown')

    def test_pause_metrics_report_only_contiguous_quiet(self):
        rate=24000
        signal=np.full(rate,.05)
        signal[4800:12000]=0
        signal[18000:18720]=0
        self.assertEqual(quiet_spans(signal),[(4800,12000)])
        self.assertAlmostEqual(summary(signal,'Bennu nhẹ')['silenceRatio'],.30)

    def test_cache_separates_revision_text_pause_and_tempo(self):
        a=audio_key('source',{'preset':'Xuân Vĩnh'},'r1','Bennu',{'pause':160,'speed':1.2})
        self.assertEqual(a,audio_key('source',{'preset':'Xuân Vĩnh'},'r1','Bennu',{'speed':1.2,'pause':160}))
        self.assertNotEqual(a,audio_key('source',{'preset':'Xuân Vĩnh'},'r2','Bennu',{'pause':160,'speed':1.2}))
        self.assertNotEqual(a,audio_key('source',{'preset':'Xuân Vĩnh'},'r1','Bennu',{'pause':200,'speed':1.2}))

    def test_cue_requires_confident_phrase(self):
        row={'durationMs':2000,'captions':[{'text':' bay','startMs':400,'confidence':.9},
                                           {'text':' vòng','startMs':490,'confidence':.8}]}
        self.assertEqual(cue(row,'bay vòng',.6),(.2,'OBSERVED_PHRASE_ONSET'))
        row['captions'][1]['confidence']=.2
        self.assertEqual(cue(row,'bay vòng',.6),(.6,'DIRECTED_FALLBACK_LOW_CONFIDENCE'))


if __name__=='__main__':
    unittest.main()
