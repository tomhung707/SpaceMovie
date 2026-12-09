import { block, move, noise, type Block } from './blocks.ts';
import type { Vec3 } from './scene-types.ts';

const timber = '#574354';
const wood = '#754E43';
const oak = '#AB7351';
const stone = '#686D72';
const iron = '#383747';
const brass = '#DAAA65';

export function propBlocks(kind: string, doorAngle = 0): Block[] {
  switch (kind) {
    case 'lantern':
      return [
        block(0,.08,0,.47,.14,.39,iron), block(0,.2,0,.36,.12,.31,brass),
        { ...block(0,.39,0,.3,.31,.24,'#FFBE61'), glow: true },
        ...[-.18,.18].flatMap((x) => [-.15,.15].map((z) => block(x,.42,z,.046,.39,.043,iron))),
        block(0,.61,0,.43,.13,.36,iron), block(0,.72,0,.22,.08,.22,brass),
        block(0,.78,0,.11,.07,.08,iron),
      ];
    case 'table-chair':
      return [
        block(.43,1.07,0,1.58,.14,1.05,oak,'wood'),
        ...[-.22,1.08].flatMap((x) => [-.38,.38].map((z) => block(x,.5,z,.11,1,.11,wood,'wood'))),
        block(-.97,.46,.33,.55,.11,.48,oak,'wood'), block(-.97,.85,.12,.54,.48,.08,wood,'wood'),
        ...[-1.17,-.77].flatMap((x) => [.15,.51].map((z) => block(x,.23,z,.07,.46,.07,wood))),
      ];
    case 'wooden-door': {
      const panel = [
        block(.64,1.26,0,1.28,2.5,.12,wood,'wood'),
        ...[.13,.39,.65,.91,1.17].map((x) => block(x,1.26,.067,.19,2.27,.045,oak,'wood')),
        block(.65,.46,.098,1.22,.13,.044,timber), block(.65,2.05,.098,1.22,.13,.044,timber),
        block(1.14,1.31,.153,.13,.13,.11,brass),
      ];
      return [
        block(-.74,1.38,-.07,.18,2.76,.32,timber,'wood'), block(.74,1.38,-.07,.18,2.76,.32,timber,'wood'),
        block(0,2.64,-.07,1.66,.24,.32,oak,'wood'), block(0,.016,-.04,1.49,.032,.44,stone),
        ...move(panel,[-.65,0,0],doorAngle),
      ];
    }
    case 'barrel':
      return [
        block(0,.55,0,.69,1.02,.7,wood,'wood'), block(0,.55,0,.87,.71,.59,oak,'wood'),
        block(0,1.05,0,.66,.075,.65,oak,'wood'),
        ...[.27,.8].map((y) => block(0,y,0,.89,.085,.72,iron)),
      ];
    case 'book':
      return [
        block(0,.068,0,.46,.095,.33,'#E4C791'), block(0,.019,0,.49,.038,.36,'#903F52'),
        block(0,.128,0,.49,.042,.36,'#A95559'), block(-.22,.072,0,.04,.12,.36,'#743147'),
        block(.09,.155,0,.09,.011,.23,brass),
      ];
    case 'key':
      return [
        block(.04,.062,0,.27,.074,.058,brass), block(.15,.06,.047,.055,.07,.15,brass),
        block(-.12,.06,0,.09,.075,.17,brass), block(-.168,.06,0,.04,.075,.095,oak),
      ];
    case 'signpost':
      return [
        block(0,.86,0,.17,1.72,.18,wood,'wood'), block(.11,1.63,0,1.25,.37,.19,oak,'wood'),
        block(.25,1.62,.102,.61,.046,.022,'#E9CB96'), block(.44,1.7,.102,.12,.044,.022,'#E9CB96'),
        block(.44,1.54,.102,.12,.044,.022,'#E9CB96'),
      ];
    case 'foliage-rock':
      return [
        block(-.2,.24,.02,.89,.48,.73,stone,'stone'), block(-.26,.5,0,.58,.26,.5,'#78867B','stone'),
        block(.38,.22,.14,.54,.44,.43,'#43644D'), block(.49,.49,.1,.31,.27,.34,'#698258'),
      ];
    case 'chest':
      return [
        block(0,.29,0,1.3,.57,.63,wood,'wood'), block(0,.64,.01,1.31,.21,.63,oak,'wood'),
        ...[-.45,.45].map((x) => block(x,.4,.014,.11,.78,.66,iron)),
        block(0,.59,.35,.18,.16,.07,brass),
      ];
    case 'window':
      return [
        { ...block(0,.81,0,1.45,1.26,.12,'#F2B46B'), glow: true },
        ...[-.72,0,.72].map((x) => block(x,.82,.075,.12,1.39,.11,timber,'wood')),
        ...[.16,.83,1.45].map((y) => block(0,y,.081,1.61,.14,.15,timber,'wood')),
        block(0,.125,.13,1.65,.12,.22,oak),
      ];
    default: return [];
  }
}

function cabin(x: number, z: number, red: boolean): Block[] {
  const walls = red ? '#9D665B' : '#9F866B';
  const roof = red ? '#654553' : '#495462';
  const parts = [
    block(0,1.35,0,3.92,2.7,2.83,walls,'wood'),
    block(0,.22,0,4.04,.44,2.97,'#756970','stone'),
    ...[-1.85,1.85].map((side) => block(side,1.47,1.45,.19,2.55,.16,timber,'wood')),
    block(0,2.56,1.47,3.91,.19,.14,timber),
    block(.99,3.62,-.32,.52,1.31,.48,'#77727A','stone'),
    ...move(propBlocks('window'),[-.99,.93,1.44]),
    ...move(propBlocks('wooden-door'),[.9,.01,1.47]).map((b) => ({
      ...b, at: [b.at[0],b.at[1]*.8,b.at[2]] as Vec3, size: [b.size[0],b.size[1]*.8,b.size[2]] as Vec3,
    })),
  ];
  for (let i = 0; i < 9; i++) {
    parts.push(block(0,2.7+i*.165,0,4.42-i*.04,.17,3.65-i*.42,i%2 ? roof : red ? '#795061' : '#566574','wood'));
  }
  return move(parts,[x,0,z]);
}

function pine(x: number, z: number, size: number, tone: number): Block[] {
  const hues = ['#274745','#36574F','#405F54','#54735F'];
  const parts = [block(0,size*.23,0,.13*size,size*.46,.14*size,'#55464B','wood')];
  for (let i=0; i<5; i++) {
    const radius = size*(.54-i*.095);
    const y = size*(.38+i*.134);
    parts.push(block(0,y,0,radius,size*.15,radius*.86,hues[(tone+Math.floor(i/2))%hues.length],'stone'));
  }
  return move(parts,[x,0,z]);
}

function ruins(x: number, z: number, height: number): Block[] {
  const parts = [block(0,.15,0,1.15,.3,1.04,'#656674','stone')];
  for (let i=0; i<height; i++) {
    parts.push(block(i%2 ? .045 : 0,.5+i*.37,0,.74,.35,.71,i%2 ? '#8B8990' : '#777C84','stone'));
  }
  return move(parts,[x,0,z]);
}

export function makeScenery(kind: string, seed: number): Block[] {
  const forest = kind === 'forest';
  const inn = kind === 'inn';
  const ruin = kind === 'ancient-ruins';
  const floor = inn ? '#735444' : forest ? '#465746' : ruin ? '#6F6671' : '#876955';
  const parts = [
    block(0,-.32,-8,62,.64,40,floor,inn ? 'wood' : ruin ? 'stone' : 'ground'),
  ];
  if (inn) {
    parts.push(
      block(0,2.6,-5.1,17,5.2,.6,'#875C4E','wood'),
      block(0,.53,-4.74,17,1.06,.2,'#5D4550','wood'),
      ...[-6.6,-3.3,0,3.3,6.6].map((x) => block(x,2.6,-4.61,.2,5.2,.26,timber,'wood')),
      block(0,3.72,-4.58,17,.19,.25,timber,'wood'),
      ...move(propBlocks('window'),[-2.5,1.84,-4.69]),
      ...move(propBlocks('window'),[4.8,1.84,-4.69]),
      ...move(propBlocks('barrel'),[-3.5,0,-3.8]),
      ...move(propBlocks('chest'),[4.6,0,-3.75]),
      ...move(propBlocks('table-chair'),[3.65,0,-1.95]),
    );
    for (let i = 0; i < 20; i++) {
      parts.push(block(i*.83-8.3,.008,-.4,.025,.015,9.55,'#4C3839'));
    }
    return parts;
  }

  if (!forest && !ruin) parts.push(...cabin(-3.65,-3.85,false),...cabin(3.45,-4.75,true),...cabin(7.2,-8.3,false));
  if (ruin) {
    parts.push(...ruins(-2.5,-3.3,8),...ruins(2.1,-3.3,8),...ruins(4.4,-4.8,4),...ruins(-5,-5,5));
    for (let i = 0; i < 7; i++) parts.push(block(-2.5+i*.77,3.59,-3.3,.74,.42,.78,'#85858C','stone'));
    parts.push(block(-.2,3.94,-3.3,5.77,.3,.9,'#777783','stone'));
  }
  const path = forest ? '#747557' : ruin ? '#85808B' : '#AC8C6E';
  for (let i = 0; i < 10; i++) {
    const z = 3.8-i*1.28;
    parts.push(block(Math.sin(i*.44)*1.1,.015,z,forest ? 4.6 : 5.1,.028,1.29,path,ruin ? 'stone' : 'ground'));
  }
  const trees = forest
    ? [[-4,-.9,5.3], [3.95,-2.6,5.8], [-6,-4,6.7], [.35,-5.8,5.9], [6.7,-5.5,5], [-2.4,-7.1,5.7], [2.4,-8,6.2],
      [-8,-2.2,5.4],[-10.15,-5.4,7.1],[8.5,-4.8,5.3],[6.75,3.4,6.1]]
    : [[-6.5,-4.6,4.6], [6.6,-2.3,4.5], [-3.9,-8.5,5.5], [1,-10,5.1]];
  for (const [x,z,height] of trees) parts.push(...pine(x,z,height,noise(seed,x*129)>.5 ? 0 : 1));
  for (let i = 0; i < 15; i++) {
    const x = i*2.35-16.45;
    parts.push(...pine(x,-11-noise(seed,i,1)*3,4+noise(seed,i,2)*3,0));
  }
  for (let i = 0; i < 52; i++) {
    const x = (noise(seed,i,3)-.5)*26;
    const z = -9+noise(seed,i,4)*13;
    const height = .06+noise(seed,i,5)*.28;
    if (Math.abs(x) < 2.1 && z > -3) {
      parts.push(block(x,.031,z,.12+height,.02,.07+height,'#8D7663'));
    } else {
      parts.push(block(x,height/2,z,.19+height,height,.14+height,i%3 ? '#5C7055' : '#89906F','stone'));
    }
  }
  parts.push(...move(propBlocks('foliage-rock'),[-3.7,0,2.8]),...move(propBlocks('foliage-rock'),[4.3,0,3.4]));
  return parts;
}
