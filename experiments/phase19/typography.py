"""Experimental Native typography and thumbnails. Legacy film identity stays unchanged."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import unicodedata

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'phase16'))
from paths import CACHE, ROOT, read, run, save, sha, route_lock
from native_backend import NativeFilm

ASSETS = ROOT / 'assets/fonts/phase19'
REGISTRY = ASSETS / 'registry.json'
THUMB_FILES = ('thumbnail.png','thumbnail.jpg','thumbnail-spec.json','thumbnail-qa.json','cover-frame.json')


def verify_fonts():
    registry = read(REGISTRY)
    for face in registry['faces'].values():
        for key in ('file', 'licenseFile'):
            expected = face['sha256' if key == 'file' else 'licenseSha256']
            data = ASSETS / face[key]
            if not data.is_file() or sha(data) != expected:
                raise ValueError(f'Missing or changed local Phase 19 asset {face[key]}')
    return registry


class TypographyFilm(NativeFilm):
    def __init__(self, film, storage):
        self.typography = verify_fonts()
        super().__init__(film, storage)

    def sources(self):
        files = super().sources()
        files['base-stage.mjs'] = files['stage.mjs']
        files.update({'stage.mjs':HERE/'stage.mjs','phase19-type.mjs':HERE/'type.mjs',
                      'phase19-semantic.mjs':HERE/'semantic.mjs',
                      'phase19-registry.json':REGISTRY})
        for font in self.typography['faces'].values():
            files['phase19-fonts/'+font['file']] = ASSETS/font['file']
        return files

    def prepare(self, timeline, output):
        scene = super().prepare(timeline, output)
        # Include font and bridge bytes if rasterized appearance changes without a markup change.
        current = scene['path']/'inspection.json'
        key = scene['key']
        salted = scene['path']/'phase19-inspected.json'
        with route_lock('phase19-'+key):
            if not salted.exists():
                data = read(current)
                style_key=identity({name:digest for name,digest in self.identity()['source'].items()
                                    if name.startswith('phase19-') or name=='stage.mjs'})
                data['shotHashes'] = {shot:hashlib.sha256((digest+style_key).encode()).hexdigest()
                                      for shot,digest in data['shotHashes'].items()}
                save(current, data)
                save(salted, {'sceneKey':key})
        return scene


def prepare_art(film, timeline, location):
    """Stage the same Native film for still capture without changing timed render evidence."""
    location.mkdir(parents=True,exist_ok=True)
    for name,source in film.sources().items():
        target=location/name
        target.parent.mkdir(parents=True,exist_ok=True)
        if not target.is_file() or sha(target)!=sha(source):
            shutil.copy2(source,target)
    save(location/'timing.json',timeline)


def identity(data):
    return hashlib.sha256(json.dumps(data,sort_keys=True,ensure_ascii=False).encode()).hexdigest()


def capture(film, timeline, concepts, output, size):
    key = identity([film.identity(),timeline,concepts,size,sha(HERE/'capture.mjs')])
    cache = CACHE/'phase19-thumbnails'/key
    expected = [item['id']+ext for item in concepts for ext in (('.png',) if item.get('study') else ('.png','.jpg'))]
    with route_lock('thumbnails-'+key):
        receipt = cache/'receipt.json'
        records = read(receipt) if receipt.is_file() else {}
        hit = len(records)==len(expected)+1 and all((cache/name).is_file() and sha(cache/name)==records.get(name)
                                                   for name in expected+['native-capture-qa.json'])
        if not hit:
            prepare_art(film,timeline,cache/'stage')
            save(cache/'request.json',concepts)
            try:
                run('node',HERE/'capture.mjs',film.lemo,cache/'stage',cache/'request.json',cache,
                    f'{size[0]}x{size[1]}',seconds=150)
            except subprocess.CalledProcessError as error:
                raise RuntimeError(error.stderr.decode('utf8',errors='replace')[-1700:]) from error
            save(receipt,{name:sha(cache/name) for name in expected+['native-capture-qa.json']})
        output.mkdir(parents=True,exist_ok=True)
        for name in expected+['native-capture-qa.json']:
            shutil.copy2(cache/name,output/name)
    return {'key':key,'cacheHit':hit}


def headline(text, limit=7):
    chunks = unicodedata.normalize('NFC',text).upper().split()
    if len(chunks)>limit:
        # Prefer the author's compact headline and keep explicit number/unit pairs intact.
        units={'NĂM','NGÀY','GIÂY','PHÚT','CM','KM','°C','M'}
        if len(chunks)>limit and chunks[limit].rstrip('?!.,') in units and any(ch.isdigit() for ch in chunks[limit-1]):
            limit+=1
        chunks=chunks[:limit]
    if len(chunks)<=3 and sum(map(len,chunks))<=16:
        return [' '.join(chunks)]
    splits=[i for i in range(1,len(chunks)) if not (chunks[i-1][-1:].isdigit() and chunks[i].strip('?!.,') in {'NĂM','NGÀY','GIÂY','PHÚT','CM','KM','°C','M'})]
    if len(chunks)<2 or not splits:
        return [' '.join(chunks)]
    split=min(splits,key=lambda i:abs(len(' '.join(chunks[:i]))-len(' '.join(chunks[i:]))))
    return [' '.join(chunks[:split]),' '.join(chunks[split:])]


def choose_concepts(folder, channel=None):
    hook=read(folder/'hook-plan.json')
    timing=read(folder/'aligned-timeline.json')
    first=timing['shots'][0]
    last=timing['shots'][-1]
    first_end=first['globalEndFrame']
    default_frame=round((first_end-1)*.56)
    candidates=list(dict.fromkeys([
        hook.get('thumbnailHeadline') or ' '.join(hook.get('displayLines') or []) or hook['title'],
        ' '.join(hook.get('displayLines') or []),*hook.get('alternateTitles',[]),
        *(' '.join(c['displayLines']) for c in hook.get('candidates',[]) if c.get('displayLines')),
    ]))
    entries=read(channel).get('entries',[]) if channel else []
    recent={row.get('thumbnailLayout') for row in sorted(entries,key=lambda row:row.get('renderedAt',''))[-6:]}
    preferred=['scientific-paradox','impossible-situation','pov-experience','character-reaction']
    topic=hook['title'].casefold()
    if any(word in topic for word in ('nóng','băng','lạnh')):
        preferred.insert(0,'hot-vs-cold')
    elif any(word in topic for word in ('đêm','năm','thời gian')):
        preferred.insert(0,'time-progression')
    elif any(word in topic for word in ('lớn','nhỏ','xa','gần')):
        preferred.insert(0,'scale-comparison')
    layout=next((value for value in preferred if value not in recent),preferred[0])
    alternatives=[layout,*[value for value in ('mystery-reveal','character-reaction','giant-vs-tiny') if value!=layout]]
    lines=[]
    for text in candidates:
        if text and (result:=headline(text)) not in lines: lines.append(result)
    return [{'id':('thumbnail' if i==0 else f'variant-{i+1}'),'lines':lines[min(i,len(lines)-1)],
             'layout':alternatives[i],'frame':default_frame if i==0 else round((first_end-1)*(.32 if i==1 else .76)),
             'secondFrame':last['globalStartFrame']+(last['globalEndFrame']-last['globalStartFrame'])//2,
             'face':'b','conceptRank':i+1} for i in range(3)]


def render_thumbnail(folder, *, force=False, variants=False, size=(1080,1920), channel=None, master=None):
    from premium_composer import SCHEMA,choose_art,render_art
    from universal.director import ASPECTS,SCHEMA as universal_schema,aspect_name
    if size not in {*ASPECTS.values(),(2160,3840)}:
        raise ValueError('Select a supported thumbnail aspect or portrait 2160p')
    concepts=choose_concepts(folder,channel)
    target=folder/('thumbnail' if size==(1080,1920) else 'thumbnail-2160' if size==(2160,3840) else
                   'thumbnail-'+aspect_name(size).replace(':','x'))
    editorial_file=folder/'editorial.json'
    hook=read(folder/'hook-plan.json')
    editorial=read(editorial_file) if editorial_file.is_file() else {}
    entries=read(channel).get('entries',[]) if channel else []
    recent={entry.get('thumbnailLayout') for entry in sorted(entries,key=lambda row:row.get('renderedAt',''))[-6:]}
    universal=editorial.get('thumbnailArt',{}).get('schema')==universal_schema
    concepts=[choose_art(hook,base,editorial if i==0 or universal else {},recent) for i,base in enumerate(concepts)]
    if universal:
        for variant,offset in zip(concepts[1:],(-.075,.075),strict=True):
            variant['layers']=[{**layer,'x':max(-.28,min(1.28,layer['x']+offset))}
                               for layer in variant['layers']]
    if force:
        for concept in concepts: concept['regenerate']=os.urandom(8).hex()
    if (folder/'voice-performance.json').is_file():
        for concept in concepts: concept['typographyProfile']='v3.2'
    preview=folder/'preview.mp4'
    digest=sha(preview)
    if read(folder/'checkpoint.json')['previewSha256']!=digest:
        raise ValueError('Thumbnail source does not match the current preview checkpoint')
    spec=target/'thumbnail-spec.json'
    art_input=identity([hook,editorial.get('thumbnailArt')])
    if spec.is_file() and not force:
        previous=read(spec)
        if (previous.get('composer')==SCHEMA and not universal and previous.get('editorialSha256')==art_input
                and previous['previewSha256']==digest and previous['typographyRegistrySha256']==sha(REGISTRY)):
            concepts=previous['concepts']
    rendered=render_art(concepts if variants else concepts[:1],target,size)
    qa=rendered['results']
    primary=qa[0]
    phone=[]
    for w,h in ((360,640),(180,320)):
        scale=w/size[0]
        phone.append({'size':[w,h],'smallestHeadlineBoxPx':round(primary['minTitleBoxHeightPx']*scale,2)})
    save(spec,{'status':'HUMAN_REVIEW_PENDING','previewSha256':digest,'composer':SCHEMA,'editorialSha256':art_input,
        'artPlanProfile':universal_schema if universal else 'legacy-template',
        'concepts':concepts,'selected':concepts[0]['id'],'size':list(size),'typographyRegistrySha256':sha(REGISTRY)})
    save(target/'thumbnail-qa.json',{'status':'PASS','reviewStatus':'HUMAN_REVIEW_PENDING',
        'previewSha256':digest,'rendered':qa,'mobileMetrics':phone,**rendered,
        'imageSha256':sha(target/'thumbnail.png')})
    save(target/'cover-frame.json',{'previewSha256':digest,'recommendedCoverFrame':concepts[0]['frame'],
        'timestampSeconds':round(concepts[0]['frame']/30,3),'draftFromNativeHook':True,
        **({'masterSha256':sha(master)} if master else {})})
    return target
