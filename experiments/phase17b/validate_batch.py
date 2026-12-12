"""Reproduce the five Phase 17B validation topics through the normal Studio CLI."""
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sys.path.insert(0,str(HERE.parent/'phase16'))
from paths import CACHE, read, save
from topic import topic_id


def provision(directory):
    editorial=directory/'editorial.json'
    title=read(editorial)['topic']
    cli=[sys.executable,'-X','utf8',str(HERE.parent/'phase16/topic.py')]
    subprocess.run([*cli,'init',title],cwd=ROOT,check=True,timeout=40)
    ticket=CACHE/'topics'/(topic_id(title)+'-lemo')
    shutil.copy2(editorial,ticket/'editorial.json')
    if (directory/'film.mjs').exists():
        shutil.copy2(directory/'film.mjs',ticket/'film.mjs')
    return title,cli,ticket


def campaign(stage, episodes):
    failures=[]
    for folder in episodes:
        start=time.perf_counter()
        title,cli,ticket=provision(folder)
        rc=0
        if stage!='init':
            try:
                rc=subprocess.run([*cli,stage,title],cwd=ROOT,timeout=1250).returncode
            except subprocess.TimeoutExpired:
                rc=124
        runs=ticket/'campaign-receipts'
        runs.mkdir(exist_ok=True)
        save(runs/f'{time.time_ns()}-{stage}.json',{'episode':folder.name,'stage':stage,'wallSeconds':round(time.perf_counter()-start,3),
           'exitCode':rc,'pid':os.getpid()})
        if rc:failures.append(folder.name)
    if failures:
        print('Retry independently: '+', '.join(failures),file=sys.stderr)
    return bool(failures)


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('stage',choices=['init','voice','plan','preview','resume'])
    p.add_argument('episode',nargs='*')
    args=p.parse_args()
    directories={d.name:d for d in sorted((HERE/'episodes').iterdir()) if (d/'editorial.json').is_file()}
    picked=args.episode or ['02-ant-size',*[d for d in directories if d!='02-ant-size']]
    if set(picked)-directories.keys():p.error('Unknown validation episode')
    raise SystemExit(campaign(args.stage,[directories[n] for n in picked]))
