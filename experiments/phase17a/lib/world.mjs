/** Original reusable flat-science worlds for Native films. */
import {aqua, gold, blue, place, rect, path, oval, stroke, group, clamp} from './art.mjs';
import {hash} from '/core/lib.js';

const shapes=[
 'M19 58Q45 27 81 36L102 27L129 36L122 58L97 72L91 96L106 120L91 129L71 112L58 98L39 98L32 79Z',
 'M92 126Q118 118 138 137L149 162L135 177L127 219L111 204L108 177L91 151Z',
 'M169 59L184 42L203 48L221 39L264 48L285 63L289 83L264 96L239 108L219 98L210 119L180 117L169 98L150 88Z',
 'M163 111L190 112L205 139L198 164L176 190L157 178L148 146L151 125Z',
 'M241 171L268 165L282 185L271 203L245 199L233 184Z',
 'M57 218Q132 211 211 220L254 244H40Z'
];
export function starfield(color='#111D3D',phase=0){
 return rect(0,0,540,960,color)+Array.from({length:49},(_,i)=>
  oval((hash(i+29)*580+phase*(i%3+1)*5+580)%580-20,76+hash(i+85)*745,(i%4?1.1:2),i%4?1.1:2,
    i%5?'#AEBBDA':'#F2CF86','opacity="'+(.30+hash(i+130)*.38)+'"')).join('');
}
export function planet(x,y,r,{pan=0,water=1,tilt=-9,id='earth-disc'}={}){
 const shift=(pan%1)*155;
 const dry=water<.08, sea=dry?'#9D624E':water<.52?'#436885':'#3C78BC';
 const land=dry?'#DFAD6C':'#7EC5A2';
 const v=shapes.map(d=>path(d,land)).join('');
 const ridges=stroke('M-15 167Q31 138 73 154T129 133Q144 128 176 180T227 195Q245 184 279 130','#DAA275',5)+
  stroke('M15 180Q74 158 102 167T144 156Q180 206 238 209','#C18766',3);
 const image='<defs><clipPath id="'+id+'"><circle cx="150" cy="122" r="120"/></clipPath></defs>'+
  oval(150,122,133,133,dry?'#4C3E48':'#273E75')+
  group(oval(150,122,120,120,sea)+(dry?ridges:'')+
   place(v,shift-35,0)+place(v,shift-338,0)+
   path('M34 161Q149 225 266 67Q288 143 256 194Q198 271 93 236Q54 212 34 161Z','#142843','opacity=".29"'),
   'clip-path="url(#'+id+')"')+oval(150,122,120,120,'none','stroke="'+(dry?'#E2A676':'#A1C5DE')+'" stroke-width="2"');
 return place(place(image,-150,-122),x,y,r/120,tilt);
}
export function contactPulse(x,y,p,{color=gold,radius=120,rx=1,ry=.3}={}){
 const q=clamp(p);
 return q===0||q===1?'':oval(x,y,(15+radius*q)*rx,(7+radius*q)*ry,'none','stroke="'+color+'" stroke-width="3" opacity="'+(1-q)+'"');
}
export function target(x,y,r,color=gold){
 return oval(x,y,r,r,'none','stroke="'+color+'" stroke-width="2"')+oval(x,y,r+8,r+8,'none',
   'stroke="'+color+'" stroke-width="1.7" stroke-dasharray="5 7"');
}
