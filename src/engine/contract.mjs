import {z} from 'zod';
const color=z.string().regex(/^#[0-9a-fA-F]{6}$/);
const frame=z.number().int().nonnegative();
const word=z.object({text:z.string().min(1),startFrame:frame,endFrame:frame});
export const briefSchema=z.object({
 id:z.string().min(1),title:z.string().min(1).max(45),width:z.literal(1080),height:z.literal(1920),fps:z.literal(30),style:z.literal('stickman-original-v1'),
 caption:z.object({fontFamily:z.string().min(1),fontSize:z.number().min(30).max(100),color,highlight:color,outline:color,outlineWidth:z.number().min(0).max(20)}),
 shots:z.array(z.object({id:z.string().min(1),durationFrames:z.number().int().positive(),background:z.enum(['room','street','desk']),character:z.literal('minh'),motion:z.enum(['idle','walk','think','celebrate']),expression:z.enum(['neutral','worried','happy']),camera:z.enum(['static','push']),caption:z.array(word),events:z.array(z.object({type:z.enum(['footstep','success']),frame}))})).min(1)
}).superRefine((v,ctx)=>{
 const ids=new Set();
 for(const [i,s] of v.shots.entries()){
   if(ids.has(s.id))ctx.addIssue({code:'custom',path:['shots',i,'id'],message:'Duplicate shot id'});ids.add(s.id);
   let end=0;
   for(const [j,w] of s.caption.entries()){if(w.startFrame<end||w.endFrame<=w.startFrame||w.endFrame>s.durationFrames)ctx.addIssue({code:'custom',path:['shots',i,'caption',j],message:'Invalid or overlapping word timing'});end=w.endFrame;}
   for(const e of s.events)if(e.frame>=s.durationFrames)ctx.addIssue({code:'custom',path:['shots',i,'events'],message:'Event outside shot'});
 }
});
export const duration=b=>b.shots.reduce((n,s)=>n+s.durationFrames,0);
export function activeShot(b,frame){let offset=0;for(const shot of b.shots){if(frame<offset+shot.durationFrames)return {shot,local:Math.max(0,frame-offset)};offset+=shot.durationFrames;}return {shot:b.shots.at(-1),local:b.shots.at(-1).durationFrames-1};}
export const highlightIndex=(words,f)=>words.findIndex(w=>f>=w.startFrame&&f<w.endFrame);
