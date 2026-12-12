import {add,mul,cross,unit} from '../phase14b/world-camera.mjs';
const tau=2*Math.PI;
const vec=(o,k,base)=>o[k]??base;
const along=(o,q)=>mul(vec(o,'delta',[1,0,0]),q);
const damp=(p,hz,drag)=>Math.sin(p*tau*hz)*Math.exp(-drag*p);
export const addedMotion={
 'ballistic-arc':(p,o)=>({offset:add(along(o,p),[0,(o.height??1)*4*p*(1-p),0])}),
 'kepler-ellipse':(p,o)=>{const e=Math.min(.88,Math.max(0,o.eccentricity??.45)),m=tau*p;let E=m;for(let i=0;i<5;i++)E-=(E-e*Math.sin(E)-m)/(1-e*Math.cos(E));const r=o.radius??1;return {offset:[r*(Math.cos(E)-e),0,r*Math.sqrt(1-e*e)*Math.sin(E)]}},
 'infall-spiral':(p,o)=>{const a=tau*p*(o.turns??1.4),r=(o.radius??1)*(1-p)**.8;return {offset:[r*Math.cos(a),p*.12,r*Math.sin(a)],rotation:p*220}},
 'dust-advection':(p,o)=>({offset:add(along(o,p),[0,.12*Math.sin(5*p)*p,.18*p*p]),phase:p}),
 'magnetic-loop':(p,o)=>({offset:[(o.radius??.85)*Math.cos(p*Math.PI),.85*Math.sin(p*Math.PI),.25*Math.sin(p*tau)]}),
 'buoyant-rise':(p,o)=>({offset:[Math.sin(p*tau)*.11,p*p*(o.height??.8),0],scale:1+.20*p}),
 'impact-recoil':(p,o)=>({offset:along(o,p<.2?p/.2*.13:-.30*damp(p-.2,1.5,5)),rotation:9*damp(Math.max(0,p-.2),1.2,5)}),
 'hinge-deploy':(p,o)=>({rotation:(o.degrees??80)*(1-Math.cos(p*Math.PI))*.5}),
 'precess-axis':(p,o)=>({rotation:(o.degrees??25)*Math.sin(p*tau),offset:[.11*Math.cos(tau*p),0,.11*Math.sin(tau*p)]}),
 'suspension-settle':(p,o)=>({offset:[0,(o.amount??.36)*damp(p,2,5),0]}),
 'pressure-pulse':(p,o)=>({scale:1+(o.amount??.14)*Math.exp(-((p-.46)**2)/.014),light:1+.20*Math.exp(-((p-.46)**2)/.014)}),
 'free-fall':(p,o)=>({offset:[0,-(o.height??1)*p*p,0]}),
 'separate-stages':(p,o)=>{const q=Math.max(0,(p-.32)/.68);return {offset:along(o,q*q),rotation:(o.degrees??17)*q}} ,
 'capture-orbit':(p,o)=>{const a=p*tau*(o.turns??.86),r=1+.9*(1-p)**3;return {offset:[r*Math.cos(a),.4*(1-p),r*Math.sin(a)]}},
 'pendulum-swing':(p,o)=>{const a=(o.angle??.70)*Math.cos(p*tau*(o.cycles??1.1));return {offset:[Math.sin(a),1-Math.cos(a),0],rotation:-a*180/Math.PI}},
 'rack-traverse':(p,o)=>({offset:along(o,p*.72+.28*p*p*p),rotation:p*(o.degrees??-150)}),
 'tidal-stretch':(p,o)=>({offset:[.22*p*p,0,0],scale:1+(o.amount??.25)*p*p,rotation:16*Math.sin(p*Math.PI)}),
 'helical-transport':(p,o)=>{const axis=unit(vec(o,'axis',[0,1,0])),ref=Math.abs(axis[1])<.9?[0,1,0]:[1,0,0],a=unit(cross(axis,ref)),b=cross(axis,a),turn=tau*p*(o.turns??1.3);
    return {offset:add(mul(axis,p*(o.height??1.5)),add(mul(a,.42*Math.cos(turn)),mul(b,.42*Math.sin(turn))))}},
};

