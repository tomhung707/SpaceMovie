"""Audio QA regression for the Native local masking search."""
from pathlib import Path
import sys
import unittest

import numpy as np

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'phase16/sound'))
from masking import duck_conflicts, find_masked_windows


class NativeVoicePriorityTests(unittest.TestCase):
    def test_targets_one_audible_conflict_and_preserves_other_windows(self):
        rate=48000
        axis=np.arange(2*rate)/rate
        pair=lambda x:np.repeat(x[:,None],2,axis=1).astype(np.float32)
        voice=pair(.11*np.sin(2*np.pi*780*axis))
        burst=axis>=.8
        burst&=axis<1.12
        buses={'music':pair(.008*np.sin(2*np.pi*495*axis)),'ambience':voice*0,
               'sfx':pair((.012+.16*burst)*np.sin(2*np.pi*1533*axis))}
        preserve=buses['sfx'][:rate//4].copy()
        windows=find_masked_windows(voice,buses,rate)
        self.assertTrue(windows)
        self.assertTrue(all(.4<t<1.2 for t in windows))
        evidence=duck_conflicts(voice,buses,windows,rate)
        self.assertGreater(min(x['after']['phoneDb'] for x in evidence),4.5)
        np.testing.assert_array_equal(preserve,buses['sfx'][:rate//4])


if __name__=='__main__':
    unittest.main()
