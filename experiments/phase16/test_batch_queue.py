from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from topic import read, run_topics


class BatchQueueTest(unittest.TestCase):
    def test_interruption_preserves_per_episode_progress_and_resumes_in_order(self):
        args = SimpleNamespace(topics=['Tập đầu', 'Tập hai', 'Tập ba'], visual_backend='lemo-native', stage='resume')
        with tempfile.TemporaryDirectory() as directory:
            receipt = Path(directory) / 'batch.json'
            first = Path(directory) / 'first'
            with patch('topic.process', side_effect=[first, KeyboardInterrupt]) as interrupted:
                with self.assertRaises(KeyboardInterrupt):
                    run_topics(args, receipt)
            self.assertEqual(interrupted.call_count, 2)
            self.assertEqual([row['status'] for row in read(receipt)['episodes']],
                             ['COMPLETED', 'RUNNING', 'QUEUED'])
            with patch('topic.process', side_effect=[first, Path(directory) / 'second', Path(directory) / 'third']):
                folders, failures = run_topics(args, receipt)
            self.assertEqual(len(folders), 3)
            self.assertEqual(failures, [])
            self.assertEqual([row['status'] for row in read(receipt)['episodes']], ['COMPLETED'] * 3)
