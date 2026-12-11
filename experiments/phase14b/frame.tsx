import React from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { Presentation } from './presentation.tsx';
import { compose, validateSpec } from './shots.mjs';
import { galleryFrame } from './gallery.mjs';

const element = document.getElementById('frame');
if (!element) throw new Error('Missing frame mount');
const root = createRoot(element);
const query = new URLSearchParams(location.search);
const view = query.get('view') ?? 'rings';
const globals = window as unknown as { render:(frame:number)=>unknown; ready:boolean; totalFrames:number; meta:unknown };

if (view === 'gallery') {
  const asset = query.get('asset') ?? 'earth';
  globals.totalFrames = 90;
  globals.render = (f) => flushSync(() => root.render(<svg width="540" height="960" xmlns="http://www.w3.org/2000/svg"
    dangerouslySetInnerHTML={{ __html: galleryFrame(asset,f) }} />));
} else {
  const isReel = view === 'reel';
  const routes = isReel ? ['rings','hole','universe'] : [view];
  const content = await Promise.all(routes.map(async (route) => {
    const response = await fetch(`/data/${route}.json`);
    if (!response.ok) throw new Error(`Missing ${route} inputs`);
    const data = await response.json();
    validateSpec(data.spec,data.timeline);
    return data;
  }));
  const reels=[{route:0,from:446,count:100},{route:0,from:618,count:110},
    {route:1,from:content.length>1?content[1].timeline.shots[2].globalStartFrame+10:0,count:130},
    {route:2,from:content.length>2?content[2].timeline.shots[3].globalStartFrame+11:0,count:126}];
  globals.totalFrames = isReel ? reels.reduce((sum,x)=>sum+x.count,0) : content[0].timeline.totalFrames;
  globals.render = (f) => {
    let current = content[0], actual=f;
    if(isReel){
      let cursor=0;
      for(const r of reels){
        if(f<cursor+r.count){current=content[r.route];actual=r.from+f-cursor;break;}
        cursor+=r.count;
      }
    }
    const shot = compose(current.spec,current.timeline,actual);
    globals.meta={ frame:actual, camera:shot.camera, shotId:shot.timing.id, label:shot.pick.label, motion:shot.host?.move };
    flushSync(() => root.render(<Presentation content={current} frame={actual} />));
    return globals.meta;
  };
}
await document.fonts.ready;
globals.render(0);
globals.ready=true;
