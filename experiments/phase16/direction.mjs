import {n,stroke,svgPath,oval} from '../phase14b/geometry.mjs';
import {clamp,mix,smooth} from '../phase14b/world-camera.mjs';
import {space} from '../phase14d/premium.mjs';
import {lookupCamera} from '../phase15/cinematography/camera.mjs';
const requireValid=(value,message)=>{if(!value)throw new Error(message);};

const choices={
  'fullscreen-hero': {layout:'hero', camera:'slow-push-in', reason:'Reveal the main subject clearly.'},
  'extreme-close-up':{layout:'macro',camera:'macro-dive',reason:'Inspect detail that is visible only from closer.'},
  'environmental-story':{layout:'foreground',environment:'surface',camera:'parallax-reveal',reason:'Separate features of the environment from the object being studied.'},
  'split-comparison':{layout:'split',camera:'hold',reason:'Keep a common frame of reference.'},
  'pov-exploration':{layout:'pov',camera:'pov-transition',reason:'Put the eye at the observation point.'},
  'science-lab':{layout:'anchored',environment:'lab',camera:'focus-transfer',reason:'Show a readable control and a tested variable.'},
  'surface-perspective':{layout:'pov',environment:'surface',camera:'horizon-reveal',reason:'Use the visible horizon to establish the observer’s altitude.'},
  'cross-section':{layout:'cutaway',camera:'cross-section-reveal',reason:'Open a section to show internal layers.'},
  'macro-material':{layout:'macro',environment:'lab',camera:'microscope-style-zoom',reason:'Reveal measurable surface detail or material structure.'},
  'multi-scale':{layout:'reveal',camera:'nested-semantic-zoom',reason:'Reframe each named scale around its own evidence.'},
  'orbital-perspective':{layout:'asymmetric',camera:'orbital-zoom',reason:'Reveal the orbital plane and body orientation.'},
  'character-demo':{layout:'asymmetric',camera:'tracking-zoom',reason:'Follow the demonstration at the right scale.'},
  'before-after':{layout:'split',camera:'hold',reason:'Match observation conditions as the subject changes.'},
  'continuous-transformation':{layout:'wide',camera:'reveal-pull-back',reason:'Keep anchors against which change is visible.'},
};
export const visualGrammar=choices;
const paint={
 lab:{sky:['#061925','#182f3e','#0e2a39'],floor:'#0c2330',accent:'#52acb7',horizon:569},
 observatory:{sky:['#060d20','#18264c','#151b41'],floor:'#080d1a',accent:'#647dbb',horizon:628},
 atmosphere:{sky:['#241318','#603522','#c17846'],floor:'#3f2727',accent:'#ffc483',horizon:592},
 surface:{sky:['#1a111f','#50373a','#ba8464'],floor:'#493335',accent:'#ffba80',horizon:580},
};
export function environment(ctx) {
  const style=paint[ctx.scene.environment];
  if(!style)return space(ctx);
  const id='phase16-env-'+ctx.scene.id;
  const {camera,scene}=ctx;
  const [top,mid,base]=style.sky;
  const y=style.horizon+Math.min(52,Math.max(-52,(camera.ahead[1]??0)*70));
  const offset=Math.min(60,Math.max(-60,camera.pos[0]*7));
  let art='<defs><linearGradient id="'+id+'" x1="0%" y1="0%" x2="0%" y2="100%">'
    +'<stop stop-color="'+top+'"/><stop offset=".55" stop-color="'+mid+'"/><stop offset="1" stop-color="'+base+'"/></linearGradient></defs>'
    +'<rect width="540" height="960" fill="url(#'+id+')"/>';
  if(scene.environment==='lab'||scene.environment==='observatory'){
    if(scene.environment==='observatory'){
      art+=svgPath('M18 116 Q270 40 522 116 V'+n(y-29)+' H18Z','#091221','stroke="#475c8d" stroke-width="2"');
      for(let i=0;i<34;i++){
        const x=33+((i*95.23-offset*1.7+530)%468),h=145+(i*67.73)%366;
        art+=oval(x,h,i%6?.7:1.35,i%6?.7:1.35,i%11?'#a5bee9':'#ead7ac','opacity=".45"');
      }
      art+=stroke('M107 96V'+n(y-30)+'M433 96V'+n(y-30),style.accent,2,'opacity=".27"');
    }
    art+=svgPath('M0 '+n(y)+'H540V960H0Z',style.floor);
    for(let i=0;i<6;i++){
      const h=y+355*(i/5)**2;
      art+=stroke('M0 '+n(h)+'H540',style.accent,1.05,'opacity=".13"');
    }
    for(let i=-4;i<=4;i++)art+=stroke('M'+n(270+offset+i*35)+' '+n(y)+'L'+n(270+i*164)+' 960',style.accent,1.15,'opacity=".12"');
    return art;
  }
  for(let i=0;i<3;i++){
    const shift=offset*(.5+i*.6), crest=y+38*i;
    const silhouette='M-80 '+n(crest)+' Q'+n(78+shift)+' '+n(crest-61+i*8)+' '+n(215+shift)+' '+n(crest-16)+' T620 '+n(crest+26)+' V960H-80Z';
    art+=svgPath(silhouette,i%2?base:style.floor,'opacity="'+n(.29+i*.20)+'"');
  }
  return art;
}
const layoutJob=new Set(Object.keys(choices));
export function stageIntent(s){
  if(!s.visualIntent)return s;
  requireValid(layoutJob.has(s.visualIntent),'Unknown visual intent '+s.visualIntent);
  const choice=choices[s.visualIntent];
  const camera=s.camera?.mode==='auto'?
    (choice.camera==='hold'?{...s.camera,mode:'hold'}:{...s.camera,mode:'path',recipe:choice.camera}):s.camera;
  if(camera.recipe)requireValid(lookupCamera(camera.recipe),'Unknown Phase 15 camera recipe '+camera.recipe);
  return {...s,environment:s.environment??choice.environment,layout:s.layout??choice.layout,camera};
}
export function positionHost(host,scene,local,duration) {
  if(!host||!scene.host)return host;
  const authored=scene.host;
  if(authored.x===undefined&&!authored.screenPath?.length)return host;
  if(!authored.screenPath?.length)return {...host,x:authored.x};
  const keys=authored.screenPath,p=clamp(local/Math.max(1,duration-1));
  const upper=keys.findIndex(k=>k.t>p),a=keys[upper<0?keys.length-1:Math.max(0,upper-1)],b=keys[upper<0?keys.length-1:upper];
  const q=a===b?0:smooth(clamp((p-a.t)/(b.t-a.t)));
  return {...host,x:mix(a.x,b.x,q),y:mix(a.y,b.y,q),scale:mix(a.scale??host.scale,b.scale??host.scale,q)};
}
export function checkHost(scene){
  const h=scene.host;if(!h)return;
  const keys=h.screenPath??[];
  for(const [i,k] of keys.entries()){
    requireValid(k.t>=0&&k.t<=1&&(!i||k.t>keys[i-1].t),'Host path keys must ascend within shot');
    requireValid(k.x>=69&&k.x<=471&&k.y>=266&&k.y<=706,'Host path outside portrait staging');
    if(k.scale!==undefined)requireValid(k.scale>=.26&&k.scale<=1.06,'Invalid host scale');
  }
}

