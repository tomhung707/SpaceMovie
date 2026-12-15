"""Copy verified local video packages into the Windows delivery libraries."""

import hashlib
import os
from pathlib import Path
import re
import shutil
from tempfile import TemporaryDirectory
import unicodedata

from PIL import Image

from delivery import file_record
from paths import ROOT, read, route_lock, sha


WINDOWS_INVALID = re.compile(r'[<>:"/\\|?*\x00-\x1f]')
WINDOWS_DEVICE = re.compile(r'CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|(?:COM|LPT)[1-9¹²³]', re.IGNORECASE)


def library_root():
    return Path(read(ROOT/'memory/production-defaults.json')['productionRelease']['masterDeliveryRoot'])


def review_root():
    configured=read(ROOT/'memory/production-defaults.json')['productionRelease']['previewDeliveryRoot']
    return Path(os.environ.get('TOMHUNG_PREVIEW_EXPORT_ROOT',configured))


def single_title(value):
    title = value.strip()
    if not title or title.splitlines() != [title] or '\x00' in title:
        raise ValueError('The upload title must be one non-empty line')
    return title


def folder_name(title, suffix=''):
    name = WINDOWS_INVALID.sub('', unicodedata.normalize('NFC', title)).strip().rstrip('. ')
    name = name or 'Video'
    if WINDOWS_DEVICE.fullmatch(name.split('.', 1)[0].rstrip(' ')):
        name = '_' + name
    # Keep the three leaf paths within the ordinary Windows path limit.
    limit = (200-len(suffix))*2
    name = name.encode('utf-16-le')[:limit].decode('utf-16-le', errors='ignore').rstrip('. ')
    return name + suffix


def portrait_png(path):
    with Image.open(path) as image:
        if image.format != 'PNG' or image.width*16 != image.height*9:
            raise ValueError('The approved thumbnail must be a 9:16 PNG')
        image.verify()


def thumbnail_approval(folder, preview_sha):
    thumbnail = folder/'thumbnail'/'thumbnail.png'
    report = read(thumbnail.with_name('thumbnail-qa.json'))
    digest = sha(thumbnail)
    if report.get('status') != 'PASS' or report.get('previewSha256') != preview_sha or report.get('imageSha256') != digest:
        raise ValueError('The 9:16 thumbnail must pass QA for the current preview')
    portrait_png(thumbnail)
    return digest


def verify_master_music(folder, digest):
    gate = read(folder/'master-music-license-gate.json')
    if gate.get('status') != 'PASS' or gate.get('previewSha256') != digest or not gate.get('mixedPreviewVerified'):
        raise ValueError('MASTER_MUSIC_LICENSE_GATE_BLOCKED')


def verified_package(folder, expected):
    if {path.name for path in folder.iterdir()} != set(expected):
        raise ValueError(f'Upload folder must contain exactly three files: {folder}')
    actual = {name: file_record(folder/name) for name in sorted(expected)}
    if {name: row['sha256'] for name, row in actual.items()} != expected:
        raise OSError(f'SHA-256 mismatch in upload folder: {folder}')
    return actual


def export_master(root, video, thumbnail, title, *, master_sha, thumbnail_sha):
    """Call only after checking approval and the verified Full HD master receipt."""
    return export_package(root, video, thumbnail, title, 'video.mp4', master_sha, thumbnail_sha)


def export_preview(root, video, thumbnail, title, *, preview_sha, thumbnail_sha, previous=None):
    return export_package(root, video, thumbnail, title, 'preview.mp4', preview_sha, thumbnail_sha, previous)


def existing_video_sha(folder, name):
    path = folder/name
    if (folder.is_dir() and not folder.is_symlink() and not folder.is_junction()
            and path.is_file() and not path.is_symlink()):
        return sha(path)
    return None


def export_package(root, video, thumbnail, title, video_name, video_sha, thumbnail_sha, previous=None):
    title = single_title(title)
    text = (title+'\n').encode('utf-8')
    expected = {video_name: video_sha, 'thumbnail.png': thumbnail_sha,
                'title.txt': hashlib.sha256(text).hexdigest()}
    if sha(video) != video_sha or sha(thumbnail) != thumbnail_sha:
        raise ValueError('Source files differ from verified video or thumbnail')
    portrait_png(thumbnail)
    known = None
    if previous and previous.get('title') == title:
        prior_folder = Path(previous['folder'])
        if prior_folder.parent == root:
            known = (prior_folder, previous['files'][video_name]['sha256'])
    lock = 'master-upload-library' if video_name == 'video.mp4' else 'preview-review-library'
    with route_lock(lock):
        root.mkdir(parents=True, exist_ok=True)
        if known and existing_video_sha(known[0], video_name) not in (video_sha, known[1]):
            known = None
        index = 1
        while True:
            target = known[0] if known else root/folder_name(title, '' if index == 1 else f' ({index})')
            if not target.exists() and not target.is_symlink():
                stored = None
                break
            stored = existing_video_sha(target, video_name)
            if stored == video_sha or (known and stored == known[1]):
                break
            known = None
            index += 1

        changed = set(expected)
        if stored is not None:
            if {path.name for path in target.iterdir()} != set(expected) or any(
                    path.is_symlink() or not path.is_file() for path in target.iterdir()):
                raise ValueError(f'Existing upload folder contains unexpected files: {target}')
            if sha(target/video_name) != stored:
                raise OSError(f'Existing upload video changed during verification: {target}')
            changed = {name for name in expected if sha(target/name) != expected[name]}
        if changed:
            # Stage on the same volume so a new folder becomes visible in one rename.
            with TemporaryDirectory(prefix='.tomhung-upload-', dir=root.parent) as temporary:
                staged = Path(temporary)/'package'
                staged.mkdir()
                for name, source in ((video_name, video), ('thumbnail.png', thumbnail)):
                    if name in changed:
                        shutil.copyfile(source, staged/name)
                if 'title.txt' in changed:
                    (staged/'title.txt').write_bytes(text)
                if any(sha(staged/name) != expected[name] for name in changed):
                    raise OSError('Upload copy failed SHA-256 verification')
                if stored is not None:
                    for name in ('thumbnail.png', 'title.txt', video_name):
                        if name in changed:
                            (staged/name).replace(target/name)
                else:
                    staged.rename(target)
        return {'folder': str(target), 'title': title, 'autoPublishAllowed': False,
                'files': verified_package(target, expected)}
