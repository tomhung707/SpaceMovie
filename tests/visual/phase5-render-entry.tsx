import React, { useLayoutEffect, useRef } from 'react';
import { AbsoluteFill, Composition, registerRoot } from 'remotion';
import visualJson from '../../assets/visual.registry.json';
import { VisualRegistrySchema } from '../../contracts/registry.schema.ts';
import { Root } from '../../src/Root.tsx';
import type { Actor } from '../../src/visual/hd2d/scene-types.ts';
import { drawActor } from '../../src/visual/hd2d/sprites.ts';

const visualRegistry = VisualRegistrySchema.parse(visualJson);
type SheetProps = { frameWidth: number; frameHeight: number };

const poses: Pick<Actor,'id'|'direction'|'expression'|'action'|'step'|'lift'|'gesture'|'cloth'|'bend'|'breath'>[] = [
  {id:'traveler',direction:'right',expression:'worried',action:'walk',step:.16,lift:.82,gesture:.24,cloth:.63,bend:0,breath:.4},
  {id:'villager',direction:'front',expression:'happy',action:'idle',step:0,lift:0,gesture:0,cloth:.11,bend:0,breath:.3},
  {id:'gatekeeper',direction:'left',expression:'focused',action:'reach',step:.06,lift:0,gesture:.7,cloth:.12,bend:.22,breath:.1},
  {id:'mysterious',direction:'front',expression:'surprised',action:'shock',step:0,lift:0,gesture:.8,cloth:.32,bend:.1,breath:.45},
];

function SpriteCell({pose,frameWidth,frameHeight}: SheetProps & {pose: typeof poses[number]}) {
  const large = useRef<HTMLCanvasElement>(null), native = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const asset = visualRegistry.characters.find(({id}) => id === pose.id)!;
    const ctx = native.current!.getContext('2d')!;
    drawActor(ctx,{...pose,asset,at:[0,0,0],feet:[{at:[0,0,0],raised:false},{at:[0,0,0],raised:pose.lift>0}]});
    const brush = large.current!.getContext('2d')!;
    brush.clearRect(0,0,192,288);
    brush.imageSmoothingEnabled = false;
    brush.drawImage(native.current!,0,0,192,288);
  },[pose,frameWidth,frameHeight]);
  return <>
    <canvas width={192} height={288} ref={large} style={{position:'absolute',top:8,background:'#233249'}} />
    <div style={{position:'absolute',top:308,fontSize:15,textTransform:'capitalize',color:'#F2DAB5'}}>{pose.id} · {pose.expression}</div>
    <canvas width={frameWidth} height={frameHeight} ref={native}
      style={{position:'absolute',left:5,top:350,background:'#293754'}} />
  </>;
}

function SpriteSheet({frameWidth,frameHeight}: SheetProps) {
  return <AbsoluteFill style={{background:'#172133',color:'#F2DAB5',fontFamily:'monospace'}}>
    <div style={{position:'absolute',left:20,top:14,fontSize:21}}>Phase 5 sprite density · {frameWidth} × {frameHeight}</div>
    <div style={{position:'absolute',left:20,top:42,display:'flex',gap:8}}>
      {poses.map((pose) => <div key={pose.id} style={{position:'relative',width:192}}>
        <SpriteCell pose={pose} frameWidth={frameWidth} frameHeight={frameHeight} />
      </div>)}
    </div>
    <div style={{position:'absolute',bottom:15,left:25,fontSize:14,color:'#A3B6D5'}}>Shared drawing and world bounds · enlarged nearest-neighbor view above native pixels</div>
  </AbsoluteFill>;
}

function BenchmarkRoot() {
  return <>
    <Root />
    <Composition id="Phase5SpriteSheet" component={SpriteSheet} width={832} height={530} fps={30}
      durationInFrames={1} defaultProps={{frameWidth:64,frameHeight:96}} />
  </>;
}

registerRoot(BenchmarkRoot);
