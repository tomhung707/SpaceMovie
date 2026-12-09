import * as THREE from 'three';
import { add, pitchPoint, rotate, type Block } from './blocks.ts';
import type { Vec3 } from './scene-types.ts';

type Uv = [number,number];
type Face = { vertices: Vec3[]; uv: Uv[] };
const quadUv: Uv[] = [[0,0],[1,0],[1,1],[0,1]];
const face = (vertices: Vec3[], uv = quadUv): Face => ({vertices,uv});
const box = [
  face([[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]]),
  face([[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]]),
  face([[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]]),
  face([[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]]),
  face([[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]]),
  face([[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]]),
];
const gable = [
  face([[-.5,-.5,.5],[.5,-.5,.5],[0,.5,.5]],[[0,0],[1,0],[.5,1]]),
  face([[.5,-.5,-.5],[-.5,-.5,-.5],[0,.5,-.5]],[[0,0],[1,0],[.5,1]]),
  face([[-.5,-.5,-.5],[-.5,-.5,.5],[0,.5,.5],[0,.5,-.5]]),
  face([[.5,-.5,.5],[.5,-.5,-.5],[0,.5,-.5],[0,.5,.5]]),
  box[5],
];

function faceted(rock: boolean) {
  const sides = rock ? 7 : 12;
  const ring = (y: number,radius: number): Vec3[] => Array.from({length:sides},(_,i) => {
    const angle = i*Math.PI*2/sides;
    const r = radius*(rock ? 1-(i*31%7)*.039 : 1);
    return [Math.cos(angle)*r,y,Math.sin(angle)*r];
  });
  const rings = rock ? [ring(-.5,.36),ring(-.16,.56),ring(.45,.32)] : [ring(-.5,.5),ring(.5,.5)];
  const top = rings[rings.length-1];
  return [
    ...rings.slice(1).flatMap((upper,row) => upper.map((v,i) => {
      const j = (i+1)%sides;
      return face([rings[row][j],rings[row][i],v,upper[j]]);
    })),
    face([...top].reverse(),[...top].reverse().map(([x,,z]) => [x+.5,z+.5])),
  ];
}

export const shapeFaces = {
  box, gable,
  plane:[face([[-.5,-.5,0],[.5,-.5,0],[.5,.5,0],[-.5,.5,0]])],
  tile:[face([[-.5,0,.5],[.5,0,.5],[.5,0,-.5],[-.5,0,-.5]],[[0,0],[1,0],[1,1],[0,1]])],
  rock:faceted(true), round:faceted(false),
};

export function blockVertex(item: Block, [x,y,z]: Vec3): Vec3 {
  const sin = Math.sin(item.roll ?? 0), cos = Math.cos(item.roll ?? 0);
  const px = x*item.size[0], py = y*item.size[1];
  const point: Vec3 = [px*cos-py*sin,px*sin+py*cos,z*item.size[2]];
  return add(item.at,rotate(item.pitch ? pitchPoint(point,item.pitch) : point,item.yaw ?? 0));
}

export function blockGeometry(shape: keyof typeof shapeFaces) {
  const positions: number[] = [], uvs: number[] = [];
  for (const {vertices,uv} of shapeFaces[shape]) for (let i=1;i<vertices.length-1;i++) {
    for (const j of [0,i,i+1]) {
      positions.push(...vertices[j]);
      uvs.push(...uv[j]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.computeVertexNormals();
  return geometry;
}
