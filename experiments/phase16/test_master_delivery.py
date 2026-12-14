from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from PIL import Image

from master_delivery import export_master, folder_name, thumbnail_approval
from paths import read, save, sha
from topic import process, topic_id


class MasterDeliveryTest(unittest.TestCase):
    def setUp(self):
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.library = self.root/'Video'
        self.video = self.root/'master.mp4'
        self.video.write_bytes(b'verified master fixture')
        self.art = self.root/'thumbnail.png'
        Image.new('RGB', (90,160), 'navy').save(self.art)

    def export(self, title='Có băng ở đâu: Sao Thủy?!', **expected):
        return export_master(self.library, self.video, self.art, title,
                             **{'master_sha': sha(self.video), 'thumbnail_sha': sha(self.art), **expected})

    def test_copy_preserves_bytes_title_and_exact_files_on_retry(self):
        first = self.export()
        dest = Path(first['folder'])
        self.assertEqual(dest.name, 'Có băng ở đâu Sao Thủy!')
        self.assertEqual({p.name for p in dest.iterdir()}, {'video.mp4','thumbnail.png','title.txt'})
        self.assertEqual((dest/'title.txt').read_bytes(), 'Có băng ở đâu: Sao Thủy?!\n'.encode('utf8'))
        self.assertEqual((dest/'video.mp4').read_bytes(), self.video.read_bytes())
        before = (dest/'video.mp4').stat().st_mtime_ns
        self.assertEqual(self.export(), first)
        self.assertEqual((dest/'video.mp4').stat().st_mtime_ns, before)
        self.assertEqual(list(self.library.iterdir()), [dest])

    def test_collision_keeps_other_video_and_reuses_numbered_folder(self):
        first = Path(self.export()['folder'])
        old = sha(first/'video.mp4')
        self.video.write_bytes(b'different verified master fixture')
        second = Path(self.export()['folder'])
        self.assertEqual(second.name, first.name+' (2)')
        self.assertEqual(sha(first/'video.mp4'), old)
        self.assertEqual(Path(self.export()['folder']), second)

    def test_newly_approved_thumbnail_replaces_only_art_for_same_master(self):
        dest = Path(self.export()['folder'])
        before = (dest/'video.mp4').stat().st_mtime_ns
        Image.new('RGB', (90,160), 'green').save(self.art)
        self.assertEqual(Path(self.export()['folder']), dest)
        self.assertEqual(sha(dest/'thumbnail.png'), sha(self.art))
        self.assertEqual((dest/'video.mp4').stat().st_mtime_ns, before)

    def test_source_mismatch_and_failed_copy_leave_no_incomplete_package(self):
        with self.assertRaisesRegex(ValueError, 'Source files differ'):
            self.export(master_sha='incorrect')
        with patch('master_delivery.shutil.copyfile', side_effect=OSError('simulated copy failure')):
            with self.assertRaisesRegex(OSError, 'simulated copy failure'):
                self.export()
        self.assertEqual(list(self.library.iterdir()), [])
        self.assertFalse(list(self.root.glob('.tomhung-upload-*')))
        self.export()

    def test_windows_names_and_invalid_content(self):
        self.assertEqual(folder_name('LPT¹.txt'), '_LPT¹.txt')
        self.assertEqual(folder_name('Trái Đất...  '), 'Trái Đất')
        self.assertLessEqual(len(folder_name('🪐'*120, ' (2)').encode('utf-16-le')), 400)
        with self.assertRaisesRegex(ValueError, 'one non-empty line'):
            self.export('Mặt Trăng\n#Shorts')
        Image.new('RGB', (90,90)).save(self.art)
        with self.assertRaisesRegex(ValueError, '9:16 PNG'):
            self.export()

    def test_master_entrypoint_reuses_verified_master_and_blocks_stale_art(self):
        title = 'Có băng ở đâu?'
        slug = topic_id(title)+'-lemo'
        out = self.root/'out'
        cache = self.root/'cache'
        folder = out/('cosmic-tomhung-'+slug)
        master = folder/(slug+'-1080x1920.mp4')
        official = folder/'thumbnail'/'thumbnail.png'
        approval = {'previewSha256': 'fixture-preview', 'semanticSha256': 'fixture-semantic', 'autoPublishAllowed': False}
        save(cache/'topics'/slug/'topic.json', {'thumbnailDirector': True})
        save(official.with_name('thumbnail-qa.json'),
             {'status': 'PASS', 'previewSha256': approval['previewSha256'], 'imageSha256': sha(self.art)})
        official.write_bytes(self.art.read_bytes())
        master.write_bytes(self.video.read_bytes())
        receipt = {**approval, 'masterSha256': sha(master), 'bytes': master.stat().st_size,
                   'visualBackend': 'lemo-native', 'resolution': [1080,1920], 'fps': 30}
        save(folder/'master-receipt.json', receipt)
        gate = folder/'master-music-license-gate.json'
        save(gate, {'status': 'PASS', 'previewSha256': sha(master), 'mixedPreviewVerified': True})
        cover = official.with_name('cover-frame.json')
        save(cover, {'masterSha256': sha(master)})
        save(folder/'delivery-manifest.json', {'files': {'thumbnail/cover-frame.json': {'sha256': sha(cover)}}})
        options = SimpleNamespace(stage='master', visual_backend='lemo-native')
        approve = SimpleNamespace(stage='approve', visual_backend='lemo-native', sha256=approval['previewSha256'],
                                  title=title, by='fixture reviewer', thumbnail_sha256='obsolete')
        with (patch('topic.OUT', out), patch('topic.CACHE', cache), patch('topic.library_root', return_value=self.library),
              patch('topic.release_preflight', return_value=approval), patch('topic.render_verified_master') as render):
            with self.assertRaisesRegex(ValueError, 'HUMAN_REVIEW_PENDING'):
                process(title, options)
            with self.assertRaisesRegex(ValueError, 'viewed 9:16 thumbnail'):
                process(title, approve)
            approve.thumbnail_sha256 = sha(official)
            process(title, approve)
            process(title, options)
            process(title, options)
            render.assert_not_called()
            self.assertEqual(read(folder/'master-export.json')['files']['video.mp4']['sha256'], sha(master))
            self.assertEqual(len(list(self.library.iterdir())), 1)
            save(gate, {'status': 'PASS', 'previewSha256': 'different master', 'mixedPreviewVerified': True})
            with self.assertRaisesRegex(ValueError, 'MASTER_MUSIC_LICENSE_GATE_BLOCKED'):
                process(title, options)
            Image.new('RGB', (90,160), 'orange').save(official)
            with self.assertRaisesRegex(ValueError, 'must pass QA'):
                process(title, options)
            save(official.with_name('thumbnail-qa.json'),
                 {'status': 'PASS', 'previewSha256': approval['previewSha256'], 'imageSha256': sha(official)})
            self.assertEqual(thumbnail_approval(folder, approval['previewSha256']), sha(official))
            with self.assertRaisesRegex(ValueError, 'Approve the current'):
                process(title, options)


if __name__ == '__main__':
    unittest.main()
