"""Guard the timestamp mapping called by the real mixer."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'phase16'))
from native_backend import sound_events

TIMING={'totalFrames':251,'shots':[
    {'id':'open','globalStartFrame':0,'globalEndFrame':120},
    {'id':'next','globalStartFrame':120,'globalEndFrame':250},
    {'id':'single-frame','globalStartFrame':250,'globalEndFrame':251},
]}


class NativeEventTests(unittest.TestCase):
    def test_frame_mapping_uses_same_rounding_contract_as_mixer(self):
        frames=[0,22,119,120,229,249,250]
        browser=[{'frame':i,'kind':'landing','reason':'actual contact'} for i in frames]
        result=sound_events(browser,TIMING)
        for wanted,cue in zip(frames,result,strict=True):
            shot=next(s for s in TIMING['shots'] if s['id']==cue['shot'])
            actual=shot['globalStartFrame']+round((shot['globalEndFrame']-shot['globalStartFrame']-1)*cue['at'])
            self.assertEqual(wanted,actual)
            self.assertGreaterEqual(cue['at'],0)
            self.assertLess(cue['at'],1)
            self.assertEqual(cue['asset'],'tomhung-land')

    def test_rejects_out_of_bounds_undefined_or_unsorted_events(self):
        event={'frame':12,'kind':'jump','reason':'release'}
        for invalid in [{'frame':-1},{'frame':251},{'frame':120.5},{'kind':'unknown'},{'reason':' '}]:
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                sound_events([{**event,**invalid}],TIMING)
        with self.assertRaises(ValueError):
            sound_events([event,{**event,'frame':10}],TIMING)


if __name__=='__main__':
    unittest.main()
