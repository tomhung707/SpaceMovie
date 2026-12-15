function evidence(p,t,duration) {
  const ink = '#0B1122', returnHue = '#72FFE1', orbitHue = '#E9BEFF', escapeHue = '#FFD06D';
  const back = [[221,324],[112,270],[68,377],[176,432]];
  const orbitA = [[312,316],[464,315],[457,520],[286,546]];
  const orbitB = [[286,546],[149,570],[75,469],[123,376]];
  const out = [[341,359],[380,297],[438,252],[499,226]];
  const q = ease(p,.42,.72), r = seg(p,.59,1), s = ease(p,.76,.99);
  const fallAlpha = ease(p,.42,.50), orbitAlpha = ease(p,.59,.66), escapeAlpha = ease(p,.76,.83);

  function trail(points, progress, hue, alpha, dash, moving=true) {
    const d = curve(...points);
    const [x,y] = point(points,progress);
    return dim(
      stroke(d,ink,12,"stroke-linecap='round'") +
      stroke(d,hue,6,`stroke-linecap='round' ${dash ? "stroke-dasharray='"+dash+"'" : ""}`) +
      (moving ? dot(x,y,9,ink) + dot(x,y,6,hue) : ''),
      alpha
    );
  }
  function callout({caption,x,y,w,link,hue,alpha}) {
    const [[left,top],[endX,endY]] = link;
    const line = `M${left} ${top}L${endX} ${endY}`;
    return dim(
      stroke(line,ink,7,"stroke-linecap='round'") + stroke(line,hue,2.5,"stroke-linecap='round'") + dot(endX,endY,5,hue) +
      rect(x-w/2,y-23,w,42,ink,12,"stroke='"+hue+"' stroke-width='1.6'") + text(caption,x,y,24,hue),
      alpha
    );
  }
  const fallTag = {caption:'Rơi về',x:98,y:244,w:128,link:[[98,263],point(back,.48)],hue:returnHue,alpha:fallAlpha};
  const orbitTag = {caption:'Tạm bay vòng',x:274,y:613,w:193,link:[[286,589],point(orbitB,0)],hue:orbitHue,alpha:orbitAlpha};
  const escapeTag = {caption:'Thoát hẳn',x:415,y:186,w:152,link:[[415,205],point(out,.8)],hue:escapeHue,alpha:escapeAlpha};
  return space(p) + rect(20,273,500,310,'#10172C',50,"opacity='.71'") +
    dim(text('Hạt đá từ Bennu',270,111,36),ease(p,.01,.13)) +
    trail(orbitA,Math.min(1,r*2),orbitHue,orbitAlpha,'14 11',r<.5) +
    trail(orbitB,Math.max(0,r*2-1),orbitHue,orbitAlpha,'14 11',r>=.5) +
    bennu(264,420,1.47) + trail(back,q,returnHue,fallAlpha,'2 10') + trail(out,s,escapeHue,escapeAlpha,'') +
    (p>=.72 && p<.82?contactPulse(176,432,seg(p,.72,.82),{color:returnHue,radius:21}):'') +
    callout(fallTag) + callout(orbitTag) + callout(escapeTag);
}
