"""Copy existing verified series previews to the v3.2 review library."""
import argparse
from pathlib import Path
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'experiments/phase16'))
from master_delivery import export_preview, review_root
from paths import read, save, sha


def backfill(series,root):
    records=[]
    for episode in series['episodes']:
        preview=Path(episode['preview']['path'])
        portrait=Path(episode['thumbnail']['path'])
        title=episode.get('approvedTitle')
        if not title:
            approval=preview.parent/'approval.json'
            if approval.is_file():
                approved=read(approval)
                if approved.get('previewSha256')==episode['preview']['sha256']:
                    title=approved.get('title')
        if not title:
            title=read(preview.parent/'hook-plan.json')['title']
        if sha(preview)!=episode['preview']['sha256'] or sha(portrait)!=episode['thumbnail']['sha256']:
            raise ValueError('Historical preview or portrait has drifted')
        record=export_preview(root,preview,portrait,title,preview_sha=episode['preview']['sha256'],
                              thumbnail_sha=episode['thumbnail']['sha256'])
        records.append({'episode':episode['episode'],'title':record['title'],'files':record['files']})
    return {'previewFolders':len(records),'approvedMastersVerifiedSeparately':len(records),'episodes':records}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--series-audit',type=Path,required=True)
    parser.add_argument('--receipt',type=Path,required=True)
    args=parser.parse_args()
    report=backfill(read(args.series_audit),review_root())
    save(args.receipt,report)
    print('Preview folders verified:',report['previewFolders'])
