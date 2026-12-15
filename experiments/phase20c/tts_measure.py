"""Measure local model initialization independently of synthesis using the locked preset."""
import argparse
from contextlib import redirect_stdout
import hashlib
import importlib.util
import json
import os
from pathlib import Path
import sys
import time

TEXTS=('Trên Bennu, cú bật nhẹ kéo bạn rời mặt đá.', 'Hạt đá có thể tạm bay vòng quanh Bennu.')


def measure(root, directory, backend, mode):
    os.environ['HF_HUB_OFFLINE']='1'
    spec=importlib.util.spec_from_file_location('production_audio',root/'scripts/audio/local.py')
    runtime=importlib.util.module_from_spec(spec)
    spec.loader.exec_module(runtime)
    config=json.loads((root/'src/audio/tts/tomhung-voice-profile.json').read_text(encoding='utf8'))
    options=config['emotions']['normal']
    engine=None
    rows=[]
    directory.mkdir(parents=True,exist_ok=True)
    for index,text in enumerate(TEXTS):
        init=None
        if engine is None:
            start=time.perf_counter()
            with redirect_stdout(sys.stderr):
                engine=runtime.tts_engine(backend)
            init=round(time.perf_counter()-start,3)
        wav=directory/f'{mode}-{index}.wav'
        start=time.perf_counter()
        with redirect_stdout(sys.stderr):
            info=runtime.synthesize(engine,{'voiceId':config['preset'],'text':text,'audioPath':str(wav),**options})
        rows.append({'line':index+1,'modelInitSeconds':init,'synthSeconds':round(time.perf_counter()-start,3),
                     'seconds':info['durationMs']/1000,'sha256':hashlib.sha256(wav.read_bytes()).hexdigest()})
        if mode=='cold':
            del engine
            engine=None
    return {'backend':backend,'mode':mode,'preset':config['preset'],'speed':options['speed'],'rows':rows,
            'modelFingerprint':config['modelFingerprint']}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('mode',choices=('cold','shared'))
    parser.add_argument('--root',type=Path,required=True)
    parser.add_argument('--local',type=Path,required=True)
    parser.add_argument('--backend',choices=('onnx','cuda'),default='onnx')
    args=parser.parse_args()
    report=measure(args.root,args.local,args.backend,args.mode)
    path=args.local/(args.mode+'.json')
    path.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
