"""Paths and bounded subprocess helpers for Phase 16."""
from pathlib import Path
import hashlib
import json
import os
import subprocess
import sys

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

def sha(path):
    with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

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

