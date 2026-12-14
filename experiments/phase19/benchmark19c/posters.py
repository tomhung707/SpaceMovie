"""Render the blind draw with the frozen compositor and verify the delivered images."""
from pathlib import Path
import sys
from time import perf_counter

from plans import PLANS,save_plans

sys.path.insert(0,str(Path(__file__).resolve().parent.parent))
from premium_composer import render_art
from premium_qa import composition_pairs
from review19b import gallery
from paths import read,save,sha
from universal.director import ASPECTS,registry

ROOT=Path(sys.argv[1]).resolve()
OUT=ROOT/'out/phase19c-review'
draw=read(OUT/'blind-draw.json')
assert [(x['id'],x['topic']) for x in PLANS]==[(x['id'],x['topic']) for x in draw['topics']]
save_plans(OUT/'benchmark-art-plans.json',PLANS)
digest,registered=registry()
names=('Nhật thực hình khuyên','Băng nổi','Sóng biển phát sáng','Máu xanh bạch tuộc',
       'Ngón tay nhăn','Quầng sáng quanh trăng','Sạc không dây','Nếu băng chìm')

def render_set(name,size):
    target=OUT/'thumbnails'/name
    start=perf_counter()
    # Keep per-episode timing tied to one actual render or cache verification.
    items={}
    for original in PLANS:
        id_=original['id']
        before=perf_counter()
        result=render_art([original],target,size)
        items[id_]={'wallSeconds':round(perf_counter()-before,3),**result['results'][0],
                    'pngSha256':result['images'][id_+'.png'],'cacheHit':result['cacheHit']}
    return target,{'wallSeconds':round(perf_counter()-start,3),'results':items}

results={}
dirs={}
for aspect,size in ASPECTS.items():
    key=aspect.replace(':','x')
    dirs[aspect],results[aspect]=render_set(key,size)
phone,results['mobile']=render_set('mobile',(180,320))
gallery([(name,phone/(plan['id']+'.png'),None) for name,plan in zip(names,PLANS,strict=True)],4,(180,320),OUT/'gallery-mobile.jpg')
for orientation,ratios in [('portrait',['9:16','4:5','1:1']),('wide',['16:9'])]:
    tiles=[(f'{name} · {aspect}',dirs[aspect]/(plan['id']+'.png'),None)
           for name,plan in zip(names,PLANS,strict=True) for aspect in ratios]
    gallery(tiles,3 if orientation=='portrait' else 2,(222,330) if orientation=='portrait' else (384,216),OUT/f'gallery-aspects-{orientation}.jpg')

duplicates=composition_pairs({item['id']:dirs['9:16']/(item['id']+'.png') for item in PLANS})
assert not any(row['repeated'] for row in duplicates)
new_assets={key:sha(Path(__file__).resolve().parent.parent/'universal/registered'/(key+'.json')) for key in registered}
per_topic={}
encountered=set()
for item in PLANS:
    asset_ids=sorted({row['asset'] for row in item['layers'] if row.get('asset')})
    native=[a for a in asset_ids if a in digest['builtins']]
    poses=sorted({row['pose'] for row in item['layers'] if row.get('pose')})
    created=[a for a in asset_ids if a in registered and a not in encountered]
    reused=[a for a in asset_ids if a in encountered]
    encountered.update(asset_ids)
    per_topic[item['id']]={'topic':item['topic'],'assetsFromNativeLibrary':native,'assetsCreatedAndRegistered':created,
                          'registeredAssetsReusedFromEarlierBenchmark':reused,'posesReused':poses,
                          'composition':item['composition'],'genericFallback':False,'tokens':None,
                          'renderTimeByAspect':{k:v['results'][item['id']]['wallSeconds'] for k,v in results.items()}}
save(OUT/'asset-reuse-report.json',{'topics':per_topic,'registeredAssetChecksums':new_assets})
save(OUT/'thumbnail-qa.json',{'status':'PASS','technicalEvidence':results,'perceptualDuplicates':duplicates,
     'humanReviewStatus':'READY_FOR_HUMAN_APPROVAL','physicalPhoneTest':'NOT_RUN','autoPublishAllowed':False})
