"""Bridge the v3.2 ticket profile into the existing Native preview and QA."""
from copy import deepcopy
from pathlib import Path

from paths import read, save, sha
from typography import TypographyFilm
from voice_performance import resolve_marks

SCRIPTS=Path(__file__).resolve().parent
NA='NOT_AVAILABLE'


class TypographyFilmV2(TypographyFilm):
    def sources(self):
        files=super().sources()
        files['v31-stage.mjs']=files['stage.mjs']
        files['stage.mjs']=SCRIPTS/'typography-v2.mjs'
        files['typography-v2.mjs']=SCRIPTS/'typography-v2.mjs'
        files['typography-style.mjs']=SCRIPTS/'typography-style.mjs'
        files['voice-performance.json']=self.film.with_name('voice-performance.json')
        return files

    def prepare(self,timeline,output):
        plan=read(self.film.with_name('voice-performance.json'))
        timing=deepcopy(timeline)
        marks=resolve_marks(plan,timing)
        for shot in timing['shots']:
            for page in shot['captionPages']:
                page['semanticEmphasis']=[mark for mark in marks[shot['id']] if mark.get('pageStart')==page['startFrame']]
        save(output/'typography-timing.json',{'shots':marks,'profile':'v3.2'})
        scene=super().prepare(timing,output)
        for cue in scene['cues']:
            if cue['motivation'].startswith('Voice C tone · '):
                cue.update(asset='tension-drone',gain=.16)
        events=read(output/'native-events.json')
        save(output/'native-events.json',{**events,'soundCues':scene['cues']})
        return scene


def episode_usage(folder,draft,slug,cache):
    proof=read(folder/'preview-evidence.json')
    digest=sha(folder/'preview.mp4')
    if proof['sha256']!=digest:
        raise ValueError('Usage report refers to a stale preview')
    performance=read(draft/'voice-performance.json')
    donor=cache/(slug+'-audio-receipt.json')
    audio=read(donor) if donor.is_file() else {}
    report=folder/'usage-report.json'
    old=read(report) if report.is_file() else {}
    supported=('research','editorial','storyboard','asset-discovery','animation-authoring','visual-review','correction')
    usage={'previewSha256':digest,'productionVersion':'3.2.0','voiceProfile':performance['profile'],
           'usage':{key:NA for key in ('input','cachedInput','uncachedInput','output','reasoning')},
           'requestedModel':NA,'reportedModel':NA,'toolCalls':NA,'retry':NA,'workerUsage':NA,'coordinatorUsage':NA,
           'sharedOverhead':NA,'quotaSnapshot':NA,'productionWallSeconds':NA,
           'ttsCacheHits':audio.get('speechCache',{}).get('synthCacheHits',NA),
           'alignmentCacheHits':audio.get('speechCache',{}).get('alignCacheHits',NA),
           'voiceStageSeconds':audio.get('elapsedSec',NA),
           'assetReuse':len(read(folder/'asset-resolution.json')['modules']),
           'newAssetCount':len(list((folder/'film-modules').glob('*.mjs'))),
           'nativeRenderSeconds':proof['render']['renderWallSeconds'],
           'sceneCacheHits':sum(s['cacheHit'] for s in proof['render']['shotCache']),
           'coverage':{'measuredStages':[],'unmeasuredStages':supported,'measuredAttempts':0,'excludedAttempts':[],
                       'limits':'No official coordinator turn attributed. Usage is unavailable rather than zero.'}}
    if old.get('previewSha256')==digest and 'officialTurnReceipts' in old:
        usage['officialTurnReceipts']=old['officialTurnReceipts']
    save(report,usage)
    reading=read(folder/'typography-timing.json')
    sizes={'preview':[540,960],'nativeMaster':[1080,1920]}
    save(folder/'typography-qa.json',{'previewSha256':digest,'profile':'v3.2','testedSizes':sizes,
         'nativeMasterStatus':'NOT_RUN','decodedFrames':proof['decodedFrames'],'visualWarnings':proof['visualWarnings'],
         'subtitleStatus':proof['caption']['status'],'maxCps':proof['caption']['maxCps'],'emphasis':reading['shots'],
         'status':'PASS_WITH_WARNINGS' if proof['visualWarnings'] or proof['caption']['status']!='PASS'
                   or any(mark['basis']=='DISPLAY_NOT_UNIQUE' for marks in reading['shots'].values() for mark in marks) else 'PASS'})


def batch_usage(batch,folders):
    rows=[read(folder/'usage-report.json') for folder in dict.fromkeys(folders) if (folder/'usage-report.json').is_file()]
    if rows:
        save(batch/'batch-usage-report.json',{'episodes':len(set(folders)),'reportedEpisodes':len(rows),
             'episodeReports':[{key:row[key] for key in ('previewSha256','usage','coverage','voiceStageSeconds','nativeRenderSeconds',
                                                       'sceneCacheHits','ttsCacheHits','assetReuse','newAssetCount')} for row in rows],
             'usage':NA,'sharedOverhead':NA,'accountQuota':NA,'reasoningIncludedInOutput':True})
