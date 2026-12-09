import { noise, type Surface } from './blocks.ts';
import { pixelBrush, raster } from './sprites.ts';
import type { Pixel } from './arm.ts';

const gray = (value: number) => 'rgb('+[value,value,value].join(',')+')';
const colors = (value: number, variation: number) => gray(Math.round(value+variation));

function crownBlob(cx: number, cy: number, rx: number, ry: number, seed: number): Pixel[] {
  return Array.from({length:22},(_,i) => {
    const a = Math.PI*2*i/22, r = .83+noise(seed,i)*.32;
    return [cx+Math.cos(a)*rx*r,cy+Math.sin(a)*ry*r];
  });
}

export function makeGrain(kind: Surface, size: number) {
  const { canvas,ctx } = raster(size,size);
  const { rect,poly } = pixelBrush(ctx,size/64,size/64);
  const tone = (x: number,y: number,channel = 0) => noise(1327,y*109+x,channel);
  const flecks = (count: number, tonal: number, variation: number, width = 2) => {
    for (let i=0; i<count; i++) {
      rect(Math.floor(tone(i,1)*64),Math.floor(tone(i,2)*64),1+Math.floor(tone(i,3)*width),1,
        colors(tonal,tone(i,4)*variation));
    }
  };
  switch (kind) {
    case 'roof-slate':
    case 'roof-clay': {
      rect(0,0,64,64,gray(91));
      for (let y=-8; y<64; y+=8) for (let x=-8+(y%16 ? 4 : 0); x<64; x+=8) {
        poly([[x,y],[x+7,y],[x+8,y+5],[x+6,y+7],[x+1,y+7],[x,y+5]],colors(153,tone(x,y)*49));
        rect(x+1,y+1,5,1,gray(211));
        rect(x+2,y+6,4,1,gray(122));
        if (kind === 'roof-clay') rect(x+2,y+2,2,4,gray(216));
      }
      break;
    }
    case 'wood':
    case 'bark': {
      rect(0,0,64,64,gray(111));
      for (let x=0; x<64; x+=8) {
        rect(x+1,0,7,64,colors(kind === 'bark' ? 132 : 168,tone(x,5)*41));
        rect(x+1,0,1,64,gray(204));
        for (let i=0; i<12; i++) {
          const dx = Math.floor(tone(x,i,2)*5)+2, y = Math.floor(tone(x,i,3)*62);
          rect(x+dx,y,1,3+tone(x,i,1)*15,colors(124,tone(x,i,4)*72));
        }
      }
      break;
    }
    case 'trail': {
      const left: Pixel[] = [], right: Pixel[] = [];
      for (let i=0;i<=16;i++) {
        const y = i*4, wave = Math.sin(y/64*Math.PI*2)*3;
        left.push([4+wave+tone(i%16,28)*4,y]);
        right.unshift([60+wave-tone(i%16,43)*4,y]);
      }
      poly([...left,...right],gray(169));
      for (let i=0;i<280;i++) {
        const x = 6+tone(i,1)*51, y = tone(i,2)*64;
        rect(x,y,1+tone(i,3)*4,1,colors(112,tone(i,4)*91));
      }
      break;
    }
    case 'ridge': {
      const ridge: Pixel[] = [[0,44],[5,39],[11,37],[15,29],[21,30],[25,20],[29,18],[33,24],[35,32],
        [39,35],[45,28],[50,26],[55,33],[59,37],[64,42],[64,64],[0,64]];
      poly(ridge,gray(223));
      poly([[15,30],[19,30],[25,20],[29,18],[33,24],[36,34],[29,28],[28,35],[24,29],[21,34]],gray(248));
      poly([[44,29],[50,26],[54,32],[55,36],[48,32],[45,36],[39,37]],gray(235));
      break;
    }
    case 'timber': {
      rect(0,0,64,64,gray(219));
      flecks(195,184,40,3);
      for (let x=0; x<64; x+=32) {
        rect(x,0,3,64,gray(138));
        rect(x+3,0,1,64,gray(232));
      }
      rect(0,31,64,3,gray(147));
      rect(0,34,64,1,gray(236));
      break;
    }
    case 'cobble':
    case 'stone-brick': {
      const cobble = kind === 'cobble';
      rect(0,0,64,64,gray(cobble ? 88 : 115));
      const span = cobble ? 11 : 16;
      for (let y=-8; y<64; y+=8) for (let x=-span+(y%16 ? Math.floor(span/2) : 0); x<64; x+=span) {
        const j = tone(x,y,4), end = x+span-1;
        const stone = colors(cobble ? 131 : 157,tone(x,y)*65);
        poly([[x+1,y+1],[end-2,y+1],[end,y+3],[end,y+6],[end-2,y+7],[x+2,y+7],[x,y+5],[x,y+3]],stone);
        rect(x+2,y+1,span-5,1,colors(187,j*38));
        rect(x+2,y+6,span-5,1,colors(103,j*31));
        if (j < .35) rect(x+1,y+4,2+Math.floor(j*13),2,cobble ? '#718977' : '#85937F');
      }
      break;
    }
    case 'foliage':
      rect(0,0,64,64,gray(123));
      for (let i=0; i<130; i++) {
        const x = tone(i,5)*64, y = tone(i,6)*64;
        poly([[x-3,y],[x,y-2],[x+3,y-1],[x+2,y+1],[x-1,y+2]],colors(144,tone(i,7)*89));
      }
      flecks(130,88,86);
      break;
    case 'tree-crown': {
      const clusters = [[31,20,17,15],[17,30,14,13],[44,28,15,16],[29,36,19,16],[48,40,13,10],
        [21,46,13,10],[37,47,15,11],[12,38,10,8],[39,13,9,10]] as const;
      clusters.forEach(([x,y,w,h],i) => poly(crownBlob(x,y,w,h,25+i),gray(73+i%3*9)));
      clusters.forEach(([x,y,w,h],i) => {
        poly(crownBlob(x-1,y-1,w-2,h-2,25+i),colors(116,tone(i,9)*58));
        poly(crownBlob(x-2,y-4,w*.78,h*.61,45+i),colors(153,tone(i,8)*59));
        for (let j=0;j<12;j++) {
          const dx = (tone(i,j,11)-.5)*w*1.23, dy = (tone(i,j,12)-.5)*h*.94;
          rect(x+dx,y-3+dy,2+tone(i,j,13)*3,1+tone(i,j,14)*1.8,colors(148,tone(i,j,15)*72));
        }
      });
      break;
    }
    case 'tree-trunk':
      poly([[4,62],[14,58],[21,45],[25,32],[24,25],[16,21],[10,11],[4,8],[4,5],[14,7],[22,16],[27,17],
        [29,7],[37,1],[43,2],[35,10],[34,24],[36,32],[43,22],[53,20],[61,12],[63,14],[57,24],[47,28],
        [40,42],[40,53],[45,58],[59,62],[51,64],[35,61],[29,64],[20,61],[13,64]],gray(88));
      poly([[14,60],[24,48],[28,34],[27,23],[17,19],[12,10],[22,18],[30,21],[32,7],[37,3],[34,12],[31,28],
        [33,45],[30,57],[25,62]],gray(166));
      poly([[33,57],[37,49],[35,38],[44,24],[55,22],[59,17],[55,25],[46,28],[39,41],[39,52],[45,58],
        [53,62],[39,59],[32,62]],gray(123));
      poly([[24,58],[27,47],[28,38],[30,37],[31,46],[29,55],[33,59],[27,60],[21,62],[16,61]],'#879F78');
      rect(29,32,2,7,gray(185));
      rect(26,48,2,4,'#A2B183');
      break;
    case 'fir': {
      const needles: Pixel[] = [[32,1],[36,8],[34,8],[42,19],[36,18],[47,29],[42,28],[54,39],[47,38],
        [60,49],[51,48],[63,57],[37,54],[37,63],[28,63],[28,55],[2,58],[12,48],[5,49],[18,36],
        [10,39],[24,26],[17,27],[27,15],[23,16]];
      poly(needles,gray(97));
      poly([[31,5],[30,20],[26,29],[31,27],[24,39],[29,37],[22,49],[27,47],[17,54],[6,55],
        [15,47],[10,47],[22,34],[17,34],[27,23],[22,24]],gray(170));
      poly([[34,14],[39,24],[36,24],[48,37],[42,36],[55,47],[46,45],[57,54],[39,49],[37,42],[38,40],
        [34,34],[35,32],[32,25]],gray(133));
      break;
    }
    case 'fern':
      for (let i=0; i<7; i++) {
        const x = 4+i*9, y = 8+Math.abs(3-i)*9;
        poly([[31,63],[x+3,y+12],[x,y],[x+7,y+4],[x+11,y+11],[x+7,y+10],[x+15,y+26],[x+12,y+24],[35,63]],
          colors(150,tone(i,7)*75));
        for (let j=0;j<4;j++) {
          const t = j*.13+.18, px = x+(32-x)*t, py = y+(62-y)*t;
          rect(px-4,py,9-j,2,colors(158,tone(i,j)*79));
        }
      }
      break;
    case 'rug':
      rect(0,0,64,64,'#A36068');
      for (const m of [0,56]) {
        rect(m,0,8,64,'#593E62');
        rect(m+2,0,1,64,'#E5B783');
        rect(m+5,0,1,64,'#C28D77');
      }
      for (let y=-8;y<64;y+=16) for (let x=14;x<54;x+=12) {
        poly([[x,y-3],[x+5,y+4],[x,y+11],[x-5,y+4]],'#D3A483');
        poly([[x,y],[x+2,y+4],[x,y+8],[x-2,y+4]],'#674961');
      }
      for (let y=0;y<64;y+=3) rect(1,y,62,1,'#44294035');
      break;
    case 'warning':
      rect(0,0,64,64,'#AE7C60');
      for (let y=0;y<64;y+=8) {
        rect(0,y,64,1,'#613E45');
        rect(0,y+1,64,1,'#CA9268');
      }
      rect(2,3,60,58,'#80534B');
      rect(4,5,56,54,'#BC9269');
      flecks(96,140,43,4);
      poly([[15,9],[31,9],[40,18],[42,35],[34,50],[19,51],[10,42],[8,25]],'#744355');
      poly([[16,12],[30,12],[37,20],[39,33],[32,47],[20,48],[13,40],[11,26]],'#CCAA7D');
      poly([[22,19],[26,19],[26,23],[31,27],[29,39],[18,39],[16,27],[22,23]],'#4C3841');
      rect(21,28,6,8,'#F6CA81');
      rect(18,40,12,2,'#63434A');
      poly([[11,17],[14,15],[36,42],[33,46]],'#8E4350');
      for (let y=19;y<48;y+=8) {
        rect(45,y,10-(y%3),2,'#684649');
        rect(45,y+2,9-(y%3),1,'#E2B682');
      }
      break;
    case 'parchment':
    case 'ledger-page':
    case 'route-map':
      rect(0,0,64,64,'#A0725A');
      rect(2,2,60,60,'#E3BF8C');
      rect(5,4,26,55,'#F4DCAB');
      rect(33,4,26,55,'#F7DFB1');
      rect(30,4,3,55,'#B28766');
      if (kind === 'route-map') {
        poly([[7,47],[12,41],[13,34],[21,30],[21,22],[26,15],[25,11],[28,11],[28,16],
          [24,23],[24,31],[16,36],[15,43],[9,50]],'#6D6550');
        for (const [x,y] of [[10,43],[17,31],[23,12]]) {
          rect(x-4,y-4,9,8,'#AF6D50');
          rect(x-2,y-3,5,2,'#592F32');
          rect(x,y-1,1,4,'#592F32');
        }
        rect(35,9,16,2,'#846B54');
        rect(35,13,10,1,'#846B54');
        break;
      }
      for (let i=0;i<7;i++) {
        rect(7,12+i*5,13+tone(i,8)*7,1,'#AD8467');
        if (i<3) rect(38,45+i*4,11+tone(i,7)*4,1,'#AE8669');
      }
      if (kind === 'ledger-page') {
        poly([[39,17],[49,14],[54,20],[53,34],[47,40],[39,36],[36,26]],'#783D42');
        poly([[40,18],[49,16],[52,21],[51,32],[46,36],[40,33],[38,25]],'#A6574D');
        poly([[47,18],[46,24],[48,27],[45,33],[46,37],[39,34],[37,26],[39,20]],'#CA7961');
        rect(39,21,7,3,'#673639');
        rect(43,24,3,9,'#673639');
        rect(39,21,7,1,'#F0A285');
        rect(8,44,18,2,'#704148');
        rect(18,47,9,2,'#704148');
        rect(24,46,2,1,'#F5D4A3');
        break;
      }
      poly([[44,14],[49,14],[49,18],[54,24],[52,38],[41,38],[38,24],[44,18]],'#71463F');
      poly([[45,19],[48,19],[52,25],[50,35],[43,35],[41,25]],'#E2B67E');
      rect(46,26,2,8,'#8A5A43');
      rect(43,39,9,2,'#967054');
      break;
    case 'glass':
      rect(0,0,64,64,'#9BABC4');
      poly([[0,42],[10,30],[21,36],[35,22],[47,31],[55,25],[64,38],[64,64],[0,64]],'#687C9D');
      poly([[0,50],[12,42],[24,49],[41,39],[58,46],[64,43],[64,64],[0,64]],'#4B617F');
      rect(7,4,2,45,'#C2C6D0');
      break;
    case 'log-end':
      rect(0,0,64,64,gray(86));
      for (let i=0;i<8;i++) poly(crownBlob(32,31,28-i*3.1,28-i*3.1,82),gray(i%2 ? 133 : 191));
      break;
    case 'compass-face':
    case 'north-compass-face':
      poly([[19,2],[45,2],[56,10],[62,22],[62,42],[54,54],[43,62],[21,62],[9,54],
        [2,41],[2,22],[9,10]],'#4D342A');
      poly([[20,4],[44,4],[55,12],[60,22],[60,40],[53,51],[42,59],[22,59],[11,51],
        [4,40],[4,22],[11,12]],'#C99742');
      poly([[20,6],[44,6],[51,11],[23,9],[12,19],[8,28],[7,22],[13,13]],'#F6D78E');
      poly([[56,21],[58,27],[58,39],[51,50],[41,57],[23,57],[13,51],[10,46],[25,52],[44,51]],'#946133');
      poly([[22,12],[42,12],[51,19],[55,28],[55,38],[48,47],[40,52],[24,52],[15,47],
        [9,37],[9,27],[15,18]],'#6A482C');
      poly([[23,14],[41,14],[49,20],[52,28],[52,37],[46,45],[39,49],[25,49],[17,44],
        [12,36],[12,28],[17,21]],'#AF793D');
      for (const [x,y] of [[31,16],[31,45],[14,31],[47,31],[20,21],[43,21],[20,41],[43,41]]) {
        rect(x,y,2,2,'#E5BA69');
      }
      poly([[21,23],[45,23],[45,30],[36,30],[36,43],[29,43],[29,30],[21,30]],'#5B3B2A');
      poly([[20,21],[44,21],[44,27],[34,27],[34,41],[28,41],[28,27],[20,27]],'#F3CD7A');
      rect(20,21,24,2,'#FFF0B0');
      rect(28,27,2,13,'#FFE098');
      if (kind === 'north-compass-face') {
        poly([[31,5],[23,18],[28,16],[31,20],[34,16],[39,18]],'#602F2B');
        poly([[31,7],[25,15],[31,12],[37,15]],'#F9D883');
        rect(40,10,2,9,'#522F27');
        rect(46,10,2,9,'#522F27');
        poly([[42,10],[47,15],[47,19],[42,13]],'#522F27');
      }
      break;
    case 'key-face':
      poly([[10,11],[30,11],[37,20],[37,28],[59,28],[59,45],[51,45],[51,37],[46,37],[46,42],
        [39,42],[39,36],[35,36],[29,46],[10,46],[4,38],[4,21]],'#8C603D');
      poly([[11,13],[29,13],[34,20],[34,30],[57,30],[57,42],[53,42],[53,35],[44,35],[44,40],[41,40],
        [41,34],[33,34],[28,43],[12,43],[7,37],[7,22]],'#E8BB64');
      ctx.globalCompositeOperation = 'destination-out';
      poly([[14,20],[25,20],[29,25],[29,33],[25,36],[15,36],[12,32],[12,25]],'#ffffff');
      ctx.globalCompositeOperation = 'source-over';
      rect(13,14,14,2,'#FFF0A2');
      rect(17,11,2,8,'#FFF8CC');
      rect(14,13,8,2,'#FFF8CC');
      rect(34,30,18,2,'#FFF0A2');
      break;
    default:
      rect(0,0,64,64,gray(kind === 'ground' ? 168 : 177));
      flecks(380,117,101,5);
  }
  return canvas;
}
