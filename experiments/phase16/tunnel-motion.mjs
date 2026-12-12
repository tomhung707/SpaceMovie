export function tunnelMotion(frame,start,drag){
  const resistance=frame>=drag;
  const omega=Math.PI/19;
  const phase=omega*((resistance?drag:frame)-start);
  const position=Math.cos(phase);
  const velocity=-omega*Math.sin(phase);
  if(!resistance)return {state:'ideal',label:'KHÔNG CÓ LỰC CẢN',displacement:position,envelope:1};

  // Start the damped solution with the position and velocity of the ideal solution at drag.
  const decay=.023;
  const frequency=Math.sqrt(omega**2-decay**2);
  const sine=(velocity+decay*position)/frequency;
  const t=frame-drag;
  const attenuation=Math.exp(-decay*t);
  const displacement=attenuation*(position*Math.cos(frequency*t)+sine*Math.sin(frequency*t));
  const envelope=Math.max(Math.abs(displacement),Math.min(1,attenuation*Math.hypot(position,sine)));
  return {state:'damped',label:'CÓ LỰC CẢN',displacement,envelope};
}
