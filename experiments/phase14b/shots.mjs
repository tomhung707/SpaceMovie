import { cameraAt } from './ring-camera.mjs';
import { annulus, earth, ground, particleVolume, sky, sunAt, worldLine } from './ring-geometry.mjs';
import { add, bindWorld, clamp, interpolateTrack, len, mix, mul, pose, project, rad, ramp, smooth, sphere, sub } from './world-camera.mjs';
import { aim, arrow, cell, clock, colors as C, cosmicWeb, drawWorld, glyph, group, n, oval,
  receiver, skyFrame, stroke, svgPath, text, traveler } from './geometry.mjs';
import { shotChoices } from './registry.mjs';

const gold=C.gold, teal=C.teal, white=C.white, mist=C.mist;
const pattern = (count, draw) => Array.from({length:count},(_,i)=>draw(i)).join('');
const plate=(x,y,w,h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="#091423" stroke="#456283" stroke-width="1.05"/>`;
const anchor=(x,y)=>({x,y});

export function validateSpec(spec, timeline) {
  const choices=shotChoices[spec.route];
  if (!choices || timeline.fps!==30 || spec.shots.length!==choices.length || timeline.shots.length!==choices.length)
    throw new Error('Spec and locked timing disagree');
  for (const [i,s] of spec.shots.entries()) {
    if (s.beat!==timeline.shots[i].id || !choices[i].includes(s.choice) || !['left','center','right'].includes(s.focus)
      || typeof s.label!=='string' || s.label.length>33 || !(s.emphasis>=0&&s.emphasis<=1)) throw new Error(`Invalid visual beat ${i+1}`);
  }
  return spec;
}

export function atFrame(spec,timeline,frame){
  const i=timeline.shots.findIndex(s=>frame>=s.globalStartFrame&&frame<s.globalEndFrame);
  if(i<0) throw new RangeError(`Frame ${frame} is outside ${spec.route}`);
  const timing=timeline.shots[i], pick=spec.shots[i], start=timing.globalStartFrame;
  const local=frame-start, span=timing.globalEndFrame-start;
  const p=clamp(local/Math.max(1,span-1)), t=frame/30, strength=.75+pick.emphasis*.40;
  const bias={left:-20,center:0,right:20}[pick.focus];
  return {i,frame,t,local,span,p,strength,bias,pick,timing,variant:shotChoices[spec.route][i].indexOf(pick.choice)};
}

function chain(points,c,style,width=1.25){
  return stroke(worldLine(points,c),style,width);
}

const ringHost={0:[99,704,'surprise'],3:[94,683,'point-right'],4:[100,692,'explaining'],7:[109,695,'brand-signature']};
const ringCamRanges=[['establish-orbit','planet and annulus'],['nested-reveal','same ring sample'],['plane-cross','widen then cross plane'],
  ['surface-descent','acquire equator'],['surface-look','move to midlatitude'],['object-track','horizon clips the annulus'],
  ['target-arc','seasonal shadow'],['tracked-pullback','matched observer locations']];

function rings(s) {
  const t=s.t + (s.variant ? .15*Math.sin(Math.PI*s.p)*s.strength : 0), c=cameraAt(t);
  let art=sky(c,t)+annulus(c,false)+earth(c,t)+ground(c)+annulus(c,true);
  const sampleAlpha=ramp(t,10.25,10.83)*(1-ramp(t,12,12.47));
  if(sampleAlpha>.001){
    const r=270*sampleAlpha, q=project(sphere(0,-39,2.08),c)??[270,417];
    const x=mix(q[0],270,sampleAlpha), y=mix(q[1],420,sampleAlpha);
    art+=`<defs><clipPath id="grain-window">${cell(x,y,r,'white')}</clipPath></defs><g clip-path="url(#grain-window)">`+
      skyFrame(q[0]*.43,t,'blue')+particleVolume(c,t)+'</g>'+(r<254 ? oval(x,y,r,r,'none','stroke="#E4D78F" stroke-width="1.65"'):'');
  } else if(s.i===1) {
    const q=project(sphere(0,-39,2.08),c);
    if(q&&q[0]>30&&q[0]<505&&q[1]>190&&q[1]<700) art+=aim(q[0],q[1],16+4*Math.sin(t*3.2));
  }
  const station=project(sphere(0,-66,1.002),c);
  if(s.i===3 && station&&station[1]>350 && station[1]<622 && s.p<.52) art+=aim(station[0],station[1],18);
  if(s.i===5 && s.p>.79){
    const origin=sphere(71,-66,1.0006), to=sphere(0,-66,2.52), d=sub(to,origin);
    const a=d.reduce((v,x)=>v+x*x,0), b=2*origin.reduce((v,x,i)=>v+x*d[i],0), q=origin.reduce((v,x)=>v+x*x,0)-1;
    const discriminant=b*b-4*a*q;
    if(discriminant>=0){
      const left=(-b-Math.sqrt(discriminant))/(2*a), right=(-b+Math.sqrt(discriminant))/(2*a);
      const hit=add(origin,mul(d,left)), leave=add(origin,mul(d,right));
      art+=chain([origin,hit],c,teal,2)+chain([hit,leave],c,gold,2.3)+chain([leave,to],c,teal,2);
    }
  }
  if(s.i===6 && s.p>.21){
    const sun=sunAt(t);
    for(const longitude of [-121,-105,-89]){
      const a=sphere(0,longitude,2.05), lo=add(a,mul(sun,.72));
      art+=chain([lo,a],c,gold,1.2);
    }
  }
  if(s.i===7 && s.p>.26){
    const alpha=ramp(s.p,.26,.44);
    for(const [x,at,legend] of [[150,24.6,'XÍCH ĐẠO'],[390,29.9,'VĨ ĐỘ TRUNG GIAN']]){
      const d=cameraAt(at), ident=`ring-inset-${x}`, g=ground(d)+annulus(d,true);
      art+=`<g opacity="${n(alpha)}"><defs><clipPath id="${ident}">${cell(x,241,52,'white')}</clipPath></defs>`+
      cell(x,241,54,'#74B7C8')+`<g clip-path="url(#${ident})">`+cell(x,241,52,'#192C48')+
      group(g,x-270*.30,241-425*.30,.30)+'</g>'+text(legend,x,310,15,mist,'middle')+'</g>';
    }
  }
  const hero=project([0,0,0],c)??[276,412];
  const host=ringHost[s.i];
  return {art,camera:{mode:ringCamRanges[s.i][0],target:ringCamRanges[s.i][1],position:c.pos,forward:c.ahead,
    metric:c.referenceWidthM,fov:c.hFovDeg,unit:'meter'},host:host&&hostMark(host,s,{x:hero[0],y:hero[1]}),
    labelPosition:[s.bias>0?86:60,s.i===7?154:172],labelTiming:s.i===0?[.49,.95]:[.12,.93]};
}

function hostMark([x,y,motion],s,to){
  const entrance=motion==='surprise'?smooth(s.p/.13):smooth(s.p/.19);
  return {x:x-31*(1-entrance),y:y-53+20*(1-entrance),scale:.56+.05*s.strength,
    move:motion==='explaining'?'point-right':motion,target:to,opacity:Math.max(.08,entrance)};
}

const blackCamera=[
  [{t:0,position:[-1.25,2.34,5.7],target:[.24,0,0],focal:480,roll:-13},{t:1,position:[.90,1.2,3.75],target:[.5,.08,0],focal:482,roll:10}],
  [{t:0,position:[-.5,1.2,7.2],target:[.2,0,0],focal:475,roll:-4},{t:1,position:[.8,1.8,7.4],target:[.1,0,0],focal:475,roll:3}],
  [{t:0,position:[-2.1,1.4,6.1],target:[0,0,0],focal:474,roll:-19},{t:.55,position:[-.85,.67,3.25],target:[0,.04,0],focal:482,roll:7},{t:1,position:[-.12,.2,2.25],target:[0,0,0],focal:460,roll:21}],
  [{t:0,position:[0,1,6.4],target:[0,0,0],focal:475},{t:1,position:[.6,.8,6.6],target:[0,0,0],focal:470}],
  [{t:0,position:[0,1.8,6.9],target:[0,0,0],focal:480},{t:1,position:[.6,1.2,6.1],target:[0,0,0],focal:475}],
  [{t:0,position:[0,2,9],target:[0,0,0],focal:490},{t:1,position:[1,1.8,8],target:[0,0,0],focal:480}],
  [{t:0,position:[-.65,1.6,3.55],target:[-.22,0,0],focal:485,roll:14},{t:1,position:[-.1,1.4,4.4],target:[-.1,0,0],focal:483,roll:-7}],
];
const blackModes=['establish-orbit','receiver-pov','roll-dive','plane-cross','radial-tide-study','target-arc','tracked-pullback'];

function wavePath(x,y,space,phase){
  let d=`M${n(x-30)} ${n(y)}`;
  for(let i=0;i<=42;i++) d+=`L${n(x-30+i*1.45)} ${n(y+Math.sin(i*space+phase)*(4+4*Math.sin(Math.PI*i/42)))}`;
  return d;
}

function blackHole(s) {
  const {i,p,t,bias,variant,strength}=s, local=smooth(p);
  const cam=interpolateTrack(blackCamera[i],p+(variant ? .07 : 0)*Math.sin(Math.PI*p));
  const core=project([0,0,0],cam)??[270,418], d=len(cam.pos), size=cam.focal*1.18/d;
  let art=skyFrame(cam.pos[0]*26,t,'ember'), host, label=[64,170];
  if(i===0 || i===2 || i===6){
    if(i===2){
      art+=pattern(15,j=>{
        const angle=j*2.39+t*.055,r=(38+j*6)*(1+1.8*local), x=core[0]+Math.cos(angle)*r,y=core[1]+Math.sin(angle)*r;
        return stroke(`M${n(x)} ${n(y)}l${n(-Math.cos(angle)*(6+j*2))} ${n(-Math.sin(angle)*(6+j*2))}`,'#EFC094',.8,'opacity=".44"');
      });
      const near=project(sphere(11,76-p*64,1.3),cam);
      if(near) art+=aim(near[0],near[1],10);
    }
    art+=glyph('black-hole',core[0]+bias*.35,core[1]+22,Math.min(258,size*(i===0?1.23:.98)),
      {t,key:'main-hole',tilt:cam.right[1]*48-14,flatten:.20+Math.abs(cam.ahead[1])*.36,detail:true});
    if(i===0){
      const ship=project([1.33-local*.39,.72-local*.27,1.08],cam);
      if(ship) art+=aim(ship[0],ship[1],12+local*3,teal);
      host=hostMark([100,703,'surprise'],s,{x:core[0],y:core[1]});
    }
    if(i===2){
      const angle=rad(mix(-44,-118,local)), r=mix(size*.86,size*.35,local), x=core[0]+Math.cos(angle)*r,y=core[1]+22+Math.sin(angle)*r;
      if(p<.81) art+=aim(x,y,13,teal);
      art+=clock(104,675,t*4,1.02)+text('THỜI GIAN RIÊNG',146,683,17,teal);
    }
    if(i===6){
      art+=stroke(`M93 637Q155 557 ${n(core[0])} ${n(core[1]+104)}`,teal,1.5,'stroke-dasharray="3 6"');
      host=hostMark([108,705,'brand-signature'],s,{x:core[0],y:core[1]});
    }
  } else if(i===1) {
    const emitter=[392+bias,352+27*Math.sin(p*2)], cameraPt=[98,640];
    art+=glyph('black-hole',398,431,113,{t,key:'far-hole',tilt:-12,detail:true})+
      receiver(cameraPt[0],cameraPt[1],1.36)+aim(emitter[0],emitter[1],15,white)+
      stroke(`M${emitter[0]} ${emitter[1]}Q250 407 116 637`,'#7DA2C2',1.1,'stroke-dasharray="3 8"');
    for(let j=0;j<4;j++){
      const u=(p*1.25-j*(.17+.12*p)+1.9)%1;
      const x=mix(emitter[0],133,u), y=mix(emitter[1],585,u)-84*Math.sin(u*Math.PI);
      art+=group(stroke(wavePath(0,0,mix(.75,.22,p),j),p>.42?'#FF826F':white,2.1,`opacity="${n(.95-p*.58)}"`),x,y,1+u*.36,-26);
    }
    art+=text('NGƯỜI QUAN SÁT',51,726,18,mist)+text(p>.49?'ĐỎ DẦN, THƯA DẦN':'TÍN HIỆU ĐẾN XA',275,593,18,p>.49?C.coral:mist);
    label=[62,169];
  } else if(i===3) {
    art+=plate(47,258,446,438)+
      `<rect x="48" y="478" width="444" height="217" fill="#230F24" opacity=".83"/>`+
      stroke('M68 474H471',gold,2,'stroke-dasharray="6 7"')+
      svgPath('M270 448L166 326 390 326Z','#215374','opacity=".57"')+
      svgPath('M270 502L174 629 363 629Z','#553044','opacity=".69"')+
      arrow(270,450,337,349,'teal')+arrow(268,506,276,620,'gold')+
      text('CÒN ĐƯỜNG THOÁT',270,300,18,teal,'middle')+text('CHÂN TRỜI SỰ KIỆN',270,465,18,gold,'middle')+
      text('TÍN HIỆU KHÔNG THỂ ĐI RA',270,670,18,white,'middle');
    const yy=mix(366,591,local);
    art+=cell(215+bias*.33,yy,7,white)+oval(215+bias*.33,yy,13,13,'none','stroke="#62DCC7" stroke-width="1.1"');
  } else if(i===4) {
    art+=glyph('black-hole',275,638,99,{t,key:'tide-hole',tilt:-7,detail:true})+
      stroke('M275 247V640','#425D79',1.1,'stroke-dasharray="4 7"')+
      traveler(272+bias*.22,417,1.51,1+local*.92*strength)+
      arrow(188,331,188,373+local*18,'teal',3)+arrow(359,439,359,544+local*57,'gold',4)+
      text('ĐẦU',153,312,18,mist)+text('CHÂN',329,420,18,gold);
    host=hostMark([96,702,'point-right'],s,{x:317,y:482});
  } else {
    const k=.83+local*.12;
    art+=plate(54,225,431,221)+plate(54,463,431,221)+
      glyph('black-hole',187,333,70*k,{t,key:'small-hole',tilt:-9,detail:true})+
      glyph('black-hole',168,575,105*k,{t,key:'big-hole',tilt:-11,detail:true})+
      traveler(320,333,.68,1.65)+traveler(320,568,.68,1.03)+
      text('KHỐI LƯỢNG SAO',474,264,16,gold,'end')+text('SIÊU NẶNG',474,502,17,teal,'end')+
      text('LỰC TRIỀU MẠNH HƠN',472,419,15,mist,'end')+text('CÓ THỂ VƯỢT RANH GIỚI TRƯỚC',472,655,14,mist,'end');
    label=[63,167];
  }
  return {art,host,labelPosition:label,labelTiming:i===0?[.5,.92]:[.1,.94],camera:{mode:blackModes[i],
    target:['silhouette','outgoing light','falling observer','one-way boundary','tidal vectors','mass comparison','causal payoff'][i],
    position:cam.pos,forward:cam.ahead,metric:cam.focusWidth,fov:cam.fov,unit:'local world unit'}};
}

const universeTrack=[
  [{t:0,position:[-2,1.5,6],target:[0,0,0],focal:465,roll:-6},{t:1,position:[-.5,2.2,8],target:[0,0,0],focal:479,roll:5}],
  [{t:0,position:[-2.35,2.6,6.05],target:[-.25,0,0],focal:459,roll:-12},{t:1,position:[1.25,3.1,7.45],target:[.32,0,0],focal:478,roll:8}],
  [{t:0,position:[.84,2.25,6.7],target:[0,0,0],focal:475,roll:8},{t:1,position:[-1.42,1.75,10.2],target:[.49,0,.03],focal:470,roll:-13}],
  [{t:0,position:[-1.5,1.95,3.4],target:[.12,0,0],focal:467,roll:7},{t:1,position:[1.31,2.8,8.3],target:[0,0,0],focal:495,roll:-14}],
  [{t:0,position:[0,1.2,6.8],target:[0,0,0],focal:480,roll:0},{t:1,position:[0,1.1,8.8],target:[.2,0,0],focal:480,roll:0}],
  [{t:0,position:[-1.2,1.6,7.2],target:[0,0,.21],focal:485,roll:-8},{t:1,position:[.8,2.1,10.5],target:[0,0,0],focal:458,roll:7}],
];
const universeModes=['nested-reveal','object-track','dolly-log','tracked-pullback','focus-transfer','target-arc'];
const universeSpans=[1e10,8.32/525960,4.24,100000,1e8,93e9];

function solar(c,t,p,bias){
  const star=[-1.65,.1,0], end=[1.43,.12,0], a=project(star,c), b=project(end,c);
  let art=pattern(6,i=>{
    const points=Array.from({length:59},(_,j)=>sphere(0,j*360/58,.65+i*.62));
    return chain(points,c,i===3?'#82ABDE':'#425C7D',i===3?1.8:.8);
  });
  art+=drawWorld([{id:'solar-key',family:'sun',position:star,radius:.92},
    {id:'solar-earth',family:'earth',position:end,radius:.41,options:{detail:true}},{id:'solar-moon',family:'moon',position:[1.76,.24,-.16],radius:.14}],c,t);
  if(a&&b){
    const u=(p*1.47+.08)%1, x=mix(a[0],b[0],u), y=mix(a[1],b[1],u);
    art+=arrow(a[0]+43,a[1]+8,b[0]-19,b[1]+8,'gold',2,'opacity=".7"')+cell(x,y+8,6,gold)+cell(x,y+8,15,'url(#cyan-glow)');
    art+=text('MẶT TRỜI',a[0],a[1]+114,16,mist,'middle')+text('TRÁI ĐẤT',b[0],b[1]+63,16,teal,'middle');
  }
  return art;
}

function universe(s){
  const {i,p,t,bias,variant,strength}=s, q=smooth(p), cam=interpolateTrack(universeTrack[i],p+(variant ? .065 : 0)*Math.sin(p*Math.PI));
  let art=skyFrame(cam.pos[0]*24,t,i===1?'blue':'violet'), host, label=[58,170];
  if(i===0){
    art+=cosmicWeb(t,.88+.37*q)+oval(270,445,163+q*30,163+q*30,'none','stroke="#96B3F8" stroke-width="1.4" stroke-dasharray="4 7"')+
      aim(270,445,12,teal)+glyph('earth',270,444,30+22*(1-q),{t,key:'hook-earth',detail:true});
    host=hostMark([110,704,'surprise'],s,{x:282,y:441});
  }else if(i===1){
    art+=solar(cam,t,p,bias);
  }else if(i===2){
    const origin=[-2.2,0,0], destination=[2.28,.2,-.73], a=project(origin,cam), b=project(destination,cam);
    art+=glyph('diffuse-nebula',255,441,142,{t,key:'star-cloud',detail:true,angle:23});
    art+=drawWorld([{id:'sol-near',family:'sun',position:origin,radius:.58},{id:'prox',family:'sun',position:destination,radius:.24},
      {id:'exoplanet',family:'rocky-planet',position:[1.37,-.11,-1.25],radius:.15}],cam,t);
    if(a&&b){
      art+=stroke(`M${n(a[0])} ${n(a[1])}Q270 617 ${n(b[0])} ${n(b[1])}`,teal,1.5,'stroke-dasharray="5 7"');
      const u=(1-p*1.02+1)%1;
      art+=cell(mix(a[0],b[0],u),mix(a[1],b[1],u)+94*Math.sin(u*Math.PI),5,gold);
      art+=text('MẶT TRỜI',Math.max(91,a[0]),a[1]+83,16,mist,'middle')+text('PROXIMA CENTAURI',Math.min(435,b[0]),b[1]+67,16,teal,'middle');
    }
  }else if(i===3){
    const focus=bindWorld([.42,0,.17],{origin:[0,0,0],scale:2.9}), pt=project(focus,cam);
    const size=mix(254,178,q);
    art+=glyph('spiral-galaxy',261+bias*.64,434,size,{t,key:'milky',inclination:mix(.44,.73,q),angle:mix(-20,9,q),detail:true});
    if(pt&&p>.19) art+=aim(pt[0]-25,pt[1]+23,15,teal)+stroke(`M${n(pt[0]-15)} ${n(pt[1]+23)}Q405 440 427 511`,teal,1.4,'stroke-dasharray="4 6"')+
      text('VÙNG MẶT TRỜI',472,539,16,teal,'end');
    host=hostMark([102,713,'point-right'],s,{x:pt?.[0]??377,y:pt?.[1]??430});
  }else if(i===4){
    const gap=mix(47,78,q)*strength, gy=436, left=103+bias*.24;
    art+=plate(43,287,454,323);
    for(let i=-4;i<=4;i++){
      const x=270+i*gap;
      if(x>56&&x<484) art+=stroke(`M${n(x)} 311V586`,'#335B79',1);
    }
    for(let i=0;i<=4;i++)art+=stroke(`M59 ${330+55*i}H480`,'#335B79',1);
    const emit=263+gap*2.3, x=mix(emit,left,q);
    art+=aim(left,gy,19,teal)+aim(emit,gy,16,mist)+arrow(emit-7,gy,x,gy,'gold',2.3)+cell(x,gy,6,gold)+
      text('NGƯỜI NHẬN',left,563,15,teal,'middle')+text('NGUỒN SÁNG',Math.min(432,emit),563,15,mist,'middle');
  }else{
    const r=mix(169,206,q), cx=270+bias*.22, cy=441;
    art+=cosmicWeb(t,1.33+.27*q)+`<defs><clipPath id="observable-cut">${cell(cx,cy,r,'white')}</clipPath></defs>`+
      `<g clip-path="url(#observable-cut)">`+cell(cx,cy,r,'#101D36',.53)+cosmicWeb(t+4.2,.93+.11*q)+'</g>'+
      oval(cx,cy,r,r,'none','stroke="#75D5D3" stroke-width="1.95"')+aim(cx,cy,11,teal)+
      stroke(`M${n(cx-r)} ${cy}H${n(cx+r)}`,'#E4D399',1.5,'stroke-dasharray="3 7"');
    host=hostMark([101,710,'brand-signature'],s,{x:cx,y:cy});
  }
  return {art,host,labelPosition:label,labelTiming:i===0?[.55,.90]:[.12,.9],camera:{mode:universeModes[i],position:cam.pos,
    forward:cam.ahead,target:['observable boundary','Sun to Earth light path','nearest star','stellar neighborhood','expanding baseline','visible horizon'][i],
    metric:cam.focusWidth,fov:cam.fov,unit:'local world unit', scaleExampleLightYears:universeSpans[i]}};
}

export function compose(spec,timeline,frame){
  const s=atFrame(spec,timeline,frame);
  const output=({rings,hole:blackHole,universe})[spec.route](s);
  return {...s,...output};
}
