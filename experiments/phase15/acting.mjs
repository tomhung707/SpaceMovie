import {evaluateTomHungPose} from '../../src/visual/motion-engine/tomhung-rig.ts';
import {group,cell,stroke,svgPath,oval,n} from '../phase14b/geometry.mjs';
const clamp=x=>Math.max(0,Math.min(1,x)), ease=x=>{x=clamp(x);return x*x*(3-2*x)};
export const acting={
 'walk-traverse':['Bước tới điểm quan sát','present'], 'run-to-marker':['Chạy tới mốc','fly'],
 'low-gravity-jump':['Bật nhảy','surprise'], 'enter-capsule':['Vào cửa khoang','enter'],
 'observe-telescope':['Quan sát qua kính','hold-object','telescope'], 'inspect-sample':['Soi mẫu vật','hold-object','magnifying-glass'],
 'measure-span':['Đo khoảng cách','compare-two','ruler'], 'plot-trajectory':['Vẽ đường đi','present','pointer'],
 'take-field-notes':['Ghi kết quả','hold-object','notebook'], 'press-console':['Bấm bảng điều khiển','point-right'],
 'present-planet':['Giới thiệu hành tinh','hold-object'], 'lift-specimen':['Nâng mẫu đá','hold-object'],
 'eva-check':['Kiểm tra bộ đồ EVA','idle-float'], 'first-person-scan':['Quét mẫu từ góc nhìn người thao tác','follow-object'],
 'compare-signals':['Đối chiếu hai tín hiệu','compare-two'], 'follow-orbiter':['Dõi theo vệ tinh','follow-object'],
 'discover-detail':['Phát hiện chi tiết','celebrate'], 'think-then-explain':['Suy nghĩ rồi giải thích','think'],
};
export function actor(host,base,local,span){
  if(!host?.action)return null;
  const entry=acting[host.action];if(!entry)throw new Error('Unknown host action '+host.action);
  const a=host.action,p=local/Math.max(1,span-1), t=local/30, wave=Math.sin(t*6), travel=ease(p);
  let motion=entry[1], target={x:109,y:8},dx=0,dy=0;
  if(a==='think-then-explain'&&p>.52)motion='talk-gesture';
  if(a==='press-console')target={x:94+18*Math.sin(Math.PI*p)**8,y:39};
  if(a==='follow-orbiter'||a==='compare-signals')target={x:Math.cos(p*Math.PI*1.2)*114,y:Math.sin(-p*Math.PI)*65};
  if(a==='first-person-scan'||a==='plot-trajectory')target={x:97+13*wave,y:21-45*p};
  if(a==='lift-specimen'||a==='present-planet')target={x:84,y:54-84*travel};
  if(a==='observe-telescope')target={x:78,y:-28};
  const pose=evaluateTomHungPose({frame:local,ambientFrame:local,fps:30,seed:301,
    states:[{frame:0,motion,emotion:base.state.emotion,facing:base.state.facing,safeMarginPx:96}],fallbackTarget:target});
  let prop='',tool=entry[2],scale=1;
  if(a==='walk-traverse'||a==='run-to-marker'){
    const running=a==='run-to-marker',stride=Math.sin(t*(running?13:8));
    dx=(running?95:57)*travel;dy=-Math.abs(stride)*(running?10:5);pose.foot=stride*39;pose.lean+=running?12:4;
  }
  if(a==='low-gravity-jump'){dy=-71*4*p*(1-p);pose.foot-=25*Math.sin(p*Math.PI);pose.squash+=.07*Math.cos(p*2*Math.PI);}
  if(a==='enter-capsule'){dx=62*travel;dy=-29*travel;scale=1-.38*travel;}
  const hand=pose.handPoints.right;
  if(a==='press-console')prop=group(svgPath('M-14 -6L32 -10L45 5L-5 12Z','#436582')+cell(8,-1,5,p>.36&&p<.68?'#96F5D2':'#FFBF62'),110,45);
  if(a==='lift-specimen')prop=group(svgPath('M-12 -8L-4 -18L10 -17L21 -2L7 8L-10 5Z','#CB8F6B','stroke="#533B43" stroke-width="2"'),hand.x,hand.y);
  if(a==='present-planet')prop=group(cell(0,-12,22,'#427DA2')+svgPath('M-17 -20Q-8 -36 6 -27L11 -18L0 -13L-10 -14Z','#9ACDA6')+oval(0,-12,22,22,'none','stroke="#B4E8EF" stroke-width="2"'),hand.x,hand.y);
  if(a==='eva-check')prop=group(oval(0,-35,97,117,'none','stroke="#ACE0E9" stroke-width="4" opacity=".85"')+stroke('M-77 46Q0 88 75 46','#87AEBE',9)+stroke('M-62 48Q-65 79 -92 68','#8191AC',5),0,0);
  if(a==='first-person-scan'){scale=1.22;prop=group(stroke('M0 0L44 -26','#73DEF0',3)+oval(55,-32,12,5,'none','stroke="#76EDDF" stroke-width="2"'),hand.x,hand.y);}
  return {pose,dx,dy,scale,prop,tool:tool&&'prop-'+tool,hand,toolTilt:a==='plot-trajectory'?wave*15:a==='observe-telescope'?-18:0};
}

