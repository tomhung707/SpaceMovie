"""Render six camera reel previews through the integrated studio. Run from either experimental tree."""
import hashlib
import json
import subprocess
import sys
from pathlib import Path

HERE=Path(__file__).resolve().parent
STUDIO=HERE.parents[4]
INTEGRATED=STUDIO/'out/phase15-worktree'
SPECS=STUDIO/'.cache/phase15-run/camera-specs'
REVIEW=STUDIO/'out/phase15-review'
REELS=['zoom-focus','zoom-spatial','zoom-semantic','zoom-transition','advanced-zoom-reel','cinematic-camera-reel']

def render(name):
    if name not in REELS:
        raise ValueError(name)
    command=[sys.executable,'experiments/phase15/render.py',name,str(SPECS/(name+'-spec.json')),str(SPECS/(name+'-timeline.json'))]
    subprocess.run(command,cwd=INTEGRATED,timeout=650,check=True)
    video=REVIEW/(name+'.mp4')
    receipt=json.loads((REVIEW/(name+'-render.json')).read_text(encoding='utf8'))
    assert receipt['sha256']==hashlib.sha256(video.read_bytes()).hexdigest()
    timeline=json.loads((SPECS/(name+'-timeline.json')).read_text(encoding='utf8'))
    assert receipt['totalFrames']==timeline['totalFrames']
if __name__=='__main__':
    for reel in sys.argv[1:] or REELS:
        render(reel)
