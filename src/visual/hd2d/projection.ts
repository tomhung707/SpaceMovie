import * as THREE from 'three';
import type { Actor, Camera, StageFrame, Vec3 } from './scene-types.ts';

export function makeCamera(view: Camera) {
  const { eye, target, fov, aspect, orthographic, size } = view;
  const camera = orthographic
    ? new THREE.OrthographicCamera(-size*aspect,size*aspect,size,-size,.1,90)
    : new THREE.PerspectiveCamera(fov,aspect,.1,90);
  camera.position.set(...eye);
  camera.lookAt(...target);
  camera.updateMatrixWorld();
  return camera;
}

export function billboardYaw(camera: Camera) {
  return Math.atan2(camera.eye[0]-camera.target[0],camera.eye[2]-camera.target[2]);
}

export function spriteLayout(actor: Actor) {
  const spec = actor.asset.spriteSpec;
  const scale = spec?.scale ?? 1;
  return {
    width:(spec?.bounds.width ?? 1.5)*scale, height:(spec?.bounds.height ?? 2)*scale,
    frameWidth:spec?.frameWidth ?? 24, frameHeight:spec?.frameHeight ?? 32,
    at: [
      actor.at[0]+(spec?.anchor.x ?? 0), actor.at[1]+(spec?.anchor.y ?? 0),
      actor.at[2]+(spec?.anchor.z ?? 0),
    ] as Vec3,
  };
}

export function project(view: Camera, width: number, height: number) {
  const camera = makeCamera(view);
  const matrix = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const point = new THREE.Vector3();
  return ([x,y,z]: Vec3) => {
    point.set(x,y,z).applyMatrix4(matrix);
    return [(point.x+1)*width/2,(1-point.y)*height/2,point.z] as Vec3;
  };
}

export function atmosphereCss(frame: StageFrame, width: number, height: number) {
  const point = project(frame.camera,width,height);
  return frame.lights.flatMap(({ at,color,power }) => {
    const [x,y,depth] = point(at);
    return depth > 1 || depth < -1 ? [] : [{ x,y,color,power }];
  });
}
