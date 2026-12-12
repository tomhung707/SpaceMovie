export function tunnelMotion(frame,start,drag){
  const resistance=frame>=drag;
  const t=frame-(resistance?drag:start);
  // A qualitative underdamped oscillator with the same starting extremum in each trial.
  const decay=resistance?.023:0;
  const omega=Math.PI/19;
  const envelope=Math.exp(-decay*Math.max(0,t));
  const displacement=envelope*(Math.cos(omega*t)+decay/omega*Math.sin(omega*t));
  return {state:resistance?'damped':'ideal',label:resistance?'CÓ LỰC CẢN':'KHÔNG CÓ LỰC CẢN',displacement,envelope};
}
