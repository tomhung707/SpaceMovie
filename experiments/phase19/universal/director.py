"""Validation and asset resolution for artist-authored, topic-independent posters."""
import json
import re
from pathlib import Path

UNIVERSAL=Path(__file__).resolve().parent
SCHEMA='universal-thumbnail-v1'
ASPECTS={'9:16':(1080,1920),'4:5':(1080,1350),'1:1':(1080,1080),'16:9':(1920,1080)}
STUDY_SIZES={(360,640),(180,320),(2160,3840),(1080,1920),(1080,1350),(1080,1080),(1920,1080)}
POSTER_FIELDS=('subject','phenomenon','curiosity','visualContrast','characterIntent','camera',
               'foreground','backgroundIntent','scaleRelationship','metaphor','science')
SAFE_KEY=re.compile(r'[a-z][a-z0-9-]{1,55}\Z')
COLOR=re.compile(r'#[0-9a-fA-F]{6}\Z')
PATH_DATA=re.compile(r'[MmZzLlHhVvCcSsQqTtAa0-9.,+\- eE\s]+\Z')


def read(file):
    return json.loads(file.read_text(encoding='utf-8-sig'))


def finite(value,low,high):
    return type(value) in (int,float) and low<=value<=high


def require(condition, message):
    if not condition:
        raise ValueError('Thumbnail art: '+message)


def color(value,gradients=()):
    return isinstance(value,str) and (value=='none' or bool(COLOR.fullmatch(value)) or value in gradients)


def registry():
    digest=read(UNIVERSAL/'asset-index.json')
    assets={}
    for file in sorted((UNIVERSAL/'registered').glob('*.json')):
        asset=read(file)
        validate_asset(asset)
        key=asset['id']
        require(key==file.stem and key not in assets and key not in digest['builtins'],'duplicate or mismatched asset '+key)
        assets[key]=asset
    return digest,assets


def validate_asset(asset):
    key=asset.get('id','')
    require(SAFE_KEY.fullmatch(key) and asset.get('license')=='ORIGINAL-INTERNAL', 'registered asset id and license')
    require(isinstance(asset.get('description'),str) and bool(asset['description'].strip()),'asset description '+key)
    gradients=asset.get('gradients',{})
    for name,definition in gradients.items():
        require(SAFE_KEY.fullmatch(name) and definition.get('kind') in ('linear','radial'),'invalid gradient '+name)
        stops=definition.get('stops',[])
        require(2<=len(stops)<=8 and all(len(stop)==2 and finite(stop[0],0,1) and color(stop[1]) and stop[1]!='none'
                for stop in stops),'invalid gradient stops '+name)
    shapes=asset.get('shapes',[])
    require(isinstance(shapes,list) and 1<=len(shapes)<=80,'asset shape count '+key)
    dimensions={'ellipse':('x','y','rx','ry'),'rect':('x','y','w','h','r'),'line':('x','y','toX','toY')}
    for shape in shapes:
        kind=shape.get('kind')
        require(kind in ('ellipse','rect','line','path'),'invalid shape '+key)
        if kind=='path':
            d=shape.get('d','')
            require(isinstance(d,str) and len(d)<5000 and PATH_DATA.fullmatch(d),'invalid path '+key)
        else:
            require(all(finite(shape.get(prop,0),-350,350) for prop in dimensions[kind]),'coordinates '+key)
        require(color(shape.get('fill','none'),gradients) and color(shape.get('stroke','none'),gradients),'paint '+key)
        require(finite(shape.get('alpha',1),0,1) and finite(shape.get('strokeWidth',0),0,30),'stroke or opacity '+key)


def validate(plan, editorial=None):
    require(isinstance(plan,dict) and plan.get('schema')==SCHEMA,'author a '+SCHEMA+' plan in editorial.thumbnailArt')
    digest,assets=registry()
    require(all(isinstance(plan.get(k),str) and plan[k].strip() for k in POSTER_FIELDS),'missing science or art direction')
    require(plan.get('composition') in digest['compositions'],'composition is missing or unknown')
    require(plan.get('background') in digest['backgrounds'],'background is missing or unknown')
    palette=plan.get('palette',{})
    require(all(isinstance(palette.get(k),str) and COLOR.fullmatch(palette[k]) for k in ('top','bottom','accent')),'palette colors')
    lines=plan.get('lines',[])
    require(isinstance(lines,list) and 1<=len(lines)<=2 and all(isinstance(line,str) and 1<=len(line.strip())<=27 for line in lines),'one or two concise headline lines')
    marks=plan.get('marks',[[] for line in lines])
    require(len(lines)==len(marks) and sum(map(len,marks))<=2,'one or two emphasis groups at most')
    for line,row in zip(lines,marks,strict=True):
        require(all(isinstance(mark.get('text'),str) and mark['text'] and mark['text'] in line
                    and mark.get('color') in ('yellow','red','cyan','green') for mark in row),'headline emphasis must match')
    refs=plan.get('sourceIds',[])
    require(isinstance(refs,list) and refs and all(isinstance(x,str) and x for x in refs),'source IDs required')
    if editorial is not None:
        available={entry['id'] for entry in editorial.get('sources',[])}
        require(set(refs)<=available,'source IDs must refer to the editorial source ledger')
    layers=plan.get('layers',[])
    require(isinstance(layers,list) and 2<=len(layers)<=15,'draw from two to fifteen layers')
    require(sum(row.get('role')=='subject' for row in layers)>=1 and sum(row.get('role')=='character' for row in layers)>=1,
            'a scientific focal subject and TomHưng are required')
    resolved={}
    for row in layers:
        role=row.get('role')
        require(role in digest['elements'],'unknown layer role')
        if role=='character':
            require(row.get('pose') in digest['poseIds'],'unknown TomHưng pose')
        else:
            key=row.get('asset')
            require(key in digest['builtins'] or key in assets,'unregistered art asset '+str(key))
            if key in assets: resolved[key]=assets[key]
        positions=row.get('aspects',{})
        require(set(positions)<=set(ASPECTS),'unrecognized aspect position')
        for coords in [{'x':row.get('x'),'y':row.get('y'),'scale':row.get('scale')},*positions.values()]:
            require(finite(coords.get('x'),-.28,1.28) and finite(coords.get('y'),-.24,1.24)
                    and finite(coords.get('scale'),.05,2.0),'layer placement outside its bounds')
        require(finite(row.get('rotation',0),-180,180) and finite(row.get('opacity',1),.08,1),'layer rotation or opacity')
        require('color' not in row or (isinstance(row['color'],str) and COLOR.fullmatch(row['color'])),'layer color')
    return resolved


def resolve(concept):
    if concept.get('schema')==SCHEMA:
        return {**concept,'art':SCHEMA,'layout':concept['composition'],'assetsResolved':validate(concept),
                'fontProfile':'anton-local','genericFallback':False}
    return concept


def aspect_name(size):
    w,h=size
    ratio=w/h
    return min(ASPECTS,key=lambda name:abs(ratio-ASPECTS[name][0]/ASPECTS[name][1]))
