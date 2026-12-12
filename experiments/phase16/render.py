"""Run the Phase 15 renderer with Phase 16 staging and caption traces."""
from pathlib import Path
import os
import sys
from paths import HERE,CACHE,OUT,measured

def render(name,spec,timeline,audio=None,out=OUT,stage=None):
    out.mkdir(parents=True,exist_ok=True)
    os.environ.update(PHASE14C_OUT=str(out),PHASE_SCENE_BROWSER_ROOT=str(HERE),PHASE14C_WEB=str(CACHE/('web-'+name)))
    args=['node',str(HERE.parent/'phase14c/studio.mjs'),'render',str(spec),str(timeline),name]
    if audio:args.append(str(audio))
    return measured(stage or 'render-'+name,630,args)

if __name__=='__main__':
    name,spec,timeline,out,*optional=sys.argv[1:]
    raise SystemExit(render(name,spec,timeline,optional[0] if optional else None,Path(out)))

