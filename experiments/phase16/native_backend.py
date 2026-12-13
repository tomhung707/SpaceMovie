"""Use the pinned Lemo Native renderer with Studio's existing narration and delivery."""
from pathlib import Path
import hashlib
import json
import os
import re
import shutil
import time

from paths import HERE, STUDIO, measured, read, save, sha, run, route_lock

NATIVE = HERE.parent / 'phase17a'
LOCK = read(NATIVE / 'lemo-lock.json')
EVENT_ASSETS = {
    'jump': 'tomhung-compass-click',
    'landing': 'tomhung-land',
    'impact': 'cosmic-impact-soft',
    'zoom': 'cinematic-threshold-whoosh',
    'reveal': 'tomhung-science-reveal',
    'interaction': 'tomhung-compass-click',
    'text': 'tomhung-compass-click',
    'science': 'tomhung-science-reveal',
}


def sound_events(events, timeline):
    cues = []
    previous = -1
    for event in events:
        frame, kind = event['frame'], event['kind']
        motive = event['reason']
        if (type(frame) is not int or not 0 <= frame < timeline['totalFrames']
                or frame < previous or kind not in EVENT_ASSETS
                or not isinstance(motive, str) or not motive.strip()):
            raise ValueError('Invalid Native animation event')
        previous = frame
        shot = next(s for s in timeline['shots'] if s['globalStartFrame'] <= frame < s['globalEndFrame'])
        first, end = shot['globalStartFrame'], shot['globalEndFrame']
        at = (frame-first)/max(1, end-first-1)
        # The locked mixer uses n-1 as denominator and requires progress < 1.
        if at == 1:
            at = 1-1/(2*(end-first))
        cues.append({'shot': shot['id'], 'at': at, 'asset': EVENT_ASSETS[kind],
                     'gain': .27 if kind in ('impact', 'landing', 'reveal') else .21,
                     'pan': 0, 'motivation': motive})
    return cues


class NativeFilm:
    def __init__(self, film, storage):
        self.film = film
        self.storage = storage
        configured = os.environ.get('LEMO_OPUSCAR_HOME')
        self.lemo = Path(configured).resolve() if configured else STUDIO/'.cache/lemo-opuscar'
        if not film.is_file():
            raise ValueError('Author film.mjs in the initialized Native ticket')
        if not (self.lemo/'core/render/video.mjs').is_file():
            raise ValueError('Set LEMO_OPUSCAR_HOME to the pinned checkout in the Phase 17A quick start')
        commit = run('git','-C', self.lemo, 'rev-parse', 'HEAD').decode().strip()
        dirty = run('git','-C',self.lemo,'status','--porcelain','--','core','package-lock.json','LICENSE','LICENSES','REUSE.toml')
        if commit != LOCK['revision'] or dirty.strip():
            raise ValueError('Native checkout differs from the reviewed Lemo source')
        self.runtime = {}
        for name, expectation in LOCK['runtime'].items():
            current = sha(self.lemo/name)
            if current != expectation:
                raise ValueError('Pinned Native dependency differs: '+name)
            self.runtime[name] = current
        browser = os.environ.get('PLAYWRIGHT_CHROME')
        if not browser:
            default = Path('C:/Program Files/Google/Chrome/Application/chrome.exe')
            if default.is_file():
                os.environ['PLAYWRIGHT_CHROME'] = browser = str(default)
        if not browser or not Path(browser).is_file():
            raise ValueError('Set PLAYWRIGHT_CHROME to an existing local browser executable')
        self.runtime.update(node=run('node','--version').decode().strip(),
                            chromeSha256=sha(Path(browser)),
                            ffmpeg=run('ffmpeg','-version').decode().splitlines()[0])

    def sources(self):
        files = {p.relative_to(NATIVE).as_posix(): p for p in NATIVE.glob('lib/*.mjs')}
        for p in (self.film.parent/'film-modules').glob('*.mjs'):
            key = f'lib/{p.name}'
            if key in files:
                raise ValueError('Episode module would overwrite a reusable module: '+key)
            files[key] = p
        files.update({'index.html':NATIVE/'index.html','stage.mjs':NATIVE/'stage.mjs',
                      'film.mjs':self.film})
        return files

    def identity(self):
        sources = self.sources()
        return {'lemoCommit':LOCK['revision'],'runtime':self.runtime,
                'source':{name:sha(p) for name,p in sources.items()},
                'adapter':{p.name:sha(p) for p in [Path(__file__), NATIVE/'inspect.mjs', NATIVE/'asset-index.json']}}

    def prepare(self, timeline, output):
        ids = timeline['shots']
        if timeline['fps'] != 30 or not ids or ids[0]['globalStartFrame'] != 0:
            raise ValueError('Native needs the aligned 30 fps Studio timeline')
        if any(a['globalEndFrame'] != b['globalStartFrame'] for a,b in zip(ids, ids[1:])):
            raise ValueError('Native timeline must be contiguous')
        if ids[-1]['globalEndFrame'] != timeline['totalFrames']:
            raise ValueError('Native shots do not cover the aligned duration')
        timing = {'fps':30, 'totalFrames':timeline['totalFrames'],
                  'shots':[{k:s[k] for k in ('id','globalStartFrame','globalEndFrame','captionPages','captionAnchor')} for s in ids]}
        key = hashlib.sha256(json.dumps([self.identity(),timing],sort_keys=True,ensure_ascii=False).encode()).hexdigest()
        scene = self.storage/key
        with route_lock('lemo-'+key):
            scene.mkdir(parents=True,exist_ok=True)
            for name,path in self.sources().items():
                target=scene/name
                target.parent.mkdir(parents=True,exist_ok=True)
                if not target.exists() or sha(target)!=sha(path):
                    shutil.copy2(path,target)
            save(scene/'timing.json',timing)
            inspection=scene/'inspection.json'
            if not inspection.exists() or not (scene/'traces'/f"{timing['totalFrames']-1:05d}.json").is_file():
                started=time.perf_counter()
                if measured('native-inspect-'+key,150,['node',str(NATIVE/'inspect.mjs'),str(self.lemo),str(scene)]):
                    raise RuntimeError('Lemo Native inspection failed. See native-inspect-'+key+'.log')
                save(scene/'inspection-time.json',{'wallSeconds':round(time.perf_counter()-started,3)})
            proof=read(inspection)
            index={p['id']:p for p in read(NATIVE/'asset-index.json')['entries']}
            assets=[index[a] for a in proof['assets']]
            cues=sound_events(proof['events'],timeline)
            save(output/'native-events.json',{'fps':30,'events':proof['events'],'soundCues':cues})
            save(output/'native-visual-qa.json',{k:v for k,v in proof.items() if k!='events'})
            save(output/'asset-resolution.json',{'visualBackend':'lemo-native','modules':assets,
                 'sourceSha256':self.identity()['source']})
            shutil.copy2(self.film,output/'film.mjs')
            if (self.film.parent/'film-modules').is_dir():
                for path in (self.film.parent/'film-modules').glob('*.mjs'):
                    local=output/'film-modules'/path.name
                    local.parent.mkdir(parents=True,exist_ok=True)
                    shutil.copy2(path,local)
        return {'key':key,'path':scene,'timeline':timing,'cues':cues}

    def render(self, scene, audio, output, *, workers=4, resolution=(540,960)):
        if resolution not in ((540,960),(1080,1920)):
            raise ValueError('Native production supports portrait preview or Full HD only')
        size=f'{resolution[0]}x{resolution[1]}'
        picture=scene['path']/f'picture-{size}.mp4'
        elapsed=0
        shot_results=[]
        with route_lock('lemo-'+scene['key']):
            receipt=picture.with_suffix('.json')
            cached=picture.is_file() and receipt.is_file() and read(receipt)['sha256']==sha(picture)
            if not cached:
                started=time.perf_counter()
                pending=picture.with_suffix('.pending.mp4')
                shot_results=self.render_shots(scene,size,pending,workers)
                pending.replace(picture)
                elapsed=round(time.perf_counter()-started,3)
                save(receipt,{'sha256':sha(picture),'wallSeconds':elapsed,'shots':shot_results})
            mux=time.perf_counter()
            mux_native(picture,audio,output)
            mux_seconds=round(time.perf_counter()-mux,3)
        save(output.with_name(output.stem+'-render.json'),{
            'sha256':sha(output),'bytes':output.stat().st_size,'visualBackend':'lemo-native','revision':LOCK['revision'],
            'totalFrames':scene['timeline']['totalFrames'],'nativeSceneKey':scene['key'],'samePictureSha256':sha(picture),
            'audioSha256':sha(audio),'resolution':list(resolution),'workers':workers,'pictureCacheHit':cached,'renderWallSeconds':elapsed,
            'shotCache':shot_results or read(receipt)['shots'],
            'inspectionColdWallSeconds':read(scene['path']/'inspection-time.json')['wallSeconds'],
            'muxWallSeconds':mux_seconds,'scenes':[{'id':s['id'],'signature':scene['key']} for s in scene['timeline']['shots']]})
        return picture

    def render_shots(self,scene,size,output,workers):
        proof=read(scene['path']/'inspection.json')['shotHashes']
        index=[]
        lines=['ffconcat version 1.0']
        for shot in scene['timeline']['shots']:
            id_=shot['id']
            if not re.fullmatch(r'[A-Za-z0-9_-]+',id_):raise ValueError('Invalid Native shot ID')
            frames=shot['globalEndFrame']-shot['globalStartFrame']
            settings=[self.runtime,size,workers,sha(NATIVE/'index.html'),sha(NATIVE/'stage.mjs'),proof[id_],frames]
            key=hashlib.sha256(json.dumps(settings,sort_keys=True).encode()).hexdigest()
            directory=self.storage/'shots'/key
            segment=directory/'shot.mp4'
            receipt=directory/'shot.json'
            name='native-shot-'+key
            with route_lock(name):
                hit=receipt.is_file() and segment.is_file() and read(receipt)['sha256']==sha(segment)
                attempts=0
                if not hit:
                    directory.mkdir(parents=True,exist_ok=True)
                    staged=directory/'shot.pending.mp4'
                    for attempts in (1,2):
                        command=['node',self.lemo/'core/render/video.mjs',scene['path'],'--q','shot='+id_,
                                 '--fps','30','--workers',workers,'--size',size,'--out',staged]
                        with route_lock('native-render-device'):
                            status=measured(name+f'-{attempts}',240,list(map(str,command)))
                        if not status:break
                    else:
                        raise RuntimeError('Lemo Native shot render failed. See '+name+'-2.log')
                    staged.replace(segment)
                    save(receipt,{'sha256':sha(segment),'frames':frames})
            # All paths below point into this adapter's content-addressed store.
            lines.extend(['file ../shots/'+key+'/shot.mp4',f'duration {frames/30:.9f}'])
            index.append({'shot':id_,'sha256':read(receipt)['sha256'],'cacheHit':hit,'attempts':attempts})
        listing=scene['path']/(output.stem+'.ffconcat')
        listing.write_text('\n'.join(lines)+'\n',encoding='utf8')
        run('ffmpeg','-v','error','-nostdin','-y','-f','concat','-safe','0','-i',listing,'-c','copy',output,seconds=120)
        return index


def mux_native(picture,audio,output):
    pending=output.with_name(output.stem+'.pending.mp4')
    run('ffmpeg','-v','error','-nostdin','-y','-i',picture,'-i',audio,
        '-map','0:v:0','-map','1:a:0','-c','copy','-movflags','+faststart',pending,seconds=90)
    pending.replace(output)
