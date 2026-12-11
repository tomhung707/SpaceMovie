"""Prepare a new locked audio donor in the experimental worktree."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[2]
studio = root.parents[1]
source = studio / 'projects/cosmic-vu-tru-lon-den-muc-nao'
target = root / 'projects/cosmic-phase14b-universe-voice'
target.mkdir(exist_ok=True)


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def write(filename, data):
    (target / filename).write_text(json.dumps(data, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')


brief = read(source / 'brief.json')
brief['id'] = target.name
brief['motionTimeline']['runtimeVersion'] = 'cosmic-motion-1.5.0'
brief['motionTimeline']['visualExplanationPlan']['briefId'] = target.name
brief['visibilityPolicy']['showScaleDisclaimerWhenRequired'] = False
brief['rhythmicAudio'] = {'masteringPreset':'shorts-14lufs', 'audioMixPreset':'cinematic-balanced',
    'autoSoundDirection':True, 'maxSfxGainDb':-8,'minVoHeadroomDb':5,'breathPockets':[], 'semanticCues':[]}
start = 'Vũ trụ lớn đến mức nào? ' + brief['shots'][0]['dialogueText']
brief['shots'][0]['dialogueText'] = start
brief['motionTimeline']['visualExplanationPlan']['beats'][0]['narration'] = start
for shot in brief['shots']:
    shot['voiceId'] = 'voice-tomhung'
    shot['audioCues'] = {'ambience':'deep-space-bed', 'scoreMood':'tomhung-nebula-reverie'}
    for cue in shot.get('motionScene', {}).get('textCues', []):
        if cue['id']=='light-year-more':
            cue['text']='Quãng đường trong một năm'
write('brief.json',brief)

for name in ('source-ledger.json','claim-ledger.json','comprehension-questions.json'):
    data = read(source/name)
    for key in ('projectId','briefId'):
        if key in data:
            data[key] = target.name
    write(name,data)

subtitle = brief['title']
plans = [['VŨ TRỤ','LỚN ĐẾN','MỨC NÀO?'],['VŨ TRỤ','RỘNG BAO NHIÊU?'],['VŨ TRỤ','TA THẤY ĐƯỢC ĐẾN ĐÂU?']]
claims = read(target/'claim-ledger.json')['claims']
last = next(c['id'] for c in claims if 's06_payoff' in c['shotIds'])
t = brief['motionTimeline']['visualExplanationPlan']['beats'][0]
payoff = next(b for b in brief['motionTimeline']['visualExplanationPlan']['beats'] if b['shotId']=='s06_payoff')
write('hook-plan.json', {'schemaVersion':'1.0','state':'authored','topic':subtitle, 'centralQuestion':subtitle,
  'curiosityGap':'Một vũ trụ 13,8 tỷ năm tuổi có thể quan sát rộng đến đâu?','spokenText':start,'displayLines':plans[0],
  'accentLine':1, 'title':subtitle, 'alternateTitles':['Vũ trụ quan sát được rộng bao nhiêu?','Ta nhìn được bao xa trong vũ trụ?'],
  'thumbnailHeadline':'VŨ TRỤ RỘNG BAO NHIÊU?', 'subjectTerms':['vũ trụ'], 'heroObjectId':t['subject'],
  'visualTransformation':'Khung lùi ra khỏi vòng quan sát.','textMotion':'Câu hỏi hiện theo ba dòng.',
  'cameraMovement':'Lùi qua vòng quan sát để mở khung.', 'soundImpact':'Dùng âm nhấn TomHưng Signature Sound.',
  'transition':'Chuyển từ câu hỏi sang Hệ Mặt Trời.', 'expectedPayoff':payoff['expectedViewerTakeaway'],
  'payoffShotId':'s06_payoff','payoffClaimId':last,'preset':'scale-shock','endFrame':88,
  'candidates':[{'id':f'option-{i+1}','type':['direct-question','what-if','scientific-mystery'][i], 'displayLines':lines,
     'scores':{'clarity':5-i,'curiosity':4,'science':5,'visual':4,'payoff':5}} for i,lines in enumerate(plans)],
  'selectedCandidateId':'option-1'})
text=(source/'script.md').read_text(encoding='utf-8-sig')
old=read(source/'brief.json')['shots'][0]['dialogueText']
(target/'script.md').write_text(text.replace(old,start,1), encoding='utf-8')
