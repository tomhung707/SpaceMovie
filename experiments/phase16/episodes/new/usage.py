"""Read aggregate token receipts for a single selected worker without retaining session messages."""
import json
from pathlib import Path
import sys

ROUTES = ('venus', 'vacuum', 'moonless')
FIELDS = ('input_tokens','cached_input_tokens','output_tokens','reasoning_output_tokens')

def summarize(path, receipt, worker_id):
    totals = {}
    windows = []
    last, scope, identity, events = {}, 'shared-or-other', None, []
    for row in path.open(encoding='utf8'):
        try:
            event = json.loads(row)
        except json.JSONDecodeError:
            continue
        payload=event.get('payload',{})
        if not isinstance(payload,dict):
            continue
        if identity is None and event.get('type')=='session_meta':
            identity=payload.get('id')
            assert identity==worker_id, 'Receipt must use the requested worker session'
        if payload.get('type')=='task_started':
            events.clear()
        events.append((event,payload))
    for event,payload in events:
        if event.get('type')=='response_item' and payload.get('type') in ('function_call','custom_tool_call'):
            call=payload.get('input') or payload.get('arguments') or ''
            if not isinstance(call,str):
                continue
            author=[r for r in ROUTES if ('await deliver("'+r+'",') in call]
            if len(author)==1:
                scope=author[0]+'-scene-authoring'
        if event.get('type')=='event_msg' and payload.get('type')=='token_count':
            info=payload.get('info') or {}
            report=info.get('total_token_usage') or {}
            if not report or report==last:
                continue
            delta={k:report.get(k,0)-last.get(k,0) for k in FIELDS}
            delta['uncachedInputTokens']=delta['input_tokens']-delta['cached_input_tokens']
            bucket=totals.setdefault(scope,{k:0 for k in delta})
            for k,v in delta.items():
                bucket[k]+=v
            windows.append({'stage':scope,'at':event.get('timestamp'),'delta':delta})
            last=report
            scope='shared-or-other'
    assert identity==worker_id and last
    data={'status':'MEASURED_PARTIAL_ATTRIBUTION','scope':'Phase 16 new story worker; shared context and research remain grouped. Local TTS/audio timings belong to separate donor receipts.',
          'workerSession':identity,'usage':last,'uncachedInputTokens':last['input_tokens']-last['cached_input_tokens'],
          'attributedWindows':totals,'snapshotCount':len(windows),'through':windows[-1]['at'],
          'reasoningOutputIsSubset':True,'quotaPercentage':None}
    receipt.write_text(json.dumps(data,indent=2)+'\n',encoding='utf8')
    return len(windows)

if __name__=='__main__':
    print('Usage receipt windows:',summarize(Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3]))

