from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase, mock
import hashlib
import os
import py_compile

import audit


class MaintenanceSafetyTest(TestCase):
    def setUp(self):
        self.fixture = TemporaryDirectory()
        self.addCleanup(self.fixture.cleanup)
        self.root = Path(self.fixture.name).resolve()

    def test_reject_escape_and_protect_registered_worktree(self):
        for bad in ('../escape', 'out/../escape', 'C:/absolute', 'out\\mixed'):
            with self.assertRaises(ValueError):
                audit.inside(self.root, bad, missing=True)
        self.assertEqual(audit.category('out/linked/out/preview.mp4', ['out/linked']), 'F_WORKTREE')
        self.assertEqual(audit.category('.cache/audio-align/one.json', []), 'A_PROTECTED')
        self.assertEqual(audit.category('out/deliveries/one/preview.mp4', []), 'D_DELIVERY')
        self.assertTrue(audit.reparse(mock.Mock(st_mode=0, st_file_attributes=0x400)))

    def test_only_regenerable_bytecode_and_active_job_hold(self):
        directory = self.root / '.cache/local'
        directory.mkdir(parents=True)
        source = directory / 'helper.py'
        source.write_text('x = 1\n', encoding='utf8')
        compiled = Path(py_compile.compile(str(source), doraise=True))
        relative = compiled.relative_to(self.root).as_posix()
        candidate = audit.bytecode(self.root, relative, [])
        self.assertIsNotNone(candidate)
        self.assertEqual(candidate['sourceSha256'], hashlib.sha256(source.read_bytes()).hexdigest())
        self.assertIsNone(audit.bytecode(self.root, relative, ['.cache/local']))
        with mock.patch.object(audit, 'running_jobs', return_value={'related': {'node.exe': 1}, 'inspectionUnavailable': 0}):
            plan = audit.plan(self.root, [candidate], [])
        self.assertEqual(plan['eligibleNowLogicalBytes'], 0)
        self.assertEqual(plan['potentialReclaimableLogicalBytes'], compiled.stat().st_size)
        source.write_text('x = 2\n', encoding='utf8')
        self.assertNotEqual(audit.bytecode(self.root, relative, []), candidate)

    def test_duplicate_requires_distinct_file_identity_and_same_hash(self):
        target = self.root / 'out'
        target.mkdir()
        (target/'a.mp4').write_bytes(b'ab' * 32768)
        (target/'b.mp4').write_bytes(b'ab' * 32768)
        (target/'c.mp4').write_bytes(b'ac' * 32768)
        os.link(target/'a.mp4', target/'alias.mp4')
        totals, by_size, _ = audit.walk(self.root, ['out'], [])
        self.assertEqual(totals['out']['hardlinkAliases'], 1)
        result = audit.duplicates(self.root, by_size)
        self.assertEqual(result['redundantLogicalBytes'], 65536)
        self.assertEqual(len(result['groups']), 1)
        self.assertEqual({x['path'] for x in result['groups'][0]['copies']}, {'out/a.mp4', 'out/b.mp4'})
