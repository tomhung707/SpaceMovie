"""Run new Phase 16 donors through the bounded Phase 15 voice and alignment driver."""
import argparse
import json
import os
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
EXPERIMENTS = HERE.parents[2]
ROOT = EXPERIMENTS.parent
CACHE = ROOT.parents[1] / '.cache/phase16-new'
os.environ['PHASE_SCENE_CACHE'] = str(CACHE)
sys.path.insert(0, str(EXPERIMENTS / 'phase15/episodes'))
import production as donor

ROUTES = ('venus', 'vacuum', 'moonless')

def run(route):
    donor.HERE = HERE
    donor.CACHE = CACHE
    donor.BACKEND = 'cosmic-phase14c-phase16-'
    donor.run(route)
    path = ROOT / 'projects' / (donor.BACKEND + route) / 'claim-ledger.json'
    claims = donor.read(path)
    authored = donor.read(HERE / (route+'-research.json'))
    for record, line in zip(claims['claims'], authored['script'], strict=True):
        record['evidenceType'] = line['evidenceType']
    donor.save(CACHE / (route + '-science-verification.json'), {
        'sources': authored['sources'],
        'claims': claims['claims'],
        'mapping': [{'shotId': scene['id'], 'phrase': line['text'], 'evidenceType':line['evidenceType'],
                     'visual': scene['objective'], 'annotation': [a['value'] for a in scene.get('annotations', [])],
                     'spokenClaim': line['claim'], 'limits': line['qualification']}
                    for scene, line in zip(donor.read(HERE/(route+'-spec.json'))['scenes'], authored['script'], strict=True)],
    })

if __name__ == '__main__':
    options = argparse.ArgumentParser()
    options.add_argument('action', choices=['prepare', 'produce'])
    options.add_argument('routes', nargs='*', choices=[*ROUTES, []])
    args = options.parse_args()
    if args.action == 'prepare':
        donor.resource_links()
    else:
        for route in args.routes or ROUTES:
            run(route)

