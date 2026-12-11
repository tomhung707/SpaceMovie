"""Run user-approved, read-only spec benchmark workers and capture their JSONL."""
import json
from pathlib import Path
import subprocess
from datetime import datetime, timezone
import time

root = Path(__file__).resolve().parents[2]
studio = root.parents[1]
experiment = Path(__file__).resolve().parent
output = studio / '.cache/phase14b-run/worker-logs'
output.mkdir(parents=True,exist_ok=True)
sources = {'rings':'cosmic-v11-03-trai-dat-co-vanh-dai','hole':'cosmic-v11-04-roi-vao-ho-den','universe':'cosmic-vu-tru-lon-den-muc-nao'}
choices = json.loads(subprocess.check_output(['node','--input-type=module','-e',
    f'import {{shotChoices as x}} from {json.dumps((experiment/"registry.mjs").as_uri())}; console.log(JSON.stringify(x))'],text=True))
schema = {'type':'object','additionalProperties':False,'properties':{
    'title':{'type':'string'},'route':{'type':'string','enum':list(sources)},
    'direction':{'type':'string'},'shots':{'type':'array','items':{
      'type':'object','additionalProperties':False,'properties':{'beat':{'type':'string'},'choice':{'type':'string'},
      'label':{'type':'string'}, 'emphasis':{'type':'number'},'focus':{'type':'string','enum':['left','center','right']},
      'intent':{'type':'string'}},'required':['beat','choice','label','emphasis','focus','intent']}}},
    'required':['title','route','direction','shots']}
schema_path = output / 'spec-schema.json'
schema_path.write_text(json.dumps(schema),encoding='utf-8')


def now():
    return datetime.now(timezone.utc).isoformat()


def rate():
    values = [{'id':1,'method':'initialize','params':{'clientInfo':{'name':'phase14b-measure','version':'1.0'}}},
              {'method':'initialized'},{'id':2,'method':'account/rateLimits/read'}]
    payload=''.join(json.dumps(v)+'\n' for v in values)
    try:
        result = subprocess.run(['codex.cmd','--no-daemon','app-server'],cwd=experiment,input=payload,
                                capture_output=True,text=True,timeout=10,encoding='utf-8',errors='replace')
        for line in result.stdout.splitlines():
            try:
                v=json.loads(line)
            except ValueError:
                continue
            if v.get('id')==2 and 'result' in v:
                sample=v['result'].get('rateLimits') or {}
                return {'at':now(),'limitId':sample.get('limitId'),
                        **{k:{p:window[p] for p in ('usedPercent','windowDurationMins','resetsAt') if p in window}
                           for k in ('primary','secondary') if isinstance((window:=sample.get(k)),dict)}}
    except (subprocess.SubprocessError,OSError):
        pass
    return 'NOT_AVAILABLE'


for route, source in sources.items():
    logs = sorted(output.glob(f'{route}-*.jsonl'))
    target = experiment/'specs'/f'{route}.json'
    if target.is_file() and logs:
        continue
    number=len(logs)+1
    base=output/f'{route}-{number:02d}'
    brief=json.loads((studio/'projects'/source/'brief.json').read_text(encoding='utf-8-sig'))
    assert len(brief['shots'])==len(choices[route])
    beats=[dict(beat=s['id'],narration=s['dialogueText'],available=opts) for s,opts in zip(brief['shots'],choices[route],strict=True)]
    prompt=f'''Create the compact visual shot spec only. Output exactly the structured JSON and use no tools. The shared engine has the following beat-specific reusable options. Match all beats in order, choose one available shot recipe per beat, a focus placement, and emphasis between 0 and 1. Choose a clear editorial label (Vietnamese, 0–28 characters, no decorative filler or new claims) and a short Vietnamese intent. Leave terminology or title blank only when redundant. Keep the original title. Direction should specify the information the camera reveals. No new geometry, sound, files, or shell commands. Route {route}. Title {brief['title']}.
{json.dumps(beats,ensure_ascii=False)}'''
    before=rate()
    started=now()
    clock=time.perf_counter()
    with base.with_suffix('.jsonl').open('wb') as events,base.with_suffix('.stderr.log').open('wb') as errors:
        result = subprocess.run(['codex.cmd','--no-daemon','exec','--json','--color','never','--ephemeral',
              '--ignore-user-config','--sandbox','read-only','--skip-git-repo-check','-C',str(output),
              '-m','gpt-6.2-sol','-c','model_reasoning_effort="medium"','-c','approval_policy="never"',
              '-c','windows.sandbox="elevated"','--output-schema',str(schema_path),'-o',str(base.with_suffix('.spec.json')),'-'],
              cwd=output,input=prompt.encode('utf-8'),stdout=events,stderr=errors,timeout=240)
    wall=round(time.perf_counter()-clock,3)
    after=rate()
    base.with_suffix('.meta.json').write_text(json.dumps({'route':route,'attempt':number,'model':'gpt-6.2-sol',
       'reasoningEffort':'medium','startedAt':started,'wallSec':wall,'exitCode':result.returncode,
       'rateLimitsBefore':before,'rateLimitsAfter':after},indent=2),encoding='utf-8')
    if result.returncode:
        print(route,'failed',result.returncode,flush=True)
        continue
    final=json.loads(base.with_suffix('.spec.json').read_text(encoding='utf-8-sig'))
    assert final['title']==brief['title'] and final['route']==route and len(final['shots'])==len(beats)
    for shot,beat in zip(final['shots'],beats,strict=True):
        assert shot['beat']==beat['beat'] and shot['choice'] in beat['available'] and 0<=shot['emphasis']<=1
        assert len(shot['label'])<=33
    target.write_text(json.dumps(final,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(route,'completed',wall,'seconds',flush=True)
