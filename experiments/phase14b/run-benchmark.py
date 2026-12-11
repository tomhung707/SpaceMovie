"""Measure one experimental render at a time on the local machine."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time

here=Path(__file__).resolve().parent
studio=here.parents[3]
run=studio/'.cache/phase14b-run'
out=studio/'out/phase14b-review'
try:
    import psutil
except ImportError:
    psutil=None

for route in sys.argv[1:] or ('rings','hole','universe','reel'):
    log=run/f'{route}-capture.log'
    if route.startswith('cal-'):
        command=['node',str(here/('render.mjs' if route=='cal-C' else 'calibrate.mjs')),
                 'calibration' if route=='cal-C' else route[-1]]
    else:
        mode=['gallery'] if route=='gallery' else ['full',route]
        command=['node',str(here/'render.mjs'),*mode]
    clock=time.perf_counter()
    peak=0
    with log.open('w',encoding='utf-8') as stream:
        process=subprocess.Popen(command,cwd=here,stdout=stream,stderr=subprocess.STDOUT,
            env={**os.environ,'TEMP':str(run),'TMP':str(run)})
        while process.poll() is None:
            if psutil:
                try:
                    parent=psutil.Process(process.pid)
                    rss=0
                    for child in (parent,*parent.children(recursive=True)):
                        try:
                            rss+=child.memory_info().rss
                        except psutil.Error:
                            pass
                    peak=max(peak,rss)
                except psutil.Error:
                    pass
            time.sleep(.35)
    result={'route':route,'commandWallMs':round((time.perf_counter()-clock)*1000),
            'peakSampledTreeRssBytes':peak or 'NOT_AVAILABLE','exitCode':process.returncode}
    (out/f'{route}-process-metrics.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
    print(result,flush=True)
    if process.returncode:
        print(log.read_text(encoding='utf-8',errors='replace')[-2200:])
        sys.exit(process.returncode)
