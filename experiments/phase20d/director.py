"""Experimental semantic speech settings for the locked TomHưng preset."""
import hashlib
import json
import re

ROLES=('HOOK','SETUP','QUESTION','REACTION','EXPLANATION','COMPARISON','REHOOK','SUSPENSE','REVEAL','PAYOFF','PUNCHLINE','ENDING')
INTENTS=('curious','excited','confident','surprised','confused','suspenseful','serious','playful','amazed','deadpan','urgent','conversational')
STORIES=('first-person-experience','challenge','countdown','counterintuitive-fact','comedy-mistake','two-choice-dilemma',
         'mystery-investigation','escalating-consequences','visual-experiment','plot-twist','expectation-v-reality','callback')
RATE=dict(zip(ROLES,(1.21,1.13,1.18,1.12,1.12,1.12,1.20,1.01,1.18,1.12,1.09,1.09),strict=True))


def story_route(candidate,structure):
    if structure not in STORIES:
        raise ValueError('Choose an editorial story structure supported by the director')
    if not all(candidate.get(key) for key in ('angle','demonstration','discovery','ending','scores')):
        raise ValueError('Each route requires its own creative content and Originality Director scores')
    return {**candidate,'structure':structure}


def performance(identifier,text,role,intent,*,marks=(),visual='',sound='',pause=45,rate=None,pronunciation=None):
    if role not in ROLES or intent not in INTENTS or not 0<=pause<=650 or not text.strip():
        raise ValueError('Invalid performance intent or pause')
    if any(mark.casefold() not in text.casefold() for mark in marks) or re.search(r'<[^>]+>|\[[^\]]+\]',text):
        raise ValueError('Marks must be audible; keep direction out of dialogue')
    speed=rate if rate is not None else RATE[role]
    if not .95<=speed<=1.25:
        raise ValueError('Pilot speed outside reviewed bounds')
    return dict(segmentId=identifier,text=text,spokenText=text,narrativeRole=role,emotionIntent=intent,
                energy='restrained' if role=='SUSPENSE' else 'bright' if role in ('HOOK','REHOOK','REVEAL') else 'conversational',
                targetRate=speed,emphasisWords=list(marks),pauseBeforeMs=0,pauseAfterMs=pause,pronunciation=pronunciation or {},
                deliveryStyle='phrase tempo, verified onset and offset',visualCue=visual,soundCue=sound,
                performanceNotes='Intent guides writing and cueing. No native emotional or pitch control.')


def settings(shot):
    role=shot['narrativeRole']
    pauses={'commaMs':78,'sentenceMs':140,'clauseMs':125,'ellipsisMs':200}
    if role=='REACTION':
        pauses.update(sentenceMs=210,ellipsisMs=250)
    if role=='SUSPENSE':
        pauses.update(sentenceMs=220,ellipsisMs=320)
    return {'speed':shot['targetRate'],'punctuationPauses':pauses,'pauseAfterMs':shot['pauseAfterMs'],
            **({'pronunciationMap':shot['pronunciation']} if shot['pronunciation'] else {})}


def audio_key(source_sha,voice_profile,revision,spoken_text,processing):
    payload=[source_sha,voice_profile,revision,spoken_text,processing]
    return hashlib.sha256(json.dumps(payload,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
