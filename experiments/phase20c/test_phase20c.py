import tempfile
import unittest
from pathlib import Path

from bennu import HERE, corrected_source, scene_only, verify_source
from production_usage import STAGES, NA, batch, episode, group
from small_benchmark import CORE, ORDERS, stable_prompt, statistics_for


class Phase20CTest(unittest.TestCase):
    def test_stable_prefix_has_no_episode_data(self):
        first=stable_prompt('animation-authoring','plan it',{'z':'EPS-042','a':[1]})
        second=stable_prompt('animation-authoring','plan it',{'a':[1],'z':'EPS-043'})
        self.assertTrue(first.startswith(CORE) and second.startswith(CORE))
        self.assertEqual(first.split('# Episode data')[0],second.split('# Episode data')[0])
        self.assertNotIn('EPS-042',second)
        self.assertEqual(first,stable_prompt('animation-authoring','plan it',{'a':[1],'z':'EPS-042'}))

    def test_orders_rotate_each_arm(self):
        self.assertEqual([set(order[i] for order in ORDERS) for i in range(3)],[set('ABC')]*3)

    def attempt(self, name, stages, **kwargs):
        return dict(attempt=name,role='worker',status='MEASURED',stages=stages,
                    usage={'input_tokens':21,'cached_input_tokens':9,'uncached_input_tokens':12,
                           'output_tokens':8,'reasoning_output_tokens':3},**kwargs)

    def test_shared_turn_is_counted_once(self):
        shared=self.attempt('one',['storyboard','animation-authoring'])
        editorial=self.attempt('two',['editorial'])
        result=group([shared,editorial])
        self.assertEqual(result['usageMeasuredOnly']['input_tokens'],42)
        self.assertEqual(result['usageMeasuredOnly']['output_tokens'],16)
        self.assertEqual(result['exactStageUsage']['storyboard']['input_tokens'],NA)
        self.assertEqual(result['sharedStageUsage']['animation-authoring+storyboard']['input_tokens'],21)
        self.assertEqual(result['coverage']['measuredAttempts'],2)

    def test_duplicate_or_double_reasoning_rejected(self):
        attempt=self.attempt('same',['editorial'])
        with self.assertRaises(ValueError):
            batch([episode('a',HERE,[attempt]),episode('b',HERE,[attempt])],[])
        attempt['usage']['reasoning_output_tokens']=9
        with self.assertRaises(ValueError):
            group([attempt])

    def test_excluded_stays_visible_and_separate(self):
        attempt=self.attempt('wrong-fixture',['visual-review'],excluded=True,excludedReason='fixture')
        result=group([attempt])
        self.assertEqual(result['coverage']['unmeasuredStages'],sorted(STAGES))
        self.assertEqual(result['coverage']['excludedAttempts'],['wrong-fixture'])
        self.assertEqual(result['usageMeasuredOnly']['input_tokens'],NA)
        self.assertEqual(result['excludedUsageMeasuredOnly']['input_tokens'],21)

    def test_median_range_and_no_fake_usage(self):
        self.assertEqual(statistics_for([])['input_tokens'],NA)
        attempt=self.attempt('good',['editorial'],wallSeconds=2.0,promptUtf8Bytes=150,toolCalls=0)
        stats=statistics_for([attempt])
        self.assertEqual(stats['input_tokens'],{'median':21,'min':21,'max':21})
        self.assertEqual(stats['uncached_input_tokens']['median'],12)

    def test_bennu_replaces_only_evidence_and_checks_real_geometry(self):
        original=HERE.parent/'phase20b/fixtures/B-film.mjs'
        source=original.read_text(encoding='utf8')
        with tempfile.TemporaryDirectory() as tmp:
            corrected=Path(tmp)/'film.mjs'
            corrected_source(original,corrected)
            film=corrected.read_text(encoding='utf8')
        self.assertEqual(scene_only(source)[::2],scene_only(film)[::2])
        self.assertFalse(verify_source(source)['labelAssociation'])
        self.assertFalse(verify_source(source)['contrastPass'])
        self.assertTrue(verify_source(film)['labelAssociation'])
        self.assertTrue(verify_source(film)['contrastPass'])
        self.assertFalse(verify_source(film.replace('point(orbitB,0)','point(back,0)'))['labelAssociation'])
        self.assertFalse(verify_source(film.replace('#E9BEFF','#101628'))['contrastPass'])


if __name__=='__main__':
    unittest.main()
