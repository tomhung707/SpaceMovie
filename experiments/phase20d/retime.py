"""Keep Bennu C art and synchronize actions from the new forced-aligned VO."""
import argparse
from pathlib import Path
import re
import sys

from audition import read,write

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'phase20c'))
from bennu import corrected_source


def cue(row,phrase,fallback,*,confidence=.48):
    expected=phrase.casefold().split()
    words=[]
    for cap in row['captions']:
        for token in re.findall(r'[^\W_]+',cap['text'].casefold()):
            words.append((token,cap))
    for index in range(len(words)-len(expected)+1):
        if [part for part,_ in words[index:index+len(expected)]]!=expected:
            continue
        caps=[cap for _,cap in words[index:index+len(expected)]]
        scores=[cap.get('confidence',0) or 0 for cap in caps]
        if min(scores)<confidence:
            return fallback,'DIRECTED_FALLBACK_LOW_CONFIDENCE'
        ratio=caps[0]['startMs']/row['durationMs']
        return round(min(.94,max(.02,ratio)),4),'OBSERVED_PHRASE_ONSET'
    return fallback,'DIRECTED_FALLBACK_PHRASE_UNAVAILABLE'


def replace(source,before,after):
    if source.count(before)!=1:
        raise ValueError('Named Bennu C patch no longer matches')
    return source.replace(before,after,1)


def author(manifest,out):
    original=HERE.parent/'phase20b/fixtures/B-film.mjs'
    corrected_source(original,out)
    source=out.read_text(encoding='utf8')
    rows={row['shotId'].split('_',1)[-1]:row for row in manifest['utterances']}
    table={}
    for shot,phrase,fallback in [('hook','bật nhẹ',.44),('world','đây là',.40),('branch','đủ nhanh',.65),
                                ('evidence','rơi về',.44),('evidence','bay vòng',.64),('evidence','thoát hẳn',.84),
                                ('ending','chạm đất',.15)]:
        progress,status=cue(rows[shot],phrase,fallback)
        table[phrase]={'shot':shot,'at':progress,'basis':status}
    world=table['đây là']['at']
    launch=table['bật nhẹ']['at']
    branch=table['đủ nhanh']['at']
    fall=table['rơi về']['at']
    orbit=max(fall+.13,table['bay vòng']['at'])
    escape=max(orbit+.12,table['thoát hẳn']['at'])
    escape=min(.89,escape)
    orbit=min(.74,orbit)
    fall=min(.57,fall)
    landing=min(.23,table['chạm đất']['at']+.10)
    table['rơi về']['usedAt']=fall
    table['bay vòng']['usedAt']=orbit
    table['thoát hẳn']['usedAt']=escape
    table['chạm đất']['usedAt']=landing
    source=replace(source,"at:.18,kind:'jump'",f"at:{launch},kind:'jump'")
    source=replace(source,"at:.12,kind:'zoom'",f"at:{world},kind:'zoom'")
    source=replace(source,"at:.34,kind:'science'",f"at:{min(.86,world+.28)},kind:'science'")
    source=replace(source,"at:.64,kind:'reveal'",f"at:{branch},kind:'reveal'")
    source=replace(source,"at:.42,kind:'science'",f"at:{fall},kind:'science'")
    source=replace(source,"at:.59,kind:'science'",f"at:{orbit},kind:'science'")
    source=replace(source,"at:.76,kind:'science'",f"at:{escape},kind:'science'")
    source=replace(source,"at:.19,kind:'landing'",f"at:{landing},kind:'landing'")
    source=replace(source,'const rise = ease(p,.18,.91)',f'const rise = ease(p,{launch},.94)')
    source=replace(source,"p<.18?'thinking':p<.36?'jumping'",f"p<{launch}?'thinking':p<{launch+.12}?'jumping'")
    start=source.index('function world(')
    stop=source.index('function comparison(',start)
    source=source[:start]+f"""function world(p,t,duration) {{
  const reveal = {world};
  if (p < reveal) {{
    const look = ease(p,0,reveal);
    return space(p) + ground(p) + marker(p) +
      host(229 + 9*look,402-13*look,.88,look<.45?'floating':'reaction',p,t);
  }}
  const pull = ease(p,reveal,Math.min(.80,reveal+.29));
  const name = ease(p,reveal+.10,reveal+.24);
  const scale = ease(p,reveal+.20,reveal+.34);
  return space(p) + camera(bennu(270,422,2.48),{{x:270,y:422,zoom:2.3-1.3*pull,dx:0,dy:36*(1-pull)}}) +
    dim(text('Bennu',270,155,42),name) +
    dim(rect(199,566,142,42,'#11192E',15)+text('≈ 500 m',270,594,28,white),scale);
}}

"""+source[stop:]
    source=replace(source,'const q = ease(p,.13,.58), r = ease(p,.64,.99);',f'const q = ease(p,.13,.58), r = ease(p,{branch},.99);')
    before="""  return space(p) + bennu(270,505,1.55) +
    track(back,q,ice,ease(p,.08,.18)) + track(out,r,gold,ease(p,.64,.72)) +
    dot(217,423,5,white) +
    (p>=.58 && p<.69?contactPulse(371,448,seg(p,.58,.69),{color:ice,radius:26}):'') +
    dim(text('Rơi lại',128,189,28,ice),ease(p,.08,.18)) + dim(text('Thoát ra',410,189,28,gold),ease(p,.64,.72));"""
    after=f"""  const ink='#101830', first=ease(p,.08,.18), second=ease(p,{branch},{min(.98,branch+.10)});
  const backPath=curve(...back), outPath=curve(...out);
  return space(p) + bennu(270,505,1.55) +
    dim(stroke(backPath,ink,9)+stroke(backPath,ice,4,\"stroke-dasharray='7 9'\"),first) +
    dim(stroke(outPath,ink,9)+stroke(outPath,gold,4),second) +
    dim(dot(...point(back,q),6,ice),first) + dim(dot(...point(out,r),6,gold),second) +
    dot(217,423,5,white) +
    (p>=.58 && p<.69?contactPulse(371,448,seg(p,.58,.69),{{color:ice,radius:26}}):'') +
    dim(rect(65,156,126,47,ink,13)+text('Rơi lại',128,189,28,ice),first) +
    dim(rect(337,156,146,47,ink,13)+text('Thoát ra',410,189,28,gold),second);"""
    source=replace(source,before,after)
    source=replace(source,'const q = ease(p,.42,.72), r = seg(p,.59,1), s = ease(p,.76,.99);',
                   f'const q = ease(p,{fall},{min(.78,fall+.20)}), r = seg(p,{orbit},1), s = ease(p,{escape},.99);')
    source=replace(source,'const fallAlpha = ease(p,.42,.50), orbitAlpha = ease(p,.59,.66), escapeAlpha = ease(p,.76,.83);',
                   f'const fallAlpha = ease(p,{fall},{fall+.07}), orbitAlpha = ease(p,{orbit},{orbit+.07}), escapeAlpha = ease(p,{escape},{escape+.07});')
    source=replace(source,'const descent = seg(p,0,.19)',f'const descent = seg(p,0,{landing})')
    source=replace(source,"p<.19?'floating'",f"p<{landing}?'floating'")
    source=replace(source,'p>=.19 && p<.33?contactPulse(282,528,seg(p,.19,.33)',f'p>={landing} && p<{landing+.14}?contactPulse(282,528,seg(p,{landing},{landing+.14})')
    out.write_text(source,encoding='utf8')
    write(out.with_name('pilot-cues.json'),table)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest',type=Path)
    parser.add_argument('film',type=Path)
    args=parser.parse_args()
    author(read(args.manifest),args.film)
