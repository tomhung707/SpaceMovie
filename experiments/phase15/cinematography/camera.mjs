import { add, clamp, deg, len, logMix, mix, mixV, pose, smooth, sphere, sub } from '../../phase14b/world-camera.mjs';

const TAU = Math.PI * 2;
const ease = {
  glide: smooth,
  quint: u => u*u*u*(10+u*(-15+6*u)),
  lingering: u => smooth(u*u),
  impact: u => smooth(clamp((u-.14)/.64)),
  snap: u => smooth(clamp((u-.36)/.26)),
  coast: u => smooth(1-(1-u)**2)
};
const definitions = [];
// Each path operates in units of the focus subject radius. Lens is horizontal focal length in pixels.
function recipe(id,group,kind,intent,options={}) {
  const base={distance:[8,4],yaw:[0,0],pitch:[12,12],lens:[480,480],roll:[0,0],easing:'glide',duration:72};
  const d={...base,...options,id,group,kind,intent};
  definitions.push(d);
}
recipe('slow-push-in','focus','dolly','Guide the eye gently toward a stable subject.',{distance:[7.7,5.4],duration:90});
recipe('fast-push-in','focus','dolly','Close the distance to a newly revealed subject.',{distance:[8.8,3.9],easing:'coast',duration:54});
recipe('dramatic-push-in','focus','dolly','Build emphasis as the approach accelerates.',{distance:[10,3],yaw:[-8,4],easing:'lingering',duration:68});
recipe('crash-zoom','focus','optical','Increase angle of view magnification rapidly from a fixed eye.',{distance:[7,7],lens:[300,900],easing:'impact',duration:41});
recipe('snap-zoom','focus','optical','Land on a detail after a short anticipation.',{distance:[6,6],lens:[370,680],easing:'snap',duration:43});
recipe('smooth-pull-back','focus','dolly','Make room for the surrounding space.',{distance:[3.4,8.2],duration:83});
recipe('reveal-pull-back','focus','dolly','Move back and lift above an intervening silhouette.',{distance:[3.4,9],yaw:[-13,8],pitch:[3,28],easing:'quint'});
recipe('focus-transfer','focus','pan','Redirect attention to a second target from a fixed eye.',{distance:[6,6],duration:70});
recipe('orbital-zoom','spatial','arc','Round the limb while approaching.',{yaw:[-42,58],pitch:[15,32],distance:[8,4.5]});
recipe('spiral-approach','spatial','arc','Curve inward around a point of interest.',{yaw:[-98,84],pitch:[32,17],distance:[9,3.7],roll:[-4,3],duration:105});
recipe('tracking-zoom','spatial','dolly','Follow a moving focal anchor as its context changes.',{distance:[7.5,4.1],yaw:[18,18],pitch:[7,7]});
recipe('dolly-zoom','spatial','compensated','Maintain target-plane size as background perspective changes.',{distance:[4.3,8],lens:[360,360*8/4.3],duration:87});
recipe('over-the-object','spatial','arc','Cross the top of a subject to reveal its far side.',{yaw:[-8,145],pitch:[31,37],crest:41,distance:[5.7,4.9]});
recipe('foreground-fly-by','spatial','truck','Sweep past the foreground before centering the subject.',{lateral:[-2.9,2.2],distance:[6.3,4.8],pitch:[4,9]});
recipe('parallax-reveal','spatial','truck','Separate near, middle and background by lateral travel.',{lateral:[-1.8,1.8],distance:[6.4,6.4],duration:83});
recipe('fly-through','spatial','corridor','Thread a shallow curved route through spaced depth markers.',{distance:[10,3.15],lateral:[-1.7,1.1],bow:1.35,pitch:[7,-3]});
recipe('horizon-reveal','spatial','arc','Lift from a low sight line until the horizon reads clearly.',{yaw:[-12,15],pitch:[-9,42],distance:[4.5,6.3]});
recipe('surface-descent','spatial','descent','Descend obliquely toward a selected surface patch.',{distance:[4.9,1.42],pitch:[35,14],yaw:[10,34],duration:90});
recipe('atmospheric-descent','spatial','descent','Cross layered haze while turning toward the surface.',{distance:[6.2,1.58],pitch:[38,8],yaw:[-27,19],roll:[-6,0],duration:96});
recipe('macro-dive','semantic','detail','Resolve the surface texture of a specific material.',{distance:[8.3,2.4],yaw:[-12,10],pitch:[18,13],duration:89});
recipe('nested-semantic-zoom','semantic','levels','Follow parent, child and specimen anchors.',{distance:[9.4,1.5],yaw:[-9,11],pitch:[17,9],duration:110});
recipe('continuous-semantic-zoom','semantic','levels','Track an uninterrupted chain of smoothly overlapping detail layers.',{distance:[9,1.32],yaw:[-13,6],pitch:[24,11],duration:108});
recipe('infinite-zoom','semantic','levels','Traverse a finite authored recursion of self-similar levels.',{distance:[11,1.45],roll:[0,9],duration:115});
recipe('object-to-object','semantic','handoff','Move between two distinct subjects while each remains spatially situated.',{distance:[6,3.8],yaw:[-15,24],pitch:[17,11]});
recipe('cross-section-reveal','semantic','section','Track the opened material volume inside the body.',{distance:[6.8,3],yaw:[-18,9],pitch:[20,13]});
recipe('surface-to-macro','semantic','detail','Trace surface relief into a material specimen.',{distance:[5,1.8],yaw:[-11,17],pitch:[32,15]});
recipe('planet-to-structure','semantic','levels','Approach a registered internal structural anchor.',{distance:[8.2,2],yaw:[-15,17],pitch:[27,13]});
recipe('solar-system-to-planet','semantic','levels','Move from the orbital context to an individual planet.',{distance:[13,3.2],yaw:[-17,9],pitch:[42,17]});
recipe('galaxy-to-star-system','semantic','levels','Resolve an illustrative stellar system within a galactic arm.',{distance:[13,2.5],yaw:[-15,19],pitch:[56,17],duration:106});
recipe('universe-to-galaxy','semantic','levels','Isolate one galaxy in an illustrative deep-field volume.',{distance:[15,3.35],yaw:[-11,27],pitch:[14,38],duration:108});
recipe('microscope-style-zoom','semantic','section','Elevate and center a specimen, then magnify it optically.',{distance:[5.9,3.4],yaw:[0,0],pitch:[53,76],lens:[400,650],duration:90});
recipe('match-anchor-zoom','transition','handoff','Move through an anchor shared across the edit.',{distance:[7.2,3.6],yaw:[-14,8],pitch:[10,20]});
recipe('perspective-match','transition','compensated','Align measured subject scale through a lens/range exchange.',{distance:[8,4.7],lens:[690,690*4.7/8],pitch:[23,23]});
recipe('object-portal','transition','handoff','Enter a detail window attached to a visible world anchor.',{distance:[6.9,2.9],yaw:[-12,15],pitch:[19,8]});
recipe('occlusion-transition','transition','truck','Take a lateral path behind an intervening object.',{distance:[5.5,5.5],lateral:[-2.4,2.7],pitch:[4,4],easing:'coast'});
recipe('zoom-through','transition','corridor','Travel through a clear aperture toward the next subject.',{distance:[8.3,2.3],lateral:[-.28,.57],bow:.47,pitch:[11,4]});
recipe('layer-transition','transition','levels','Approach successively deeper world layers.',{distance:[8.1,2.4],yaw:[-9,5],pitch:[19,12]});
recipe('pov-transition','transition','handoff','Approach a registered observer point and turn its sight line.',{distance:[5.7,2.9],yaw:[-27,18],pitch:[26,5],roll:[-5,0]});
recipe('wide-lens-establish','focus','optical','Open the field of view from a fixed eye to show context.',{distance:[6.8,6.8],lens:[675,302],duration:84});
recipe('pedestal-inspection','spatial','arc','Lift from below the equator above the ring plane.',{distance:[5.3,5.3],yaw:[9,9],pitch:[-26,49],duration:82});
recipe('rack-and-retreat','transition','handoff','Transfer attention between anchors as the camera retreats.',{distance:[3.7,8.3],yaw:[2,-21],pitch:[15,28],duration:86});

const byId = new Map(definitions.map(d=>[d.id,d]));
const components = (d,u) => ({
  distance:logMix(...d.distance,u),
  yaw:mix(...d.yaw,u),
  pitch:mix(...d.pitch,u)+(d.crest??0)*Math.sin(Math.PI*u),
  focal:logMix(...d.lens,u),
  roll:mix(...d.roll,u)
});
const targetKinds=new Set(['pan','levels','detail','handoff','section']);
function pointOnAnchors(points,u) {
  if(points.length===1)return points[0];
  const stop=clamp(u)*(points.length-1);
  const i=Math.min(points.length-2,Math.floor(stop));
  return mixV(points[i],points[i+1],smooth(stop-i));
}
const checked=(x,label)=>{if(!Number.isFinite(x)||x<=0)throw new RangeError(label+' must be positive');return x;};
export function advancedCamera(rig,p,anchor){
  const d=byId.get(rig.recipe);
  if(!d)return null;
  const s=checked(rig.subjectRadius??1,'subjectRadius');
  const range=checked(rig.rangeFactor??1,'rangeFactor');
  const lens=checked(rig.lensFactor??1,'lensFactor');
  const {distance,yaw,pitch,focal,roll}=components(d,ease[d.easing](clamp(p)));
  const u=ease[d.easing](clamp(p));
  const root=rig.target?anchor(rig.target):[0,0,0];
  const stopIds=rig.stops??(rig.endTarget?[rig.endTarget]:[]);
  const points=targetKinds.has(d.kind)?[root,...stopIds.map(anchor)]:[root];
  const target=pointOnAnchors(points,u);
  const eyeBase=d.kind==='pan'?root:target;
  const offset=sphere(pitch+(rig.pitchBias??0),yaw+(rig.yawBias??0),distance*s*range);
  if(d.lateral)offset[0]+=(mix(...d.lateral,u)+(d.bow??0)*Math.sin(TAU*u))*s;
  const eye=add(eyeBase,offset);
  const sight=rig.surfaceAim?add(target,[0,rig.surfaceAim*s,0]):target;
  return pose(eye,sight,focal*lens,roll);
}
export const cameraRecords=definitions.map(d=>{
  const start=components(d,0),end=components(d,1);
  const at=(c,u)=>{
    const p=sphere(c.pitch,c.yaw,c.distance);
    if(d.lateral)p[0]+=d.lateral[u];return {position:p,focalPx:c.focal,horizontalFov:deg(2*Math.atan(270/c.focal)),roll:c.roll};
  };
  return {id:d.id,group:d.group,technique:d.kind,visualIntent:d.intent,cameraStart:at(start,0),cameraEnd:at(end,1),
    cameraTarget:targetKinds.has(d.kind)?'target → optional named stops in order':'world-space target each frame',
    cameraPosition:'Orbit basis in subject-radius units, with optional world-X trucking.',
    zoomRange:[start.focal/start.distance,end.focal/end.distance],durationFrames:d.duration,easing:d.easing,
    acceleration:'analytic '+d.easing+' ease-in',deceleration:'analytic '+d.easing+' ease-out',
    depthLayers:['foreground','subject plane','background'],LODTransition:d.group==='semantic'?'crossfade named child or intrinsic surface detail':'projected screen size',
    semanticAnchors:targetKinds.has(d.kind)?['target','stops[]']:['target'],clippingBehavior:'view near-plane and positive depth via Phase 14B; subject-specific collision clearance must be checked',
    focusBehavior:d.kind==='pan'?'fixed eye, moving point of interest':'world target tracking; no synthetic optical depth of field',
    supportedAssets:d.group==='semantic'?'named detail hierarchy or genuine surface LOD':'world-positioned subjects and optional depth layers',
    parameters:['target','endTarget','stops','subjectRadius','rangeFactor','lensFactor','yawBias','pitchBias']};
});
export const lookupCamera=id=>cameraRecords.find(d=>d.id===id);
export function semanticLayers(scene,bindings){
  const map=new Map(bindings.map(b=>[b.id,b]));
  for(const {id,at,span=.13,leave} of bindings){
    if(!scene.entities.some(e=>e.id===id)||at<0||at>=1||span<=0||at+span>1||leave!==undefined&&(leave<=at+span||leave+span>1))throw new Error('Invalid semantic layer '+id);
  }
  return {...scene,entities:scene.entities.map(e=>{
    const b=map.get(e.id);if(!b)return e;
    const keys= b.at===0?[{t:0,value:1}]:[{t:0,value:0},{t:b.at,value:0},{t:b.at+(b.span??.13),value:1}];
    if(b.leave!==undefined)keys.push({t:b.leave,value:1},{t:b.leave+(b.span??.13),value:0});
    if(keys.at(-1).t<1)keys.push({t:1,value:keys.at(-1).value});
    return {...e,motion:[...(e.motion??[]),{type:'keys',property:'opacity',keys}]};
  })};
}
