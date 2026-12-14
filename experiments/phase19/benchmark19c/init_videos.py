"""Materialize the agent-authored editorial in ordinary v3.1 RC tickets."""
from hashlib import sha256
from pathlib import Path
import json
import os
import runpy
import shutil
import subprocess
import sys

from plans import ECLIPSE,ICE

HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[2]
CACHE=Path(os.environ['TOMHUNG_TOPIC_CACHE']).resolve()
recipes=runpy.run_path(str(HERE/'video-briefs.py'))
for plan,name in ((ECLIPSE,'eclipse'),(ICE,'ice')):
    topic=plan['topic']
    subprocess.run([sys.executable,'-X','utf8',str(ROOT/'experiments/phase16/topic.py'),'init',topic],
                   cwd=ROOT,check=True)
    key='topic-'+sha256(topic.encode()).hexdigest()[:10]+'-lemo'
    folder=CACHE/'topics'/key
    saved=json.loads((folder/'topic.json').read_text(encoding='utf8'))
    assert saved['topic']==topic and saved['typographyProfile']=='v3.1-rc'
    editorial=recipes[name]()
    editorial['thumbnailArt']=plan
    file=folder/'editorial.json'
    if not file.exists() or '--sync-editorial' in sys.argv:
        file.write_text(json.dumps(editorial,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
        shutil.copy2(HERE/(name+'-film.mjs'),folder/'film.mjs')
    print(key,name,flush=True)
