import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const [lemo,scene,request,output,size]=process.argv.slice(2);
const [w,h]=size.split('x').map(Number);
const {openDemo,closeServer}=await import(pathToFileURL(path.join(lemo,'core/render/page.mjs')).href);
const items=JSON.parse(await fs.readFile(request,'utf8'));
const {browser,page}=await openDemo(scene,{w,h,q:'mode=art',gl:false});
try {
  const rows=[];
  for(const item of items) {
    const result=await page.evaluate(spec=>window.phase19Thumbnail(spec),item);
    const margin=w*.045;
    if(!result.fontLoaded || result.boxes.some(b=>b.x-4*w/540<margin || b.x+b.width+4*w/540>w-margin ||
        b.y-5*w/540<h*.025 || b.y+b.height+5*w/540>h*.84 || b.height<h*.017)) {
      throw new Error('Thumbnail title exceeds safe bounds '+JSON.stringify({item,result}));
    }
    if (!item.study && !result.hosts.some(visible=>visible>=.68))
      throw new Error('TomHưng is offscreen in '+item.id);
    await page.screenshot({path:path.join(output,item.id+'.png')});
    if(!item.study) await page.screenshot({path:path.join(output,item.id+'.jpg'),quality:89,type:'jpeg'});
    rows.push({id:item.id,...result,status:'PASS'});
  }
  await fs.writeFile(path.join(output,'native-capture-qa.json'),JSON.stringify(rows,null,2)+'\n');
} finally {
  await browser.close();
  closeServer();
}
