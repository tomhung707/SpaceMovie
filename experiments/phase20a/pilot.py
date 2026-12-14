"""Run the controlled pilot from an isolated worktree using installed Studio resources."""

import argparse
import contextlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time
from types import SimpleNamespace

from editorial import EDITORIAL, TOPIC

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=('voice','cold','warm'))
    parser.add_argument('--resources',type=Path,required=True)
    parser.add_argument('--side',choices=('A','B'),default='A')
    parser.add_argument('--run-id',choices=('trial','controlled'),default='trial')
    options = parser.parse_args()
    common = ROOT/'.cache/phase20a-pilot/common'
    case = ROOT/'.cache/phase20a-pilot'/options.run_id/options.side if options.run_id=='controlled' else ROOT/'.cache/phase20a-pilot'/options.side
    cache = common if options.mode == 'voice' else case/'topic-cache'
    os.environ.update(TOMHUNG_RESOURCE_ROOT=str(options.resources.resolve()),TOMHUNG_TOPIC_CACHE=str(cache),
                      TOMHUNG_TOPIC_OUT=str(case/'deliveries'),TOMHUNG_MIX_STORAGE=str(case/'mix-storage'),
                      TOMHUNG_SCORE_ROOT=str(options.resources.resolve()/'.cache/tomhung-production/music'))
    sys.path.insert(0,str(ROOT/'experiments/phase16'))
    from paths import read, save
    import topic
    from topic import process, topic_id

    slug = topic_id(TOPIC)+'-lemo'
    draft = cache/'topics'/slug
    case.mkdir(parents=True,exist_ok=True)

    def run(stage):
        return process(TOPIC,SimpleNamespace(stage=stage,visual_backend='lemo-native'))

    if options.mode == 'voice':
        run('init')
        save(draft/'editorial.json', EDITORIAL)
        run('voice')
        return

    early = {}
    if options.side == 'B' and options.mode == 'cold':
        base = topic.TypographyFilm

        class EarlyStillsFilm(base):
            def prepare(self, timeline, output):
                scene = super().prepare(timeline,output)
                from compact import contact, keyframes
                from PIL import Image
                reviews = case/'early-stills'
                reviews.mkdir(exist_ok=True)
                picks = keyframes(timeline,read(output/'native-events.json')['events'])

                def sample(kind, frames):
                    times = [f'{row["frame"]/30:.7f}' for row in frames]
                    mark = time.perf_counter()
                    command = ['node',str(self.lemo/'core/render/still.mjs'),str(scene['path']),*times,
                               '--out',str(reviews),'--prefix',kind+'-','--size','540x960']
                    with (reviews/f'{kind}.log').open('wb') as log:
                        subprocess.run(command,stdout=log,stderr=subprocess.STDOUT,check=True,timeout=90)
                    early[kind] = {'wallSeconds':round(time.perf_counter()-mark,3),'frames':len(frames)}
                    return [reviews/f'{kind}-{t}.jpg' for t in times]

                style, = sample('style',picks[:1])
                Image.open(style).save(case/'style-frame.webp',quality=84)
                thumbnails = [Image.open(path) for path in sample('key-stills',picks)]
                contact(thumbnails,picks,case/'early-contact.webp')
                save(case/'early-stills-performance.json',early)
                return scene

        topic.TypographyFilm = EarlyStillsFilm

    started = time.perf_counter()
    raw = case/f'{options.mode}.log'
    with raw.open('w',encoding='utf8',buffering=1) as log, contextlib.redirect_stdout(log), contextlib.redirect_stderr(log):
        if options.mode == 'cold' and not (draft/'topic.json').is_file():
            run('init')
            editorial = read(common/'topics'/slug/'editorial.json')
            if options.run_id == 'controlled':
                phrases = read(HERE/'phrases.json')
                editorial['durationExceptionReason'] = EDITORIAL['durationExceptionReason']
                for beat in editorial['beats']:
                    beat['displayPhrases'] = phrases[beat['id']]
            save(draft/'editorial.json', editorial)
            shutil.copyfile(HERE/'film.mjs', draft/'film.mjs')
        import originate
        from paths import sha
        donor = ROOT/'out'/('cosmic-tomhung-'+slug)
        common_receipt = read(common/(slug+'-audio-receipt.json'))
        common_spec = common/'topics'/slug/(slug+'-spec.json')

        def without_display_plan(file):
            value = read(file)
            value['scenes'] = [{k:v for k,v in row.items() if k!='displayPhrases'} for row in value['scenes']]
            return value

        # Narration and alignment are common input to both arms. Validate the donor before reuse.
        def use_donor(ticket, name):
            require = (name == slug and common_receipt['specSha256'] == sha(common_spec)
                and without_display_plan(common_spec) == without_display_plan(ticket/(name+'-spec.json'))
                and sha(ticket/(name+'-research.json')) == sha(common/'topics'/slug/(slug+'-research.json'))
                and common_receipt['timelineSha256'] == sha(donor/'timeline.json')
                and common_receipt['audioSha256'] == sha(donor/'master-audio.m4a'))
            if not require:
                raise ValueError('Frozen voice donor or scene spec changed')
        originate.prepare_voice = use_donor
        if options.mode == 'warm' and options.side == 'B':
            from compact import verify_reuse
            folder = case/'deliveries'/('cosmic-tomhung-'+slug)
            verify_reuse(folder,draft,read(case/'warm-fingerprint.json'))
            print('CHECKPOINT_VERIFIED · Reused QA and delivery evidence for identical inputs')
        else:
            folder = run('preview' if options.mode=='cold' else 'resume')
        if options.mode=='cold':
            from compact import ARTIFACTS, fingerprint
            save(case/'warm-fingerprint.json',fingerprint(folder,draft,(*ARTIFACTS,'contact-sheet.webp')))
    save(case/f'{options.mode}-performance.json',{'side':options.side,'run':options.mode,
        'wallSeconds':round(time.perf_counter()-started,3),'consoleBaselineBytes':raw.stat().st_size,
        'previewSha256':sha(folder/'preview.mp4'),'rawLogSaved':True,'earlyStills':early})
    print(options.side,options.mode,folder,flush=True)


if __name__ == '__main__':
    main()
