"""Render labeled audition cards and prepare separate media and report packages."""
import argparse
import json
from pathlib import Path
import shutil
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from audition import RATE_HZ,ffmpeg,normalize,pcm,read,save,sentence_rows,sha,summary,write

LABELS={'A':'Original','B':'Fast Natural','C':'Dynamic Storyteller','D':'High Energy Shorts'}
PALETTES={'A':'#8DC3E8','B':'#ABDFBE','C':'#F7CE76','D':'#F9999F'}
BENNU='cosmic-tomhung-topic-a171adf038-lemo'


def hms(s):
    return f'{int(s//60):02}:{s%60:06.3f}'


def reel(studio,out,cache):
    report=read(out/'VOICE_COMPARISON.json')
    folder=studio/'assets/fonts/phase19/bevietnampro'
    fonts={size:ImageFont.truetype(str(folder/'BeVietnamPro-Bold.ttf'),size) for size in (16,20,24,31,39,45)}
    parts=[]
    video=[]
    position=0
    index=[]
    for row in report['trials']:
        letter,group=row['variant'],row['groupIndex']
        audio=pcm(cache/row['audioLocalName'])
        sample_frames=int(np.ceil(len(audio)/(RATE_HZ/30)))
        audio=np.pad(audio,(0,sample_frames*(RATE_HZ//30)-len(audio)))
        marker=np.zeros(RATE_HZ//2)
        piece=np.concatenate([audio,marker])
        clip_duration=len(piece)/RATE_HZ
        title=Image.new('RGB',(720,404),'#101B31')
        draw=ImageDraw.Draw(title)
        shade=PALETTES[letter]
        draw.rounded_rectangle((36,48,108,126),20,fill=shade)
        draw.text((72,87),letter,anchor='mm',font=fonts[45],fill='#101B31')
        draw.text((129,58),LABELS[letter],font=fonts[39],fill='#F2F6FF')
        draw.text((131,113),row['group'],font=fonts[24],fill='#BAC7DB')
        base=next(item for item in report['trials'] if item['groupIndex']==group and item['variant']=='A')
        rate=row['measurements']['syllablesPerSecond']
        relative=rate/base['measurements']['syllablesPerSecond']
        draw.text((40,177),f'{rate:.2f} âm tiết/giây  ·  {relative:.2f}× A',font=fonts[31],fill=shade)
        draw.text((40,224),f"{row['measurements']['seconds']:.2f} giây  ·  voice-only",font=fonts[20],fill='#BAC7DB')
        for x,value in enumerate(row['measurements']['energyContourDbfs']):
            y=max(17,min(55,64+int(value)))
            draw.rounded_rectangle((40+29*x,331-y,57+29*x,331+y//4),5,fill=shade)
        draw.text((40,362),f'{hms(position)}   →   {hms(position+len(audio)/RATE_HZ)}',font=fonts[16],fill='#E2EBF7')
        png=cache/f'card-{group}-{letter}.png'
        title.save(png)
        segment=cache/f'card-{group}-{letter}.mp4'
        ffmpeg('-loglevel','error','-y','-loop','1','-framerate','30','-i',png,'-frames:v',sample_frames+15,
               '-pix_fmt','yuv420p','-c:v','libx264','-preset','ultrafast','-crf','23',segment)
        parts.append(piece)
        video.append("file '"+segment.name+"'")
        index.append({'variant':letter,'group':row['group'],'startSeconds':round(position,3),
                      'endSeconds':round(position+len(audio)/RATE_HZ,3),'realRate':rate,'relativeToA':round(relative,3)})
        position+=clip_duration
    audio_path=cache/'abcd.wav'
    save(audio_path,np.concatenate(parts))
    listing=cache/'cards.ffconcat'
    listing.write_text('ffconcat version 1.0\n'+'\n'.join(video)+'\n',encoding='utf8')
    ffmpeg('-loglevel','error','-y','-i',audio_path,'-c:a','aac','-b:a','144k',out/'voice-abcd-comparison.m4a')
    ffmpeg('-loglevel','error','-y','-f','concat','-safe','1','-i',listing,'-i',out/'voice-abcd-comparison.m4a',
           '-c','copy','-shortest','-movflags','+faststart',out/'voice-abcd-comparison.mp4')
    write(out/'VOICE_REEL_INDEX.json',index)


def pilot_media(studio,out,case,cache):
    work=Path(__file__).resolve().parents[2]
    before_root=studio/'.cache/phase20b-efficiency'
    before=read(before_root/'projects'/BENNU/'vo.manifest.json')
    after=read(work/'projects'/BENNU/'vo.manifest.json')
    delivery=case/'deliveries'/BENNU
    audio_proof=read(delivery/'preview-evidence.json')
    if sha(delivery/'preview.mp4')!=audio_proof['sha256']:
        raise ValueError('Pilot preview and evidence do not match')
    for src,name in ((delivery/'preview.mp4','bennu-new-preview.mp4'),
                     (studio/'out/phase20c-review/bennu-C-preview.mp4','bennu-original-preview.mp4'),
                     (delivery/'contact-sheet.webp','bennu-contact-sheet.webp'),
                     (delivery/'subtitles.srt','bennu-accessibility.srt'),
                     (delivery/'display-captions.srt','bennu-display.srt'),
                     (delivery/'thumbnail/thumbnail.png','bennu-thumbnail.png'),
                     (delivery/'qa-report.json','BENNU_PILOT_QA.json'),
                     (delivery/'semantic-qa.json','BENNU_PILOT_SEMANTIC.json'),
                     (case/'voice-performance.json','voice-performance.json'),
                     (case/'pilot-cues.json','BENNU_CUE_EVIDENCE.json')):
        shutil.copyfile(src,out/name)
    expected=read(studio/'out/phase20c-review/SHA256_MANIFEST.json')['bennu-C-preview.mp4']['sha256']
    if sha(out/'bennu-original-preview.mp4')!=expected:
        raise ValueError('Original Bennu preview digest changed')
    audio_parts=[]
    metrics={}
    for label,root,manifest in (('before',before_root,before),('after',work,after)):
        rows=[]
        all_utterances=[]
        for row in manifest['utterances']:
            samples=pcm(root/'public'/row['audioPath'])
            all_utterances.append(samples)
            rows.append({'shot':row['shotId'],'text':row['text'],'speed':row['speed'],
                         'alignmentConfidenceMedian':float(np.median([x.get('confidence') or 0 for x in row['captions']])),
                         'sentences':sentence_rows(row),**summary(samples,row['text'])})
        preview=out/('bennu-original-preview.mp4' if label=='before' else 'bennu-new-preview.mp4')
        metrics[label]={'voice':rows,'voiceDurationSeconds':round(sum(r['seconds'] for r in rows),3),
                        'previewSha256':sha(preview),'earlyVoiceExcerptShots':2}
        first=np.concatenate(all_utterances[:2])
        calibrated,_=normalize(first,cache/'meter.wav')
        audio_parts.append(calibrated)
    compare=cache/'rewrite.wav'
    save(compare,np.concatenate([audio_parts[0],np.zeros(RATE_HZ),audio_parts[1]]))
    ffmpeg('-loglevel','error','-y','-i',compare,'-c:a','aac','-b:a','144k',out/'rewritten-storytelling-comparison.m4a')
    one=out/'bennu-original-preview.mp4'
    two=out/'bennu-new-preview.mp4'
    video_audio=[]
    for prefix,preview in (('A',one),('B',two)):
        stem=cache/f'bennu-{prefix}-mix.m4a'
        ffmpeg('-loglevel','error','-y','-i',preview,'-t','12','-map','0:a:0','-c:a','aac','-b:a','160k',stem)
        video_audio.append("file '"+stem.name+"'")
    listing=cache/'mix.ffconcat'
    listing.write_text('ffconcat version 1.0\n'+'\n'.join(video_audio)+'\n',encoding='utf8')
    ffmpeg('-loglevel','error','-y','-f','concat','-safe','1','-i',listing,'-c:a','aac','-b:a','160k',out/'full-mix-comparison.m4a')
    # Sequential A/B keeps each narration at its original rate and with its own mix.
    label_font=studio/'assets/fonts/phase19/bevietnampro/BeVietnamPro-Bold.ttf'
    clips=[]
    for label,preview in (('A',one),('B',two)):
        card=Image.new('RGBA',(540,960),(0,0,0,0))
        draw=ImageDraw.Draw(card)
        font=ImageFont.truetype(str(label_font),18)
        draw.rounded_rectangle((16,898,235,945),10,fill='#101B31')
        draw.text((27,909),'A · Bennu gốc' if label=='A' else 'B · Bennu thử giọng C',font=font,fill='#FAF3D7')
        overlay=cache/f'bennu-{label}-label.png'
        card.save(overlay)
        part=cache/f'bennu-{label}-marked.mp4'
        ffmpeg('-loglevel','error','-y','-i',preview,'-i',overlay,'-filter_complex','[0:v][1:v]overlay',
               '-map','0:a:0','-c:v','libx264','-crf','26','-preset','fast','-c:a','aac','-b:a','124k',part)
        clips.append("file '"+part.name+"'")
    listing=cache/'bennu-video.ffconcat'
    listing.write_text('ffconcat version 1.0\n'+'\n'.join(clips)+'\n',encoding='utf8')
    ffmpeg('-loglevel','error','-y','-f','concat','-safe','1','-i',listing,'-c','copy','-movflags','+faststart',out/'bennu-video-ab-comparison.mp4')
    write(out/'BENNU_VOICE_MEASUREMENTS.json',{'variants':metrics,
          'comparisonAudioOrder':{'rewrite':'original 2 shots, 1 second gap, revised 2 shots','fullMix':'A 12 sec then B 12 sec'},
          'pilot':{'integratedLufs':audio_proof['audio']['integratedLufs'],'truePeakDbtp':audio_proof['audio']['truePeakDbtp'],
                   'decodedFrames':audio_proof['decodedFrames'],'durationSeconds':audio_proof['seconds'],
                   'reviewStatus':audio_proof['reviewStatus'],'alignment':audio_proof['audioAlignment'],
                   'captionCps':audio_proof['caption']['maxCps']}})


def package(out):
    evidence=sorted(p for p in out.iterdir() if p.is_file() and p.suffix in ('.md','.json','.webp','.srt')
                    and p.name!='SHA256_MANIFEST.json')
    media=sorted(p for p in out.iterdir() if p.is_file() and p.suffix in ('.mp4','.m4a','.png','.wav'))
    receipts={file.name:{'bytes':file.stat().st_size,'sha256':sha(file)} for file in evidence+media}
    for name,files in (('phase20d-chatgpt-review-lite.zip',evidence),('phase20d-voice-chatgpt-review.zip',evidence+media)):
        with ZipFile(out/name,'w') as archive:
            for file in files:
                archive.write(file,file.name,compress_type=ZIP_DEFLATED if file.suffix in ('.md','.json','.srt','.wav') else ZIP_STORED)
            archive.writestr('manifest.json',json.dumps({p.name:receipts[p.name] for p in files},indent=2))
        with ZipFile(out/name) as archive:
            if archive.testzip() is not None:
                raise ValueError('Corrupt archive')
        receipts[name]={'bytes':(out/name).stat().st_size,'sha256':sha(out/name)}
    write(out/'SHA256_MANIFEST.json',receipts)
    print({key:val for key,val in receipts.items() if key.endswith('.zip')},flush=True)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('stage',choices=('reel','pilot','package'))
    for option in ('studio','out','cache','case'):
        p.add_argument('--'+option,type=Path)
    args=p.parse_args()
    if args.stage=='reel':
        reel(args.studio,args.out,args.cache)
    elif args.stage=='pilot':
        pilot_media(args.studio,args.out,args.case,args.cache)
    else:
        package(args.out)
