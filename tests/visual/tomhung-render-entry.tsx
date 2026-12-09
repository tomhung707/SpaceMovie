import React, { useLayoutEffect, useRef } from 'react';
import { AbsoluteFill, Composition, registerRoot } from 'remotion';
import visualJson from '../../assets/visual.registry.json';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { Root } from '../../src/Root.tsx';
import type { Actor, Direction } from '../../src/visual/hd2d/scene-types.ts';
import { drawActor, raster } from '../../src/visual/hd2d/sprites.ts';
import { makeGrain } from '../../src/visual/hd2d/tiles.ts';
import { tomhungExpressions, tomhungId } from '../../src/visual/hd2d/tomhung.ts';

const asset = VisualRegistrySchema.parse(visualJson).characters.find(({id}) => id === tomhungId)!;
type Cell = {label: string; direction?: Direction; hood?: 'up'|'down'; expression?: string; detail?: 'face'|'compass'|'lantern'};

const views: Cell[] = [
  {label:'Front',direction:'front'},
  {label:'¾ right',direction:'three-quarter-right'},
  {label:'Right',direction:'right'},
  {label:'Back',direction:'back'},
  {label:'Left',direction:'left'},
  {label:'¾ left',direction:'three-quarter-left'},
  {label:'Hood up',direction:'front',hood:'up'},
  {label:'Lantern carry',direction:'right',detail:'lantern'},
  {label:'Compass insert',detail:'compass'},
];

function SpriteCell({ label,direction = 'front',hood = 'down',expression = 'neutral',detail }: Cell) {
  const ref = useRef<HTMLCanvasElement>(null);
  const face = detail === 'face';
  const lantern = detail === 'lantern';
  const width = face ? 152 : 136;
  const height = face ? 144 : 192;
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext('2d')!;
    ctx.clearRect(0,0,width,height);
    ctx.imageSmoothingEnabled = false;
    if (detail === 'compass') {
      ctx.drawImage(makeGrain('compass-face',64),4,28,128,128);
      return;
    }
    const native = raster(64,96);
    const actor: Actor = {
      id:asset.id,asset,direction,expression,variant:{hood},at:[0,0,0],action:lantern ? 'carry' : 'idle',
      step:lantern ? .3 : 0,lift:lantern ? .65 : 0,bend:0,gesture:lantern ? .85 : 0,cloth:lantern ? .75 : 0,breath:0,
      feet:[{at:[0,0,0],raised:lantern},{at:[0,0,0],raised:false}],
    };
    if (lantern) {
      actor.hand = [.5,.88,0];
      drawActor(native.ctx,actor,{width:64,height:96,x:0,y:0,point:(at) =>
        at === actor.hand ? [54,40] : at === actor.feet[0].at ? [18,90] : [44,96]});
      const b = native.ctx;
      for (const [x,y,w,h,color] of [
        [51,43,6,5,'#5C3D2B'],[52,43,4,3,'#D8A552'],[49,47,10,13,'#54392B'],
        [50,49,8,9,'#E6A455'],[52,50,4,7,'#FFD783'],[53,52,2,3,'#FFF2B3'],
        [49,46,10,2,'#BD8644'],[49,59,10,2,'#BD8644'],
      ] as const) {
        b.fillStyle = color;
        b.fillRect(x,y,w,h);
      }
    } else {
      drawActor(native.ctx,actor);
    }
    if (face) ctx.drawImage(native.canvas,13,1,38,36,0,0,width,height);
    else ctx.drawImage(native.canvas,4,0,128,192);
  },[direction,hood,expression,detail,face,lantern,width,height]);
  return <div style={{textAlign:'center'}}>
    <canvas ref={ref} width={width} height={height} style={{background:face ? '#EBDBBB' : '#F2E5CD',display:'block'}} />
    <div style={{paddingTop:8,fontSize:15,fontFamily:'Arial',textTransform:'capitalize'}}>{label}</div>
  </div>;
}

function PreviewSheet() {
  return <AbsoluteFill style={{background:'#F2E5CD',color:'#352921',padding:'24px 24px',fontFamily:'Georgia'}}>
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'baseline',borderBottom:'1px solid #AA8356',paddingBottom:12}}>
      <div style={{fontSize:38,fontWeight:'bold'}}>TomHưng</div>
      <div style={{fontFamily:'Arial',fontSize:15}}>tomhung-v1 · 64 × 96 px</div>
    </div>
    <div style={{display:'flex',justifyContent:'space-between',marginTop:16}}>
      {views.map((cell) => <SpriteCell key={cell.label} {...cell} />)}
    </div>
    <div style={{borderTop:'1px solid #AA8356',marginTop:20,paddingTop:12,fontSize:23}}>Facial expressions</div>
    <div style={{display:'flex',justifyContent:'space-between',margin:'12px 54px 0'}}>
      {tomhungExpressions.map((expression) =>
        <SpriteCell key={expression} label={expression} expression={expression} direction="three-quarter-right" detail="face" />)}
    </div>
  </AbsoluteFill>;
}

function TomhungRoot() {
  return <>
    <Root />
    <Composition id="TomhungPreviewSheet" component={PreviewSheet} durationInFrames={1} fps={30} width={1320} height={590} />
  </>;
}

registerRoot(TomhungRoot);
