"""Check backward compatibility using isolated copies, without touching the approved videos."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent))
from premium_composer import render_art
from premium_qa import changes,pixels
from paths import read,save,sha

ROOT=HERE.parents[2]
RESOURCE=Path(os.environ['TOMHUNG_RESOURCE_ROOT'])
OUT=RESOURCE/'out/phase19c-review'
LOCAL=Path(os.environ['TOMHUNG_TOPIC_CACHE'])
OLD=RESOURCE/'out/phase19b-review'

def invoke(environment,*args):
    return subprocess.run([sys.executable,'-X','utf8',str(ROOT/'experiments/phase16/topic.py'),*args],
                          cwd=ROOT,env=environment,capture_output=True,text=True,encoding='utf8',timeout=120,check=True).stdout

def run():
    plans=read(OLD/'thumbnail-art-plans.json')[:5]
    with tempfile.TemporaryDirectory(dir=LOCAL) as scratch:
        root=Path(scratch)
        targets=root/'portfolios'
        report=render_art(plans,targets)
        # Compare decoded pixels since browser antialiasing can vary by a rounding level.
        matches=[]
        for row in plans:
            name=row['id']
            original=OLD/'thumbnails'/(name+'.png')
            delta=changes(pixels(original),pixels(targets/original.name))
            mean=float(delta.mean())
            assert mean<.02 and int(delta.max())<=3,(name,mean,delta.max())
            matches.append({'phase19bEpisode':name,'sha256':sha(original),'maxChannelDelta':int(delta.max()),'meanChannelDelta':mean})
        case=RESOURCE/'out/deliveries/batches/vu-tru-bi-an-batch-01-final/02-sao-hoa'
        title=read(case/'hook-plan.json')['topic']
        slug='topic-'+hashlib.sha256(title.encode()).hexdigest()[:10]+'-lemo'
        cache=root/'cache'
        deliveries=root/'delivery'
        ticket=cache/'topics'/slug/'topic.json'
        save(ticket,{'topic':title,'id':slug,'stage':'PREVIEW_RENDERED','visualBackend':'lemo-native',
                     'typographyProfile':'v3.0','thumbnailDirector':True,'autoPublishAllowed':False})
        initial=sha(ticket)
        dest=deliveries/('cosmic-tomhung-'+slug)
        shutil.copytree(case,dest,ignore=shutil.ignore_patterns('*.zip','approval.json'))
        environment={**os.environ,'TOMHUNG_TOPIC_CACHE':str(cache),'TOMHUNG_TOPIC_OUT':str(deliveries)}
        invoke(environment,'init',title)
        assert sha(ticket)==initial and read(ticket)['typographyProfile']=='v3.0'
        checked=('preview.mp4','master-audio.m4a','subtitles.srt','checkpoint.json')
        before={name:sha(dest/name) for name in checked}
        invoke(environment,'thumbnail-only',title)
        assert before=={name:sha(dest/name) for name in checked}
        assert read(dest/'thumbnail/thumbnail-spec.json')['artPlanProfile']=='legacy-template'
    save(OUT/'thumb-legacy-compatibility.json',{'status':'PASS','phase19bPortraitsRevalidated':matches,
         'legacyTicketProfile':'v3.0','legacyThumbnailOnlyPreservesPreviewAndAudio':True,'initKeepsExistingTicketProfile':True,
         'nativeRendererUsedForComparisons':report['schema']})

if __name__=='__main__':run()
