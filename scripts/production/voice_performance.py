"""Compile the accepted Phase 20D Dynamic Storyteller settings for v3.2 tickets."""
import hashlib
import json
import re
from pathlib import Path
import unicodedata

PROFILE='dynamic-storyteller-c'
ADAPTER='v3.2-onnx-role-tempo-1'
RATES={'HOOK':1.21,'SETUP':1.13,'QUESTION':1.18,'REACTION':1.10,'EXPLANATION':1.12,'COMPARISON':1.12,
       'REHOOK':1.17,'SUSPENSE':1.01,'REVEAL':1.16,'PAYOFF':1.12,'PUNCHLINE':1.10,'ENDING':1.09}
INTENTS={'curious','excited','confident','surprised','confused','suspenseful','serious','playful','amazed','deadpan','urgent','conversational'}
PALETTE={'primary','science','danger','positive','mystery'}
MOTIONS={'soft-pop','impact-punch','comedy-bounce','danger-shake','mystery-reveal','number-punch','scale-stretch',
         'color-accent','contrast-pair','callback-emphasis'}


def words(text):
    return re.findall(r'[^\W_]+',unicodedata.normalize('NFC',text).casefold())


def includes(text, fragment):
    all_words=words(text)
    section=words(fragment)
    return bool(section) and any(all_words[i:i+len(section)]==section for i in range(len(all_words)))


def digest(value):
    data=json.dumps(value,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
    return hashlib.sha256(data).hexdigest()


def compile_plan(editorial,spec,voice):
    segments=[]
    last=len(editorial['beats'])-1
    for index,(beat,scene) in enumerate(zip(editorial['beats'],spec['scenes'],strict=True)):
        raw=beat.get('performance',{})
        role=raw.get('role','HOOK' if index==0 else 'ENDING' if index==last else 'EXPLANATION')
        intent=raw.get('intent','conversational')
        if role not in RATES or intent not in INTENTS:
            raise ValueError('Unsupported voice performance role or intent')
        rate=raw.get('rate',RATES[role])
        tail=raw.get('pauseAfterMs',45)
        if type(rate) not in (int,float) or not .95<=rate<=1.25 or type(tail) is not int or not 0<=tail<=180:
            raise ValueError('Voice C speed or pause exceeds an editorial bound')
        marks=raw.get('emphasis',[])
        if len(marks)>2:
            raise ValueError('Limit shared emphasis to two groups per beat')
        spoken=beat['speech']
        if re.search(r'<[^>]+>|\[[^\]]+\]',spoken):
            raise ValueError('Keep direction outside the spoken line')
        for mark in marks:
            if (not includes(spoken,mark['phrase']) or not words(mark.get('display',mark['phrase']))
                    or mark.get('color','primary') not in PALETTE or mark.get('motion','soft-pop') not in MOTIONS
                    or mark.get('sound') not in (None,'science','reveal','data-tone')):
                raise ValueError(f'Invalid shared emphasis in {scene["id"]}')
        pauses={'commaMs':78,'sentenceMs':140,'clauseMs':125,'ellipsisMs':200}
        if role=='REACTION':
            pauses.update(sentenceMs=210,ellipsisMs=250)
        if role=='SUSPENSE':
            pauses.update(sentenceMs=220,ellipsisMs=320)
        pron=raw.get('pronunciation',{})
        options={'speed':rate,'punctuationPauses':pauses,'pauseAfterMs':tail,
                 **({'pronunciationMap':pron} if pron else {})}
        fingerprint={'profile':PROFILE,'processing':ADAPTER,'preset':voice['preset'],'revision':voice['modelFingerprint'],
                     'spokenText':spoken,'pronunciation':{**voice['pronunciationMap'],**pron},'options':options}
        segments.append({'shot':scene['id'],'spokenText':spoken,'narrativeRole':role,'emotionIntent':intent,
                         'targetRate':rate,'emphasisWords':[m['phrase'] for m in marks],'emphasis':marks,
                         'visualCue':raw.get('visualCue',beat['objective']),'soundCue':raw.get('soundCue'),
                         'settings':options,'performanceKey':digest(fingerprint)})
    return {'profile':PROFILE,'processing':ADAPTER,'preset':voice['preset'],'revision':voice['modelFingerprint'],
            'segments':segments}


def resolve_marks(plan,timeline):
    by_shot={segment['shot']:segment for segment in plan['segments']}
    evidence={}
    for shot in timeline['shots']:
        segment=by_shot[shot['id']]
        entries=[]
        tokens=[]
        for cap in shot.get('captions') or []:
            tokens.extend((word,cap) for word in words(cap['text']))
        for mark in segment['emphasis']:
            phrase=words(mark['phrase'])
            onset=None
            for position in range(len(tokens)-len(phrase)+1):
                target=tokens[position:position+len(phrase)]
                if [piece[0] for piece in target]==phrase and all((piece[1].get('confidence') or 0)>=.72 for piece in target):
                    onset=round(target[0][1]['startMs']*timeline['fps']/1000)
                    break
            display=mark.get('display',mark['phrase'])
            matches=[p for p in shot['captionPages'] if includes(p['text'],display)]
            if len(matches)!=1:
                entries.append({**mark,'display':display,'basis':'DISPLAY_NOT_UNIQUE'})
                continue
            page=matches[0]
            exact=onset is not None and page['startFrame']<=onset<page['endFrame']
            entries.append({**mark,'display':display,'startFrame':onset if exact else page['startFrame'],
                            'pageStart':page['startFrame'],'pageEnd':page['endFrame'],
                            'basis':'OBSERVED_WORD_ALIGNMENT' if exact else 'OBSERVED_PHRASE_WINDOW'})
        evidence[shot['id']]=entries
    return evidence
