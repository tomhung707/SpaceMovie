import unittest
import numpy as np
from masking import duck_conflicts

class MaskTest(unittest.TestCase):
    def test_local_repair_preserves_track_outside_conflict_and_keeps_signature(self):
        rate=48000
        tone=np.sin(np.arange(rate*2)*2*np.pi*950/rate)[:,None].repeat(2,axis=1)
        voice=(tone*.04).copy()
        fx=(tone*.09).copy()
        music=(tone*.004).copy()
        rows=duck_conflicts(voice,{'sfx':fx,'music':music,'ambience':tone*0.},[0.6],rate)
        row=rows[0]
        self.assertLess(row['before']['phoneDb'],0.)
        self.assertGreater(row['after']['phoneDb'],4.)
        np.testing.assert_array_equal(fx[-1000:],tone[-1000:]*.09)
        self.assertTrue(np.any(fx[rate//2:rate]))
if __name__=='__main__':unittest.main()

