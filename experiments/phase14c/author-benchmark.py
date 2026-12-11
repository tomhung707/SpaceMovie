"""Measure the two approved read-only Codex trials against the frozen capability index."""

from datetime import datetime, timezone
import json
from pathlib import Path
import shutil
import subprocess
import sys
import time

from measure import CACHE

HERE = Path(__file__).resolve().parent
WORK = CACHE / 'workers'


def read(p):
    return json.loads(p.read_text(encoding='utf-8-sig'))


def save(p, value):
    p.write_text(json.dumps(value, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')


def run(route):
    WORK.mkdir(parents=True, exist_ok=True)
    base = WORK / route
    if base.with_suffix('.usage.json').exists():
        print(f'{route}: telemetry already captured', flush=True)
        return
    research = read(HERE / 'episodes' / f'{route}-research.json')
    questions = {'moon': 'Vì sao Mặt Trăng luôn hướng một mặt về Trái Đất?',
                 'comet': 'Vì sao sao chổi có đuôi?'}
    wanted = {'moon': ['earth','moon','marker','orbit','tide','camera','comparison','observer','rotation'],
              'comet': ['sun','comet','dust','gas','solar','ion','heating','light','plasma','particle']}[route]
    original = read(HERE / 'ASSET_INDEX_COMPACT.json')
    selected = [e for e in original if any(term in (' '.join([e[0],*e[2]])) for term in wanted)]
    indices = {k: read(HERE / f'{k.upper()}_INDEX_COMPACT.json') for k in ('motion', 'camera', 'composition')}
    payload = {'topic': questions[route], 'sourcesVerifiedByStudio': research['sources'], 'signedOffCapabilityIndexes': indices,
               'retrievedAssets': selected, 'durationSeconds': '45–60', 'format': '9:16 Vietnamese science Short'}
    prompt = '''Develop one independently authored Vietnamese science Short from this packet. Work without tools. Report source IDs and synthesized claims, then write the spoken script (start directly with the exact topic question), plan shot-by-shot creative evidence and return a compact declarative storyboard/scene selection. Use six or seven shots and 140–185 spoken Vietnamese words. Keep TomHưng as the original crowned T presenter and use exactly the registered assets and camera/motion IDs from the input. Select from real spatial motion and reading holds. List any unfillable asset gap. Return only JSON with keys research, alternateHooks, script, storyboard, sceneSpec, assetGaps, and qaRisks. Give sceneSpec a short per-shot mapping of entity placements, relationships, camera, motion, labels, host and appropriate SFX roles. Do not supply source code, terminal commands, file patches or unverified sources. The experimental engine stays frozen.\n'''
    prompt += json.dumps(payload, ensure_ascii=False)
    base.with_suffix('.input.txt').write_text(prompt, encoding='utf-8')
    started = datetime.now(timezone.utc).isoformat()
    tick = time.perf_counter()
    command = [shutil.which('codex.cmd') or 'codex.cmd', '--no-daemon', 'exec', '--json', '--color', 'never',
               '--ephemeral', '--ignore-user-config', '--sandbox', 'read-only', '--skip-git-repo-check', '-C', str(WORK),
               '-m', 'gpt-6.2-sol', '-c', 'model_reasoning_effort="medium"', '-c', 'approval_policy="never"',
               '-c', 'windows.sandbox="elevated"', '-o', str(base.with_suffix('.draft.json')), '-']
    print(f'{route}: read-only Codex trial started, {len(selected)} relevant indexed assets', flush=True)
    with base.with_suffix('.jsonl').open('wb') as events, base.with_suffix('.stderr.log').open('wb') as errors:
        process = subprocess.run(command, cwd=WORK, input=prompt.encode('utf-8'), stdout=events, stderr=errors, timeout=210)
    ticks = round(time.perf_counter()-tick,3)
    rows = [json.loads(line) for line in base.with_suffix('.jsonl').read_text(encoding='utf-8-sig').splitlines() if line.strip()]
    turns = [r['usage'] for r in rows if r.get('type') == 'turn.completed']
    tool_calls = [r for r in rows if r.get('item', {}).get('type') in {'command_execution','file_change','web_search','mcp_tool_call'}]
    usage = turns[0] if len(turns) == 1 else {}
    if usage:
        usage['uncached_input_tokens'] = usage['input_tokens'] - usage['cached_input_tokens']
    save(base.with_suffix('.usage.json'), {'topic': questions[route], 'startedAt':started, 'wallSec':ticks,
        'model':'gpt-6.2-sol','reasoningEffort':'medium','exitCode':process.returncode,'usage':usage,'retrievedAssets':len(selected),
        'toolCalls':len(tool_calls),'workerAiCalls':1,'retries':0,'quotaBefore':'NOT_AVAILABLE','quotaAfter':'NOT_AVAILABLE',
        'scope':'Source synthesis from verified evidence, Hook, script, storyboard, creative direction, compact scene plan and QA risks. Single combined turn.'})
    if process.returncode or len(turns) != 1 or tool_calls:
        raise RuntimeError(f'{route}: read-only telemetry trial failed. Check {base}.jsonl.')


if __name__ == '__main__':
    for topic in sys.argv[1:]:
        run(topic)
