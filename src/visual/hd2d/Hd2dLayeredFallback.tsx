import React, { useLayoutEffect, useRef } from 'react';
import { Color } from 'three';
import { add, type Block, type Surface } from './blocks.ts';
import { blockVertex, shapeFaces } from './geometry.ts';
import { billboardYaw, project, spriteLayout, spriteMapping } from './projection.ts';
import type { StageFrame, Vec3 } from './scene-types.ts';
import { drawActor, raster } from './sprites.ts';
import { makeGrain } from './tiles.ts';

type Point = [number,number];
const tiles = new Map<Surface,HTMLCanvasElement>();
const distance = (a: Vec3,b: Vec3) => Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const sub = (a: Vec3,b: Vec3): Vec3 => [a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const lerp = (a: Vec3,b: Vec3,t: number): Vec3 =>
  [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const dot = (a: Vec3,b: Vec3) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a: Vec3,b: Vec3): Vec3 => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

function shade(frame: StageFrame, color: string, at: Vec3, normal: Vec3, luminous?: boolean, ground = false) {
  const { ambient,fill,key,strength,sun,mist } = frame.lighting;
  const albedo = new Color(color);
  if (luminous) return albedo.getStyle();
  const diffuse = Math.max(0,dot(normal,sun)/Math.hypot(...sun));
  const light = new Color(ambient).multiplyScalar(.55+fill*.34)
    .add(new Color(key).multiplyScalar(.31*strength*diffuse));
  for (const lamp of ground ? [] : frame.lights) {
    const influence = Math.max(0,1-distance(lamp.at,at)/lamp.radius);
    light.add(new Color(lamp.color).multiplyScalar(influence*influence*lamp.power*.33));
  }
  const depth = frame.fog*distance(frame.camera.eye,at);
  return albedo.multiply(light).lerp(new Color(mist),1-Math.exp(-depth*depth)).getStyle();
}

function path(ctx: CanvasRenderingContext2D, points: Point[]) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const point of points.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
}

// An affine transform per triangle puts the original nearest-sampled tile onto the projected face.
function textureTriangle(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, pts: Point[], uv: Point[]) {
  const [[u0,v0],[u1,v1],[u2,v2]] = uv.map(([u,v]) => [u*canvas.width,(1-v)*canvas.height]);
  const [[x0,y0],[x1,y1],[x2,y2]] = pts;
  const du1 = u1-u0, du2 = u2-u0, dv1 = v1-v0, dv2 = v2-v0;
  const determinant = du1*dv2-du2*dv1;
  if (Math.abs(determinant) < 1e-6) return;
  const a = ((x1-x0)*dv2-(x2-x0)*dv1)/determinant;
  const c = (du1*(x2-x0)-du2*(x1-x0))/determinant;
  const b = ((y1-y0)*dv2-(y2-y0)*dv1)/determinant;
  const d = (du1*(y2-y0)-du2*(y1-y0))/determinant;
  ctx.save();
  path(ctx,pts);
  ctx.clip();
  ctx.transform(a,b,c,d,x0-a*u0-c*v0,y0-b*u0-d*v0);
  ctx.drawImage(canvas,0,0);
  ctx.restore();
}

const quadUv: Point[] = [[0,0],[1,0],[1,1],[0,1]];
function drawTexture(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, pts: Point[], uv: Point[]) {
  for (let i=1;i<pts.length-1;i++) textureTriangle(ctx,canvas,[pts[0],pts[i],pts[i+1]],[uv[0],uv[i],uv[i+1]]);
}

function drawLayered(ctx: CanvasRenderingContext2D, frame: StageFrame, shadows: boolean) {
  const { width,height } = ctx.canvas;
  const point = project(frame.camera,width,height);
  const { eye } = frame.camera;
  const yaw = billboardYaw(frame.camera);
  const queue: { z: number; paint: () => void }[] = [];
  const tones = new Map<string,HTMLCanvasElement>();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = frame.lighting.sky;
  ctx.fillRect(0,0,width,height);

  function drawFace(verts: Vec3[], uv: Point[], item: Block, ground: boolean) {
    const {color,grain,shape} = item;
    const center = verts.reduce((a,v) => add(a,v.map((n) => n/verts.length) as Vec3),[0,0,0] as Vec3);
    const normal = cross(sub(verts[1],verts[0]),sub(verts[2],verts[0]));
    const magnitude = Math.hypot(...normal);
    if (!magnitude) return;
    const facing = dot(normal,sub(eye,center));
    if (facing <= 0 && shape !== 'plane') return;
    const pts = verts.map(point);
    if (pts.some((vertex) => vertex[2] > 1) || pts.every(([x]) => x < 0) || pts.every(([x]) => x > width)
      || pts.every(([,y]) => y < 0) || pts.every(([,y]) => y > height) || pts.every(([, ,z]) => z < -1)) return;
    const screen = pts.map(([x,y]): Point => [x,y]);
    const paint = () => {
      const lit = shade(frame,color,center,normal.map((n) => n/magnitude * Math.sign(facing)) as Vec3,item.glow || item.unlit,ground);
      if (!grain) {
        path(ctx,screen);
        ctx.fillStyle = lit;
        ctx.fill();
        ctx.strokeStyle = lit;
        ctx.lineWidth = .55;
        ctx.stroke();
        return;
      }
      let original = tiles.get(grain);
      if (!original) {
        original = makeGrain(grain,64);
        tiles.set(grain,original);
      }
      const toneKey = grain+lit;
      let tinted = tones.get(toneKey);
      if (!tinted) {
        const {canvas,ctx:brush} = raster(original.width,original.height);
        brush.drawImage(original,0,0);
        if (lit !== 'rgb(255,255,255)') {
          brush.globalCompositeOperation = 'multiply';
          brush.fillStyle = lit;
          brush.fillRect(0,0,canvas.width,canvas.height);
          brush.globalCompositeOperation = 'destination-in';
          brush.drawImage(original,0,0);
        }
        tinted = canvas;
        tones.set(toneKey,tinted);
      }
      drawTexture(ctx,tinted,screen,uv);
    };
    if (ground) paint();
    else queue.push({z:point(center)[2],paint});
  }

  function drawBlock(item: Block, ground = false) {
    const shape = item.shape ?? 'box';
    for (const {vertices,uv} of shapeFaces[shape]) {
      const verts = vertices.map((vertex) => blockVertex(item,vertex));
      const [a,b,c,d] = verts;
      const cols = !ground && shape === 'box' && distance(a,b) > 3 ? Math.min(16,Math.ceil(distance(a,b)/1.4)) : 1;
      const rows = !ground && shape === 'box' && distance(a,d) > 2.4 ? Math.min(12,Math.ceil(distance(a,d)/1.12)) : 1;
      if (cols === 1 && rows === 1) {
        drawFace(verts,uv,item,ground);
        continue;
      }
      // Depth-sort strips of long walls and beams at their own depth.
      for (let j=0;j<rows;j++) {
        const bottom = j/rows, top = (j+1)/rows;
        const start = lerp(a,d,bottom), nextStart = lerp(a,d,top);
        const end = lerp(b,c,bottom), nextEnd = lerp(b,c,top);
        for (let i=0;i<cols;i++) {
          const left = i/cols, right = (i+1)/cols;
          drawFace([lerp(start,end,left),lerp(start,end,right),lerp(nextStart,nextEnd,right),lerp(nextStart,nextEnd,left)],
            [[left,bottom],[right,bottom],[right,top],[left,top]],item,ground);
        }
      }
    }
  }

  ctx.fillStyle = shade(frame,frame.scenery[0].color,[0,0,-27],[0,1,0],false,true);
  const horizon = point([0,0,-28])[1];
  ctx.fillRect(0,Math.max(0,horizon),width,height);
  const scenery = frame.scenery.slice(1);
  const ground = scenery.filter(({at}) => at[1] <= .04).sort((a,b) => a.at[1]-b.at[1]);
  for (const item of ground) drawBlock(item,true);
  for (const light of frame.lights) {
    const [lx,ly,lz] = light.at;
    if (ly > 2.2) continue;
    const [x,y,depth] = point([lx,.032,lz]);
    const r = Math.min(1.44,light.radius*.33)/(1+ly*.19);
    const rx = Math.abs(point([lx+r,.032,lz])[0]-x);
    const ry = Math.abs(point([lx,.032,lz+r])[1]-y);
    if (depth < -1 || depth > 1 || rx < 1 || ry < 1) continue;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(rx,ry);
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = Math.min(.56,light.power/(12+ly*4));
    const gradient = ctx.createRadialGradient(0,0,0,0,0,1);
    gradient.addColorStop(0,light.color);
    gradient.addColorStop(1,light.color+'00');
    ctx.fillStyle = gradient;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  for (const item of scenery) if (item.at[1] > .04) drawBlock(item);
  for (const item of frame.blocks) drawBlock(item);
  for (const actor of frame.actors) {
    const sprite = spriteLayout(actor);
    const foot = point(sprite.at);
    if (foot[2] > 1) continue;
    const mapping = spriteMapping(actor,frame.camera,yaw);
    const span = sprite.width, tall = sprite.height*(1+mapping.y/mapping.height);
    const local = (x: number,y: number): Point => {
      const [px,py] = point(add(sprite.at,[Math.cos(yaw)*x,y,-Math.sin(yaw)*x]));
      return [px,py];
    };
    if (shadows) {
      const [x,y] = point([sprite.at[0],.043,sprite.at[2]]);
      const [edge] = local(.63,0);
      const radius = Math.max(1,Math.abs(edge-foot[0]));
      const gradient = ctx.createRadialGradient(0,0,0,0,0,radius);
      gradient.addColorStop(0,'#1917258F');
      gradient.addColorStop(.35,'#19172570');
      gradient.addColorStop(.7,'#19172530');
      gradient.addColorStop(1,'#19172500');
      queue.push({z:foot[2]+.00016,paint:() => {
        ctx.save();
        ctx.translate(x,y);
        ctx.scale(1,.27);
        ctx.fillStyle = gradient;
        ctx.fillRect(-radius,-radius,2*radius,2*radius);
        ctx.restore();
      }});
    }
    queue.push({z:foot[2],paint:() => {
      const { ctx:brush,canvas } = raster(mapping.width*2,mapping.height+mapping.y);
      drawActor(brush,actor,mapping);
      brush.globalCompositeOperation = 'source-atop';
      brush.fillStyle = shade(frame,'#9CA3B7',add(sprite.at,[0,1,0]),[0,0,1]);
      brush.globalAlpha = .26;
      brush.fillRect(0,0,canvas.width,canvas.height);
      drawTexture(ctx,canvas,[local(-span,0),local(span,0),local(span,tall),local(-span,tall)],quadUv);
    }});
  }
  queue.sort((a,b) => b.z-a.z);
  for (const {paint} of queue) paint();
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
