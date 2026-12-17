from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
import unittest

import docs_audit


class DocumentationSafetyTest(unittest.TestCase):
    def test_only_actual_relative_links_are_checked(self):
        text = '[ok](../README.md) [web](https://example.org) [anchor](#hello)\n```text\n[example](missing.md)\n```\n'
        self.assertEqual(list(docs_audit.links(text)), ['../README.md'])

    def test_archive_preserves_runtime_consumers_and_repairs_relative_links(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            subprocess.run(['git','init','-q',str(root)], check=True)
            for name, content in {
                'README.md': '[old](docs/PHASE7_REPORT.md)',
                'docs/PHASE7_REPORT.md': '[start](../README.md)',
                'docs/PHASE8_REPORT.md': 'Consumed at runtime',
                'loader.py': 'report = "docs/PHASE8_REPORT.md"',
            }.items():
                path = root/name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text(content, encoding='utf8')
            subprocess.run(['git','add','.'], cwd=root, check=True)
            changes = docs_audit.archive(root)
            self.assertEqual(changes['moves'], {'docs/PHASE7_REPORT.md':'docs/archive/PHASE7_REPORT.md'})
            self.assertTrue((root/'docs/PHASE8_REPORT.md').exists())
            self.assertIn('docs/archive/PHASE7_REPORT.md', (root/'README.md').read_text())
            self.assertIn('../../README.md', (root/'docs/archive/PHASE7_REPORT.md').read_text())
            self.assertEqual(docs_audit.audit(root)['brokenLocalLinks'], [])

    def test_missing_link_and_invalid_utf8_are_visible(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            subprocess.run(['git','init','-q',str(root)], check=True)
            (root/'README.md').write_text('[lost](missing.md)', encoding='utf8')
            (root/'bad.md').write_bytes(b'\xff')
            subprocess.run(['git','add','.'], cwd=root, check=True)
            result = docs_audit.audit(root)
            self.assertEqual(result['brokenLocalLinks'], [{'file':'README.md','target':'missing.md'}])
            self.assertEqual(result['invalidUtf8'], ['bad.md'])


if __name__ == '__main__':
    unittest.main()
