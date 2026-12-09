import { noise } from './blocks.ts';
import type { Actor } from './scene-types.ts';

export function raster(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d')! };
}

export function drawActor(ctx: CanvasRenderingContext2D, actor: Actor) {
  const { asset, direction, expression, action, gesture, variant } = actor;
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const unit = asset.spriteSpec ? asset.spriteSpec.bounds.width/width : 1.5/width;
  const offsetX = Math.round(width*((asset.spriteSpec?.pivot.x ?? .5)-.5));
  const offsetY = Math.round(height*((asset.spriteSpec?.pivot.y ?? 1)-1));
  const { shirt, head, accent = '#E8A660' } = asset.palette;
  const ink = '#2A2635';
  const cape = variant?.outfit ?? (asset.archetype === 'mysterious' ? 'robe' : asset.archetype === 'traveler' ? 'cloak' : asset.archetype === 'villager' ? 'vest' : 'leather');
  const hood = variant?.accessory === 'hood' || (variant?.accessory === undefined && cape === 'robe');
  const hat = variant?.accessory === 'hat' || (variant?.accessory === undefined && asset.archetype === 'villager');
  const profile = direction === 'left' || direction === 'right';
  const back = direction === 'back';
  const step = Math.round(actor.step/unit);
  const bend = Math.round(actor.bend*7);
  const swing = Math.round(gesture*4);
  const lift = Math.round(Math.abs(actor.lift)*3);
  const sitting = action === 'sit' && bend > 2;
  const hair = variant?.hair === 'silver' ? '#B6A6A8' : '#5B4042';
  ctx.clearRect(0,0,width,height);
  ctx.save();
  ctx.translate(offsetX,offsetY);
  ctx.scale(width/24,height/32);
  if (direction === 'left') {
    ctx.translate(24,0);
    ctx.scale(-1,1);
  }
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  };

  const frontFoot = profile ? 14+step : 14;
  const rearFoot = profile ? 8-step : 8;
  const frontLift = actor.lift > 0 ? lift : 0;
  const rearLift = actor.lift < 0 ? lift : 0;
  for (const [hip,foot,up,color] of [[8,rearFoot,rearLift,'#4B3847'],[13,frontFoot,frontLift,'#6C4B4B']] as const) {
    const end = 28-up;
    const hipX = sitting ? hip+Math.round(bend/3) : hip;
    for (let y=22+bend/2; y<end; y++) {
      const x = Math.round(hipX+(foot-hipX)*((y-22)/6));
      rect(x-1,Math.floor(y),4,2,ink);
      rect(x,Math.floor(y),2,2,color);
    }
    rect(foot-1,end,5,3,ink);
    rect(foot,end,3,1,'#8A6258');
  }
  const body = 13+bend;
  if (cape === 'cloak' || cape === 'robe') {
    rect(5,body+1,12,10,ink);
    rect(6,body+2,10,8,shirt);
    rect(5-(step>0 ? 1 : 0),body+7,9,5,cape === 'robe' ? '#514259' : '#42625E');
    rect(6,body+10,5,1,shirt);
  }
  rect(7,body,10,11,ink);
  rect(8,body+1,8,8,shirt);
  rect(9,body+1,6,2,cape === 'leather' ? '#AAB5B4' : accent);
  rect(profile?8:11,body+3,2,5,cape === 'vest' ? '#C47962' : '#343A47');
  rect(7,body+8,10,2,'#4D3741');
  rect(12,body+8,2,1,accent);

  rect(5,body+1,3,7,ink);
  rect(5,body+2,2,5,shirt);
  rect(5,body+7,2,2,head);
  if (!actor.hand) {
    rect(16,body+1-swing,3,8,ink);
    rect(16,body+2-swing,2,5,shirt);
    rect(17,body+7-swing,2,2,head);
    if (action === 'shock') rect(4,body+2-swing,2,3,shirt);
  }
  const top = 4+bend;
  rect(8,top,8,2,ink);
  rect(7,top+2,10,8,ink);
  rect(8,top+3,8,6,back ? hair : head);
  rect(9,top+9,6,2,back ? hair : head);
  if (!back) {
    rect(9,top+3,6,1,'#EAC4A2');
    if (profile) rect(16,top+6,2,2,head);
    const eyes = profile ? [14] : [10,14];
    for (const x of eyes) {
      if (expression === 'blink') rect(x,top+6,2,1,'#886457');
      else rect(x,top+5,1,expression === 'surprised' ? 3 : 2,ink);
    }
    if (expression === 'happy' || expression === 'surprised') rect(13,top+8,2,1,'#7D4644');
  }
  rect(8,top+1,8,3,hood ? shirt : hair);
  if (hood) {
    rect(7,top+2,2,7,shirt);
    rect(16,top+2,1,5,shirt);
  } else if (hat) {
    rect(8,top-1,8,5,'#AF7E4C');
    rect(6,top+3,13,2,accent);
  } else if (variant?.hair === 'braid' || asset.archetype === 'villager') {
    rect(7,top+4,2,8,hair);
  } else if (asset.archetype === 'gatekeeper') {
    rect(8,top,8,3,'#667889');
    rect(7,top+3,10,1,'#B9BDB2');
  }
  if (variant?.accessory === 'scarf' || (variant?.accessory === undefined && asset.archetype === 'traveler')) {
    rect(8,top+10,9,2,accent);
    rect(7,top+11,3,4,'#B97A49');
  }
  ctx.restore();
}

export function makeGrain(kind: string, size: number) {
  const { canvas, ctx } = raster(size,size);
  const pixels = ctx.createImageData(size,size);
  for (let y=0; y<size; y++) {
    for (let x=0; x<size; x++) {
      let value = .91+noise(95,y*size+x)*.09;
      if (kind === 'wood') value -= noise(12,x,1)*.095 + (x%(size/4|0 || 1) === 0 ? .18 : 0);
      if (kind === 'stone') value -= noise(51,Math.floor(x/3)+Math.floor(y/3)*size)*.14;
      if (kind === 'ground') value -= noise(17,Math.floor(x/2)+Math.floor(y/2)*size)>.84 ? .14 : 0;
      const i = 4*(y*size+x);
      pixels.data.set([value*255,value*255,value*255,255],i);
    }
  }
  ctx.putImageData(pixels,0,0);
  return canvas;
}
