import {esc,rect,place,oval} from './lib/art.mjs';
import {tomhung} from './lib/tomhung.mjs';
import {keywords,motion,motionLibrary,styleText,colorText} from './phase19-type.mjs';
import {semanticEmphasis} from './phase19-semantic.mjs';

const registry=await (await fetch('./phase19-registry.json')).json();
const {faces,tokens,candidateRoles:roles}=registry;
for (const [id,face] of Object.entries(faces)) {
  const loaded=await new FontFace('TH-'+id,'url("./phase19-fonts/'+face.file+'")',{weight:'400'}).load();
  document.fonts.add(loaded);
}
await document.fonts.ready;
await import('./base-stage.mjs');
const base=window.render;
const baseDuration=window.DUR;
const root=document.querySelector('#picture');
const fps=30;
const query=new URLSearchParams(location.search);
const timing=await (await fetch('./timing.json')).json();
const offset=timing.shots.find(s=>s.id===query.get('shot'))?.globalStartFrame??0;
const mode=query.get('mode')??'candidate';
const faceOverride=query.get('face');
const characters=new Set();
const captionHighlights=new Map();
const measures=document.createElement('canvas').getContext('2d');
const bounds=(node)=>node.getBBox();
const safeText=text=>text.normalize('NFC');

function verifyGlyphs(face,text) {
  const key=face+'\0'+text;
  if(characters.has(key)) return;
  for (const ch of safeText(text)) {
    const code=ch.codePointAt(0);
    if (!faces[face].ranges.some(([lo,hi])=>lo<=code&&code<=hi)) {
      throw new Error('Missing registered glyph '+face+' U+'+code.toString(16));
    }
  }
  characters.add(key);
}

function setType(node,face,text,stroke,shadow,colors) {
  text=safeText(text);
  verifyGlyphs(face,text);
  styleText(node,face,stroke,shadow,tokens);
  node.setAttribute('fill',tokens.white);
  colorText(node,text,colors,tokens);
}

function adaptLabels() {
  for (const node of root.querySelectorAll('text')) {
    if(node.closest('[data-caption]')) continue;
    const text=node.textContent;
    const hook=node.hasAttribute('data-hook');
    const science=node.hasAttribute('data-science');
    const old=node.getBoundingClientRect();
    const n=Number(node.getAttribute('font-size'));
    const fill=node.getAttribute('fill');
    const kind=/^\s*[\d+−±.,]+(?:\s|$|°|%)/u.test(text)?'number':hook?'hook':'science';
    const spans=hook?keywords(text):[];
    setType(node,roles[kind],text,hook?5.8:science?2:0,hook?2.6:0,spans);
    if (!hook) node.setAttribute('fill',fill??tokens.white);
    const measured=node.getBoundingClientRect();
    if(n&&old.width&&old.height&&measured.width&&measured.height) {
      const scale=Math.min(1,old.width/measured.width,old.height/measured.height);
      node.setAttribute('font-size',String(n*scale));
      const fitted=node.getBoundingClientRect();
      const move=(old.y+old.height/2)-(fitted.y+fitted.height/2);
      const localScale=Math.hypot(node.getScreenCTM().c,node.getScreenCTM().d);
      if(localScale&&node.hasAttribute('y')) node.setAttribute('y',String(Number(node.getAttribute('y'))+move/localScale));
    }
  }
}

function adaptCaptions(t) {
  const cap=root.querySelector('[data-caption]');
  if (!cap) return;
  const frame=offset+Math.round(t*fps);
  const shot=timing.shots.find(x=>x.globalStartFrame<=frame&&frame<x.globalEndFrame);
  const page=shot?.captionPages.find(x=>shot.globalStartFrame+x.startFrame<=frame&&frame<shot.globalStartFrame+x.endFrame);
  const lines=JSON.parse(cap.dataset.caption);
  const background=cap.querySelector('rect');
  const face=faceOverride??roles.subtitle;
  const nodes=[...cap.querySelectorAll('text')];
  const y=Number(background.getAttribute('y'))+Number(background.getAttribute('height'))/2;
  measures.font='400 30px TH-'+face;
  const widest=Math.max(...lines.map(l=>measures.measureText(l).width));
  const size=Math.min(30,Math.floor(418*30/Math.max(1,widest)));
  if(size<21) throw new Error('Caption too wide in the selected font: '+lines.join(' '));
  let start=0;
  const pageKey=shot?.id+'-'+page?.startFrame;
  if(!captionHighlights.has(pageKey)) captionHighlights.set(pageKey,semanticEmphasis({...page,lines},shot));
  const spans=captionHighlights.get(pageKey);
  const time=frame-(shot?.globalStartFrame??0)-(page?.startFrame??0);
  const {dy}=motion('slide-up',time,{duration:5,strength:.14});
  background.setAttribute('fill','#0E1428');
  background.setAttribute('opacity','0');
  let minimumY=Infinity, maximumY=-Infinity, minimumX=Infinity, maximumX=-Infinity;
  for (const [i,node] of nodes.entries()) {
    const line=lines[i];
    const clipped=spans.map(s=>({...s,start:Math.max(0,s.start-start),end:Math.min(line.length,s.end-start)})).filter(s=>s.start<s.end);
    setType(node,face,line,3.65,1.8,clipped);
    node.setAttribute('font-size',size);
    node.setAttribute('y',String(y+(i-(nodes.length-1)/2)*36+size*.30+dy));
    start+=line.length+1;
    const box=bounds(node);
    minimumY=Math.min(minimumY,box.y); maximumY=Math.max(maximumY,box.y+box.height);
    minimumX=Math.min(minimumX,box.x); maximumX=Math.max(maximumX,box.x+box.width);
  }
  for (const [attr,value] of Object.entries({x:minimumX-11,y:minimumY-6,width:maximumX-minimumX+22,height:maximumY-minimumY+12})) {
    background.setAttribute(attr,String(value));
  }
  if (minimumX<28 || maximumX>512 || minimumY<40 || maximumY>860) throw new Error('Caption exceeds its mobile margin');
}

window.render=(t)=>{
  base(t);
  if(mode==='candidate') adaptLabels();
  if(mode!=='art') adaptCaptions(t);
  if(mode==='reel') {
    const n=document.createElementNS(root.namespaceURI,'text');
    n.setAttribute('x','30'); n.setAttribute('y','878'); n.setAttribute('font-size','21');
    root.append(n);
    setType(n,'science',faceOverride.toUpperCase()+'  ·  '+faces[faceOverride].face,2,1,[]);
  }
};
if (mode==='reel') window.DUR=Math.min(8,baseDuration);

export const compositions={
  'before-after':{zoom:1.08,dx:0,dy:72,placement:'top'},
  'giant-vs-tiny':{zoom:1.24,dx:18,dy:40,placement:'top'},
  'character-reaction':{zoom:1.12,dx:22,dy:62,placement:'top',pose:'surprised'},
  'extreme-close-up':{zoom:1.23,dx:-9,dy:34,placement:'bottom'},
  'split-comparison':{zoom:1.03,dx:0,dy:76,placement:'top',split:true},
  'mystery-reveal':{zoom:1.11,dx:-18,dy:12,placement:'bottom'},
  'impossible-situation':{zoom:1.10,dx:18,dy:48,placement:'top'},
  'character-in-danger':{zoom:1.08,dx:13,dy:77,placement:'top',pose:'reaction'},
  'scientific-paradox':{zoom:1.06,dx:0,dy:82,placement:'top'},
  'pov-experience':{zoom:1.13,dx:-9,dy:57,placement:'top'},
  'scale-comparison':{zoom:1.16,dx:0,dy:15,placement:'bottom'},
  'time-progression':{zoom:1.04,dx:0,dy:82,placement:'top',split:true},
  'hidden-object':{zoom:1.18,dx:0,dy:18,placement:'bottom',pose:'inspecting'},
  'hot-vs-cold':{zoom:1.02,dx:0,dy:85,placement:'top',split:true},
  'reality-vs-expectation':{zoom:1.12,dx:0,dy:48,placement:'top',split:true},
};

function artwork(frame, keep=[], prefix='a', removeHost=false) {
  base(frame/fps);
  root.querySelectorAll('[data-caption],[data-hook],[data-science]').forEach(node=>{
    if(!keep.includes(node.textContent.trim())) node.remove();
  });
  if(removeHost) root.querySelectorAll('[data-tomhung]').forEach(node=>node.remove());
  return root.innerHTML.replace(/\bid="([^"]+)"/g,(_,id)=>'id="'+prefix+'-'+id+'"')
    .replace(/url\(#([^)]+)\)/g,(_,id)=>'url(#'+prefix+'-'+id+')')
    .replace(/href="#([^"]+)"/g,(_,id)=>'href="#'+prefix+'-'+id+'"');
}

function headline(lines,face,layout,marks,motionId='',frame=0,subtitle='') {
  const placement=layout==='bottom'?665:layout==='study'?290:120;
  const size=layout==='study'?44:69;
  const sample=motionId?motion(motionId,frame):{scale:1,dy:0,opacity:1,tracking:0,reveal:1,color:1,number:1};
  const layer=document.createElementNS(root.namespaceURI,'g');
  layer.setAttribute('opacity',sample.opacity);
  layer.setAttribute('transform','translate(270 '+placement+') translate(0 '+sample.dy+') scale('+sample.scale+')');
  root.append(layer);
  const rows=lines.map((line,index)=>{
    const lab=document.createElementNS(root.namespaceURI,'text');
    lab.setAttribute('x',0);
    lab.setAttribute('text-anchor','middle');
    lab.setAttribute('data-review-headline','');
    layer.append(lab);
    const selected=marks?.[index]??keywords(line,1);
    const rendered=motionId==='number-count-up'?line.replace(/\d+/u,n=>String(Math.round(Number(n)*sample.number))):line;
    setType(lab,face,rendered,7,3.4,selected);
    if(sample.tracking) lab.setAttribute('letter-spacing',sample.tracking);
    if(motionId==='color-transition'||motionId==='heat-emphasis'||motionId==='ice-emphasis') {
      for(const mark of lab.querySelectorAll('tspan')) {
        mark.setAttribute('opacity',.65+.35*sample.color);
        if(sample.color<1) mark.style.fill='color-mix(in srgb, '+mark.getAttribute('fill')+' '+(sample.color*100)+'%, white)';
      }
    }
    if(sample.reveal<1) lab.style.clipPath='inset(0 '+((1-sample.reveal)*100)+'% 0 0)';
    return {lab,index};
  });
  let largest=size;
  for(const {lab} of rows) {
    lab.setAttribute('font-size',size);
    largest=Math.min(largest,Math.floor(432*size/Math.max(1,bounds(lab).width)));
  }
  for(const {lab,index} of rows) {
    lab.setAttribute('font-size',Math.max(20,largest));
    lab.setAttribute('y',index*largest*1.45);
  }
  if (subtitle) {
    const hint=document.createElementNS(root.namespaceURI,'text');
    hint.setAttribute('x','270'); hint.setAttribute('y','110'); hint.setAttribute('text-anchor','middle');
    hint.setAttribute('font-size','22'); root.append(hint); setType(hint,'science',subtitle,2,1,[]);
  }
  return rows.map(({lab})=>{
    const b=lab.getBoundingClientRect();
    return {text:lab.textContent,x:b.x,y:b.y,width:b.width,height:b.height,fontSize:largest};
  });
}

window.phase19Thumbnail=({frame,secondFrame,lines,face='b',layout='scientific-paradox',marks,pose=null,hero=null,keep=[],study=false,motionId,localFrame,caption=''})=>{
  const design=compositions[layout];
  if(!design) throw new Error('Unknown thumbnail layout '+layout);
  const usePose=pose??design.pose;
  const first=artwork(frame,keep,'a',Boolean(usePose));
  const second=design.split&&Number.isInteger(secondFrame)?artwork(secondFrame,keep,'b',Boolean(usePose)):null;
  const transform='translate('+(270+design.dx)+' '+(490+design.dy)+') scale('+design.zoom+') translate(-270 -490)';
  const layers=second?
    '<defs><clipPath id="ph19-right"><path d="M286 0H540V960H178Z"/></clipPath></defs><g transform="'+transform+'">'+first+'</g><g clip-path="url(#ph19-right)"><g transform="'+transform+'">'+second+'</g></g><path d="M286 0L178 960" stroke="#FFE1AE" stroke-width="2" opacity=".72"/>':
    '<g transform="'+transform+'">'+first+'</g>';
  const placeBottom=design.placement==='bottom';
  const stops=placeBottom?'<stop offset=".49" stop-color="#101122" stop-opacity="0"/><stop offset=".81" stop-color="#101122" stop-opacity=".94"/>':
    '<stop stop-color="#101122" stop-opacity=".98"/><stop offset=".27" stop-color="#101122" stop-opacity=".88"/><stop offset=".57" stop-color="#101122" stop-opacity="0"/>';
  const [hx,hy,hs]=hero??(placeBottom?[115,575,.82]:[119,649,1.04]);
  root.innerHTML=rect(0,0,540,960,'#111A32')+layers+
    (usePose?oval(hx,hy+64*hs,84*hs,15*hs,'#14182F','opacity=".65"')+place(tomhung(0,0,{action:usePose,seconds:0,p:.64}),hx,hy,hs):'')+
    '<defs><linearGradient id="ph19-scrim" x2="0" y2="1">'+stops+'</linearGradient></defs>'+
    rect(0,0,540,960,'url(#ph19-scrim)');
  const boxes=headline(lines,face,study?'study':design.placement,marks,motionId,localFrame,caption);
  const hosts=[...root.querySelectorAll('[data-tomhung]')].map(n=>{
    const b=n.getBoundingClientRect(),w=root.clientWidth,h=root.clientHeight;
    return Math.max(0,Math.min(w,b.right)-Math.max(0,b.left))*Math.max(0,Math.min(h,b.bottom)-Math.max(0,b.top))/Math.max(1,b.width*b.height);
  });
  return {boxes,hosts,face:faces[face].face,fontLoaded:document.fonts.check('400 34px TH-'+face),width:root.clientWidth,height:root.clientHeight};
};

if(mode==='motion') {
  const items=Object.keys(motionLibrary);
  window.DUR=items.length*1.2;
  window.render=t=>{
    const index=Math.min(items.length-1,Math.floor(t/1.2));
    const id=items[index];
    window.phase19Thumbnail({frame:162,lines:id==='number-count-up'?['42 NĂM']:['VŨ TRỤ','BÍ ẨN'],
      layout:'scientific-paradox',face:'b',motionId:id,localFrame:Math.round((t-index*1.2)*30),caption:id});
  };
}
window.render(0);
