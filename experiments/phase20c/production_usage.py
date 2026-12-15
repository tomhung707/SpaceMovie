"""Attribute observed CLI turns, including shared work, to daily delivery reports."""
import argparse
from collections import Counter
from pathlib import Path
import re
import shutil
import sys

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'phase20b'))
from benchmark import cli
from usage import NA, aggregate, read, write

STAGES=('research','editorial','storyboard','asset-discovery','animation-authoring','visual-review','correction')
ROLES={'coordinator','worker','shared-batch-overhead'}
FIELDS=('input_tokens','cached_input_tokens','uncached_input_tokens','output_tokens','reasoning_output_tokens')
ATTEMPT=re.compile(r'[A-Za-z0-9_.-]{1,100}\Z')


def receipt(value):
    attempt,role,stages=value['attempt'],value['role'],value['stages']
    if not ATTEMPT.fullmatch(attempt) or role not in ROLES or not stages or len(set(stages))!=len(stages) or set(stages)-set(STAGES):
        raise ValueError('Require a globally distinct attempt ID, known role and declared stages')
    tokens={key:value.get('usage',{}).get(key,NA) for key in FIELDS}
    if any(type(count) is not int and count!=NA or type(count) is int and count<0 for count in tokens.values()):
        raise ValueError('Invalid token counter')
    total,cached,uncached,output,reasoning=(tokens[key] for key in FIELDS)
    if all(type(item) is int for item in (total,cached,uncached)) and (total-cached!=uncached or cached>total):
        raise ValueError('Inconsistent input accounting')
    if type(output) is int and type(reasoning) is int and reasoning>output:
        raise ValueError('Reasoning already belongs to output')
    measured=value.get('status')=='MEASURED' and type(total) is int and type(cached) is int and type(output) is int
    status='MEASURED' if measured else NA
    return {'attempt':attempt,'role':role,'stages':list(stages),'status':status,'usage':tokens,
            'excluded':bool(value.get('excluded',False)),'excludedReason':value.get('excludedReason') if value.get('excluded') else None,
            **{key:value.get(key,NA) for key in ('modelRequested','reasoningEffortRequested','model','reasoningEffort',
                                               'toolCalls','imageInputs','explicitRetries')},
            'wallSeconds':value.get('wallSeconds',0),'completedTurnsWithUsage':value.get('completedTurnsWithUsage',0)}


def aggregate_active(rows):
    return aggregate(rows)['usage']


def group(values):
    rows=[receipt(value) for value in values]
    ids=[row['attempt'] for row in rows]
    if len(set(ids))!=len(ids):
        raise ValueError('One attempt may enter only once, including shared batch overhead')
    included=[row for row in rows if not row['excluded']]
    measured=[row for row in included if row['status']=='MEASURED']
    occurrences=Counter(stage for row in measured for stage in row['stages'])
    exact={stage:aggregate_active([row for row in measured if row['stages']==[stage]]) for stage in STAGES}
    shared={}
    for row in measured:
        if len(row['stages'])>1:
            shared.setdefault('+'.join(sorted(row['stages'])),[]).append(row)
    exclusions=[row['attempt'] for row in rows if row['excluded']]
    return {'attempts':rows,'usageMeasuredOnly':aggregate_active(measured),
            'excludedUsageMeasuredOnly':aggregate_active([row for row in rows if row['excluded'] and row['status']=='MEASURED']),
            'byRoleMeasuredOnly':{role:aggregate_active([row for row in measured if row['role']==role]) for role in sorted(ROLES)},
            'exactStageUsage':exact,'sharedStageUsage':{key:aggregate_active(items) for key,items in sorted(shared.items())},
            'quotaConsumed':NA,'reasoningIncludedInOutput':True,
            'coverage':{'measuredStages':sorted(occurrences),'unmeasuredStages':sorted(set(STAGES)-set(occurrences)),
                        'measuredAttempts':len(measured),'observedAttempts':len(rows),'excludedAttempts':exclusions,
                        'unmeasuredAttempts':[row['attempt'] for row in included if row['status']!= 'MEASURED'],
                        'stageCoverageFraction':round(len(occurrences)/len(STAGES),3),
                        'attributionLimitations':'Only declared, observed CLI turns. Shared turns are never split. Stage coverage means at least one turn, not all stage work. Account snapshots remain separate.'}}


def episode(identifier, folder, values):
    if any(row['role']=='shared-batch-overhead' for row in values):
        raise ValueError('Shared batch overhead must be declared once at batch level')
    proof=folder/'preview-evidence.json'
    evidence=read(proof) if proof.is_file() else {}
    return {'episodeId':identifier,'previewSha256':evidence.get('sha256',NA),'durationSeconds':evidence.get('seconds',NA),
            **group(values)}


def batch(episodes, overhead):
    if len({row['episodeId'] for row in episodes})!=len(episodes):
        raise ValueError('Duplicate episode')
    if any(row['role']!='shared-batch-overhead' for row in overhead):
        raise ValueError('Batch overhead requires its own role')
    summary=group([attempt for row in episodes for attempt in row['attempts']]+overhead)
    coverage={row['episodeId']:row['coverage'] for row in episodes}
    return {'episodeCount':len(episodes),'episodeCoverage':coverage,
            'episodesWithMeasuredUsage':sum(bool(row['measuredAttempts']) for row in coverage.values()),**summary}


def main():
    from small_benchmark import TASKS, stable_prompt

    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest='command',required=True)
    compose=sub.add_parser('compose')
    compose.add_argument('--task',choices=tuple(TASKS),required=True)
    compose.add_argument('--instruction',type=Path,required=True)
    compose.add_argument('--episode',type=Path,required=True)
    compose.add_argument('--output',type=Path,required=True)
    measure=sub.add_parser('capture')
    measure.add_argument('--case',type=Path,required=True,help='Local ignored directory for raw traces')
    measure.add_argument('--id',required=True)
    measure.add_argument('--stage',choices=STAGES,action='append',required=True)
    measure.add_argument('--role',choices=sorted(ROLES),required=True)
    measure.add_argument('--prompt',type=Path,required=True)
    measure.add_argument('--cwd',type=Path,required=True)
    measure.add_argument('--image',type=Path,action='append',default=[])
    measure.add_argument('--executable',default=shutil.which('codex.cmd') or shutil.which('codex'))
    single=sub.add_parser('episode')
    single.add_argument('--id',required=True)
    single.add_argument('--delivery',type=Path,required=True)
    single.add_argument('--receipt',type=Path,action='append',default=[])
    multiple=sub.add_parser('batch')
    multiple.add_argument('--episode',type=Path,action='append',required=True)
    multiple.add_argument('--overhead',type=Path,action='append',default=[])
    multiple.add_argument('--delivery',type=Path,required=True)
    args=parser.parse_args()
    if args.command=='compose':
        args.output.parent.mkdir(parents=True,exist_ok=True)
        args.output.write_text(stable_prompt(args.task,args.instruction.read_text(encoding='utf-8-sig'),
                                             read(args.episode)),encoding='utf8',newline='\n')
    elif args.command=='capture':
        if not ATTEMPT.fullmatch(args.id) or '.cache' not in args.case.resolve().parts:
            raise ValueError('Use a safe attempt ID and an ignored .cache output path')
        try:
            data,answer=cli(args.executable,args.prompt.read_text(encoding='utf8'),args.case,args.id,
                            cwd=args.cwd,images=args.image)
            (args.case/(args.id+'-answer.txt')).write_text(answer,encoding='utf8')
        except RuntimeError:
            data=read(args.case/(args.id+'-usage.json'))
        write(args.case/(args.id+'-receipt.json'),receipt({**data,'role':args.role,'stages':args.stage}))
    elif args.command=='episode':
        write(args.delivery/'usage-report.json',episode(args.id,args.delivery,[read(path) for path in args.receipt]))
    else:
        write(args.delivery/'batch-usage-report.json',batch([read(path) for path in args.episode],[read(path) for path in args.overhead]))

if __name__=='__main__':
    main()
