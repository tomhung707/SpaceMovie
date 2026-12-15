"""Verify final audition WAV against dialogue using one loaded production aligner."""
import argparse
from importlib.util import module_from_spec,spec_from_file_location
import os
from pathlib import Path
from audition import read, sentence_rows, sha, write
import numpy as np


def run(studio,output,cache):
    os.environ.update(HF_HUB_OFFLINE='1',HF_HOME=str(studio/'.cache/huggingface'))
    spec=spec_from_file_location('phase20d_audio',studio/'scripts/audio/local.py')
    audio=module_from_spec(spec)
    spec.loader.exec_module(audio)
    model=None
    report=[]
    for row in read(output/'VOICE_COMPARISON.json')['trials']:
        wav=cache/row['audioLocalName']
        digest=sha(wav)
        target=cache/f'align-{digest}.json'
        hit=target.is_file()
        try:
            if hit:
                aligned=read(target)
            else:
                if model is None:
                    model=audio.alignment_engine('faster-base',studio/'.cache/speech-models')
                aligned=audio.align(model,{'audioPath':str(wav),'text':row['text']})
                write(target,aligned)
            measures=sentence_rows({'captions':aligned})
            confidence=[x['confidence'] or 0 for x in aligned]
            cps=[round(len(s['text'])*1000/max(s['endMs']-s['startMs'],1),2) for s in measures]
            entry={'status':'AUDIO_QA_INCOMPLETE' if min(confidence)<.55 else 'ALIGNED_REQUIRES_LISTENING',
                   'phraseCount':len(measures),'maxVerbatimPhraseCps':max(cps,default=0),
                   'over23Cps':sum(c>23 for c in cps),'medianConfidence':float(np.median(confidence)),
                   'under055':sum(x<.55 for x in confidence),'observedSentenceRates':measures,'cacheHit':hit}
        except (RuntimeError,ValueError) as error:
            entry={'status':'AUDIO_QA_INCOMPLETE','errorType':type(error).__name__,'cacheHit':False}
        report.append({'variant':row['variant'],'group':row['group'],'wavSha256':digest,**entry})
        print(row['variant'],row['groupIndex'],entry['status'],entry.get('maxVerbatimPhraseCps'),flush=True)
    write(output/'ALIGNMENT_REPORT.json',{'reading':'Verbatim sentence CPS from forced alignment; no caption claim for audition cards.',
          'method':'Locked Stable TS faster-whisper-base, fresh WAV, Vietnamese','cardsAreNotKaraoke':True,'samples':report})


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--studio',type=Path,required=True)
    p.add_argument('--output',type=Path,required=True)
    p.add_argument('--cache',type=Path,required=True)
    args=p.parse_args()
    run(args.studio,args.output,args.cache)
