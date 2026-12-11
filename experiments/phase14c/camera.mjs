import { add, interpolateTrack, mix, orbitPose, pose, smooth, sub, surfacePose } from '../phase14b/world-camera.mjs';

export const cameras={
  hold: 'Read values in a locked spatial composition.',
  path: 'Logarithmic keyframes interpolate real camera vectors.',
  dolly: 'Change observer range on the same subject.',
  orbit: 'Change azimuth and elevation around a world anchor.',
  tracking: 'Keep the camera offset relative to a moving entity.',
  'fly-through': 'Advance a moving observer through staggered depth.',
  'surface-descent': 'Lower altitude in a local spherical observation basis.',
  macro: 'Change observer range far enough to reveal asset LOD.',
  perspective: 'Change focal length and observer range together.',
  'foreground-occlusion': 'Cross a near entity before revealing a farther anchor.',
  'semantic-scale': 'Rebind a logarithmic camera move to a named visual anchor.',
  roll: 'Change orientation around the viewing axis.',
  'focus-transfer': 'Shift the center of attention between two projected points.',
};

export function cameraAt(rig,p,anchor){
  const {mode='hold',offset=[0,0,8],focal=482}=rig;
  const target=rig.target?anchor(rig.target):rig.look??[0,0,0];
  const u=smooth(p);
  if(mode==='surface-descent'){
    const c=surfacePose({latitude:mix(rig.latitude??12,rig.endLatitude??18,u),longitude:mix(rig.longitude??32,rig.endLongitude??40,u),
      height:Math.exp(mix(Math.log(rig.from??1.3),Math.log(rig.to??.12),u)),radius:rig.radius??1,
      pitch:rig.pitch??-7,azimuth:rig.azimuth??42,focal});
    return pose(add(c.pos,target),add(c.target,target),focal,0,c.up);
  }
  if(mode==='orbit')return orbitPose({target,latitude:mix(rig.latitude??28,rig.endLatitude??38,u),
    longitude:mix(rig.longitude??-25,rig.endLongitude??25,p),distance:rig.distance??8,focal});
  const roll=mode==='roll'?mix(rig.roll??-9,rig.endRoll??9,u):rig.roll??0;
  if(mode==='focus-transfer'){
    const next=anchor(rig.endTarget);
    return pose(add(target,offset),target.map((x,i)=>mix(x,next[i],u)),focal,roll);
  }
  if(rig.keys){
    const keys=rig.keys.map(k=>({...k,target:add(target,k.look??[0,0,0]),position:add(target,k.position)}));
    return interpolateTrack(keys,p);
  }
  if(['dolly','macro','perspective','semantic-scale'].includes(mode)){
    const factor=Math.exp(mix(Math.log(rig.from??1.25),Math.log(rig.to??.80),u));
    return pose(add(target,offset.map(v=>v*factor)),target,mode==='perspective'?mix(focal*.77,focal*1.2,u):focal,roll);
  }
  if(['fly-through','foreground-occlusion'].includes(mode)){
    const end=rig.endOffset??[-1,.4,5.8];
    return pose(add(target,offset.map((v,i)=>mix(v,end[i],u))),target,focal,roll);
  }
  return pose(add(target,offset),target,focal,roll);
}

export const approachVector=(light,subject)=>sub(subject,light);
