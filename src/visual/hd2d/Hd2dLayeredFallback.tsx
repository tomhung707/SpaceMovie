import React, { useLayoutEffect, useRef } from 'react';
import { Color } from 'three';
import { armBlocks } from './arm.ts';
import { add, rotate, type Block } from './blocks.ts';
import { billboardYaw, project, spriteLayout } from './projection.ts';
import type { StageFrame, Vec3 } from './scene-types.ts';
import { drawActor, raster } from './sprites.ts';

const faces = [
  { vertices:[0,4,6,2],normal:[-1,0,0] },
  { vertices:[1,3,7,5],normal:[1,0,0] },
  { vertices:[2,6,7,3],normal:[0,1,0] },
  { vertices:[4,5,7,6],normal:[0,0,1] },
  { vertices:[0,2,3,1],normal:[0,0,-1] },
] as const;

function corners([w,h,d]: Vec3): Vec3[] {
  return [[-w,-h,-d],[w,-h,-d],[-w,h,-d],[w,h,-d],
    [-w,-h,d],[w,-h,d],[-w,h,d],[w,h,d]].map(([x,y,z]) => [x/2,y/2,z/2]);
}

function distance([x,y,z]: Vec3,[tx,ty,tz]: Vec3) {
  return Math.hypot(x-tx,y-ty,z-tz);
}

function along(start: Vec3, end: Vec3, t: number): Vec3 {
  return [start[0]+(end[0]-start[0])*t,start[1]+(end[1]-start[1])*t,start[2]+(end[2]-start[2])*t];
}

function shade(frame: StageFrame, color: string, at: Vec3, normal: Vec3, luminous?: boolean) {
  const { ambient,fill,key,strength,sun,mist } = frame.lighting;
  const albedo = new Color(color);
  if (luminous) return albedo.getStyle();
  const diffuse = Math.max(0,(normal[0]*sun[0]+normal[1]*sun[1]+normal[2]*sun[2])/Math.hypot(...sun));
  const light = new Color(ambient).multiplyScalar(.29+fill*.26)
    .add(new Color(key).multiplyScalar(.23*strength*diffuse));
  for (const lamp of frame.lights) {
    const influence = Math.max(0,1-distance(lamp.at,at)/lamp.radius);
    light.add(new Color(lamp.color).multiplyScalar(influence*influence*lamp.power*.26));
  }
  const depth = frame.fog*distance(frame.camera.eye,at);
  return albedo.multiply(light).lerp(new Color(mist),1-Math.exp(-depth*depth)).getStyle();
}

function drawLayered(ctx: CanvasRenderingContext2D, frame: StageFrame, shadows: boolean) {
  const { width,height } = ctx.canvas;
  const point = project(frame.camera,width,height);
  const { eye } = frame.camera;
  const yaw = billboardYaw(frame.camera);
  const queue: { z: number; paint: () => void }[] = [];
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = frame.lighting.sky;
  ctx.fillRect(0,0,width,height);

  function drawBlock(item: Block, ground = false) {
    const { at,size,color,yaw = 0 } = item;
    const verts = corners(size).map((vertex) => add(at,rotate(vertex,yaw)));
    for (const face of faces) {
      const normal = rotate([...face.normal],yaw);
      const visible = normal[0]*(eye[0]-at[0])+normal[1]*(eye[1]-at[1])+normal[2]*(eye[2]-at[2]);
      if (visible <= 0) continue;
      const [a,b,c,d] = face.vertices.map((i) => verts[i]);
      // Long walls and beams span multiple depth layers when seen obliquely.
      const cols = ground ? 1 : Math.min(20,Math.ceil(distance(a,b)/.82));
      const rows = ground ? 1 : Math.min(12,Math.ceil(distance(a,d)/.82));
      for (let row=0; row<rows; row++) {
        const left = along(a,d,row/rows), right = along(b,c,row/rows);
        const nextLeft = along(a,d,(row+1)/rows), nextRight = along(b,c,(row+1)/rows);
        for (let col=0; col<cols; col++) {
          const p = along(left,right,col/cols), q = along(left,right,(col+1)/cols);
          const r = along(nextLeft,nextRight,(col+1)/cols), s = along(nextLeft,nextRight,col/cols);
          const pts = [p,q,r,s].map(point);
          if (pts.some((vertex) => vertex[2] > 1)) continue;
          if (pts.every(([x]) => x < 0) || pts.every(([x]) => x > width)
            || pts.every(([,y]) => y < 0) || pts.every(([,y]) => y > height)) continue;
          const center = along(p,r,.5);
          const paint = () => {
            ctx.beginPath();
            ctx.moveTo(pts[0][0],pts[0][1]);
            for (const [x,y] of pts.slice(1)) ctx.lineTo(x,y);
            ctx.closePath();
            ctx.fillStyle = shade(frame,color,center,normal,item.glow);
            ctx.fill();
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = .65;
            ctx.stroke();
          };
          if (ground) paint();
          else queue.push({ z:point(center)[2],paint });
        }
      }
    }
  }
  ctx.fillStyle = shade(frame,frame.scenery[0].color,[0,0,1],[0,1,0]);
  const horizon = point([0,0,-28])[1];
  ctx.fillRect(0,Math.max(0,horizon),width,height);
  for (const item of frame.scenery.slice(1)) if (item.at[1] <= .04) drawBlock(item,true);
  for (const item of frame.scenery.slice(1)) if (item.at[1] > .04) drawBlock(item);
  for (const item of frame.blocks) drawBlock(item);
  for (const actor of frame.actors) {
    for (const item of armBlocks(actor)) drawBlock(item);
    const sprite = spriteLayout(actor);
    const foot = point(sprite.at);
    const top = point(add(sprite.at,[0,sprite.height,0]));
    const side = point(add(sprite.at,[Math.cos(yaw)*sprite.width/2,0,-Math.sin(yaw)*sprite.width/2]));
    const w = Math.hypot(side[0]-foot[0],side[1]-foot[1])*2;
    const h = foot[1]-top[1];
    if (foot[2] > 1 || h <= 0) continue;
    if (shadows) {
      queue.push({ z:foot[2]+.00016,paint:() => {
        const [x,y] = point([sprite.at[0],.035,sprite.at[2]]);
        ctx.fillStyle = '#1c1a293e';
        ctx.beginPath();
        ctx.ellipse(x+w*.17,y+w*.06,w*.35,w*.1,-.1,0,Math.PI*2);
        ctx.fill();
      } });
    }
    queue.push({ z:foot[2],paint:() => {
      const { ctx:brush,canvas } = raster(sprite.frameWidth,sprite.frameHeight);
      drawActor(brush,actor);
      brush.globalCompositeOperation = 'source-atop';
      brush.fillStyle = shade(frame,'#2E3453',sprite.at,[0,0,1]);
      brush.globalAlpha = .24;
      brush.fillRect(0,0,sprite.frameWidth,sprite.frameHeight);
      ctx.drawImage(canvas,Math.round(foot[0]-w/2),Math.round(top[1]),Math.ceil(w),Math.ceil(h));
    } });
  }
  queue.sort((a,b) => b.z-a.z);
  for (const { paint } of queue) paint();
}

export function Hd2dLayeredFallback({frame,width,height,pixelScale,shadows}: {
  frame: StageFrame; width: number; height: number; pixelScale: number; shadows: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d',{alpha:false});
    if (ctx) drawLayered(ctx,frame,shadows);
  },[frame,width,height,pixelScale,shadows]);
  return (
    <canvas ref={canvas} width={Math.round(width*pixelScale)} height={Math.round(height*pixelScale)}
      style={{position:'absolute',inset:0,width,height,imageRendering:'pixelated'}} />
  );
}
