"""Small and bounded independent ChatGPT subscription benchmark stages."""

import argparse
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import time

from context import ROOT, SKILL, INDEX, search, stage_card
from usage import inspect_attempt, write

MODEL = 'gpt-6.2-sol'
EFFORT = 'medium'
TOPIC = 'Nếu bạn nhảy trên một tiểu hành tinh thì sao?'
FACTS = '''Tình huống giả định trên Bennu trong đồ bảo hộ. Bennu rộng khoảng nửa km, lực hút rất yếu và không có khí quyển đáng kể. NASA ghi nhận hạt đá bắn ra có hạt rơi lại, có hạt tạm quay quanh và có hạt thoát khỏi Bennu. Chuyển động phụ thuộc tốc độ, hướng và vị trí. Một cú bật nhẹ có thể rơi lại rất chậm. Không khẳng định ai nhảy cũng thoát hoặc đưa vận tốc cụ thể khi thiếu dữ kiện. Hoạt họa định tính.
Nguồn chung: https://science.nasa.gov/solar-system/asteroids/101955-bennu/facts/ và https://science.nasa.gov/mission/osiris-rex/osiris-rex-faq/'''
COMMON_SMALL = '''Lập kế hoạch đúng ba nhịp cho video tiếng Việt: hook, cơ chế, payoff. Có TomHưng nhảy, nhãn an toàn, camera wide hoặc tracking theo mục đích, và điều kiện vật lý rõ. Chọn 2–4 asset ID từ index đã cung cấp. Xuất JSON duy nhất, không markdown, keys `hook`, `assumption`, `assetIds`, `shots` (3 rows, each `id`, `visual`, `camera`), `risk`, `targetedCorrection`. Targeted correction: người nhảy chạm trần khung trong nhịp 2, hãy mô tả thay đổi nhỏ giữ thiết kế. Tối đa 420 từ. Không gọi tool, không mở file. Toàn bộ đầu vào ở đây.
'''
REFERENCES = ('production-v3.md','lemo-authoring.md','camera-preset-catalog.md','scene-recipe-library.md','quality-assurance.md',
              'audio-and-subtitles.md','thumbnail-art-v31.md')


def context_for(side, stage):
    if side=='A':
        names = REFERENCES if stage=='small' else ('production-v3.md','lemo-authoring.md','quality-assurance.md','camera-preset-catalog.md')
        assets = INDEX.read_text(encoding='utf-8-sig')
        return '\n'.join((ROOT/SKILL/name).read_text(encoding='utf-8-sig') for name in names)+'\n'+assets,len(names)+1
    shortlist = search('jump landing impact zoom tracking height gravity relative',7)
    cards = [stage_card(name) for name in ('brand','editorial','asset lookup','visual direction','animation authoring','qa')]
    return json.dumps({'taskCards':cards,'assets':shortlist['matches']},ensure_ascii=False,separators=(',',':')),1


def cli(executable, prompt, case, label, *, images=(), quota_executable=None, cwd=None):
    case.mkdir(parents=True,exist_ok=True)
    trace = case/(label+'.jsonl')
    if trace.exists():
        raise ValueError('This attempt ID already exists. Use a distinct explicit retry ID.')
    cmd = [executable,'exec','--ignore-user-config','--ephemeral','--skip-git-repo-check','--sandbox','read-only',
           '--color','never','--json','-m',MODEL,'-c',f'model_reasoning_effort="{EFFORT}"','--cd',str((cwd or case).resolve())]
    for image in images:
        cmd.extend(['-i',str(image.resolve())])
    cmd.append('-')
    snapshots={}
    if quota_executable:
        from quota import read_quota
        snapshots['quotaBefore']=read_quota(quota_executable)
    start = time.perf_counter()
    with trace.open('wb') as stream, (case/(label+'.stderr.txt')).open('wb') as errors:
        try:
            exit_code = subprocess.run(cmd,input=prompt.encode('utf8'),stdout=stream,stderr=errors,timeout=240).returncode
        except subprocess.TimeoutExpired:
            exit_code = 124
    wall=time.perf_counter()-start
    if quota_executable:
        snapshots['quotaAfter']=read_quota(quota_executable)
    receipt = {'attempt':label,'wallSeconds':round(wall,3),'cliExitCode':exit_code,
               'modelRequested':MODEL,'reasoningEffortRequested':EFFORT,'authMode':'ChatGPT',
               'imageInputs':len(images),'promptUtf8Bytes':len(prompt.encode('utf8')),'promptSha256':hashlib.sha256(prompt.encode('utf8')).hexdigest(),
               'rawEventBytes':trace.stat().st_size,'explicitRetries':0,**snapshots}
    summary, final = inspect_attempt(trace,receipt)
    write(case/(label+'-usage.json'),summary)
    if summary['status']!='MEASURED' or not final:
        raise RuntimeError(f'{label} did not produce measured usage and output; check local sanitized receipt')
    return summary, final


def validate_small(value):
    entries = {a['id'] for a in json.loads(INDEX.read_text(encoding='utf-8-sig'))['entries']}
    return {'threeBeats':len(value.get('shots',[]))==3,'knownAssets':2<=len(value.get('assetIds',[]))<=4 and set(value['assetIds'])<=entries,
            'expectedFields':all(value.get(x) for x in ('hook','assumption','risk','targetedCorrection')),
            'cameraAndActionPerBeat':all(s.get('camera') and s.get('visual') for s in value.get('shots',[]))}


def small(args):
    context, reads = context_for(args.side,'small')
    prompt = f'{COMMON_SMALL}\n{TOPIC}\n{FACTS}\n\nProduction context and asset index:\n{context}'
    label = args.side+'-small'
    summary, output = cli(args.executable,prompt,args.case,label)
    value = json.loads(output)
    checks = validate_small(value)
    summary.update(stage='small',side=args.side,contextFilesOpenedByHarness=reads,structuredOutputChecks=checks,
                   accepted=all(checks.values()))
    write(args.case/(label+'-usage.json'),summary)
    write(args.case/(label+'-scene-plan.json'),value)
    print(label,json.dumps(summary['usage']),summary['accepted'],flush=True)


ART_API = '''Existing imports supported: from './lib/art.mjs' use rect(x,y,w,h,fill,rx=0,attrs=''), oval(x,y,rx,ry,fill,attrs=''), path(d,fill,attrs=''), stroke(d,color,width,attrs=''), group(svg,attrs), place(svg,x,y,scale=1,rotation=0), label(text,x,y,{size,color,weight}), title(line1,line2), arrow(x,y,x2,y2,color,width), camera(svg,{x,y,zoom,dx,dy}), ss(p), seg(p,a,b). From './lib/world.mjs' use starfield(color,phase), planet(x,y,r,{pan,id}), contactPulse(x,y,p,{color,radius}). From './lib/tomhung.mjs' use tomhung(x,y,{scale,action,p,seconds,lift}). Pose available: idle, pointing, jumping, landing, floating, observing, thinking, walking, reaction. Use CSS-free generated SVG strings only. Keep browser state pure and avoid network, DOM, file, eval or process access. Native code is run after human coordinator review. Existing supported asset IDs include tomhung, contact-pulse, teaching-earth, flat-camera, ruler, comparison-meter. Terrain or diagram ornament may be simple SVG authored in the episode. No new library.
Work in 540×960, fps 30. Scenes receive (p,t,duration) and p normalizes across the shot. Put regular labels above y=640, center host high enough that its bottom stays above y=720 even in the last scene. Labels cannot overlap the host’s full moving bounding box or each other on any frame. Labels and Hook x must stay ≥14 and ≤526. Frame zero must show a large readable two-line hook via title(). Native enforces mascot in first, middle acting and ending beats, at least two poses. Keep subtitle area unoccupied. No on-screen sources, debug or technical metadata. Have visible motion, planned cuts, chosen label sizes, layered depth, large readable subject. End in time with the line. The storyboard must distinguish a gentle hop returning from escape and put observed debris results in a clearly separate scene.
Export `const assets`, `const events`, `const scenes`. Event is {shot,at,kind,reason}, shot matches beat name, at 0..1, kind jump/landing/impact/zoom/reveal/interaction/science. Name scene functions exactly by the six beat IDs. Scene function returns SVG markup, not a wrapper page. Keep authoring file compact but coherent. No paid APIs. Return only JSON with `plan` (object containing keys `hook`, `reHook`, `ending`, `assetIds`, `storyboard` containing six `{id,camera,action}`) and `film` (single JavaScript string). Allow 180 lines max for code. Do not use tools or read files in this bounded task, the public brief, facts and complete interface are supplied. Do not use any other worker's result.'''


def author(args):
    from editorial import EDITORIAL
    context, reads = context_for(args.side,'author')
    brief = [{'id':b['id'],'voice':b['speech'],'purpose':b['objective']} for b in EDITORIAL['beats']]
    if EDITORIAL['topic'] != TOPIC or tuple(b['id'] for b in brief)!=('hook','world','return','branch','evidence','ending'):
        raise ValueError('Frozen Bennu brief does not match the benchmark topic')
    prompt = f'Independently author the six-shot Vietnamese Native episode. The voice script is frozen for fair comparison.\n{TOPIC}\n{FACTS}\n{json.dumps(brief,ensure_ascii=False)}\n{ART_API}\n\n{context}'
    label = args.side+'-author'
    summary, response = cli(args.executable,prompt,args.case,label)
    value = json.loads(response)
    if not isinstance(value.get('film'),str) or not isinstance(value.get('plan'),dict):
        raise ValueError('Expected an independent plan and Native source')
    if [row.get('id') for row in value['plan'].get('storyboard',[])] != [beat['id'] for beat in brief]:
        raise ValueError('Worker returned a storyboard for different beat IDs')
    summary.update(stage='animation-authoring',side=args.side,contextFilesOpenedByHarness=reads,
                   outputSourceBytes=len(value['film'].encode('utf8')))
    write(args.case/(label+'-usage.json'),summary)
    write(args.case/'storyboard.json',value['plan'])
    (args.case/'film.mjs').write_text(value['film']+'\n',encoding='utf8')
    print(label,json.dumps(summary['usage']),flush=True)


def visual_review(args):
    from PIL import Image

    author_case=args.case
    film=args.film or author_case/'film.mjs'
    source=film.read_text(encoding='utf8')
    context, reads=context_for(args.side,'review')
    label=args.side+'-visual-review'
    prompt=('Review your own independent Bennu preview using only the attached decoded sheet and scene source. '
            'Inspect Hook, mascot visibility, landing point, screen framing, textual readability, qualitative gravity explanation, and continuity. '
            'Do not claim to hear audio or inspect frames absent from the sheet. Select one actual localized improvement with a short explanation. '
            'Prefer an uncluttered label or one camera bound based on a concrete visual issue. Keep same shots, biography, VO and science. '
            'Return only JSON with `observations` (six strings ordered hook,world,return,branch,evidence,ending) and '
            '`patch` (object with `before` and `after`, exact unique single-line fragment under 180 characters and `reason`). '
            'No tools. Preserve valid JS and existing camera and motion intent. If no evidence supports a patch, use null.\n'
            f'{FACTS}\n\n{context}\n\nSource:\n{source}')
    usage,out=cli(args.executable,prompt,author_case,label,images=[args.image],quota_executable=args.quota_executable)
    value=json.loads(out)
    if not isinstance(value.get('observations'),list) or len(value['observations'])!=6:
        raise ValueError('Visual review requires six observations')
    patch=value.get('patch')
    applied=False
    if isinstance(patch,dict):
        before,after=patch.get('before'),patch.get('after')
        if all(isinstance(x,str) and 0<len(x)<=180 and '\n' not in x for x in (before,after)) and before!=after and source.count(before)==1:
            forbidden=r'\b(?:fetch|eval|process|require|child_process|fs|document|window)\b|https?:'
            if not re.search(forbidden,after):
                (author_case/'film-revised.mjs').write_text(source.replace(before,after,1),encoding='utf8')
                applied=True
    with Image.open(args.image) as sheet:
        usage.update(imageWidth=sheet.width,imageHeight=sheet.height,imagePixels=sheet.width*sheet.height)
    usage.update(side=args.side,stage='visual-review-and-targeted-correction',contextFilesOpenedByHarness=reads,
                 imageBytes=args.image.stat().st_size,proposedPatchStored=applied)
    write(author_case/(label+'-usage.json'),usage)
    write(author_case/'visual-review.json',value)
    print(label,json.dumps(usage['usage']),applied,flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('stage',choices=('small','author','review'))
    parser.add_argument('--side',required=True,choices=('A','B'))
    parser.add_argument('--case',required=True,type=Path)
    parser.add_argument('--image',type=Path)
    parser.add_argument('--film',type=Path,help='The exact scene source used to render the review image')
    parser.add_argument('--quota-executable',help='Optional native Codex binary for account-wide quota snapshots')
    parser.add_argument('--executable',default=shutil.which('codex.cmd') or shutil.which('codex'))
    args = parser.parse_args()
    {'small':small,'author':author,'review':visual_review}[args.stage](args)
