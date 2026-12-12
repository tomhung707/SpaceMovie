"""Restore only local ignored runtime fixtures into the isolated branch."""
from pathlib import Path
import shutil
import subprocess

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
STUDIO = ROOT.parents[1]
PRIOR = STUDIO / 'out/phase14d-worktree'
CACHE = STUDIO / '.cache/phase15-run'
REVIEW = STUDIO / 'out/phase15-review'

def prepare():
    CACHE.mkdir(parents=True, exist_ok=True)
    REVIEW.mkdir(parents=True, exist_ok=True)
    modules = ROOT / 'node_modules'
    if not modules.exists():
        subprocess.run(['powershell', '-NoProfile', '-Command',
                        "New-Item -Type Junction -Path node_modules -Target 'D:/animation-studio/node_modules'"],
                       cwd=ROOT, timeout=30, check=True)
    folders = ['public/sfx', 'public/ambience','public/bgm','public/audio/phase6b','public/audio/vo',
               'out/phase12/C-hybrid','out/cosmic-earth-stop-spin']
    fixtures = ['cosmic-d1-earth-marble','cosmic-d3-moon-tidal-lock','cosmic-earth-stop-spin',
                'cosmic-dieu-gi-xay-ra-neu-ban-roi-vao-ho-den','cosmic-tai-sao-tren-sao-kim-mot-vong-tu-quay-la']
    for rel in folders + ['projects/'+name for name in fixtures]:
        code = subprocess.run(['robocopy',str(PRIOR / rel),str(ROOT / rel),'/E','/XC','/XN','/XO','/R:1','/W:1'],
                              stdout=subprocess.DEVNULL,timeout=180).returncode
        if code >= 8:
            raise RuntimeError(f'{rel}: robocopy {code}')
    shutil.copy2(PRIOR / 'out/demo-preview.mp4', ROOT / 'out/demo-preview.mp4')
if __name__ == '__main__':
    prepare()

