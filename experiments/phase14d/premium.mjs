import { add,cross,dot,len,mul,project,projectPolygon,rad,sub,toCamera,unit } from '../phase14b/world-camera.mjs';
import { cell,colors,group,n,oval,random,stroke,svgPath } from '../phase14b/geometry.mjs';

const tau=Math.PI*2, clamp=x=>Math.max(0,Math.min(1,x));
const arr=(count,fn)=>Array.from({length:count},(_,i)=>fn(i));
const rot=([x,y,z],a)=>[x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)];
const globe=(lat,lon,r=1)=>[r*Math.cos(lat)*Math.sin(lon),r*Math.sin(lat),r*Math.cos(lat)*Math.cos(lon)];
const pts=(p)=>p.map(([x,y])=>`${n(x)} ${n(y)}`).join('L');
const fill=(p,c,extra='')=>p.length>2?svgPath(`M${pts(p)}Z`,c,extra):'';
const channel=b=>Math.max(0,Math.min(255,Math.round(b))).toString(16).padStart(2,'0');
const rgb=(base,k)=>'#'+base.map(b=>channel(b*k)).join('');
const grad=(id,col)=>`<radialGradient id="${id}"><stop stop-color="${col}" stop-opacity=".42"/><stop offset=".54" stop-color="${col}" stop-opacity=".17"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`;

export const heroAssets=['earth','moon','sun','comet','asteroid','saturn','black-hole','spiral-galaxy','space-environment','tomhung-cosmic-v1'];
export function lod(radius){return radius<23?'distant':radius<82?'medium':radius<159?'close':'macro';}

const rng=random(8893);
const stars=arr(260,i=>({pos:[(rng()-.5)*490,(rng()-.5)*440,(rng()-.5)*490],color:i%8===0?'#FBE5C0':'#A3C8F5',r:.52+rng()*.89}));
const dust=arr(68,i=>({pos:[(rng()-.5)*41,(rng()-.5)*32,(rng()-.5)*38],r:.4+rng()*.8,a:.07+rng()*.22,color:i%4===0?'#FFC986':'#68B8E4'}));
const specks=arr(44,()=>[rng(),rng(),rng()]);

export function space({camera,scene,frame}){
  const warm=scene.grade==='plasma', dark=scene.grade==='diagram';
  const hue=warm?'#6E4B9A':'#276A9E';
  const distant=stars.map(s=>{
    const p=project(add(camera.pos,s.pos),camera);
    return !p||p[0]<-6||p[0]>546||p[1]<-6||p[1]>826?'':cell(...p,s.r,s.color,dark?.36:.74);
  }).join('');
  const worldCloud=project([2,1,-18],camera)??[270,400];
  const field=dark?'':dust.map((s,i)=>{
    const p=project(add(s.pos,[0,Math.sin((i+frame*.045)*.4)*.23,0]),camera);
    if(!p||p[0]<-8||p[0]>548||p[1]<-8||p[1]>828)return '';
    const z=toCamera(s.pos,camera)[2], radius=Math.min(4.4,s.r*5/z);
    return cell(...p,radius,s.color,s.a);
  }).join('');
  const haze=`world-haze-${scene.id}`,rim=`world-rim-${scene.id}`;
  return `<defs>${grad(haze,hue)}${grad(rim,'#3567A1')}</defs>`+
    '<rect width="540" height="960" fill="#060B18"/>'+oval(worldCloud[0],worldCloud[1],310,239,`url(#${haze})`)+
    oval(98,683,336,234,`url(#${rim})`)+distant+field;
}

const textures={
  earth:[[[49,-130],[67,-107],[70,-62],[49,-55],[31,-82],[14,-87],[25,-110]],[[11,-81],[9,-59],[-3,-35],[-22,-41],[-53,-72],[-25,-77]],[[72,-54],[81,-22],[62,-17],[58,-39]],[[36,-16],[31,14],[12,43],[-24,41],[-34,21],[-4,9],[12,-15]],[[36,-10],[51,4],[51,43],[66,49],[73,93],[53,158],[31,121],[13,104],[24,64],[9,49],[31,34]],[[0,104],[-9,152],[-12,124]],[[46,142],[35,139],[32,130],[40,135]],[[-10,112],[-20,115],[-35,141],[-28,153],[-12,138]]],
  moon:[[[30,-32],[42,-15],[41,18],[20,32],[9,14],[11,-12]],[[-7,-34],[9,-28],[15,-15],[0,-12],[-15,-27]],[[14,23],[31,20],[27,44],[13,54],[6,34]],[[-7,39],[8,45],[12,57],[-7,59],[-15,43]]],
};
const craterSeeds=arr(105,()=>({u:globe(Math.asin(2*rng()-1),rng()*tau),r:.011+rng()**2.4*.088,k:rng()}));
const clouds=arr(32,i=>({lat:-61+rng()*123,lon:-179+rng()*360,slant:i%3===0?-1:1,width:6+rng()*15}));

function angles(e){return rad(e.rotation+(e.spin??0));}
function makeBody(e,ctx){
  const c=ctx.camera, center=project(e.position,c),size=e.scale*(e.radius??1),depth=toCamera(e.position,c)[2];
  if(!center||depth<=c.near)return null;
  const r=Math.min(620,c.focal*size/depth);
  return {c,center,size,r,detail:lod(r),frame:ctx.frame};
}
const lightVector=(e,ctx)=>{
  const from=e.lightFrom||e.aimAwayFrom;
  if(!from)return unit([-1.05,.54,1.19]);
  const v=sub(ctx.anchor(from),e.position);
  return len(v)>.001?unit(v):unit([-1,.6,1]);
};

function sphereAsset(e,ctx,b){
  const {center,size,r,c,detail}=b, [x,y]=center, id=`${ctx.scene.id}-${e.id}`;
  const type=e.asset==='saturn'?'rings':e.asset;
  const tint={earth:['#12325D','#338DC3','#70CCEC'],moon:['#343741','#BBB4A2','#E9D5AC'],sun:['#AB411B','#FF993B','#FFE9AA'],rings:['#564464','#CC9C88','#FCE0B7']}[type];
  if(detail==='distant')return cell(x,y,r,tint[1])+cell(x-r*.29,y-r*.26,r*.28,tint[2],.63);
  const view=unit(sub(c.pos,e.position)), light=lightVector(e,ctx), side=dot(light,c.right),climb=dot(light,c.up);
  const circleId=`disc-${id}`,lit=`lit-${id}`,rim=`rim-${id}`;
  const fixed=c.focal*size/Math.sqrt(Math.max(size*.08,len(sub(c.pos,e.position))**2-size**2));
  const disk=Math.min(r*1.42,fixed);
  const coords=(normal,offset=0)=>add(e.position,mul(normal,size*(1+offset)));
  const q=v=>project(coords(v),c);
  const visible=v=>dot(v,view)>Math.min(.46,size/len(sub(c.pos,e.position)));
  const toSurface=(lat,long)=>rot(globe(rad(lat),rad(long)),angles(e));
  let surface='';
  const sphereGradient=`<radialGradient id="${lit}" cx="${n(.49+side*.34)}" cy="${n(.48-climb*.35)}" r=".79"><stop stop-color="${tint[2]}"/><stop offset=".35" stop-color="${tint[1]}"/><stop offset=".82" stop-color="${tint[0]}"/><stop offset="1" stop-color="#070E1D"/></radialGradient>`;
  for(const shape of textures[type]??[]){
    const shapeCenter=shape.reduce((p,q)=>add(p,toSurface(...q)),[0,0,0]);
    if(len(shapeCenter)<.01||dot(unit(shapeCenter),view)<-.23)continue;
    const poly=[];
    for(let i=0;i<shape.length;i++){
      const a=shape[i],d=shape[(i+1)%shape.length];
      for(let j=0;j<5;j++) poly.push(toSurface(a[0]+(d[0]-a[0])*j/5,a[1]+(d[1]-a[1])*j/5));
    }
    const shown=poly.filter(visible).map(q).filter(Boolean);
    const intensity=clamp(dot(unit(shapeCenter),light)*.6+.58);
    surface+=fill(shown,type==='earth'?rgb([94,177,131],.34+intensity*.66):rgb([98,104,110],.46+intensity*.54),'opacity=".88"');
  }
  if(type==='moon'||type==='sun'){
    const number=detail==='macro'?105:detail==='close'?72:35;
    for(const d of craterSeeds.slice(0,number)){
      const v=rot(d.u,angles(e)),facing=dot(v,view);
      if(facing<.14||!visible(v))continue;
      const p=q(v);
      if(!p)continue;
      const a=r*d.r, k=.4+.6*clamp(dot(v,light)), b=a*Math.max(.24,facing);
      if(type==='sun')surface+=oval(p[0],p[1],a*1.23,b*.86,d.k>.49?'#FBC562':'#D84C2B',`opacity="${n(.15+d.k*.24)}"`);
      else surface+=oval(p[0],p[1],a,b,rgb([93,92,102],k))+oval(p[0]-side*a*.30,p[1]+climb*a*.20,a*.91,b*.70,'none',`stroke="${rgb([239,218,180],k)}" stroke-width="${n(Math.max(.6,a*.16))}" opacity=".62"`);
    }
  }
  if(type==='earth'||type==='rings'){
    const pattern=type==='earth'?clouds:arr(23,i=>({lat:-76+i*6.6,lon:-180,width:360,slant:0}));
    for(const stripe of pattern){
      const points=arr(type==='earth'?13:54,i=>toSurface(stripe.lat+.84*Math.sin(i/2+stripe.lon),stripe.lon+i*stripe.width/(type==='earth'?12:53)+(type==='earth'?ctx.frame*.009:0)));
      let path='';
      for(let i=0;i<points.length;i++){
        const p=visible(points[i])?q(points[i]):null;
        if(p)path+=`${i&&visible(points[i-1])?'L':'M'}${p.map(n).join(' ')}`;
      }
      if(path)surface+=stroke(path,type==='earth'?'#D1EFFF':tint[2],type==='earth'?Math.max(1,r*.012):r*.034,`opacity="${type==='earth'?'.51':'.22'}"`);
    }
  }
  const bands= type==='rings'?diskAnnulus(e,b,'rings'):null;
  const outer=type==='sun'||type==='earth'?oval(x,y,disk*1.18,disk*1.18,`url(#${rim})`):'';
  const section=type==='earth'&&e.variant==='section'?
    [[1,'#815368'],[.90,'#CE785C'],[.57,'#F6A351'],[.30,'#FFE2A5']].map(([ratio,color])=>{
      const a=disk*ratio, left=[x+a*.55,y-a*.835], right=[x+a*.63,y+a*.78];
      return svgPath(`M${n(x)} ${n(y)}L${left.map(n).join(' ')}A${n(a)} ${n(a)} 0 0 1 ${right.map(n).join(' ')}Z`,color,
        'stroke="#DEAE89" stroke-width="1"');
    }).join(''):'';
  return `<defs>${sphereGradient}${grad(rim,tint[2])}<clipPath id="${circleId}"><circle cx="${n(x)}" cy="${n(y)}" r="${n(disk)}"/></clipPath></defs>`+
    (bands?.back??'')+outer+cell(x,y,disk,`url(#${lit})`)+`<g clip-path="url(#${circleId})">${surface}${section}</g>`+
    oval(x,y,disk,disk,'none',`stroke="${tint[2]}" stroke-width="${n(Math.max(.8,disk*.013))}" opacity=".52"`)+(bands?.front??'');
}

function mesh(seed,comet){
  const src=random(seed),segments=16, levels=[-1.16,-.86,-.51,-.19,.09,.44,.86,1.12];
  const shape=comet?[.075,.62,.79,.55,.43,.75,.62,.065]:[.06,.48,.73,.9,.83,.64,.53,.05];
  const vertices=levels.map((y,j)=>arr(segments,i=>{
    const a=i/segments*tau,b=shape[j]*(.86+src()*.27);
    return [b*Math.cos(a)+(j>4?.12:-.15),y*.70+(src()-.5)*.13,b*Math.sin(a)*.86];
  }));
  return vertices.slice(0,-1).flatMap((ring,j)=>ring.flatMap((v,i)=>{
    const k=(i+1)%segments, n=vertices[j+1];
    return [[v,ring[k],n[k]],[v,n[k],n[i]]].map(vertices=>({vertices,tint:.66+src()*.32,noise:src()}));
  }));
}
const nucleus=mesh(913,true), rock=mesh(194,false);

function rockyAsset(e,ctx,b){
  const {center,size,r,c,detail}=b;
  const view=unit(sub(c.pos,e.position)),sun=lightVector(e,ctx),roll=angles(e)+ctx.frame*(e.asset==='comet'?.009:.012);
  const points=(e.asset==='comet'?nucleus:rock).map(f=>{
    const local=f.vertices.map(v=>rot(v,roll));
    const mid=mul(local.reduce(add,[0,0,0]),1/3);
    let normal=unit(cross(sub(local[1],local[0]),sub(local[2],local[0])));
    if(dot(normal,mid)<0)normal=mul(normal,-1);
    return {...f,mid,normal,local};
  }).filter(f=>dot(f.normal,view)>-.05).map(f=>{
    const w=f.local.map(p=>add(e.position,mul(p,size)));
    return {...f,depth:toCamera(add(e.position,mul(f.mid,size)),c)[2],screen:projectPolygon(w,c)};
  }).sort((a,b)=>b.depth-a.depth);
  if(!points.length||center[0]<-r*1.8||center[0]>540+r*1.8||center[1]<-r*1.8||center[1]>824+r*1.8)return '';
  const base=e.asset==='comet'?[170,151,143]:[142,151,167];
  return points.map((f,i)=>{
    const key=clamp(.24+dot(f.normal,sun)*.78),tone=rgb(base,.34+key*f.tint*.85);
    let art=fill(f.screen,tone,`stroke="${tone}" stroke-width=".8" stroke-linejoin="round"`);
    if(detail==='distant'||f.screen.length!==3)return art;
    const [a,b,d]=f.screen, tip=[a[0]*.15+b[0]*.69+d[0]*.16,a[1]*.15+b[1]*.69+d[1]*.16];
    if(f.noise>.60)art+=stroke(`M${a.map(n).join(' ')}L${tip.map(n).join(' ')}L${d.map(n).join(' ')}`,
      rgb(base,.27+key*.32),detail==='macro'?2.5:1.1,'opacity=".74"');
    if(detail==='close'||detail==='macro')for(let s=0;s<(detail==='macro'?5:2);s++){
      const [u,v,k]=specks[(i*3+s)%specks.length], u0=u*.82, v0=v*(1-u0);
      art+=cell(a[0]*(1-u0-v0)+b[0]*u0+d[0]*v0,a[1]*(1-u0-v0)+b[1]*u0+d[1]*v0,.53+k*1.45,
        rgb(base,.43+key*.90),.36+k*.45);
    }
    return art;
  }).join('');
}

function diskAnnulus(e,b,kind){
  const {c,size,detail}=b, back=[],front=[];
  const width=kind==='rings'?1.64:1.19, palette=kind==='rings'?['#B09687','#F0DBB2','#9BC7DA','#DEC39A','#F0DEBE']:['#EA8852','#FFC76E','#D97151','#A74764','#FADD9D'];
  for(let ring=0;ring<(detail==='macro'?10:6);ring++)for(let j=0;j<32;j++){
    const a=j/32*tau,d=(j+1.025)/32*tau,r1=width+ring*.123,r2=r1+.10;
    const point=(r,a)=>add(e.position,mul(rot([r*Math.cos(a),.18*r*Math.cos(a),r*Math.sin(a)],angles(e)),size));
    const points=[point(r1,a),point(r2,a),point(r2,d),point(r1,d)];
    const part=fill(projectPolygon(points,c),palette[ring%palette.length],`opacity="${n(.67+.25*Math.sin(a+.8)**2)}"`);
    (toCamera(point(r1,(a+d)/2),c)[2]<toCamera(e.position,c)[2]?front:back).push(part);
  }
  return {front:front.join(''),back:back.join('')};
}

function blackHole(e,ctx,b){
  const {center:[x,y],r,c}=b, rings=diskAnnulus(e,b,'disk');
  const id=`hole-${ctx.scene.id}-${e.id}`;
  return `<defs>${grad(id,'#C75C73')}</defs>`+oval(x,y,r*2.9,r*1.7,`url(#${id})`)+rings.back+
    cell(x,y,r,'#03060F')+svgPath(`M${n(x-r*1.02)} ${n(y+r*.09)} A${n(r*1.03)} ${n(r*1.17)} 0 0 1 ${n(x+r*1.02)} ${n(y+r*.09)}`,'none',
      `stroke="#FFD09D" stroke-width="${n(Math.max(1,r*.047))}" opacity=".79"`)+rings.front+
    oval(x,y,r*.98,r*.98,'none',`stroke="#BA5984" stroke-width="${n(r*.022)}" opacity=".75"`);
}

const galaxyStars=arr(276,i=>({r:.11+Math.sqrt(rng())*2.05,jitter:(rng()-.5)*.56,arm:i%4,a:rng(),z:(rng()-.5)*.23}));
function galaxy(e,ctx,b){
  const {center:[x,y],c,size,r}=b, id=`gal-${ctx.scene.id}-${e.id}`;
  const tilt=rad(e.inclination??0),cos=Math.cos(tilt),sin=Math.sin(tilt);
  return `<g opacity="${n(e.opacity??1)}"><defs>${grad(id,e.tint??'#9870CE')}</defs>`+oval(x,y,r*2.8,r*1.65,`url(#${id})`)+galaxyStars.map(s=>{
    const a=s.r*1.41+s.arm*tau/4+s.jitter+angles(e)+ctx.frame*.0009;
    const z=Math.sin(a)*s.r,y=s.z+z*.28;
    const pos=add(e.position,mul([Math.cos(a)*s.r,y*cos-z*sin,y*sin+z*cos],size));
    const p=project(pos,c);return p?cell(...p,.55+s.a*2.55,s.a>.74?'#FDE1C1':s.a>.30?'#C1A3F2':'#74B1F0',.25+s.a*.65):'';
  }).join('')+oval(x,y,r*.21,r*.16,'#FFE8D0','opacity=".79"')+'</g>';
}

function flow(e,ctx,b){
  const {center:[x,y],r,c,size}=b, mode=e.asset;
  const id=`flow-${ctx.scene.id}-${e.id}`;
  if(mode==='coma-glow')return `<defs>${grad(id,'#53DEEA')}</defs>`+oval(x,y,r*1.5,r*1.33,`url(#${id})`)+
    oval(x,y,r*1.16,r*.89,'none','stroke="#7CCFE1" stroke-width="1" opacity=".16"');
  const direction=e.aimAwayFrom?sub(e.position,ctx.anchor(e.aimAwayFrom)):[1,0,0];
  const away=len(direction)>.001?unit(direction):[1,0,0];
  const lateral=unit(add(cross(away,[0,1,0]),[0,0,.09]));
  const up=unit(cross(lateral,away));
  const jet=mode==='gas-jet',ion=mode==='ion-stream',wind=mode==='solar-wind';
  const col=ion||jet?'#64E5FF':wind?'#FFC685':'#FBC679';
  const travel=(t,width=0,jitter=0)=>add(e.position,mul(add(mul(away,t*(jet?1.55:wind?2.0:3.2)),
    add(mul(lateral,width*t+(ion||jet?jitter*t:0)),mul(up,(ion?.04:jet?.31:-.74)*t*t+(ion||jet?0:jitter*t)))),size));
  if(ion||jet){
    const strands=arr(ion?7:8,i=>{
      const chain=arr(13,j=>project(travel(j/12,(i-3.5)*(jet?.073:.044),Math.sin(j*.9+i+ctx.frame*.08)*.035),c));
      return stroke(chain.map((p,j)=>p?`${j&&chain[j-1]?'L':'M'}${p.map(n).join(' ')}`:'').join(''),col,
        i%3===0?(ion?2.35:1.6):.85,`opacity="${ion?.57:.53}" stroke-dasharray="${ion?'29 6':'9 11'}" stroke-dashoffset="${n(-ctx.frame*.86+i*3)}"`);
    }).join('');
    return `<g opacity="${n(e.opacity)}">${strands}</g>`;
  }
  const p=[travel(0),travel(.57,-.19,.24),travel(1,-.22,.54),travel(1,.22,-.58),travel(.64,.20,-.39)].map(v=>project(v,c)).filter(Boolean);
  const particles=arr(wind?27:95,i=>{
    const [a,b,f]=specks[i%specks.length], t=(a+i*.004+ctx.frame*.009*(.66+b))%1;
    const ring=Math.sqrt(f)*(wind?.48:.64), spin=b*tau+i*.19;
    const v=travel(t,Math.sin(spin)*ring,Math.cos(spin)*ring);
    const point=project(v,c);
    if(!point||point[0]<-9||point[0]>549||point[1]<-7||point[1]>825)return '';
    return oval(point[0],point[1],1+f*(wind?2.4:1.34),.48+b*1.30,col,`opacity="${n((.88-t*.54)*e.opacity)}"`);
  }).join('');
  return (wind?'':fill(p,col,'opacity=".14"'))+particles;
}

export function asset(e,ctx){
  const supported=heroAssets.includes(e.asset)||['coma-glow','gas-jet','dust-fan','ion-stream','solar-wind'].includes(e.asset);
  if(!supported||['space-environment','tomhung-cosmic-v1'].includes(e.asset))return undefined;
  const body=makeBody(e,ctx);
  if(!body)return '';
  if(['earth','moon','sun','saturn'].includes(e.asset))return sphereAsset(e,ctx,body);
  if(['comet','asteroid'].includes(e.asset))return rockyAsset(e,ctx,body);
  if(e.asset==='black-hole')return blackHole(e,ctx,body);
  if(e.asset==='spiral-galaxy')return galaxy(e,ctx,body);
  return flow(e,ctx,body);
}
