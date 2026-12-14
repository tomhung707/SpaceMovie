import {design} from './premium-artwork.mjs';
import {portrait} from './premium-poses.mjs';
import {keywords,styleText,colorText} from './phase19-type.mjs';
import {geometry,universalArt} from './universal-art.mjs';

const registry=await (await fetch('./phase19-registry.json')).json();
const {faces,tokens,candidateRoles}=registry;
for (const [id,value] of Object.entries(faces)) {
  document.fonts.add(await new FontFace('TH-'+id,'url("./phase19-fonts/'+value.file+'")',{weight:'400'}).load());
}
await document.fonts.ready;
const picture=document.querySelector('#picture');
const ns=picture.namespaceURI;
const key='#00FD10';
const box=node=>{
  const {x,y,width,height}=node.getBoundingClientRect();
  return {x,y,width,height};
};
const element=(tag,attrs,parent=picture)=>{
  const node=document.createElementNS(ns,tag);
  for(const [name,value] of Object.entries(attrs)) node.setAttribute(name,value);
  parent.append(node);
  return node;
};

function renderType(node,face,text,marks,lineWeight=8.3) {
  text=text.normalize('NFC');
  for(const ch of text) {
    const code=ch.codePointAt(0);
    if(!faces[face].ranges.some(([lo,hi])=>lo<=code&&code<=hi)) throw new Error('Unregistered glyph '+face+' '+ch);
  }
  styleText(node,face,lineWeight,3.8,tokens);
  colorText(node,text,marks,tokens);
}

function headline(concept,spacing=8,typography=null) {
  const texts=element('g',{'data-headline':''});
  const lines=concept.lines;
  const positions=typography?.y??concept.titleY??(lines.length===1?[206]:[162,274]);
  const sizes=typography?.sizes??concept.titleSizes??(lines.length===1?[106]:[94,107]);
  const maxWidth=typography?.width??462;
  lines.forEach((line,i)=>{
    const node=element('text',{x:typography?.x??concept.titleX??270,y:positions[i],fill:tokens.white,
        'text-anchor':'middle','font-size':sizes[i],'letter-spacing':'.7'},texts);
    const words=concept.marks?.[i];
    const spans=words ? words.map(({text,color})=>{
      const start=line.indexOf(text);
      if(start<0) throw new Error('Unmatched highlight '+text);
      return {start,end:start+text.length,color};
    }) : keywords(line,1);
    renderType(node,concept.face??candidateRoles.thumbnail,line,spans,spacing);
    const width=node.getBBox().width;
    if(width>maxWidth) node.setAttribute('font-size',sizes[i]*maxWidth/width);
  });
  return texts;
}

let original;
function mutate(concept,text) {
  const people=[...picture.querySelectorAll('[data-character]')];
  const primary=people[0];
  if(concept.fixture==='legacy-divider') {
    const dim=primary.getBBox();
    const x=dim.x+dim.width*.49;
    const separator=`M${x+51} 0L${x-34} 960`;
    const defs=element('defs',{});
    const clip=element('clipPath',{id:'unsafe-divider'},defs);
    element('path',{d:separator+'H0V0Z'},clip);
    primary.setAttribute('clip-path','url(#unsafe-divider)');
    element('path',{d:separator,stroke:'#D7B997','stroke-width':2,'data-divider':''},picture);
  }
  if(concept.fixture==='foreground-occlusion') {
    const b=primary.getBBox();
    element('rect',{x:b.x,y:b.y+b.height*.29,width:b.width,height:b.height*.48,fill:'#26354E'});
  }
  if(concept.fixture==='out-of-frame') primary.setAttribute('transform','translate(-180 340)');
  if(concept.fixture==='low-contrast') element('rect',{x:0,y:310,width:540,height:650,fill:'#302A45',opacity:'.93'});
  if(concept.fixture==='ghosting') {
    const ghost=primary.cloneNode(true);
    ghost.removeAttribute('data-character');
    ghost.setAttribute('data-ghost','');
    ghost.setAttribute('transform','translate(64 -65)');
    ghost.setAttribute('opacity','.34');
    picture.insertBefore(ghost,primary);
  }
  if(concept.fixture==='empty-space') {
    for(const node of people) node.setAttribute('transform','translate(148 471) scale(.35)');
    picture.querySelectorAll('[data-hero]').forEach(node=>node.setAttribute('transform','translate(148 471) scale(.35)'));
  }
  if(concept.fixture==='tiny-title') text.querySelectorAll('text').forEach(node=>node.setAttribute('font-size','15'));
  if(concept.fixture==='overlay') element('rect',{x:28,y:42,width:484,height:270,fill:'#40101D',opacity:'.78','data-distracting-overlay':''});
}

window.premiumRender=(concept)=>{
  const universal=concept.art==='universal-thumbnail-v1';
  const layout=universal?geometry(concept.aspect):null;
  picture.setAttribute('viewBox',layout?`0 0 ${layout.w} ${layout.h}`:'0 0 540 960');
  if(concept.poseGallery) {
    picture.innerHTML='<rect width="540" height="960" fill="#27345A"/>'+
      '<circle cx="270" cy="484" r="205" fill="#435768"/>'+
      portrait(concept.poseGallery,270,502,1.56,{tilt:concept.poseGallery==='falling'?116:undefined});
  } else {
    picture.innerHTML=universal?universalArt(concept,concept.aspect,layout):design(concept);
    for(const node of picture.querySelectorAll('[data-type]')) renderType(node,'science',node.textContent,[],3);
    const text=headline(concept,layout&&layout.h<700?6.4:8,layout?.title);
    mutate(concept,text);
  }
  const chars=[...picture.querySelectorAll('[data-character]')];
  // Measure protected form separately from props and shadows. The original rig stays untouched.
  const characterBoxes=chars.map(node=>box(node.querySelector('[data-tomhung]')??node));
  const title=[...picture.querySelectorAll('[data-headline] text')].map(node=>({
    ...box(node),text:node.textContent,font:node.style.fontFamily,
  }));
  const rows={chars:characterBoxes,title,heroes:[...picture.querySelectorAll('[data-hero]')].map(box),
    divider:[...picture.querySelectorAll('[data-divider]')].map(box),ghost:picture.querySelectorAll('[data-ghost]').length,
    overlays:picture.querySelectorAll('[data-distracting-overlay]').length,
    fontsReady:Object.keys(faces).every(face=>document.fonts.check('400 42px TH-'+face))};
  original=picture.innerHTML;
  return rows;
};

window.premiumPass=(mode)=>{
  picture.innerHTML=original;
  picture.style.background='';
  if(mode==='normal') return;
  if(mode==='without-character') {
    picture.querySelectorAll('[data-character]').forEach(node=>node.style.visibility='hidden');
  } else if(mode==='without-title') {
    picture.querySelector('[data-headline]')?.setAttribute('visibility','hidden');
  } else if(mode==='isolated-character'||mode==='isolated-title') {
    picture.style.background=key;
    const selector=mode==='isolated-character'?'[data-character]':'[data-headline]';
    for(const item of picture.children) {
      if(item.tagName.toLowerCase()!=='defs'&&!item.matches(selector)) item.style.visibility='hidden';
      if(item.matches(selector)) {
        item.removeAttribute('clip-path');
        item.querySelectorAll('[clip-path]').forEach(n=>n.removeAttribute('clip-path'));
      }
    }
  }
};

window.DUR=1/30;
window.render=()=>{};
window.READY=true;
