"""Benchmark-scoped metadata only. The caller supplies a single known JSONL attempt."""

import argparse
import json
from pathlib import Path

NA = 'NOT_AVAILABLE'
USAGE = ('input_tokens','cached_input_tokens','output_tokens','reasoning_output_tokens')
TOOL_TYPES = {'command_execution','mcp_tool_call','web_search','file_change'}


def codex_attempt(source):
    turns = []
    tools = set()
    failed = set()
    observed = set()
    compactions = 0
    invalid = 0
    with Path(source).open(encoding='utf-8-sig') as trace:
        for line in trace:
            try:
                event = json.loads(line)
            except json.JSONDecodeError:
                invalid += 1
                continue
            if not isinstance(event,dict):
                continue
            kind = event.get('type')
            if kind == 'turn.completed' and isinstance(event.get('usage'),dict):
                turns.append({name:event['usage'].get(name) for name in USAGE})
            # Agent item payloads and raw command output are deliberately excluded.
            if kind in ('item.started','item.completed') and isinstance(event.get('item'),dict):
                item = event['item']
                key = item.get('id')
                if item.get('type') in TOOL_TYPES and isinstance(key,str):
                    tools.add(key)
                    if item.get('status') in ('failed','error') or item.get('exit_code') not in (None,0):
                        failed.add(key)
            if kind in ('context.compacted','context_compaction'):
                compactions += 1
            if kind == 'turn_context' and isinstance(event.get('payload'),dict):
                model = event['payload'].get('model')
                effort = event['payload'].get('effort')
                if isinstance(model,str) and len(model)<65 and isinstance(effort,str) and len(effort)<20:
                    observed.add((model,effort))
    def count(name):
        items = [turn[name] for turn in turns]
        if not items or any(type(value) is not int or value<0 for value in items):
            return NA
        return sum(items)
    usage = {name:count(name) for name in USAGE}
    total,cached,output,reasoning = (usage[name] for name in USAGE)
    if isinstance(total,int) and isinstance(cached,int) and cached > total:
        raise ValueError('Invalid CLI usage: cached input exceeds input')
    if isinstance(reasoning,int) and isinstance(output,int) and reasoning > output:
        raise ValueError('Invalid CLI usage: reasoning exceeds output')
    usage['uncached_input_tokens'] = total-cached if isinstance(total,int) and isinstance(cached,int) else NA
    model,effort = next(iter(observed)) if len(observed)==1 else (NA,NA)
    return {'status':'MEASURED' if all(isinstance(v,int) for v in usage.values()) and not invalid else 'PARTIAL' if turns else NA,
        'usage':usage,'model':model,'reasoningEffort':effort,'modelCalls':NA,'completedTurnsWithUsage':len(turns),
        'modelCallsBasis':'CLI emits turn completion. Internal model calls and failed attempts may be absent.',
        'toolCalls':len(tools) if tools else NA,'failedToolCalls':len(failed) if tools else NA,
        'retryCount':NA,'contextCompactions':compactions if compactions else NA,'unparsedLines':invalid,
        'quotaBefore':NA,'quotaAfter':NA,'reasoningIncludedInOutput':True}


def deterministic_stage(**measured):
    return {'status':'NO_MODEL_IN_SCOPED_SCRIPT','usage':dict.fromkeys((*USAGE,'uncached_input_tokens'),0),
            'modelCalls':0,'model':None,'reasoningEffort':None,'modelToolCalls':0,'quotaBefore':NA,'quotaAfter':NA,**measured}


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('trace',type=Path)
    parser.add_argument('--episode',required=True)
    parser.add_argument('--stage',required=True)
    parser.add_argument('--role',choices=('coordinator','worker'),required=True)
    options = parser.parse_args()
    print(json.dumps({'episode':options.episode,'stage':options.stage,'role':options.role,
                      **codex_attempt(options.trace)},ensure_ascii=False,indent=2))
