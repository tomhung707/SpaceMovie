"""Common topic entry point used by the experimental TomHưng skill."""
import argparse
import os
from pathlib import Path
import hashlib
import sys
import shutil
from paths import CACHE,HERE,ROOT,STUDIO,OUT,read,save,sha
from benchmark import route_lock
from originate import preview

def topic_id(title):
    return 'topic-'+hashlib.sha256(title.strip().encode('utf8')).hexdigest()[:10]

def process(title,stage):
    title=title.strip()
    slug=topic_id(title)
    folder=CACHE/'topics'/slug
    ticket=folder/'topic.json'
    if not ticket.exists():
        save(ticket,{'topic':title,'id':slug,'input':'topic-only','stage':'RESEARCH_PENDING','autoPublishAllowed':False})
    print(slug,title,flush=True)
    if stage=='init':return
    creative=folder/'editorial.json'
    if not creative.exists():
        raise RuntimeError('Skill needs to complete source verification and editorial input for '+slug)
    from originate import bounded
    os.environ['TOMHUNG_MIX_STORAGE']=str(CACHE/'mix-storage')
    with route_lock(slug):
        bounded(slug+'-direction',75,'node',HERE/'compile-topic.mjs',ticket,creative,OUT/'CHANNEL_MEMORY.json')
        preview(folder,slug,stage=='plan')
        if stage=='preview':
            result=STUDIO/'out/deliveries'/('phase16-'+slug)
            dest=OUT/'new'/slug
            dest.mkdir(parents=True,exist_ok=True)
            for file in result.iterdir():
                if file.is_file() and file.suffix in ('.mp4','.json','.md','.srt','.webp'):
                    shutil.copy2(file,dest/file.name)
            if (result/'asset-gallery').exists():
                shutil.copytree(result/'asset-gallery',dest/'asset-gallery',dirs_exist_ok=True)
            from certify import verify,local_bundle
            video=next(dest.glob('*.mp4'))
            evidence=verify(dest,video)
            source=ROOT/'out'/('cosmic-phase14c-phase16-original-'+slug)
            evidence['audioAlignment']=read(source/'audio-qa-v2-report.json')['alignmentConfidenceStatus']
            save(dest/'preview-evidence.json',evidence)
            local_bundle(dest)
            save(ticket,{'topic':title,'id':slug,'input':'topic-only','stage':'PREVIEW_RENDERED','autoPublishAllowed':False,
                'sha256':sha(next(dest.glob('*.mp4'))),'humanApproval':'HUMAN_REVIEW_PENDING'})

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('stage',choices=['init','plan','preview'])
    p.add_argument('topic',nargs='+')
    args=p.parse_args()
    for title in args.topic:process(title,args.stage)

