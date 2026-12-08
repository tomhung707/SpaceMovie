const tau=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function pose(motion,frame,durationFrames=120){
 const t=frame/30, w=Math.sin(t*tau), breath=Math.sin(t*tau*.7);
 const p={x:0,y:breath*3,head:0,leftArm:15,rightArm:-15,leftLeg:3,rightLeg:-3,leftKnee:0,rightKnee:0};
 if(motion==='walk')return {...p,x:-260+520*clamp(frame/Math.max(1,durationFrames-1),0,1),y:-Math.abs(w)*12,leftArm:35*w,rightArm:-35*w,leftLeg:-27*w,rightLeg:27*w,leftKnee:Math.max(0,w)*30,rightKnee:Math.max(0,-w)*30};
 if(motion==='think')return {...p,head:-12+breath*2,rightArm:-142,leftArm:23};
 if(motion==='celebrate'){const rise=clamp((frame-15)/30,0,1);return {...p,y:-Math.max(0,Math.sin(rise*Math.PI))*36,leftArm:15+145*rise,rightArm:-15-145*rise,head:breath*4};}
 return p;
}
export function cameraScale(camera,frame,frames){return camera==='push'?1+0.075*Math.min(1,frame/Math.max(1,frames-1)):1;}
