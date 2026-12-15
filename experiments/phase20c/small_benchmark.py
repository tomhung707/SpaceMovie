"""Balanced, bounded Codex CLI study. Raw events stay in an explicit local case."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import statistics
import sys

PHASE = Path(__file__).resolve().parent
sys.path.insert(0, str(PHASE.parent / 'phase20b'))
from benchmark import FACTS, MODEL, EFFORT, cli, context_for
from context import INDEX, search
from usage import NA, read, write

ORDERS = ('ABC', 'BCA', 'CAB')
CORE = (PHASE / 'stable-core.md').read_bytes().replace(b'\r\n', b'\n').decode('utf8').strip()
TASKS = {
    'research': 'Use primary evidence and separate observed results, estimates and hypothetical cases.',
    'editorial': 'Stage one human-scale problem, mid-story reveal and ending with additional value.',
    'storyboard': 'Map each beat to observable action, a motivated camera and its scientific purpose.',
    'asset-discovery': 'Search registered reusable art first and open only shortlisted contracts.',
    'animation-authoring': 'Author deterministic scene actions and layered camera that follow the voice.',
    'visual-review': 'Check visible cause and effect, focus, character acting and reading order. Give one scoped correction.',
    'correction': 'Use the specific scene, frame interval and existing camera. Preserve adjacent shots.',
    'delivery': 'Bind checks and review artifacts to the current preview SHA. Require separate human approval.'
}
AUTHOR = ('Propose exactly three beats: hook, mechanism, payoff. Show TomHưng jumping on Bennu in protective gear. '
          'Use a meaningful camera change and explain when the hop comes back. Choose 2–4 existing asset IDs from '
          'this common pool: tomhung, flat-camera, contact-pulse, teaching-earth, ruler, comparison-meter. '
          'JSON only: hook, assumption, assetIds, shots (three objects with id,visual,camera), risk, targetedCorrection. '
          'IDs hook, mechanism, payoff. State the likely problem if the character reaches the mobile top edge. '
          'Maximum 250 words. Do not use tools. All inputs are supplied.')
REVIEW = ('Use the attached decoded three-frame strip of the Bennu evidence shot. Explain exactly what scientific '
          'distinction the three paths convey. Diagnose one concrete visual issue and specify one limited correction '
          'preserving the reveal. JSON only with meaning, evidence, correction, preserved, uncertainty (nonempty strings). '
          'Maximum 150 words. No tools. Do not claim to inspect audio, timing outside the sampled frames or other shots.')

CASES = {
    'author': ('Open with a hop from a boulder', 'Open with missing a landing marker', 'Open with a slow hop near a ridge'),
    'review': ('First-time viewer identifying which particle returns',
               'Phone viewer identifying which particle circles',
               'First-time viewer distinguishing the outbound path from a return')
}


def encode(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'))


def stable_prompt(task, instruction, episode):
    return f'{CORE}\n\n# Task · {task}\n{TASKS[task]}\n{instruction}\n\n# Episode data\n{encode(episode)}'


def setup(side, stage, round_index, scene, proof=None):
    task = 'animation-authoring' if stage == 'author' else 'visual-review'
    instruction = AUTHOR if stage == 'author' else REVIEW
    episode = {'topic': 'Nếu bạn nhảy trên Bennu thì sao?', 'facts': FACTS,
               'focus': CASES[stage][round_index]}
    if stage == 'review':
        episode['reviewEvidence'] = proof
    if side == 'C':
        if stage == 'author':
            episode['selectedAssets'] = search('jump landing camera ruler scale comparison', 7)['matches']
        return stable_prompt(task, instruction, episode)
    source_context, _ = context_for(side, 'small' if stage == 'author' else 'review')
    tail = ''
    if stage == 'review':
        tail = '\n' + (scene if side == 'A' else scene[scene.index('function evidence('):scene.index('function ending(')])
    return f'{instruction}\n{encode(episode)}\n\n{source_context}{tail}'


def validate(stage, value):
    if not isinstance(value, dict):
        return False
    keys = ('meaning','evidence','correction','preserved','uncertainty') if stage == 'review' else (
        'hook','assumption','risk','targetedCorrection')
    if not all(isinstance(value.get(key), str) and value[key].strip() for key in keys):
        return False
    if stage == 'review':
        return sum(len(value[key].split()) for key in keys) <= 150
    ids, shots = value.get('assetIds'), value.get('shots')
    if not isinstance(ids, list) or not isinstance(shots, list) or len(shots) != 3:
        return False
    registered = {row['id'] for row in read(INDEX)['entries']}
    common = {'tomhung','flat-camera','contact-pulse','teaching-earth','ruler','comparison-meter'}
    if any(not isinstance(item,str) for item in ids) or not 2 <= len(set(ids)) == len(ids) <= 4 or not set(ids) <= registered & common:
        return False
    return all(isinstance(shot,dict) and shot.get('id') == key and
               all(isinstance(shot.get(field),str) and shot[field].strip() for field in ('visual','camera'))
               for shot,key in zip(shots,('hook','mechanism','payoff')))


def statistics_for(rows):
    fields = ('input_tokens','cached_input_tokens','uncached_input_tokens','output_tokens','reasoning_output_tokens')
    selected = [row for row in rows if row['status']=='MEASURED']
    values = {field:[row['usage'].get(field) for row in selected] for field in fields}
    values['cacheHitRate'] = [round(row['usage']['cached_input_tokens']/row['usage']['input_tokens'],6)
                              for row in selected if row['usage']['input_tokens'] > 0]
    for field in ('wallSeconds','promptUtf8Bytes','toolCalls'):
        values[field] = [row[field] for row in selected]
    return {field: {'median':statistics.median(data),'min':min(data),'max':max(data)}
            if data and all(type(x) in (int,float) for x in data) else NA for field,data in values.items()}


def report(case):
    rows = [read(path) for path in sorted(case.glob('r*-usage.json'))]
    groups = {stage: {side: statistics_for([row for row in rows if row['stage']==stage and row['side']==side])
                     for side in 'ABC'} for stage in ('author','review') if any(row['stage']==stage for row in rows)}
    return {'orders':ORDERS,'notes':'Fresh CLI threads, one shared cwd, sequential; provider cache uncontrolled.',
            'requestedModel':MODEL,'requestedReasoningEffort':EFFORT,'reasoningIncludedInOutput':True,
            'stableCoreSha256':hashlib.sha256(CORE.encode()).hexdigest(),'coreUtf8Bytes':len(CORE.encode()),
            'runs':rows,'statistics':groups}


def run(args):
    anchor = args.case/'fixed-cwd'
    anchor.mkdir(parents=True, exist_ok=True)
    scene = (PHASE.parent/'phase20b/fixtures/B-film.mjs').read_text(encoding='utf8')
    proof = read(args.evidence) if args.evidence else None
    if args.stage=='review' and (args.image is None or not isinstance(proof,dict)):
        raise ValueError('Visual review needs a verified static strip and machine evidence')
    for index, order in enumerate(ORDERS):
        for position, side in enumerate(order, 1):
            label=f'r{index+1}-{args.stage}-{side}'
            saved=args.case/(label+'-usage.json')
            if saved.exists():
                continue
            prompt=setup(side,args.stage,index,scene,proof)
            images=(args.image,) if args.stage=='review' else ()
            try:
                row, response = cli(args.executable,prompt,args.case,label,images=images,cwd=anchor)
            except RuntimeError:
                row, response = read(saved), ''
            try:
                result=json.loads(response)
            except json.JSONDecodeError:
                result=None
            allowed = validate(args.stage,result)
            row.update(stage=args.stage,side=side,round=index+1,position=position,reportedModel=row['model'],
                       retry=row['explicitRetries'],qualityResult='STRUCTURE_PASS' if allowed else 'STRUCTURE_FAIL',
                       fixedCwd=True)
            write(saved,row)
            write(args.case/(label+'-output.json'),result)
            print(label,row['status'],row['usage'],row['qualityResult'],flush=True)
            if row['status']!='MEASURED':
                raise RuntimeError('Stopped on missing telemetry. Existing receipts remain reusable.')


if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage',choices=('author','review','report'))
    parser.add_argument('--case',type=Path,required=True)
    parser.add_argument('--image',type=Path)
    parser.add_argument('--evidence',type=Path)
    parser.add_argument('--executable',default=shutil.which('codex.cmd') or shutil.which('codex'))
    args=parser.parse_args()
    args.case=args.case.resolve()
    if args.stage=='report':
        write(args.case/'REAL_TOKEN_BENCHMARK.json',report(args.case))
    else:
        run(args)
