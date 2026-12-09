import { drawPixelArm, type Pixel, type PixelBrush } from './arm.ts';
import type { Actor, Direction } from './scene-types.ts';

export const tomhungId = 'tomhung-v1';
export const tomhungExpressions = ['happy','sad','scared','surprised','suspicious','determined'] as const;

const ink = '#222335', hair = '#3D2B22', hairLight = '#5A3E2E', hairShade = '#2B201E';
const teal = '#254A54', tealShade = '#1A343B', tealLight = '#366673';
const skin = '#DFB189', skinShade = '#BC896B', skinLight = '#F3C59A';
const linen = '#DAC8AD', linenShade = '#A08B74', linenLight = '#EEE0C7';
const leather = '#6B452C', leatherShade = '#4C3227', leatherLight = '#96704C';
const brass = '#C99742', gold = '#D79D3B', goldShade = '#A97524', goldLight = '#F1C468';
const trousers = '#3C3534';

type View = { flip: 1|-1; scale: number; shift: number; profile?: boolean; rear?: boolean };
const views: Record<Direction, View> = {
  front:{flip:1,scale:1,shift:0},
  back:{flip:1,scale:1,shift:0,rear:true},
  right:{flip:1,scale:.68,shift:-1,profile:true},
  left:{flip:-1,scale:.68,shift:-1,profile:true},
  'three-quarter-right':{flip:1,scale:.86,shift:1},
  'three-quarter-left':{flip:-1,scale:.86,shift:1},
};

type Face = { brows: [number,number,number,number]; eye: 'open'|'arc'|'closed'|'wide'|'narrow'; mouth: 'flat'|'smile'|'frown'|'gasp'|'oh'|'tight'; sweat?: boolean };
const faces: Record<string, Face> = {
  neutral:{brows:[0,0,0,0],eye:'open',mouth:'flat'},
  happy:{brows:[0,-1,-1,0],eye:'arc',mouth:'smile'},
  sad:{brows:[1,-1,-1,1],eye:'narrow',mouth:'frown'},
  scared:{brows:[0,-2,-2,0],eye:'wide',mouth:'gasp',sweat:true},
  surprised:{brows:[-1,-2,-2,-1],eye:'wide',mouth:'oh'},
  suspicious:{brows:[1,0,-1,-1],eye:'narrow',mouth:'tight'},
  determined:{brows:[-1,1,1,-1],eye:'open',mouth:'tight'},
  worried:{brows:[1,-1,-1,1],eye:'open',mouth:'frown'},
  focused:{brows:[0,1,1,0],eye:'narrow',mouth:'flat'},
  blink:{brows:[0,0,0,0],eye:'closed',mouth:'flat'},
};

function drawFace({poly,rect}: PixelBrush, view: View, expression: string, opening?: number) {
  const {brows,eye,mouth,sweat} = faces[expression] ?? faces.neutral;
  const profile = view.profile;
  const threeQuarter = view.scale === .86;
  const eyes = profile ? [[37,4,2]] : threeQuarter ? [[27,4,0],[39,4,2]] : [[26,5,0],[36,5,2]];
  for (const [x,w,i] of eyes) {
    rect(x,16+brows[i],2,1,hair);
    rect(x+2,16+brows[i+1],w-2,1,hair);
    if (eye === 'arc') {
      rect(x,20,1,1,ink);
      rect(x+1,19,w-2,1,ink);
      rect(x+w-1,20,1,1,ink);
    } else if (eye === 'closed') {
      rect(x,20,w,1,ink);
    } else {
      const height = eye === 'wide' ? 5 : eye === 'narrow' ? 2 : 3;
      rect(x,18,w,1,ink);
      rect(x,19,w,height,'#FDF0DA');
      const pupil = x+(profile || threeQuarter ? w-2 : 2);
      rect(pupil,19,2,height,ink);
      rect(pupil,19,1,1,'#FFFAE8');
    }
  }
  const x = profile ? 42 : threeQuarter ? 35 : 32;
  rect(x+1,23,2,1,skinShade);
  if (opening) {
    rect(x-2,26,profile ? 4 : 5,opening+1,'#694234');
    if (opening > 1) rect(x-1,26,3,1,'#FCDFBD');
  } else if (mouth === 'oh' || mouth === 'gasp') {
    const w = mouth === 'oh' ? 3 : 5;
    poly([[x-w/2,26],[x+w/2,26],[x+w/2+1,29],[x-w/2,30]],'#694234');
    if (mouth === 'gasp') rect(x-2,26,4,1,'#FCDFBD');
  } else {
    rect(x-2,27,mouth === 'tight' ? 5 : 4,1,'#845342');
    if (mouth === 'smile') {
      rect(x-3,26,1,1,'#845342');
      rect(x+2,25,1,2,'#845342');
      rect(x-2,27,4,1,'#845342');
      rect(x-1,28,3,1,skinShade);
    }
    if (mouth === 'frown') {
      rect(x-3,28,1,1,'#845342');
      rect(x+2,28,1,1,'#845342');
    }
  }
  if (sweat) {
    rect(profile ? 30 : 23,22,1,2,'#7C9BA3');
    rect(profile ? 30 : 23,23,1,1,'#DAE5D9');
  }
}

function localBrush(brush: PixelBrush, x: (x: number) => number, y: number): PixelBrush {
  return {
    poly: (points,color) => brush.poly(points.map(([px,py]) => [x(px),py+y]),color),
    rect: (left,top,w,h,color) => {
      const a = x(left), b = x(left+w);
      brush.rect(Math.min(a,b),top+y,Math.abs(b-a),h,color);
    },
  };
}

export function drawTomhung(brush: PixelBrush, actor: Actor, point?: (at: Actor['at']) => Pixel) {
  const view = views[actor.direction];
  const {flip,profile,rear} = view;
  const hood = actor.variant?.hood === 'up';
  const bend = Math.round(actor.bend*17+actor.breath);
  const cloth = Math.round(actor.cloth*6);
  const swing = Math.round(actor.gesture*7+actor.lift*4);
  const turn = (x: number) => 32+(x-32)*flip;
  const narrow = (x: number) => 32+(x-32)*view.scale+view.shift;
  const {poly,rect} = localBrush(brush,turn,0);
  const torso = 34+bend;
  const body = localBrush(brush,(x) => turn(narrow(x)),torso);
  const head = localBrush(brush,(x) => turn(narrow(x)),3+bend+(actor.nod ?? 0));
  const armLayer = localBrush(brush,turn,torso);
  const hips = [26,38];

  // Paint each boot around the projected sole so the stationary foot stays on its world contact.
  const feet = actor.feet.map(({at,raised},i): Pixel => {
    if (point) {
      const [x,y] = point(at);
      return [turn(x),y];
    }
    const stride = actor.step*(i ? 1 : -1)*40;
    return [narrow(i ? 39 : 25)+(profile ? stride : 0),96-(raised ? Math.abs(actor.lift)*8 : 0)];
  });
  for (const [i,[x,y]] of feet.entries()) {
    const hip = narrow(hips[i]), toe = profile ? 8 : i === 0 ? 4 : 6;
    poly([[hip-5,torso+21],[hip+5,torso+21],[x+5,y-16],[x+3,y-12],[x-4,y-12],[x-6,y-16]],ink);
    poly([[hip-4,torso+23],[hip+3,torso+23],[x+3,y-17],[x+1,y-13],[x-4,y-15]],trousers);
    poly([[hip-3,torso+25],[hip-1,torso+28],[x-1,y-18],[x-4,y-16]],i ? '#63554D' : '#4E4440');
    poly([[x-5,y-16],[x+4,y-17],[x+4,y-8],[x+toe,y-5],[x+toe,y],[x-5,y],[x-6,y-3]],ink);
    poly([[x-4,y-15],[x+3,y-15],[x+2,y-8],[x+toe-1,y-5],[x+toe-1,y-2],[x-4,y-2]],leather);
    rect(x-4,y-5,toe+3,2,leatherShade);
    rect(x-3,y-14,6,2,leatherLight);
    if (!rear) {
      rect(x-1,y-11,3,1,linenShade);
      rect(x-1,y-9,3,1,linenShade);
      rect(x-1,y-7,3,1,leatherLight);
    }
  }

  const hem = (rear ? 42 : 38) - Math.round(bend*.42);
  const trail = cloth+(profile ? 6 : 0);
  const cloak = body;
  const opening: Pixel[] = rear ? [[39,hem+3]] :
    [[43,hem+2],[38,hem-15],[35,hem-22],[27,hem-22],[22-trail,hem-8],[20-trail,hem+3]];
  const lining: Pixel[] = rear ? [[39,hem+1]] :
    [[45,hem],[41,hem-11],[36,hem-23],[26,hem-23],[20-trail,hem-8],[18-trail,hem]];
  cloak.poly([[19,0],[42,0],[48,10],[52,hem-11],[52,hem-1],...opening,
    [16-trail,hem+3],[9-trail,hem-3],[14-trail,hem-13],[15,9]],ink);
  cloak.poly([[20,1],[41,2],[46,10],[50,hem-10],[50,hem-2],...lining,
    [16-trail,hem+1],[11-trail,hem-4],[16-trail,hem-13],[17,10]],teal);
  cloak.poly([[17,9],[24,4],[20-trail,hem-9],[16-trail,hem+1],[11-trail,hem-4]],tealShade);
  cloak.poly([[38,8],[44,8],[48,hem-9],[50,hem-2],[46,hem-3],[40,hem-13]],tealShade);
  cloak.poly([[17,9],[20,7],[18-trail,hem-12],[13-trail,hem-5],[15-trail,hem-12]],tealLight);
  if (rear) {
    cloak.poly([[14-trail,hem-7],[23-trail,hem-2],[39,hem-2],[49,hem-5],[49,hem-3],
      [39,hem],[22-trail,hem],[13-trail,hem-5]],goldShade);
    for (let i=0;i<4;i++) {
      const x = 18+i*8-Math.round(trail*(3-i)/3), y = hem-6-(i === 0 ? 1 : 0);
      cloak.rect(x,y,6,1,brass);
      cloak.rect(x,y+1,1,2,brass);
      cloak.rect(x+2,y+2,3,1,brass);
    }
    cloak.poly([[33,hem-20],[40,hem-13],[33,hem-6],[26,hem-13]],brass);
    cloak.poly([[33,hem-17],[37,hem-13],[33,hem-9],[29,hem-13]],tealShade);
    cloak.rect(32,hem-14,2,2,goldLight);
  } else {
    cloak.poly([[13-trail,hem-7],[18-trail,hem-3],[17-trail,hem-1],[12-trail,hem-5]],goldShade);
    cloak.rect(14-trail,hem-7,4,1,brass);
    cloak.rect(15-trail,hem-6,1,2,brass);
    cloak.rect(17-trail,hem-5,2,1,brass);
    cloak.poly([[44,hem-2],[49,hem-6],[49,hem-4],[45,hem-1]],goldShade);
    cloak.rect(45,hem-6,4,1,brass);
    cloak.rect(46,hem-5,1,2,brass);
  }

  const sleeve = {ink,shadow:linenShade,cloth:linen,rim:linenLight,skin,light:skinLight};
  const otherGrip = actor.otherHand && point?.(actor.otherHand);
  if (!profile || otherGrip) {
    const otherHand: Pixel = otherGrip
      ? [turn(otherGrip[0]),otherGrip[1]-torso]
      : [narrow(14)-swing*.45,29+swing*.35];
    drawPixelArm(armLayer,[narrow(20),7],otherHand,sleeve,-1,true);
  }
  if (!rear) {
    body.poly([[23,5],[39,4],[44,9],[42,25],[39,33],[23,31],[21,18]],ink);
    body.poly([[24,6],[38,6],[42,10],[40,24],[37,28],[25,28],[23,17]],linen);
    body.poly([[24,8],[27,7],[26,18],[29,23],[26,26],[24,18]],linenLight);
    body.poly([[36,9],[41,12],[39,24],[34,27],[30,25],[35,20]],linenShade);
    body.poly([[19,5],[25,4],[24,13],[20,21],[15,22],[16,12]],teal);
    body.poly([[39,4],[45,4],[48,11],[49,19],[44,22],[40,16]],teal);
    body.poly([[15,21],[20,19],[22,17],[22,19],[19,22],[15,23]],brass);
    body.rect(23,27,18,4,leatherShade);
    body.rect(30,27,6,4,brass);
    body.rect(32,28,2,2,ink);
    body.rect(35,31,2,2,leatherLight);
  }

  const satchel = rear ? 19 : profile ? 21 : 42;
  const strapX = rear || profile ? 41 : 22;
  body.poly([[strapX-3,5],[strapX,4],[satchel+1,26],[satchel-1,33],[satchel-4,31]],ink);
  body.poly([[strapX-2,5],[strapX,6],[satchel,28],[satchel-1,30],[satchel-3,30]],leather);
  body.poly([[strapX-1,6],[strapX,7],[satchel-1,28],[satchel-2,29]],leatherLight);
  body.poly([[satchel-7,27],[satchel+5,26],[satchel+7,30],[satchel+6,39],[satchel-6,39],[satchel-8,35]],ink);
  body.poly([[satchel-6,28],[satchel+5,28],[satchel+5,37],[satchel-6,37]],leather);
  body.poly([[satchel-6,28],[satchel+5,28],[satchel+5,32],[satchel,34],[satchel-6,32]],leatherLight);
  body.rect(satchel-1,32,3,4,brass);
  body.rect(satchel,33,1,1,leatherShade);
  if (!rear) {
    const charm = profile ? 32 : 37;
    body.rect(charm,30,1,3,brass);
    body.poly([[charm-2,33],[charm+3,33],[charm+4,35],[charm+2,39],[charm-2,39],[charm-4,36]],ink);
    body.rect(charm-2,34,5,4,brass);
    body.rect(charm-1,34,3,1,goldLight);
    body.rect(charm,35,1,3,leatherShade);
  }

  if (!hood) {
    body.poly([[18,0],[23,-5],[41,-4],[48,1],[47,7],[41,10],[23,8],[16,4]],ink);
    body.poly([[18,1],[24,-3],[41,-2],[46,1],[45,6],[40,8],[22,6]],teal);
    body.poly([[20,1],[25,-2],[35,1],[43,1],[39,4],[28,5],[21,3]],tealLight);
  }
  if (hood) {
    head.poly([[14,17],[18,9],[25,1],[33,-1],[40,2],[47,8],[52,18],[53,26],[48,34],[21,35],[12,28]],ink);
    head.poly([[16,17],[20,9],[26,3],[33,1],[39,4],[45,9],[50,18],[51,26],[46,32],[21,33],[14,27]],teal);
    head.poly([[16,18],[20,10],[27,3],[33,2],[39,5],[29,6],[22,13],[17,25]],tealLight);
    head.poly([[20,20],[24,12],[32,8],[41,12],[47,19],[48,26],[43,32],[22,32],[17,26]],tealShade);
  }
  if (!rear) {
    const face: Pixel[] = profile
      ? [[24,13],[38,10],[44,15],[44,21],[49,23],[45,25],[44,29],[39,32],[31,31],[25,27],[22,22]]
      : [[23,12],[40,10],[46,16],[45,25],[42,30],[35,33],[28,31],[23,27],[20,21]];
    head.poly(face,ink);
    head.poly(profile
      ? [[25,14],[38,12],[42,16],[43,22],[47,23],[43,25],[43,28],[38,31],[29,28],[24,23]]
      : [[23,14],[39,12],[44,16],[43,25],[40,30],[35,32],[28,30],[24,26],[22,21]],skinShade);
    head.poly(profile
      ? [[29,15],[40,14],[42,21],[46,23],[42,25],[42,28],[38,29],[33,27],[29,21]]
      : [[27,14],[40,14],[43,18],[42,25],[39,29],[34,30],[29,28],[25,23]],skin);
    head.rect(profile ? 35 : 28,15,9,1,skinLight);
  }
  if (hood && !rear) {
    head.poly([[22,17],[26,12],[34,9],[41,12],[44,16],[37,13],[34,16],
      [31,15],[27,19],[27,15]],hair);
    head.poly([[26,14],[33,11],[39,12],[34,12],[28,16]],hairLight);
  } else if (!hood) {
    const silhouette: Pixel[] = rear
      ? [[19,13],[14,9],[20,8],[17,4],[26,5],[28,0],[32,4],[38,1],[40,5],[48,5],
         [45,8],[50,12],[47,17],[48,20],[43,23],[40,29],[35,27],[31,31],[26,28],[21,23],[19,18]]
      : [[19,13],[15,10],[21,8],[18,5],[26,6],[29,1],[33,5],[39,2],[41,6],[48,7],
         [45,10],[49,14],[43,13],[40,16],[36,13],[31,17],[30,14],[24,20],[24,17],[19,23],[20,17],[16,19]];
    head.poly(silhouette,ink);
    head.poly(rear
      ? [[20,11],[24,8],[31,6],[39,6],[45,10],[47,13],[44,19],[42,23],[37,27],[33,26],[30,29],[23,23],[21,18]]
      : [[20,12],[24,8],[32,6],[39,6],[45,10],[46,12],[41,12],[39,14],[36,11],[31,15],[28,13],[24,18],[21,18]],hair);
    head.poly([[22,11],[27,8],[35,6],[40,8],[33,9],[28,12],[24,15],[21,15]],hairLight);
    head.poly([[28,11],[33,9],[39,9],[35,12],[31,13],[27,16]],hairShade);
    if (rear) head.poly([[24,15],[28,13],[29,16],[26,21],[25,25],[23,21]],hairLight);
  } else {
    head.poly([[19,22],[24,12],[32,6],[41,11],[47,21],[46,28],[36,32],[26,30]],tealShade);
    head.poly([[27,13],[32,8],[34,12],[31,22],[28,25]],tealLight);
  }
  if (!rear) drawFace(head,view,actor.expression,actor.mouth);

  const tail = rear ? 43 : 37;
  const flare = cloth+(actor.lift ? 3 : 0);
  body.poly([[tail-4,1],[tail+2,0],[tail+5-flare,22],[tail+2-flare,25],
    [tail-5-flare,25],[tail-7-flare,21],[tail-5,6]],ink);
  body.poly([[tail-3,2],[tail+1,2],[tail+3-flare,21],[tail-5-flare,22],[tail-4,7]],gold);
  body.poly([[tail-3,4],[tail-1,5],[tail-2-flare,22],[tail-4-flare,22]],goldShade);
  for (let x=tail-5-flare;x<tail+4-flare;x+=2) body.rect(x,22,1,3-(x%2),goldLight);
  body.poly([[19,-5],[28,-2],[36,-2],[44,-5],[47,-2],[45,4],[35,8],[28,8],[20,4],[17,0]],ink);
  body.poly([[20,-4],[28,-1],[36,-1],[44,-4],[45,-1],[43,3],[35,6],[28,6],[21,3],[19,0]],gold);
  body.poly([[20,-2],[28,2],[36,2],[44,-2],[43,0],[36,4],[28,4],[21,1]],goldLight);
  body.poly([[23,3],[29,5],[35,5],[41,3],[37,6],[28,7]],goldShade);

  const grip = actor.hand && point?.(actor.hand);
  const hand: Pixel = grip
    ? [turn(grip[0]),grip[1]-torso]
    : [narrow(profile ? 42 : 47)+swing,29-swing*1.6];
  drawPixelArm(armLayer,[narrow(profile ? 36 : 43),9],hand,sleeve,1,true);
}
