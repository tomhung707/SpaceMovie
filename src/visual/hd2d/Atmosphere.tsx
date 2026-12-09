import React, { useLayoutEffect, useRef } from 'react';
import { atmosphereCss, project } from './projection.ts';
import type { StageFrame } from './scene-types.ts';

const gradeStyles: Record<Exclude<NonNullable<StageFrame['visualGrade']>, 'normal'>, React.CSSProperties> = {
  'flashback-sepia': {
    backdropFilter:'sepia(.64) saturate(.75) contrast(.95)',
    background:'radial-gradient(ellipse at 50% 43%, rgba(214,151,76,.10) 30%, rgba(95,51,29,.35) 100%)',
  },
  'flashback-cool': {
    backdropFilter:'grayscale(.54) saturate(.8) contrast(.96)',
    background:'radial-gradient(ellipse at 50% 43%, rgba(158,192,226,.14) 35%, rgba(44,69,110,.36) 100%)',
  },
  'tension-vignette': {
    backdropFilter:'contrast(1.1) saturate(.85)',
    background:'radial-gradient(ellipse at 50% 45%, transparent 36%, rgba(12,10,24,.6) 100%)',
  },
};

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
      const radius = d*(kind === 'fog' ? 1.38 : 1.11);
      const gradient = ctx.createRadialGradient(x,y,0,x,y,radius);
      gradient.addColorStop(0,color);
      gradient.addColorStop(1,color+'00');
      ctx.fillStyle = gradient;
      ctx.save();
      if (kind === 'fog') {
        ctx.translate(x,y);
        ctx.scale(1,.48);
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
  const grade = frame.visualGrade && frame.visualGrade !== 'normal' ? gradeStyles[frame.visualGrade] : undefined;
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
          position:'absolute',left:x-height*.086,top:y-height*.086,width:height*.172,height:height*.172,
          background:`radial-gradient(ellipse,${color}5C, ${color}21 28%, transparent 68%)`,
          mixBlendMode:'screen',opacity:Math.min(.75,bloom*power*.17),pointerEvents:'none',
        }} />
      ))}
      {tilt > 0 && ['top','bottom'].map((edge) => (
        <div key={edge} style={{
          position:'absolute',left:0,right:0,[edge]:0,height:`${9+tilt*5}%`,
          maskImage:`linear-gradient(to ${edge},transparent,black)`,
          backdropFilter:`blur(${Math.min(2.5,tilt*5)}px)`,pointerEvents:'none',
        }} />
      ))}
      {vignette > 0 && <div style={{
        position:'absolute',inset:0,background:`radial-gradient(ellipse at 50% 45%, transparent 38%, rgba(14,12,26,${vignette}) 100%)`,
        pointerEvents:'none',
      }} />}
      {grade && <div data-visual-grade={frame.visualGrade} style={{
        position:'absolute',inset:0,pointerEvents:'none',...grade,
      }} />}
    </>
  );
}
