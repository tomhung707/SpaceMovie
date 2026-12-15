"""Stage cards and ranked lookup over the existing Native asset index."""

import argparse
import json
from pathlib import Path
import re
import unicodedata

ROOT = Path(__file__).resolve().parents[2]
INDEX = ROOT/'experiments/phase17a/asset-index.json'
NATIVE = 'experiments/phase17a/'
SKILL = '.agents/skills/tomhung-production/references/'
STAGES = {
    'brand': ('TomHưng mascot and Xuân Vĩnh. Vietnamese 9:16 at 30 fps. Keep approved visual identity.',('memory/production-defaults.json',)),
    'research': ('Check primary sources. Record applicability and whether a number is measured or modeled.',(SKILL+'research-and-editorial.md',)),
    'editorial': ('Start with the question. Add a new mid-story beat, an answer and an ending with its own value.',(SKILL+'audience-retention.md',)),
    'asset lookup': ('Rank registered Native modules. Open a source module once a candidate is selected.',(NATIVE+'asset-index.json',)),
    'visual direction': ('State one focal subject per beat, plus camera purpose, depth and transition continuity.',(SKILL+'lemo-authoring.md',)),
    'animation authoring': ('Use normalized progress for deterministic SVG. Keep scientific labels and captions in mobile safe areas.',(NATIVE+'authoring.md',)),
    'audio': ('Preserve local Xuân Vĩnh and forced alignment, prioritize VO over SFX and music. Keep rights checking.',(SKILL+'audio-and-subtitles.md',)),
    'qa': ('Review current decoded MP4 and evidence. Expand from compact to crops when needed. Preserve all hard gates.',(SKILL+'quality-assurance.md',)),
    'delivery': ('SHA-bound preview, thumbnail and evidence. Keep human approval and autoPublishAllowed=false.',(SKILL+'production-v3.md',)),
}
DETAILS = {
    'teaching-earth':('Earth globe with movable land and atmosphere','rotation','medium,wide'),
    'contact-pulse':('Contact ripple for a confirmed landing','expand on contact','close,medium'),
    'tomhung':('TomHưng mascot with jump and landing poses','jump,landing,pointing,holding,observing','close,medium,wide'),
    'court':('Court geometry and landing plane for a terrestrial reference','static geometry','medium,wide'),
    'backpack':('Reusable mass or weight prop','translate,rotate','close,medium'),
    'practice-ball':('Projectile size and motion reference','toss,drop,spin','close,medium'),
    'demonstrator':('Human silhouette for measured body motions','jump,landing,throw','medium,wide'),
    'tower':('Tall scale reference building','static geometry','medium,wide'),
    'airliner':('Aircraft for inertia stories','flight,translation','medium,wide'),
    'cabin':('Interior reference frame with foreground structure','vertical position','close,medium'),
    'ruler':('Ruler with configurable span and steps','change span,translate','close,medium'),
    'flat-camera':('Native SVG camera transform','zoom,pan,reframe','macro,close,medium,wide'),
    'comparison-meter':('Progress meter for a relative quantity','progress','close,medium'),
}


def tokens(text):
    ascii_text = unicodedata.normalize('NFKD',text.lower().replace('đ','d'))
    return set(re.findall('[a-z0-9]+',''.join(c for c in ascii_text if not unicodedata.combining(c))))


def search(query, limit=5, *, broad=False):
    if limit<3 or (limit>8 and not broad):
        raise ValueError('Default lookup accepts 3–8 candidates. Request broad mode for more.')
    terms = tokens(query)
    entries = json.loads(INDEX.read_text(encoding='utf-8-sig'))['entries']
    result = []
    for item in entries:
        asset = item['id']
        desc, motion, scale = DETAILS.get(asset,(item['category'],None,None))
        focus = tokens(' '.join([asset,*item['tags']]))
        metadata = tokens(desc+' '+(motion or '')+' '+(scale or ''))
        score = 4*len(terms & focus)+len(terms & metadata)
        result.append((score,asset,{'id':asset,'description':desc,'tags':item['tags'],'renderer':'lemo-native',
             'supportedMotion':motion,'cameraScale':scale,'availableDetailLevels':['vector'] if asset in DETAILS else None,
             'sourcePath':NATIVE+item['module'],'export':item['export']}))
    result.sort(key=lambda row:(-row[0],row[1]))
    return {'matches':[row[2] for row in result if row[0]>0 or broad][:limit],
            'registryEntries':len(entries),'query':query,'broad':broad}


def stage_card(stage):
    card, refs = STAGES[stage]
    return {'stage':stage,'card':card,'onDemandReferences':refs}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command',required=True)
    stage = commands.add_parser('stage')
    stage.add_argument('name',choices=tuple(STAGES))
    lookup = commands.add_parser('assets')
    lookup.add_argument('query')
    lookup.add_argument('--limit',type=int,default=5)
    lookup.add_argument('--broad',action='store_true')
    args = parser.parse_args()
    bundle = stage_card(args.name) if args.command=='stage' else search(args.query,args.limit,broad=args.broad)
    print(json.dumps(bundle,ensure_ascii=False,indent=2))
