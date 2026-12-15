/** Read image and glyph evidence from the actual staged Native scene. */
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const [lemo,scene,prefix,output]=process.argv.slice(2);
const timing=JSON.parse(await fs.readFile(path.join(scene,'timing.json'),'utf8'));
const {openDemo,closeServer}=await import(pathToFileURL(path.join(lemo,'core/render/page.mjs')).href);
const first=timing.shots[0];
const peak=timing.shots.flatMap(shot=>shot.captionPages.flatMap(page=>(page.semanticEmphasis??[]).map(mark=>
  ({frame:shot.globalStartFrame+Math.min(mark.pageEnd-1,mark.startFrame+2),mark}))));
const targets=[{key:'hook',frame:first.globalStartFrame+2},
  ...(peak.length?[{key:'accent',frame:peak.find(row=>row.mark.motion==='number-punch')?.frame??peak[Math.floor(peak.length/2)].frame}]:[])];
await fs.mkdir(output,{recursive:true});
const records=[];
try{
  for(const [width,height] of [[1080,1920],[540,960],[360,640],[180,320]]){
    const {browser,page}=await openDemo(scene,{w:width,h:height,gl:false});
    try{
    for(const {key,frame} of targets){
      for(const style of width===540?['before','after']:['after']){
        const values=await page.evaluate(({style,frame,fps})=>{
          (style==='before'?window.renderTypographyBaseline:window.render)(frame/fps);
          const root=document.querySelector('#picture');
          const bounds=node=>{const r=node.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
          const dimensions=bounds(root);
          const texts=[...root.querySelectorAll('[data-hook],[data-accent],[data-caption] text')].map(node=>{
            const css=getComputedStyle(node);
            const ctm=node.getScreenCTM();
            const stroke=parseFloat(css.strokeWidth)*Math.hypot(ctm.a,ctm.b);
            return {text:node.querySelector('tspan[opacity="0"]')?node.textContent.trim():node.textContent,
                    box:bounds(node),outlinePx:Number(stroke.toFixed(3)),font:css.fontFamily,
                    rounding:css.strokeLinejoin,paintOrder:css.paintOrder,accent:node.dataset.accent??null,
                    registeredFontLoaded:document.fonts.check('400 28px '+css.fontFamily)};
          });
          return {dimensions,texts};
        },{style,frame,fps:timing.fps});
        const filename=`${prefix}-${key}-${style}-${width}.png`;
        await page.screenshot({path:path.join(output,filename)});
        const clip=values.texts.filter(({box,outlinePx})=>box.x-outlinePx/2<0||box.y-outlinePx/2<0||
              box.x+box.w+outlinePx/2>width||box.y+box.h+outlinePx/2>height);
        records.push({width,height,frame,kind:key,style,filename,clipCount:clip.length,...values});
      }
    }
    }finally{
      await browser.close();
    }
  }
}finally{
  closeServer();
}
await fs.writeFile(path.join(output,prefix+'-typography-study.json'),JSON.stringify(records,null,2)+'\n');
