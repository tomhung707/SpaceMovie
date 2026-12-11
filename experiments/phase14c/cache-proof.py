"""Verify byte-identical resume and scene-scoped invalidation without altering delivery."""

import os
import sys

from measure import CACHE, measured
from review_evidence import EPISODES, HERE, OUT, audio_packet_hash, digest, load, save


def main(route):
    basename = EPISODES[route]
    original = OUT / f'{basename}.mp4'
    recipe = HERE / 'episodes' / f'{route}-spec.json'
    project = f'out/cosmic-phase14c-{route}'
    files = [f'{project}/timeline.json', basename, f'{project}/master-audio.m4a']
    stage = CACHE / 'resume-proof'
    os.environ['PHASE14C_OUT'] = str(stage)
    os.environ['PHASE14C_WEB'] = str(CACHE/'resume-web')
    assert measured(f'{route}-resume-proof', 120, ['node', str(HERE/'studio.mjs'), 'render', str(recipe), *files]) == 0
    replay = load(stage / f'{basename}-render.json')
    reference = digest(original)['sha256']
    assert replay['sha256'] == reference and replay['cached'] == replay['totalFrames'] and replay['captured'] == 0
    spec = load(recipe)
    i = next(i for i,s in enumerate(spec['scenes']) if i > 0 and s.get('text'))
    label = spec['scenes'][i]['text'][0]
    previous = label['content']
    label['content'] += ' ·'
    changed = CACHE / f'{route}-one-label-spec.json'
    save(changed, spec)
    variation = CACHE / 'resume-variation'
    os.environ['PHASE14C_OUT'] = str(variation)
    assert measured(f'{route}-one-label-proof', 120, ['node', str(HERE/'studio.mjs'), 'render', str(changed), *files]) == 0
    revised = load(variation / f'{basename}-render.json')
    changed_shots = [shot['id'] for shot in revised['scenes'] if shot['captured']]
    assert changed_shots == [spec['scenes'][i]['id']] and revised['cached'] + revised['captured'] == revised['totalFrames']
    assert revised['sha256'] != reference
    edited = variation / f'{basename}.mp4'
    assert audio_packet_hash(edited) == audio_packet_hash(original)
    save(OUT/'CACHE_REUSE.json', {'route':route,'totalFrames':replay['totalFrames'],'resumeFramesCached':replay['cached'],
        'resumeSha256':replay['sha256'],'deliveredPreviewSha256':reference,'editedSpecScene':changed_shots[0],
        'edit':{'before':previous,'after':label['content']},'editedSpecFramesCached':revised['cached'],
        'editedSpecFramesCaptured':revised['captured'],'editedProofSha256':revised['sha256'],'aacPayloadUnchanged':True,
        'resumeWallMs':replay['wallMs'],'editWallMs':revised['wallMs']})


if __name__ == '__main__':
    main(sys.argv[1])
