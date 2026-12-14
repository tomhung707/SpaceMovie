"""Paths and bounded subprocess helpers for Phase 16."""
from pathlib import Path
from contextlib import contextmanager
import hashlib
import json
import msvcrt
import os
import subprocess
import sys
import time

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
STUDIO=Path(os.environ.get('TOMHUNG_RESOURCE_ROOT',ROOT)).resolve()
os.environ.setdefault('TOMHUNG_RESOURCE_ROOT',str(STUDIO))
OUT=Path(os.environ.get('TOMHUNG_TOPIC_OUT',ROOT/'out/deliveries')).resolve()
PRIOR=STUDIO/'out/phase15-review'
CACHE=Path(os.environ.get('TOMHUNG_TOPIC_CACHE',ROOT/'.cache/tomhung-production')).resolve()
PREVIOUS={'galaxies':'01-galaxies','mars':'02-mars','supernova':'03-supernova'}
NEW={'venus':'04-venus','vacuum':'05-vacuum','moonless':'06-moonless'}
ROUTES={**PREVIOUS,**NEW}
os.environ['PHASE_SCENE_CACHE']=str(CACHE)
sys.path.insert(0,str(HERE.parent/'phase14c'))
from measure import measured

@contextmanager
def route_lock(route):
    directory=CACHE/'locks'
    directory.mkdir(parents=True,exist_ok=True)
    with (directory/(route+'.lock')).open('a+b') as lock:
        deadline=time.monotonic()+700
        while True:
            lock.seek(0)
            try:
                msvcrt.locking(lock.fileno(),msvcrt.LK_NBLCK,1)
                break
            except OSError:
                if time.monotonic()>=deadline:raise RuntimeError('Another preview is still active for '+route)
                print(route,'waiting for existing preview',flush=True)
                time.sleep(8)
        try:
            yield
        finally:
            lock.seek(0)
            msvcrt.locking(lock.fileno(),msvcrt.LK_UNLCK,1)

def sha(path):
    with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

def checkout_text_fingerprints(expected, actual, files):
    matched=dict(actual)
    for key,path in files.items():
        wanted=expected.get(key)
        current=actual.get(key)
        if not wanted or not current or wanted==current:
            continue
        raw=path.read_bytes()
        lf=raw.replace(b'\r\n',b'\n')
        forms=(lf,lf.replace(b'\n',b'\r\n'))
        if hashlib.sha256(raw).hexdigest()==current and any(hashlib.sha256(form).hexdigest()==wanted for form in forms):
            matched[key]=wanted
    return matched

def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

def save(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    tmp=path.with_suffix(path.suffix+'.pending')
    tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    tmp.replace(path)

def run(exe,*argv,seconds=120):
    result=subprocess.run([exe,*map(str,argv)],cwd=ROOT,capture_output=True,timeout=seconds,check=True)
    return result.stdout

