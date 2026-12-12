import {smooth} from '../../phase14b/world-camera.mjs';

const formations={
  'depth-ladder':[[0,.20,-2],[-1.14,-.15,.4],[1.1,-.46,1.7]],
  'orbital-pair':[[0,0,0],[1.55,.28,-.45],[-1.62,-.24,-.9]],
  'diagonal-process':[[-1.42,-.72,0],[0,0,0],[1.38,.69,-.3]],
  'vertical-process':[[0,.99,0],[0,0,0],[0,-1.02,0]],
  'radial-cause':[[0,0,0],[-1.04,.87,-.12],[1.15,.75,-.23]],
  'horizon-witness':[[.46,.51,-1.1],[-.81,-.68,1.4],[1.34,-.75,-.29]],
  'instrument-window':[[0,.15,-1.26],[-1.23,-.38,.82],[1.25,-.38,.82]],
  'paired-limbs':[[-1.16,0,0],[1.21,.08,-.18],[0,-1.25,-1.2]],
  'central-satellite':[[0,0,0],[1.34,.65,-.35],[-1.18,.82,-.83]],
  'specimen-tray':[[0,-.31,.76],[-1.13,.48,-.37],[1.12,.48,-.37]],
  'transit-silhouette':[[0,0,-1.28],[.23,.15,.97],[-1.52,-.42,-.1]],
  'reverse-overlook':[[-.46,.29,-1.27],[1.43,-.58,1.41],[-1.49,-.51,.7]],
  'nested-section':[[0,0,-.65],[.51,-.08,.31],[.86,-.14,.94]],
  'three-depth-triangle':[[0,.74,-.98],[-1.1,-.48,.86],[1.23,-.37,-.13]]
};
export const compositionRecords=Object.entries(formations).map(([id,slots])=>({id,slots,parameters:['members','spacing','origin'],
  units:'world space; independent near, middle and far slots',intent:id.replaceAll('-',' '),source:'phase15/cinematography/staging.mjs'}));
export function stageComposition(scene){
  if(!scene.staging)return scene;
  const {recipe,members,origin=[0,0,0],spacing=1}=scene.staging;
  const slots=formations[recipe];
  if(!slots||!(spacing>0)||members.length>slots.length||new Set(members).size!==members.length||
    members.some(id=>!scene.entities.some(e=>e.id===id&&!e.parent)))throw new Error('Invalid formation members or recipe '+recipe);
  const locations=new Map(members.map((id,i)=>[id,origin.map((v,j)=>v+spacing*slots[i][j])]));
  return {...scene,entities:scene.entities.map(e=>locations.has(e.id)?{...e,position:locations.get(e.id)}:e)};
}

const polar=(x,y,r,a)=>[x+Math.cos(a)*r,y+Math.sin(a)*r];
const pt=p=>p.map(x=>x.toFixed(2)).join(' ');
const poly=pts=>'<path d="M'+pts.map(pt).join('L')+'Z"/>';
const rect=(x,y,w,h)=>'<rect x="'+x+'" y="'+y+'" width="'+Math.max(0,w)+'" height="'+Math.max(0,h)+'"/>';
const oval=(x,y,rx,ry)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+Math.max(0,rx)+'" ry="'+Math.max(0,ry)+'"/>';
const fan=(x,y,r,a,b)=>'<path d="M'+pt([x,y])+' L'+pt(polar(x,y,r,a))+' A'+r+' '+r+' 0 '+(b-a>Math.PI?1:0)+' 1 '+pt(polar(x,y,r,b))+' Z"/>';
const patterns={
 'terminator-sweep':(u)=>'<path d="M0 0H'+(-210+970*u)+' Q'+(60+970*u)+' 480 '+(-210+970*u)+' 960H0Z"/>',
 'vertical-limb-reveal':(u)=>'<path d="M0 960V'+(1190-1460*u)+' Q270 '+(790-1460*u)+' 540 '+(1190-1460*u)+'V960Z"/>',
 'split-shutter':(u,x)=>rect(x-x*u,0,x*u+(540-x)*u,960),
 'equator-band':(u,x,y)=>rect(0,y-y*u,540,960*u),
 'diagonal-scan':(u)=>poly([[-900,0],[-840+1440*u,0],[-10+1440*u,960],[-900,960]]),
 'opposing-blinds':(u)=>rect(0,0,540*u,480)+rect(540*(1-u),480,540*u,480),
 'lens-hexagon':(u,x,y)=>poly(Array.from({length:6},(_,i)=>polar(x,y,1400*u,Math.PI*i/3))),
 'expanding-diamond':(u,x,y)=>poly([[x,y-1500*u],[x+1200*u,y],[x,y+1500*u],[x-1200*u,y]]),
 'telescope-slot':(u,x,y)=>oval(x,y,1210*u,1100*u*u),
 'rotary-scan':(u,x,y)=>fan(x,y,1400,-Math.PI/2,-Math.PI/2+Math.PI*2*u),
 'dual-aperture':(u,x,y)=>oval(x-94,y-59,1180*u,1150*u)+oval(x+96,y+64,1050*u,1200*u),
 'ring-front':(u,x,y)=>oval(x,y,1190*u*u,1190*u*u)+'<circle cx="'+x+'" cy="'+y+'" r="'+(1190*u)+'" fill="none" stroke="white" stroke-width="'+(48*u)+'"/>',
 'three-plane-curtain':(u)=>[0,1,2].map(i=>rect(i*180,0,181,Math.max(0,Math.min(1,u*1.38-i*.18))*960)).join(''),
 'hatch-leaves':(u)=>[0,1,2,3].map(i=>fan(270,480,1300,i*Math.PI/2,i*Math.PI/2+u*Math.PI/2)).join(''),
 'sample-window':(u,x,y)=>rect(x*(1-u),y*(1-u),540*u,960*u*u),
 'cross-slit':(u,x,y)=>rect(x-x*u,0,540*u,960)+rect(0,y-y*u,540,960*u)
};
export const transitionRecords=Object.keys(patterns).map(id=>({id,source:'phase15/cinematography/staging.mjs',anchor:'projected shared point',
  frames:[12,26],direction:'incoming world is masked over outgoing art',intent:id.replaceAll('-',' ')}));
export function mixTransition(type,progress,{oldArt,newArt,anchor=[270,418],id}){
  const path=patterns[type];if(!path)return null;
  if(progress<=0)return oldArt;
  if(progress>=1)return newArt;
  const key='cine-mask-'+String(id).replace(/[^a-zA-Z0-9_-]/g,'-');
  const u=smooth(progress);
  // Use a mask rather than clipPath so stroked wavefronts also reveal an area.
  const shape=path(u,...anchor).replaceAll('stroke="black"','stroke="white"');
  return '<defs><mask id="'+key+'" maskUnits="userSpaceOnUse" x="0" y="0" width="540" height="960"><g fill="white">'+shape+'</g></mask></defs>'+
    oldArt+'<g mask="url(#'+key+')">'+newArt+'</g>';
}
