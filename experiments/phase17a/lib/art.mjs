import {clamp, lerp, seg, ss, hash} from '/core/lib.js';
export {clamp, lerp, seg, ss};
export const navy='#172846', cream='#F9FAEF', aqua='#7DF6D8', gold='#FFD75D', warm='#F18B6D', blue='#67BBEE';
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export const group=(content,attrs='')=>'<g '+attrs+'>'+content+'</g>';
export const place=(content,x,y,scale=1,rotation=0)=>group(content,'transform="translate('+x+' '+y+') rotate('+rotation+') scale('+scale+')"');
export const rect=(x,y,w,h,fill,rx=0,attr='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+rx+'" fill="'+fill+'" '+attr+'/>';
export const oval=(x,y,a,b,fill,attr='')=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+fill+'" '+attr+'/>';
export const path=(d,fill,attr='')=>'<path d="'+d+'" fill="'+fill+'" '+attr+'/>';
export const stroke=(d,color,w=3,extra='')=>path(d,'none','stroke="'+color+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round" '+extra);
export const label=(text,x,y,{size=26,color=cream,align='middle',science=true,hook=false,weight=700}={})=>
  '<text x="'+x+'" y="'+y+'" fill="'+color+'" font-size="'+size+'" text-anchor="'+align+'" font-weight="'+weight+'" '+(hook?'data-hook=""':science?'data-science=""':'')+'>'+esc(text)+'</text>';
export const arrow=(x,y,xx,yy,color=gold,w=4)=>{
  const angle=Math.atan2(yy-y,xx-x);
  return stroke('M'+x+' '+y+'L'+xx+' '+yy,color,w)+place(path('M0 0L-13 -7l3 7-3 7Z',color),xx,yy,1,angle*180/Math.PI);
};
export function plate(text,x,y,{size=24,fill='#243957',color=cream}={}){
  const w=Array.from(text).length*size*.63+30;
  return rect(x-w/2,y-size-8,w,size+20,fill,10)+label(text,x,y-1,{size,color});
}
export const title=(a,b)=>label(a,270,92,{size:40,hook:true,weight:900})+label(b,270,147,{size:42,color:gold,hook:true,weight:900});
export const header=(a,b)=>label(a,270,100,{size:26,color:aqua,weight:850})+label(b,270,158,{size:42,weight:900});
export const brand=(kind='THÍ NGHIỆM')=>label('TOMHƯNG  /  '+kind,32,40,{size:17,color:'#AEC3E8',align:'start',science:false,weight:850});
export const camera=(visual,{x=270,y=440,zoom=1,dx=0,dy=0}={})=>group(visual,
  'transform="translate('+dx+' '+dy+') translate('+x+' '+y+') scale('+zoom+') translate('+(-x)+' '+(-y)+')"');
export function background(theme='outdoor',phase=0){
  const color={outdoor:['#111E37','#354F74'],lab:['#142039','#263F61'],air:['#102747','#417BA8'],mass:['#14233C','#254E65']}[theme];
  return '<defs><linearGradient id="wall" x2=".16" y2="1"><stop stop-color="'+color[0]+'"/><stop offset="1" stop-color="'+color[1]+'"/></linearGradient></defs>'+
    rect(0,0,540,960,'url(#wall)')+
    Array.from({length:24},(_,i)=>oval((hash(i+9)*540+phase*(i%3+1)*15)%552-6,76+hash(i+80)*510,1+i%2,1+i%2,'#D8E7FD','opacity=".20"')).join('');
}
export const ground=(y=649)=>path('M0 '+y+'H540V960H0Z','#172D47')+stroke('M0 '+y+'H540','#7A9AB7',3)+
  Array.from({length:9},(_,i)=>stroke('M'+(12+i*62)+' '+(y+25)+'h26','#40617C',2)).join('');
export const split=(top=222,bottom=660)=>rect(20,top,240,bottom-top,'#142844',22,'stroke="#688CAB" stroke-width="2"')+
  rect(280,top,240,bottom-top,'#143447',22,'stroke="#64AFAF" stroke-width="2"');
export const ruler=(x,top,end,steps)=>stroke('M'+x+' '+top+'V'+end,'#9FB9DA',2)+
  Array.from({length:steps+1},(_,i)=>stroke('M'+x+' '+lerp(end,top,i/steps)+'h'+(i%2?12:20),'#9FB9DA',2)).join('');
export const meter=(x,y,p,color)=>rect(x,y,182,14,'#355574',7)+rect(x,y,182*clamp(p),14,color,7);
