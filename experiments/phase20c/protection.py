"""Verify the immutable production inputs and optional delivery library using local receipts."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def sha(path):
    with path.open('rb') as source:
        return hashlib.file_digest(source,'sha256').hexdigest()


def verify(path, expected):
    if sha(path)!=expected.lower():
        raise ValueError(f'SHA mismatch for {path.name}')


def git(root,*args):
    return subprocess.check_output(['git','-C',str(root),*args],text=True).strip()


def check(root, library):
    out=root/'out'
    audit=read(out/'vu-tru-bi-an-series-audit/SERIES_AUDIT.json')
    refs={'main':git(root,'rev-parse','main'),'tagTarget':git(root,'rev-parse','tomhung-production-v3.1^{}')}
    if refs!={'main':'2e10ad31debacd60efbad1ac1179a74d3c07cee1','tagTarget':'d24dafae544847a34494684007d3e74629978c8c'}:
        raise ValueError('Expected production baseline changed')
    checked={'previews':0,'masters':0,'thumbnails':0,'approvals':0,'exportedFiles':0}
    folders=set()
    for e in audit['episodes']:
        preview=Path(e['preview']['path'])
        verify(preview,e['preview']['sha256'])
        checked['previews']+=1
        if e['batch']==1:
            for key in ('thumbnail','master','approval'):
                verify(Path(e[key]['path']),e[key]['sha256'])
                checked[key+'s']+=1
            if library:
                target=Path(e['exportFolder'])
                verify(target/'video.mp4',e['master']['sha256'])
                verify(target/'thumbnail.png',e['thumbnail']['sha256'])
                if (target/'title.txt').read_text(encoding='utf-8-sig').splitlines()!=[e['approvedTitle']]:
                    raise ValueError('Export title mismatch')
        else:
            d=preview.parent
            export=read(d/'master-export.json')
            if export['previewSha256']!=e['preview']['sha256'] or export['autoPublishAllowed']:
                raise ValueError('Unexpected approval binding')
            master=d/(d.name.removeprefix('cosmic-tomhung-')+'-1080x1920.mp4')
            verify(master,export['masterSha256'])
            verify(d/'approval.json',export['approvalSha256'])
            verify(d/'thumbnail/thumbnail.png',export['files']['thumbnail.png']['sha256'])
            for key in ('thumbnail','master','approval'):
                checked[key+'s']+=1
            if library:
                target=Path(export['folder'])
                for name in ('video.mp4','thumbnail.png','title.txt'):
                    verify(target/name,export['files'][name]['sha256'])
        if library:
            if {p.name for p in target.iterdir()}!={'video.mp4','thumbnail.png','title.txt'} or target in folders:
                raise ValueError('Unexpected export directory contents')
            folders.add(target)
            checked['exportedFiles']+=3
    if (library and checked['exportedFiles']!=45) or any(checked[key]!=15 for key in ('previews','masters','thumbnails','approvals')):
        raise ValueError('Incomplete production checks')
    return {**refs, **checked,'libraryVerified':library,'status':'PASS'}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--studio',type=Path,required=True)
    parser.add_argument('--library',action='store_true')
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    report=check(args.studio,args.library)
    args.output.write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
    print(report)
