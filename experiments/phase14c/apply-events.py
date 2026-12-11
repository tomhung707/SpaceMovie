"""Attach scene accent events to real aligned durations before calling the locked mixer."""

import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
ACCENTS = {'reveal': ('tomhung-science-reveal', .12), 'transformation': ('tomhung-compass-click', .10),
           'transition': ('cinematic-threshold-whoosh', .085), 'payoff': ('cosmic-impact-soft', .105)}


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def events(spec, project):
    path = project / 'brief.json'
    brief = read(path)
    voice = read(project / 'vo.manifest.json')
    lengths = {u['shotId']: u['durationMs'] for u in voice['utterances']}
    emitted = []
    for scene, shot in zip(spec['scenes'], brief['shots'], strict=True):
        assert scene['id'] == shot['id'] and shot['id'] in lengths
        original = shot['audioCues'].get('cinematicSfx', [])
        # One approved signature stays in the Hook. Subsequent accents are individually staged at semantic visual beats.
        if any(cue['role'] == 'hook' for cue in scene.get('sfx', [])):
            continue
        ids = {item[0] for item in ACCENTS.values()}
        queue = [cue for cue in original if cue['id'] not in ids]
        for cue in scene.get('sfx', []):
            id, volume = ACCENTS[cue['role']]
            frame = shot.get('padStartFrames', 0) + round(max(0, lengths[shot['id']]*.03-1) * cue['at'])
            queue.append({'id':id,'frame':frame,'volume':volume})
            emitted.append({'shot':shot['id'],'role':cue['role'],'assetId':id,'localFrame':frame})
        shot['audioCues']['cinematicSfx'] = queue
    updated = json.dumps(brief, ensure_ascii=False, indent=2)+'\n'
    if path.read_text(encoding='utf-8-sig') != updated:
        path.write_text(updated, encoding='utf-8')
    print(json.dumps(emitted, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    spec, id = sys.argv[1:]
    assert id.startswith('cosmic-phase14c-')
    events(read(Path(spec)), ROOT / 'projects' / id)
