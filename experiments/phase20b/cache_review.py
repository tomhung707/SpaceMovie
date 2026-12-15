"""Strict fingerprint and fallback for private review, plus targeted edit planning."""

import hashlib
import json
from pathlib import Path

from usage import read
from context import ROOT

DEPENDENCIES = {
    'thumbnail':('thumbnail','thumbnail-qa','review-package'),
    'title':('title','metadata','review-package'),
    'music':('music-mix','mux','audio-qa','music-license','review-package'),
    'caption':('caption-layout','picture-affected-shots','mux','visual-qa','review-package'),
    'voice-line':('tts-changed-utterance','alignment-changed-utterance','timeline-and-dependent-shots',
                  'mix','mux','decoded-qa','music-license','review-package'),
    'shot-motion':('picture-affected-shots','motion-and-visual-qa','event-audio-if-changed','mux','music-license','review-package'),
}
REQUIRED = {'preview.mp4','checkpoint.json','preview-evidence.json','qa-report.json','music-license-gate.json',
            'subtitle-qa.json','native-visual-qa.json','thumbnail/thumbnail.png','thumbnail/thumbnail-qa.json'}


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream,'sha256').hexdigest()


def safe_child(root, item):
    path=(root/item).resolve()
    if not path.is_relative_to(root.resolve()):
        raise ValueError('Artifact path leaves the episode folder')
    return path


def stamp(folder, inputs, runtime_identity):
    folder=Path(folder)
    checkpoint=read(folder/'checkpoint.json')
    hashes={name:digest(safe_child(folder,name)) for name in sorted(REQUIRED|set(checkpoint['artifactSha256']))}
    if checkpoint['stage']!='RENDERED' or hashes['preview.mp4']!=checkpoint['previewSha256']:
        raise ValueError('Checkpoint has no current rendered preview')
    if any(hashes[name]!=expected for name,expected in checkpoint['artifactSha256'].items()):
        raise ValueError('Production artifact differs from checkpoint')
    proof=read(folder/'preview-evidence.json')
    qa=read(folder/'qa-report.json')
    license_gate=read(folder/'music-license-gate.json')
    thumb_qa=read(folder/'thumbnail/thumbnail-qa.json')
    preview=hashes['preview.mp4']
    if (not all(row==preview for row in (proof['sha256'],qa['previewSha256'],license_gate['previewSha256'],thumb_qa['previewSha256']))
            or proof['visualWarnings'] or qa['overallStatus'] in ('FAIL','NOT_RUN')
            or license_gate['status']!='PASS' or not license_gate['mixedPreviewVerified']
            or thumb_qa['status']!='PASS' or thumb_qa['imageSha256']!=hashes['thumbnail/thumbnail.png']):
        raise ValueError('Current technical and semantic evidence is stale or incomplete')
    observed={name:digest(Path(path)) for name,path in sorted(inputs.items())}
    return {'artifacts':hashes,'inputs':observed,'runtime':runtime_identity,'scope':'PRIVATE_REVIEW_ONLY'}


def use_or_recover(folder, snapshot, inputs, runtime_identity, recover):
    try:
        current=stamp(folder,inputs,runtime_identity)
        if snapshot!=current:
            raise ValueError('Fingerprint mismatch')
    except (ValueError,KeyError,TypeError,OSError) as problem:
        result=recover()
        return {'cacheHit':False,'reason':str(problem),'result':result}
    return {'cacheHit':True,'reason':'Current input and full evidence hashes match','result':None}


def target_steps(change, shots=()):
    return {'change':change,'targetShots':sorted(set(shots)),'stages':list(DEPENDENCIES[change]),
            'approvalGate':'UNCHANGED','masterPreflight':'UNCHANGED'}


def production_inputs(draft):
    paths={path.relative_to(draft).as_posix():path for path in sorted(draft.rglob('*'))
           if path.is_file() and path.suffix in ('.json','.mjs') and path.name not in ('topic.json','channel-index.json')}
    runtime=('memory/production-defaults.json','assets/audio.registry.json','assets/visual.registry.json',
             'assets/fonts/phase19/registry.json','experiments/phase16/certify.py','experiments/phase16/topic.py',
             'experiments/phase16/delivery.py','experiments/phase16/originate.py','experiments/phase16/native-subtitles.mjs',
             'experiments/phase16/sound/direct.py','experiments/phase19/typography.py',
             'experiments/phase19/premium_composer.py','experiments/phase19/universal/director.py')
    paths.update({name:ROOT/name for name in runtime})
    paths.update({path.relative_to(ROOT).as_posix():path for path in (ROOT/'assets/fonts/phase19').rglob('*.ttf')})
    return paths
