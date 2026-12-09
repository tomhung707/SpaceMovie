import { block, move, noise, shaped, type Block } from './blocks.ts';
import type { Light, Vec3 } from './scene-types.ts';

const beam = '#604554';
const wood = '#895D51';
const oak = '#B3805F';
const stone = '#859097';
const iron = '#383B50';
const brass = '#DBAB63';
const white = '#FFFFFF';
const glow = (item: Block): Block => ({...item,glow:true});
const plane = (x: number,y: number,z: number,w: number,h: number,color: string,grain: Block['grain']) =>
  shaped('plane',x,y,z,w,h,1,color,grain);
const floorTile = (x: number,y: number,z: number,w: number,d: number,color: string,grain: Block['grain']) =>
  shaped('tile',x,y,z,w,1,d,color,grain);
const round = (x: number,y: number,z: number,w: number,h: number,d: number,color: string,grain?: Block['grain']) =>
  shaped('round',x,y,z,w,h,d,color,grain);

const windowHalfWidth = .72;
const windowBottom = .16;
const windowTop = 1.45;

export function windowBlocks(state: string, clearPane = false): Block[] {
  const lit = state === 'lit';
  const shuttered = state === 'dark' || state === 'shuttered';
  const panels = shuttered ? [-.48,.48].flatMap((x) => [
    block(x,.81,.135,.41,1.16,.087,'#393C58','wood'),
    ...[.51,1.12].map((y) => block(x,y,.184,.39,.07,.025,'#51566D','wood')),
  ]) : [];
  const pane = clearPane ? [
    {...shaped('plane',-.54,1.14,.037,.018,.34,1,'#60819B',undefined,.22),unlit:true},
    {...shaped('plane',.44,1.16,.037,.015,.25,1,'#60819B',undefined,.22),unlit:true},
    {...shaped('plane',.58,.51,.037,.014,.23,1,'#60819B',undefined,.22),unlit:true},
  ] : [{...block(0,.81,0,1.45,1.26,.12,lit ? '#F8B365' : shuttered ? '#465478' : '#A0AFC7',
    lit ? undefined : 'glass'),glow:lit,unlit:state === 'misty'}];
  return [
    ...pane,
    ...(lit ? [glow(block(-.18,.64,.065,1.07,.62,.009,'#FFD186'))] : []),
    ...(clearPane ? [-windowHalfWidth,windowHalfWidth] : [-windowHalfWidth,0,windowHalfWidth])
      .map((x) => block(x,.82,.09,.108,1.39,.13,beam,'wood')),
    ...[windowBottom,.83,windowTop].map((y) => block(0,y,.093,1.61,.126,.18,beam,'wood')),
    block(0,.125,.15,1.65,.12,.29,oak,'wood'),
    ...panels,
  ];
}

export function innWindowWall(at: Vec3): Block[] {
  const floor = Math.min(-at[1],0), ceiling = windowTop+1.6;
  const sideWidth = 5.6, width = sideWidth*2+windowHalfWidth*2;
  const boards = '#6B525D', trim = '#4D3A45';
  return move([
    ...[-1,1].map((side) => block(side*(windowHalfWidth+sideWidth/2),(floor+ceiling)/2,-.025,
      sideWidth,ceiling-floor,.25,boards,'timber')),
    block(0,(floor+windowBottom)/2,-.025,windowHalfWidth*2,windowBottom-floor,.25,boards,'wood'),
    block(0,(windowTop+ceiling)/2,-.025,windowHalfWidth*2,ceiling-windowTop,.25,boards,'timber'),
    block(0,(floor+windowBottom)/2,.109,width,windowBottom-floor,.10,'#624953','wood'),
    block(0,windowBottom-.10,.164,width,.12,.12,trim,'wood'),
    block(0,windowTop+.13,.102,width,.19,.20,trim,'wood'),
    ...[-3.9,-.85,.85,3.9].map((x) => block(x,(floor+ceiling)/2,.15,.16,ceiling-floor,.15,trim,'wood')),
    // Cool exterior depth behind the actor gives the clear pane an outdoor view.
    {...block(1.8,.79,-1.09,7.2,4.6,.18,'#526680'),unlit:true},
    ...[[.6,2.4],[2.14,2.8],[3.5,2.35]].map(([x,h]) =>
      ({...plane(x,h/2+floor,-.91,h*.78,h,'#52677F','fir'),unlit:true})),
  ],at);
}

export function propBlocks(kind: string, doorAngle = 0, state?: string): Block[] {
  switch (kind) {
    case 'lantern': {
      const lit = state !== 'dark' && state !== 'unlit';
      return [
        round(0,.085,0,.46,.13,.37,iron), round(0,.19,0,.36,.09,.3,brass),
        {...round(0,.37,0,.29,.29,.238,lit ? '#FFD58B' : '#485065'),glow:lit},
        ...[-.15,.15].flatMap((x) => [-.12,.12].map((z) => block(x,.4,z,.035,.44,.037,iron))),
        round(0,.58,0,.44,.09,.36,iron),round(0,.647,0,.31,.062,.26,brass),
        block(-.071,.748,0,.036,.11,.057,iron),block(.071,.748,0,.036,.11,.057,iron),
        block(0,.791,0,.177,.037,.057,brass),
      ];
    }
    case 'table-chair':
      return [
        block(.43,1.066,0,1.58,.13,1.05,oak,'wood'),
        block(.43,.96,.46,1.5,.13,.102,wood,'wood'),
        ...[-.22,1.08].flatMap((x) => [-.38,.38].map((z) => block(x,.5,z,.106,1,.11,wood,'wood'))),
        block(-.97,.46,.33,.55,.11,.48,oak,'wood'), block(-.97,.84,.1,.54,.37,.075,wood,'wood'),
        ...[-1.17,-.77].flatMap((x) => [.15,.51].map((z) => block(x,z < .2 ? .55 : .23,z,.069,z < .2 ? 1.1 : .46,.069,wood,'wood'))),
      ];
    case 'wooden-door': {
      const panel = [
        block(.64,1.26,0,1.28,2.5,.12,wood,'wood'),
        ...[.13,.39,.65,.91,1.17].map((x) => block(x,1.26,.067,.19,2.27,.045,oak,'wood')),
        ...[.46,2.05].map((y) => block(.65,y,.107,1.22,.13,.047,beam,'wood')),
        ...[.47,2.07].map((y) => block(.18,y,.14,.26,.105,.038,iron)),
        round(1.14,1.31,.153,.128,.13,.117,brass),
      ];
      return [
        block(-.74,1.38,-.07,.18,2.76,.32,beam,'wood'), block(.74,1.38,-.07,.18,2.76,.32,beam,'wood'),
        block(0,2.64,-.07,1.66,.24,.32,oak,'wood'), block(0,.016,-.04,1.49,.032,.44,stone,'stone-brick'),
        ...move(panel,[-.65,0,0],doorAngle),
      ];
    }
    case 'barrel':
      return [
        round(0,.55,0,.76,1.03,.74,wood,'wood'),round(0,.55,0,.85,.65,.82,oak,'wood'),
        round(0,1.06,0,.72,.055,.7,oak,'wood'),...[.28,.79].map((y) => round(0,y,0,.875,.075,.84,iron)),
      ];
    case 'lamp-wick':
      return [
        ...[.008,.038,.068].flatMap((y) => [
          round(-.09,y,.01,.31,.045,.25,'#CFAE77'),
          {...round(-.09,y+.022,.01,.28,.021,.22,'#EAD3A3'),unlit:true},
          round(-.09,y+.035,.01,.18,.014,.13,'#7A634D'),
        ]),
        block(.055,.048,.007,.048,.095,.093,'#785448'),
        {...block(.135,.021,.09,.26,.035,.046,'#E1C896'),yaw:-.44},
        {...block(.24,.018,.14,.07,.022,.019,'#EAD3A3'),yaw:-.60},
        {...block(.24,.021,.11,.07,.022,.014,'#C2A273'),yaw:-.30},
      ];
    case 'book':
      return state === 'open' || state === 'ledger' || state === 'route-map' ? [
        block(0,.031,0,.92,.06,.59,'#903F52','wood'),block(0,.077,0,.86,.045,.54,'#C6A884'),
        block(0,.101,0,.87,.025,.54,'#EFE0B5'),
        floorTile(0,.116,0,.86,.535,white,state === 'ledger' ? 'ledger-page' : state === 'route-map' ? state : 'parchment'),
      ] : [
        block(0,.068,0,.46,.095,.33,'#E4C791'), block(0,.019,0,.49,.038,.36,'#903F52'),
        block(0,.128,0,.49,.042,.36,'#A95559'), block(-.22,.072,0,.04,.12,.36,'#743147'),
        block(.09,.155,0,.09,.011,.23,brass),
      ];
    case 'compass':
      return [
        block(0,.162,0,.30,.218,.075,'#69472E'),
        block(0,.162,0,.244,.288,.075,'#8E642F'),
        block(0,.315,0,.089,.053,.064,'#C99742'),
        block(-.039,.367,0,.021,.064,.04,'#A97524'),
        block(.039,.367,0,.021,.064,.04,'#A97524'),
        block(0,.401,0,.098,.020,.043,'#DDB16A'),
        {...plane(0,.16,.042,.36,.32,white,state === 'north' ? 'north-compass-face' : 'compass-face'),unlit:true},
      ];
    case 'key':
      return [{...floorTile(state === 'at-lock' ? .14 : 0,.087,0,state === 'at-lock' ? .48 : .4,.25,white,'key-face'),unlit:true}];
    case 'signpost':
      return [
        block(0,.855,-.085,.17,1.71,.19,wood,'wood'),block(0,.97,-.058,.24,.155,.22,beam,'wood'),
        block(.02,1.49,0,1.48,.91,.154,beam,'wood'),
        plane(.02,1.49,.102,1.39,.83,white,'warning'),
        ...[-.635,.68].map((x) => block(x,1.48,.093,.052,.67,.041,wood,'wood')),
        ...[-.58,.62].flatMap((x) => [1.17,1.82].map((y) => block(x,y,.123,.053,.048,.019,iron))),
      ];
    case 'foliage-rock':
      return [
        shaped('rock',-.19,.29,-.02,.99,.67,.83,stone,'stone'),
        shaped('rock',-.27,.47,-.03,.76,.33,.57,'#748C70','foliage'),
        shaped('rock',.42,.17,.14,.52,.38,.48,'#6D8280','stone'),
        plane(.47,.295,.26,.49,.44,'#8EAE73','fern'),
      ];
    case 'chest':
      if (state === 'open') return [
        block(0,.12,0,1.32,.235,.63,wood,'wood'),
        block(0,.247,0,1.16,.03,.51,'#684356','rug'),
        ...[-1,1].flatMap((s) => [
          block(s*.62,.32,0,.092,.41,.65,oak,'wood'),block(0,s>0 ? .265 : .321,s*.291,1.25,s>0 ? .24 : .37,.075,wood,'wood'),
        ]),
        block(0,.369,.297,1.26,.053,.11,oak,'wood'),
        block(0,.655,-.344,1.31,.5,.105,oak,'wood'),block(0,.656,-.283,1.14,.34,.022,beam,'wood'),
        ...[-.47,.47].flatMap((x) => [
          block(x,.26,.339,.082,.31,.04,iron), block(x,.61,-.266,.104,.5,.048,iron),
        ]),
        block(0,.361,.362,.155,.138,.052,brass),
      ];
      return [
        block(0,.29,0,1.3,.57,.63,wood,'wood'), block(0,.64,.01,1.31,.21,.63,oak,'wood'),
        ...[-.45,.45].map((x) => block(x,.4,.014,.11,.78,.66,iron)),
        block(0,.59,.35,.18,.16,.07,brass),
      ];
    case 'window': return windowBlocks(state ?? 'lit');
    default: return [];
  }
}

function scaled(parts: Block[], x: number, y = x, z = x): Block[] {
  return parts.map((part) => ({
    ...part,
    at:[part.at[0]*x,part.at[1]*y,part.at[2]*z],
    size:[part.size[0]*x,part.size[1]*y,part.size[2]*z],
  }));
}

function roof(w: number, h: number, d: number, eave: number, z: number, clay: boolean): Block[] {
  const color = clay ? '#AD716A' : '#687D95', tile = clay ? 'roof-clay' : 'roof-slate';
  const half = w/2, angle = Math.atan2(h,half), span = Math.hypot(half,h);
  return [
    shaped('gable',0,eave+h/2,z,w-.35,h,d-.38,clay ? '#A0877E' : '#A29288','timber'),
    ...[-1,1].flatMap((s) => [
      shaped('box',s*half/2,eave+h/2,z,span+.21,.16,d,color,tile,-s*angle),
      shaped('box',s*half/2,eave+h/2-.05,z+d/2,span+.22,.17,.13,beam,'wood',-s*angle),
      block(s*half,eave-.085,z,.15,.17,d+.12,'#84606B','wood'),
    ]),
    block(0,eave+h+.039,z,.18,.14,d+.07,color,tile),
  ];
}

function architecture(set: 'inn'|'cottage'|'gate', state: string): Block[] {
  if (set === 'gate') return [
    ...[-1.24,1.24].flatMap((x) => [
      block(x,.41,0,.73,.83,1.09,stone,'stone-brick'),block(x,1.62,0,.59,1.7,.91,oak,'wood'),
      shaped('box',x*.75,1.89,.47,.80,.19,.13,beam,'wood',Math.sign(x)*.78),
    ]),
    block(0,2.43,0,3.34,.29,1.12,wood,'wood'),
    ...roof(3.65,.69,1.68,2.57,0,false),
  ];
  if (set === 'cottage') return [
    block(0,1.14,0,3.65,2.28,2.73,'#9B9290','stone-brick'),
    block(0,.245,0,3.76,.49,2.84,'#747F8A','stone-brick'),
    ...roof(4.19,1.23,3.23,2.27,0,true),
    block(.97,2.94,-.51,.49,1.94,.54,'#8C7477','stone-brick'),
    block(.97,3.89,-.51,.64,.15,.67,'#A08982','stone-brick'),
    block(-.75,2.72,.92,1.17,.93,1.35,'#B1A18D','timber'),
    ...move(roof(1.39,.38,1.49,3.19,0,true),[-.75,0,.95]),
    ...move(scaled(windowBlocks(state),.51,.54,.56),[-.75,2.3,1.604]),
    ...move(scaled(windowBlocks(state),.77),[-.78,.79,1.388]),
    ...move(scaled(propBlocks('wooden-door'),.69,.76,.72),[.91,.008,1.39]),
    block(.91,.065,1.67,1.27,.13,.52,stone,'stone-brick'),
  ];
  return [
    block(0,1.18,0,4.5,2.36,2.95,'#A8978D','timber'),
    block(0,.25,0,4.63,.50,3.07,'#858398','stone-brick'),
    block(0,3.17,.1,4.83,1.8,3.16,'#B7A28E','timber'),
    ...[-2.30,0,2.30].map((x) => block(x,3.18,1.712,.17,1.84,.13,beam,'wood')),
    ...[-1,1].map((s) => shaped('box',s*1.95,3.16,1.731,1.66,.145,.16,beam,'wood',s*1.16)),
    ...[2.29,4.02].map((y) => block(0,y,1.70,4.94,.19,.20,beam,'wood')),
    ...roof(5.37,1.5,3.7,4.11,.08,false),
    ...[-1.35,1.27].flatMap((x) => move(scaled(windowBlocks(state),.83,.89,.71),[x,2.45,1.779])),
    ...move(scaled(windowBlocks(state),.79),[-1.18,.79,1.49]),
    ...move(scaled(propBlocks('wooden-door'),.81,.8,.8),[.91,0,1.52]),
    block(0,.1,1.87,4.86,.2,.82,'#8D7E82','stone-brick'),
    block(0,2.39,1.81,4.98,.14,1.0,'#836777','roof-slate'),
    ...[-2.13,2.17].flatMap((x) => [block(x,1.24,2.2,.167,2.29,.167,wood,'wood'),
      block(x,.26,2.2,.25,.31,.25,stone,'stone-brick')]),
  ];
}

function fence(x: number,z: number,length: number,angle: number) {
  const n = Math.ceil(length/.7);
  return move([
    ...[.37,.72].map((y) => block(0,y,0,length,.105,.105,wood,'wood')),
    ...Array.from({length:n},(_,i) => block(i*length/n-length*.46,.48,.06,.18,.89+(i%3)*.06,.17,oak,'wood')),
  ],[x,0,z],angle);
}

function well(x: number,z: number) {
  const curve = Array.from({length:12},(_,i) => {
    const angle = i*Math.PI/6;
    const px = Math.sin(angle)*.61, pz = Math.cos(angle)*.61;
    return [
      {...block(px,.34,pz,.34,.63,.22,'#86929D','stone-brick'),yaw:angle},
      {...block(px,.69,pz,.38,.13,.26,'#AAA3A3','stone-brick'),yaw:angle},
    ];
  }).flat();
  return move([
    round(0,.09,0,1.56,.16,1.56,stone,'stone-brick'),round(0,.26,0,1.02,.04,1.02,'#243943'),
    ...curve,...[-.55,.55].map((side) => block(side,1.17,0,.128,1.91,.15,oak,'wood')),
    block(0,1.33,0,1.1,.13,.13,wood,'wood'), block(.17,.95,0,.045,.75,.042,'#BD9B79'),
    ...roof(1.85,.55,1.46,2.03,0,false),
  ],[x,0,z]);
}

function organicTree(x: number,z: number,h: number,i: number,foreground = false): Block[] {
  const s = i%2 ? -1 : 1;
  const foliage = foreground ? '#435670' : ['#638E77','#557C77','#679088'][i%3];
  const bark = foreground ? '#515273' : '#99807E';
  return move([
    ...[-.9,.83].map((dx) => shaped('rock',dx*h*.14,h*.075,.12,h*.27,h*.14,h*.19,'#5E8573','foliage')),
    plane(0,h*.37,.045,h*.68,h*.74,bark,'tree-trunk'),
    {...plane(s*.11,h*.39,-.02,h*.64,h*.78,'#675E6B','tree-trunk'),yaw:s*.86},
    plane(s*h*.19,h*.76,-.38,h*.94,h*.53,'#3F6369','tree-crown'),
    {...plane(-s*h*.24,h*.73,.14,h*.72,h*.49,foliage,'tree-crown'),roll:.16*s},
    {...plane(s*h*.16,h*.92,.21,h*.84,h*.52,foliage,'tree-crown'),roll:-.12*s},
    {...plane(-s*h*.06,h*.68,.49,h*.82,h*.42,foreground ? '#405170' : '#668F7A','tree-crown'),roll:.10*s},
  ],[x,0,z],s*.15);
}

function candle(at: Vec3, radius = 2.5) {
  return {
    blocks:move([
      round(0,.013,0,.24,.034,.19,brass),round(0,.12,0,.10,.22,.1,'#CCA57F'),
      glow(shaped('rock',0,.269,0,.068,.129,.06,'#FFE3A8')),
    ],at),
    light:{at:[at[0],at[1]+.32,at[2]] as Vec3,color:'#FFC37B',power:4.4,radius},
  };
}

function interior(parts: Block[], lights: Light[]) {
  parts.push(
    block(0,3.93,-5.13,17.75,7.86,.6,'#947470','timber'),
    ...[-1,1].flatMap((s) => [
      block(s*8.74,3.93,-2.04,.46,7.86,6.69,'#815E63','timber'),
      block(s*8.51,.58,-2.02,.23,1.16,6.82,'#604752','wood'),
      block(s*8.47,3.62,-2.02,.20,.19,6.82,beam,'wood'),
      block(s*8.47,3.13,.56,.21,6.26,.23,beam,'wood'),
    ]),
    block(0,.58,-4.74,17,1.16,.24,'#684C58','wood'),
    ...[-7,-3.5,0,3.5,7].map((x) => block(x,2.65,-4.63,.2,5.3,.28,beam,'wood')),
    ...[1.09,3.64,5.22].map((y) => block(0,y,-4.63,17,.19,.28,beam,'wood')),
    ...move(windowBlocks('misty'),[4.33,1.73,-4.53]),
    block(4.33,1.76,-4.24,1.96,.14,.36,oak,'wood'),
    floorTile(-.38,.032,.39,4.7,5.2,'#F9DDBC','rug'),
    block(-3.92,.22,-3.75,3.04,.44,1.91,stone,'stone-brick'),
    block(-3.92,1.22,-4.5,2.81,1.57,.33,'#402F42','stone-brick'),
    block(-3.92,2.01,-3.95,3.21,.28,1.28,'#A28E89','stone-brick'),
    block(-3.92,2.95,-4.26,2.45,1.63,.79,'#997D79','stone-brick'),
    block(-3.92,3.9,-4.36,1.47,.73,.68,'#997D79','stone-brick'),
    ...[-5.19,-2.65].map((x) => block(x,1.18,-3.92,.54,1.59,1.09,stone,'stone-brick')),
    ...Array.from({length:12},(_,i) => glow(shaped('rock',-4.65+i*.124,.465+(i%3)*.05,-3.59+(i%3)*.14,
      .30,.19+(i%4)*.023,.25,['#DC654A','#FFA854','#FFCC78'][i%3]))),
    ...[.3,.46,.71].map((offset,i) => glow(shaped('rock',-4.48+offset,.67+offset*.18,-3.65,.23,.55-i*.085,.23,
      ['#FFAD56','#FFD38A','#E88752'][i]))),
    block(6.25,.59,-.93,2.64,1.18,1.13,wood,'wood'),
    block(6.25,1.24,-.93,2.79,.19,1.32,oak,'wood'),
    ...[-1.9,2.2].flatMap((x) => [2,2.81].map((y) => block(x,y,-4.35,1.66,.12,.54,oak,'wood'))),
  );
  lights.push({at:[-3.92,.78,-3.21],color:'#FF9A55',power:18,radius:7.1});
  for (const x of [-1.9,2.2]) for (let i=0;i<6;i++) {
    const x0 = x-.65+i*.25, y = i%2 ? 2.88 : 2.07;
    if ((i+x)%3 < 1) {
      parts.push(block(x0,y+.16,-4.31,.143,.32,.24,['#9C604F','#627D7D','#80455F'][i%3],'wood'));
    } else {
      parts.push(round(x0,y+.13,-4.31,.159,.26,.153,['#9F6358','#7C8660','#597C7A'][i%3]),
        round(x0,y+.28,-4.31,.079,.091,.085,brass));
    }
  }
  for (const [x,y,z] of [[2.75,0,-1.73],[-4.53,0,2.25]]) {
    parts.push(...move(propBlocks('table-chair'),[x,y,z]));
    parts.push(round(x+.72,1.28,z+.16,.147,.29,.16,'#B38265'),round(x+.72,1.429,z+.16,.11,.011,.11,'#563B43'));
    const item = candle([x+.22,1.138,z-.29]);
    parts.push(...item.blocks); lights.push(item.light);
  }
  const mantel = candle([-3.28,2.16,-3.65]);
  parts.push(...mantel.blocks,...move(propBlocks('barrel'),[5.52,0,-3.29])); lights.push(mantel.light);
  for (let x=-9;x<=9;x+=1.8) for (let z=-5;z<=5;z+=3.15) {
    parts.push(floorTile(x,.007,z,1.8,3.15,'#A27864','wood'));
  }
}

export function makeScenery(kind: string, seed: number, windows = 'lit') {
  const forest = kind === 'forest', inn = kind === 'inn', ruin = kind === 'ancient-ruins';
  const parts = [block(0,-.24,-10,112,.48,81,inn ? '#7F6156' : forest ? '#456663' : ruin ? '#727B87' : '#676B70')];
  const lights: Light[] = [];
  if (inn) {
    interior(parts,lights);
    return {parts,lights};
  }
  const village = !forest && !ruin;
  if (village) {
    parts.push(...move(architecture('inn',windows),[-4.28,0,-4.16],.07),
      ...move(architecture('cottage',windows),[4.58,0,-5.07],-.14),
      ...move(architecture('gate',windows),[.52,0,-8.03]),
      ...well(3.05,-1.97),...fence(-5.72,-1.98,2.5,-.22),...fence(6.14,-1.88,2.87,.33),
      ...fence(-6.35,2.89,3.62,.66),...fence(6.7,2.57,2.87,-.7),
      plane(-6.95,2.46,1.49,3.5,5.16,'#4E5F79','fir'),
      plane(7.56,3.32,2.98,4.69,6.8,'#465570','fir'));
    if (windows === 'lit') {
      lights.push(
        {at:[-5.41,1.57,-2.1],color:'#FFD18B',power:6.4,radius:3.8},
        {at:[-3.07,3.31,-2.06],color:'#FFD18B',power:5.3,radius:3.3},
        {at:[3.77,1.57,-3.32],color:'#FFD18B',power:6.2,radius:3.7},
      );
    }
  }
  if (ruin) {
    parts.push(
      ...[-2.55,2.45].flatMap((x) => [block(x,.24,-3.62,1.37,.48,1.3,stone,'stone-brick'),
        block(x,1.83,-3.62,.87,3.01,.86,'#9695A0','stone-brick'),
        block(x,3.41,-3.62,1.23,.24,1.03,stone,'stone-brick')]),
      block(-.05,3.72,-3.62,6.21,.41,.98,stone,'stone-brick'),
    );
  }
  for (let ix=-4;ix<=4;ix++) for (let iz=-6;iz<=2;iz++) {
    const x = ix*2.8, z = iz*2.24;
    const lane = !forest && Math.abs(ix)<2;
    parts.push(floorTile(x,.008,z,2.8,2.24,lane ? '#929196' : forest ? '#567C67' : '#64756F',lane ? 'cobble' : 'foliage'));
    if (forest && ix === 0) {
      const bend = Math.sin(z*.54)*.51;
      parts.push(floorTile(bend,.016,z,3.25-noise(seed,iz,8)*.3,2.28,'#8B8B70','trail'));
    }
  }
  if (forest) {
    const trunks = [[-4.63,.7,5.45],[4.71,-.08,5.8],[-5.89,-3.6,6.15],[5.08,-4.34,5.38],
      [-2.67,-5.95,5.5],[1.21,-6.76,5.65],[-.2,-9.53,5.1],[7.39,-6.61,6.1],[-7.52,-6.53,5.6]];
    trunks.forEach(([x,z,h],i) => parts.push(...organicTree(x,z,h,i,i<2)));
    parts.push(...move([
      shaped('round',0,.29,0,.56,1.89,.54,'#8E6B67','bark',Math.PI/2),
      shaped('rock',-.14,.48,-.03,1.57,.21,.40,'#759269','foliage'),
      {...plane(.942,.267,0,.48,.46,'#C6A482','log-end'),yaw:Math.PI/2},
    ],[2.99,0,-1.17],.48));
    for (let i=0;i<10;i++) {
      const z = 2-i*.9, x = Math.sin(z*.54)*.48;
      parts.push(shaped('rock',x,.056,z,.62+noise(seed,i)*.38,.16,.51,'#899994','stone'));
    }
  }
  for (let i=0;i<4;i++) {
    const x = i*9.2-13.8, y = (i%2)*1.05+3.12;
    parts.push({...plane(x,y,-20-i%2*2,14.3,9.3,'#354963','ridge'),unlit:true});
  }
  for (let i=0;i<16;i++) {
    const x = i*1.91-14.1, z = -10.7-noise(seed,i,1)*4, h = 3.6+noise(seed,i,2)*3;
    parts.push(plane(x,h*.50,z,h*.69,h,'#496779','fir'));
  }
  for (let i=0;i<42;i++) {
    const x = (noise(seed,i,3)-.5)*19, z = noise(seed,i,4)*9-5.1;
    if (Math.abs(x) < (forest ? 1.7 : 3.0)) continue;
    const h = .19+noise(seed,i,5)*.43;
    parts.push(i%3 ? plane(x,h*.48,z,h*1.09,h,i%2 ? '#82A175' : '#648E76','fern')
      : shaped('rock',x,h*.21,z,h*1.22,h*.49,h*.87,'#78928A','stone'));
  }
  parts.push(...move(propBlocks('foliage-rock'),[-3.83,0,2.54]),...move(propBlocks('foliage-rock'),[4.32,0,2.01]));
  return {parts,lights};
}
