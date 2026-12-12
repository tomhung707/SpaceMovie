from prepare import CACHE, REVIEW, STUDIO
from render import render
from review import read, save

if __name__=='__main__':
    folder=CACHE/'warm-galaxies'
    folder.mkdir(parents=True,exist_ok=True)
    original=read(REVIEW/'galaxies-render.json')
    donor=STUDIO/'out/phase15-benchmark/out/cosmic-phase14c-phase15-galaxies'
    if render('galaxies',REVIEW/'01-galaxies/resolved-spec.json',donor/'timeline.json',donor/'master-audio.m4a',folder):
        raise SystemExit(1)
    warm=read(folder/'galaxies-render.json')
    assert warm['cached']==original['totalFrames'] and not warm['captured']
    assert warm['sha256']==original['sha256'] and warm['bundleSha256']==original['bundleSha256']
    save(REVIEW/'warm-resume.json',{'original':original,'resume':warm,'mp4ByteIdentical':True})

