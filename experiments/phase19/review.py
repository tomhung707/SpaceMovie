"""Render the Phase 19 review from read-only Batch 01 Final deliveries."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import sys
from time import perf_counter

from PIL import Image, ImageDraw, ImageFont

from typography import CACHE, ROOT, TypographyFilm, capture, prepare_art, run, read, save, sha, route_lock, verify_fonts, ASSETS
from delivery import zip_review, file_record
from native_backend import mux_native

EPISODES = {
    '01-sao-kim': (125,183, ['1 NGÀY','> 1 NĂM?!'], ['SINH NHẬT RỒI','SAO CHƯA QUAY XONG?'], 'time-progression','character-reaction'),
    '02-sao-hoa': (19,64, ['HOÀNG HÔN','XANH?!'], ['HÀNH TINH ĐỎ','HOÀNG HÔN XANH'], 'split-comparison','mystery-reveal'),
    '03-sao-thien-vuong': (165,25, ['MỘT ĐÊM','42 NĂM?!'], ['18 TUỔI ĐI NGỦ','60 TUỔI THỨC DẬY'], 'time-progression','impossible-situation'),
    '04-sao-thuy': (131,1290, ['430°C','VẪN CÓ BĂNG?!'], ['TÌM THẤY BĂNG','DƯỚI ĐÁY HỐ'], 'hot-vs-cold','hidden-object'),
    '05-mat-trang': (196,104, ['MẶT TRĂNG','BỎ ĐI?!'], ['THƯỚC DÂY','KÉO TỚI MẶT TRĂNG'], 'giant-vs-tiny','character-reaction'),
}
SAMPLE = [
    (['MỘT ĐÊM DÀI','42 NĂM?!'],['','42 NĂM'],'cyan'),
    (['430°C VẪN','CÓ BĂNG?!'],['430°C','BĂNG'],None),
    (['MẶT TRĂNG','ĐANG BỎ ĐI?!'],['','BỎ ĐI'],'yellow'),
    (['ĐIỀU GÌ','SẼ XẢY RA?'],['','XẢY RA'],'red'),
    (['VŨ TRỤ','BÍ ẨN'],['','BÍ ẨN'],'cyan'),
]
NAMES=['A. Be Vietnam Pro Black','B. Anton','C. Paytone One','D. Bungee']


def labeled_grid(rows, column_names, target, width=270, height=480):
    g=22; title_height=48; margin=26
    sheet=Image.new('RGB',(2*margin+len(column_names)*width+(len(column_names)-1)*g,
                          2*margin+title_height+len(rows)*height+(len(rows)-1)*g),'#11152A')
    draw=ImageDraw.Draw(sheet)
    font=ImageFont.truetype(str(ASSETS/'bevietnampro/BeVietnamPro-Bold.ttf'),14 if width<220 else 17)
    for i,name in enumerate(column_names):
        draw.text((margin+i*(width+g),margin),name,font=font,fill='#FFFFFF')
    for j,row in enumerate(rows):
        for i,file in enumerate(row):
            with Image.open(file) as png:
                tile=png.resize((width,height),Image.Resampling.LANCZOS)
                sheet.paste(tile,(margin+i*(width+g),margin+title_height+j*(height+g)))
    sheet.save(target,optimize=True)


def phrase_marks(lines, words, hue):
    return [[{'start':line.index(word),'end':line.index(word)+len(word),'color':hue or ('red' if '°' in word else 'cyan')}]
            if word else [] for line,word in zip(lines,words,strict=True)]


def compare_fonts(final, staging, out):
    episode=final/'03-sao-thien-vuong'
    film=TypographyFilm(episode/'film.mjs',CACHE/'native')
    timeline=read(episode/'aligned-timeline.json')
    specs=[]
    for i,(lines,words,color) in enumerate(SAMPLE):
        for face in 'abcd':
            specs.append({'id':f'{i+1}-{face}','frame':165,'lines':lines,'face':face,
                         'marks':phrase_marks(lines,words,color), 'layout':'scientific-paradox','keep':['60','TUỔI']})
    full_rows=[]
    for size,label in [((1080,1920),'full'),((360,640),'phone'),((180,320),'small')]:
        path=staging/label
        capture(film,timeline,specs,path,size)
        rows=[[path/f'{i+1}-{face}.png' for face in 'abcd'] for i in range(5)]
        if label=='full':
            full_rows=rows
            labeled_grid([rows[0]],NAMES,out/'thumbnail-font-comparison.png',360,640)
        if label=='small':
            labeled_grid(rows,NAMES,out/'typography-comparison.png',180,320)
        if label=='phone':
            labeled_grid(rows,NAMES,out/'typography-phone-360.jpg',360,640)
        shutil.copy2(path/'native-capture-qa.json',out/f'font-qa-{label}.json')
    assert full_rows
    accents=['Ắ Ằ Ẳ Ẵ Ặ','Ấ Ầ Ẩ Ẫ Ậ','Ế Ề Ể Ễ Ệ','Ố Ồ Ổ Ỗ Ộ','Ớ Ờ Ở Ỡ Ợ','Ứ Ừ Ử Ữ Ự','Đ Ỳ Ỷ Ỹ Ỵ']
    accents+= [value.lower() for value in accents]
    primer=Image.new('RGB',(1080,920),'#151930')
    draw=ImageDraw.Draw(primer)
    registry=verify_fonts()
    label_font=ImageFont.truetype(str(ASSETS/'bevietnampro/BeVietnamPro-Bold.ttf'),19)
    for i,face in enumerate('abcd'):
        font=ImageFont.truetype(str(ASSETS/registry['faces'][face]['file']),33)
        draw.text((18+270*i,18),NAMES[i],font=label_font,fill='#FFFFFF')
        for j,phrase in enumerate(accents):
            draw.text((20+270*i,82+j*56),phrase,font=font,fill='#45E7FF',stroke_width=3,stroke_fill='#100D20')
    primer.save(out/'vietnamese-diacritics.png',optimize=True)


def thumbnails(final, old, out):
    rows=[]
    timing={}
    for name,(frame,second,first_text,second_text,layout,alt) in EPISODES.items():
        began=perf_counter()
        episode=final/name
        target=out/'thumbnails'/name
        film=TypographyFilm(episode/'film.mjs',CACHE/'native')
        timeline=read(episode/'aligned-timeline.json')
        keywords={'01-sao-kim':{'1 NĂM':'yellow'},'02-sao-hoa':{'XANH':'cyan'},
                  '03-sao-thien-vuong':{'42 NĂM':'cyan','60 TUỔI':'yellow'},
                  '04-sao-thuy':{'430°C':'red','BĂNG':'cyan'},'05-mat-trang':{'BỎ ĐI':'yellow','MẶT TRĂNG':'cyan'}}[name]
        concepts=[]
        for id_,words,bg,when,other in [('B',first_text,layout,frame,second),('C',second_text,alt,second,frame)]:
            marks=[[{'start':line.index(text),'end':line.index(text)+len(text),'color':hue}
                    for text,hue in keywords.items() if text in line] for line in words]
            concepts.append({'id':id_,'lines':words,'frame':when,'secondFrame':other,'layout':bg,'marks':marks,'face':'b'})
        if name=='04-sao-thuy':concepts[1]['frame']=1310
        if name=='03-sao-thien-vuong':
            concepts[0].update(frame=25,secondFrame=165,keep=['18','60','TUỔI'])
            concepts[1].update(keep=['18','TUỔI'])
        if name=='02-sao-hoa':
            concepts[0].update(pose='reaction',hero=[270,641,1.14])
        if name=='01-sao-kim':
            concepts[0].update(pose='surprised',hero=[121,651,.93])
        if name=='05-mat-trang':
            concepts[1].update(pose=False)
        cache=capture(film,timeline,concepts,target,(1080,1920))
        original=old/name/'cover.png'
        shutil.copy2(original,target/'A.png')
        qa=read(target/'native-capture-qa.json')
        save(target/'thumbnail-spec.json',{'episode':name,'concepts':concepts,'approval':'HUMAN_REVIEW_PENDING',
             'sourcePreviewSha256':sha(episode/'preview.mp4'),'originalCoverSha256':sha(original),**cache})
        save(target/'thumbnail-qa.json',{'native':qa,'imageSha256':{key:sha(target/(key+'.png')) for key in 'ABC'},
             'status':'HUMAN_REVIEW_PENDING','mobileGalleryWidth':180,'duplicateOutputSha256':False})
        assert len({sha(target/(x+'.png')) for x in 'ABC'})==3
        rows.append([target/(x+'.png') for x in 'ABC'])
        timing[name]=round(perf_counter()-began,3)
    labeled_grid(rows,['A. Cover đã duyệt','B. Thiết kế mới','C. Bố cục khác'],out/'thumbnail-abc-gallery.jpg',180,320)
    return timing


def render_demo(film, stage, path, query, size='540x960'):
    if path.is_file(): return
    temp=path.with_suffix('.pending.mp4')
    with route_lock('native-render-device'):
        run('node',film.lemo/'core/render/video.mjs',stage,'--q',query,'--fps','30','--workers','4',
            '--size',size,'--out',temp,seconds=280)
    temp.replace(path)


def demos(final, out, stage):
    episode=final/'03-sao-thien-vuong'
    film=TypographyFilm(episode/'film.mjs',CACHE/'native')
    prepare_art(film,read(episode/'aligned-timeline.json'),stage)
    start=perf_counter()
    clips=[]
    for face in 'abcd':
        video=stage/(face+'.mp4')
        render_demo(film,stage,video,'mode=reel&face='+face)
        fields=json.loads(run('ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=nb_frames,duration','-of','json',video))['streams'][0]
        assert int(fields['nb_frames'])==240 and float(fields['duration'])==8
        clip=stage/(face+'-sound.mp4')
        run('ffmpeg','-v','error','-y','-i',video,'-i',episode/'master-audio.m4a','-map','0:v:0','-map','1:a:0',
            '-t','8','-c:v','copy','-c:a','aac','-b:a','128k',clip)
        clips.append(clip)
    stitch(clips,out/'subtitle-font-comparison.mp4',stage/'font-demo.ffconcat')
    render_demo(film,stage,out/'text-motion-reel.mp4','mode=motion')
    return round(perf_counter()-start,3)


def stitch(files, output, listing):
    listing.write_text('ffconcat version 1.0\n'+'\n'.join(f"file '{p.resolve().as_posix()}'" for p in files)+'\n',encoding='utf8')
    run('ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',listing,'-c','copy','-movflags','+faststart',output)


def pilot(final, target):
    from certify import verify
    lengths={}
    clips=[]
    for name in ('03-sao-thien-vuong','04-sao-thuy'):
        start=perf_counter()
        src=final/name
        where=target/name
        where.mkdir(parents=True,exist_ok=True)
        f=TypographyFilm(src/'film.mjs',CACHE/'native')
        scene=f.prepare(read(src/'aligned-timeline.json'),where)
        dest=where/'preview.mp4'
        f.render(scene,src/'master-audio.m4a',dest)
        for file in ('master-audio.m4a','music-qa.json','aligned-timeline.json','subtitle-qa.json','subtitles.srt',
                     'display-captions.srt','voice-transcript.txt'):
            shutil.copy2(src/file,where/file)
        run(sys.executable,ROOT/'experiments/phase16/sound/direct.py','bind','--out',where,'--preview',dest,seconds=95)
        proof=verify(where,dest)
        if proof['visualWarnings']:
            raise ValueError(f'{name} Typography caused rendered QA warnings: '+str(proof['visualWarnings']))
        def packets(video):
            return hashlib.sha256(run('ffmpeg','-v','error','-i',video,'-map','0:a:0','-c','copy','-f','adts','-')).hexdigest()
        assert packets(dest)==packets(src/'preview.mp4')
        proof.update({'sourcePreviewSha256':sha(src/'preview.mp4'),'aacBitstreamMatchesFinal':True,
                      'audioAlignment':read(src/'qa-report.json')['audioAlignment'],
                      'reviewStatus':'HUMAN_REVIEW_PENDING','autoPublishAllowed':False})
        save(where/'typography-pilot-qa.json',proof)
        lengths[name]=round(perf_counter()-start,3)
        clips.append((src/'preview.mp4',dest))
    return lengths,clips


def old_new(clips,out):
    command=['-v','error','-y']
    for old,new in clips: command.extend(['-t','5','-i',old,'-t','5','-i',new])
    filters=[]
    for i in range(len(clips)*2):
        filters.append(f'[{i}:v]setpts=PTS-STARTPTS,scale=360:640[v{i}]')
    filters.extend(['[v0][v1]hstack=shortest=1[a]','[v2][v3]hstack=shortest=1[b]','[a][0:a][b][2:a]concat=n=2:v=1:a=1[v][aout]'])
    run('ffmpeg',*command,'-filter_complex',';'.join(filters),'-map','[v]','-map','[aout]',
        '-c:v','libx264','-crf','20','-preset','fast','-pix_fmt','yuv420p','-c:a','aac',out)


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('studio',type=Path)
    parser.add_argument('--part',choices=['images','demos','pilots'],required=True)
    parser.add_argument('--output',type=Path)
    args=parser.parse_args()
    studio=args.studio.resolve()
    batches=studio/'out/deliveries/batches'
    final=batches/'vu-tru-bi-an-batch-01-final'
    old=batches/'vu-tru-bi-an-batch-01-master'
    out=args.output.resolve() if args.output else studio/'out/phase19-review'
    out.mkdir(parents=True,exist_ok=True)
    started=perf_counter()
    registry=verify_fonts()
    save(out/'font-license-report.json',{k:v for k,v in registry.items() if k!='tokens'})
    if args.part=='images':
        timing=thumbnails(final,old,out)
        compare_fonts(final,CACHE/'phase19-font-comparison',out)
    elif args.part=='demos':
        timing={'demosSeconds':demos(final,out,CACHE/'phase19-demo')}
    else:
        os.environ.setdefault('TOMHUNG_SCORE_ROOT',str(studio/'.cache/tomhung-production/music'))
        os.environ.setdefault('TOMHUNG_MIX_STORAGE',str(studio/'.cache/tomhung-production/mix-storage'))
        timing,clips=pilot(final,out/'pilots')
        old_new(clips,out/'old-new-typography.mp4')
    save(out/f'performance-{args.part}.json',{'wallSeconds':round(perf_counter()-started,3),'byStage':timing})


if __name__=='__main__':
    main()
