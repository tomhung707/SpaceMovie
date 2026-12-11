"""Repeat the exact Comet render without replacing the review output."""

from run import CACHE, HERE, OUT, PRIOR, PREVIEWS, run
from inspect14d import digest, load, save

name='comet-B-phase14d'
destination=CACHE/'warm-preview'
donor=PRIOR/'out/cosmic-phase14c-comet/timeline.json'
source=PREVIEWS/'02-vi-sao-sao-choi-co-duoi.mp4'
assert run('comet-warm',145,['node',HERE.parent/'phase14c/studio.mjs','render',HERE/'specs/comet.json',donor,name,source],destination)==0
baseline=load(OUT/f'{name}-render.json')
resumed=load(destination/f'{name}-render.json')
assert resumed['cached']==baseline['totalFrames'] and resumed['captured']==0
assert baseline['sha256']==resumed['sha256']==digest(OUT/f'{name}.mp4')['sha256']
save(OUT/'warm-resume.json',{'baseline':baseline,'warm':resumed,'byteIdentical':True,
    'scope':'The same frame signatures and the cached picture encode were reused. AAC is copied from Phase 14C in both runs.'})
