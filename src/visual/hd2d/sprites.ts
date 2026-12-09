import { drawPixelArm, type Pixel, type PixelBrush } from './arm.ts';
import type { Actor, Vec3 } from './scene-types.ts';

import { drawTomhung, tomhungId } from './tomhung.ts';

export const spriteFrame = { width:64, height:96 } as const;

export function raster(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext('2d')! };
}

/** Sample filled polygons at pixel centers, including at non-integral design scales. */
export function pixelBrush(ctx: CanvasRenderingContext2D, sx = 1, sy = 1, ox = 0, oy = 0): PixelBrush {
  const edge = (value: number) => Math.ceil(value-.5);
  return {
    rect(x,y,w,h,color) {
      const left = edge(x*sx+ox), top = edge(y*sy+oy);
      ctx.fillStyle = color;
      ctx.fillRect(left,top,edge((x+w)*sx+ox)-left,edge((y+h)*sy+oy)-top);
    },
    poly(points,color) {
      const vertices = points.map(([x,y]) => [x*sx+ox,y*sy+oy]);
      const ys = vertices.map(([,y]) => y);
      const top = Math.max(0,edge(Math.min(...ys))), bottom = Math.min(ctx.canvas.height,edge(Math.max(...ys)));
      ctx.fillStyle = color;
      for (let y=top; y<bottom; y++) {
        const crossings: number[] = [];
        for (let i=0; i<vertices.length; i++) {
          const [ax,ay] = vertices[i], [bx,by] = vertices[(i+1)%vertices.length];
          if ((ay > y+.5) !== (by > y+.5)) crossings.push(ax+(bx-ax)*(y+.5-ay)/(by-ay));
        }
        crossings.sort((a,b) => a-b);
        for (let i=0; i+1<crossings.length; i+=2) {
          const left = edge(crossings[i]);
          ctx.fillRect(left,y,edge(crossings[i+1])-left,1);
        }
      }
    },
  };
}

function tint(color: string, shift: number, warmth = 0) {
  const channels = color.slice(1).match(/../g)!.map((channel,i) =>
    Math.max(0,Math.min(255,parseInt(channel,16)+shift+warmth*(1-i))));
  return 'rgb('+channels.join(',')+')';
}

export type SpriteMapping = { width: number; height: number; x: number; y: number; point: (at: Vec3) => Pixel };

export function drawActor(ctx: CanvasRenderingContext2D, actor: Actor, mapping?: SpriteMapping) {
  const { asset, direction, expression, action, gesture, variant } = actor;
  const width = mapping?.width ?? ctx.canvas.width, height = mapping?.height ?? ctx.canvas.height;
  const pivot = asset.spriteSpec?.pivot ?? {x:.5,y:1};
  ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
  const brush = pixelBrush(ctx,width/64,height/96,(mapping?.x ?? 0)+width*(pivot.x-.5),(mapping?.y ?? 0)+height*(pivot.y-1));
  if (asset.id === tomhungId) {
    drawTomhung(brush,actor,mapping?.point);
    return;
  }
  const ink = '#222335', deep = '#343047';
  const { shirt, head, accent = '#E8A660' } = asset.palette;
  const clothShadow = tint(shirt,-34,-5), clothRim = tint(shirt,39,-8), clothFold = tint(shirt,-17,-5);
  const skinShadow = tint(head,-39,8), skinLight = tint(head,30,4);
  const hair = variant?.hair === 'silver' ? '#ACA0B4' : asset.archetype === 'villager' ? '#744842' : '#513747';
  const hairLight = tint(hair,28,6);
  const outfit = variant?.outfit ?? ({ mysterious:'robe', traveler:'cloak', villager:'vest', gatekeeper:'leather' }[asset.archetype ?? 'villager']);
  const hood = variant?.accessory === 'hood' || (!variant?.accessory && outfit === 'robe');
  const hat = variant?.accessory === 'hat' || (!variant?.accessory && asset.archetype === 'villager');
  const scarf = variant?.accessory === 'scarf' || (!variant?.accessory && asset.archetype === 'traveler');
  const profile = direction === 'left' || direction === 'right';
  const back = direction === 'back';
  const flip = direction === 'left' ? -1 : 1;
  const bend = Math.round(actor.bend*17+actor.breath*1.4);
  const swing = Math.round(gesture*7);
  const cloth = Math.round((actor.cloth+actor.breath*.12)*5);
  const mirror = ([x,y]: Pixel): Pixel => [32+flip*(x-32),y];
  const poly = (points: Pixel[],color: string) => brush.poly(points.map(mirror),color);
  const rect = (x: number,y: number,w: number,h: number,color: string) =>
    brush.rect(flip === 1 ? x : 64-x-w,y,w,h,color);
  const torso = 40+bend;
  const crown = 10+bend+(actor.nod ?? 0);
  const yBody = (points: Pixel[]) => points.map(([x,y]): Pixel => [x,torso+y]);
  const yHead = (points: Pixel[]) => points.map(([x,y]): Pixel => [x,crown+y]);
  const armBrush = { poly, rect };
  const sleeve = {ink,shadow:clothShadow,cloth:shirt,rim:clothRim,skin:head,light:skinLight};

  // Boots are painted around world-space sole contacts, including walks toward or away from camera.
  const feet = actor.feet.map(({at,raised},i): Pixel => {
    if (mapping) return mirror(mapping.point(at));
    const offset = actor.step*(i ? 1 : -1)*64/(asset.spriteSpec?.bounds.width ?? 1.5);
    return [(i ? (profile ? 37 : 39) : (profile ? 26 : 25))+(profile ? offset : 0),96-(raised ? Math.abs(actor.lift)*8 : 0)];
  });
  for (const i of [0,1]) {
    const [x,y] = feet[i], hip = i ? 37 : 26, toe = profile ? 7 : 4;
    poly([[hip-5,torso+23],[hip+5,torso+23],[x+4,y-9],[x+toe,y-5],[x+toe,y-1],
      [x-5,y-1],[x-6,y-4],[x-4,y-10]],ink);
    poly([[hip-3,torso+24],[hip+3,torso+24],[x+2,y-10],[x-2,y-9]],i ? '#746068' : '#494156');
    poly([[x-3,y-9],[x+2,y-9],[x+toe-1,y-5],[x+toe-1,y-2],[x-4,y-2],[x-4,y-5]],i ? '#644752' : '#473848');
    rect(x-1,y-6,toe,2,i ? '#A27C69' : '#735A63');
  }

  if (outfit === 'cloak' || outfit === 'robe') {
    const hem = Math.min(82,torso+31);
    poly([[24,torso],[42,torso+2],[45,hem-7],[38,hem],[24-cloth,hem+2],[13-cloth,hem-1],
      [17-cloth,hem-9],[17,torso+9]],ink);
    poly([[23,torso+4],[39,torso+4],[42,hem-6],[34,hem-2],[20-cloth,hem],[16-cloth,hem-2],
      [20-cloth,hem-10]],clothShadow);
    poly([[24,torso+8],[29,torso+10],[26-cloth,hem-5],[18-cloth,hem-2],[22-cloth,hem-12]],clothFold);
    poly([[20,torso+8],[22,torso+9],[19-cloth,hem-9],[15-cloth,hem-2],[14-cloth,hem-2]],clothRim);
  }

  drawPixelArm(armBrush,[22,torso+6],[profile ? 20-swing : 17-swing,torso+22-swing],{
    ...sleeve,cloth:clothFold,rim:shirt,skin:skinShadow,light:head,
  },-1);
  poly(yBody([[25,-3],[39,-3],[46,4],[45,15],[41,22],[42,29],[35,32],[28,30],[21,30],[21,24],[18,13],[19,4]]),ink);
  poly(yBody([[25,-1],[38,-1],[44,5],[43,14],[39,22],[40,27],[35,30],[24,28],[23,22],[20,12],[21,5]]),shirt);
  poly(yBody([[21,5],[25,2],[24,11],[26,17],[24,22],[21,15]]),clothRim);
  poly(yBody([[39,4],[43,8],[42,16],[39,22],[40,27],[34,28],[32,19]]),clothShadow);
  poly(yBody([[29,12],[36,15],[32,21],[30,26],[27,25],[30,19]]),clothFold);
  poly(yBody([[23,22],[34,23],[40,20],[40,23],[34,26],[23,25]]),'#483444');
  if (!back) rect(profile ? 37 : 32,torso+23,4,2,accent);
  if (outfit === 'leather' || outfit === 'vest') {
    poly(yBody([[25,1],[29,3],[30,18],[28,23],[25,22]]),outfit === 'leather' ? '#AA8D75' : '#E69873');
    poly(yBody([[38,1],[41,3],[40,16],[37,19],[37,9]]),clothRim);
  }

  if (hood) {
    poly(yHead([[25,-5],[35,-6],[44,0],[49,11],[47,26],[42,33],[25,34],[15,25],[14,16],[17,5]]),ink);
    poly(yHead([[25,-3],[35,-4],[43,1],[47,12],[45,25],[41,30],[24,31],[17,23],[16,15],[19,6]]),shirt);
    poly(yHead([[25,-3],[34,-4],[39,-1],[28,1],[22,7],[19,17],[20,25],[17,23],[16,15],[19,6]]),clothRim);
  }
  poly(yHead([[26,1],[37,1],[44,7],[45,17],[48,20],[45,23],[44,28],[38,31],[29,31],[22,26],[20,19],[20,8]]),ink);
  if (back) {
    poly(yHead([[24,5],[38,3],[44,9],[43,24],[39,28],[27,29],[22,24],[21,13]]),hood ? clothFold : hair);
    poly(yHead([[24,7],[31,5],[28,9],[25,18],[23,21],[23,13]]),hood ? clothRim : hairLight);
  } else {
    poly(yHead([[25,8],[38,6],[43,9],[43,17],[46,20],[43,22],[42,26],[37,29],[29,29],[23,24],[22,15]]),skinShadow);
    poly(yHead([[28,9],[39,8],[42,11],[42,18],[45,20],[41,22],[41,25],[36,27],[29,26],[26,21],[25,14]]),head);
    poly(yHead([[28,12],[37,9],[40,10],[39,13],[31,14],[27,19],[26,17]]),skinLight);
    rect(39,crown+21,3,2,tint(head,-13,13));
    const eyes = profile ? [38] : [28,38];
    for (const x of eyes) {
      const brow = crown+(expression === 'surprised' ? 12 : 14);
      const slope = expression === 'worried' ? -1 : expression === 'focused' ? 1 : 0;
      rect(x-2,brow,3,1.2,hair);
      rect(x+1,brow+slope,2,1.2,hair);
      if (expression === 'blink' || expression === 'happy') {
        rect(x-1,crown+17,4,1.4,deep);
        rect(x+2,crown+18,1.4,1,deep);
      } else {
        rect(x-1,crown+16,5,expression === 'surprised' ? 5 : 4,skinLight);
        rect(x,crown+16,3,expression === 'surprised' ? 5 : 4,ink);
        rect(x+1,crown+16,1.5,1.5,'#FFF3CC');
      }
    }
    const mouth = profile ? 39 : 33;
    if (actor.mouth) {
      rect(mouth-1,crown+24,profile ? 4 : 5,actor.mouth+1,'#593443');
      if (actor.mouth > 1) rect(mouth,crown+24,3,1,'#FDDEC0');
    } else {
      rect(mouth,crown+24,expression === 'happy' ? 5 : 3,expression === 'surprised' ? 3.2 : 1.3,'#754653');
      if (expression === 'happy') rect(mouth+3,crown+23,2,1.4,'#754653');
    }
  }
  if (!hood) {
    poly(yHead([[24,-1],[37,-1],[43,4],[45,9],[40,9],[36,7],[32,12],[28,9],[27,15],[23,18],[22,24],
      [19,20],[18,11],[19,4]]),ink);
    poly(yHead([[24,1],[37,1],[43,5],[43,8],[38,7],[33,9],[30,8],[27,12],[25,16],[22,19],[20,13],[21,6]]),hair);
    poly(yHead([[23,4],[28,2],[37,2],[39,4],[32,4],[26,8],[23,13],[21,12]]),hairLight);
    if (variant?.hair === 'braid' || asset.archetype === 'villager') {
      poly(yHead([[20,12],[25,16],[23-cloth,23],[24-cloth,33],[20-cloth,39],[17-cloth,35],[19-cloth,27],[17,19]]),ink);
      rect(19-cloth,crown+26,4,7,hair);
      rect(19-cloth,crown+31,4,2,accent);
    }
  }
  if (hat) {
    poly(yHead([[21,4],[23,-5],[28,-8],[37,-8],[42,-4],[44,5],[51,7],[51,11],[15,11],[14,7]]),ink);
    poly(yHead([[24,4],[25,-4],[29,-6],[37,-6],[41,-2],[42,5],[49,7],[48,9],[16,9],[17,7]]),'#9E6B58');
    rect(26,crown-5,10,2,'#DCAD73');
    rect(23,crown+3,19,2,accent);
    rect(18,crown+7,26,1,'#D89F6F');
  } else if (asset.archetype === 'gatekeeper' && !hood) {
    poly(yHead([[18,9],[19,1],[25,-4],[36,-4],[43,1],[46,8],[43,11],[20,11]]),ink);
    poly(yHead([[20,8],[22,1],[26,-2],[35,-2],[41,2],[44,8],[40,9]]),'#5E6E88');
    rect(24,crown,14,2,'#B8BAC0');
    rect(19,crown+7,26,2,'#9BA2AB');
  }
  if (scarf) {
    poly(yHead([[23,26],[29,30],[44,27],[46,31],[41,35],[27,37],[20-cloth,44],[12-cloth,44],[15-cloth,39],[20,32]]),ink);
    poly(yHead([[23,28],[29,31],[44,29],[43,32],[34,34],[25,35],[19-cloth,42],[14-cloth,42],[21,33]]),accent);
    poly(yHead([[23,31],[29,33],[43,30],[40,33],[27,35],[19-cloth,42],[15-cloth,42],[23,34]]),tint(accent,-27,6));
    rect(33,crown+31,6,1,tint(accent,27,6));
  }
  const hand = actor.hand && mapping ? mirror(mapping.point(actor.hand)) : [profile ? 49+swing : 46+swing,torso+23-swing*1.6] as Pixel;
  drawPixelArm(armBrush,[profile ? 41 : 42,torso+6],hand,sleeve,1);
}
