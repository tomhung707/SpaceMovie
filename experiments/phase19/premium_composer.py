"""Independent Native poster compositor used by the standard thumbnail entry point."""
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess

from typography import ASSETS, CACHE, HERE, REGISTRY, ROOT, identity, verify_fonts
from paths import STUDIO, read, run, save, sha, route_lock
from native_backend import LOCK
from premium_qa import assess
from universal.director import SCHEMA as UNIVERSAL_SCHEMA,STUDY_SIZES,aspect_name,resolve,validate

PREMIUM=HERE/'premium'
LIBRARY=HERE.parent/'phase17a/lib'
CONCEPTS=PREMIUM/'concepts.json'
SCHEMA='phase19b-independent-art'


def resource_files(registry):
    sources={'index.html':PREMIUM/'index.html','premium-stage.mjs':PREMIUM/'stage.mjs',
             'premium-artwork.mjs':PREMIUM/'artwork.mjs','premium-poses.mjs':PREMIUM/'poses.mjs',
             'phase19-type.mjs':HERE/'type.mjs','phase19-registry.json':REGISTRY,
             'universal-art.mjs':HERE/'universal/art.mjs'}
    sources.update({'lib/'+name:LIBRARY/name for name in ('art.mjs','world.mjs','tomhung.mjs')})
    sources.update({'phase19-fonts/'+font['file']:ASSETS/font['file'] for font in registry['faces'].values()})
    return sources


def native_configuration():
    home=Path(os.environ.get('LEMO_OPUSCAR_HOME',STUDIO/'.cache/lemo-opuscar')).resolve()
    chrome=Path(os.environ.get('PLAYWRIGHT_CHROME','C:/Program Files/Google/Chrome/Application/chrome.exe'))
    if not chrome.is_file(): raise ValueError('Set PLAYWRIGHT_CHROME to an installed browser')
    os.environ.setdefault('PLAYWRIGHT_CHROME',str(chrome))
    commit=run('git','-C',home,'rev-parse','HEAD').decode().strip()
    dirty=run('git','-C',home,'status','--porcelain','--','core','package-lock.json','LICENSE','LICENSES','REUSE.toml')
    if commit!=LOCK['revision'] or dirty.strip(): raise ValueError('Pinned Lemo Native checkout is required')
    return home,{'revision':commit,'chromeSha256':sha(chrome),'node':run('node','--version').decode().strip()}


def render_art(concepts,output,size=(1080,1920),*,allow_negative=False):
    if size not in STUDY_SIZES:
        raise ValueError('Unrecognized thumbnail dimensions')
    if len({item['id'] for item in concepts})!=len(concepts) or any(not re.fullmatch('[A-Za-z0-9_-]+',item['id']) for item in concepts):
        raise ValueError('Thumbnail ids must be unique safe filenames')
    registry=verify_fonts()
    aspect=aspect_name(size)
    concepts=[{**resolve(concept),'aspect':aspect} for concept in concepts]
    if aspect!='9:16' and any(concept.get('schema')!=UNIVERSAL_SCHEMA for concept in concepts):
        raise ValueError('Non-portrait publishing requires a universal thumbnailArt plan')
    files=resource_files(registry)
    if any(concept.get('typographyProfile')=='v3.2' for concept in concepts):
        production=ROOT/'scripts/production'
        files['v31-premium-stage.mjs']=files['premium-stage.mjs']
        files['premium-stage.mjs']=production/'thumbnail-v2.mjs'
        files['typography-style.mjs']=production/'typography-style.mjs'
    lemo,runtime=native_configuration()
    key=identity([SCHEMA,concepts,size,runtime,{name:sha(source) for name,source in files.items()},
                  sha(PREMIUM/'capture.mjs'),sha(PREMIUM/'registry.json'),sha(HERE/'premium_qa.py')])
    store=CACHE/'premium-thumbnails'/key
    proof=store/'proof.json'
    with route_lock('premium-'+key):
        receipt=read(proof) if proof.is_file() else {}
        hit=bool(receipt) and all((store/name).is_file() and sha(store/name)==digest
                                  for name,digest in receipt['images'].items())
        if not hit:
            stage=store/'stage'
            for name,source in files.items():
                target=stage/name
                target.parent.mkdir(parents=True,exist_ok=True)
                shutil.copy2(source,target)
            request=store/'request.json'
            save(request,concepts)
            try:
                run('node',PREMIUM/'capture.mjs',lemo,stage,request,store,f'{size[0]}x{size[1]}',seconds=230)
            except subprocess.CalledProcessError as e:
                raise RuntimeError(e.stderr.decode('utf8',errors='replace')[-3600:]) from e
            visual=read(store/'inspection.json')
            results=[assess(store,item,row) for item,row in zip(concepts,visual,strict=True) if not item.get('poseGallery')]
            products=[item['id']+ext for item in concepts for ext in (('.png',) if item.get('poseGallery') else ('.png','.jpg'))]
            receipt={'schema':SCHEMA,'cacheKey':key,'results':results,'assetRegistrySha256':sha(PREMIUM/'registry.json'),
                     'aspect':aspect,'images':{name:sha(store/name) for name in products}}
        failures={row['id']:row['failures'] for row in receipt['results'] if row['status']!='PASS'}
        if failures and not allow_negative:
            raise ValueError('Premium Thumbnail QA failed: '+json.dumps(failures,ensure_ascii=False))
        if not hit: save(proof,receipt)
        output.mkdir(exist_ok=True,parents=True)
        for name in receipt['images']:
            shutil.copy2(store/name,output/name)
    return {**receipt,'cacheHit':hit}


def topic_art(title):
    needle=title.casefold()
    if 'hai mặt trời' in needle:return 'binary-dusk'
    if 'rơi' in needle and 'sao mộc' in needle:return 'jupiter-descent'
    if 'nhảy' in needle and ('trăng' in needle or 'trọng lực' in needle):return 'lunar-jump'
    if 'hoàng hôn' in needle and 'sao hỏa' in needle:return 'mars-sunset'
    if 'sao kim' in needle and ('năm' in needle or 'ngày' in needle):return 'venus-birthday'
    if 'sao thiên vương' in needle and ('đêm' in needle or '42' in needle):return 'uranus-time-window'
    if 'sao thủy' in needle and ('băng' in needle or '430' in needle):return 'mercury-shadow-crater'
    if 'mặt trăng' in needle and ('rời' in needle or 'xa' in needle):return 'moon-tape'
    return 'generic'


def choose_art(hook,base,editorial,recent):
    authored=editorial.get('thumbnailArt')
    if authored:
        if authored.get('schema')==UNIVERSAL_SCHEMA:
            validate(authored,editorial if editorial.get('sources') else None)
            return {**base,**authored,'id':base['id'],'art':UNIVERSAL_SCHEMA,'layout':authored['composition']}
        if not isinstance(authored,dict) or set(authored)-{'art','lines','marks','arrangement','pose','world','science','sceneIntent'}:
            raise ValueError('Thumbnail art plan contains unsupported parameters')
        return {**base,**authored,'layout':authored.get('arrangement',authored.get('art','generic'))}
    title=hook['topic'] if hook.get('topic') else hook['title']
    art=topic_art(title)
    if art!='generic':return {**base,'art':art,'layout':art}
    art_order=[base['layout'],'orbit','close','above','ground']
    variant_index=max(0,base.get('conceptRank',1)-1)
    rotated=art_order[variant_index:]+art_order[:variant_index]
    available=[a for a in rotated if a in ('orbit','close','above','ground')]
    arrangement=next((a for a in available if 'generic-'+a not in recent),available[0])
    palette=['#73D8FF','#EC9A67','#9BCDFD','#61E4DB']
    color=palette[int(hashlib.sha256(title.encode()).hexdigest()[:4],16)%len(palette)]
    return {**base,'art':'generic','layout':'generic-'+arrangement,'arrangement':arrangement,
            'pose':('shocked','curious','pointing')[variant_index%3],'accent':color}
