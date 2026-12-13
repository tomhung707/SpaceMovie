"""Exercise the production CLI with isolated copies of previously verified Native inputs."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
from time import perf_counter

from PIL import Image

STUDIO_ROOT=Path(__file__).resolve().parents[2]


def hash_file(path):
    with path.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()


def read(path):
    return json.loads(path.read_text(encoding='utf8'))


def verify(resource, report):
    cache=STUDIO_ROOT/'.cache'/'phase19-verification'
    cache.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(dir=cache,ignore_cleanup_errors=True) as directory:
        base=Path(directory)
        env={**os.environ,'TOMHUNG_RESOURCE_ROOT':str(resource),'TOMHUNG_TOPIC_CACHE':str(base/'cache'),
             'TOMHUNG_TOPIC_OUT':str(base/'out'),
             'TOMHUNG_SCORE_ROOT':str(resource/'.cache/tomhung-production/music'),
             'TOMHUNG_MIX_STORAGE':str(resource/'.cache/tomhung-production/mix-storage'),
             'PLAYWRIGHT_CHROME':os.environ.get('PLAYWRIGHT_CHROME','C:/Program Files/Google/Chrome/Application/chrome.exe')}

        def invoke(command,*topics,expected=0):
            result=subprocess.run([sys.executable,'-X','utf8',str(STUDIO_ROOT/'experiments/phase16/topic.py'),command,*topics],
                                  env=env,cwd=STUDIO_ROOT,capture_output=True,text=True,encoding='utf8',timeout=160)
            if result.returncode!=expected: raise RuntimeError(result.stderr or result.stdout)
            return result

        titles=['Kiểm thử Sao Kim Phase 19','Kiểm thử Sao Hỏa Phase 19']
        invoke('init',*titles)
        invoke('init','Kiểm thử font ứng viên Phase 19','--typography-candidate')
        route=base/'cache/topics'
        tickets=[read(path/'topic.json') for path in route.iterdir()]
        assert all(t['thumbnailDirector'] for t in tickets)
        assert sorted(t['typographyProfile'] for t in tickets)==['phase19-candidate','v3.0','v3.0']
        artifacts=[]
        source=resource/'out/deliveries/batches/vu-tru-bi-an-batch-01-final'
        for name,title in zip(('01-sao-kim','02-sao-hoa'),titles,strict=True):
            ticket=next(t for t in tickets if t['topic']==title)
            dest=base/'out'/('cosmic-tomhung-'+ticket['id'])
            shutil.copytree(source/name,dest,ignore=shutil.ignore_patterns('*.zip','approval.json'))
            artifacts.append(dest)
        protected={folder:{f:hash_file(folder/f) for f in ('preview.mp4','master-audio.m4a','checkpoint.json',
                    'subtitles.srt','display-captions.srt','audio-qa-v2-report.json')} for folder in artifacts}
        started=perf_counter()
        invoke('thumbnail-only',*titles)
        cold=perf_counter()-started
        assert all(read(folder/'thumbnail/thumbnail-qa.json')['cacheHit'] is False for folder in artifacts)
        started=perf_counter()
        invoke('thumbnail-only',*titles)
        warm=perf_counter()-started
        assert all(read(folder/'thumbnail/thumbnail-qa.json')['cacheHit'] is True for folder in artifacts)
        invoke('thumbnail-variants',titles[0])
        assert len(list((artifacts[0]/'thumbnail').glob('*.png')))==3
        assert 'thumbnail/variant-2.png' in read(artifacts[0]/'delivery-manifest.json')['files']
        invoke('thumbnail-only',titles[0])
        assert (artifacts[0]/'thumbnail/variant-2.png').is_file()
        assert 'thumbnail/variant-2.png' not in read(artifacts[0]/'delivery-manifest.json')['files']
        invoke('thumbnail',titles[0],'--thumbnail-2160')
        with Image.open(artifacts[0]/'thumbnail-2160/thumbnail.png') as image:
            assert image.size==(2160,3840)
        blocked=invoke('master-preflight',titles[0],expected=1)
        assert 'HUMAN_REVIEW_PENDING' in blocked.stderr
        assert all(not (folder/'approval.json').exists() for folder in artifacts)
        for folder,files in protected.items():
            assert {f:hash_file(folder/f) for f in files}==files
            manifest=read(folder/'delivery-manifest.json')
            assert manifest['previewSha256']==files['preview.mp4']
            assert all(name in manifest['files'] for name in ('thumbnail/thumbnail.png','thumbnail/thumbnail.jpg',
                       'thumbnail/thumbnail-spec.json','thumbnail/thumbnail-qa.json','thumbnail/cover-frame.json'))
        batch=list((base/'out/batches').glob('*/review-lite.zip'))
        assert len(batch)==1 and batch[0].stat().st_size<5_000_000
        result={'status':'PASS','batchSize':2,'newTicketDefaults':True,'candidateIsOptIn':True,
                'thumbnailCacheColdSeconds':round(cold,3),'thumbnailCacheWarmSeconds':round(warm,3),
                'batchZipBytes':batch[0].stat().st_size,'Native2160x3840':True,'variants':3,
                'audioPreviewCaptionsCheckpointPreserved':True,'onlyCurrentThumbnailEvidenceInManifest':True,
                'approvalGate':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False}
        report.parent.mkdir(parents=True,exist_ok=True)
        report.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
        print(json.dumps(result,ensure_ascii=False))


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('resource',type=Path)
    parser.add_argument('report',type=Path)
    args=parser.parse_args()
    verify(args.resource.resolve(),args.report)
