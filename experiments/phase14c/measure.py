"""Run a bounded stage, stream progress to a log, and sample its process tree."""

import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time

import psutil

ROOT = Path(__file__).resolve().parents[2]
STUDIO = Path(os.environ.get('TOMHUNG_RESOURCE_ROOT') or ROOT.parent.parent).resolve()
CACHE = Path(os.environ.get('PHASE_SCENE_CACHE', STUDIO / '.cache/phase14c-run'))


def measured(name, seconds, argv):
    CACHE.mkdir(parents=True, exist_ok=True)
    start = time.perf_counter()
    peak = 0
    timed_out = False
    heartbeat = start + 15
    path = CACHE / (name + '.log')
    temp = CACHE / 'temp'
    temp.mkdir(exist_ok=True)
    env = {**os.environ, 'TEMP': str(temp), 'TMP': str(temp), 'HF_HOME': str(STUDIO / '.cache/huggingface'),
           'HF_HUB_OFFLINE': '1'}
    if argv[0].endswith('.cmd'):
        argv[0] = shutil.which(argv[0]) or argv[0]
    print(f'{name}: {path}', flush=True)
    with path.open('wb') as log:
        proc = subprocess.Popen(argv, cwd=ROOT, env=env, stdout=log, stderr=subprocess.STDOUT)
        while proc.poll() is None:
            processes = []
            try:
                p = psutil.Process(proc.pid)
                processes = [p, *p.children(recursive=True)]
            except psutil.Error:
                pass
            rss = 0
            for p in processes:
                try:
                    rss += p.memory_info().rss
                except psutil.Error:
                    continue
            peak = max(peak, rss)
            now = time.perf_counter()
            if now >= heartbeat:
                print(f'{name} running · {now-start:.0f}s · {path.stat().st_size} logged bytes', flush=True)
                heartbeat = now + 15
            if now - start > seconds:
                timed_out = True
                for p in reversed(processes):
                    try:
                        p.kill()
                    except psutil.Error:
                        continue
                proc.kill()
                proc.wait(timeout=12)
                break
            time.sleep(.4)
    result = {'stage': name, 'wallSec': round(time.perf_counter() - start, 3), 'exitCode': proc.returncode,
              'timedOut': timed_out, 'peakSampledTreeRssBytes': peak, 'log': path.name}
    (CACHE / (name + '.json')).write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(result, flush=True)
    if proc.returncode:
        print(path.read_bytes().decode('utf-8', errors='replace')[-3000:], flush=True)
    return proc.returncode


if __name__ == '__main__':
    stage, limit, *command = sys.argv[1:]
    raise SystemExit(measured(stage, int(limit), command))
