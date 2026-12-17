import sys
import unittest
from pathlib import Path
from unittest.mock import patch

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts' / 'qa'))
from motion_continuity import audit, describe_spike, pixel_metrics


def field():
    image = np.zeros((180, 180, 3), dtype=np.uint8)
    rng = np.random.default_rng(22)
    for y in range(25, 157, 16):
        for x in range(25, 157, 16):
            radius = int(rng.integers(2, 5))
            color = tuple(int(value) for value in rng.integers(70, 255, 3))
            cv2.circle(image, (x, y), radius, color, -1)
    return image


class MotionContinuityTest(unittest.TestCase):
    def scan(self, frames, **kwargs):
        with patch('motion_continuity.probe', return_value=(30, 180, 180, [i / 30 for i in range(len(frames))])), \
                patch('motion_continuity.decode', return_value=iter(frames)), \
                patch('motion_continuity.file_digest', return_value='synthetic'):
            return audit(Path('synthetic.mp4'), **kwargs)

    def test_single_frame_object_disappears(self):
        empty = np.zeros((180, 180, 3), dtype=np.uint8)
        scene = empty.copy()
        cv2.circle(scene, (90, 90), 20, (255, 255, 255), -1)
        score = pixel_metrics(scene, empty, scene)
        labels, evidence = describe_spike(scene, empty, scene, score)
        self.assertIn('object-disappearance-candidate', labels)
        self.assertGreater(evidence['localDarkeningFraction'], .7)
        regression = self.scan([scene, empty, scene], reviewed_frames=(1,))
        self.assertTrue(regression['regressionPassed'])
        self.assertEqual([row['frame'] for row in regression['candidates']], [1])
        cuts = self.scan([scene, empty, scene], intentional=(1, 2))
        self.assertFalse(cuts['candidates'])

    def test_camera_translation_and_zoom_reset(self):
        scene = field()
        zoom = cv2.getRotationMatrix2D((90, 90), 0, 1.06)
        zoom[:, 2] += [5, -4]
        shifted = cv2.warpAffine(scene, zoom, (180, 180))
        labels, evidence = describe_spike(scene, shifted, scene, pixel_metrics(scene, shifted, scene))
        self.assertIn('camera-or-transform-reset-candidate', labels)
        self.assertIn('position-discontinuity', labels)
        self.assertIn('scale-discontinuity', labels)
        self.assertGreater(evidence['positionResidualPixels'], 4)
        self.assertGreater(evidence['scaleResidual'], .03)

    def test_freeze_and_one_duplicate_are_distinct(self):
        scene = field()
        shift = np.roll(scene, 5, axis=1)
        shift2 = np.roll(scene, 10, axis=1)
        freeze = self.scan([shift, *[scene] * 10, shift2])
        self.assertEqual([row['tag'] for row in freeze['staticAndDuplicateCandidates']],
                         ['frozen-motion-candidate'])
        duplicate = self.scan([shift, scene, scene, shift2])
        self.assertEqual([row['tag'] for row in duplicate['staticAndDuplicateCandidates']],
                         ['unexpected-duplicate-candidate'])


if __name__ == '__main__':
    unittest.main()
