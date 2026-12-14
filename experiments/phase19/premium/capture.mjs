import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const [lemo,stage,input,out,size]=process.argv.slice(2);
const [w,h]=size.split('x').map(Number);
const {openDemo,closeServer}=await import(pathToFileURL(path.join(lemo,'core/render/page.mjs')).href);
const {browser,page}=await openDemo(stage,{w,h,gl:false});
const specs=JSON.parse(await fs.readFile(input,'utf8'));
const report=[];
try {
  for(const spec of specs) {
    const data=await page.evaluate(item=>window.premiumRender(item),spec);
    const file=suffix=>path.join(out,spec.id+suffix);
    await page.screenshot({path:file('.png')});
    if(!spec.poseGallery) await page.screenshot({path:file('.jpg'),type:'jpeg',quality:92});
    for(const mode of (spec.poseGallery?[]:['without-character','isolated-character','without-title','isolated-title'])) {
      await page.evaluate(mode=>window.premiumPass(mode),mode);
      await page.screenshot({path:file('.'+mode+'.png')});
    }
    report.push({id:spec.id,...data});
  }
  await fs.writeFile(path.join(out,'inspection.json'),JSON.stringify(report,null,2)+'\n');
} finally {
  await browser.close(); closeServer();
}
