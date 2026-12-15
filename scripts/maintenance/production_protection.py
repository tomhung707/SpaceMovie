"""Record protected inputs and user data before and after a production release."""
import argparse
import hashlib
import json
from pathlib import Path

def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

def sha(path):
    with path.open('rb') as source:
        return hashlib.file_digest(source,'sha256').hexdigest()

def files_in(root):
    if not root.is_dir():
        return ()
    return (path for path in root.rglob('*') if path.is_file() and not path.is_symlink())

def protection(studio):
    series=read(studio/'out/vu-tru-bi-an-series-audit/SERIES_AUDIT.json')['episodes']
    files=set()
    for row in series:
        preview=Path(row['preview']['path'])
        thumbnail=Path(row['thumbnail']['path'])
        files.update((preview,thumbnail))
        source=Path(row['projectPath'])
        files.update(p for p in files_in(source) if p.suffix.lower() in ('.json','.md','.mjs','.srt','.txt') and '.cache' not in p.parts)
        if row['batch']==1:
            files.update((Path(row['master']['path']),Path(row['approval']['path'])))
            folders=(Path(row['master']['path']).parent, Path(row['exportFolder']))
            for folder in folders:
                files.update(p for p in files_in(folder) if p.suffix.lower() in ('.json','.srt','.txt','.md','.mp4','.png'))
        else:
            dest=preview.parent
            export=read(dest/'master-export.json')
            files.update(p for p in files_in(Path(export['folder'])))
            files.update(p for p in dest.glob('*.mp4'))
            files.update(dest/name for name in ('approval.json','master-export.json','master-receipt.json','master-music-license-gate.json') if (dest/name).exists())
            files.update(p for p in files_in(dest/'publish-package') if p.suffix.lower() in ('.json','.txt','.md','.srt'))
    files.update(files_in(studio/'assets/fonts/phase19'))
    for file in ('assets/audio.registry.json','assets/visual.registry.json','assets/character.registry.json',
                 'src/audio/tts/tomhung-voice-profile.json','experiments/phase16/sound/VOICE_EVIDENCE.md',
                 'experiments/phase17a/lemo-lock.json','.cache/tomhung-production/music/score-registry.json',
                 'public/bgm/tomhung-nebula-reverie.wav'):
        path=studio/file
        if path.is_file():
            files.add(path)
    registry=read(studio/'assets/audio.registry.json')
    for items in registry.values():
        if not isinstance(items,list):
            continue
        for item in items:
            if isinstance(item,dict) and isinstance(item.get('path'),str):
                path=studio/'public'/item['path']
                if path.is_file() and path.resolve().is_relative_to(studio/'public'):
                    files.add(path)
    rev=read(studio/'src/audio/tts/tomhung-voice-profile.json')['modelFingerprint']
    model=studio/'.cache/huggingface/hub/models--pnnbao-ump--VieNeu-TTS-v3-Turbo/snapshots'/rev
    required=('config.json','denoiser.onnx','onnx_update/config.json','onnx_update/tokenizer.json',
              'onnx_update/vieneu_acoustic_cached.onnx','onnx_update/vieneu_backbone_shared.data',
              'onnx_update/vieneu_decode_step.onnx','onnx_update/vieneu_prefill.onnx','onnx_update/vieneu_v3_heads.npz')
    files.update(model/filename for filename in required)
    library=Path('D:/TomHung-Videos')
    rows={}
    for file in sorted(files):
        key=file.relative_to(studio).as_posix() if file.is_relative_to(studio) else 'LIBRARY/'+file.relative_to(library).as_posix()
        rows[key]={'bytes':file.stat().st_size,'sha256':sha(file)}
    return {'episodeCount':len(series),'fileCount':len(rows),'voiceRevision':rev,'files':rows}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--studio',type=Path,required=True)
    p.add_argument('--output',type=Path,required=True)
    p.add_argument('--verify',type=Path)
    args=p.parse_args()
    result=protection(args.studio.resolve(strict=True))
    if args.verify and read(args.verify)!=result:
        raise ValueError('One or more protected artifacts changed')
    args.output.write_text(json.dumps(result,indent=2,ensure_ascii=False)+'\n',encoding='utf8')
    print(result['fileCount'],'protected artifacts')
