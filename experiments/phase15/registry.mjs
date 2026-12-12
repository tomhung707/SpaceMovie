import {assetIndex,hasAsset} from '../phase14c/assets.mjs';
import {heroAssets,asset as premium} from '../phase14d/premium.mjs';
import {cloudRecords,drawCloud} from './clouds.mjs';
import {landRecords,drawLand} from './landforms.mjs';
import {packRecords,drawPack} from './asset-packs/index.mjs';
import {record,builtins,drawAssembly} from './fabrication.mjs';
import created from './factory/catalog.json' with {type:'json'};
export const heritage=Object.values(assetIndex).filter(a=>hasAsset(a.id)&&a.variant!=='phase15').map(a=>{
  const spatial=heroAssets.includes(a.id);
  return {...a,source:spatial?'experiments/phase14d/premium.mjs':'experiments/phase14c/assets.mjs',
    camera:spatial?['dolly','macro','orbit','tracking','perspective']:['dolly','tracking'],
    model:spatial?'projected-hero':'diagram',quality:spatial?'premium':'illustration',variants:a.id==='earth'?['section']:[]};
});
export const assemblies=[...builtins,...created].map(record);
export const newRecords=[...cloudRecords,...landRecords,...packRecords,...assemblies];
export const records=[...heritage,...newRecords];
const assemblyMap=new Map(assemblies.map(r=>[r.id,r]));
export function register(){
  for(const r of newRecords)assetIndex[r.id]={...r,category:r.wave,variant:'phase15'};
}
export function draw(e,ctx){
  const assembly=assemblyMap.get(e.asset);
  return assembly?drawAssembly(assembly,e,ctx):drawCloud(e,ctx)??drawLand(e,ctx)??drawPack(e,ctx)??premium(e,ctx);
}

