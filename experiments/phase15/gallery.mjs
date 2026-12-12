import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL,fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {orbitPose,project} from '../phase14b/world-camera.mjs';
import {space} from '../phase14d/premium.mjs';
import {cloudRecords,drawCloud} from './clouds.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const studio=path.resolve(here,'../../../..');
const out=process.env.TOMHUNG_FACTORY_REVIEW??path.join(studio,'out/phase15-review');
const sha=text=>createHash('sha256').update(text).digest('hex');
export async function certifyBatch(batch,records,draw){
  const driver=process.env.PHASE14C_PLAYWRIGHT;
  const {chromium}=await import(driver?pathToFileURL(driver):'playwright-core');
  const browser=await chromium.launch({executablePath:process.env.PHASE14C_CHROME??'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,timeout:20000});
  const registry=[],images=new Set();
  const dir=path.join(out,'gallery',batch); await fs.mkdir(dir,{recursive:true});
  try{
    const page=await browser.newPage({viewport:{width:480,height:270}});
    for(const rec of records){
      const source=await fs.readFile(path.resolve(here,'../..',rec.source));
      const tests=[];
      const make=(j,frame)=>{
        const camera=orbitPose({distance:[8,4.4,3.6,2.8][j],longitude:[0,-35,72,23][j],latitude:[14,20,38,17][j],focal:440});
        camera.cx=240;camera.cy=135;
        const e={id:'subject',asset:rec.id,position:[0,0,0],rotation:frame*.38,scale:1,radius:1,phase:frame/119,light:1,
          opacity:rec.motion.includes('rotation')?1:frame/119};
        const ctx={scene:{id:'g'},camera,frame,p:frame/119,anchor:()=>[0,0,0]};
        const art=draw(e,ctx);
        assert.ok(art&&art.length>100&&!/NaN|Infinity|undefined/.test(art),rec.id);
        assert.deepEqual(project(e.position,camera).map(Math.round),[240,135]);
        return {art,svg:'<svg xmlns="http://www.w3.org/2000/svg" width="480" height="270">'+space(ctx)+art+'</svg>'};
      };
      const plates=[];
      for(let j=0;j<4;j++){
        const a=make(j,25);
        assert.equal(a.art,make(j,25).art);
        const other=make(j,95);tests.push({camera:j,stable:true,framed:true,poseChanges:other.art!==a.art,geometryHash:sha(a.art)});
        if(j===1){assert.ok(!images.has(sha(a.art)),'duplicate geometry'); images.add(sha(a.art));}
        await page.setContent('<style>*{margin:0}svg{display:block}</style>'+a.svg);
        const file=path.join(dir,rec.id+'-'+j+'.jpg'); const bytes=await page.screenshot({path:file,type:'jpeg',quality:86,timeout:12000});
        plates.push({file:path.relative(out,file).replaceAll('\\','/'),sha256:sha(bytes)});
      }
      registry.push({...rec,version:'15.1',license:'ORIGINAL-INTERNAL',sourceSha256:sha(source),
        contentHash:sha(Buffer.concat([source,Buffer.from(JSON.stringify(rec))])),scaleRangePx:[18,200],
        lighting:rec.model==='volume'?'emissive illustration':'model-specific shading',
        attachmentPoints:rec.anchors,preview:plates[1].file,views:plates,testEvidence:tests});
    }
  } finally {await browser.close();}
  await fs.writeFile(path.join(out,batch+'-registry.json'),JSON.stringify(registry,null,2));
  console.log(batch,registry.length,'assets,',registry.length*4,'rendered plates');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await certifyBatch('stellar-volumes',cloudRecords,drawCloud);

