import React, { useLayoutEffect, useRef } from 'react';
import { atmosphereCss, project } from './projection.ts';
import type { StageFrame } from './scene-types.ts';

function paintParticles(ctx: CanvasRenderingContext2D, frame: StageFrame, width: number, height: number) {
  const projectPoint = project(frame.camera,width,height);
  ctx.clearRect(0,0,width,height);
  for (const {at,size,color,opacity,kind} of frame.particles) {
    const [x,y,depth] = projectPoint(at);
    if (depth > 1 || depth < -1) continue;
    const up = projectPoint([at[0],at[1]+size,at[2]]);
    const d = Math.max(1.25,Math.abs(y-up[1]));
    ctx.globalAlpha = opacity;
    if (kind === 'fog' || kind === 'smoke') {
      const radius = d*(kind === 'fog' ? 2.4 : 1.17);
      const gradient = ctx.createRadialGradient(x,y,0,x,y,radius);
      gradient.addColorStop(0,color);
      gradient.addColorStop(1,color+'00');
      ctx.fillStyle = gradient;
      ctx.save();
      if (kind === 'fog') {
        ctx.translate(x,y);
        ctx.scale(1,.26);
        ctx.translate(-x,-y);
      }
      ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
      ctx.restore();
    } else if (kind === 'rain') {
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1,d*.19);
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x-d*.45,y+d*2.6);
      ctx.stroke();
    } else {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x),Math.round(y),Math.ceil(d*(kind === 'wind' ? 2.1 : 1)),Math.ceil(d));
    }
  }
  ctx.globalAlpha = 1;
}

export function Atmosphere({ frame,width,height,pixelScale,bloom,tilt,vignette }: {
  frame: StageFrame; width: number; height: number; pixelScale: number;
  bloom: number; tilt: number; vignette: number;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const layerWidth = Math.max(1,Math.round(width*pixelScale));
  const layerHeight = Math.max(1,Math.round(height*pixelScale));
  useLayoutEffect(() => {
    const context = canvas.current?.getContext('2d');
    if (context) paintParticles(context,frame,layerWidth,layerHeight);
  },[frame,layerWidth,layerHeight]);
  return (
    <>
      {frame.particles.length > 0 && <canvas ref={canvas} width={layerWidth} height={layerHeight}
        style={{position:'absolute',inset:0,width,height,pointerEvents:'none'}} />}
      {bloom > 0 && atmosphereCss(frame,width,height).map(({x,y,color,power},i) => (
        <div key={i} style={{
          position:'absolute',left:x-width*.12,top:y-height*.18,width:width*.24,height:height*.36,
          background:`radial-gradient(ellipse,${color}86, ${color}18 34%, transparent 70%)`,
          mixBlendMode:'screen',opacity:Math.min(1,bloom*power*.22),pointerEvents:'none',
        }} />
      ))}
      {tilt > 0 && ['top','bottom'].map((edge) => (
        <div key={edge} style={{
          position:'absolute',left:0,right:0,[edge]:0,height:`${13+tilt*7}%`,
          maskImage:`linear-gradient(to ${edge},transparent,black)`,
          backdropFilter:`blur(${tilt*5}px)`,pointerEvents:'none',
        }} />
      ))}
      {vignette > 0 && <div style={{
        position:'absolute',inset:0,background:`radial-gradient(ellipse at 50% 45%, transparent 38%, rgba(14,12,26,${vignette}) 100%)`,
        pointerEvents:'none',
      }} />}
    </>
  );
}
