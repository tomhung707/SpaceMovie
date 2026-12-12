"""Bounded preview rendering, checkpoints and named output directories."""
from pathlib import Path
import os
import sys
from prepare import ROOT,HERE,CACHE,REVIEW
os.environ['PHASE_SCENE_CACHE']=str(CACHE)
sys.path.insert(0,str(HERE.parent/'phase14c'))
from measure import measured
def render(name,spec,timeline,audio=None,folder=REVIEW):
    os.environ.update(PHASE14C_OUT=str(folder),PHASE_SCENE_BROWSER_ROOT=str(HERE),PHASE14C_WEB=str(CACHE/('web-'+name)))
    args=['node',str(HERE.parent/'phase14c/studio.mjs'),'render',str(spec),str(timeline),name]
    if audio:args.append(str(audio))
    return measured('render-'+name,600,args)
if __name__=='__main__':
    name,spec,timeline,*audio=sys.argv[1:]
    raise SystemExit(render(name,spec,timeline,*audio))

