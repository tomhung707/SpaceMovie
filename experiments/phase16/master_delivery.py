"""Copy verified local masters into the Windows upload library."""

import hashlib
from pathlib import Path
import re
import shutil
from tempfile import TemporaryDirectory
import unicodedata

from PIL import Image

from delivery import file_record
from paths import ROOT, read, route_lock, sha


FILES = {'video.mp4', 'thumbnail.png', 'title.txt'}
WINDOWS_INVALID = re.compile(r'[<>:"/\\|?*\x00-\x1f]')
WINDOWS_DEVICE = re.compile(r'CON|PRN|AUX|NUL|CONIN\$|CONOUT\$|(?:COM|LPT)[1-9¹²³]', re.IGNORECASE)


def library_root():
    return Path(read(ROOT/'memory/production-defaults.json')['productionRelease']['masterDeliveryRoot'])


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
    if {path.name for path in folder.iterdir()} != FILES:
        raise ValueError(f'Upload folder must contain exactly three files: {folder}')
    actual = {name: file_record(folder/name) for name in sorted(FILES)}
    if {name: row['sha256'] for name, row in actual.items()} != expected:
        raise OSError(f'SHA-256 mismatch in upload folder: {folder}')
    return actual


def export_master(root, video, thumbnail, title, *, master_sha, thumbnail_sha):
    """Call only after checking approval and the verified Full HD master receipt."""
    title = single_title(title)
    text = (title+'\n').encode('utf-8')
    expected = {'video.mp4': master_sha, 'thumbnail.png': thumbnail_sha,
                'title.txt': hashlib.sha256(text).hexdigest()}
    if sha(video) != master_sha or sha(thumbnail) != thumbnail_sha:
        raise ValueError('Source files differ from verified master or approved thumbnail')
    portrait_png(thumbnail)
    with route_lock('master-upload-library'):
        root.mkdir(parents=True, exist_ok=True)
        index = 1
        while True:
            target = root/folder_name(title, '' if index == 1 else f' ({index})')
            if not target.exists() and not target.is_symlink():
                existing = False
                break
            target_video = target/'video.mp4'
            if (target.is_dir() and not target.is_symlink() and not target.is_junction()
                    and target_video.is_file() and not target_video.is_symlink() and sha(target_video) == master_sha):
                existing = True
                break
            index += 1

        changed = FILES
        if existing:
            if {path.name for path in target.iterdir()} != FILES or any(
                    path.is_symlink() or not path.is_file() for path in target.iterdir()):
                raise ValueError(f'Existing upload folder contains unexpected files: {target}')
            if sha(target/'video.mp4') != master_sha:
                raise OSError(f'Existing upload video changed during verification: {target}')
            changed = {name for name in FILES-{'video.mp4'} if sha(target/name) != expected[name]}
        if changed:
            # Stage on the same volume so a new folder becomes visible in one rename.
            with TemporaryDirectory(prefix='.tomhung-upload-', dir=root.parent) as temporary:
                staged = Path(temporary)/'package'
                staged.mkdir()
                for name, source in (('video.mp4', video), ('thumbnail.png', thumbnail)):
                    if name in changed:
                        shutil.copyfile(source, staged/name)
                if 'title.txt' in changed:
                    (staged/'title.txt').write_bytes(text)
                if any(sha(staged/name) != expected[name] for name in changed):
                    raise OSError('Upload copy failed SHA-256 verification')
                if existing:
                    for name in changed:
                        (staged/name).replace(target/name)
                else:
                    staged.rename(target)
        return {'folder': str(target), 'title': title, 'autoPublishAllowed': False,
                'files': verified_package(target, expected)}
