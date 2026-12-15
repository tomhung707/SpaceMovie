"""Separate decoder/renderer measurements from claims that need semantic review."""
import argparse
from pathlib import Path
import sys

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'phase20b'))
from usage import read, write
from visual import review
from bennu import sha


def evidence(folder,output):
    digest=sha(folder/'preview.mp4')
    proof=read(folder/'preview-evidence.json')
    qa=read(folder/'qa-report.json')
    native=read(folder/'native-visual-qa.json')
    if proof['sha256']!=digest or qa['previewSha256']!=digest:
        raise ValueError('Measured evidence belongs to a different preview')
    compact=review(folder,output)
    caption=proof['caption']
    motion=proof['motion']
    summary={'previewSha256':digest,'assetRegistryResolution':len(read(folder/'asset-resolution.json')['modules']),
             'renderIntegrity':{'decodedFrames':proof['decodedFrames'],'nativeFrames':native['checkedFrames'],
                                'deterministicSeek':native['deterministicSeek'],'issues':len(native['issues'])},
             'textSafeZonesAndClipping':{'nativeIssues':len(native['issues']),'runtimeWarnings':proof['visualWarnings']},
             'subtitle':{'cps':caption['maxCps'],'duplicates':len(caption['duplicates']),'status':caption['status'],
                         'burnInMatchesSrt':proof['captionFrameAndSrtMatch']},
             'characterVisibility':{'nativeActionBeats':native['hostActions'],'runtimeWarnings':proof['visualWarnings']},
             'objectMotion':motion,
             'freeze':compact['picture']['longStillSpans'],
             'boundaryMotion':compact['picture']['borders'],
             'audio':{'finalMix':proof['audio'],'mixStatus':qa['audioMix'],'alignment':qa['audioAlignment']},
             'musicLicense':proof['musicGate'],
             'openChecks':{'textContrast':'Fixture-specific pixel test available for Bennu. General color across footage needs marked regions.',
                           'cameraScale':'Absolute scale and motivated framing require shot-specific evidence.',
                           'continuity':'Luma change is a triage signal. Verify continuous transitions on targeted decoded frames.',
                           'semantic':'See current preview semantic receipt.'}}
    write(output/'machine-evidence.json',summary)
    print(digest,proof['decodedFrames'],caption['status'],qa['audioAlignment'],flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder',type=Path)
    parser.add_argument('--output',type=Path,required=True)
    args=parser.parse_args()
    evidence(args.folder,args.output)
