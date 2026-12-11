import { add, len, mul, project, rad, smooth, sub, toCamera } from '../phase14b/world-camera.mjs';
import { aim, arrow, cell, colors as C, group, n, skyFrame, stroke, text } from '../phase14b/geometry.mjs';
import { assetIndex, drawAsset, missingAssets, palette } from './assets.mjs';
import { cameraAt, cameras } from './camera.mjs';
import { easings, keyframe, tracks, transitions, typeStyles } from './motion.mjs';

export const compositionIndex={
  anchoredOrbit:'A visible marker on an orbiting body explains relative orientation.',
  parallelComparison:'Use a stable common reference to compare two mechanisms.',
  mechanismDetail:'Dolly in to reveal physical detail or material flow.',
  perspectiveHandOff:'Use a shared object to move to a new observer.',
  causePath:'The source, transport and effect share a spatial relationship.',
  revealPayoff:'Return to the opening relationship with enough room to read the answer.',
};
const validTiming=keys=>keys.every((key,i)=>key.t>=0&&key.t<=1&&(!i||key.t>keys[i-1].t)&&(!key.easing||easings[key.easing]));
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const rotate=([x,y,z],angle)=>[x*Math.cos(rad(angle))+z*Math.sin(rad(angle)),y,z*Math.cos(rad(angle))-x*Math.sin(rad(angle))];
const hostMotions=new Set(['surprise','thinking','point-right','point-left','brand-signature','idle-float','look-at','explain']);
export const sfxCategories=new Set(['hook','reveal','transition','transformation','payoff']);

export function validate(spec,timeline=null){
  if(spec.version!=='14c.1'||!spec.title||!Array.isArray(spec.scenes)||!spec.scenes.length)throw new Error('Invalid scene specification');
  const gaps=missingAssets(spec);
  if(gaps.length)throw new Error(`Asset gap ${JSON.stringify(gaps)}`);
  const sceneIds=new Set();
  for(const s of spec.scenes){
    if(!s.id||sceneIds.has(s.id)||!s.objective||!compositionIndex[s.composition]||!cameras[s.camera?.mode])throw new Error(`Invalid scene ${s.id}`);
    sceneIds.add(s.id);
    if(s.transition&&!transitions[s.transition])throw new Error(`Invalid transition ${s.transition}`);
    if(s.camera.keys&&!validTiming(s.camera.keys))throw new Error(`Invalid camera keys in ${s.id}`);
    const entities=new Map();
    for(const e of s.entities){
      if(!e.id||entities.has(e.id)||e.position&&!vec(e.position)||!['asset','orbit',undefined].includes(e.shape))throw new Error(`Invalid entity ${e.id}`);
      if(!e.asset&&!['orbit',undefined].includes(e.shape))throw new Error(`Missing entity visual ${e.id}`);
      if(e.parent&&!entities.has(e.parent))throw new Error(`Parent must precede child: ${e.id}`);
      if(e.scale&&e.scale<=0||e.radius&&e.radius<=0)throw new Error(`Nonpositive scale: ${e.id}`);
      for(const track of e.motion??[]){
        if(!tracks[track.type]&&track.type!=='keys')throw new Error(`Unknown motion ${track.type}`);
        if(track.type==='keys'&&(!['position','rotation','scale','opacity'].includes(track.property)||!track.keys?.length||!validTiming(track.keys)))throw new Error(`Invalid entity keyframes: ${e.id}`);
        if(track.start!==undefined&&track.end!==undefined&&track.start>=track.end)throw new Error(`Bad motion range ${e.id}`);
      }
      entities.set(e.id,e);
    }
    const checkAnchor=ref=>{
      if(!ref)return;
      const [id,anchor='center']=ref.split('.');
      const e=entities.get(id);
      if(!e||anchor!=='center'&&!e.anchors?.[anchor]&&!assetIndex[e.asset]?.anchors[anchor])throw new Error(`Unknown anchor ${ref} in ${s.id}`);
    };
    checkAnchor(s.camera.target);checkAnchor(s.camera.endTarget);
    if(s.camera.mode==='focus-transfer'&&!s.camera.endTarget)throw new Error(`Missing focus destination in ${s.id}`);
    for(const e of s.entities){checkAnchor(e.aimAwayFrom);checkAnchor(e.lightFrom);}
    for(const l of s.links??[]){checkAnchor(l.from);checkAnchor(l.to);}
    for(const l of s.text??[]){
      checkAnchor(l.anchor);
      if(!typeStyles[l.animation??'hold']||!l.content||l.content.length>56||!l.anchor&&!l.screen)throw new Error(`Invalid labels ${s.id}`);
    }
    if(s.host){checkAnchor(s.host.target);if(!hostMotions.has(s.host.motion))throw new Error(`Unknown host motion ${s.host.motion}`);}
    for(const cue of s.sfx??[])if(!sfxCategories.has(cue.role)||cue.at<0||cue.at>1)throw new Error(`SFX timing invalid in ${s.id}`);
  }
  if(timeline){
    if(timeline.fps!==30||timeline.shots.length!==spec.scenes.length)throw new Error('Scene count must match aligned voice timeline');
    for(const [i,s] of timeline.shots.entries())if(s.id!==spec.scenes[i].id||s.globalStartFrame!== (timeline.shots[i-1]?.globalEndFrame??0)||
      s.globalEndFrame<=s.globalStartFrame)throw new Error(`Voice range mismatch: ${s.id}`);
    if(timeline.shots.at(-1).globalEndFrame!==timeline.totalFrames)throw new Error('Timeline tail mismatch');
  }
  return spec;
}

function objectsAt(scene,p){
  const state=new Map();
  for(const e of scene.entities){
    let position=e.position??[0,0,0],rotation=e.rotation??0,scale=e.scale??1,opacity=e.opacity??1,phase=p,light=1,morph=e.morph??1;
    for(const track of e.motion??[]){
      if(track.type==='keys'){
        const amount=keyframe(track.keys,p,0);
        if(track.property==='position')position=amount;
        if(track.property==='rotation')rotation=amount;
        if(track.property==='scale')scale=amount;
        if(track.property==='opacity')opacity=amount;
        continue;
      }
      const q=Math.max(0,Math.min(1,(p-(track.start??0))/((track.end??1)-(track.start??0))));
      const v=tracks[track.type](easings[track.easing??'linear'](q),track);
      if(v.offset)position=add(position,v.offset);
      rotation+=v.rotation??0;scale*=v.scale??1;opacity*=v.opacity??1;
      phase=v.phase??phase;light*=v.light??1;morph=v.morph??morph;
    }
    const parent=state.get(e.parent);
    if(parent){position=add(parent.position,mul(rotate(position,parent.rotation),parent.scale));rotation+=parent.rotation;scale*=parent.scale;opacity*=parent.opacity;}
    state.set(e.id,{...e,position,rotation,scale,opacity,phase,light,morph});
  }
  return state;
}

function linePath(points){return points.map((p,i)=>p?`${i&&points[i-1]?'L':'M'}${p.map(n).join(' ')}`:'').join('');}
const xy=(p,l)=>[Math.min(508,Math.max(28,p[0]+(l.offset?.[0]??0))),Math.min(714,Math.max(112,p[1]+(l.offset?.[1]??0)))];

function visual(e,camera,cameraProjection,frame){
  if(e.opacity<=.001)return '';
  if(e.shape==='orbit'){
    const points=Array.from({length:85},(_,i)=>{
      const q=i/84*Math.PI*2,r=(e.radius??1)*e.scale;
      const local=e.plane==='xy'?[r*Math.cos(q),r*Math.sin(q),0]:[r*Math.cos(q),0,r*Math.sin(q)];
      return project(add(e.position,rotate(local,e.rotation)),camera);
    });
    return stroke(linePath(points),palette(e.color,'#649BC3'),e.lineWidth??1.6,`stroke-dasharray="5 6" opacity="${n(e.opacity)}"`);
  }
  if(!e.asset)return '';
  const projected=project(e.position,camera);
  if(!projected)return '';
  const depth=toCamera(e.position,camera)[2], radius=Math.min(1000,camera.focal*(e.radius??1)*e.scale/depth);
  if(e.surfaceNormal){
    const toward=sub(camera.pos,e.position), norm=rotate(e.surfaceNormal,e.rotation);
    if(toward.reduce((a,v,i)=>a+v*norm[i],0)<=0)return '';
  }
  if(projected[0]+radius*3<0||projected[0]-radius*3>540||projected[1]+radius*3<0||projected[1]-radius*3>860)return '';
  const direction=e.aimAwayFrom&&cameraProjection(e.aimAwayFrom);
  const angle=direction?Math.atan2(projected[1]-direction[1],projected[0]-direction[0])*180/Math.PI:
    (e.flatRotation??0)+(e.orientation==='screen'?e.rotation:0);
  let art=drawAsset(e.asset,radius,{key:`asset-${e.id}`,seed:e.seed??47,phase:e.phase,time:frame/30,light:e.light,morph:e.morph,
    variant:e.variant,angle,color:e.color});
  if(e.lightFrom&&radius>=28){
    const source=cameraProjection(e.lightFrom);
    if(source){
      const directionAngle=Math.atan2(source[1]-projected[1],source[0]-projected[0])*180/Math.PI;
      art+=group(`<path d="M0 ${-radius} A${radius} ${radius} 0 0 0 0 ${radius} Q${radius*.24} 0 0 ${-radius}Z" fill="#060B17" opacity=".45"/>`,0,0,1,directionAngle-angle);
    }
  }
  return group(art,...projected,1,angle,`opacity="${n(e.opacity)}"`);
}

export function compose(spec,scene,local,frames,absolute,plugins={}){
  const p=local/Math.max(1,frames-1);
  const entities=objectsAt(scene,p);
  const anchor=(ref)=>{
    const [id,key='center']=ref.split('.');
    const e=entities.get(id);
    if(!e)throw new Error(`Unknown anchor ${ref}`);
    const offset=e.anchors?.[key]??assetIndex[e.asset]?.anchors[key]??[0,0,0];
    return add(e.position,mul(rotate(offset,e.rotation),e.scale*(e.radius??1)));
  };
  const c=(plugins.camera??cameraAt)(scene.camera,p,anchor), projected=ref=>project(anchor(ref),c);
  const context={scene,camera:c,p,anchor,projected,frame:absolute,entities};
  let art=plugins.environment?.(context)??skyFrame(-c.pos[0]*14+(scene.parallaxOffset??0),absolute/30,scene.background??'blue');
  const order=[...entities.values()].sort((a,b)=>(a.layer??0)-(b.layer??0)||toCamera(b.position,c)[2]-toCamera(a.position,c)[2]||a.id.localeCompare(b.id));
  art+=order.map(e=>e.opacity<=.001?'':(plugins.asset?.(e,context)??visual(e,c,projected,absolute))).join('');
  for(const l of scene.links??[]){
    const a=projected(l.from),b=projected(l.to);
    if(a&&b&&(l.start??0)<=p){
      art+=l.kind==='arrow'?arrow(...a,...b,l.color??'teal',l.width??2):stroke(linePath([a,b]),palette(l.color),l.width??1.5,'stroke-dasharray="4 6" opacity=".65"');
      if(l.pulse){const q=((p-(l.start??0))*(l.cycles??1))%1;art+=cell(a[0]+q*(b[0]-a[0]),a[1]+q*(b[1]-a[1]),5,palette(l.color,C.gold),.96);}
    }
  }
  const labels=[];
  for(const l of plugins.annotations?[]:scene.text??[]){
    if(p<(l.start??0)||p>(l.end??1))continue;
    const raw=l.anchor?projected(l.anchor):l.screen;
    if(!raw||raw[0]<-80||raw[0]>620)continue;
    const q=(p-(l.start??0))/Math.max(.01,(l.end??1)-(l.start??0));
    const t=typeStyles[l.animation??'hold'](q);
    const [x,y]=xy(raw,l),size=l.size==='large'?37:l.size==='small'?18:25;
    const content=l.counter?l.content.replace('{}',String(Math.round(l.counter[0]+(l.counter[1]-l.counter[0])*(t.value??q)))):l.content;
    const width=Math.min(440,Math.max(54,content.length*size*.59+20));
    const mid=Math.max(width/2+18,Math.min(505-width/2,x));
    labels.push({x:mid,y,width,height:size+14,text:content});
    art+=group(`<rect x="${n(-width/2)}" y="${-size-5}" width="${n(width)}" height="${size+13}" rx="10" fill="#081324" fill-opacity=".87"/>`+
      text(content,0,0,size,palette(l.color,C.white),'middle','stroke="#071224" stroke-width="2.1" paint-order="stroke"'),mid,y+t.offset,1,0,`opacity="${n(t.alpha)}"`);
  }
  if(plugins.annotations){const annotation=plugins.annotations(context);art+=annotation.art;labels.push(...annotation.labels);}
  const alpha=plugins.transition?1:transitions[scene.transition??'cut'](p);
  if(scene.transition==='aperture'&&alpha<1)art=`<defs><clipPath id="world-reveal"><circle cx="270" cy="418" r="${n(50+670*alpha)}"/></clipPath></defs><g clip-path="url(#world-reveal)">${art}</g>`;
  else if(alpha<1)art=group(art,0,0,1,0,`opacity="${n(alpha)}"`);
  let host=null;
  if(scene.host){
    const start=scene.host.start??0,end=scene.host.end??1,side=scene.host.side??'left';
    if(p>=start&&p<=end){
      const position=side==='right'?429:106, target=scene.host.target?projected(scene.host.target):null;
      const y=scene.host.y??652,from=smooth((p-start)/.16),to=end<1?smooth((end-p)/.14):1;
      const x=position+(side==='right'?1:-1)*38*(1-from*to);
      const safe=!labels.some(l=>l.y>=y-60&&l.y<=y+26&&Math.abs(l.x-x)<l.width/2+42);
      if(safe)host={x,y,scale:scene.host.scale??.61,move:scene.host.motion,opacity:Math.max(.15,from*to),target:{x:target?.[0]??270,y:target?.[1]??390}};
    }
  }
  return {art,host,labels,camera:{mode:scene.camera.mode,position:c.pos,forward:c.ahead,up:c.up,fov:c.fov,metric:c.focusWidth,target:c.target,
    ...(plugins.anchors?{center:[c.cx??270,c.cy??418],focal:c.focal}:{})},
    anchors:plugins.anchors?.map(ref=>[ref,projected(ref)]),
    worldAnchors:plugins.anchors?.map(ref=>[ref,anchor(ref)]),
    visibleAssets:order.filter(e=>e.asset&&e.opacity>.01&&project(e.position,c)).map(e=>e.asset),objective:scene.objective};
}
