"""Collect safe usage metadata from known Codex CLI attempts and build episode reports."""

from collections import Counter
import argparse
from importlib.util import module_from_spec, spec_from_file_location
import json
from pathlib import Path

spec=spec_from_file_location('phase20a_telemetry',Path(__file__).resolve().parents[1]/'phase20a/telemetry.py')
upstream=module_from_spec(spec)
spec.loader.exec_module(upstream)
NA=upstream.NA
codex_attempt=upstream.codex_attempt


def read(path):
    raw = Path(path).read_bytes()
    encoding = 'utf-16' if raw.startswith((b'\xff\xfe',b'\xfe\xff')) else 'utf-8-sig'
    return json.loads(raw.decode(encoding))


def write(path, value):
    path = Path(path)
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf8')


def inspect_attempt(trace, run):
    raw = Path(trace).read_bytes()
    encoding = 'utf-16' if raw.startswith((b'\xff\xfe',b'\xfe\xff')) else 'utf-8-sig'
    # Reuse the Phase 20A turn parser after normalizing PowerShell's encoding locally.
    lines = raw.decode(encoding).splitlines()
    normalized = Path(trace).with_name(Path(trace).stem+'-normalized.jsonl')
    normalized.write_text('\n'.join(lines)+'\n',encoding='utf8')
    totals = codex_attempt(normalized)
    counts = Counter()
    output = None
    tools = Counter()
    for line in lines:
        try:
            event = json.loads(line)
        except json.JSONDecodeError:
            continue
        if not isinstance(event,dict):
            continue
        kind = event.get('type')
        if kind in {'thread.started','turn.started','turn.completed','turn.failed','error','item.started','item.completed'}:
            counts[kind]+=1
        item = event.get('item',{})
        if kind == 'item.completed' and isinstance(item,dict):
            if item.get('type') == 'agent_message':
                output = item.get('text')
            if item.get('type') in {'command_execution','web_search','mcp_tool_call','file_change'}:
                tools[item['type']]+=1
    measured = totals['usage']
    ok = (run['cliExitCode']==0 and counts['turn.completed']==totals['completedTurnsWithUsage']>0
          and all(isinstance(measured[key],int) for key in ('input_tokens','cached_input_tokens','output_tokens')))
    report = {**totals,**run,'status':'MEASURED' if ok else 'NOT_AVAILABLE',
              'events':dict(counts),'toolCalls':sum(tools.values()),'toolCallsByType':dict(tools),'fileReads':NA,
              'coordinatorUsage':NA,'attribution':'Worker attempt only',
              'officialFields':['input_tokens','cached_input_tokens','output_tokens','reasoning_output_tokens'],
              'derivedFields':['uncached_input_tokens'],'imageTokens':NA}
    return report,output


def aggregate(attempts):
    if len({row['attempt'] for row in attempts})!=len(attempts):
        raise ValueError('Each usage-bearing attempt may be assigned only once')
    fields = ('input_tokens','cached_input_tokens','uncached_input_tokens','output_tokens','reasoning_output_tokens')
    usage = {}
    for key in fields:
        values = [row.get('usage',{}).get(key) for row in attempts]
        usage[key] = sum(values) if values and all(type(v) is int for v in values) else NA
    return {'usage':usage,'measuredAttempts':sum(row.get('status')=='MEASURED' for row in attempts),
            'totalAttempts':len(attempts),'completedTurnsWithUsage':sum(row.get('completedTurnsWithUsage',0) for row in attempts),
            'wallSecondsSum':round(sum(row.get('wallSeconds',0) for row in attempts),3),
            'workerUsage':usage,'coordinatorUsage':NA,'quotaConsumed':NA,'reasoningIncludedInOutput':True}


def episode_report(topic, attempts, delivery=None):
    delivery = Path(delivery) if delivery else None
    proof_file = delivery/'preview-evidence.json' if delivery else None
    proof = read(proof_file) if proof_file and proof_file.is_file() else {}
    cache = proof.get('render',{}).get('shotCache')
    assets_file = delivery/'asset-resolution.json' if delivery else None
    modules = read(assets_file).get('modules') if assets_file and assets_file.is_file() else None
    report = aggregate(attempts)
    return {'topic':topic,**report,'duration':proof.get('seconds',NA),
            'modelSettingsRequested':sorted({(r.get('modelRequested',NA),r.get('reasoningEffortRequested',NA)) for r in attempts}),
            'renderTime':proof.get('render',{}).get('renderWallSeconds',NA),'productionWallTime':NA,
            'ttsCacheHits':NA,'assetReuse':sorted(module['id'] for module in modules) if isinstance(modules,list) else NA,
            'newAssets':NA,'sceneCacheHits':sum(bool(x['cacheHit']) for x in cache) if cache is not None else NA,
            'qaStatus':read(delivery/'qa-report.json')['overallStatus'] if proof else NA,'attempts':attempts}


def batch_report(reports):
    ids=[row['episodeId'] for row in reports]
    if len(set(ids))!=len(ids):
        raise ValueError('Each episode must appear only once in a batch')
    attempts=[{**attempt,'attempt':row['episodeId']+'/'+attempt['attempt']}
              for row in reports for attempt in row['attempts']]
    coverage={row['episodeId']:len(row['attempts']) for row in reports}
    measured=aggregate(attempts)
    if not all(coverage.values()):
        measured['usage']=dict.fromkeys(measured['usage'],NA)
        measured['workerUsage']=measured['usage']
    return {'episodeCount':len(reports),'attemptCoverage':coverage,**measured}


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    sub=p.add_subparsers(dest='stage',required=True)
    episode=sub.add_parser('episode')
    episode.add_argument('--id',required=True)
    episode.add_argument('--topic',required=True)
    episode.add_argument('--delivery',type=Path)
    episode.add_argument('--attempt',type=Path,action='append',default=[])
    batch=sub.add_parser('batch')
    batch.add_argument('--episode',type=Path,action='append',required=True)
    for subparser in (episode,batch):
        subparser.add_argument('--output',type=Path,required=True)
    args=p.parse_args()
    if args.stage=='episode':
        value={'episodeId':args.id,**episode_report(args.topic,[read(path) for path in args.attempt],args.delivery)}
    else:
        value=batch_report([read(path) for path in args.episode])
    write(args.output,value)
